'use strict';
// Render the two measured bands of view. The photo is sampled by
// bearing and elevation. Each stereo splat is a separate site point.
function makeNavDevice(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:false});
  if(!gl)return null;
  function link(vert,frag,names){
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const stage=gl.createShader(type);
      gl.shaderSource(stage,'#version 300 es\nprecision highp float;\n'+source);
      gl.compileShader(stage);
      if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage));
      gl.attachShader(p,stage);gl.deleteShader(stage);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={p};
    for(const name of names)u[name]=gl.getUniformLocation(p,name);
    return u;
  }
  const wide=`out vec2 xy;
    void main(){
      xy=gl_VertexID==0?vec2(-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);
      gl_Position=vec4(xy,0.,1.);
    }`;
  const photo=link(wide,`in vec2 xy;
    uniform mat3 rays;
    uniform sampler2D bands;
    uniform vec3 archive;
    uniform float reveal;
    uniform bool shaded;
    uniform highp sampler2D relief;
    out vec4 outColor;
    void main(){
      vec3 bg=mix(vec3(.012,.029,.059),vec3(.067,.127,.16),max(0.,1.-.53*length(xy)));
      if(reveal>=1.){outColor=vec4(bg,1.);return;}
      vec3 ray=rays*vec3(xy,1.);
      float a=mod(atan(ray.x,-ray.z)+6.28318530718,6.28318530718);
      float e=atan(ray.y,length(ray.xz));
      vec2 uv=(vec2((a-archive.x)*archive.y,archive.z-e*archive.y)+.5)/vec2(2816.,1024.);
      vec4 col=texture(bands,uv);
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))col.a=0.;
      if(shaded){
        vec2 px=uv*vec2(2816.,1024.)-vec2(.5,120.5);
        ivec2 pos=ivec2(floor(px/3.+.5));
        vec4 alt=vec4(0.);
        if(all(greaterThanEqual(pos,ivec2(0)))&&all(lessThan(pos,ivec2(928,288))))alt=texelFetch(relief,pos,0);
        col.rgb=alt.a>0.?mix(col.rgb,alt.rgb,.76):.5*col.rgb;
      }
      outColor=vec4(mix(bg,col.rgb,col.a*(1.-reveal)),1.);
    }`,['rays','bands','archive','reveal','shaded','relief']);
  const points=link(`layout(location=0) in vec3 position;
    uniform mat3 axes;
    uniform vec3 eye,source;
    uniform vec3 scale;
    uniform sampler2D bands;
    uniform highp sampler2D relief;
    uniform bool shaded;
    out vec3 tint;
    void main(){
      vec3 p=(position-eye)*axes;
      if(p.z<.08||all(equal(position,vec3(0.)))){
        gl_Position=vec4(2.,0.,0.,1.);gl_PointSize=1.;tint=vec3(0.);return;
      }
      gl_Position=vec4(p.xy*scale.xy,1.0004*p.z-.14,p.z);
      int i=gl_VertexID;
      vec2 xy=vec2((i%928)*3,(i/928)*3+120);
      vec3 color=textureLod(bands,(xy+.5)/vec2(2816.,1024.),0.).rgb;
      float r=length(position-source);
      float footprint=r*.004057*min(2.,.96+r*.116);
      gl_PointSize=clamp(scale.z*footprint/p.z,1.6,14.);
      if(shaded)tint=mix(color,texelFetch(relief,ivec2(i%928,i/928),0).rgb,.86);
      else tint=mix(color*1.17,vec3(.37,.81,.88),.32*smoothstep(3.,16.,r));
    }`,`in vec3 tint;uniform float reveal;out vec4 outColor;
    void main(){
      vec2 d=gl_PointCoord*2.-1.;
      float q=dot(d,d);
      if(q>1.)discard;
      outColor=vec4(tint*(1.-.26*q),reveal);
    }`,['axes','eye','source','scale','bands','reveal','shaded','relief']);
  let picture,geometry,relief;
  const heights=gl.createTexture();
  const tex=gl.createTexture(),t=gl.TEXTURE_2D;
  gl.bindTexture(t,tex);
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const buffer=gl.createBuffer(),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
  gl.bindVertexArray(null);
  function use(layer,tint,reveal){
    gl.useProgram(layer.p);
    gl.uniform1i(layer.bands,0);gl.uniform1i(layer.relief,tint?1:0);
    gl.uniform1i(layer.shaded,!!tint);gl.uniform1f(layer.reveal,reveal);
  }
  function draw(c,colors,cloud,tint,reveal){
    if(tint&&relief!==tint){
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(t,heights);
      gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texImage2D(t,0,gl.RGBA,navCols,navRows,0,gl.RGBA,gl.UNSIGNED_BYTE,tint);
      gl.activeTexture(gl.TEXTURE0);relief=tint;
    }
    if(picture!==colors){
      gl.texImage2D(t,0,gl.RGBA,colors.w,colors.h,0,gl.RGBA,gl.UNSIGNED_BYTE,colors.data);
      gl.generateMipmap(t);picture=colors;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.disable(gl.DEPTH_TEST);
    use(photo,tint,reveal);
    gl.uniformMatrix3fv(photo.rays,false,[...mul(c.right,c.w/(2*c.focal)),...mul(c.up,c.h/(2*c.focal)),...c.forward]);
    gl.uniform3f(photo.archive,navFirst,navScale,navLevel);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(!cloud)return;
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
    if(reveal<1){
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    }
    use(points,tint,reveal);
    gl.uniformMatrix3fv(points.axes,false,[...c.right,...c.up,...c.forward]);
    gl.uniform3fv(points.eye,c.eye);gl.uniform3fv(points.source,navOrigin);
    gl.uniform3f(points.scale,2*c.focal/c.w,2*c.focal/c.h,c.focal*canvas.width/c.w);
    gl.bindVertexArray(vao);
    if(geometry!==cloud){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,cloud,gl.STATIC_DRAW);geometry=cloud;
    }
    gl.drawArrays(gl.POINTS,0,navCells);gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  draw.release=()=>{
    gl.deleteVertexArray(vao);gl.deleteBuffer(buffer);
    gl.deleteTexture(heights);gl.deleteTexture(tex);
    gl.useProgram(null);gl.deleteProgram(photo.p);gl.deleteProgram(points.p);
  };
  return draw;
}
function navCloud(grid){
  const out=new Float32Array(3*navCells);
  for(let i=0;i<navCells;i++){
    const p=navPoint(grid,i);
    if(p)out.set(p,3*i);
  }
  return out;
}
// Screen-space picking uses the same perspective projection as the
// point renderer. Never interpolate across unobserved stereo gaps.
function navCloudHit(c,cloud,u,v,radius=8){
  const f=c.forward,r=c.right,a=c.up;
  let selected=null,best=radius**2,near=Infinity;
  for(let j=0,k=0;j<navCells;j++,k+=3){
    if(!cloud[k]&&!cloud[k+1]&&!cloud[k+2])continue;
    const x=cloud[k]-c.eye[0],y=cloud[k+1]-c.eye[1],z=cloud[k+2]-c.eye[2];
    const d=x*f[0]+y*f[1]+z*f[2];
    if(d<.08)continue;
    const scale=c.focal/d,du=c.w*.5-u+scale*(x*r[0]+y*r[1]+z*r[2]);
    const dv=c.h*.5-v-scale*(x*a[0]+y*a[1]+z*a[2]);
    const delta=du*du+dv*dv;
    if(best<=4?delta<=4&&d<near:delta<best){
      selected=j;best=delta;near=d;
    }
  }
  return selected;
}
function navSoftware(c,colors,cloud,w,h,tint=null){
  const out=new Uint8ClampedArray(w*h*4),bytes=colors.data;
  const f=c.forward,r=c.right,a=c.up;
  for(let i=0;i<out.length;i+=4){out[i]=10;out[i+1]=22;out[i+2]=33;out[i+3]=255}
  if(!cloud){
    for(let j=0,k=0;j<h;j++){
      const u=(.5-(j+.5)/h)*c.h/c.focal;
      const ax=f[0]+u*a[0],ay=f[1]+u*a[1],az=f[2]+u*a[2];
      for(let i=0;i<w;i++,k+=4){
        const b=((i+.5)/w-.5)*c.w/c.focal,x=ax+r[0]*b,z=az+r[2]*b;
        const yaw=(Math.atan2(x,-z)+TAU)%TAU,elev=Math.atan2(ay,sqrt(x*x+z*z));
        const px=(yaw-navFirst)*navScale,py=navLevel-elev*navScale;
        const tx=floor((px+.5)/colors.scale),ty=floor((py+.5)/colors.scale);
        if(tx<0||ty<0||tx>=colors.w||ty>=colors.h)continue;
        const t=4*(ty*colors.w+tx);
        if(!bytes[t+3])continue;
        if(!tint){out[k]=bytes[t];out[k+1]=bytes[t+1];out[k+2]=bytes[t+2];continue}
        const sx=round(px/3),sy=round((py-120)/3),id=4*(sx+sy*navCols);
        const valid=sx>=0&&sx<navCols&&sy>=0&&sy<navRows&&tint[id+3];
        for(let q=0;q<3;q++)out[k+q]=valid?.76*tint[id+q]+.24*bytes[t+q]:.5*bytes[t+q];
      }
    }
    return out;
  }
  const depth=new Float32Array(w*h).fill(Infinity);
  for(let j=0,k=0;j<navCells;j++,k+=3){
    if(!cloud[k]&&!cloud[k+1]&&!cloud[k+2])continue;
    const x=cloud[k]-c.eye[0],y=cloud[k+1]-c.eye[1],z=cloud[k+2]-c.eye[2];
    const d=x*f[0]+y*f[1]+z*f[2];
    if(d<.08)continue;
    const u=.5*w+w/c.w*c.focal/d*(x*r[0]+y*r[1]+z*r[2]);
    const v=.5*h-h/c.h*c.focal/d*(x*a[0]+y*a[1]+z*a[2]);
    if(u<0||v<0||u>=w||v>=h)continue;
    const [i,l]=navCell(j);
    const src=4*(floor(l/colors.scale)*colors.w+floor(i/colors.scale));
    const size=clamp(round(.005*c.focal*w/c.w/d*(navGap(navOrigin,[cloud[k],cloud[k+1],cloud[k+2]]))),1,4);
    for(let dy=max(0,floor(v)-size);dy<min(h,floor(v)+size);dy++)for(let dx=max(0,floor(u)-size);dx<min(w,floor(u)+size);dx++){
      const p=dy*w+dx;
      if(d>=depth[p])continue;
      depth[p]=d;
      for(let l=0;l<3;l++)out[4*p+l]=tint?.86*tint[4*j+l]+.14*bytes[src+l]:bytes[src+l];
    }
  }
  return out;
}

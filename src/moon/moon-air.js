'use strict';
// Polar triangles reach beyond the geometric horizon. The radial spacing
// expands with altitude, keeping angular detail directly below the camera.
function moonFlightGrid(){
  const spokes=256,rings=168;
  const vertices=new Float32Array(3*(rings+1)*spokes);
  const indices=new Uint16Array(6*rings*spokes);
  for(let i=0,j=0;i<=rings;i++)for(let a=0;a<spokes;a++){
    const k=i*spokes+a,l=i*spokes+(a+1)%spokes;
    vertices[k*3]=cos(a*TAU/spokes);vertices[k*3+1]=sin(a*TAU/spokes);
    vertices[k*3+2]=i/rings;
    if(i===rings)continue;
    indices[j++]=k;indices[j++]=l;indices[j++]=l+spokes;
    indices[j++]=l+spokes;indices[j++]=k+spokes;indices[j++]=k;
  }
  return {vertices,indices};
}
function moonGlobalSun(s){
  const p=s.world.point;
  return add(add(mul(p.e,s.sun[0]),p.n,s.sun[1]),p.s,s.sun[2]);
}
function makeMoonAir(gl,program,grain){
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<5760)return ()=>false;
  const tile=gl.TEXTURE_2D;
  const common=`
    uniform highp sampler2D relief;
    uniform vec3 east,upward,south;
    uniform float altitude,base;
    const float R=1737400.;
    const float pi=3.14159265;
    vec2 address(vec3 n){
      return vec2(.5+atan(n.x,n.z)/(2.*pi),.5-atan(n.y,length(n.xz))/pi);
    }
    float elevation(vec2 uv){
      vec2 pair=textureLod(relief,uv,0.).rg;
      return dot(pair,vec2(127.5,32640.))-16384.;
    }`;
  const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 spoke;
    uniform vec3 right,up,forward;
    uniform vec2 lens;
    uniform float sweep;
    out vec3 position;
    out vec3 unitMoon;
    `+common+`
    void main(){
      float a=(altitude/R)*(exp(spoke.z*sweep)-1.);
      float ca=cos(a),sa=sin(a);
      unitMoon=upward*ca+(east*spoke.x+south*spoke.y)*sa;
      float h=elevation(address(unitMoon));
      float m=sin(a*.5);
      float radius=(R+h)*sa;
      position=vec3(spoke.x*radius,(h-base)-2.*(R+h)*m*m,spoke.y*radius);
      vec3 v=position-vec3(0.,altitude,0.);
      float z=dot(forward,v);
      gl_Position=vec4(lens*vec2(dot(right,v),dot(up,v)),z-max(1.,altitude*.015),z);
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec3 position;
    in vec3 unitMoon;
    out vec4 color;
    uniform sampler2D mosaic,grain;
    uniform bool hasColor;
    uniform vec3 sun;
    `+common+`
    // Project regolith on all three axes. One oblique projection turns
    // into streaks along an entire great circle as the ground turns.
    float grit(vec3 v,vec3 blend){
      vec3 samples=vec3(texture(grain,v.yz).b,texture(grain,v.zx).b,texture(grain,v.xy).b);
      return dot(samples,blend)-.5;
    }
    void main(){
      vec3 n=normalize(unitMoon);
      vec2 uv=address(n);
      vec2 texel=vec2(1./5760.,1./2880.);
      vec3 e=normalize(vec3(n.z,0.,-n.x)+vec3(.0000001,0.,0.));
      vec3 southward=cross(e,n);
      vec2 d=vec2(.74,0.);
      float dx=elevation(uv+d*texel)-elevation(uv-d*texel);
      float dz=elevation(uv+d.yx*texel)-elevation(uv-d.yx*texel);
      vec3 grad=e*(dx/max(.035,length(n.xz)))+southward*dz;
      vec3 normal=normalize(n-grad/2804.);
      float L=max(0.,dot(normal,sun));
      float ridge=clamp(dot(n-normal,sun),-.54,.54);
      vec3 p=n*R;
      vec3 weights=n*n;
      weights*=weights;
      weights/=dot(weights,vec3(1.));
      float sand=grit(p*.006,weights);
      float bed=grit(p*.00068,weights);
      float dust=grit(p*.000073,weights);
      float d2=length(position-vec3(0.,altitude,0.));
      float mixColor=.2+.66*smoothstep(800.,24000.,d2);
      vec3 albedo=hasColor?textureLod(mosaic,uv,clamp(log2(max(1.,d2/3900000.)),0.,5.)).rgb:vec3(.58,.57,.56);
      albedo=mix(vec3(.76,.742,.72),albedo*1.32,mixColor);
      float grainLight=1.+.41*sand+.245*bed+.16*dust;
      float illum=.12+.89*sqrt(L);
      vec3 bounce=vec3(.032,.04,.049);
      color=vec4(albedo*grainLight*max(.056,illum-.64*ridge)+bounce,1.);
    }`;
  const u=program(vs,fs,['east','upward','south','right','up','forward','altitude','base','sweep',
    'lens','relief','mosaic','grain','hasColor']);
  const {vertices,indices}=moonFlightGrid();
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  function tex(){
    const t=gl.createTexture();gl.bindTexture(tile,t);
    gl.texParameteri(tile,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(tile,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(tile,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    return t;
  }
  const heightMap=tex(),g=moonField.grid,bytes=new Uint8Array(g.length*2);
  for(let j=0;j<g.length;j++){
    bytes[j*2]=g[j]&255;bytes[j*2+1]=(g[j]+32768)>>8;
  }
  gl.texImage2D(tile,0,gl.RG8,5760,2880,0,gl.RG,gl.UNSIGNED_BYTE,bytes);
  const color=tex();
  gl.texImage2D(tile,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([152,148,143,255]));
  let painted=false;
  return (s,c)=>{
    const p=s.world.point,h=s.flight.height+1.66;
    const horizon=Math.acos(moonRadius/(moonRadius+h));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    gl.useProgram(u.p);gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(tile,heightMap);gl.uniform1i(u.relief,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(tile,color);gl.uniform1i(u.mosaic,1);
    if(lunarMaps.color&&!painted){
      gl.texImage2D(tile,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,lunarMaps.color);
      gl.generateMipmap(tile);gl.texParameteri(tile,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      painted=true;
    }
    gl.uniform1i(u.hasColor,painted?1:0);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(tile,grain);gl.uniform1i(u.grain,2);
    for(const k of ['right','up','forward'])gl.uniform3fv(u[k],c[k]);
    gl.uniform3fv(u.sun,moonGlobalSun(s));gl.uniform3fv(u.east,p.e);
    gl.uniform3fv(u.upward,p.n);gl.uniform3fv(u.south,p.s);
    gl.uniform1f(u.altitude,h);gl.uniform1f(u.base,moonElevation(p.lat,p.lon));
    gl.uniform1f(u.sweep,Math.log1p((horizon*1.25+.048)*moonRadius/h));
    gl.uniform2f(u.lens,2*c.focal/c.w,2*c.focal/c.h);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);gl.activeTexture(gl.TEXTURE0);
    return true;
  };
}

// A spherical ray intersection provides the same horizon, map registration
// and course on devices without large textures or a working WebGL context.
function moonAirPixels(s,c,w,h){
  const p=s.world.point,S=moonGlobalSun(s),e=p.e,n=p.n,v=p.s,R=moonRadius;
  const a=s.flight.height+1.66,r=R+a,d=a*(2*R+a);
  const image=new Uint8ClampedArray(w*h*4),color=lunarMaps.color;
  const f=c.focal*w/c.w,step=1/16;
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const u=(i+.5-w*.5)/f,b=(h*.5-j-.5)/f;
    const right=c.forward[0]+u*c.right[0]+b*c.up[0];
    const down=-(c.forward[1]+u*c.right[1]+b*c.up[1]);
    const ahead=c.forward[2]+u*c.right[2]+b*c.up[2];
    const disc=r*r*down*down-(1+u*u+b*b)*d;
    if(down<=0||disc<0)continue;
    const dist=d/(r*down+sqrt(disc)),dx=right*dist/R,dy=(r-down*dist)/R,dz=ahead*dist/R;
    const x=e[0]*dx+n[0]*dy+v[0]*dz,y=n[1]*dy+v[1]*dz,z=e[2]*dx+n[2]*dy+v[2]*dz;
    const lon=Math.atan2(x,z)/RAD,lat=Math.asin(clamp(y,-1,1))/RAD;
    const gx=moonElevation(lat,lon+step)-moonElevation(lat,lon-step);
    const gz=moonElevation(lat-step,lon)-moonElevation(lat+step,lon);
    const ct=max(.055,sqrt(max(0,1-y*y)));
    const slope=(gx*(z*S[0]-x*S[2])/(ct*ct)+gz*((x*S[0]+z*S[2])*y/ct-ct*S[1]))/3790;
    const light=clamp(.18+sqrt(max(0,S[0]*x+S[1]*y+S[2]*z-slope))-.62*slope,.16,1.42);
    const tx=(lon+180)*2048/360-.5,ty=clamp((90-lat)*1024/180-.5,0,1023);
    const ix=floor(tx),iy=floor(ty),sx=tx-ix,sy=ty-iy;
    const l=4*((ix&2047)+2048*iy),r0=4*(((ix+1)&2047)+2048*iy);
    const row=iy===1023?0:8192;
    const grit=.953+.094*walkSeed(floor(lon*920),floor(lat*920));
    for(let m=0;m<3;m++){
      const tone=color?lerp(lerp(color[l+m],color[r0+m],sx),lerp(color[l+row+m],color[r0+row+m],sx),sy):160-m*8;
      image[k+m]=10+(102+tone*.52)*light*grit;
    }
    image[k+3]=255;
  }
  return image;
}
function moonAirLayer(s,c,sky,world){
  const mix=smooth(((s.flight?.height||0)-moonHandoff*.53)/(moonHandoff*.47));
  if(!mix)return 0;
  const hardware=walkDevice&&walkDevice(s,c,true);
  world.hidden=!hardware;
  if(hardware){
    if(mix<1)sky.drawImage(world,0,0,W,H);
  }else{
    const cv=s.airCanvas??=document.createElement('canvas');
    const photo=s.info==='photo',scale=min(1,(moonInMotion(s)?492:1280)/max(W,H));
    const w=photo?world.width:round(W*scale),h=photo?world.height:round(H*scale);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const ctx=cv.getContext('2d'),image=ctx.createImageData(w,h);
    image.data.set(moonAirPixels(s,c,w,h));ctx.putImageData(image,0,0);
    sky.drawImage(cv,0,0,W,H);
  }
  return mix;
}

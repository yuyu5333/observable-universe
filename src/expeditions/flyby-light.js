'use strict';
// Draw a continuous sheet of measured radial samples. The first and
// last vertices of a row share a meridian. The shadow and visible
// passes read the same vertices, with longitude increasing eastward.
function makePhobosLight(gl,program){
  const surface=`#version 300 es
    precision highp float;
    precision highp int;
    uniform highp usampler2D radii;
    uniform int stepSize;
    const float rad=3.14159265359/360.;
    float radius(int col,int row){
      return .001*float(texelFetch(radii,ivec2((col+720)%720,clamp(row,0,360)),0).r);
    }
    void point(out vec3 p,out vec3 normal){
      int i=((gl_VertexID/2)*stepSize)%720,j=(gl_InstanceID+gl_VertexID%2)*stepSize;
      float a=float(i-360)*rad,b=float(180-j)*rad;
      float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
      vec3 ray=vec3(ca*cb,sa*cb,sb);
      float lengthAt=radius(i,j);
      p=ray*lengthAt;
      int d=int(clamp(round(1./max(.001,cb)),1.,24.));
      float east=(radius(i+d,j)-radius(i-d,j))/(float(d)*max(.003,cb));
      float north=radius(i,j-1)-radius(i,j+1);
      vec3 dr=vec3(-sa,ca,0.)*east+vec3(-ca*sb,-sa*sb,cb)*north;
      normal=(j==0||j==360)?ray:normalize(ray-dr/(lengthAt*2.*rad));
    }`;
  const depth=program(surface+`
    uniform mat3 source;
    void main(){
      vec3 p,n;point(p,n);
      gl_Position=vec4((p*source)*vec3(1.,1.,-1.)/14.25,1.);
    }`,`#version 300 es
    precision highp float;
    void main(){}`,['source','stepSize','radii']);
  const u=program(surface+`
    uniform mat3 view;
    uniform vec3 eye;
    uniform vec4 screen;
    out vec3 position,gradient;
    void main(){
      point(position,gradient);
      vec3 ray=(position-eye)*view;
      float range=dot(eye,view[2]);
      float t=-ray.z;
      // Fit a moving depth interval tightly around the moon.
      float zmin=max(.1,range-14.5),zmax=max(1.,range+14.5);
      float z=t+(t-zmax)*(2.*zmin/(zmax-zmin));
      gl_Position=vec4(ray.xy*screen.xy+screen.zw*t,z,t);
    }`,`#version 300 es
    precision highp float;
    in vec3 position,gradient;
    uniform mat3 source;
    uniform vec3 eye;
    uniform highp sampler2D shade,brightness;
    uniform bool hasMap,photograph,radial;
    out vec4 color;
    float daylight(vec3 p,float light){
      vec3 uvz=(p*source)*vec3(1.,1.,-1.)/28.5+.5;
      // Account for the full footprint of a 3x3 shadow tap on slopes.
      vec2 stepUV=1./vec2(textureSize(shade,0));
      float slope=sqrt(max(0.,1.-light*light))/max(.095,light);
      float reach=uvz.z-.0002-stepUV.x*(2.23*slope+.51);
      float lit=0.;
      for(int v=-1;v<=1;v++)for(int u=-1;u<=1;u++){
        float z=texture(shade,uvz.xy+vec2(u,v)*stepUV).r;
        lit+=smoothstep(reach-.00023,reach+.00023,z);
      }
      return lit/9.;
    }
    void main(){
      vec3 q=normalize(position);
      vec2 uv=vec2(.5+atan(q.y,q.x)*.159154943,.5-asin(clamp(q.z,-1.,1.))*.318309886);
      vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=round(dx.x);dy.x-=round(dy.x);
      vec2 map=textureGrad(brightness,uv,dx,dy).rg;
      if(photograph&&hasMap){
        color=vec4(map.g==0.?vec3(.055,.079,.107):vec3(map.g),1.);
        return;
      }
      vec3 n=normalize(gradient);
      vec3 facet=normalize(cross(dFdx(position),dFdy(position)));
      n=normalize(n+.18*facet);
      vec3 v=normalize(eye-position);
      if(radial){
        float z=clamp((length(position)-8.)/1.5,0.,4.);
        vec3 r=mix(vec3(38,34,76),vec3(53,122,155),min(1.,z));
        r=mix(r,vec3(113,207,196),clamp(z-1.,0.,1.));
        r=mix(r,vec3(235,198,124),clamp(z-2.,0.,1.));
        r=mix(r,vec3(233,119,84),clamp(z-3.,0.,1.));
        color=vec4(r*(.62+.38*max(0.,dot(n,v)))/255.,1.);
        return;
      }
      float mu=max(0.,dot(n,v)),light=max(0.,dot(n,source[2]));
      float visible=daylight(position,light);
      float disk=light/(light+mu+.055);
      float broad=textureLod(brightness,uv,1.65).r;
      float albedo=hasMap?clamp(1.+(map.r-.502+.62*(map.r-broad))*2.45,.35,1.59):1.;
      float diffuse=.462*light+.318*disk;
      vec3 warm=vec3(.979,.875,.786);
      vec3 bounce=vec3(.056,.033,.023)*max(0.,n.x);
      vec3 ambient=vec3(.031,.033,.036)+.016*(n.z*.5+.5)+bounce;
      vec3 result=ambient+visible*diffuse*warm;
      result*=mix(1.,albedo,.52+.48*visible);
      color=vec4(result,1.);
    }`,['source','view','stepSize','radii','eye','screen','brightness','shade','hasMap','photograph','radial']);
  const target=gl.TEXTURE_2D;
  const configure=()=>{
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  };
  const grid=gl.createTexture(),image=gl.createTexture(),shadow=gl.createTexture();
  const size=min(W,H)<530?1024:1536;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(target,grid);configure();
  const data=phobosSurvey.radii;
  gl.texImage2D(target,0,gl.R16UI,720,361,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,
    new Uint16Array(data.buffer,data.byteOffset,data.length));
  gl.bindTexture(target,image);configure();
  gl.texImage2D(target,0,gl.RG8,1,1,0,gl.RG,gl.UNSIGNED_BYTE,new Uint8Array([128,0]));
  gl.bindTexture(target,shadow);configure();
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texImage2D(target,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,target,shadow,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!complete)throw Error('Moon shadow unavailable');
  let received=false,lastSun;
  const strip=step=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(720/step+1)*2,360/step);
  return function renderMoon(c,m){
    const {eye,right,up,back,sun}=m;
    const x=norm(cross([0,0,1],sun)),frame=[...x,...cross(sun,x),...sun];
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(target,grid);
    if(!lastSun||dot(lastSun,sun)<.999999999){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(depth.p);
      gl.uniform1i(depth.radii,0);gl.uniform1i(depth.stepSize,1);
      gl.uniformMatrix3fv(depth.source,false,frame);
      strip(1);lastSun=sun;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.useProgram(u.p);
    gl.uniform1i(u.radii,0);gl.uniform1i(u.brightness,1);gl.uniform1i(u.shade,2);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(target,image);
    if(!received&&phobosSurvey.brightness){
      const src=phobosSurvey.brightness,values=new Uint8Array(src.length*2);
      for(let i=0;i<src.length;i++){
        values[2*i]=phobosSurvey.contrast[i];values[2*i+1]=src[i];
      }
      gl.texImage2D(target,0,gl.RG8,1440,720,0,gl.RG,gl.UNSIGNED_BYTE,values);
      gl.generateMipmap(target);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      received=true;
    }
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(target,shadow);
    gl.uniform1i(u.hasMap,received);
    gl.uniform1i(u.photograph,!!m.photo);gl.uniform1i(u.radial,!!m.radial);
    gl.uniformMatrix3fv(u.source,false,frame);
    gl.uniformMatrix3fv(u.view,false,[...right,...up,...back]);
    gl.uniform3fv(u.eye,eye);gl.uniform4f(u.screen,c.focal*2/c.w,c.focal*2/c.h,c.offX*2/c.w,-c.offY*2/c.h);
    const pixels=m.px*gl.canvas.height/c.h;
    const step=pixels<9?12:pixels<36?6:pixels<78?4:pixels<154?2:1;
    gl.uniform1i(u.stepSize,step);
    strip(step);
  };
}

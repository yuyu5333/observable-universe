'use strict';
function infallPixelRatio(w,h,dpr,frozen){
  return min(dpr||1,frozen?1.8:1.44,sqrt((frozen?2450000:1270000)/(w*h)));
}
// A finite freely falling observer, including the interior of the future
// horizon. Each screen direction samples the same inverse radii and
// angles as the software view. Disk emission and sky colors are artistic.
const infallLensShader=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 shade;
uniform mat3 frame;
uniform vec2 size,center,geometry,tableSize;
uniform float focal,time,cone,tilt;
uniform bool stars;
uniform sampler2D atlas,rayTable,noiseMap;
const float pi=3.14159265359;
const float tau=6.28318530718;
float rowValue(float x,int j){
  int i=int(min(2.*tableSize.x-1.,floor(x)));
  float a=texelFetch(rayTable,ivec2(i,j),0).r;
  float b=texelFetch(rayTable,ivec2(i+1,j),0).r;
  return mix(a,b,x-float(i));
}
float inverseRadius(float x,float phi){
  float at=phi*(tableSize.y/pi);
  int j=int(at);
  return mix(rowValue(x,j),rowValue(x,j+1),fract(at));
}
float noiseAt(vec2 at){return texture(noiseMap,at/256.).r;}
float clouds(vec2 at){
  float v=noiseAt(at)*.46;
  mat2 twist=mat2(1.61,1.28,-1.28,1.61);
  at=twist*at;v+=noiseAt(at)*.27;
  at=twist*at;v+=noiseAt(at)*.16;
  at=twist*at;v+=noiseAt(at)*.074;
  return v+noiseAt(twist*at)*.036;
}
vec3 skyColor(vec3 n,float shift){
  vec2 tex=vec2(.5+atan(n.x,n.z+.0000001)/tau,.5+asin(clamp(n.y,-1.,1.))/pi);
  vec4 f=textureLod(atlas,tex,0.);
  float x=dot(n,vec3(.84,-.39,-.373));
  float y=dot(n,vec3(.34,.91,-.2));
  vec2 drift=vec2(x+abs(n.z)*.37,y);
  float fold=clouds(drift*4.6+f.g*.15);
  float part=noiseAt(drift*51.+fold);
  float smoke=clouds(drift*15.+.48*f.gb);
  float layer=exp(-abs(y+(fold-.5)*.38)*6.);
  float lane=exp(-abs(y+(smoke-.51)*.17+.045)*20.)*smoothstep(.27,.74,fold);
  float haze=layer*(.48+part*.28)*pow(clamp(f.g*.65+.35*smoke,.02,1.),2.8);
  float dust=layer*f.b*fold*(.1+.53*smoke);
  vec3 warm=vec3(.8,.42,.228),cool=vec3(.16,.34,.82);
  vec3 diffuse=mix(cool,warm,smoothstep(-.35,.74,x+2.*fold-1.));
  vec3 film=diffuse*haze*2.31*(1.-.88*lane)+dust*vec3(.061,.12,.26);
  vec3 base=vec3(.005,.012,.032)+film+.021*diffuse*part;
  vec3 twinkle=mix(vec3(1.,.59,.31),vec3(.62,.82,1.),smoothstep(.52,1.33,shift+.5*(f.b-.5)));
  float intensity=pow(f.a,2.65)*1.59;
  base+=intensity*twinkle;
  return base*clamp(shift,.56,2.65);
}
float periodicGas(vec2 at){
  // Longitude wraps by a full turn. Use the local slope, otherwise the
  // mip filter draws a dark radial seam through the far side of the disk.
  vec2 dx=dFdx(at),dy=dFdy(at);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  return textureGrad(atlas,at,dx,dy).r;
}
vec3 gas(float u,float lon,float energy,float lz,float order){
  if(u<=.03125||u>=1./6.)return vec3(0.);
  float radius=1./u;
  float edge=smoothstep(6.,7.68,radius)*(1.-smoothstep(17.,32.,radius));
  float omega=u*sqrt(u);
  float ratio=sqrt(1.-3.*u)/(energy+lz*omega);
  float x=(lon-time*4.5*omega)/tau;
  float y=(radius-6.)/26.;
  // Two periodic material fields shear at the local circular rate.
  // A separate procedural phase slows the gas for legibility.
  float stream=periodicGas(vec2(x+y*.134,y));
  float curl=periodicGas(vec2(1.27-x,y*.72+.12*stream));
  float a=x*tau;
  vec2 local=vec2(cos(a),sin(a));
  float knot=clouds(local*3.64+vec2(y*23.,.23*stream));
  float eddy=clouds(local*14.7+vec2(knot*.79+y*134.,y*24.+curl));
  float yarn=noiseAt(vec2(y*360.+.88*curl,knot*2.31+local.y+local.x));
  float ray=pow(max(.01,1.-abs(2.*eddy-1.)),3.);
  float ridge=smoothstep(.62,.99,.35*knot+.57*curl+.61*stream);
  float hot=.075+3.4*stream*stream*stream*(.36+curl*1.58);
  hot*=.52+.66*eddy+.44*yarn+.39*ridge*ray;
  float taper=150.*u*u*edge;
  float strength=.86*taper*hot*clamp(ratio*ratio,.083,3.92);
  strength*=.56+.58*ridge+.37*yarn;
  float color=clamp((ratio-1.05)*.81+.53-y*.88+.21*(eddy-.41),0.,1.);
  vec3 deep=vec3(1.22,.175,.025);
  vec3 mid=vec3(1.,.55,.158);
  vec3 blue=vec3(.357,.685,.964);
  vec3 hue=mix(deep,mid,smoothstep(.06,.53,color));
  hue=mix(hue,blue,smoothstep(.57,1.,color));
  hue+=.14*pow(max(.0,stream),4.);
  return hue*strength*(1.-.12*order);
}
void main(){
  vec2 off=(uv*size-center)/(2.*focal);
  float q=dot(off,off);
  vec3 sight=frame*vec3(2.*off,1.-q)/(1.+q);
  float d=length(sight.xy);
  float psi=atan(d,-sight.z);
  vec2 tn=sight.xy/max(.0000001,d);
  float v=geometry.y;
  float energy=1.+v*sight.z;
  float si=sin(tilt),co=cos(tilt);
  float lz=geometry.x*sight.x*co;
  float fraction=(psi-cone)/(psi<cone?cone:pi-cone);
  float x=tableSize.x*(1.+sign(fraction)*pow(min(1.,abs(fraction)),1./3.));
  vec3 color=vec3(.00042,.00062,.00131);
  if(psi>cone&&stars){
    float bend=rowValue(max(tableSize.x+1.,x),int(3.*tableSize.y+1.));
    vec3 n=vec3(tn*sin(bend),cos(bend));
    color+=skyColor(n,1./max(.0001,energy));
  }
  if(psi>cone||geometry.x>6.){
    float phi=atan(si,-tn.y*co);
    float longitude=atan(tn.x*sin(phi),cos(phi)*co-tn.y*sin(phi)*si);
    vec3 ring=vec3(0.);
    for(int j=0;j<3;j++){
      float order=float(j);
      float u=inverseRadius(x,phi+pi*order);
      ring+=gas(u,longitude+pi*order,energy,lz,order);
    }
    color=color*exp(-1.84*dot(ring,vec3(.57,.35,.23)))+ring;
  }
  // Bounded radiance for an RGBA8 surface on mobile GPUs.
  shade=vec4(color/(1.+color),1.);
}`;
const infallBloomShader=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 shade;
uniform sampler2D scene;
vec3 spread(float size){
  vec3 light=textureLod(scene,uv,size).rgb;
  return light*light*1.47;
}
void main(){
  vec3 source=textureLod(scene,uv,0.).rgb;
  vec3 raw=source/max(vec3(.02),1.-source);
  vec3 bloom=.16*spread(1.55)+.33*spread(3.1)+.49*spread(4.65)+.78*spread(6.12);
  vec3 glow=raw+vec3(1.,.89,.76)*bloom;
  vec3 color=1.-exp(-glow);
  shade=vec4(pow(color,vec3(.92)),1.);
}`;
function makeInfallGPU(tab,field){
  const kit=voyageGPU();
  if(!kit)return null;
  const {gl}=kit;
  const lens=kit.program(voyageQuad,infallLensShader);
  const post=kit.program(voyageQuad,infallBloomShader);
  kit.texture(0,field.w,field.h,field.pixels);
  kit.texture(1,256,256,voyageGrain(256,47351),true,true);
  function sampler(unit,linear){
    const tex=kit.keep('Texture',gl.createTexture());
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,linear?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,linear?gl.LINEAR:gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }
  sampler(2,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,tab.width,tab.height,0,gl.RED,gl.FLOAT,null);
  const color=sampler(3,true);
  const target=kit.keep('Framebuffer',gl.createFramebuffer());
  let width=0,height=0,lastR=-1;
  return {...kit,draw(ctx,c,p,stars,frozen){
    const ratio=infallPixelRatio(c.w,c.h,devicePixelRatio,frozen);
    kit.start(c.w,c.h,ratio);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.activeTexture(gl.TEXTURE3);
    if(width!==kit.surface.width||height!==kit.surface.height){
      width=kit.surface.width;height=kit.surface.height;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
    }
    if(lastR!==p.r){
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,tab.width,tab.height,gl.RED,gl.FLOAT,tab.data);
      lastR=p.r;
    }
    gl.useProgram(lens.id);
    const u=lens.loc;
    gl.uniformMatrix3fv(u.frame,false,[...c.right,...c.up,...c.forward]);
    gl.uniform2f(u.size,c.w,c.h);gl.uniform2f(u.center,c.cx,c.h-c.cy);
    gl.uniform1f(u.focal,c.focal);gl.uniform1f(u.time,p.time);gl.uniform1f(u.cone,tab.cone);
    gl.uniform2f(u.geometry,p.r,p.speed);gl.uniform2f(u.tableSize,tab.half,tab.bins);
    gl.uniform1f(u.tilt,infallTilt);gl.uniform1i(u.stars,+stars);
    gl.uniform1i(u.atlas,0);gl.uniform1i(u.noiseMap,1);gl.uniform1i(u.rayTable,2);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE3);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(post.id);gl.uniform1i(post.loc.scene,3);
    gl.drawArrays(gl.TRIANGLES,0,3);
    ctx.drawImage(kit.surface,0,0,c.w,c.h);
  }};
}

'use strict';
const iceVertex=`#version 300 es
layout(location=0) in vec3 site;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 instance;
layout(location=3) in vec4 spin;
uniform mat3 frame;
uniform vec4 projection;
uniform float focalPixels;
out vec3 nLocal,pLocal,eyeLocal,sunLocal;
out vec3 surface;
out vec3 variation;
uniform vec3 sun;
void main(){
  float a=spin.x,b=spin.y;
  float u=cos(a),v=sin(a),m=cos(b),n=sin(b);
  mat3 rot=mat3(m,n,0., -n*u,m*u,v, n*v,-m*v,u);
  vec3 shape=vec3(.84+.23*sin(b*6.),.99+.21*cos(b*3.),.91+.2*cos(b*4.));
  float seed=spin.z*25.;
  float warp=.065*sin(seed+site.x*6.)*cos(site.z*7.-b)*sin(site.y*8.+seed);
  vec3 body=site*shape*(1.+warp);
  vec3 point=instance.xyz+rot*(instance.w*body);
  vec3 view=point*frame;
  gl_Position=vec4(view.xy*projection.zw+projection.xy*view.z,view.z-.05,view.z);
  gl_PointSize=max(1.,2.*focalPixels*instance.w/max(.02,view.z));
  nLocal=normal/shape;
  pLocal=body;
  eyeLocal=(-point)*rot;
  sunLocal=sun*rot;
  surface=point;
  variation=vec3(seed,spin.y,spin.z);
}`;
const iceFragment=`#version 300 es
precision highp float;
in vec3 nLocal,pLocal,eyeLocal,sunLocal,surface,variation;
uniform sampler2D grain;
out vec4 outColor;
float grit(vec3 p,vec3 w){
  vec3 sampleRGB=vec3(texture(grain,p.zy).r,texture(grain,p.xz).r,texture(grain,p.xy).r);
  return dot(sampleRGB,w)-.5;
}
void main(){
  vec3 norm=normalize(nLocal);
  vec3 eye=normalize(eyeLocal);
  vec3 weights=pow(abs(norm),vec3(3.));
  weights/=max(dot(weights,vec3(1.)),.001);
  vec3 p=pLocal+variation*vec3(.57,1.,1.7);
  // Derivative-filtered frost, facets and inclusions locked to each body.
  float s=grit(p*.025,weights);
  float m=grit(p*.089,weights);
  float cracks=grit(p*.18,weights);
  float fine=grit(p*.64,weights);
  float line=1.-smoothstep(.001,.034,abs(s+.08*m));
  float terrain=s+.42*m+.21*cracks+.053*fine;
  vec3 a=dFdx(pLocal),b=dFdy(pLocal);
  vec3 v1=cross(b,norm),v2=cross(norm,a);
  float det=dot(a,v1);
  vec3 bump=dFdx(terrain)*v1+dFdy(terrain)*v2;
  vec3 n=normalize(norm-.047*bump*sign(det)/max(.00000005,abs(det)));
  float diff=dot(n,sunLocal);
  float nv=clamp(dot(n,eye),0.,1.);
  float rim=pow(1.-nv,3.4);
  float occlusion=clamp(.92+terrain*.7-line*.12,.43,1.16);
  float frost=clamp(.59+s*.6+cracks*.35+fine*.49,0.,1.);
  vec3 rock=mix(vec3(.58,.55,.53),vec3(.91,.962,.995),frost);
  vec3 direct=vec3(1.,.891,.744)*(.18+.96*sqrt(max(0.,diff)))*smoothstep(-.16,.26,diff);
  float backlight=clamp(.36-.3*dot(eye,sunLocal),0.,1.);
  vec3 edge=vec3(.61,.8,1.)*rim*(.27+backlight*.61);
  vec3 fill=vec3(.094,.125,.176)*(.83+.41*frost)+vec3(.1,.085,.061)*max(0.,n.z);
  float spec=pow(max(0.,dot(n,normalize(sunLocal+eye))),22.+42.*frost);
  vec3 color=(rock*(direct+fill)*variation.z*occlusion+edge+vec3(.93,.9,.86)*spec*.61);
  float haze=smoothstep(12.,300.,length(surface));
  color=mix(color,vec3(.58,.65,.74),haze*.36);
  outColor=vec4(color,1.);
}`;
const iceGrains=`#version 300 es
precision highp float;
in vec3 sunLocal,variation,surface;
uniform mat3 frame;
uniform vec3 sun;
out vec4 outColor;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  p.y=-p.y;
  float r=dot(p,p);
  if(r>1.)discard;
  vec3 normal=frame*vec3(p,-sqrt(1.-r));
  float diffuse=max(0.,dot(normal,sun));
  vec3 color=vec3(.22,.26,.34)+vec3(.9,.82,.69)*sqrt(diffuse);
  color*=variation.z*mix(.85,1.23,fract(variation.x*8.));
  outColor=vec4(color,1.);
}`;
function ringGPUField(kit,groups){
  const {gl}=kit;
  const main=kit.program(iceVertex,iceFragment),small=kit.program(iceVertex,iceGrains);
  const chunks=groups.map((group,k)=>{
    const array=kit.keep('VertexArray',gl.createVertexArray());
    gl.bindVertexArray(array);
    let count=1;
    if(k){
      const mesh=iceMesh(k===2?3:1);
      kit.buffer(mesh);
      kit.attribute(0,3,6,0);kit.attribute(1,3,6,3);
      count=mesh.length/6;
    }
    const stream=kit.buffer(group.data.byteLength,gl.DYNAMIC_DRAW);
    kit.attribute(2,4,8,0,1);kit.attribute(3,4,8,4,1);
    return {group,array,stream,count};
  });
  gl.bindVertexArray(null);
  return (c,basis,scale)=>{
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
    for(let i=2;i>=0;i--){
      const {array,group,stream,count}=chunks[i];
      if(!group.count)continue;
      const {id,loc:u}=i?main:small;
      gl.useProgram(id);gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER,stream);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,group.data,0,group.count*8);
      gl.uniformMatrix3fv(u.frame,false,basis);
      gl.uniform4f(u.projection,2*c.cx/c.w-1,1-2*c.cy/c.h,2*c.focal/c.w,2*c.focal/c.h);
      gl.uniform3fv(u.sun,c.sun);gl.uniform1f(u.focalPixels,c.focal*scale);
      if(i)gl.uniform1i(u.grain,2);
      gl.drawArraysInstanced(i?gl.TRIANGLES:gl.POINTS,0,count,group.count);
    }
    gl.bindVertexArray(null);
  };
}

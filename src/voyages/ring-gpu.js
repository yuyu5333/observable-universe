'use strict';
function packRingTexture(profile){
  const w=1024,h=Math.ceil(profile.reduce((sum,a)=>sum+a.length,0)/w);
  const pixels=new Uint8Array(w*h),starts=new Int32Array(profile.length);
  let offset=0;
  for(const [i,field] of profile.entries()){
    starts[i]=offset;
    for(const a of field)pixels[offset++]=round(a*255);
  }
  return {w,h,pixels,starts};
}
const ringSampling=`float value(int i){
  return texelFetch(bands,ivec2(i&1023,i>>10),0).r;
}
float radiusRow(float cell,int level){
  float x=clamp(cell/float(1<<level)-.5,0.,float(70500>>level));
  int i=starts[level]+int(x);
  return mix(value(i),value(i+1),fract(x));
}
float opacity(float km,float footprint){
  if(km<72000.||km>142500.)return 0.;
  float u=km-71999.5;
  float lod=clamp(log2(max(1.,footprint)),0.,16.);
  float a=mix(radiusRow(u,int(lod)),radiusRow(u,int(lod)+1),fract(lod));
  return a*smoothstep(-.5,.5,min(km-72000.,142500.-km)/max(1.,footprint));
}`;
const ringFragment=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 result;
uniform sampler2D gas,bands,grain;
uniform int starts[18];
uniform vec4 screen;
uniform vec3 eye,sun;
uniform mat3 frame;
uniform float azimuth,along;
uniform bool planetOnly;
const float k=${oblate.toFixed(10)},r0=60268.,pi=3.14159265359;
${ringSampling}
void main(){
  vec2 q=(uv-screen.xy)*screen.zw;
  vec3 ray=normalize(frame*vec3(q,1.));
  vec3 o=eye/r0;
  float a=1.+k*ray.y*ray.y,b=dot(o,ray)+k*o.y*ray.y;
  float disc=b*b-a*(dot(o,o)+k*o.y*o.y-1.);
  float edge=max(.0001,.75*fwidth(disc));
  float first=(-b-sqrt(max(0.,disc)))/a;
  float cover=b<0.?smoothstep(-edge,edge,disc):0.;
  vec3 p=o+ray*first;
  vec3 normal=normalize(p+vec3(0,k*p.y,0));
  float limb=clamp(-dot(normal,ray),0.,1.);
  float light=dot(normal,sun);
  float day=smoothstep(-.12,.21,light);
  float gap=max(0.,-disc/a);
  float glow=b<0.?exp(-36.*gap)*(.095+.28*day):0.;
  float tSun=-p.y/sun.y;
  float km=length(p+tSun*sun)*r0;
  float footprint=max(1.,fwidth(km)*.72);
  float shade=tSun>0.?1.-pow(1.-opacity(km,footprint),1./abs(sun.y)):0.;
  vec2 st=vec2(.5+(atan(p.x,p.z)+azimuth)/(2.*pi),.5-asin(clamp(p.y/${saturnRatio.toFixed(9)},-1.,1.))/pi);
  vec2 dx=dFdx(st),dy=dFdy(st);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 sky=textureGrad(gas,st,dx,dy).rgb;
  float high=texture(grain,st*vec2(1.6,10.)).r-.5;
  sky*=1.+.025*high;
  float direct=(.2+.98*sqrt(max(0.,light)))*(.83+.17*limb)*(1.-.83*shade);
  vec3 scattering=mix(vec3(.35,.56,1.),vec3(1.,.87,.62),day);
  vec3 lit=sky*mix(.033,direct,day)+vec3(0.,.006,.021)*(1.-day);
  lit+=scattering*(.07+.31*day)*pow(1.-limb,3.9);
  vec3 col=lit*cover+(1.-cover)*glow*scattering;
  float alpha=cover+glow*(1.-cover);
  float d=-eye.y/(abs(ray.y)<1e-9?1e-9:ray.y);
  vec3 hit=eye+ray*d;
  float rad=length(hit.xz);
  float width=min(7300.,.65*fwidth(rad));
  vec2 local=vec2(ray.x*d+along,ray.z*d);
  // Small-scale clumping is illustrative and fades at the pixel footprint.
  vec2 wake=mat2(.964,-.266,.266,.964)*local;
  float g1=texture(grain,wake*vec2(.17,.61)).r-.5;
  float g2=texture(grain,wake*vec2(1.4,3.)).r-.5;
  float g3=texture(grain,local*vec2(7.,13.)).r-.5;
  if(!planetOnly&&d>0.&&rad>=72000.&&rad<=142500.){
    float before=d/r0<first?1.:1.-cover;
    float mu=max(.11,abs(ray.y));
    float blocked=opacity(rad,width);
    float projected=1.-pow(max(0.,1.-blocked),1./mu);
    float sunward=dot(hit,sun);
    float sep=dot(hit,hit)-sunward*sunward/(1.+k*sun.y*sun.y);
    float dark=sunward<0.?1.-smoothstep(.982,1.018,sep/(r0*r0)):0.;
    float ice=smoothstep(.03,.79,blocked);
    float rough=1.-smoothstep(.4,45.,d);
    float contrast=clamp(.9*g1+.83*g2+1.17*g3,-.94,.83);
    float factor=mix(1.,clamp(.87+contrast,.05,1.31),rough);
    float energy=(.59+.38*sqrt(blocked))*(1.-.92*dark)*(eye.y*sun.y<0.?.52:1.);
    vec3 band=mix(vec3(.77,.74,.74),vec3(.99,.91,.8),ice)*energy*factor;
    band+=vec3(.044,.076,.15)*(1.-factor);
    // Resolve the immediate vicinity into individually rendered solids.
    float localDust=smoothstep(.035,.64,d)*smoothstep(0.,.004,abs(eye.y));
    float coverRing=before*localDust*projected*mix(1.,clamp(1.+contrast*.7,.05,1.),rough);
    col=mix(col,band,coverRing);
    alpha=mix(alpha,1.,coverRing);
  }
  result=vec4(min(col,vec3(alpha)),alpha);
}`;
function makeRingGPU(scene){
  const kit=voyageGPU(true);
  if(!kit)return null;
  const {gl}=kit;
  const sheet=kit.program(voyageQuad,ringFragment);
  const table=packRingTexture(scene.profile),u=sheet.loc;
  kit.texture(0,scene.gas.w,scene.gas.h,scene.gas.data);
  kit.texture(1,table.w,table.h,table.pixels,true,false,true);
  kit.texture(2,256,256,voyageGrain(256,238808),true,true);
  gl.uniform1iv(u.starts,table.starts);
  gl.uniform1i(u.gas,0);gl.uniform1i(u.bands,1);gl.uniform1i(u.grain,2);
  const drawIce=ringGPUField(kit,scene.groups);
  let gap;
  return {...kit,draw(ctx,c,settled){
    const scale=min(settled?1.75:1.35,devicePixelRatio||1,sqrt((settled?2600000:1720000)/(c.w*c.h)));
    kit.start(c.w,c.h,scale);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    const basis=[...c.right,...c.up,...c.forward];
    gl.useProgram(sheet.id);
    gl.uniformMatrix3fv(u.frame,false,basis);
    gl.uniform4f(u.screen,c.cx/c.w,1-c.cy/c.h,c.w/c.focal,c.h/c.focal);
    gl.uniform3fv(u.eye,c.eye);gl.uniform3fv(u.sun,c.sun);
    gl.uniform1i(u.planetOnly,c.body?1:0);
    gl.uniform1f(u.azimuth,c.az);gl.uniform1f(u.along,c.x*.001);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(c.body){
      gap||=makeGapGPU(kit,table.starts);
      gap(c,basis,scene.wake);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    drawIce(c,basis,scale);
    ctx.drawImage(kit.surface,0,0,c.w,c.h);
  }};
}

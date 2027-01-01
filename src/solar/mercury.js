'use strict';
// The MDIS monochrome basemap spans −180° to 180° east. Keep the
// photometric shading inherent in the mosaic when model light is off.
const mercury=byId('mercury'),mdisMap={id:'mdis',width:1024,height:512};
const mercuryFrame={north:[0,1,0],east:[1,0,0],front:[0,0,1],sun:norm(mul(mercury.p,-1))};
function loadMercury(){
  const img=$('#mdis');
  if(mdisMap.requested||!img?.dataset?.map)return;
  mdisMap.requested=true;
  img.decoding='async';
  img.onerror=()=>{mdisMap.failed=true;lastHud=-1;dirty=true};
  img.onload=()=>{
    if(img.naturalWidth!==mdisMap.width||img.naturalHeight!==mdisMap.height){img.onerror();return}
    mdisMap.image=img;lastHud=-1;dirty=true;
  };
  img.src=img.dataset.map;
}
function mercurySampler(view,layer,field){
  const {east,north,front,sun}=view,out=new Uint8ClampedArray(4);
  return (x,y)=>{
    const d=1-x*x-y*y;
    if(d<=0){out.fill(0);return out}
    const z=sqrt(d);
    const project=v=>x*v[0]+y*v[1]+z*v[2];
    const u=.5+Math.atan2(project(east),project(front))/TAU;
    const v=.5-Math.asin(clamp(project(north),-1,1))/PI;
    const albedo=globeSample(field,u,v);
    const light=project(sun);
    const gain=layer==='lit'?.043+(.24+.96*sqrt(max(0,light)))*smooth((light+.066)/.16):1;
    const value=layer==='lit'?albedo*(1+.55*(1-albedo/255)):albedo;
    out[0]=out[1]=out[2]=value*gain;
    out[3]=255*clamp(d*240);
    return out;
  };
}
function makeMercuryGPU(contextChanged){
  const shader=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform int mode;
    uniform sampler2D mdis;
    const float pi=3.14159265359;
    void main(){
      float d=1.-dot(point,point);
      vec3 normal=vec3(point,sqrt(max(0.,d)));
      float u=.5+atan(dot(normal,east),dot(normal,front))/(2.*pi);
      float v=.5-asin(clamp(dot(normal,north),-1.,1.))/pi;
      vec2 uv=vec2(u,v);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x);dy.x-=round(dy.x);
      float albedo=textureGrad(mdis,uv,dx,dy).r;
      if(mode==1)albedo*=1.+.55*(1.-albedo);
      float light=dot(normal,sun);
      float gain=mode==1?.043+(.24+.96*sqrt(max(0.,light)))*smoothstep(-.066,.094,light):1.;
      float alpha=clamp(d/length(dFdx(point)),0.,1.);
      finalColor=vec4(vec3(min(1.,albedo*gain)*alpha),alpha);
    }`;
  return makeGlobeGPU(shader,[['mdis',mdisMap,'gray']],['mdis','lit'],contextChanged);
}
const mercuryRaster={
  hardware:makeMercuryGPU,software:(view,layer)=>mercurySampler(view,layer,globeField(mdisMap))
};
function drawMercury(c,p){
  if(p.size<14)return false;
  loadMercury();
  if(!mdisMap.image||mercuryRaster.failed)return false;
  const view=globeView(c,mercuryFrame,mercuryFrame.sun);
  try{paintGlobe(mercuryRaster,p,view,flags.model?'lit':'mdis',1)}
  catch{mercuryRaster.failed=true;lastHud=-1;return false}
  return true;
}
function mercuryCaption(){
  const label=(en,note)=>({name:mercury.name,en,source:'0.39 AU from Sun',note});
  if(mdisMap.failed||mercuryRaster.failed)return label('Map unavailable','Illustration');
  if(!mdisMap.image)return label('Loading map','Illustration');
  return label(flags.model?'Simulated light':'Observed mosaic','MESSENGER · MDIS');
}

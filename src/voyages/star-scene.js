'use strict';
// An illustrative palette. The readout always uses the model temperature.
function starColor(temp){
  const ramp=[[2400,1,.27,.064],[3530,1,.47,.14],[4900,1,.66,.27],
    [5800,1,.81,.46],[7200,1,.905,.75],[9750,.79,.9,1],[22000,.42,.68,1],
    [55000,.48,.85,1],[150000,.77,.94,1]];
  let i=0;
  while(i<ramp.length-2&&ramp[i+1][0]<temp)i++;
  const a=ramp[i],b=ramp[i+1],k=clamp((temp-a[0])/(b[0]-a[0]));
  return [1,2,3].map(j=>lerp(a[j],b[j],k));
}
function starAppearance(path,p){
  const t=p.time,heavy=path.massive;
  // A short, centered shutter on the visual properties keeps tightly
  // spaced thermal pulses legible. Readouts and diagram use the exact EEP.
  let logR=0,logT=0;
  for(let j=-4;j<=4;j++){
    const sample=stellarMoment(path,min(path.end,t+j*.19));
    const weight=(5-abs(j))/25;
    logR+=sample.logR*weight;logT+=sample.logT*weight;
  }
  const temp=10**logT,red=clamp((4550-temp)/1900);
  const protostar=1-smooth((t-2)/13);
  const remnant=heavy?smooth((t-81)/13):0;
  const flash=heavy?exp(-(((t-79.55)/(t<79.55?.76:2.52))**2)):0;
  const shock=heavy?smooth((t-78.45)/10):0;
  const shrink=heavy?smooth((t-77.03)/1.93):0;
  const eject=heavy?smooth((t-78.5)/4):smooth((t-77)/14);
  // Below the massive branch, use the track's age since the core
  // reached about 30,000 K. The fading law is a visual approximation.
  const elapsed=heavy?0:p.age-path.rows[1529].age;
  const shell=heavy?smooth((t-79)/5.2):smooth((logT-4.16)/.54)*(1-smooth((elapsed-12500)/41000));
  const wind=heavy?smooth((t-49)/19)*(1-smooth((t-79)/6)):
    (smooth((t-44)/6)*(1-smooth((t-50)/5))*.31+smooth((t-66)/9))*(1-smooth((t-87)/9));
  const giant=clamp(logR/2.62);
  let radius=logR<0?lerp(.205,.044,clamp(-logR/1.62)):.205+.108*giant;
  radius*=1-.42*protostar;
  radius=lerp(radius,.027,shrink);
  const color=starColor(temp);
  const tint=color.map((v,i)=>lerp(v,[.68,.86,1][i],shrink));
  return {time:t,tint,radius,cold:red,giant,wind,flash,shock,remnant,shell,heavy,
    exposed:heavy?shrink:smooth((t-86)/11),disk:protostar,eject,
    spin:.107*t+.11*sin(.21*t),expansion:heavy?max(t-79,0):max(t-78,0)};
}
function starFraming(s,v,w,h){
  const compact=w<690||h<530,core=s.mode==='core';
  const radius=core?.255:v.radius;
  const minSize=min(w,h);
  const size=radius*minSize*(w<h?1.19:compact?.92:.99)*s.zoom;
  return {cx:w*.5,cy:h*(w<h?.48:compact?.418:.423),r:size,
    w,h,unit:minSize*s.zoom,compact,core,yaw:s.yaw,pitch:s.pitch};
}
function stellarShellFrame(c){
  const view=voyageAxes({yaw:c.yaw+.39,pitch:c.pitch+.21,roll:-.42});
  return [...view.right,...view.up,...mul(view.forward,-1)];
}
function makeLifeScene(){
  const scene={sky:makeVoyageSky()};
  try{scene.gpu=makeLifeGPU()}
  catch(error){console.warn('Using software star projection.',error)}
  return scene;
}
function drawLifeScene(scene,s,p,ctx,w,h){
  if(s.mode==='hr')return drawLifeChart(scene,s,p,ctx,w,h);
  const v=starAppearance(s.path,p);
  const c=scene.camera=starFraming(s,v,w,h);
  const sky=voyageBasis({yaw:c.yaw,pitch:c.pitch,lens:.9*s.zoom},w,h);
  drawVoyageSky(ctx,sky,scene.sky,.74);
  if(scene.gpu&&!scene.gpu.lost())scene.gpu.draw(ctx,c,v,!s.playing&&!s.keys.size);
  else softwareLife(scene,ctx,c,v);
}

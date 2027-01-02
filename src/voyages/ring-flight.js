'use strict';
// Frame co-orbiting with a circular test particle. x is along-track
// displacement in meters, r is distance from the rotation axis in km,
// and h is signed height above the equatorial plane in meters.
const ringDuration=86,ringGM=37931206.23436167;
function ringTarget(value){
  const n=Number(value);
  return Number.isFinite(n)&&n>=ringMin&&n<=ringMax?round(n):128000;
}
function ringMeasure(radius){
  const cassini=readVims(radius);
  const ppsRadius=round(radius/ringStep)*ringStep;
  return {cassini,ppsRadius,pps:cassini?ringReading(ppsRadius):null,
    blocked:cassini?ringOpacity(cassini.tau):0,speed:sqrt(ringGM/radius)};
}
// Start with the actual globe's north vector, scale and framing. This also
// handles the edge-on and south-pole views without a pole singularity.
function ringDeparture(view,p,w,h){
  const n=view.north,tilt=Math.asin(clamp(n[2],-1,1));
  return {tilt,roll:Math.atan2(n[0],n[1]),cx:p.x/w,cy:p.y/h,
    lens:p.size*2400000/(saturnRadius*min(w,h)),az:Math.atan2(view.east[2],view.front[2])};
}
const ringTravel=[
  // time, height (m), radial offset (km), yaw, pitch, roll, focal/short edge
  [0,1000000000,2050000,0,-.43,.39,10],
  [9,112000000,209000,.06,-.34,.14,.85],
  [14,11400000,21300,.2,-.28,-.035,.85],
  [19,460000,5500,.35,-.21,-.09,.88],
  [24,16400,160,.42,-.27,-.05,.87],
  [29,790,6,.31,-.3,.03,.8],
  [34,105,.19,.12,-.22,.061,.76],
  [40,14,.012,-.125,-.056,.01,.73],
  [45,4.15,0,-.205,.055,-.03,.73],
  [52,0,0,.14,.1,.03,.77],
  [60,-1.45,0,.52,-.04,.08,.74],
  [67,-4.7,0,.24,-.11,.014,.78],
  [71,-21,-.025,-.06,.05,-.01,.78],
  [76,-560,-3,-.22,.18,.03,.77],
  [81,-105000,-600,-.26,.19,.09,.84],
  [86,-12200000,-2100,-.23,.16,.185,.91]
].map(([t,h,r,...rest])=>[t,Math.asinh(h),Math.asinh(r*1000),...rest]);
function ringFlightAt(s,t){
  const target=s.target,f=i=>voyageCurve(ringTravel,t,i);
  const k=smooth(t/9),launch=s.launch;
  let h=Math.sinh(f(1)),r=target+Math.sinh(f(2))*.001;
  let yaw=f(3),pitch=f(4),roll=f(5),lens=f(6),cx=.5,cy=.47;
  if(t<9){
    const a=launch?.tilt??.43;
    const end=Math.atan2(112000,target+209000);
    const d=2400000*pow(hypot(target+209000,112000)/2400000,k);
    const angle=lerp(a,end,k);
    r=d*cos(angle);h=d*sin(angle)*1000;
    pitch=lerp(-a,-.34,k);
    roll=lerp(launch?.roll??.39,.14,k);
    cx=lerp(launch?.cx??.5,.5,k);cy=lerp(launch?.cy??.47,.47,k);
  }
  // Coupling the opening field of view to distance prevents an apparent
  // retreat when the orthographic disc becomes a perspective scene.
  if(t<14){
    const initial=(launch?.lens||8.25)/2400000;
    const arrival=.85/hypot(target+21300,11400);
    lens=hypot(r,h*.001)*lerp(initial,arrival,smooth(t/14));
  }
  const x=1.12*(t-52);
  return {x,r,h,yaw,pitch,roll,lens,cx,cy,az:lerp(launch?.az??-.91,-1.07,smooth(t/28))};
}
function moveRingPilot(s,thrust,dt){
  const p=s.manual,b=voyageAxes({...p,yaw:p.yaw+(s.yaw||0),pitch:clamp(p.pitch+(s.pitch||0),-1.568,1.568)});
  const speed=clamp(abs(p.h)*.97,2.4,90000000)*(thrust.boost?4:1);
  const v=add(add(mul(b.forward,thrust.forward),b.right,thrust.right),b.up,thrust.up);
  const d=speed*dt/max(1,hypot(...v));
  const along=v[0]*d;
  p.x+=along;
  p.r=clamp(p.r+v[2]*d*.001,ringMin,ringMax);
  p.h=clamp(p.h+v[1]*d,-60000000,60000000);
}

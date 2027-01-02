'use strict';
// Staged camera paths over the same navigable terrain. Dates, vehicles
// and physically achievable speeds are not implied by either flight.
// A low-slope sample on the caldera floor, looking toward the wall.
// The atlas pin continues to mark the geographic center of the volcano.
const olympusFloor={id:'caldera',name:'Olympus Mons',lat:18.59765625,lon:226.50390625};
function findPass(h){
  const id=h?.get('pass')||h?.get('visit');
  return planetShows.find(o=>o.id===id);
}
function passagePlan(entry,h){
  const red=entry.host==='mars';
  const end=red?olympusFloor:bZones[0];
  // On b the origin is on the same great circle as the substellar
  // point and the ridge. Stellar elevation changes by the arc traveled.
  const v=moonFrame(end.lat,end.lon).n;
  const dusk=norm([v[0],v[1],0]);
  const from=red?groundFrame(6.88,237.61,marsDatum):
    moonAt(add(mul(dusk,cos(39*RAD)),[0,0,1],-sin(39*RAD)));
  const params=new URLSearchParams({at:from.lat+','+from.lon,start:'ground'});
  const time=Number(h.get('t'));
  return {id:entry.id,red,end,params,time:Number.isFinite(time)?max(0,time):0,
    paused:still||h.get('play')==='0'||(h.has('t')&&h.get('play')!=='1')};
}
// Seconds, along-track fraction, height above terrain in meters,
// camera pitch in degrees (Mars only). Gradual motion near the limb
// makes the first glimpse of the stellar disk easier to follow.
const calderaPath=[
  [0,0,1480000,-41],[2.8,.083,1180000,-48],[5.6,.208,866000,-49],
  [8.6,.451,560000,-51],[11,.713,293000,-54],[13,.872,130000,-55],
  [15,.956,45300,-52],[16.7,.989,11800,-44],[18.4,.9981,1980,-21],
  [20.3,.99981,157,-4.75],[22,.999986,14,1.78],[24,1,0,3.1]
];
const dawnPath=[
  [0,0,0],[1.7,.000004,8],[3.6,.00021,620],[5.1,.012,18000],
  [7.5,.118,319000],[9.2,.203,771000],[10.25,.242,824000],[13.7,.29,845000],
  [15.9,.415,871000],[18.5,.776,510000],[21.6,.986,65200],
  [23.5,.9992,4100],[25,.99997,262],[27,.999999,12],[28.4,1,0]
];
// Shape-preserving Hermite interpolation. Height varies logarithmically
// to keep the last few meters of the approach under control.
function passageCurve(path,time,key){
  let j=0;
  while(j<path.length-2&&path[j+1][0]<time)j++;
  const value=i=>key===2?Math.log1p(path[i][key]):path[i][key];
  const slope=i=>(value(i+1)-value(i))/(path[i+1][0]-path[i][0]);
  const derivative=i=>{
    if(i===0||i===path.length-1)return 0;
    const left=slope(i-1),right=slope(i);
    return left*right<=0?0:2*left*right/(left+right);
  };
  const dt=path[j+1][0]-path[j][0],u=clamp((time-path[j][0])/dt);
  const y=lerp(value(j),value(j+1),smooth(u))+
    dt*u*(1-u)*((1-u)*derivative(j)-u*derivative(j+1));
  return key===2?Math.expm1(y):y;
}
function startPassage(s,plan){
  startPlanetTrip(s,plan.end);
  const f=s.flight;
  if(!f)return;
  const path=plan.red?calderaPath:dawnPath;
  const seconds=path[path.length-1][0];
  Object.assign(f,{show:plan.id,path,seconds,paused:plan.paused});
  flyPassage(s,clamp(plan.time,0,seconds),0);
  save();
}
function flyPassage(s,time,dt){
  if(s.flight.show==='descent'){flyDescent(s,time,dt);return}
  const f=s.flight,path=f.path,red=path===calderaPath;
  const u=passageCurve(path,time,1),q=moonAlong(f.leg,u),bearing=moonCourse(f.leg,u,q);
  f.time=time;f.height=f.riseTo=passageCurve(path,time,2);
  const speed=dt?(u-f.progress)/dt:(passageCurve(path,time+.01,1)-u)*f.rate/.01;
  f.speed=max(0,speed*f.length);f.progress=u;s.zoom=1;
  if(red){
    s.tilt=passageCurve(path,time,3)*RAD;
    s.yaw=shortAngle(bearing+.27*(1-smooth(time/6.7))-.347*smooth((time-11)/12));
  }else{
    const dip=passDepression(s),alt=Math.asin(clamp(q.n[2],-1,1));
    const a=-dip-.092,b=alt-.22;
    const pitch=(a+b+sqrt((a-b)**2+.004))*.5;
    const end=smooth((time-23)/5.4);
    s.yaw=shortAngle(bearing-lerp(.159,.246,end));
    s.tilt=lerp(lerp(.094,pitch,smooth(time/4.58)),f.target.tilt,end);
  }
  tripLocation(s,f,q);
}
function seekPlanetTrip(s,time){
  const f=s?.flight;
  if(!f?.show||f.mode!=='route'||!Number.isFinite(time))return;
  f.paused=true;s.look=null;
  flyPassage(s,clamp(time,0,f.seconds),0);
  dirty=true;save();
}
function passageTitle(f){
  const t=f.time;
  if(f.approach?.up)return t<2?'Liftoff':t<6?'Ascent':'Orbit';
  if(f.approach?.lock&&t>=9.4)return t<13?'Jezero Crater':t<18?'Perseverance':'Touchdown';
  if(f.show==='descent')return t<4?'Approach':t<9?'Descent':t<13?'Final approach':'Touchdown';
  if(f.path===calderaPath)return t<8?'Olympus Mons':t<15?'Caldera':t<21?'Descent':'Touchdown';
  return t<6?'Night side':t<9?'First light':t<14?'Star rise':t<21?'Terminator':'Twilight ridge';
}
function passageHUD(f){
  const el=$('#pass-timeline'),visible=f.mode==='route'&&!!f.show;
  el.hidden=!visible;
  if(!visible)return;
  el.max=f.seconds;
  el.value=f.time;
  el.setAttribute('aria-valuetext',passageTitle(f)+' · '+f.time.toFixed(1)+' seconds');
  $('#moon-progress').hidden=true;
}

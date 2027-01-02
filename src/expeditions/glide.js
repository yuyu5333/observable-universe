'use strict';
// Free movement uses the same controls from boots to low-altitude
// flight. Heights are above terrain and the speeds are for exploration.
const expeditionSpeedLimit=7,expeditionCeiling=24000000;
const fieldBlend=7400,fieldOrbit=25400;
function flightGear(height){return height<2300?4:height<14000?5:height<fieldOrbit?6:expeditionSpeedLimit}
function expeditionAir(s,height,step=0){
  if(s.sunWatch)expeditionLight(s,0);
  const h=clamp(height,0,expeditionCeiling);
  return s.flight={planet:true,mode:'free',height:h,riseTo:h,speed:0,vertical:0,step:clamp(round(step),0,flightGear(h)),cruise:false};
}
function expeditionLift(s){
  if(s.drop||s.info)return;
  if(s.sortie)endSortie(s);
  if(s.flight?.show==='descent'){finishDescent(s);return}
  if(s.flight){
    if(s.flight.mode==='down')moonBrake(s);else expeditionLand(s);
  }else{
    suitEnd(s);releaseWalk(s);
    const f=expeditionAir(s,s.air);
    if(s.ground.approach)expeditionStream(s);
    f.riseTo=21;f.lift={pitch:s.tilt};s.air=s.vy=0;s.zoom=1;
  }
  dirty=true;save();
}
function expeditionLand(s){
  if(!s.flight)return;
  moonBrake(s);
  const f=s.flight;
  Object.assign(f,{mode:'down',from:f.height,pitch:s.tilt,lens:s.zoom,time:0,
    seconds:clamp(Math.log1p(f.height)*.64,1.13,6.2)});
  dirty=true;save();
}
function expeditionTwist(origin,point){
  const leg=moonLeg(origin,point);
  return leg.length>.00001?shortAngle(moonCourse(leg,1,point)-leg.bearing):0;
}
function expeditionAdvance(s,right,forward){
  const p=s.planet,k=moonRadius/p.origin.radius;
  const next=moonAdvance(expeditionPoint(s),s.yaw,right*k,forward*k);
  [s.x,s.z]=surfaceXZ(p.origin,next.point);
  if(s.exterior)s.exterior.face=shortAngle(s.exterior.face+shortAngle(next.yaw-s.yaw));
  s.yaw=next.yaw;
}
function expeditionFollow(s){
  const p=s.planet;
  const point=expeditionPoint(s);
  const height=s.flight?.height||0;
  const high=height>=fieldOrbit;
  const upper=height>840?(height>3000?2:1):0;
  const climbing=upper>(p.band||0);p.band=upper;
  if(height>1600&&p.id==='mars'&&!p.skyMap){
    preparePlanetPass(s);
  }
  const returned=p.high&&!high;p.high=high;
  const rotated=expeditionTwist(p.origin,point);
  // An instant landing uses the same surveyed grid as a walk from
  // the rover. Keep its origin fixed while bringing in wider maps.
  const anchored=returned&&s.flight?.approach?.lock&&p.origin===p.home;
  if(anchored)s.ground=expeditionGround(p,s.ground.approach);
  const shifted=returned&&!anchored||hypot(s.x,s.z)>4096||p.id==='mars'&&
    (marsWindow(point)!==s.ground.region||marsSwath(point)!==s.ground.swath||marsDistrict(point)!==s.ground.district);
  if(shifted){
    const before=p.origin,after=point;
    // Heading uses geographic north. Prints and trails use the old
    // tangent axes, so rotate only those when moving the origin.
    for(const foot of s.prints){
      [foot.x,foot.z]=surfaceXZ(after,surfacePosition(before,foot.x,foot.z));foot.yaw+=rotated;
    }
    s.trail=s.trail.map(t=>t&&surfaceXZ(after,surfacePosition(before,...t)));
    s.x=s.z=0;p.origin=after;s.ground=expeditionGround(p);
    expeditionFit(s);
  }
  const twist=shifted?0:rotated,nearPole=abs(twist-(p.twist||0))>.00006;
  p.twist=twist;
  if(returned||shifted||climbing||nearPole||p.lastX==null||hypot(s.x-p.lastX,s.z-p.lastZ)>12){
    p.lastX=s.x;p.lastZ=s.z;
    if(p.id==='mars'){
      if(s.solar)marsSunAt(s,point);
      if(!high)expeditionStream(s);
    }
    else alienSun(s);
  }
  if(!high)expeditionMesh(s,shifted);
}
function expeditionFly(s,dt){
  if(s.flight.mode==='route'){followPlanetTrip(s,dt);return}
  const f=s.flight,held=k=>Number(s.keys.has(k));
  if(f.leveling){
    if((f.leveling.t+=dt/.96)>=1)f.leveling=null;
    dirty=true;
  }
  if(f.recenter){
    const shift=f.recenter,t=clamp((shift.t+=dt)/.34);
    const u=1-smooth(t);
    f.offX=shift.x*u;f.offY=shift.y*u;f.ortho=shift.ortho*u;f.chart=shift.chart*u;
    if(t>=1){f.recenter=null;f.offX=f.offY=0}
    dirty=true;save();
  }
  const pitch=held('arrowup')-held('arrowdown'),turn=held('arrowright')-held('arrowleft');
  const climb=held('e')-held('q');
  const right=held('d')-held('a')+s.stick[0];
  const forward=held('w')-held('s')+s.stick[1]||(f.cruise?1:0);
  if(f.mode==='down'){
    const u=clamp((f.time+=dt)/f.seconds);
    f.height=exp(Math.log1p(f.from)*(1-smooth(u)))-1;
    s.tilt=lerp(f.pitch,clamp(f.pitch,-.22,.12),smooth(u));
    s.zoom=lerp(f.lens,clamp(f.lens,1,7),smooth(u));
    if(u>=1){
      s.flight=null;walkBound(s);s.trail.push(null,[s.x,s.z]);walkMode(s);
      s.air=s.vy=0;
    }
  }else{
    if(climb||pitch)f.lift=null;
    const limit=s.planet.satellite?flybyRate(s):Infinity;
    if(climb)f.riseTo=clamp(f.height+dt*climb*min(limit,max(5,f.height*.95,moonSpeeds[f.step]*.45)),2,expeditionCeiling);
    const wanted=abs(f.height-f.riseTo);
    if(wanted<.001&&!right&&!forward&&!climb&&!pitch&&!turn&&!f.speed&&!s.look)return;
    if(wanted){
      f.height=climb||wanted<.01?f.riseTo:lerp(f.height,f.riseTo,1-exp(-dt*3.6));
      if(f.lift)s.tilt=lerp(f.lift.pitch,-.392,smooth(f.height/21));
    }
    if(s.look)walkPan(s,dt);
    if(pitch||turn){
      s.yaw=shortAngle(s.yaw+turn*dt*1.58/s.zoom);
      s.tilt=walkPitch(s,s.tilt+pitch*dt*1.33/s.zoom);
    }
    const d=hypot(right,forward);
    f.step=min(f.step,flightGear(f.height));
    const speed=moonSpeeds[f.step]*(held('shift')?3:1);
    f.speed=min(1,d)*min(speed,limit/(1+f.height/s.planet.origin.radius));
    if(d){
      const step=dt*f.speed/d;
      expeditionAdvance(s,right*step,forward*step);
    }
    if(s.planet.satellite)protectFlyby(s);
  }
  expeditionFollow(s);dirty=true;save();
}
function expeditionKey(s,e,k){
  if(s.navcam){navKey(s,e,k);return true}
  if(k==='x'&&!s.drop&&canEnterNavcam(s)){
    if(!e.repeat)requestNavcam(s);
    return true;
  }
  if(s.transit)return phobosKey(s,e,k);
  if(s.depot&&depotKey(s,e,k))return true;
  if(s.flight?.show&&e.target===$('#pass-timeline')&&['arrowleft','arrowright','arrowup','arrowdown','home','end','pageup','pagedown'].includes(k))return true;
  if(s.instrument&&inspectionKey(s,e,k))return true;
  if(s.sortie&&sortieKey(s,e,k))return true;
  if(s.info&&e.target.closest('input,#field-grid')&&k!=='escape')return true;
  if(s.info||s.drop)return false;
  if(k==='y'&&s.planet.id==='mars'&&!s.flight&&!s.instrument){
    if(!e.repeat)visitIngenuity(s);return true;
  }
  if(s.sunWatch&&(k==='t'||k==='k')){
    if(!e.repeat){if(k==='k')phobosPlay(s);else followPhobos(s)}
    return true;
  }
  if(k==='t'){if(!e.repeat){if(s.flight?.mode==='route')moonBrake(s);expeditionAimStar(s)}return true}
  if(k==='k')return true;
  if(k==='r'){if(!e.repeat)restartExpedition(s);return true}
  if(s.flight&&k==='escape'&&!s.clean){
    if(s.flight.mode==='free')expeditionLand(s);else moonBrake(s);
    return true;
  }
  return false;
}

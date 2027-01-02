'use strict';
// The helmet and orbiting camera share one pair of boots. The lens
// turns independently at rest. When moving, the body follows the feet.
function suitBeat(s,extra=0){
  return shortAngle((s.foot<0?0:PI)+PI*(s.stride+extra)/(s.stepLength||.69));
}
function suitStart(s,pose){
  if(s.exterior||walkRemote(s)||s.flight||s.reel||s.echo)return;
  const group=s.planet?.marker&&!pose&&s.spots[0];
  const pair=group&&abs(shortAngle(s.yaw-Math.atan2(group.x-s.x,s.z-group.z)))<.19&&
    abs(hypot(s.x-group.x,s.z-group.z)-5.92)<.1;
  if(pair)s.yaw=shortAngle(Math.atan2(group.x-s.x,s.z-group.z)-.798);
  const companion=s.sortie&&!pose&&frameRotor(s);
  const angle=Math.atan2(s.sun[0],-s.sun[2]);
  const side=sin(angle-s.yaw)>0?1:-1;
  const e=s.exterior={face:shortAngle(s.yaw+PI-.53*side),tilt:s.tilt,zoom:s.zoom,
    beat:suitBeat(s),strength:0,length:s.stepLength||.69};
  if(pair||companion)e.face=shortAngle(s.yaw+PI+(companion?.144:-.18));
  const a=pose?.split(',').map(Number);
  if(a?.length===3&&a.every(Number.isFinite)){
    e.face=shortAngle(a[0]);e.tilt=clamp(a[1],-1.52,1.52);e.zoom=clamp(a[2],1,7);
    s.tilt=clamp(s.tilt,-1.32,.24);
  }else{
    s.tilt=-.136;s.zoom=1;
  }
  s.earthFocus=null;s.look=null;
}
function suitEnd(s){
  if(!s.exterior)return;
  const {tilt,zoom}=s.exterior;
  if(s.sortie)helmetRotor(s);
  s.exterior=null;s.greeting=null;s.tilt=tilt;s.zoom=zoom;
  walkMode(s);
}
function suitToggle(s){
  if(s.info||s.drop||s.restoring||s.flight||walkRemote(s)||s.reel)return;
  if(s.exterior)suitEnd(s);
  else{suitStart(s);walkMode(s)}
  dirty=true;
}
function suitView(s,w,h){
  const yaw=moonGroundYaw(s);
  const close=smooth((s.zoom-1)/1.6);
  const ground=walkFloor(s.mesh,s.x,s.z);
  const target=ground+lerp(.935,1.619,close)+s.air*lerp(.866,1,close);
  const distance=3.03;
  const other=s.planet?.marker&&s.spots[0];
  const range=other?hypot(s.x-other.x,s.z-other.z):Infinity;
  const diff=other?shortAngle(Math.atan2(other.x-s.x,s.z-other.z)-yaw):0;
  const pair=smooth((range-2.1)/2.3)*(1-smooth((range-8)/10))*
    (1-smooth((abs(diff)-.94)/.57))*(1-close);
  const depot=s.depot?sampleBoom(s,close):null;
  const a=-sin(yaw+(depot?.turn||0)),b=cos(yaw+(depot?.turn||0));
  const pan=pair*clamp(diff*.323,-.286,.286)+(depot?.pan||0);
  const focal=min(h*.972,w*lerp(depot?.limit||1.968,.741,pair))*s.zoom;
  // Trace the boom outward. Raise it above slopes, footpads and
  // adjacent equipment before they can obscure the center of the suit.
  let pitch=clamp(s.tilt,-1.32,.24);
  const near=!s.wild&&(s.planet?range<9:hypot(s.x,s.z)<10||s.rover&&hypot(s.x-s.rover.x,s.z-s.rover.z)<5);
  for(let i=1;i<=18;i++){
    const d=distance*i/18;
    const x=s.x+a*d,z=s.z+b*d,floor=walkFloor(s.mesh,x,z);
    let clear=.164;
    if(near)for(const o of s.obstacles){
      const t=smooth((o.r+.06-hypot(x-o.x,z-o.z))/.4);
      if(!t)continue;
      const top=o.tube?.04:o===s.spots[0]?[7.2,3.23,4.22,2.18][s.index]:o===s.rover?1.65:o===s.spots[1]?o.h+.16:2.24;
      clear=max(clear,t*top);
    }
    pitch=min(pitch,Math.atan2(target-floor-clear,d));
  }
  const span=distance*cos(pitch);
  const rig={eye:[s.x+a*span,target-distance*sin(pitch),s.z+b*span],tilt:pitch,focal,pan};
  if(depot&&h<=480&&w>h){
    rig.focal*=.8+.2*close;
    rig.eye[1]+=.22*(1-close);
  }
  if(s.sortie)rotorPortrait(s,rig,w,h,close);
  return rig;
}
function suitTurn(s,dt){
  const e=s.exterior;
  const target=s.yaw+Math.atan2(s.strafe,s.forward);
  const turn=shortAngle(target-e.face);
  // Limit rotation in a single step. Lock exactly onto straight paths.
  e.face=shortAngle(e.face+(still?turn:clamp(turn,-8*dt,8*dt)));
}
function suitAdvance(s,d,dt){
  const e=s.exterior;
  const wanted=still||s.air||s.vy?0:min(1,s.pace*.68);
  e.strength+=clamp(wanted-e.strength,-dt*6,dt*8);
  e.length=s.stepLength;
  if(!s.air&&!s.vy)e.beat=suitBeat(s,d);
}
function walkPitch(s,value){
  return s.exterior?clamp(value,-1.32,.24):clamp(value,s.planet&&s.flight?-PI/2:-1.52,s.follow?.13:1.52);
}

'use strict';
// Mars coordinates use east, north and prime-meridian axes. In the
// adopted synchronous orientation, Phobos +X faces Mars, +Z is north.
function inPhobosFrame(v){
  const q=phobosCourse.axes;
  return [-dot(v,q.n),-dot(v,q.e),v[1]];
}
function encounterPose(t,entry,target,cy){
  const {axes,orbit,begin,entry:end,meridian}=phobosCourse;
  const settle=smooth((t-begin)/4.66);
  const swing=passageCurve(encounterTrack(),t,1);
  const range=passageCurve(encounterTrack(),t,2);
  const lat=passageCurve(encounterTrack(),t,3);
  const relative=moonFrame(lat,meridian+swing);
  const position=add(mul(axes.n,orbit),relative.n,range);
  const q=moonAt(position);
  const turn=smooth((t-41.7)/1.8),approach=smooth((t-42.94)/(end-42.94));
  const anchor=groundFrame(lerp(q.lat,target.lat,approach),lerp(q.lon,target.lon,approach),marsDatum);
  const distance=lerp(hypot(...position),marsDatum*bEyeDistance*.001,approach);
  const aim=moonFrame(lerp(lat,anchor.lat,turn),lerp(meridian+swing,anchor.lon,turn));
  const bank=(1-settle)*entry[0];
  const right=add(mul(aim.e,cos(bank)),aim.s,sin(bank));
  const local=v=>[dot(v,anchor.e),dot(v,anchor.n),dot(v,anchor.s)];
  const zoom=lerp(entry[1],1.03,settle)+.05*approach;
  const height=distance*1000-marsDatum-1.66;
  return {height,anchor,range:hypot(...add(mul(anchor.n,distance),axes.n,-orbit)),zoom,
    x:(1-settle)*entry[2],y:lerp(entry[3],cy-.5,settle),
    right:local(right),up:local(cross(aim.n,right)),forward:local(mul(aim.n,-1))};
}
function phobosProjection(s,c){
  const frame=passFrame(s),q=frame.q;
  const offset=add(mul(q.n,frame.r*marsDatum*.001),phobosCourse.axes.n,-phobosCourse.orbit);
  const eye=inPhobosFrame(offset);
  const body=v=>inPhobosFrame(add(add(mul(q.e,v[0]),q.n,v[1]),q.s,v[2]));
  const back=body(mul(c.forward,-1)),right=body(c.right),up=body(c.up);
  const sun=inPhobosFrame(frame.sun),depth=dot(back,eye),distance=hypot(...eye);
  if(distance<=14.5||depth<=-14.5)return null;
  // Omit a moon behind the planet, including on the opposite hemisphere
  // after a manual takeover. Values are identical for both renderers.
  const along=dot(offset,q.n),near=frame.r*marsDatum*.001;
  if(along>0&&along*near<distance*distance&&near*sqrt(max(0,1-(along/distance)**2))<marsDatum*.001)return null;
  // Test the enclosing sphere against the four frustum planes. The
  // center may be outside the view while the limb is still visible.
  const rx=-dot(right,eye),ry=dot(up,eye),ox=c.w/2+c.offX,oy=c.h/2+c.offY;
  const outside=(d,a)=>d*c.focal+depth*a < -14.5*hypot(c.focal,a);
  if(outside(rx,ox)||outside(-rx,c.w-ox)||outside(ry,oy)||outside(-ry,c.h-oy))return null;
  const scale=c.focal/max(.1,depth);
  const x=ox+scale*rx,y=oy+scale*ry;
  const mode=journey.study?.mode;
  return {eye,right,up,back,depth,distance,sun,x,y,px:scale*11.1,
    photo:mode==='hrsc'&&!!phobosSurvey.brightness,radial:mode==='radius'};
}
function releaseEncounter(s){
  const f=s.flight,c=f.encounter,p=s.planet;
  const q=c.anchor;
  const yaw=atanBearing(c.forward,c.right);
  const flat=[cos(yaw),0,sin(yaw)];
  const tilt=Math.asin(clamp(c.forward[1],-1,1));
  const roll=Math.atan2(dot(c.right,cross(flat,c.forward)),dot(c.right,flat));
  if(abs(roll)>1e-6)f.leveling={roll,t:0};
  f.encounter=null;
  s.x=s.z=0;s.trail=[[0,0]];s.tilt=tilt;s.yaw=yaw;
  p.twist=0;p.origin=q;
  s.ground=marsGround(q);
  expeditionFit(s);marsSunAt(s,q);
  expeditionStream(s);
  function atanBearing(v,r){
    return hypot(v[0],v[2])<1e-8?Math.atan2(r[2],r[0]):Math.atan2(v[0],-v[2]);
  }
}

// The two frames share a radial height, but controls use speed along
// Mars's surface. Limit displacement near the moon in orbital space.
const flybyClearance=18;
function flybyOffset(s){
  const km=(s.flight.height+marsDatum+1.66)*.001;
  return add(mul(expeditionPoint(s).n,km),phobosCourse.axes.n,-phobosCourse.orbit);
}
function flybyRange(s){return hypot(...flybyOffset(s))}
function flybyRate(s){
  if(!s.planet.satellite||s.flight.height<4e6||s.flight.height>8e6)return Infinity;
  return max(1600,570*(flybyRange(s)-flybyClearance));
}
function protectFlyby(s){
  const f=s.flight;
  if(f.height<5.95e6||f.height>6.01e6)return;
  const v=flybyOffset(s),range=hypot(...v);
  if(range>=flybyClearance)return;
  // Keep the camera outside the irregular body and allow sliding
  // sideways or reversing immediately after a head-on approach.
  const q=phobosCourse.axes;
  const corrected=add(mul(q.n,phobosCourse.orbit),range>1e-9?mul(v,1/range):q.n,flybyClearance);
  f.riseTo=f.height=hypot(...corrected)*1000-marsDatum-1.66;
  [s.x,s.z]=surfaceXZ(s.planet.origin,moonAt(corrected));
  f.speed=0;f.cruise=false;
}

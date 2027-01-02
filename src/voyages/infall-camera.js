'use strict';
// The original radial line points along +Z. Tilt and camera roll are
// viewing choices and do not vary with the object's measured mass.
const infallTilt=.246;
const infallSizes=[[0,.139],[18,.158],[26,.193],[42,.248],[57,.296],[72,.336],[86,.37],[104,.397]];
function infallYaw(facing,r){
  return facing==='out'?-PI:facing==='rim'?-infallShadow(r)-.026:0;
}
function infallTurn(c,facing,r){
  const aim=infallYaw(facing,r),delta=c.yaw-aim;
  const angle=Math.atan2(sin(delta),cos(delta));
  if(abs(angle)+abs(c.pitch)+abs(1-c.zoom)<.005)return null;
  return {start:aim+angle,pitch:c.pitch,zoom:c.zoom,t:0};
}
function infallFrame(s,p,w,h){
  const cone=infallShadow(p.r);
  const minSize=min(w,h),compact=w<690||h<530;
  const nominal=voyageCurve(infallSizes,p.time);
  const span=nominal/(2*Math.tan(.5*cone));
  const angle=infallYaw(s.facing,p.r);
  const q=s.turn?smooth(s.turn.t):1;
  const base=s.turn?lerp(s.turn.start,angle,q):angle;
  const yaw=s.yaw+base;
  const pitch=s.pitch+(s.turn?s.turn.pitch*(1-q):0);
  const zoom=s.zoom*(s.turn?lerp(s.turn.zoom,1,q):1);
  // Widen the lens when turning toward the outer sky. Stereographic
  // projection keeps circles round and supports fields wider than 180°.
  const look=smooth(Math.acos(clamp(cos(yaw),-1,1))/PI);
  const lens=lerp(span,min(.346,span),look);
  const roll=-.192+.152*smooth(p.time/72)+.124*sin(p.time*.045);
  const axes=voyageAxes({yaw,pitch,roll});
  return {...axes,w,h,cx:w*.5,cy:h*(w<h?.475:compact?.416:.426),
    focal:lens*minSize*zoom,cone,yaw,pitch,zoom,roll,compact};
}
function infallSight(c,x,y){
  const a=(x-c.cx)/(2*c.focal),b=(c.cy-y)/(2*c.focal);
  const d=a*a+b*b;
  return mul(add(add(mul(c.forward,1-d),c.right,2*a),c.up,2*b),1/(1+d));
}
function infallDiskPlane(x,y){
  // p(φ) = Z cos φ + tangent sin φ in each ray's orbital plane.
  const phi=Math.atan2(sin(infallTilt),-y*cos(infallTilt));
  const lon=Math.atan2(x*sin(phi),cos(phi)*cos(infallTilt)-y*sin(phi)*sin(infallTilt));
  return {phi,lon};
}
function infallDiskShift(u,energy,Lz){
  // Received/emitted frequency for a circular emitter. Lz belongs to
  // the past-directed ray, hence the plus sign in the denominator.
  return sqrt(1-3*u)/(energy+Lz*u*sqrt(u));
}
function infallDiskLight(u){
  if(u<=1/32||u>=1/6)return 0;
  return 150*u*u*smooth((1/u-6)/1.68)*smooth((32-1/u)/15);
}

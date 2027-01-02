'use strict';
// Mass sets length and clock units. The chosen radial orbit and camera
// are the same thought experiment at two very different mass scales.
const infallDuration=104;
const infallKeys=[[0,42],[18,24],[26,14],[42,6],[57,3],[72,2],[86,1.1],[104,.28]];
const infallStops=[[0,'Start'],[18,'Disk'],[42,'Edge'],[57,'Light'],[72,'Horizon'],[86,'Inside']];
function infallTarget(id){
  const large=id==='m87-star';
  // IAU nominal solar GM and exact c, in kilometers and seconds.
  const mass=large?6.5e9:4e6;
  const length=mass*1.3271244e11/(299792.458**2);
  return {id:large?'m87-star':'sgr-a',name:large?'M87*':'Sgr A*',mass,
    length,unit:length/299792.458,label:large?'6.5 billion M☉':'4 million M☉'};
}
function infallRadialClock(r){
  // Proper time left until r = 0 for a fall from rest at infinity.
  return sqrt(2*r)*r/3;
}
function infallReception(r){
  // Primitive of -du/dr for radial outward signals at infinity, where
  // u is retarded time. Only differences outside r=2 are meaningful.
  const x=sqrt(r/2);
  return 4*(x*x*x/3+x*x/2+x+Math.log(x-1));
}
function infallMoment(target,time){
  time=clamp(time,0,infallDuration);
  const r=voyageCurve(infallKeys,time);
  const speed=sqrt(2/r);
  const start=infallKeys[0][1],unit=target.unit;
  const left=infallRadialClock(r)*unit;
  const local=infallRadialClock(start)*unit-left;
  const remote=r>2?(infallReception(start)-infallReception(r))*unit:null;
  return {time,r,speed,left,local,remote,signal:max(0,1-speed),distance:r*target.length};
}
function infallClock(n){
  if(!Number.isFinite(n))return 'No arrival';
  if(n<60)return n.toFixed(1)+' s';
  const secs=round(n);
  if(secs<3600)return floor(secs/60)+'m '+String(secs%60).padStart(2,'0')+'s';
  if(secs<86400)return floor(secs/3600)+'h '+String(floor(secs/60)%60).padStart(2,'0')+'m';
  return floor(secs/86400)+'d '+String(floor(secs/3600)%24).padStart(2,'0')+'h';
}

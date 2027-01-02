'use strict';
// Returnable sample tube and its attached handling glove. The seal is
// at negative u. In the PDS azimuth convention positive u points toward
// the glove. The combined length is 186 mm. The profiles are illustrative.
function tubeFrame(s,o){
  const a=sin(o.axis),b=-cos(o.axis);
  const y=t=>walkFloor(s.mesh,o.x+a*t,o.z+b*t);
  const slope=(y(.083)+.015-y(-.078)-.013)/.161;
  const axis=norm([a,slope,b]),out=[-b,0,a],up=cross(out,axis);
  // A rigid assembly rests on its end flanges. Use the rendered surface
  // triangles here, including the modeled microrelief between DEM posts.
  let h=-Infinity;
  for(let i=0;i<=24;i++){
    const t=(i-12)*.00765;
    const radius=t>.061?.015:t<-.069?.013:.0115;
    h=max(h,y(t)-slope*t+radius);
  }
  return {axis,up,out,center:[o.x,h,o.z]};
}
function drawTube(s,kit,o,detail){
  const {tube,box,face}=kit;
  const {center,axis,up,out}=tubeFrame(s,o);
  const pearl=[229,224,208,5],ti=[165,161,151,20],band=[202,145,52,20];
  const alloy=[199,198,188,20],ink=[29,30,34,0],dark=[88,82,74,20],bronze=[126,83,29,20];
  const at=u=>add(center,axis,u*.001);
  const ring=(a,b,r,m=ti,t=r,n=detail?36:8,open=true)=>tube(at(a),at(b),r*.001,m,t*.001,n,open);
  if(!detail){
    ring(-93,-72,12.9,ti,11,8,false);
    ring(-72,43,11.05,pearl);
    ring(43,93,13.8,band,13.8,8,false);
    return;
  }
  // Seal, race and bright insulating coating.
  ring(-92.2,-90.9,10.8,dark,12.1,40,false);
  ring(-93,-92.1,8.4,ti,8.9,40,false);
  ring(-91,-88,12.1,alloy,12.5);
  ring(-88,-85.4,12.5,dark,11.1);
  ring(-85.4,-75,11.1,ti);
  ring(-79.6,-77.7,12.9,alloy,12.9,40,false);
  ring(-77.7,-73,12.9,ti,11.25);
  ring(-73,-72,11.25,bronze);
  ring(-72,34,11.25,pearl);
  ring(34,35,11.25,bronze);
  ring(35,47,11.25,band,10.46);
  ring(47,57,10.46,dark);
  ring(57,60,10.46,band,12.58);
  // The grip has two flanges, inset rings and six external ribs.
  ring(60,62,12.58,bronze,15);
  ring(62,65,15,band);
  ring(65,67,15,alloy,12.5);
  ring(67,84,12.5,band);
  ring(84,86,12.5,bronze,14.78);
  ring(86,88,14.78,band);
  ring(88,89.5,14.78,ti,10.15);
  ring(89.5,92,10.15,dark,10.15,36,false);
  ring(92,93,7,band,6.6,36,false);
  for(const t of [37,43,52,55,69,81,90])ring(t,t+.55,t<49?11.26:t<60?10.6:t<88?12.7:10.4,ink);
  const side=t=>add(mul(out,cos(t)),up,sin(t));
  for(let i=0;i<6;i++){
    const v=side(i*PI/3);
    box(add(at(75.4),v,.013),[.0125,.002,.0035],band,[axis,v,cross(axis,v)]);
    if(i%3===0){
      const p=at(40.6);
      tube(add(p,v,.0104),add(p,v,.0115),.00237,ink,.00212,14);
      tube(add(p,v,.0115),add(p,v,.0116),.00158,alloy,.00151,14);
    }
  }
  // Mark the physical serial, independent of the visit count. The
  // position around the tube is chosen for readability in the model.
  const digits=[0x7b6f,0x2c97,0x73e7,0x73cf,0x5bc9,0x79cf,0x79ef,0x7292,0x7bef,0x7bcf];
  let column=0;
  for(const d of String(o.record.serial)){
    for(let j=0;j<5;j++){
      const n=side(.46+j*.139),v=cross(n,axis);
      for(let i=0;i<3;i++)if(digits[d]&(1<<(j*3+2-i))){
        const p=add(at(13+1.52*(column+i)),n,.01136);
        face(p,mul(axis,.00156),mul(v,.00163),ink,n);
      }
    }
    column+=4;
  }
}
function depotHardware(s){
  if((s.flight?.height||0)>100)return noStones;
  const kit=craftKit();
  for(const o of s.depot.points){
    const r=depotDistance(s,o);
    if(r<132)drawTube(s,kit,o,r<9);
  }
  return new Float32Array(kit.vtx);
}

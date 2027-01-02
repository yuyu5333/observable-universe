'use strict';
// The 10 positions form a single walkable site on the same HiRISE
// terrain as the rover. The sol 693 stop is beyond the northern end.
function depotSite(index){
  const o=depotSamples[index];
  const center=groundFrame(o.lat,o.lon,marsDatum);
  const yaw=index===9?2.58:.79;
  const stand=surfacePosition(center,-2.08*sin(yaw),2.08*cos(yaw));
  return {lat:stand.lat,lon:stand.lon,sol:693,name:'Three Forks',depot:index,yaw,tilt:-.495};
}
function depotPlan(h){
  const n=Number(h.get('tube'));
  const index=Number.isInteger(n)&&n>=1&&n<=10?n-1:0;
  const place=depotSite(index),params=new URLSearchParams(h);
  const saved=readLandingNumbers(params,'walk',7);
  const restore=saved&&hypot(saved[0],saved[1])<=6000&&landingAnchor(params,'at',marsDatum);
  if(!restore){
    params.set('at',[place.lat,place.lon].join(','));
    for(const k of ['walk','origin','agl'])params.delete(k);
    if(!params.has('start'))params.set('start','ground');
  }
  params.set('sol','693');
  const seen=Number(params.get('logged'));
  return {params,index,place,restore,logged:Number.isInteger(seen)&&seen>0&&seen<1024?seen:0};
}
function depotHash(s){
  const d=s.depot;
  return '&tube='+(d.index+1)+(d.logged?'&logged='+d.logged:'')+(s.info==='sample'&&!d.lens?.leaving?'&inspect=1':'');
}
function depotFit(s){
  const origin=s.planet.origin;
  s.depot.points=depotSamples.map((record,index)=>{
    const q=groundFrame(record.lat,record.lon,marsDatum);
    const [x,z]=surfaceXZ(origin,q);
    const axis=record.az*RAD-expeditionTwist(origin,q);
    const point={x,z,axis,index,record};
    if(hypot(x,z)<6300)s.obstacles.push({x,z,r:.38,tube:true});
    return point;
  });
}
function depotDistance(s,o){
  return hypot(o.x-s.x,o.z-s.z);
}
function depotTarget(s){return s.depot.points[s.depot.index]}
function startDepot(s,plan){
  s.depot={index:plan.index,logged:plan.logged||0};
  expeditionFit(s);s.art=null;s.stones=null;
  s.mesh={...s.mesh};
  if(!plan.restore){
    s.yaw=plan.place.yaw;s.tilt=plan.place.tilt;
    if(s.exterior){
      s.exterior.face=s.yaw;s.exterior.tilt=s.tilt;
      s.tilt=-.448;
    }
  }
  if(!s.flight)walkBound(s);
  sampleAttention(s);
  bindDepot(s);
  if(plan.params?.get('inspect')==='1'&&!s.drop&&!s.flight&&!s.instrument)inspectTube(s,true);
}

// Lower the center of mass when the wearer is facing a tube at rest.
// Orbiting the external camera does not turn the wearer's head.
function sampleAttention(s,dt){
  const d=s.depot;
  if(!s.exterior){d.study=0;return}
  let target=0;
  if(!s.air&&!s.vy&&!s.flight&&!s.drop&&!d.walking&&!s.pace){
    const yaw=suitYaw(s);
    for(const p of d.points){
      const r=depotDistance(s,p);
      if(r>3.32)continue;
      const a=abs(shortAngle(Math.atan2(p.x-s.x,s.z-p.z)-yaw));
      target=(1-smooth((a-.19)/.61))*(1-smooth((r-2.14)/1.18));
      break;
    }
  }
  const at=d.study||0;
  const next=still||dt===undefined?target:at+clamp(target-at,-dt*2.4,dt*1.75);
  if(next!==at){d.study=next;dirty=true}
}

// Near the ground the suit would stand between its own camera and
// the tube. Swing the boom to the shoulder while keeping the same
// geographic heading for walking. Pull back to frame both on a phone.
function sampleBoom(s,close){
  // The camera stays continuous when the next tube becomes the target.
  let r=Infinity;
  for(const p of s.depot.points)r=min(r,depotDistance(s,p));
  const weight=(1-smooth((r-8)/24))*(1-close);
  const a=(1-smooth((r-1.76)/5.8));
  const turn=-weight*lerp(.404,.924,a);
  return {turn,pan:turn*lerp(.57,.822,a),limit:lerp(1.968,1.076,weight)};
}

'use strict';
// Event clocks are seconds since the first Horizons sample. Work in the
// same Moon mean-Earth frame as the terrain and use kilometers for ranges.
function lunarEphemeris(name,t){
  const {rows,step}=window.LUNAR_SKY[name],index=clamp(t/step,0,rows.length-1);
  const k=min(floor(index),rows.length-2),a=rows[k],b=rows[k+1],q=index-k;
  const next=i=>lerp(a[i],b[i],q);
  const lon=i=>((a[i]+((b[i]-a[i]+540)%360-180)*q+540)%360)-180;
  return {
    name,t,
    earth:mul(moonFrame(next(1),lon(0)).n,next(4)),
    sun:mul(moonFrame(next(3),lon(2)).n,next(6)),
    earthKm:sin(next(5)*RAD/7200)*next(4),
    earthLon:lon(7),earthLat:next(8),sunLon:lon(9),sunLat:next(10),
    fraction:next(11)/100,ra:next(12),dec:next(13)
  };
}
function lunarDirections(sample,point,height){
  const observer=mul(point.n,(moonRadius+height)/1000);
  const project=v=>{
    const d=add(v,observer,-1),range=hypot(...d);
    return {local:[dot(d,point.e)/range,dot(d,point.n)/range,dot(d,point.s)/range],range};
  };
  const earth=project(sample.earth),sun=project(sample.sun);
  const earthRadius=Math.asin(sample.earthKm/earth.range),sunRadius=Math.asin(695700/sun.range);
  const separation=Math.acos(clamp(dot(earth.local,sun.local),-1,1));
  return {sample,point,height,earth:earth.local,sun:sun.local,earthRadius,sunRadius,separation};
}
// Retrograde 119-minute, 12-degree near-circular approximation anchored to
// the position in NASA SVS Earthrise. The time is relative to that model.
const riseAnchor=306,riseAltitude=110000;
function earthrisePose(t){
  const base=moonFrame(-11.2,113.8);
  const west=cos(12*RAD)/cos(base.lat*RAD);
  const tangent=add(mul(base.e,-west),base.s,sqrt(1-west*west));
  const elapsed=t-riseAnchor,arc=TAU*elapsed/(119*60);
  const track=moonAt(add(mul(base.n,cos(arc)),tangent,sin(arc)));
  const point=moonFrame(track.lat,track.lon-elapsed*360/(27.32166*86400));
  const pose=lunarDirections(lunarEphemeris('as8',t),point,riseAltitude);
  pose.dip=Math.acos(moonRadius/(moonRadius+riseAltitude));
  pose.clearance=Math.asin(pose.earth[1])+pose.dip;
  return pose;
}
function blueGhostSite(){return moonSite(lunarSites.indexOf(siteById('blue-ghost')))}
// Area of overlap of the apparent disks as a fraction of the solar disk.
function skyOccultation(d,r,R){
  if(d>=r+R)return 0;
  if(d<=abs(R-r))return min(1,(R/r)**2);
  const x=(d*d+r*r-R*R)/(2*d),y=sqrt(max(0,r*r-x*x));
  return clamp((r*r*Math.atan2(y,x)+R*R*Math.atan2(y,d-x)-d*y)/(PI*r*r));
}
function eclipsePose(t,point=blueGhostSite(),height=-3648){
  const pose=lunarDirections(lunarEphemeris('eclipse',t),point,height);
  pose.coverage=skyOccultation(pose.separation,pose.sunRadius,pose.earthRadius);
  return pose;
}
function eclipseContacts(point,height){
  const at=t=>eclipsePose(t,point,height);
  let a=0,b=32400;
  for(let i=0;i<38;i++){
    const t=(2*a+b)/3,u=(a+2*b)/3;
    if(at(t).separation<at(u).separation)b=u;else a=t;
  }
  const middle=(a+b)/2;
  function find(ingress,outer){
    let lo=ingress?0:middle,hi=ingress?middle:32400;
    for(let i=0;i<30;i++){
      const t=(lo+hi)/2,p=at(t);
      const inside=p.separation<p.earthRadius+(outer?1:-1)*p.sunRadius;
      if(inside===ingress)hi=t;else lo=t;
    }
    return (lo+hi)/2;
  }
  return [find(true,true),find(true,false),middle,find(false,false),find(false,true)];
}

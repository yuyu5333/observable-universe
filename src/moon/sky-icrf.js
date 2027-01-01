'use strict';
// Rotate a catalog direction into the Moon-fixed map. The spin axis is
// the ICRF pole from Horizons. Earth's astrometric direction defines the
// sub-Earth meridian. Both frames use +Y north, +Z at zero longitude.
const skyPlanets=['mercury','venus','mars','jupiter','saturn','uranus','neptune'];
function eventSky(sample){
  if(sample.icrf)return sample.icrf;
  const {sky,cadence}=window.LUNAR_SKY[sample.name];
  const slot=clamp(sample.t/cadence,0,sky.length-1),i=min(floor(slot),sky.length-2);
  const a=sky[i],b=sky[i+1],f=slot-i;
  const rightAscension=k=>a[k]+f*((b[k]-a[k]+540)%360-180);
  const interp=k=>lerp(a[k],b[k],f);
  const unit=k=>moonFrame(interp(k+1),rightAscension(k)).n;
  const north=unit(0),earth=moonFrame(sample.dec,sample.ra).n;
  const along=norm(cross(north,earth)),across=cross(along,north);
  const angle=Math.atan2(sample.earth[0],sample.earth[2]);
  const east=add(mul(along,cos(angle)),across,sin(angle));
  const meridian=cross(east,north);
  const planets=skyPlanets.map((id,i)=>{
    const k=4+i*5;
    return {id,vector:unit(k),magnitude:interp(k+2),diameter:interp(k+3),range:interp(k+4)};
  });
  return sample.icrf={east,north,meridian,planets,solar:unit(2)};
}
function icrfToLunar(frame,d){
  return [dot(frame.east,d),dot(frame.north,d),dot(frame.meridian,d)];
}
function lunarToICRF(frame,d){
  return add(add(mul(frame.east,d[0]),frame.north,d[1]),frame.meridian,d[2]);
}
function planetDirection(pose,sky,planet){
  const p=pose.point,d=icrfToLunar(sky,planet.vector);
  // Subtract the observer's position relative to the center of the Moon.
  return norm([dot(d,p.e),dot(d,p.n)-(moonRadius+pose.height)/(1000*planet.range),dot(d,p.s)]);
}
function skyExposure(s){
  const p=s.skyPose;
  if(!p)return 1;
  if(p.coverage!==undefined){
    // Keep the full solar disk out of the exposure for faint stars.
    if(p.sun[1]<-.08&&!s.flight)return 1;
    return .045+.955*smooth((p.coverage-.957)/.043);
  }
  if(s.reel)return 0;
  const night=smooth((-.018-p.sun[1])/.26);
  return max(night,.65*smooth((4-s.zoom)/3));
}
function skyPlanetPositions(s,c){
  const p=s.skyPose,sky=eventSky(p.sample),visible=[];
  const limit=6.3+min(3,Math.log2(s.zoom));
  for(const planet of sky.planets){
    if(planet.magnitude>limit)continue;
    const direction=planetDirection(p,sky,planet),loc=c.project(add(c.eye,direction));
    if(loc.depth<=.01||loc.x< -6||loc.y< -6||loc.x>c.w+6||loc.y>c.h+6)continue;
    if(dot(direction,p.earth)>=cos(p.earthRadius)||dot(direction,p.sun)>=cos(p.sunRadius))continue;
    visible.push({...planet,...loc,direction});
  }
  return visible;
}
function paintSkyPlanets(s,c,ctx,exposure){
  const planets=skyPlanetPositions(s,c);
  const colors={mars:'#ffb388',mercury:'#e7e5df',jupiter:'#ffeac7',saturn:'#ffe2af',uranus:'#b6f8ff',
    neptune:'#98c6ff',venus:'#fff8db'};
  ctx.save();
  for(const p of planets){
    const a=clamp((7-p.magnitude)/8);
    const r=max(.45+1.45*a*a,c.focal*p.diameter*RAD/7200);
    const power=p.id==='venus'?1:clamp(.28+.74*a);
    const tint=colors[p.id],x=p.x,y=p.y;
    ctx.globalAlpha=exposure*power;
    const radius=r*(4+7*a);
    if(a>.34)eclipseGlow(ctx,x,y,radius,[0,tint,.077,tint+'e3',.19,tint+'59',.4,tint+'14',1,tint+'00']);
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=tint;ctx.fill();
    if(a>.9){
      ctx.globalAlpha*=.34;
      ctx.fillRect(x-.45,y-r*4.4,.9,8.8*r);ctx.fillRect(x-r*4.4,y-.45,8.8*r,.9);
    }
  }
  ctx.restore();
}
function planetLabels(s,c,ctx){
  if(!s.reel?.names||s.reel.rise||s.reel.remote||s.info||s.clean||!flags.stars||skyExposure(s)<.22)return;
  const planets=skyPlanetPositions(s,c),small=c.h<480||c.w<640;
  const avoid=small?60:88;
  const earth=c.project(add(c.eye,s.earth));
  const limb=c.focal*Math.tan(s.skyPose.earthRadius)/max(.01,earth.depth);
  const labels=[];
  ctx.save();ctx.font='500 '+(small?11:13)+'px system-ui';
  ctx.textBaseline='middle';ctx.shadowColor='#000';ctx.shadowBlur=5;
  for(const p of planets){
    if(p.magnitude>5||p.y<avoid||p.y>c.h-(c.h<450?110:170)||p.direction[1]<.04)continue;
    const left=p.x<earth.x,name=p.id[0].toUpperCase()+p.id.slice(1);
    const width=ctx.measureText(name).width;
    const tx=left?p.x-width-16:p.x+16,ty=p.y+4;
    if(tx<9||tx+width>c.w-9||hypot(tx+(left?width:0)-earth.x,ty-earth.y)<limb+7)continue;
    if(labels.some(l=>abs(l.y-ty)<20&&abs(l.x-tx)<width+15))continue;
    labels.push({x:tx,y:ty});
    ctx.beginPath();ctx.moveTo(p.x+(left?-6:6),p.y+2);ctx.lineTo(p.x+(left?-12:12),ty);
    ctx.strokeStyle='#b4d7e2b3';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#d5e8f4';ctx.fillText(name,tx,ty);
  }
  ctx.restore();
}

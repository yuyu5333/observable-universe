'use strict';
// A pixel on the geocentric view is an observer on the lunar surface.
// Project the Sun relative to Earth in units of Earth's angular radius.
// The Moon's north pole is at the top and east is to the right.
function eclipsePlane(sample){
  const d=hypot(...sample.earth),sun=hypot(...sample.sun),a=sample.earthKm,R=moonRadius/1000;
  const axis=moonAt(sample.earth),north=mul(axis.s,-1);
  const k=d/(sun*a),scale=R/d;
  return {axis,north,scale,cosine:sqrt(1-scale*scale),sunRadius:k*695700,
    x:k*dot(sample.sun,axis.e),y:k*dot(sample.sun,north),
    parallax:R*(dot(sample.sun,axis.n)-d)/(a*sun)};
}
function eclipseSurface(plane,u,v){
  const q=u*u+v*v,d=plane.scale,c=plane.cosine;
  const z=(sqrt(max(0,1-q))*c*c+d*q)/(c*c+d*d*q);
  const k=(1-d*z)/c;
  return [k*u,k*v,z];
}
function eclipseMarker(plane,point){
  const z=dot(plane.axis.n,point.n);
  if(z<=plane.scale)return null;
  const k=plane.cosine/(1-plane.scale*z);
  return {u:k*dot(plane.axis.e,point.n),v:k*dot(plane.north,point.n)};
}
function eclipsePick(plane,u,v){
  if(u*u+v*v>=1)return null;
  const [x,y,z]=eclipseSurface(plane,u,v);
  return moonAt(add(add(mul(plane.axis.n,z),plane.axis.e,x),plane.north,y));
}
// Expand the cross product of the local Earth and Sun vectors. The
// small-angle approximation drops solar range changes below 13 ppm.
function eclipseGap(p,x,y,z){
  const k=1-p.scale*z;
  const u=p.x*k+p.parallax*x,v=p.y*k+p.parallax*y,w=p.scale*(p.x*y-p.y*x);
  return sqrt(u*u+v*v+w*w);
}
let earthContacts;
function earthEclipseTimes(){
  if(earthContacts)return earthContacts;
  const at=t=>{
    const p=eclipsePlane(lunarEphemeris('eclipse',t));
    return {gap:hypot(p.x,p.y),outer:1+p.sunRadius+p.parallax,
      partial:1-p.sunRadius+p.parallax,full:1-p.sunRadius-p.parallax};
  };
  let a=0,b=32400;
  for(let i=0;i<35;i++){
    const t=(2*a+b)/3,u=(a+2*b)/3;
    if(at(t).gap<at(u).gap)b=u;else a=t;
  }
  const mid=(a+b)/2;
  function when(prop,ingress){
    let a=ingress?0:mid,b=ingress?mid:32400;
    for(let i=0;i<26;i++){
      const t=(a+b)/2,p=at(t);
      if((p.gap<p[prop])===ingress)b=t;else a=t;
    }
    return (a+b)/2;
  }
  return earthContacts=[when('outer',true),when('partial',true),when('full',true),mid,
    when('full',false),when('partial',false),when('outer',false)];
}
// Camera response for reflected sunlight. The thin cool edge and
// coppery umbra are illustrative and vary in real atmospheric conditions.
function earthShadowLookup(radius,adapt=1){
  const light=new Uint8ClampedArray(3*1537);
  for(let i=0;i<=1536;i++){
    const d=i/1024,lit=1-skyOccultation(d,radius,1),edge=d+radius-1;
    const value=lit**.326,scatter=.17+.83*exp(min(0,edge*3.4));
    const blue=exp(-(((edge-.026)/.043)**2));
    light[3*i]=255*lerp(.94*scatter*adapt*(1-.27*blue),1,value);
    light[3*i+1]=255*lerp(.428*scatter**1.31*adapt+.21*blue,1,value);
    light[3*i+2]=255*lerp(.255*scatter**1.4*adapt+.389*blue,1,value);
  }
  return light;
}
function eclipseDisplay(s,w,h){
  if(s.info==='photo')return {x:w*.5,y:h*.46,r:.393*min(w,h)};
  const small=h<=450;
  const top=small?55:w<=620?90:86,bottom=small?108:w<=620?176:188;
  const r=s.clean?.452*min(w,h):max(42,min(.399*w,(h-top-bottom)*.48));
  return {x:w*.5,y:s.clean?h*.5:(top+h-bottom)*.5,r};
}
function eclipseAtlas(s,plane,n){
  const data=lunarMaps.color,overview=lunarMaps.preview;
  const cached=s.shadowDisk;
  if(cached&&cached.n===n&&cached.source===data&&
    abs(plane.axis.lat-cached.lat)<13/n&&abs(plane.axis.lon-cached.lon)<13/n)return cached;
  const cv=document.createElement('canvas');
  cv.width=cv.height=n;
  const ctx=cv.getContext('2d');
  const frame=ctx.createImageData(n,n);
  const base=new Uint8Array(n*n),normal=new Float32Array(n*n*3);
  const {axis,north}=plane,a=axis.n,e=axis.e;
  const w=data?2048:256;
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const u=2*(i+.5)/n-1,v=1-2*(j+.5)/n;
    const r2=u*u+v*v;
    if(r2>1)continue;
    const [x,y,z]=eclipseSurface(plane,u,v);
    normal[3*k]=x;normal[3*k+1]=y;normal[3*k+2]=z;
    const X=e[0]*x+north[0]*y+a[0]*z,Y=north[1]*y+a[1]*z,Z=e[2]*x+north[2]*y+a[2]*z;
    const lon=Math.atan2(X,Z)/RAD,lat=Math.asin(clamp(Y,-1,1))/RAD;
    const xx=(.5+lon/360)*w-.5,yy=clamp((.5-lat/180)*w*.5-.5,0,w*.5-1);
    const ix=floor(xx),iy=min(w*.5-2,floor(yy));
    const p=(ix+w)%w+w*iy,b=(ix+1)%w+w*iy;
    let value=162;
    if(data){
      value=lerp(lerp(data[4*p],data[4*b],xx-ix),lerp(data[4*(p+w)],data[4*(b+w)],xx-ix),yy-iy);
    }else if(overview)value=overview.data[p];
    // Gentle disk darkening. Regolith close to opposition is much flatter
    // than a matte sphere. Preserve the contrast of the camera mosaic.
    base[k]=clamp((value*1.12-10)*(.72+.35*sqrt(z)),22,255);
    frame.data[4*k+3]=round(clamp((1-r2)*.25*n)*255);
  }
  return s.shadowDisk={n,cv,ctx,frame,base,normal,source:data,lat:axis.lat,lon:axis.lon};
}
function paintShadowDisk(disk,plane){
  const {base,normal,ctx,frame}=disk,out=frame.data;
  const adapt=.2+1.16*smooth((.845-hypot(plane.x,plane.y))/.396);
  const map=earthShadowLookup(plane.sunRadius,adapt);
  for(let i=0;i<base.length;i++){
    if(!base[i])continue;
    const k=i*3,x=normal[k],y=normal[k+1],z=normal[k+2];
    const gap=eclipseGap(plane,x,y,z);
    const j=3*min(1536,round((gap+plane.scale*z*plane.sunRadius)*1024));
    const q=base[i]/255;
    out[4*i]=map[j]*q;
    out[4*i+1]=map[j+1]*q;
    out[4*i+2]=map[j+2]*q;
  }
  ctx.putImageData(frame,0,0);
}
function paintEarthObserver(s,c,ctx){
  const plane=eclipsePlane(s.skyPose.sample);
  const {x,y,r}=eclipseDisplay(s,c.w,c.h);
  const scale=s.info==='photo'?2:min(DPR,1.55);
  const size=max(128,min(moonInMotion(s)?380:1056,round(2*r*scale)));
  const disk=eclipseAtlas(s,plane,size);
  paintShadowDisk(disk,plane);
  const mark=eclipseMarker(plane,s.skyPose.point);
  ctx.save();
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(disk.cv,x-r,y-r,2*r,2*r);
  if(mark&&!s.clean&&s.info!=='photo'){
    const px=x+r*mark.u,py=y-r*mark.v;
    ctx.translate(px,py);
    const side=px>x?1:-1,dx=side*(r-abs(px-x)+12);
    const label=s.reel.custom?moonCoords(s.skyPose.point):'Blue Ghost';
    ctx.font='500 13px system-ui';
    if(abs(dx)+ctx.measureText(label).width+22<(side>0?c.w-px:px)&&r>110){
      ctx.beginPath();ctx.moveTo(11*side,0);ctx.lineTo(dx,0);
      ctx.strokeStyle='#acfff0b2';ctx.lineWidth=1;ctx.stroke();
      ctx.textAlign=side>0?'left':'right';
      ctx.fillStyle='#cbfff5';ctx.fillText(label,dx+side*9,4);
    }
    ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,8.5,0,TAU);
    ctx.fillStyle='#050d1bcc';ctx.strokeStyle='#aeffed';ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,3.8,0,TAU);ctx.fillStyle='#7affec';ctx.fill();
  }
  ctx.restore();
}
// A different fraction of the solar disk is visible at every point of
// the terrain. Tabulate the response, then evaluate angular separation at
// each fragment. The GPU and software paths share this exposure curve.
let lunarPenumbra;
function orbitalEclipse(pose){
  if(pose?.coverage===undefined)return null;
  const plane=eclipsePlane(pose.sample),r=round(plane.sunRadius*10000)/10000;
  if(!lunarPenumbra||lunarPenumbra.r!==r){
    const data=new Uint8ClampedArray(4*1537);
    for(let i=0;i<=1536;i++){
      const d=i/1024,coverage=skyOccultation(d,r,1);
      const exposure=eclipseExposure({earthRadius:1,sunRadius:r,separation:d,coverage});
      for(let k=0;k<3;k++)data[4*i+k]=255*exposure.ground[k];
      data[4*i+3]=255;
    }
    lunarPenumbra={r,lut:new Uint8Array(data.buffer)};
  }
  return {plane,lut:lunarPenumbra.lut};
}
function orbitalLightIndex(path,X,Y,Z){
  const p=path.plane,axis=p.axis;
  const x=axis.e[0]*X+axis.e[2]*Z;
  const y=p.north[0]*X+p.north[1]*Y+p.north[2]*Z;
  const z=axis.n[0]*X+axis.n[1]*Y+axis.n[2]*Z;
  const gap=eclipseGap(p,x,y,z);
  return 4*clamp(round((1+(gap-1)/(1-p.scale*z))*1024),0,1536);
}

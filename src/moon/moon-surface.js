'use strict';
// Model fine relief in Moon-fixed coordinates. The same patch must be
// recognizable from either tangent frame, on foot and after a reload.
function moonFine(x,y,z,step){
  // Band-limit only modeled relief. Fine noise at a vertex spacing
  // larger than its wavelength would appear as false distant hills.
  const plane=(u,v)=>{
    let value=1.4*walkNoise(u*.009,v*.009);
    if(step<8)value+=.39*walkNoise(u*.071,v*.071);
    if(step<2)value+=.154*walkNoise(u*.43,v*.43)+walkDimple(u,v);
    return value;
  };
  const fourth=v=>{const q=v/moonRadius;return q*q*q*q};
  const a=fourth(x),b=fourth(y),c=fourth(z);
  return ((a>.00001?a*plane(y,z):0)+(b>.00001?b*plane(z,x):0)+
    (c>.00001?c*plane(x,y):0))/(a+b+c);
}
function moonTerrain(frame,elevation=moonElevation){
  const ref=elevation(frame.lat,frame.lon);
  const aroundSite=lunarSites.some(site=>site.lat===frame.lat&&site.lon===frame.lon);
  function height(x,z,step=.5){
    const r=hypot(x,z),a=r/moonRadius,k=r?sin(a)/r:0,c=cos(a);
    const v=i=>c*frame.n[i]+k*(frame.e[i]*x+frame.s[i]*z);
    const X=v(0),Y=v(1),Z=v(2);
    const lat=Math.atan2(Y,hypot(X,Z))/RAD,lon=Math.atan2(X,Z)/RAD;
    const sample=elevation(lat,lon);
    // Outside the stereo survey, blend small simulated features into
    // the global terrain. Do not include them in elevation readouts.
    const weight=aroundSite?smooth((r-moonSiteFrame)/240):1;
    const detail=step>=64?0:weight*moonFine(X*moonRadius,Y*moonRadius,Z*moonRadius,step);
    return (sample+detail)*c-ref-2*moonRadius*sin(a*.5)**2;
  }
  return {height,ref,aroundSite};
}
const moonSiteFrame=1200;
function moonGroundOrigin(p,near,distance){
  if(distance<5400)return moonSite(near);
  const lat=round(p.lat*4)/4;
  const columns=max(1,round(1440*cos(lat*RAD)));
  const i=round(p.lon*columns/360);
  return moonFrame(lat,((360*i/columns+540)%360)-180);
}
// Seed one stone per 3 m cell of latitude rings. The ring populations
// taper toward both poles. Query only the narrow strip that can intersect
// this 20 m square, wrapping longitude before deriving the seed.
function moonStones(frame,i,j,emit){
  const x0=i*20,z0=j*20;
  const p=moonFrom(frame,x0+10,z0+10);
  const rings=round(PI*moonRadius/3),stride=PI/rings;
  const mid=floor((90-p.lat)*RAD/stride);
  for(let row=max(0,mid-6);row<=min(rings-1,mid+6);row++){
    const ring=sin((row+.5)*stride)*moonRadius;
    const n=max(1,round(TAU*ring/3));
    const width=min(n,ring<24?n:23),first=floor(p.lon*n/360)-floor(width/2);
    for(let c=first;c<first+width;c++){
      const col=(c%n+n)%n,seed=walkSeed(col,row)*4294967296;
      const rand=rng(seed);
      const a=(row+.09+.82*rand())*stride,b=(col+.09+.82*rand())*TAU/n;
      const q={n:[sin(a)*sin(b),cos(a),sin(a)*cos(b)]};
      const [x,z]=moonLocal(frame,q);
      if(x>=x0&&x<x0+20&&z>=z0&&z<z0+20)emit(x,z,.025+.17*rand()**3.26,seed);
    }
  }
}

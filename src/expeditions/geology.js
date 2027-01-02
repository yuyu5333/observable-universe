'use strict';
// Nearly equal-area cells in latitude rings. The seed depends only on
// planet, ring and column. A pole or a meridian never splits a stone.
function fieldScatters(frame,center,spacing,reach,salt,emit){
  const radius=frame.radius,bands=round(PI*radius/spacing),stride=PI/bands;
  const a=(90-center.lat)*RAD,arc=reach/radius,chord=sin(arc*.5)**2;
  const sn=sin(a),first=max(0,floor((a-arc)/stride)),last=min(bands-1,floor((a+arc)/stride));
  const north=frame.n,right=frame.e,aft=frame.s;
  for(let row=first;row<=last;row++){
    const angle=(row+.5)*stride,st=sin(angle);
    const n=max(1,round(TAU*radius*st/spacing));
    const delta=max(0,abs(angle-a)-.5*stride);
    const minimum=sn*max(0,st-.5*stride);
    const width=minimum>chord?Math.asin(sqrt(clamp((chord-sin(.5*delta)**2)/minimum)))*n/PI:n;
    const mid=center.lon*n/360;
    const start=floor(mid-width)-1,end=min(start+n,Math.ceil(mid+width)+1);
    for(let c=start;c<end;c++){
      const col=(c%n+n)%n;
      const seed=walkSeed(col+salt,row-salt)*4294967296;
      const u=(row+.082+.836*walkSeed(seed,37))*stride;
      const v=(col+.082+.836*walkSeed(seed,414))*TAU/n;
      const su=sin(u),x=su*sin(v),y=cos(u),z=su*cos(v);
      // Test great-circle distance before projecting into the current frame.
      if(sin((u-a)*.5)**2+sn*su*sin((v-center.lon*RAD)*.5)**2>chord)continue;
      const e=x*right[0]+y*right[1]+z*right[2],s=x*aft[0]+y*aft[1]+z*aft[2];
      const r=sqrt(e*e+s*s);
      const k=r?radius*Math.atan2(r,x*north[0]+y*north[1]+z*north[2])/r:radius;
      emit(e*k,s*k,seed);
    }
  }
}
function fieldRockBand(s,kit,p,step,reach,size,fade,salt){
  const frame=s.planet.origin;
  const center=surfacePosition(frame,p.x,p.z);
  const marker=s.spots[0],twist=expeditionTwist(frame,center);
  kit.fade=fade;
  fieldScatters(frame,center,step,reach,salt+s.index*9473,(x,z,seed)=>{
    if(marker&&abs(x-marker.x)<3&&abs(z-marker.z)<3)return;
    const rand=rng(seed^0x3ab517c1);
    const radius=size*(.134+.866*rand()**(fade<60?3.26:2.29));
    if(s.depot&&s.depot.points.some(o=>abs(o.x-x)<radius*1.8+.21&&abs(o.z-z)<radius*1.8+.21))return;
    walkStone(s,kit,rand,x,z,radius,true,-twist);
  });
}
const noStones=new Float32Array();
function fieldOutcrops(s){
  if((s.flight?.height||0)>=800)return noStones;
  const kit=walkStoneBuffer(1130*7);
  const margin=24*s.mesh.base;
  fieldRockBand(s,kit,s.mesh.base<=1?s:{x:s.mesh.ox,z:s.mesh.oz},18,272+margin,.692,270,217);
  if((s.flight?.height||0)<260)fieldRockBand(s,kit,s,9.4,92+margin,.293,89,1654);
  return kit.finish();
}
function fieldGravel(s){
  const p=walkCenter(s),cx=round(p.x/6),cz=round(p.z/6),old=s.stones;
  const high=(s.flight?.height||0)>142;
  if(old?.mesh===s.mesh&&old.cx===cx&&old.cz===cz&&old.high===high)return old.data;
  let data=noStones;
  if(!high){
    const kit=walkStoneBuffer(685*5);
    fieldRockBand(s,kit,{x:cx*6,z:cz*6},2.97,44,.187,39,1831);
    data=kit.finish();
  }
  s.stones={mesh:s.mesh,cx,cz,high,data};
  return data;
}

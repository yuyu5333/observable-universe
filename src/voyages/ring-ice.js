'use strict';
// The occultations do not resolve individual blocks. This repeatable
// realization is a visualization of optical contrast, not an inversion for
// particle sizes. All lengths here are in meters in the co-rotating frame.
function ringShear(dr,radius){
  return -1.5*sqrt(ringGM/(radius**3))*dr;
}
function makeRingIce(){
  const rand=rng(792673);
  // The outer levels combine subpixel material into representative glints.
  return [[42,860,.027,.24],[90,810,.18,1.36],[235,3100,.027,.55],
    [510,7600,.13,1.04],[2150,12800,.18,1.5]].map(([span,n,lo,hi],index)=>{
    const data=new Float32Array(n*8);
    for(let i=0;i<n;i++){
      const x=(rand()-.5)*span,z=(rand()-.5)*span;
      const radius=lerp(lo,hi,rand()**4);
      const y=(rand()+rand()+rand()-1.5)*(5-min(2,radius))/1.5;
      data.set([x,y,z,radius,rand()*TAU,rand(),rand(),rand()],8*i);
    }
    return {data,span,index};
  });
}
function ringParticleBuffer(){
  return [26000,6000,500].map(n=>({data:new Float32Array(n*8),count:0}));
}
function gatherRingIce(points,groups,profile,p,c,t){
  for(const g of groups)g.count=0;
  if(p.tracking||abs(p.h)>1100||p.r<ringMin-2||p.r>ringMax+2)return;
  const {right,up,forward,focal}=c;
  const horiz=max(c.cx,c.w-c.cx)/focal,vert=max(c.cy,c.h-c.cy)/focal;
  const delta=t-52,omega=ringShear(1,p.r);
  const height=abs(p.h);
  for(const group of points){
    const {data:v,span,index}=group;
    const fadeIn=smooth((span*.57-height)/(.21*span));
    if(!fadeIn)continue;
    const rz=(p.r*1000)%span,rx=p.x%span,cosT=cos(.00012*delta);
    for(let k=0;k<v.length;k+=8){
      let z=v[k+2]-rz;z-=round(z/span)*span;
      let x=v[k]-rx+z*omega*delta;x-=round(x/span)*span;
      const edge=max(abs(x),abs(z))/span;
      if(edge>.49)continue;
      const r=v[k+3],y=v[k+1]*cosT-p.h;
      const d=x*forward[0]+y*forward[1]+z*forward[2];
      if(d<.035||abs(x*right[0]+y*right[1]+z*right[2])>horiz*d+r*1.5||
        abs(x*up[0]+y*up[1]+z*up[2])>vert*d+r*1.5)continue;
      const distance=sqrt(x*x+y*y+z*z);
      if(distance<r*1.65+.3)continue;
      const km=p.r+.001*z;
      const blocked=sampleRingBin(profile,km,0);
      const density=clamp(1.45*blocked);
      // Fade the lowest quantile to zero at a transparent measurement.
      const strength=clamp((density-v[k+6])*11+.4)*smooth(density/.05);
      if(!strength)continue;
      let fade=fadeIn*strength*smooth((.49-edge)*9)*smooth((distance-1.65*r-.3)/(.7+r));
      if(index>=2)fade*=smooth((distance-span*.035)/(.12*span));
      if(fade<.006)continue;
      const rad=r*sqrt(fade),pixels=focal*rad/d;
      if(pixels<.11)continue;
      let g=groups[pixels<3?0:pixels<19?1:2];
      if(g.count*8>=g.data.length)g=groups[0];
      const buf=g.data,i=g.count++*8;
      buf[i]=x;buf[i+1]=y;buf[i+2]=z;buf[i+3]=rad;
      buf[i+4]=v[k+4]+(.011+.079*v[k+5])*delta/(.8+r);
      buf[i+5]=v[k+7]*TAU;buf[i+6]=.69+.31*v[k+5];
      buf[i+7]=fade;
    }
  }
}

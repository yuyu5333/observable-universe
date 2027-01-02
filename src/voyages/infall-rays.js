'use strict';
// Schwarzschild null geodesics in GM/c² units. The camera follows the
// radial geodesic with specific energy 1. A past-directed unit photon in
// its orthonormal frame has radial derivative sqrt(2/r) - cos(theta).
// This form stays finite at the horizon and needs no static observer.
function infallShadow(r){
  // The critical impact parameter is sqrt(27). Factor the discriminant
  // so the outgoing and ingoing branches join continuously at r = 3.
  return 2*Math.atan((r-(r-3)*sqrt(1+6/r))/(sqrt(27)*(1+sqrt(2/r))));
}
function infallRay(r,theta){
  const v=sqrt(2/r),c=cos(theta),L=r*sin(theta),energy=1-v*c;
  return {u:1/r,L,energy,slope:(c-v)/L,impact:L/energy};
}
// A spherically symmetric metric reduces a full sky to a radial fan.
// Each column is one ray. The first rows contain inverse radii at disk
// crossing angles up to 3π. The last row gives the angle at infinity.
function createInfallTable(width=1025,bins=64){
  return {width,bins,half:(width-1)*.5,height:bins*3+2,
    data:new Float32Array(width*(bins*3+2))};
}
function infallAngle(tab,i){
  const t=i/tab.half-1;
  return tab.cone+t*t*t*(t<0?tab.cone:PI-tab.cone);
}
function infallColumn(tab,angle){
  const {cone,half}=tab;
  return half*(1+Math.cbrt((angle-cone)/(angle<cone?cone:PI-cone)));
}
function buildInfallTable(tab,r){
  if(tab.r===r)return;
  tab.r=r;tab.cone=infallShadow(r);
  const {width,bins,half,data}=tab;
  const n=bins*3,step=PI/bins,far=(n+1)*width,limit=6*bins;
  const v=sqrt(2/r);
  for(let i=0;i<width;i++){
    const theta=infallAngle(tab,i);
    const captured=i<=half;
    if(i===width-1||i===0||captured&&r<=3){
      const radial=i===width-1?-1:1;
      for(let j=0;j<=n;j++)data[j*width+i]=radial;
      data[far+i]=0;continue;
    }
    let u=1/r,d=(cos(theta)-v)/(r*sin(theta));
    let end=0,j=0;
    data[i]=u;
    // u'' = 3u² - u. Use smaller steps for deep interior rays. Stop
    // inward rays when they cannot return, but let outgoing rays cross.
    for(j=1;j<=limit;j++){
      const sub=u>.51?4:1;
      const h=step/sub;
      for(let k=0;k<sub;k++){
        const a1=u*(3*u-1),s2=d+h*a1*.5,w2=u+h*d*.5;
        const a2=w2*(3*w2-1),s3=d+h*a2*.5,w3=u+h*s2*.5;
        const a3=w3*(3*w3-1),s4=d+h*a3,w4=u+h*s3;
        const a4=w4*(3*w4-1);
        const next=u+(d+2*s2+2*s3+s4)*(h/6);
        if(next<=0||w2<=0&&s2<0){
          const fraction=w2<=0?u/(-h*d):u/(u-next);
          end=step*(j-1)+h*(k+fraction);
          u=max(-1,-abs(d)*(step*j-end));
          break;
        }
        d+=(a1+2*a2+2*a3+a4)*(h/6);u=next;
        if(u>.525&&d>0)break;
      }
      if(j<=n)data[j*width+i]=min(u,4);
      if(end>0||u>.525&&d>0||j>=n&&captured)break;
    }
    const tail=end>0?-1:1;
    for(j++;j<=n;j++)data[j*width+i]=tail;
    data[far+i]=captured?0:end||limit*step;
  }
}
function infallRow(tab,x,j){
  const low=min(tab.width-2,floor(x)),k=j*tab.width+low;
  return lerp(tab.data[k],tab.data[k+1],x-low);
}
function infallInverse(tab,angle,phi){
  const x=infallColumn(tab,angle);
  const y=clamp(phi*tab.bins/PI,0,tab.bins*3),j=min(floor(y),tab.bins*3-1);
  return lerp(infallRow(tab,x,j),infallRow(tab,x,j+1),y-j);
}
function infallExit(tab,angle){
  if(angle<=tab.cone)return null;
  const x=max(tab.half+1,infallColumn(tab,angle));
  return infallRow(tab,x,tab.height-1);
}

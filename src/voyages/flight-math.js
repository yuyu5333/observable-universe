'use strict';
// One camera convention for the flight, the horizon and nearby objects.
// Forward points down -Z. Positive yaw looks to the right.
function voyageAxes({yaw,pitch,roll=0}){
  const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch);
  const forward=[sy*cp,sp,-cy*cp];
  const side=[cy,0,sy],top=[-sy*sp,cp,cy*sp];
  const right=add(mul(side,cos(roll)),top,sin(roll));
  return {forward,right,up:cross(right,forward)};
}
// Monotone Hermite curves flatten at reversals. Keys can be unequally
// spaced and logarithmic distances stay smooth over many orders of magnitude.
function voyageCurve(keys,t,column=1){
  let i=0;
  while(i<keys.length-2&&keys[i+1][0]<t)i++;
  const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=clamp((t-a[0])/h);
  const slope=(p,q)=>(q[column]-p[column])/(q[0]-p[0]);
  const blend=(v,w)=>v*w<=0?0:2*v*w/(v+w);
  const m=slope(a,b);
  const start=i?blend(m,slope(keys[i-1],a)):0;
  const end=i+2<keys.length?blend(m,slope(b,keys[i+2])):0;
  return lerp(a[column],b[column],smooth(u))+h*u*(1-u)*((1-u)*start-u*end);
}
function voyageBasis(p,w,h){
  const axes=voyageAxes(p);
  const cx=(p.cx??.5)*w,cy=(p.cy??.5)*h,focal=p.lens*min(w,h);
  return {...axes,w,h,cx,cy,focal};
}
function voyagePoint(c,v){
  const z=dot(v,c.forward);
  if(z<=0)return null;
  return {x:c.cx+dot(v,c.right)*c.focal/z,y:c.cy-dot(v,c.up)*c.focal/z,z};
}
function voyageRay(c,x,y){
  return norm(add(add(c.forward,c.right,(x-c.cx)/c.focal),c.up,(c.cy-y)/c.focal));
}

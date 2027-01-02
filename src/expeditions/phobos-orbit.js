'use strict';
const phobosDuration=49;
// Work in tangent-plane coordinates centered on the Sun. One unit
// is the apparent solar radius. Screen Y increases downward.
function phobosFrame(time){
  // Interpolate the Horizons rows at t=0, 24 and 49 seconds.
  const u=clamp(time,0,phobosDuration)-24,[a,b,c]=phobosPath;
  const row=b.map((v,i)=>v+u*((25-u)*(v-a[i])/24+(u+24)*(c[i]-v)/25)/49);
  const [az,el,half,range]=row;
  const sun=[sin(az)*cos(el),sin(el),-cos(az)*cos(el)];
  const right=[cos(az),0,sin(az)],up=cross(right,sun);
  const radius=Math.tan(half);
  // Project the 3D DLR limb from its own rotating reference frame.
  // Keep translations in kilometers and convert the vertices from m.
  const project=v=>[dot(v,right)/radius,-dot(v,up)/radius,dot(v,sun)];
  const center=project(mul(norm(row.slice(4,7)),range));
  const x=project(row.slice(7,10)),y=project(row.slice(10,13)),z=project(row.slice(13,16));
  const limb=new Float64Array(phobosLimb.length*2/3);
  for(let i=0,k=0;i<phobosLimb.length;i+=3){
    const px=.001*phobosLimb[i],py=.001*phobosLimb[i+1],pz=.001*phobosLimb[i+2];
    const d=center[2]+x[2]*px+y[2]*py+z[2]*pz;
    limb[k++]=(center[0]+x[0]*px+y[0]*py+z[0]*pz)/d;
    limb[k++]=(center[1]+x[1]*px+y[1]*py+z[1]*pz)/d;
  }
  return {az,el,sun,radius,range,limb,covered:phobosArea(limb),
    x:center[0]/center[2],y:center[1]/center[2]};
}
// Area of a polygon clipped to a unit disk, independent of screen
// resolution. Use a triangle inside the disk and a sector outside.
function phobosArea(vertices){
  let area=0,x=vertices.at(-2),y=vertices.at(-1);
  for(let i=0;i<vertices.length;i+=2){
    const u=vertices[i],v=vertices[i+1],dx=u-x,dy=v-y;
    const square=dx*dx+dy*dy;
    const side=x*v-y*u;
    if(max(x*x+y*y,u*u+v*v)<=1)area+=side;
    else{
      const mid=-(x*dx+y*dy);
      const delta=sqrt(max(0,square-side*side));
      const lo=clamp((mid-delta)/square),hi=clamp((mid+delta)/square);
      if(hi>lo){
        const l=x+lo*dx,m=y+lo*dy,r=x+hi*dx,n=y+hi*dy;
        area+=Math.atan2(x*m-y*l,x*l+y*m)+l*n-m*r+Math.atan2(r*v-n*u,r*u+n*v);
      }else area+=Math.atan2(side,x*u+y*v);
    }
    x=u;y=v;
  }
  return clamp(abs(area)/TAU);
}

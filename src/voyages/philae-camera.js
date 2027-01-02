'use strict';
const philaeStops=[[0,'Release'],[23,'Descent'],[40,'Agilkia'],[59,'Rim'],[81,'Bounce'],[95,'Abydos']];
// Index just the approach face. On the landing corridor, the outward
// direction is close to +X. A coordinate in this lookup is in km.
function philaeGround({points:v,faces:f}){
  const cells=new Map();
  const key=(a,b)=>a*1024+b;
  const tile=x=>floor(64*x);
  for(let i=0;i<f.length;i+=3){
    const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
    if(max(v[a],v[b],v[c])<1.48)continue;
    const y=v[a+1],z=v[a+2],s=v[b+1]-y,t=v[b+2]-z,u=v[c+1]-y,r=v[c+2]-z;
    const area=s*r-t*u;
    if(area<1e-12)continue;
    const start=tile(y+min(0,s,u)),end=tile(y+max(0,s,u));
    const lo=tile(z+min(0,t,r)),hi=tile(z+max(0,t,r));
    const item={y,z,dy:r/area,dz:-u/area,ey:-t/area,ez:s/area,x:v[a],l:v[b]-v[a],m:v[c]-v[a]};
    for(let j=start;j<=end;j++)for(let k=lo;k<=hi;k++){
      const id=key(j,k);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(item);
    }
  }
  return (y,z)=>{
    const list=cells.get(key(tile(y),tile(z)));
    let x=-Infinity;
    if(list)for(let i=0;i<list.length;i++){
      const t=list[i],dy=y-t.y,dz=z-t.z;
      const a=dy*t.dy+dz*t.dz,b=dy*t.ey+dz*t.ez;
      if(a>=-1e-9&&b>=-1e-9&&a+b<=1.000000001)x=max(x,t.x+a*t.l+b*t.m);
    }
    return x;
  };
}
function philaeHull(mesh){
  const vertices=new Set();
  for(let z=-3;z<=3;z++)for(let j=0;j<18;j++){
    const u=cometPolar(j*TAU/18,z*PI/6);
    let best=-Infinity,index=0;
    for(let i=0;i<mesh.length;i+=12){
      const d=u[0]*mesh[i]+u[1]*mesh[i+1]+u[2]*mesh[i+2];
      if(d>best){best=d;index=i}
    }
    vertices.add(index);
  }
  return Array.from(vertices,i=>[mesh[i],mesh[i+1],mesh[i+2]]);
}
function philaeRoute(mesh){
  const ground=philaeGround(mesh),craft=philaeCraft(),hull=philaeHull(craft);
  function clearance({center,pose:{front:a,left:b,up:c}}){
    let h=Infinity;
    for(const [x,y,z] of hull){
      const point=i=>center[i]+.001*(a[i]*x+b[i]*y+c[i]*z);
      h=min(h,point(0)-ground(point(1),point(2)));
    }
    return h;
  }
  const sites=philaeStops.slice(2).map(([t,name],i)=>{
    const p=philaeAt(t),pose=philaeAttitude(p.sec);
    const offset=clearance({center:p.anchor,pose})-.000022;
    return {name,t,sec:p.sec,point:p.position,offset,window:[83,71,132,190][i]};
  });
  const path=[];
  for(let i=0;i<=380;i++)path.push(philaeAt(i*.25).anchor);
  return {mesh,ground,craft,clearance,sites,path};
}
function philaeFrame(f,time){
  const p=philaeAt(time);
  p.pose=philaeAttitude(p.sec);
  p.center=p.anchor.slice();
  // First preserve each reconstructed trajectory as data. The *display*
  // hull approaches its support plane only in short contact windows.
  for(const site of f.sites){
    const ratio=abs(p.sec-site.sec)/site.window;
    if(ratio<1)p.center[0]-=site.offset*smooth(1-ratio);
  }
  if(p.sec>philaeEpoch-120)p.center[0]+=max(0,.000012-f.clearance(p));
  p.registration=hypot(...add(p.position,p.center,-1))*1000;
  p.philae=f;
  return p;
}
function philaeCamera(f,p,s,cam,w,h){
  const {time:t,center:o}=p,panel=w<h;
  const close=smooth((t-20)/19),lift=smooth((t-13)/17);
  const up=norm(add(o,[1.1,-.42,.06],-lift));
  const east=norm(cross([0,0,1],up)),north=cross(up,east);
  function raised(eye){
    if(t>28)eye[0]=max(eye[0],f.ground(eye[1],eye[2])+.0011);
    return eye;
  }
  if(cam==='map'){
    const blend=smooth(t/34);
    const target=add(mul(o,1-blend),[2.316,-.493,.067],blend);
    const axis=cometPolar(.084-s.yaw,clamp(.09-s.pitch,-1.53,1.53));
    const range=voyageCurve([[0,39],[9,37],[16,25],[22,11],[27,4.3],[35,1.78],[95,1.78]],t);
    const eye=add(target,axis,range);
    if(t>21&&hypot(...eye)<2.84){
      const diff=add(eye,target,-1),unit=norm(target);
      const inward=dot(diff,unit);
      if(inward<.48)for(let i=0;i<3;i++)eye[i]+=(.48-inward)*unit[i];
    }
    const c=cometFrame(eye,norm(add(target,eye,-1)),[0,0,1],.84*s.zoom,w,h);
    c.cy=h*(panel?.5:.437);
    if(h<=530&&!panel){
      c.cx=w*clamp(.5+102/w,.55,.69);c.cy=h*.385;
      c.focal*=.81;
    }
    if(panel&&h<685&&h>530){
      c.cy=h*.5+5;
      c.focal*=min(1,(h-435)/(.425*w));
    }
    return c;
  }
  if(cam==='aboard'){
    const eye=raised(add(o,up,.00185));
    const az=s.yaw,angle=clamp(-PI*.5+1.39*close+s.pitch,-PI,1.52);
    const dir=add(mul(east,cos(.38)),north,-sin(.38));
    const right=cross(dir,up);
    const ahead=add(mul(dir,cos(angle)),up,sin(angle));
    const forward=add(mul(ahead,cos(az)),right,sin(az));
    const c=cometFrame(eye,forward,cross(right,ahead),s.zoom*lerp(1.82,.78,lift),w,h);
    c.cy=h*(panel?.495:.47);return c;
  }
  const az=voyageCurve([[0,-.28],[21,.63],[40,.19],[54,.99],[65,1.69],[80,1.18],[95,1.95]],t)-s.yaw;
  const el=clamp(lerp(1.2,.206,close)-.085*smooth(1-abs(t-40)/8)-s.pitch,-1.51,1.52);
  const tangent=add(mul(east,cos(az)),north,sin(az));
  const axis=add(mul(tangent,cos(el)),up,sin(el));
  const range=voyageCurve([[0,.0054],[14,.0082],[23,.0066],[40,.0042],[52,.0069],[59,.0046],[69,.0068],[81,.0049],[95,.004]],t);
  const eye=raised(add(o,axis,range));
  const c=cometFrame(eye,norm(add(o,eye,-1)),up,s.zoom*.93,w,h);
  c.cy=h*lerp(panel?.413:.322,panel?.486:.438,close);
  if(panel){
    c.focal*=clamp((h-358)/(.90*w),.66,1.23);
    c.cy=max(c.cy,207+(.21+.215*smooth((t-56)/24))*c.focal/s.zoom);
  }
  if(h<=530&&!panel){
    c.cx=w*clamp(.5+72/w,.55,.65);
    c.cy=h*lerp(.333,.405,close);
    c.focal*=.83;
  }
  return c;
}

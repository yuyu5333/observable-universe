'use strict';
// Play an almost nine-hour interval in 96 seconds. Approach each contact
// slowly enough to inspect it. These keys retime the reconstruction only.
const philaeEpoch=25143.98;
const philaeRoad=[
  [0,0],[11,10500],[23,23000],[31,24914],[36,25104],[40,philaeEpoch],
  [44,25214],[52,26700],[57,27846],[59,27900.98],[62,28012],
  [68,29744],[76,31680],[81,31826.98],[86,31927],[92,32154],[95,32177],[96,32177]
];
function philaeState(sec){
  const rows=sec<philaeEpoch?philaeDescent:philaeRebound;
  const ms=sec*1000;
  let i=0,j=rows.length-1;
  while(j-i>1){
    const m=(i+j)>>1;
    if(rows[m][0]>ms)j=m;else i=m;
  }
  const a=rows[i],b=rows[j],dt=(b[0]-a[0])*.001;
  const u=clamp((ms-a[0])/(b[0]-a[0])),v=1-u;
  const position=[],velocity=[],light=[];
  for(let k=1;k<=3;k++){
    // Cubic Hermite, including the analytic derivative in the rotating
    // frame. Do not interpolate across the handoff between kernels.
    const m=a[k+3]*dt*.001,n=b[k+3]*dt*.001;
    position.push((lerp(a[k],b[k],smooth(u))+u*v*(v*m-u*n))*1e-6);
    velocity.push((6*u*v*(b[k]-a[k])+v*(1-3*u)*m+u*(3*u-2)*n)*.001/dt);
    light.push(lerp(a[k+6],b[k+6],u));
  }
  // SPICE scalar-first quaternion. Choose the short arc at a sign flip.
  return {position,velocity,speed:hypot(...velocity),sun:norm(light),...philaeBasis(a,b,u,10)};
}
function philaeBasis(a,b,u,start){
  const sign=a.slice(start).reduce((r,x,i)=>r+x*b[start+i],0)<0?-1:1;
  const q=a.slice(start).map((x,i)=>lerp(x,b[start+i]*sign,u));
  const d=hypot(...q),[w,l,m,n]=q.map(x=>x/d);
  const x=[1-2*(m*m+n*n),2*(l*m+w*n),2*(l*n-w*m)];
  const y=[2*(l*m-w*n),1-2*(l*l+n*n),2*(m*n+w*l)];
  return {x,y,north:cross(x,y)};
}
function philaeAt(time){
  const sec=voyageCurve(philaeRoad,time);
  const p=philaeState(sec);
  // Join the two independent solutions visually over the last 120 s of
  // descent. The raw state and body-relative speed remain unchanged.
  const blend=sec<philaeEpoch?smooth((sec-philaeEpoch+120)/120):0;
  const offset=[1,2,3].map(k=>(philaeRebound[0][k]-philaeDescent.at(-1)[k])*1e-6);
  const anchor=add(p.position,offset,blend);
  const utc=new Date((30900+round(sec))*1000).toISOString().slice(11,19);
  const jd=2456973.5+(30900+sec+67.183)/86400;
  return {...p,anchor,time,sec,utc,jd,activity:0,au:cometState(jd).au};
}

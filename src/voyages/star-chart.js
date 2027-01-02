'use strict';
// Both axes are logarithmic. Effective temperature decreases to the right.
function starChartFrame(w,h){
  const edge=max(0,(w-1020)*.5),land=h<531,narrow=w<701;
  const x=edge+(narrow?48:94),y=land?130:narrow?179:171;
  const bottom=h-(land?153:narrow?231:260);
  return {x,y,w:w-x-edge-(narrow?26:86),h:max(96,bottom-y),land,narrow};
}
function starHRPoint(f,t,l){
  return {x:f.x+f.w*(5.23-t)/1.88,y:f.y+f.h*(5.42-l)/8.04};
}
function starHRCurve(f,path){
  return path.rows.map(r=>starHRPoint(f,r.logT,r.logL));
}
function starHRPick(f,curve,stars,x,y){
  if(x<f.x-18||y<f.y-18||x>f.x+f.w+18||y>f.y+f.h+18)return null;
  let best=15,match=null;
  for(let i=1;i<curve.length;i++){
    const a=curve[i-1],b=curve[i],dx=b.x-a.x,dy=b.y-a.y;
    const k=clamp(((x-a.x)*dx+(y-a.y)*dy)/max(1e-15,dx*dx+dy*dy));
    const dist=hypot(a.x+dx*k-x,a.y+dy*k-y);
    if(dist<best){best=dist;match={eep:i+k}}
  }
  if(best<3)return match;
  for(const ref of stars){
    const u=starHRPoint(f,ref.logT,ref.logL);
    const dist=hypot(x-u.x,y-u.y);
    if(dist<best){best=dist;match={ref}}
  }
  return match;
}
function starTick(exp){
  return exp<0?String(10**exp):exp>=3?10**(exp-3)+'k':String(10**exp);
}
function starHRBackdrop(f,path,curve,w,h){
  const canvas=document.createElement('canvas');
  const factor=min(2,devicePixelRatio||1,sqrt(2000000/(w*h)));
  canvas.width=round(w*factor);canvas.height=round(h*factor);
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/w,canvas.height/h);
  const bottom=f.y+f.h,right=f.x+f.w;
  const font=f.land||f.narrow?'11px':'13px';
  const text=(caption,x,y,align='left',color='#bdcce0')=>{
    ctx.font='450 '+font+' system-ui';ctx.textAlign=align;ctx.fillStyle=color;
    ctx.fillText(caption,x,y);
  };
  const rule=(x,y,x2,y2)=>{
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle='#b3ccee22';ctx.lineWidth=1;ctx.stroke();
  };
  ctx.fillStyle='rgba(8,17,30,.76)';ctx.fillRect(f.x,f.y,f.w,f.h);
  const sparse=f.h<206;
  for(const l of sparse?[-2,0,2,4]:[-2,-1,0,1,2,3,4,5]){
    const {y}=starHRPoint(f,4,l);
    rule(f.x,y,right,y);text(starTick(l),f.x-9,y+4,'right');
  }
  for(const temp of f.w<370?[100000,20000,6000,3000]:[100000,50000,20000,10000,6000,3000]){
    const {x}=starHRPoint(f,Math.log10(temp),0);
    rule(x,f.y,x,bottom);text(temp/1000+'k',x,bottom+16,'center');
  }
  text('L / L☉',f.x-2,f.y-12);
  text('Temperature (K)',f.x+.5*f.w,bottom+34,'center');
  text('● Gaia DR3',right-(f.narrow?95:144),f.y-12,'right','#9cbdea');
  text('━ MIST · '+path.initial+' M☉',right,f.y-12,'right','#9deee2');
  ctx.globalCompositeOperation='lighter';
  for(const ref of starGaia()){
    const {x,y}=starHRPoint(f,ref.logT,ref.logL);
    const r=f.w<430?.68:1.21;
    ctx.fillStyle=ref.temp<4200?'#ff9c655b':ref.temp>7100?'#80abff70':'#cfd5ff4c';
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';
  ctx.lineJoin='round';
  ctx.beginPath();
  for(const a of curve)ctx.lineTo(a.x,a.y);
  ctx.strokeStyle='#b4ffea8c';ctx.lineWidth=1.25;ctx.stroke();
  return canvas;
}
function drawLifeChart(scene,s,p,ctx,w,h){
  const key=w+'|'+h+'|'+s.path.initial;
  if(scene.chart?.key!==key){
    const f=starChartFrame(w,h),curve=starHRCurve(f,s.path);
    scene.chart={key,f,curve,board:starHRBackdrop(f,s.path,curve,w,h)};
  }
  const {f,curve,board}=scene.chart;
  drawVoyageSky(ctx,voyageBasis({yaw:.55,pitch:0,lens:1},w,h),scene.sky,.36);
  ctx.drawImage(board,0,0,w,h);
  const eep=p.data?p.eep:curve.length;
  const point=p.data?starHRPoint(f,p.logT,p.logL):curve.at(-1);
  ctx.beginPath();
  for(let j=0;j<eep-1;j++)ctx.lineTo(curve[j].x,curve[j].y);
  ctx.lineTo(point.x,point.y);
  ctx.strokeStyle='#9bfff1';ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.stroke();
  function focusDot(x,y,color,glow){
    voyageGlow(ctx,x,y,25,glow,.8);
    ctx.beginPath();ctx.arc(x,y,8,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,3.9,0,TAU);ctx.fill();
  }
  focusDot(point.x,point.y,'#a5fff3','72,238,219');
  if(s.reference){
    const q=starHRPoint(f,s.reference.logT,s.reference.logL);
    focusDot(q.x,q.y,'#ffda97','255,181,106');
  }
}

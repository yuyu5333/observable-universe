'use strict';
function cometOrbitSamples(){
  const points=[];
  for(let jd=cometRoad[0][1];jd<cometRoad.at(-1)[1];jd+=3)points.push(cometState(jd));
  points.push(cometState(cometRoad.at(-1)[1]));
  return points;
}
function cometChartFrame(samples,s,w,h){
  const yaw=1.03+s.yaw,tilt=clamp(.81+s.pitch,.14,1.65);
  const across=[cos(yaw),sin(yaw),0],up=[-sin(yaw)*sin(tilt),cos(yaw)*sin(tilt),cos(tilt)];
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const {pos} of samples){
    const x=dot(across,pos),y=dot(up,pos);
    x0=min(x0,x);y0=min(y0,y);x1=max(x1,x);y1=max(y1,y);
  }
  const width=w*(w<h?.80:.72),height=h*(h<531?.43:.49);
  const scale=min(width/(x1-x0),height/(y1-y0))*s.zoom;
  const cx=w*.5-(x0+x1)*.5*scale;
  const cy=h*(h<531?.426:w<h?.47:.438)+(y0+y1)*.5*scale;
  const project=v=>({x:cx+scale*dot(across,v),y:cy-scale*dot(up,v)});
  const curve=samples.map(q=>({...project(q.pos),jd:q.jd}));
  return {project,curve,cx,cy,scale};
}
function cometChartTime(m,x,y){
  let jd,best=30;
  for(let i=1;i<m.curve.length;i++){
    const a=m.curve[i-1],b=m.curve[i],dx=b.x-a.x,dy=b.y-a.y;
    const k=clamp(((x-a.x)*dx+(y-a.y)*dy)/max(1e-9,dx*dx+dy*dy));
    const d=hypot(a.x+dx*k-x,a.y+dy*k-y);
    if(d<best){best=d;jd=lerp(a.jd,b.jd,k)}
  }
  return jd?cometTimeAt(jd):null;
}
function cometTails(ctx,center,plasma,dust,r,brightness,amount=34){
  if(brightness<.004||r<2)return;
  const rand=rng(48361);
  ctx.save();ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
  for(let i=0;i<amount;i++){
    const ion=i%3===0;
    const k=rand(),length=(.3+k*.85)*r;
    const spread=(rand()+rand()-1)*(ion?.108:.41);
    const x=Math.cos(plasma+spread),y=Math.sin(plasma+spread);
    const bx=cos(dust+spread),by=sin(dust+spread);
    const q=ion?.035*k:.34*k;
    const ex=center.x+length*lerp(x,bx,q),ey=center.y+length*lerp(y,by,q);
    const g=ctx.createLinearGradient(center.x,center.y,ex,ey);
    const rgb=ion?'86,161,255':'255,201,144';
    const intensity=(ion?1.2:.63)*brightness*(.35+rand()*.65)*34/amount;
    g.addColorStop(0,`rgba(${rgb},${intensity*.17})`);
    g.addColorStop(.44,`rgba(${rgb},${intensity*.068})`);
    g.addColorStop(1,`rgba(${rgb},0)`);
    ctx.lineWidth=max(.64,(ion?.044:.083)*r*pow(rand(),1.5));
    ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(center.x,center.y);
    ctx.quadraticCurveTo(center.x+x*length*.38,center.y+y*length*.38,ex,ey);
    ctx.stroke();
  }
  ctx.restore();
}
function drawCometChart(scene,s,p,ctx,w,h){
  const samples=scene.samples||=cometOrbitSamples();
  const m=scene.chart=cometChartFrame(samples,s,w,h);
  const {project,curve,cx,cy,scale}=m;
  const body=project(p.pos),behind=project(add(p.pos,norm(p.vel),-.4));
  drawVoyageSky(ctx,voyageBasis({yaw:s.yaw,pitch:s.pitch,lens:.81},w,h),scene.stars,.66);
  const anchor=(x,y,r,color)=>{
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  };
  const ink=(text,x,y,align,color)=>{
    ctx.fillStyle=color;ctx.textAlign=align;
    ctx.font='550 '+(w<570?'12':'14')+'px system-ui';
    ctx.shadowBlur=6;ctx.shadowColor='#010718';
    ctx.fillText(text,x,y);ctx.shadowBlur=0;
  };
  ctx.save();
  for(const radius of [1,2,3,4,5,6]){
    ctx.beginPath();
    for(let i=0;i<=192;i++){
      const a=TAU*i/192,e=project([radius*cos(a),radius*sin(a),0]);
      ctx.lineTo(e.x,e.y);
    }
    ctx.strokeStyle=radius===1?'#e7cc9961':'#a9caee19';ctx.lineWidth=.95;
    ctx.setLineDash(radius===1?[3,4]:[]);ctx.stroke();
  }
  ctx.setLineDash([]);
  voyageGlow(ctx,cx,cy,94,'255,150,51',.61);
  voyageGlow(ctx,cx,cy,28,'255,212,106',.9);
  anchor(cx,cy,5.3,'#ffedd5');
  ctx.beginPath();
  for(const e of curve)ctx.lineTo(e.x,e.y);
  ctx.strokeStyle='#92c5e085';ctx.lineWidth=1.6;ctx.stroke();
  ctx.beginPath();
  for(const e of curve){
    if(e.jd>p.jd)break;
    ctx.lineTo(e.x,e.y);
  }
  ctx.lineTo(body.x,body.y);
  ctx.strokeStyle='#91f3e6';ctx.lineWidth=2;ctx.shadowBlur=9;ctx.shadowColor='#2cc6ea';ctx.stroke();
  ctx.shadowBlur=0;
  const tiny=w<640||h<531;
  const clear=(x,y,t=51)=>hypot(x-body.x,y-body.y)>t;
  if(clear(cx,cy,42))ink('Sun',cx,cy-17,'center','#ffe9b1');
  for(const [t,title,side] of [[0,'2012',-1],[12,'Arrival',1],[47,'Perihelion',1],[80,'Farewell',-1]]){
    const pos=project(cometState(cometRoad.find(k=>k[0]===t)[1]).pos);
    anchor(pos.x,pos.y,3.1,'#b9ebf8');
    if(!tiny&&clear(pos.x,pos.y)){
      const x=pos.x+side*12;
      ink(title,x,pos.y+4,side===1?'left':'right','#c2d9eb');
    }
  }
  cometTails(ctx,body,Math.atan2(body.y-cy,body.x-cx),Math.atan2(behind.y-body.y,behind.x-body.x),
    min(.34*min(w,h),.94*scale),pow(p.activity,.23)*1.55);
  voyageGlow(ctx,body.x,body.y,47,'96,229,249',1.1);
  anchor(body.x,body.y,5.3,'#ecffff');
  ctx.strokeStyle='#97faf0';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(body.x,body.y,10,0,TAU);ctx.stroke();
  ink('67P',body.x,body.y+28,'center','#c5fff3');
  ctx.restore();
}

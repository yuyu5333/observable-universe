'use strict';
// A diagrammatic trail drawn over the globe, including portions hidden by
// rock. Tapping a numbered site or the path seeks the common replay clock.
function philaeMap(ctx,p,c){
  const project=q=>voyagePoint(c,add(q,c.eye,-1));
  const f=p.philae,v=f.path.map(project),focus=project(p.anchor);
  const hits=f.targets=[];
  const mobile=c.w<660;
  const inside=q=>q&&q.z>.02&&q.x>=-80&&q.x<c.w+80&&q.y>=-20&&q.y<c.h+20;
  ctx.save();
  ctx.lineJoin=ctx.lineCap='round';
  for(let pass=0;pass<3;pass++){
    const passed=pass===2;
    ctx.beginPath();let started=false;
    for(let j=0;j<v.length;j++){
      const q=v[j];
      if(passed&&j>p.time*4)break;
      if(!inside(q)){started=false;continue}
      if(!pass)hits.push({...q,t:j/4});
      if(!started)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);
      started=true;
    }
    ctx.setLineDash(pass===1?[4,6]:[]);
    ctx.lineWidth=pass?2:4;
    ctx.strokeStyle=!pass?'#04101d98':passed?'#80f5e2':'#fff3d3';
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const sites=f.sites.map(b=>({...b,q:project(b.point)}));
  const size=mobile?11:13;
  ctx.font='550 '+size+'px system-ui,sans-serif';
  ctx.textBaseline='middle';
  const labels=[];
  if(p.time>23)for(const [index,site] of sites.entries()){
    const a=site.q;
    if(!inside(a)||a.x<2||a.x>c.w-2||a.y<45||a.y>c.h-87)continue;
    const width=ctx.measureText(site.name).width+18;
    const next=index===3?(c.h<=530?-23:18):(index===2?c.h<=530?10:-26:0);
    const dx=index===3?1:index===2?-1:a.x>c.w*.5?-1:1;
    const x=clamp(a.x+dx*26-(dx>0?0:width),6,c.w-width-6);
    let y=clamp(a.y+next,63,c.h-89);
    for(let j=0;j<4&&labels.some(b=>x<b.x+b.width+6&&x+width>b.x-6&&abs(b.y-y)<27);j++)y+=28;
    labels.push({x,y,width});
    const passed=p.time>=site.t;
    const tone=passed?'#90fff0':'#ffe7b3';
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(x+width/2,y);
    ctx.lineWidth=1;ctx.strokeStyle=tone;ctx.stroke();
    ctx.fillStyle=tone;ctx.beginPath();ctx.arc(a.x,a.y,4,0,TAU);ctx.fill();
    ctx.strokeStyle='#041527';ctx.stroke();
    ctx.fillStyle='#06111ded';ctx.beginPath();ctx.roundRect(x,y-12,width,24,8);ctx.fill();
    ctx.fillStyle=tone;ctx.fillText(site.name,x+9,y+.6);
    hits.unshift({x:x+width/2,y,width,t:site.t});
  }
  if(inside(focus)){
    const {x,y}=focus;
    ctx.fillStyle='#fff';ctx.strokeStyle='#51ebd9';ctx.lineWidth=1.8;
    ctx.shadowColor='#03d3de';ctx.shadowBlur=9;
    ctx.beginPath();ctx.arc(x,y,4.3,0,TAU);ctx.fill();
    ctx.beginPath();ctx.arc(x,y,10.5,0,TAU);ctx.stroke();
  }
  ctx.restore();
}
function philaePick(f,x,y){
  let best=18,t=null;
  for(const q of f.targets||[]){
    if(q.width&&abs(x-q.x)<q.width*.5+4&&abs(y-q.y)<17)return q.t;
    const d=hypot(x-q.x,y-q.y);
    if(!q.width&&d<best){best=d;t=q.t}
  }
  return t;
}

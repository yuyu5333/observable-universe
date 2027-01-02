'use strict';
// A thin, hypothetical haze and high curtains of light. These layers
// have no measured counterpart on b. This is the software fallback.
function neighborCurtains(c,ctx,p,opacity=1){
  if(p.night<.11)return;
  const motion=(p.lights?.time||0)*TAU/120;
  const map=(a,h)=>c.project(add(c.eye,[sin(a)*cos(h),sin(h),-cos(a)*cos(h)]));
  const center=Math.atan2(c.forward[0],-c.forward[2]);
  const step=clamp(.989/c.focal,.00043,.009),fov=min(PI,Math.atan(.57*c.w/c.focal)+abs(c.forward[1])*2);
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let band=0;band<2;band++){
    const seed=band+4+.31*sin(motion*3+band);
    for(let i=floor((center-fov)/step);i<=(center+fov)/step;i++){
      const a=i*step+.023*sin(i*step*7+motion*4);
      const t=sin(a*4+seed)*.97+.37*sin(a*7+1.4)+.11*cos(29*a+seed);
      const line=.29+.19*band+.108*t+.055*sin(a*2-1);
      const power=clamp(.45+.35*cos(a*3+seed)+.38*walkNoise(24*cos(a),41*sin(a)+seed));
      const high=line+.155+.31*power+.034*sin(119*a)+.033*sin(269*a+seed);
      const l=map(a,line-.04),h=map(a+.02*sin(a),high);
      if(l.depth<.08||h.depth<.08||min(l.x,h.x)>c.w+10||max(l.x,h.x)<-10)continue;
      const g=ctx.createLinearGradient(l.x,l.y,h.x,h.y);
      g.addColorStop(0,'#24ffc400');
      g.addColorStop(.13,band?'#689ffc61':'#36f5cc9e');
      g.addColorStop(.305,'#4cd1e054');
      g.addColorStop(.77,'#995dd41c');
      g.addColorStop(1,'#512b9100');
      ctx.strokeStyle=g;
      ctx.lineWidth=4.36*c.focal*step/(l.depth*l.depth);
      ctx.globalAlpha=opacity*p.night*power*(.086+.055*cos(a*128+7*sin(28*a))**2);
      ctx.beginPath();ctx.moveTo(l.x,l.y);ctx.lineTo(h.x,h.y);ctx.stroke();
    }
  }
  ctx.restore();
}
function alienPhotosphere(s,c,ctx){
  const p=s.planet,f=p.burst,k=p.beacon,q=c.project(add(c.eye,k));
  const elevation=p.altitude+passDepression(s);
  if(q.depth<.19||elevation<-.24)return;
  const {x,y}=q,scale=c.focal/q.depth,r=scale*Math.tan(proximaRadius());
  ctx.save();
  const glow=(1-smooth((-.025-elevation)/.212))*(1-airClear(s)*.37);
  ctx.globalAlpha=glow;
  skyBloom(ctx,x,y,scale*.85,[[0,'#ffdeac'],[.139,'#ff9653e5'],[.38,'#ff694969'],[.67,'#f5704b21'],[1,'#ff555500']]);
  ctx.save();ctx.translate(x,y);ctx.scale(1,.238);
  skyBloom(ctx,0,0,scale*.943,[[0,'#fffcdc'],[.18,'#ffc38bb7'],[.55,'#fa84653e'],[1,'#ff632000']]);
  ctx.restore();
  if(elevation>=-proximaRadius()-.066){
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=1;
    ctx.rotate(Math.atan2(y-c.h/2,x-c.w/2));
    ctx.scale(1/q.depth,1);
    skyBloom(ctx,0,0,12*r,[[0,'#ffffff'],[.08,'#ffe6bdf2'],[.14,'#ffbf80dc'],[.32,'#ff934086'],[.63,'#ff773733'],[1,'#ee562400']]);
    // Sparse bright arcs, drawn at angular size even through the lens.
    ctx.lineWidth=max(.56,r*.032);ctx.strokeStyle='#fff1be91';
    for(const a of [.45,1.67,2.27,3.42,3.87,5.72]){
      ctx.save();ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(.93*r,-.187*r);
      ctx.bezierCurveTo(1.155*r,-.28*r,1.146*r,.218*r,.965*r,.18*r);ctx.stroke();ctx.restore();
    }
    const disk=ctx.createRadialGradient(0,0,0,0,0,r);
    disk.addColorStop(0,'#fffef0');disk.addColorStop(.78,'#fffbd8');disk.addColorStop(1,'#ffd986');
    circle(ctx,0,0,r,disk);
    if(f){
      const a=.64+.15*f;
      ctx.globalAlpha=f;
      const u=-r*a,v=-r*.59;
      skyBloom(ctx,u,v,scale*.712,[[0,'#ffffff'],[.081,'#fcfdff'],[.235,'#d8f1fff7'],[.51,'#c4d6ff60'],[1,'#bbb0ff00']]);
      ctx.translate(u,v);ctx.rotate(.08);ctx.scale(1,.020);
      skyBloom(ctx,0,0,scale*.71,[[0,'#ffffff'],[.15,'#f2faffb0'],[.42,'#e0eaff45'],[1,'#accdff00']]);
    }
    ctx.restore();
  }
  ctx.restore();
}
function alienStrata(c,ctx,p){
  const random=rng(120546);
  ctx.save();
  for(let i=0;i<200;i++){
    const yaw=random()*TAU,alt=.018+.395*random()**2;
    const d=[sin(yaw)*cos(alt),sin(alt),-cos(yaw)*cos(alt)];
    const q=c.project(add(c.eye,d));
    const width=.044+.351*random()**1.86,thickness=.012+.063*random()**1.85;
    const size=width*c.focal/max(q.depth,.31);
    if(q.depth<.27||q.x< -size||q.x>c.w+size||q.y< -size||q.y>c.h+size)continue;
    const glow=dot(p.beacon,d);
    ctx.save();ctx.translate(q.x,q.y);ctx.rotate(.056*cos(yaw*2)-.023);
    ctx.scale(1,thickness);
    if(i%4)skyBloom(ctx,0,0,size,[[0,glow>.8?'#fff2d31c':'#dacfff0b'],[1,'#f9c9bb00']]);
    else skyBloom(ctx,0,0,size,[[0,'#1d102722'],[1,'#24193500']]);
    ctx.restore();
  }
  ctx.restore();
}
function paintAlienSky(s,c,ctx){
  const p=s.planet,alt=s.flight?.height||0;
  const base=[[0,255,141,94],[.087,190,83,84],[.201,100,53,85],[.396,35,32,63],[.74,9,14,37],[1.45,3,7,21]];
  const noon=[[255,206,133],[241,161,94],[200,107,67],[141,64,58],[79,42,55],[44,24,46]];
  const night=[[53,89,121],[28,49,82],[16,26,56],[7,13,33],[4,8,22],[2,5,19]];
  for(let i=0;i<base.length;i++)for(let j=0;j<3;j++){
    const rgb=lerp(lerp(base[i][j+1],noon[i][j],p.day),night[i][j],p.night);
    base[i][j+1]=lerp(rgb,[211,213,252][j],p.burst*(.41-.069*i))*(1-.29*smooth(alt/9500)*min(1,i/1.9));
  }
  const upper=spaceGradient(s,base);
  ctx.save();
  expeditionGradient(c,ctx,base);
  neighborVault(s,c,ctx);
  if(upper<1&&(!walkDevice||p.lights?.software))neighborCurtains(c,ctx,p,auroraStrength(s));
  alienPhotosphere(s,c,ctx);
  ctx.globalAlpha=1-upper;
  if(upper<1)alienStrata(c,ctx,p);
  ctx.restore();
}

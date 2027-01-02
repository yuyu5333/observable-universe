'use strict';
// Bright HYG stars in a virtual sky. The dim point layer is illustrative.
// This deliberately does not change when other surveys finish streaming.
function voyageStars(data){
  const stars=[];
  for(let i=0;i<data.length;i+=5){
    const mag=data[i+3];
    if(mag>4.75)continue;
    const bv=data[i+4];
    stars.push({dir:sky(data[i],data[i+1]),mag,color:bv<.12?'#cbe6ff':bv>.9?'#ffe4bd':'#f8f7ff'});
  }
  return stars;
}
function makeVoyageSky(){
  const points=voyageStars(window.FLIGHT_STARS||window.STARS||[]);
  const rand=rng(841351);
  for(let i=0;i<9400;i++){
    const y=rand()*2-1,ra=rand()*TAU,r=sqrt(1-y*y);
    points.push({dir:[r*cos(ra),y,r*sin(ra)],mag:4.8+2.5*rand(),color:rand()>.24?'#b5d7fa':'#ffe5c9'});
  }
  return points;
}
function voyageGlow(ctx,x,y,r,color,strength){
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [a,b] of [[0,1],[.04,.72],[.12,.35],[.28,.14],[.55,.047],[1,0]]){
    gradient.addColorStop(a,`rgba(${color},${clamp(strength*b)})`);
  }
  ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function drawVoyageSky(ctx,c,field,exposure=1){
  const g=ctx.createLinearGradient(0,0,0,c.h);
  g.addColorStop(0,'#02050c');g.addColorStop(.48,'#080f21');g.addColorStop(1,'#030713');
  ctx.fillStyle=g;ctx.fillRect(0,0,c.w,c.h);
  if(!flags.stars||exposure<=0)return;
  const scale=clamp(min(c.w,c.h)/660,.83,1.35);
  for(const {dir,mag,color} of field){
    const p=voyagePoint(c,dir);
    if(!p||p.x< -8||p.y< -8||p.x>c.w+8||p.y>c.h+8)continue;
    const k=clamp((7.8-mag)/7);
    const r=scale*(.24+1.33*k*k);
    ctx.globalAlpha=clamp((.04+k*1.14)*exposure);
    if(mag<3.7)voyageGlow(ctx,p.x,p.y,11*k,'161,201,255',.4);
    ctx.fillStyle=color;
    if(mag<4.7){ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill()}
    else ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
  }
  ctx.globalAlpha=1;
}
function voyageSun(ctx,c,sun,angle,strength=1){
  const p=voyagePoint(c,sun);
  if(!p||!strength)return;
  const r=max(.8,c.focal*angle/p.z);
  if(p.x< -c.w||p.y< -c.h||p.x>2*c.w||p.y>2*c.h)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(strength);
  voyageGlow(ctx,p.x,p.y,min(c.w,c.h)*.64,'255,184,97',.35);
  voyageGlow(ctx,p.x,p.y,r*4+33,'255,218,151',.78);
  ctx.fillStyle='#fffef3';ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill();
  ctx.restore();
}

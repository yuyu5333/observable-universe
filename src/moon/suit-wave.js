'use strict';
// A short greeting ends with the hand raised. The final pose needs no
// animation loop and remains still until the visitor moves or lowers it.
function suitCanWave(s){
  return !s.flight&&!s.drop&&!s.reel&&!s.driving&&!!(s.exterior||s.portrait||s.instrument?.type==='mast');
}
function suitGreeting(s,held=false){
  if(s.info||!suitCanWave(s))return;
  if(s.greeting){
    if(still)s.greeting=null;
    else s.greeting.lowering=true;
  }else{
    const freeze=still||held;
    s.greeting={time:freeze?3:0,lift:freeze?1:0,sway:0,lowering:false};
  }
  dirty=true;save();
}
function greetingLink(s,h){
  const pose=h?.get('wave');
  if(pose==='hold'||pose==='1')suitGreeting(s,pose==='hold');
}
function greetingHash(s){
  return suitCanWave(s)&&s.greeting&&!s.greeting.lowering?'&wave=hold':'';
}
function waveStep(s,dt){
  const g=s.greeting;
  if(!g||s.info)return;
  if(!suitCanWave(s)){s.greeting=null;dirty=true;return}
  if(s.pace>.1||s.air||s.vy)g.lowering=true;
  if(g.lowering){
    g.time=min(.8,g.time)-dt;
    g.lift=still?0:smooth(g.time/.8);
    g.sway*=exp(-dt*6);
    if(g.lift<=0)s.greeting=null;
  }else{
    if(g.time>=3)return;
    g.time=still?3:min(3,g.time+dt);
    g.lift=smooth(g.time/.8);
    const u=clamp((g.time-.75)/2.15);
    g.sway=.315*sin(2*TAU*u)*smooth(u*9)*smooth((1-u)*9);
  }
  dirty=true;
}
function waveButtons(s){
  const mast=s.instrument?.type==='mast';
  const visible=suitCanWave(s)&&!s.info;
  for(const [id,show] of [['walk-wave',!mast],['rig-wave',mast]]){
    const b=$('#'+id);
    b.hidden=!(visible&&show);
    if(b.hidden)continue;
    const up=!!s.greeting&&!s.greeting.lowering;
    b.textContent=up?'Lower':'Wave';
    b.title=(up?'Lower your hand':'Wave at the camera')+' · J';
    b.setAttribute('aria-pressed',up);
  }
}
// Interpolate directions instead of positions. The upper arm and
// forearm keep their lengths even while the elbow is rising.
function wavePose(g,shoulder,elbow,glove){
  const u=g.lift,side=g.sway;
  function direction(a,b,v,t){
    const p=norm(add(b,a,-1));
    const q=norm(v);
    const angle=Math.acos(clamp(dot(p,q),-1,1));
    if(angle<.0001)return p;
    return norm(add(mul(p,sin((1-t)*angle)),q,sin(t*angle)));
  }
  const arm=direction(shoulder,elbow,[.86,.161,-.47],u);
  const sleeve=direction(elbow,glove,[.078+side,.905,-.265],smooth(u));
  const joint=add(shoulder,arm,.287);
  return {elbow:joint,glove:add(joint,sleeve,.264)};
}

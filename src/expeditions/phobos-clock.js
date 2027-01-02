'use strict';
function phobosPlan(h){
  const paused=h.has('t')?h.get('play')!=='1':h.get('play')==='0';
  const value=Number(h.get('t'));
  const time=Number.isFinite(value)&&h.has('t')?clamp(value,0,phobosDuration):still?24:0;
  const mode=['ground','filter','compare','walk'].includes(h.get('scope'))?h.get('scope'):'auto';
  // RMC 18/0 is the sol 396 final fix. The change of sol overnight did
  // not move Perseverance. The sol 397 drive came after the transit.
  const params=new URLSearchParams({sol:396,start:'ground'});
  const walk=readLandingNumbers(h,'walk',7);
  if(walk&&hypot(walk[0],walk[1])<=75){
    for(const key of ['walk','pose','wave','lamp'])if(h.has(key))params.set(key,h.get(key));
    if(h.get('camera')==='suit'||mode==='walk'&&inspectionViews.some(v=>v.id===h.get('camera'))){
      params.set('camera',h.get('camera'));
      for(const key of ['helmet','eye'])if(h.has(key))params.set(key,h.get(key));
    }
  }
  return {mode,time,playing:time<phobosDuration&&!still&&!paused,params};
}
function phobosHash(s,pack){
  const q=s.transit||s.sunWatch,mode=s.sunWatch?'walk':q.mode;
  const pose=s.instrument?inspectionLink(s,pack):s.exterior?'&camera=suit&pose='+pack([s.exterior.face,s.exterior.tilt,s.exterior.zoom]):'';
  return '&view=surface&transit=phobos&t='+Number(q.time.toFixed(3))+'&play=0'+
    (mode==='auto'?'':'&scope='+mode)+'&walk='+pack([s.x,s.z,shortAngle(s.yaw),s.tilt,s.zoom,0,0])+pose+greetingHash(s);
}
function phobosAuto(t){
  return smooth((t-.91)/4.55)*(1-smooth((t-42.5)/4.96));
}
function phobosZoom(q){
  return q.mode==='auto'?phobosAuto(q.time):q.mode==='ground'?0:1;
}
function setPhobosTime(s,t){
  const q=s.transit||s.sunWatch;
  q.time=clamp(t,0,phobosDuration);
  q.frame=phobosFrame(q.time);
  s.sun=q.frame.sun;
  if(!q.pan)q.zoom=phobosZoom(q);
  if(q.time===phobosDuration)q.playing=false;
  dirty=true;
}
function startPhobos(s,plan){
  const free=plan.mode==='walk',glass=$('#walk-glass');
  const q=s.transit={time:plan.time,playing:plan.playing,mode:plan.mode,speed:1,mark:-1,
    surfaceLabel:glass.getAttribute('aria-label'),aim:free?0:1};
  setPhobosTime(s,q.time);
  s.light=0;s.solar=null;
  if(!plan.params.has('walk')){
    const a=q.frame.az-.21;
    s.x=-sin(a)*6.28;s.z=cos(a)*6.28;
    s.yaw=a;s.tilt=-.104;s.zoom=1;
    s.trail=[[s.x,s.z]];
    s.planet.twist=expeditionTwist(s.planet.origin,expeditionPoint(s));
  }
  bindPhobos(s);
  if(free){endPhobos(s);return}
  openPhobos(s,q);
  if(q.mode==='compare')readMastcam(s);
}
function openPhobos(s,q){
  releaseWalk(s);
  s.info='transit';s.clean=false;
  s.transit=q;s.sunWatch=null;
  $('#phobos-view').hidden=false;
  $('#phobos-notes').hidden=true;
  $('#phobos-message').hidden=true;
  const glass=$('#walk-glass');
  glass.setAttribute('aria-label','Phobos transit. 1 for the ground, 2 for the solar filter, 3 for Mastcam-Z. Space to play or pause. Arrow keys step. Escape to walk.');
  glass.focus({preventScroll:true});
}
function followPhobos(s){
  const q=s.sunWatch;
  if(!q||s.info||s.instrument||s.flight||s.air||s.drop)return;
  openPhobos(s,q);
  phobosMode(s,'filter');
}
function phobosLayout(w,h){
  const low=h<=492&&w>h;
  const top=low?53:w<=620?70:86;
  const bottom=low?91:w<=620?167:181;
  const height=max(70,h-top-bottom);
  return {low,y:top+height*.5,r:min(w*.414,height*.476),height,top};
}
function phobosLens(s,w,h,baseView){
  const q=s.transit,{az,el,radius}=q.frame;
  const layout=phobosLayout(w,h);
  // Keep the whole vehicle and the Sun between the title and controls.
  // Allow 24 degrees below the horizontal for the nearest wheel.
  const desk=min(layout.height,.99*w);
  const base=desk*.739,limit=layout.r/radius;
  const zoom=q.zoom,scale=exp(lerp(Math.log(base),Math.log(max(base,limit)),zoom));
  // Interpolate the Sun's screen position. Linearly interpolating
  // angles during an exponential zoom can push it out of the frame.
  const rim=layout.y-desk*.411;
  const tilt=el+Math.atan((lerp(rim,layout.y,zoom)-h*.5)/scale);
  const yaw=az-.137*(1-zoom)*base/scale;
  if(baseView&&q.aim<1){
    const a=baseView.yaw;
    return {yaw:a+shortAngle(yaw-a)*q.aim,tilt:lerp(baseView.tilt,tilt,q.aim),focal:lerp(baseView.focal,scale,q.aim)};
  }
  return {yaw,tilt,focal:scale};
}
function advancePhobos(s,dt){
  const q=s.transit||s.sunWatch;
  if(q.notes)return;
  if(s.sunWatch&&hypot(s.x,s.z)>75){
    expeditionLight(s,0);
    statusMsg('Outside the landing area. Restoring the morning sky.');
    dirty=true;save();return;
  }
  if(q.playing){
    const before=floor(q.time);
    setPhobosTime(s,q.time+dt*q.speed);
    if(!q.playing||floor(q.time)!==before)save();
  }
  const p=q.pan;
  if(!p)return;
  // Tilt to the Sun before narrowing the field of view. Reverse
  // those steps to restore the exact camera pose used on foot.
  p.step=still?p.duration:min(p.duration,p.step+dt);
  const wide=p.exit?p.lens:0,narrow=p.exit?0:p.turn;
  q.aim=lerp(p.aim,p.exit?0:1,p.turn?smooth((p.step-wide)/p.turn):1);
  q.zoom=lerp(p.from,p.to,p.lens?smooth((p.step-narrow)/p.lens):1);
  dirty=true;
  if(p.step>=p.duration){
    q.zoom=p.to;q.aim=p.exit?0:1;q.pan=null;
    if(p.exit)endPhobos(s);
  }
}
function phobosMode(s,mode,exit=false){
  const q=s.transit;
  q.mode=mode;
  const to=phobosZoom(q);
  const turn=.74*abs((exit?0:1)-q.aim),lens=(exit?.78:1.07)*abs(q.zoom-to);
  q.pan=null;
  if(!still&&turn+lens>0)q.pan={from:q.zoom,aim:q.aim,to,step:0,lens,turn,duration:turn+lens,exit};
  else if(exit){endPhobos(s);return}
  else{q.zoom=to;q.aim=1}
  if(mode==='compare')readMastcam(s);
  else $('#phobos-message').hidden=true;
  dirty=true;save();
}
function endPhobos(s){
  const q=s.transit;
  q.zoom=0;q.aim=0;q.mode='ground';q.pan=null;
  s.sunWatch=q;s.transit=null;s.info='';s.clean=false;
  $('#phobos-view').hidden=$('#phobos-notes').hidden=true;
  const glass=$('#walk-glass');
  glass.setAttribute('aria-label',q.surfaceLabel);
  glass.focus({preventScroll:true});
  dirty=true;save();
}
function returnFromPhobos(s){
  if(s.transit.pan?.exit)endPhobos(s);
  else phobosMode(s,'ground',true);
}
function phobosPlay(s){
  const q=s.transit||s.sunWatch;
  if(q.time>=phobosDuration)setPhobosTime(s,0);
  q.playing=!q.playing;
  dirty=true;save();
}
function seekPhobos(s,t){
  const q=s.transit;
  q.playing=false;q.pan=null;q.aim=1;
  setPhobosTime(s,t);save();
}
function phobosNotes(s,show){
  const q=s.transit;
  if(show){q.resume=q.playing;q.playing=false}
  else q.playing=!!q.resume;
  q.notes=show;$('#phobos-notes').hidden=!show;
  $('#phobos-view header').inert=$('#phobos-modes').inert=$('#phobos-steps').inert=$('#phobos-controls').inert=show;
  $(show?'#phobos-back':'#phobos-info').focus({preventScroll:true});
  dirty=true;
}
function phobosKey(s,e,k){
  const q=s.transit;
  if(k==='tab'||(k===' '||k==='enter')&&e.target.closest('button,a'))return true;
  if(q.notes){
    if(k==='escape'||k==='h'||k==='?')phobosNotes(s,false);
    return true;
  }
  if(k==='escape'&&s.clean){s.clean=false;dirty=true;return true}
  if(e.target===$('#phobos-time')&&/^(arrow|home|end|page)/.test(k))return true;
  e.preventDefault();
  if(k==='arrowleft'||k==='arrowright'){
    const direction=k==='arrowleft'?-1:1;
    if(q.mode==='compare'&&!e.shiftKey)stepMastcam(s,direction);
    else seekPhobos(s,q.time+direction*(e.shiftKey?5:.3));
  }
  if(e.repeat)return true;
  if(k==='escape')returnFromPhobos(s);
  else if(k===' '||k==='k')phobosPlay(s);
  else if(k==='i'){s.clean=!s.clean;dirty=true}
  else if(k==='r'){seekPhobos(s,0);if(!still)phobosPlay(s)}
  else if(k==='h'||k==='?'){s.clean=false;phobosNotes(s,true)}
  else if(['1','2','3'].includes(k))phobosMode(s,['ground','filter','compare'][Number(k)-1]);
  return true;
}
function bindPhobos(s){
  const active=()=>visit.walk===s&&s.transit;
  const bind=(id,fn)=>$('#phobos-'+id).onclick=()=>{
    if(!active())return;
    fn();
    if(active()&&!s.transit.notes&&id!=='back')$('#walk-glass').focus({preventScroll:true});
  };
  const watching=()=>visit.walk===s&&s.sunWatch&&!s.info;
  $('#walk-watch').onclick=()=>{if(watching())followPhobos(s)};
  $('#watch-play').onclick=()=>{
    if(!watching())return;
    phobosPlay(s);$('#walk-glass').focus({preventScroll:true});
  };
  bind('ground',()=>phobosMode(s,'ground'));
  bind('filter',()=>phobosMode(s,'filter'));
  bind('pair',()=>phobosMode(s,'compare'));
  bind('play',()=>phobosPlay(s));
  bind('prev',()=>stepMastcam(s,-1));
  bind('next',()=>stepMastcam(s,1));
  bind('walk',()=>returnFromPhobos(s));
  bind('info',()=>phobosNotes(s,true));
  bind('back',()=>phobosNotes(s,false));
  bind('speed',()=>{
    const q=s.transit,levels=[.25,1,2,4];
    q.speed=levels[(levels.indexOf(q.speed)+1)%4];dirty=true;
  });
  for(const [id,t] of [['entry',6],['middle',23.8],['leave',41.34]])bind(id,()=>seekPhobos(s,t));
  $('#phobos-time').oninput=e=>{if(active())seekPhobos(s,Number(e.target.value))};
  $('#phobos-view header').inert=$('#phobos-modes').inert=$('#phobos-steps').inert=$('#phobos-controls').inert=false;
}
function phobosHUD(s){
  const q=s.transit;
  const mode=q.mode==='auto'?(q.zoom>.5?'filter':'ground'):q.mode;
  for(const [id,key] of [['ground','ground'],['filter','filter'],['pair','compare']]){
    $('#phobos-'+id).setAttribute('aria-pressed',mode===key);
  }
  const at=new Date(Date.UTC(2022,3,2,10,54,24)+round(q.time*1000));
  const time=at.toISOString().slice(11,21);
  $('#phobos-readout time').textContent=time+' UTC';
  $('#phobos-readout b').textContent=(q.frame.covered*100).toFixed(1)+'% covered';
  const compare=mode==='compare'&&q.detector&&q.zoom===1;
  $('#phobos-steps').hidden=!compare;
  if(compare){
    const n=mastcamIndex(q.time);
    $('#phobos-prev').disabled=n===0;
    $('#phobos-next').disabled=n===mastcamTimes.length-1;
    $('#phobos-steps').setAttribute('aria-label','Mastcam-Z frame '+(n+1)+' of '+mastcamTimes.length);
  }
  $('#phobos-readout span').textContent=compare?'Phase match':'Simulation';
  const slider=$('#phobos-time');
  slider.value=q.time;
  slider.setAttribute('aria-valuetext',time+' UTC, '+(q.frame.covered*100).toFixed(1)+' percent covered');
  const button=$('#phobos-play'),label=q.playing?'Pause':q.time>=phobosDuration?'Replay':'Play';
  if(q.label!==label){
    q.label=label;button.title=label+' · Space';
    button.setAttribute('aria-label',label+' transit');
    button.innerHTML=icon(q.playing?'pause':'play');
  }
  $('#phobos-speed').textContent=q.speed+'×';
  phobosCurve(q);
}

// The diffuse component and exposure are illustrative. Avoid applying
// this display approximation to the filtered Sun or detector samples.
function shadePhobos(q,ctx){
  const dim=(1-Math.pow(1-q.frame.covered*.83,1/2.2))*(1-smooth(q.zoom/.61));
  if(dim<.0001)return;
  ctx.save();ctx.globalAlpha=dim;
  ctx.fillStyle='#0f0d13';ctx.fillRect(0,0,W,H);ctx.restore();
}
function stepMastcam(s,direction){
  const time=s.transit.time;
  const i=mastcamIndex(time);
  const k=clamp(i+direction,0,mastcamTimes.length-1);
  seekPhobos(s,(mastcamOffset+mastcamTimes[k])/1000);
}
function watchButtons(s){
  const q=s.sunWatch,play=$('#watch-play');
  const label=q.playing?'Pause':q.time>=phobosDuration?'Replay':'Play';
  if(label!==q.watchLabel){
    q.watchLabel=label;
    play.title=label+' transit · K';
    play.setAttribute('aria-label',label+' transit on foot');
    play.innerHTML=icon(q.playing?'pause':'play');
  }
  const cover=round(q.frame.covered*100);
  $('#walk-watch').textContent='Transit '+cover+'%';
  $('#walk-watch').title='Track Phobos against the Sun · T';
  $('#walk-site small').textContent='2 Apr 2022 · '+(q.playing?'Transit':'Paused');
}

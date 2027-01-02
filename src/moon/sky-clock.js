'use strict';
// The event clock operates independently of surface and flight motion.
// Shared links always reopen at a still frame.
function walkClock(s){
  if(s.planet?.id==='proxima-b'){
    if(polarControl(s))toggleLights(s);else alienFlare(s);
    return;
  }
  if(s.planet){nextExpeditionLight(s);return}
  if(!s.epoch){
    // Choosing another preset restores local morning, noon or evening.
    if(!s.flight||s.flight.mode==='free')s.sunAnchor=null;
    s.orbitSun=null;
    walkSun(s,(s.light+1)%3);return;
  }
  s.epoch.open=!s.epoch.open;
  dirty=true;
}
function returnToDaylight(s){
  s.epoch=null;s.skyPose=null;s.disk=null;s.light=1;s.earthFocus=null;s.sunAnchor=null;
  moonSky(s,s.world.point);
  moonUpdateSite(s);
  dirty=true;save();
}
function advanceEpoch(s,dt){
  const clock=s.epoch;
  if(!clock?.playing||clock.name!=='eclipse')return;
  clock.t=min(29400,clock.t+dt*clock.speed);
  if(clock.t>=29400)clock.playing=false;
  restoreSkyLight(s,s.world.point);
  if(!clock.lastSave||last-clock.lastSave>1600||!clock.playing){clock.lastSave=last;save()}
  dirty=true;
}
function playEpoch(s){
  const clock=s.epoch;
  if(clock?.name!=='eclipse')return;
  if(clock.t>=29400)clock.t=6600;
  clock.playing=!clock.playing;
  dirty=true;save();
}
function reopenSky(s){
  const clock=s.epoch;
  if(!clock)return;
  clock.playing=false;
  const rise=clock.name==='as8';
  const p=s.world.point,opts={t:clock.t.toFixed(3)};
  if(!rise&&eclipseVisible(p)&&moonLeg(p,blueGhostSite()).length>2)opts.observer=p.lat.toFixed(6)+','+p.lon.toFixed(6);
  openSkyReplay(rise?'earthrise':'lunar-eclipse',opts);
}
function initEpoch(){
  const bind=(name,act)=>$('#epoch-'+name).onclick=()=>{
    const s=visit.walk;
    if(!s?.epoch||s.info||s.reel)return;
    act(s,s.epoch);
    if(visit.walk===s)$('#walk-glass').focus({preventScroll:true});
    dirty=true;save();
  };
  bind('watch',reopenSky);
  bind('day',returnToDaylight);
  bind('play',playEpoch);
  bind('close',s=>walkClock(s));
  bind('rate',(_,clock)=>{
    const rates=[60,300,600,1200];
    clock.speed=rates[(rates.indexOf(clock.speed)+1)%rates.length];
  });
  const slider=$('#epoch-slider');
  slider.oninput=()=>{
    const s=visit.walk;
    if(s?.epoch?.name!=='eclipse'||s.info||s.reel)return;
    s.epoch.t=clamp(+slider.value,6600,29400);
    s.epoch.playing=false;
    restoreSkyLight(s,s.world.point);
    dirty=true;save();
  };
}
function epochHud(s){
  const light=$('#walk-light'),panel=$('#epoch-panel'),clock=s.epoch;
  panel.hidden=!clock?.open||!!s.info||s.drop>0||!!s.restoring;
  const rise=clock?.name==='as8';
  const label=rise?'Apollo 8':clock?'Eclipse':s.orbitSun?'Orbital light':['Morning','High Sun','Evening'][s.light];
  const action=clock?'Historical sky controls':'Change sunlight';
  $('#walk-light span').textContent=label;
  if(light.title!==action+' · L'){
    light.title=action+' · L';
    light.setAttribute('aria-label',action);
  }
  if(clock)light.setAttribute('aria-expanded',!panel.hidden);
  else light.removeAttribute('aria-expanded');
  if(panel.hidden)return;
  const time=skyTime({t:clock.t,rise});
  $('#epoch-time').textContent=rise?'24 Dec 1968 · '+time:'14 Mar 2025 · '+time;
  $('#epoch-controls').hidden=rise;
  $('#epoch-watch').textContent=rise?'Earthrise':eclipseVisible(s.world.point)?'Watch here':'Blue Ghost';
  if(rise)return;
  const play=$('#epoch-play');
  const mode=clock.playing?'pause':clock.t>=29400?'replay':'play';
  if(play.dataset?.mode!==mode){
    play.innerHTML=icon(mode);
    play.setAttribute('aria-label',clock.playing?'Pause eclipse clock':'Play eclipse clock');
    play.setAttribute('data-mode',mode);
  }
  $('#epoch-slider').value=clock.t;
  $('#epoch-slider').setAttribute('aria-valuetext',time);
  $('#epoch-rate').textContent=clock.speed+'×';
}
function eclipseBearing(s){
  const center=Math.atan2(s.earth[0],-s.earth[2]);
  if(s.wild||s.index!==3||hypot(s.x,s.z)>15)return center;
  const gap=shortAngle(Math.atan2(-s.x,s.z)-center);
  // Balance the lander and the ring if they are close enough for one frame.
  return center+gap*.46*(1-smooth((abs(gap)-.32)/.49));
}
// Start at the visitor's position, just before the last sliver disappears.
function visitEclipse(s){
  if(s.epoch?.name==='eclipse'){reopenSky(s);return}
  releaseWalk(s);
  const p=s.world.point,height=walkHeight(s.ground.field,s.x,s.z)+1.66;
  const times=eclipseContacts(p,height);
  s.epoch={name:'eclipse',t:still?times[2]:times[1]-132,playing:!still,speed:60,open:true};
  restoreSkyLight(s,p);
  const yaw=eclipseBearing(s);
  s.earthFocus=null;
  s.look={from:s.yaw,lower:s.tilt,zoom:s.zoom,dy:shortAngle(yaw-s.yaw),tilt:.091,to:1,time:0,widen:true};
  if(still)walkPan(s,1);
  moonUpdateSite(s);dirty=true;save();
}

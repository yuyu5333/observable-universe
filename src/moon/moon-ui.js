'use strict';
// Coordinate travel controls with the existing Moonwalk input owner. An
// async request is valid only for the same visit and the same action.
function moonRequest(s,action){
  if(moonField.grid){action();return}
  const token=s.pending={};
  dirty=true;
  prepareMoonField().then(ready=>{
    if(visit.walk!==s||s.pending!==token)return;
    s.pending=null;
    if(ready)action();
    else{
      s.restoring=false;
      s.mapError=true;dirty=true;
    }
  });
}
function moonRestoreLink(s,value){
  const raw=value.split(','),[lat,lon,height,step]=raw.map(Number);
  if(raw.length!==4||raw.some(x=>!x.trim()||!Number.isFinite(+x))||
    abs(lat)>90||abs(lon)>180||height>moonCeiling||height<0&&height!==-1||
    !Number.isInteger(step)||step<0||step>=moonSpeeds.length||walkRemote(s))return;
  s.retryPosition=value;s.restoring=true;s.drop=0;s.mapError=false;
  const p=moonFrame(lat,lon);
  moonRequest(s,()=>{
    s.restoring=false;s.retryPosition=null;
    s.world.pace=step;
    if(height>=0){
      const zoom=s.zoom,f=moonStart(s);
      s.zoom=zoom;
      f.riseTo=f.height=height;
    }
    moonPlace(s,p);
    if(!s.flight){
      walkBound(s);moonFollow(s);
      s.trail.push(null,[s.x,s.z]);
    }
    moonUpdateSite(s);
  });
}
function moonCourseLink(s){
  const w=s.world;
  if(!w?.nav)return '';
  const i=w.selected;
  return '&wayfinder='+(Number.isInteger(i)?lunarSites[i].id:[+i.lat.toFixed(8),+i.lon.toFixed(8)].join(',')+(i.feature?','+i.feature.id:''));
}
function moonReadCourse(s,value){
  if(!value)return;
  const i=lunarSites.findIndex(site=>site.id===value);
  if(i!==-1){s.world.nav=true;s.world.selected=i;return}
  const parts=value.split(','),[lat,lon]=parts.map(Number);
  if((parts.length===2||parts.length===3&&/^[1-9]\d*$/.test(parts[2]))&&parts.every(t=>t.trim())&&abs(lat)<=90&&abs(lon)<=180){
    s.world.nav=true;s.world.selected=moonFrame(lat,lon);
    if(parts[2])moonAttachName(s.world.selected,parts[2]);
  }
}
function moonLift(s){
  if(s.planet){expeditionLift(s);return}
  if(s.restoring||s.drop||s.info)return;
  if(s.retryPosition){moonRestoreLink(s,s.retryPosition);return}
  if(s.pending){s.pending=null;dirty=true;return}
  if(s.flight?.lunarPass){
    if(s.flight.mode==='ascent')endWalk();
    else{s.flight.time=s.flight.seconds;advanceLunarPass(s,0)}
    return;
  }
  if(s.flight){
    if(s.flight.mode==='survey')moonDirect(s,s.flight.sweep.center);
    else if(s.flight.mode==='down')moonBrake(s);
    else moonLand(s);
  }else{
    s.mapError=false;
    if(!moonField.grid&&moonLocalLaunch(s)){
      moonTakeoff(s);
      prepareMoonField().then(ok=>{
        if(visit.walk===s&&!ok){s.mapError=true;dirty=true}
      });
    }else moonRequest(s,()=>{moonTakeoff(s);save()});
  }
  dirty=true;save();
}
function moonPause(s){
  const f=s.flight;
  if(!f)return;
  if(f.mode==='route'||f.mode==='survey'||!!f.lunarPass)f.paused=!f.paused;
  else if(f.mode==='free')f.cruise=!f.cruise;
  else moonBrake(s);
  dirty=true;save();
}
function moonFlightKey(s,e,k){
  const f=s.flight;
  if(['a','d','w','s','q','e','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    if(f.mode!=='free')moonBrake(s);
    if(k==='arrowup'||k==='arrowdown'){f.frameHorizon=false;f.lift=null}
    if(k==='s')f.cruise=false;
    if(k==='q'||k==='e'){e.preventDefault();s.keys.add(k);return true}
    return false;
  }
  if(k==='+'||k==='='||k==='-'||k==='['||k===']'){
    e.preventDefault();
    const sign=k==='-'||k==='['?-1:1;
    if(f.mode==='route'||f.mode==='survey'||!!f.lunarPass)f.rate=clamp(f.rate*2**sign,.5,4);
    else moonPower(s,sign);
    dirty=true;save();return true;
  }
  if(k===' '){e.preventDefault();if(!e.repeat)moonPause(s);return true}
  return ['v','t','r','enter'].includes(k);
}
function moonFace(s){
  const w=s.world;
  if(s.info==='moon')w.selected=s.mapChoice;
  const leg=moonLeg(w.point,moonDestination(w.selected));
  if(s.flight)moonBrake(s);
  if(walkRemote(s))toggleRover(s);
  walkPanel(s,'');
  if(leg.length<2){
    if(s.flight){s.tilt=-1.5;w.nav=true}
    else if(!w.outside){w.nav=false;walkAim(s,0)}
  }else{
    w.nav=true;s.yaw=leg.bearing;s.tilt=s.flight?moonFlightPitch(s.flight.height):-.12;
    if(s.flight)s.flight.frameHorizon=true;
  }
  s.zoom=1;s.earthFocus=null;
  dirty=true;save();
}
function initMoonFlight(){
  const bind=(id,call)=>$('#moon-'+id).onclick=()=>{
    const s=visit.walk;
    if(!s||s.drop||s.restoring)return;
    call(s);
    dirty=true;save();
    if(!s.info)$('#walk-glass').focus({preventScroll:true});
  };
  bind('map',s=>walkPanel(s,'moon'));
  bind('lift',moonLift);
  bind('map-hd',s=>moonToggleInset(s,moonInsetAt(moonDestination(s.mapChoice))));
  bind('hd',s=>moonToggleInset(s,moonInsetForView(s)));
  bind('detail-load',()=>{
    const state=moonStreaming();
    if(!state)return;
    if(state.all)state.canceled=true;
    else moonDownloadAll(state);
    moonResolutionButton();
  });
  bind('survey',s=>{
    if(s.info==='moon'&&s.mapChoice?.feature&&moonField.grid)moonDirect(s,s.mapChoice,true);
  });
  bind('face',moonFace);
  bind('aim',moonFace);
  bind('clear',s=>{s.world.nav=false});
  bind('go-to',s=>{
    if(s.info!=='moon')return;
    const available=watchMoonSurvey(moonNearbySurvey(moonDestination(s.mapChoice)),true);
    if(!moonField.grid||!available){moonOpenMap(s);return}
    moonDirect(s,s.mapChoice);
  });
  for(let i=0;i<lunarSites.length;i++)bind('site-'+i,s=>moonSelect(s,i));
  moonAtlasEvents();
  bind('slower',s=>moonPower(s,-1));
  bind('faster',s=>moonPower(s,1));
  bind('lower',s=>moonAdjustAltitude(s,-1));
  bind('higher',s=>moonAdjustAltitude(s,1));
  bind('cruise',moonPause);
  bind('pause',moonPause);
  bind('pilot',moonBrake);
  bind('rate',s=>{if(s.flight)s.flight.rate=s.flight.rate>=4?1:s.flight.rate*2});
}
function moonAdjustAltitude(s,dir){
  const f=s.flight;
  if(!f||f.mode!=='free')return;
  f.lift=null;
  f.riseTo=clamp((f.riseTo+8)*(dir===1?3:1/3)-8,2,s.planet?expeditionCeiling:moonCeiling);
}
function moonVelocity(speed){return moonRange(speed)+'/s'}
function moonFlightReadout(s){
  const f=s.flight,auto=f.mode==='route'||f.mode==='survey'||!!f.lunarPass,free=f.mode==='free';
  const height=f.approach&&f.height>0&&f.height<5?(f.height<.05?'<0.1':f.height.toFixed(1))+' m':moonRange(f.height);
  $('#moon-height').textContent=height+' up';
  $('#moon-speed').title=f.approach?'Vertical speed':'Ground speed';
  const speed=f.paused?0:f.speed;
  $('#moon-speed').textContent=f.approach&&speed>0&&speed<5?(speed<.05?'<0.1':speed.toFixed(1))+' m/s':moonVelocity(speed);
  $('#moon-manual').hidden=!free;
  $('#moon-auto').hidden=free;
  $('#moon-progress').hidden=free;
  if(s.planet)passageHUD(f);
  else $('#pass-timeline').hidden=true;
  $('#moon-rate').hidden=$('#moon-pause').hidden=!auto;
  $('#moon-keys').hidden=!free;
  const label=$('#moon-stage');
  if(free){
    $('#moon-slower').disabled=f.step===0;
    $('#moon-faster').disabled=f.step===(s.planet?flightGear(f.height):moonSpeeds.length-1);
    $('#moon-pace').textContent=moonVelocity(moonSpeeds[f.step]);
    $('#moon-cruise').textContent=f.cruise?'Hover':'Cruise';
    $('#moon-cruise').setAttribute('aria-pressed',f.cruise);
    if(s.planet){
      const km=s.planet.satellite?flybyRange(s):Infinity;
      label.textContent=km<300?'Phobos center · '+km.toFixed(1)+' km':expeditionCoords(s);
      return;
    }
    const waiting=!moonField.grid&&(s.edge||f.height>=160&&f.riseTo>160);
    label.textContent=waiting?(moonField.failed?'Retry in Moon map':moonLoadingLabel()):moonCoords(s.world.point);
  }else{
    $('#moon-progress i').style.width=100*clamp(f.time/f.seconds)+'%';
    if(!auto){label.textContent='Landing';return}
    $('#moon-pause').textContent=f.paused?'Resume':'Pause';
    $('#moon-rate').textContent=f.rate+'×';
    if(s.planet){label.textContent=tripReadout(f);return}
    if(f.lunarPass){label.textContent=f.mode==='ascent'?'Return to orbit':(W>390?'Descend · ':'')+moonCoords(f.lunarPass.ground.point);return}
    const target=moonPinTitle(s.world.selected);
    if(f.mode==='survey'){label.textContent=target+' · Flyover';return}
    const d=moonLeg(s.world.point,f.leg.q).length;
    if(f.sweep&&f.time>f.seconds*.8){label.textContent=target+' · Approach';return}
    label.textContent=target+' · '+(d<2&&f.time>f.seconds*.5?'Landing':moonRange(d));
  }
}
function moonHud(s,c,p){
  const f=s.flight,open=!s.info&&!s.drop;
  $('#moon-go').hidden=!open||walkRemote(s)||s.restoring;
  $('#walk-suit').hidden=!!f;
  if(open)moonInsetButton(s,$('#moon-hd'),moonInsetForView(s));
  const way=$('#moon-course');
  way.hidden=!open||walkRemote(s)||s.restoring||!s.world?.nav||f&&f.mode!=='free';
  if(!way.hidden){
    const turn=s.world.selected,leg=moonLeg(s.world.point,moonDestination(turn));
    const target=moonPinTitle(turn);
    const near=leg.length<2;
    $('#moon-aim span').textContent=target+' · '+(near?'Below':moonRange(leg.length));
    $('#moon-aim svg').style.transform='rotate('+(near?PI:shortAngle(leg.bearing-s.yaw))+'rad)';
    $('#moon-aim').title=near?'Look down at destination':'Face destination';
  }
  $('#moon-deck').hidden=!f||!open;
  $('#walk-console').classList.toggle('flying',!!f);
  if(s.info==='moon')moonPlanHud(s);
  if(!open)return;
  if(s.world?.outside||f)moonCaption(s);
  $('#moon-lift span').textContent=f?.lunarPass?(f.mode==='ascent'?'Return now':'Touch down'):f?f.mode==='down'?'Hover':f.mode==='survey'?'Land at target':'Land here':
    s.retryPosition?'Retry location':s.pending?'Cancel':s.mapError?'Retry':'Take off';
  $('#moon-lift').classList.toggle('land',!!f&&f.mode!=='down');
  if(s.mapError&&!s.retryPosition&&!moonField.failed)s.mapError=false;
  if(s.mapError||s.pending||s.edge&&!walkRemote(s)){
    const live=$('#walk-live');
    live.hidden=false;
    live.textContent=s.mapError&&s.retryPosition?'Location unavailable · At '+s.site.name:
      moonField.failed?'Terrain unavailable · Retry from Moon map':moonLoadingLabel();
  }
  if(s.restoring||f){
    $('#walk-stick').hidden=f?.mode!=='free';
    $('#walk-pin').hidden=$('#walk-bottom').hidden=true;
    if(f){
      moonFlightReadout(s);
      walkCompass(s,c,p);
    }
  }
}
function moonHeadingDial(s){
  const cv=$('#walk-dial'),p=cv.getContext('2d');
  if(!p)return;
  const w=s.world,i=w.nav?w.selected:w.near;
  const goal=moonLeg(w.point,moonDestination(i));
  p.clearRect(0,0,cv.width,cv.height);
  p.save();p.translate(110,110);
  p.fillStyle='#07111acc';p.strokeStyle='#c4f5ff99';p.lineWidth=2;p.beginPath();p.arc(0,0,103,0,TAU);p.fill();p.stroke();
  p.rotate(-s.yaw);p.fillStyle='#deedff';p.textAlign='center';p.font='600 22px system-ui';
  p.fillText('N',0,-73);p.rotate(goal.bearing);
  p.fillStyle='#8bf6e9';p.beginPath();p.moveTo(0,-65);p.lineTo(-21,10);p.lineTo(0,-4);p.lineTo(21,10);p.fill();p.restore();
  $('#walk-map small').textContent=moonPinTitle(i);
  $('#walk-map b').textContent=moonRange(goal.length)+' · Map';
}

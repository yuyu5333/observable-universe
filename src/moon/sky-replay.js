'use strict';
const skyReplays=[
  {id:'earthrise',host:'earth',stage:0,name:'Earthrise',kind:'Replay',en:'Apollo 8 · Lunar orbit',
    aliases:['Apollo 8','Earth rise','AS08-14-2383','Lunar orbit','Christmas Eve']},
  {id:'lunar-eclipse',host:'earth',stage:0,name:'Total eclipse',kind:'Replay',en:'Moon and Earth · 14 Mar 2025',
    aliases:['Blue Ghost','Solar eclipse','Lunar eclipse','Blood Moon','Totality','Ring of fire','Mare Crisium']}
];
catalog.push(...skyReplays);
function isSkyReplay(id){return id==='earthrise'||id==='lunar-eclipse'}
function openSkyReplay(id,options={}){
  if(!flags.model){statusMsg('Enable Simulated structures to play a sky event.');return}
  const prior=visit.walk;
  if(prior)walkPanel(prior,'');
  if($('#walk-picker').open)$('#walk-picker').close();
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();resetPilot();clearTimeout(saveTimer);
  if(m31.active)m31Frame(false);
  restoreVisit(new URLSearchParams({visit:id,...options}));
  if(visit.walk?.reel)visit.walk.reel.previous=prior;
  dirty=true;lastHud=-1;
}
function skyReelHash(s){
  const e=s.reel;
  const p='visit='+e.id+'&layers='+Object.values(flags).map(Number).join('');
  if(e.waiting||e.error)return p;
  const view=[s.yaw,s.tilt,s.zoom,+e.lock].map(v=>+v.toFixed(6)).join(',');
  const site=e.custom?'&observer='+[e.point.lat,e.point.lon].map(v=>+v.toFixed(6)).join(','):'';
  return p+'&t='+Number(e.t.toFixed(3))+'&lens='+view+'&speed='+e.speed+(e.remote?'&compare=1':'')+site+
    (e.names?'':'&names=0');
}
function eclipseObserver(raw){
  if(!raw)return null;
  const coords=raw.split(',');
  if(coords.length!==2||!coords.every(v=>v.trim()&&isFinite(+v)))return null;
  const [a,b]=coords.map(Number);
  if(abs(a)>90||abs(b)>180)return null;
  const p=moonFrame(a,b);
  return eclipseVisible(p)?p:null;
}
function eclipseVisible(p){
  // Leave a little room for the shift of the limb during the replay.
  return dot(p.n,eclipsePlane(lunarEphemeris('eclipse',18000)).axis.n)>.025;
}
function moveEclipseObserver(s,point){
  const e=s.reel;
  if(e.rise||point&&!eclipseVisible(point))return;
  const area=eclipseArea(point||blueGhostSite());
  if(!readyEclipseArea(area)){
    skyWorld(s,()=>moveEclipseObserver(s,point),()=>loadEclipseArea(area));
    return;
  }
  e.custom=!!point;e.point=point||blueGhostSite();
  e.height=point?eclipseSiteHeight(area,point):-3648;
  e.stops=eclipseContacts(e.point,e.height);
  e.playing=false;e.lock=true;
  seekSky(s,e.t);setReelControls(s);
  dirty=true;save();
}
function riseFull(){
  return !!(riseAssets.height&&riseAssets.albedo&&riseAssets.image&&
    (riseAssets.orbit||moonField.grid&&!moonStreaming()));
}
function requestRiseDetail(s,e){
  if(!e.rise||e.hd||riseFull())return;
  e.failedDetail=false;
  const fields=['image','albedo','height'];
  if(!moonField.grid||moonStreaming())fields.push('orbit');
  const task=loadRiseAssets(fields);
  e.hd=task;dirty=true;
  return task.then(()=>{
    if(visit.walk!==s||s.reel!==e)return;
    e.hd=null;e.failedDetail=!riseFull();
    seekSky(s,e.t);setReelControls(s);dirty=true;
  });
}
function startSkyReplay(s,h){
  const rise=h.get('visit')==='earthrise';
  const stops=rise?[204,239,riseAnchor]:eclipseContacts(blueGhostSite());
  const first=rise?204:6600,end=rise?336:29400;
  const shared=h.has('t')&&h.get('t').trim()!==''&&isFinite(+h.get('t'));
  const rates=rise?[1,3,6,12]:[0,60,300,600,1200];
  const e=s.reel={id:h.get('visit'),rise,first,end,stops,rates,waiting:true,lock:true,names:h.get('names')!=='0',
    t:shared?clamp(+h.get('t'),first,end):still?stops[2]:rise||h.get('compare')==='1'?first:stops[0]-420,
    playing:!still&&!shared&&h.get('play')!=='0',remote:h.get('compare')==='1',
    speed:h.has('speed')&&rates.includes(+h.get('speed'))?+h.get('speed'):rise?6:0};
  const point=!rise&&eclipseObserver(h.get('observer'));
  const area=point&&eclipseArea(point);
  const lens=(h.get('lens')||'').split(',').map(Number);
  s.drop=0;s.visited=true;s.clean=false;s.earthFocus=null;
  if(rise&&e.remote)e.playing=false;
  s.zoom=rise?7:15;
  if(lens.length===4&&lens.every(Number.isFinite)){
    s.yaw=shortAngle(lens[0]);s.tilt=clamp(lens[1],-1.52,1.52);s.zoom=clamp(lens[2],1,38);
    e.lock=lens[3]!==0;
  }
  const prepare=()=>{
    e.waiting=true;e.error=false;dirty=true;
    const ready=()=>area?readyEclipseArea(area):moonField.grid||(rise?riseAssets.orbit||riseAssets.preview:riseAssets.crisium);
    const enter=()=>{
      if(visit.walk!==s||s.reel!==e)return;
      e.waiting=false;
      if(!ready()){e.error=true;dirty=true;return}
      if(e.rise){
        const flight=moonStart(s);
        flight.mode='replay';flight.step=s.world.pace=3;
        s.zoom=lens.length===4&&lens.every(Number.isFinite)?clamp(lens[2],1,38):7;
        e.remote=e.remote&&!!riseAssets.image;
      }else{
        e.custom=!!point;e.point=point||blueGhostSite();
        e.height=point?eclipseSiteHeight(area,point):-3648;
        if(point)e.stops=eclipseContacts(point,e.height);
        if(!shared)e.t=still?(e.remote?earthEclipseTimes()[3]:e.stops[2]):e.remote?first:e.stops[0]-420;
      }
      seekSky(s,e.t);
      setReelControls(s);
      if(rise){
        loadLunarMaps();
        if(!riseFull()&&(h.get('hd')==='1'||min(W,H)>760&&!navigator.connection?.saveData))requestRiseDetail(s,e);
      }
      if(!shared)save();
    };
    const lander=siteById('blue-ghost');
    const needsSite=!rise&&!point&&!readWalkGrid(lander);
    if(!needsSite&&ready()&&(!rise||riseFull()||riseAssets.preview&&riseAssets.image||!$('#rise-image')?.dataset?.map)){
      enter();return;
    }
    const fields=rise?['image','preview']:point?[]:['crisium'];
    const data=area?loadEclipseArea(area):needsSite?loadLunarSurvey(lander).catch(()=>null):null;
    Promise.all([loadRiseAssets(fields),data]).then(async()=>{
      if(visit.walk!==s||s.reel!==e)return;
      if(!area&&!ready())await prepareMoonField();
      enter();
    });
  };
  e.retry=prepare;
  prepare();
}
function seekSky(s,t){
  const e=s.reel;
  e.t=clamp(t,e.first,e.end);
  const pose=e.rise?earthrisePose(e.t):eclipsePose(e.t,e.point,e.height);
  if(e.rise){
    const f=s.flight;
    f.riseTo=f.height=pose.height-skyElevation(pose.point.lat,pose.point.lon)-1.66;
  }
  if(e.rise||s.skyPose?.point!==pose.point)moonPlace(s,pose.point);
  s.skyPose=pose;s.earth=pose.earth;s.sun=pose.sun;
  if(e.lock)aimSky(s);
  dirty=true;
}
function replayFocal(s,w,h){
  const base=min(.895*h,1.22*w);
  if(s.reel.rise)return s.zoom*base;
  const hud=h<=450&&w>h?132:194;
  return s.zoom*lerp(min(.668*h,1.03*w),min(base,max(h*.48,(h-hud)/.795)),smooth((s.zoom-1)/2));
}
function skyTrackingAxis(s){
  const {earth,sun}=s.skyPose;
  if(s.reel.rise||s.zoom<=15)return earth;
  // At high magnification the full disk no longer fits. Move the optical
  // axis toward the Sun to follow the bright limb, including at zenith.
  const weight=.81*smooth((s.zoom-15)/14);
  return norm(add(earth,add(sun,earth,-1),weight));
}
function lockedTilt(s,w,h){
  const {earth,dip,clearance}=s.skyPose;
  const elevation=Math.asin(clamp(earth[1],-1,1));
  const compact=h<=450&&w>h;
  if(s.reel.rise){
    // Start just above the lit ridge. Ease the lens up as Earth clears it.
    const pitch=-dip+(.28-(compact?.49:0))*RAD+.4*max(0,clearance);
    return lerp(elevation,pitch,smooth((s.zoom-1)/3)*(1-smooth((s.zoom-8)/6)));
  }
  // A low landscape screen needs a little more space below the disks.
  // Follow the illuminated edge as it passes from one side to the other.
  const f=replayFocal(s,w,h);
  const {sun,earthRadius,sunRadius}=s.skyPose;
  const solarOffset=f*(Math.asin(clamp(sun[1],-1,1))-elevation);
  const top=max(f*earthRadius,f*sunRadius+solarOffset);
  const bottom=max(f*earthRadius,f*sunRadius-solarOffset);
  const controls=compact?106:166;
  const aim=clamp(h*.44,.5*(top+bottom)+12,h-controls-.5*(top+bottom));
  const center=aim+.5*(top-bottom);
  const weight=smooth((s.zoom-15)/12);
  const tracked=skyTrackingAxis(s);
  const target=lerp(center,(h-controls+(compact?55:79))*.5,weight);
  const angle=Math.atan((target-h*.5)/f);
  return Math.asin(clamp(tracked[1],-1,1))+lerp(-.239,angle,smooth((s.zoom-1)/2));
}
function aimSky(s){
  const axis=skyTrackingAxis(s);
  s.reel.lock=true;s.yaw=Math.atan2(axis[0],-axis[2]);
  s.tilt=lockedTilt(s,W,H);
}
function skyRate(e){
  if(e.speed)return e.speed;
  if(e.remote)return 720;
  const d=min(abs(e.t-e.stops[1]),abs(e.t-e.stops[3]));
  return lerp(48,840,smooth((d-75)/390));
}
function advanceSkyReplay(s,dt){
  const e=s.reel;
  if(e.waiting){if(e.ready!==moonField.ready){dirty=true;e.ready=moonField.ready}return}
  if(e.error||s.info||e.notes||!e.playing)return;
  seekSky(s,e.t+dt*skyRate(e));
  if(e.t>=e.end){e.playing=false;save()}
}
function skyWorld(s,action,prepare=prepareMoonField){
  const e=s.reel;
  const request=e.transfer={action,prepare};
  e.playing=false;s.clean=false;dirty=true;
  request.done=prepare().then(ok=>{
    if(visit.walk!==s||s.reel!==e||e.transfer!==request)return;
    if(ok){e.transfer=null;action()}
    else request.failed=true;
    dirty=true;
  });
}
function leaveSkyCamera(s,key){
  const e=s.reel;
  if(!e||e.waiting||e.error)return;
  if(!moonField.grid&&(s.flight||s.wild||s.world.outside)){
    skyWorld(s,()=>leaveSkyCamera(s,key));return;
  }
  if(!e.rise&&s.wild&&!s.world.outside)moonPlace(s,e.point);
  s.epoch={name:e.rise?'as8':'eclipse',t:e.t,playing:false,speed:300,open:!e.rise&&!key};
  const pullback=!e.rise&&e.lock&&!e.remote&&s.zoom>2&&!key&&!still;
  const pose=pullback?{yaw:s.yaw,tilt:lockedTilt(s,W,H),focal:replayFocal(s,W,H),eye:walkCamera(s,W,H).eye}:null;
  closeSkyControls(s);
  if(s.flight){
    if(e.rise){
      const p=s.world.point;
      s.flight.height=riseAltitude-moonElevation(p.lat,p.lon)-1.66;
      if(moonStreaming())moonTileTracking(s);
    }
    moonBrake(s);
  }
  if(!e.rise&&!s.wild&&!walkClear(s,s.x,s.z)){
    // The camera rides above the lander. Step onto clear ground nearby.
    moonPlace(s,moonFrom(s.world.origin,s.spawn.x,s.spawn.z));
  }
  s.zoom=min(s.zoom,7);
  if(!e.rise&&(e.remote||e.lock&&s.zoom>2)){
    // Commit the walking lens immediately. Movement or a saved link can
    // interrupt the visual transition without stranding the visitor at 7×.
    s.yaw=eclipseBearing(s);
    s.tilt=clamp(Math.asin(clamp(s.earth[1],-1,1))-.38,-.12,.18);
    s.zoom=1;
    if(pose)s.look={pullback:pose,time:0};
  }
  moonUpdateSite(s);
  $('#walk-glass').focus({preventScroll:true});dirty=true;save();
  if(key==='n')walkPanel(s,'moon');
  else if(key==='g')moonLift(s);
}
function restoreSkyLight(s,p){
  const z=s.flight?.height||0;
  const survey=!s.wild&&!s.world.outside&&s.ground.field;
  const h=z+(survey?walkHeight(survey,s.x,s.z):moonField.grid?moonElevation(p.lat,p.lon):0)+1.66;
  const pose=lunarDirections(lunarEphemeris(s.epoch.name,s.epoch.t),p,h);
  if(s.epoch.name==='eclipse')pose.coverage=skyOccultation(pose.separation,pose.sunRadius,pose.earthRadius);
  s.skyPose=pose;s.sun=pose.sun;s.earth=pose.earth;
}
function readSkyEpoch(s,raw){
  if(!raw)return;
  const [name,time,extra]=raw.split(',');
  const group=name==='as8'||name==='eclipse'?window.LUNAR_SKY[name]:null;
  if(!group||extra!==undefined||!time?.trim()||!isFinite(+time)||+time<0||+time>(group.rows.length-1)*group.step)return;
  s.epoch={name,t:+time,playing:false,speed:300};restoreSkyLight(s,s.world.point);
  if(name==='as8')loadRiseAssets(min(W,H)<=760?['image','preview']:['image','height','albedo']);
}
function exitSkyReplay(s){
  const prior=s.reel?.previous;
  closeSkyControls(s);
  if(!prior){endWalk();return}
  releaseWalk(s);
  visit.walk=prior;
  visit.body=prior.site.id;visit.time=siteLightTime(prior.site);trackSite();
  moonUpdateSite(prior);walkPanel(prior,'');dirty=true;save();
}
function closeSkyControls(s){
  s.reel=null;s.clean=false;
  $('#sky-watch').hidden=true;
  $('#walk-console').classList.remove('skywatch');
  $('#walk-glass').setAttribute('aria-label',surfaceDescription);
  releaseWalk(s);
}
function skyCyclePlay(s){
  const e=s.reel;
  if(e.rise&&e.remote)e.remote=false;
  if(!e.playing&&e.t>=e.end)seekSky(s,e.first);
  e.playing=!e.playing;
}
function skyKeys(s,e,k){
  const show=s.reel;
  if(k==='tab'||e.target.closest('button')&&(k===' '||k==='enter'))return;
  if(k==='escape'){
    if(show.transfer)show.transfer=null;
    else if(s.clean)s.clean=false;
    else if(show.notes)skyNotes(s,false);
    else if(show.remote)skyCompare(s);
    else exitSkyReplay(s);
    dirty=true;return;
  }
  if(show.waiting||show.error||show.transfer)return;
  if(k==='h'||k==='?'){if(!e.repeat)skyNotes(s,!show.notes);return}
  if(show.notes||e.target.closest('input')&&k!==' ')return;
  if(k==='arrowright'||k==='arrowleft'){
    const dt=(show.rise?1:60)*(e.shiftKey?10:1);
    show.playing=false;
    if(show.rise)show.remote=false;
    seekSky(s,show.t+(k==='arrowright'?dt:-dt));
  }else if(k==='+'||k==='='||k==='-')walkMagnify(s,s.zoom*(k==='-'?.87:1.15));
  else if(e.repeat)return;
  else if(k===' ')skyCyclePlay(s);
  else if(k==='i')s.clean=!s.clean;
  else if(k==='f')$('#full').click();
  else if(k==='r')aimSky(s);
  else if(k==='b')show.names=!show.names;
  else if(k==='c'&&!(show.remote&&show.rise)){show.playing=false;takeWalkPhoto(s)}
  else if(k==='v')skyCompare(s);
  else if(k==='g'||k==='n'||'wasd'.includes(k)){
    leaveSkyCamera(s,k);
    if(!s.reel&&'wasd'.includes(k))s.keys.add(k);
  }else return;
  e.preventDefault();dirty=true;save();
}

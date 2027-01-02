'use strict';
function requestWalk(rover=false,chosen=null){
  if(!flags.model){statusMsg('Enable Simulated structures to explore on foot.');return}
  const site=chosen||(rover?lunarSites[1]:visitHost()===earth&&siteById(visit.body)||lunarSites[0]);
  resetPilot();
  if(!readWalkGrid(site))loadLunarSurvey(site).catch(()=>{});
  if(visitHost()===earth&&visit.body===site.id&&!anim){
    haltFlight();stopTour();stopMove();setSpin(false);dismiss();closeSearch();
    landAtSite(null,rover);
  }else{
    openVisit(site.id);
    if(anim)anim.land=rover?'yutu-2':site.id;
    else landAtSite(null,rover);
  }
}
function walkHash(){
  const s=visit.walk;
  if(!s)return '';
  const pack=values=>values.map(v=>+v.toFixed(5)).join(',');
  const lamp=s.lamp?'&lamp=1':s.atlasLanding?'&lamp=0':'';
  if(s.planet)return expeditionHash(s,pack)+lamp;
  const at=p=>'&at='+[+p.lat.toFixed(8),+p.lon.toFixed(8)].join(',');
  if(s.flight?.mode==='descent'&&s.flight.lunarPass){
    const f=s.flight;
    const light=s.orbitSun?'':'&light='+s.light;
    const hd=s.inset?(s.inset.enabled?s.inset.automatic?'':'&hd='+s.inset.def.id:'&hd=0'):s.skipDetail?'&hd=0':'';
    return '&view=surface'+at(f.lunarPass.ground.point)+'&descent=1&t='+(+f.time.toFixed(8))+
      (f.rate===1?'':'&rate='+f.rate)+light+hd+lamp;
  }
  const r=s.rover;
  const parked=r&&(s.driving||r.revision)?'&rover='+pack([r.x,r.z,r.heading,+s.driving]):'';
  const pin=s.waypoint?'&pin='+pack([s.waypoint.x,s.waypoint.z]):'';
  const portrait=s.exterior?'&camera=suit&pose='+pack([s.exterior.face,s.exterior.tilt,s.exterior.zoom]):s.portrait?'&camera=rover':s.driving&&s.follow?'&camera=follow':'';
  const anchor=!s.epoch&&s.flight?.mode!=='survey'&&(s.sunAnchor!=null||s.flight?.mode==='route')?
    '&meridian='+(+moonSunMeridian(s).toFixed(8)):'';
  // A grounded bookmark opens on the walking grid. Keep a user's
  // explicit HD choice, but avoid a repeat approach download on foot.
  const hd=s.inset?.enabled&&!s.inset.failed&&(!s.inset.automatic||s.flight||s.world?.outside)?'&hd='+s.inset.def.id:'';
  const point=s.atlasLanding?at(s.world.point)+(s.orbitSun?'':'&light=local'):'';
  const atlas=point+lamp+greetingHash(s)+anchor+hd+(s.info==='moon'&&s.mapChoice?.feature?'&atlas='+s.mapChoice.feature.id:'')+moonSurveyHash(s);
  const epoch=s.epoch?'&sky='+s.epoch.name+','+Number(s.epoch.t.toFixed(3)):'';
  if(s.world&&(s.flight||s.world.outside)){
    const p=s.world.point;
    const glide=[+p.lat.toFixed(8),+p.lon.toFixed(8),+(s.flight?.height??-1).toFixed(3),s.world.pace];
    return '&view=surface&walk='+pack([s.spawn.x,s.spawn.z,shortAngle(s.yaw),s.tilt,s.zoom,s.light,0])+
      '&glide='+glide.join(',')+parked+portrait+moonCourseLink(s)+epoch+atlas;
  }
  return '&view=surface&walk='+pack([s.x,s.z,shortAngle(s.yaw),s.tilt,s.zoom,s.light,s.target])+parked+pin+portrait+moonCourseLink(s)+epoch+atlas;
}
function showMoonwalk(s){
  if(immersive)setImmersive(false);
  $('main').classList.remove('in-cupola');
  $('main').classList.add('walking');
  $('#walk').hidden=false;
  $('#walk-glass').focus({preventScroll:true});
  moonUpdateSite(s);
  walkPanel(s,'');
}
// A direct link needs the lander's terrain first. The overview already
// embedded in the page can show the destination without loading an atlas.
function walkArrival(site,h){
  const atlas=h.has('glide')||h.has('atlas')||h.has('sweep')||h.get('visit')===lunarAtlas.id;
  const rover=h.get('visit')==='yutu-2';
  $('#walk-approach b').textContent=atlas?'Lunar atlas':rover?'Yutu 2':site.name;
  $('#walk-approach small').textContent=atlas?'Moon · Surface map':moonCoords(site);
  const cv=$('#walk-approach canvas'),ctx=cv.getContext('2d');
  if(!ctx)return;
  const frame=lunarFrame(atlas?0:siteLightTime(site));
  const back=surfaceNormal(frame,atlas?null:site);
  const right=norm(cross(frame.north,back)),up=cross(back,right);
  ctx.clearRect(0,0,240,240);
  drawMoon({right,up,back},{x:120,y:120,size:98},frame,ctx);
  if(!atlas){
    circle(ctx,120,120,10,null,'#02111bd4',5);
    circle(ctx,120,120,10,null,'#90fff1',2);
    circle(ctx,120,120,3,'#ecfff9','#082422',1.5);
  }
}
// A coordinate landing can enter the same surveyed field as a mission link.
// Keep camera, rover position and waypoint validation identical for both.
function restoreFieldWalk(s,h){
  const a=h?.get('walk')?.split(',').map(Number);
  const pin=h?.get('pin')?.split(',').map(Number);
  if(pin?.length===2)walkSurveyPoint(s,...pin);
  const b=h?.get('rover')?.split(',').map(Number);
  const validRover=s.rover&&b?.length===4&&b.every(Number.isFinite)&&hypot(b[0],b[1])<=walkLimit+.01;
  if(validRover){
    Object.assign(s.rover,{x:b[0],z:b[1],heading:shortAngle(b[2]),revision:1,trail:[[b[0],b[1]]]});
  }
  if(a?.length===7&&a.every(Number.isFinite)&&hypot(a[0],a[1])<=walkLimit+.01){
    const air=Number(h.get('glide')?.split(',')[2])>=moonHandoff;
    s.x=a[0];s.z=a[1];s.yaw=shortAngle(a[2]);s.tilt=clamp(a[3],air?-PI/2:-1.52,1.52);
    s.zoom=clamp(a[4],air?.24:1,7);walkSun(s,clamp(round(a[5]),0,2));s.target=clamp(round(a[6]),0,s.waypoint?3:2);
    walkBound(s);s.trail=[[s.x,s.z]];
    if(s.index===2&&h.get('camera')==='rover'){
      s.portrait=true;s.bootView={yaw:s.spawn.yaw,tilt:s.spawn.tilt,zoom:1};if(s.target===1)s.target=0;
    }
    if(validRover){
      walkBound(s,s.rover);
      if(b[3]===1){
        s.driving=true;s.follow=h.get('camera')==='follow';
        if(s.follow)s.tilt=min(s.tilt,.13);
        s.bootView={yaw:s.spawn.yaw,tilt:s.spawn.tilt,zoom:1};
        if(s.target===1)s.target=2;
      }
    }
    return true;
  }
  return false;
}
function landAtSite(h,findRover=false){
  if(visitHost()===mars||visit.body==='proxima-b'){startExpedition(h);return}
  if(visit.body==='moon'&&h?.has('at')){
    const point=readMoonAim(h);
    if(point)requestMoonDrop(point,h);
    return;
  }
  const site=siteById(visit.body);
  if(!site||visitHost()!==earth||!flags.model||visit.walk||visit.loadingWalk)return;
  visit.playing=false;
  if(isSkyReplay(h?.get('visit'))){
    // Load only the terrain around the replay before the visitor can roam.
    const s=visit.walk=walkModel({site},null);
    s.wild=true;
    moonInitialize(s);showMoonwalk(s);
    startSkyReplay(s,h);
    return;
  }
  if(moonOpenFlyover(site,h))return;
  const planning=h?.get('visit')===lunarAtlas.id||h?.has('atlas')||h?.has('sweep');
  if(planning){needMoonNames(()=>{});prepareMoonField()}
  const token=visit.loadingWalk={site,arrival:!!h&&!atlasStarted};
  const ready=()=>{
    if(visit.loadingWalk!==token)return;
    visit.loadingWalk=null;dirty=true;
    surveys.wakeStars?.();
    $('#walk-load').hidden=true;
    const field=readWalkGrid(site);
    if(!field){
      statusMsg('Surface map unavailable. Return online and choose Land here to retry.',4600);
      return;
    }
    const ground=walkGround(site,field,planning);
    const s=visit.walk=walkModel(ground,walkMesh(ground));
    s.transition=!h;
    s.hasHorizon=!!site.relief;
    s.deferHorizon=planning&&!s.hasHorizon;
    const namedRover=s.rover&&(findRover||h?.get('visit')==='yutu-2');
    if(namedRover)s.target=1;
    if(!restoreFieldWalk(s,h)){
      s.drop=still||h?.get('start')==='ground'||h?.get('visit')===lunarAtlas.id?0:1;
      if(namedRover)yutuWelcome(s,h?.get('camera'));
    }
    moonInitialize(s);
    if(h?.get('camera')==='suit'){
      s.drop=0;suitStart(s,h.get('pose'));
    }
    const anchor=h?.get('meridian')?.trim();
    if(anchor&&abs(+anchor)<=180){
      s.sunAnchor=+anchor;
      walkSun(s,s.light);
    }
    moonReadCourse(s,h?.get('wayfinder'));
    moonInsetLink(s,h);
    if(!s.drop)s.visited=true;
    showMoonwalk(s);
    s.lamp=h?.get('lamp')==='1';
    greetingLink(s,h);
    readSkyEpoch(s,h?.get('sky'));
    if(s.epoch)moonUpdateSite(s);
    if(moonSurveyLink(s,h))return;
    if(h?.get('glide'))moonRestoreLink(s,h.get('glide'));
    if(h?.get('visit')===lunarAtlas.id||h?.has('atlas')){
      s.atlasId=h.get('place')||h.get('atlas');
      walkPanel(s,'moon');
    }
    dirty=true;
    if(!h||h.get('start')==='ground')save();
  };
  if(readWalkGrid(site)){ready();return}
  $('#walk-load').hidden=false;
  $('#walk-load').classList.toggle('arrival',token.arrival);
  $('#walk-approach').hidden=!token.arrival;
  loadLunarSurvey(site).then(ready,ready);
  if(token.arrival)walkArrival(site,h);
}
function endWalk(returnToOrbit=true,stayOnMoon=false){
  if(!stayOnMoon)resumeAtlasSurveys();
  const s=visit.walk;
  if(s?.planet)leaveExpedition(s,returnToOrbit);
  if(visit.loadingWalk?.planet)$('#walk-load span').textContent='Reading lunar terrain…';
  if(s?.reel)closeSkyControls(s);
  if(s?.photoCard)closeWalkPhoto(s);
  if(s)releaseWalk(s);
  visit.walk=null;visit.loadingWalk=null;
  $('#walk').hidden=$('#walk-load').hidden=true;
  $('main').classList.remove('walking');
  dirty=true;lastHud=-1;
  if(returnToOrbit){canvas.focus({preventScroll:true});save()}
}
function liftWalk(){
  const s=visit.walk;
  if(!s||still||s.drop||s.lifting||s.flight||s.world?.outside&&!s.longFlight||s.restoring){endWalk();return}
  if(walkRemote(s))toggleRover(s);
  suitEnd(s);releaseWalk(s);s.clean=false;walkPanel(s,'');
  if(s.planet&&!s.air&&!s.instrument&&!s.sortie&&!s.transit&&!s.sunWatch&&!s.depot){
    riseFromPlanet(s);return;
  }
  if(s.longFlight&&moonField.grid&&!s.epoch&&!s.air){launchLunarReturn(s);return}
  s.lifting=true;s.drop=.00001;s.zoom=1;s.air=s.vy=0;dirty=true;
}
function skipWalkFlight(){
  const s=visit.walk;
  if(!s)return;
  if(s.lifting){endWalk();return}
  s.drop=0;s.visited=true;dirty=true;save();$('#walk-glass').focus({preventScroll:true});
}
function releaseWalk(s){
  s.route=null;
  if(s.depot)s.depot.walking=null;
  if(s.flight){s.flight.cruise=false;s.flight.vertical=0}
  s.keys.clear();s.stick=[0,0];s.drag=null;s.look=null;s.pace=0;s.stickPointer=null;
  if(s.exterior)s.exterior.strength=0;
  s.touches?.clear();
  if(s.rover)s.rover.speed=0;
  $('#walk-stick i').style.transform='';
  dirty=true;
}
function walkReset(s){
  if(s.planet){restartExpedition(s);return}
  if(s.flight||s.world?.outside)return;
  if(s.world)s.world.nav=false;
  if(walkRemote(s))toggleRover(s);
  suitEnd(s);releaseWalk(s);
  Object.assign(s,s.spawn,{zoom:1,air:0,vy:0,edge:false,target:0,earthFocus:null});
  walkBound(s);
  moonFollow(s);
  s.trail.push(null,[s.x,s.z]);
  walkPanel(s,'');save();
}
function walkHasRover(s){return !!s.rover||s.index===2}
function walkAccessory(s){
  if(s.instrument){leaveInspection(s);return}
  if(s.planet&&rigAvailable(s)){useInspection(s);return}
  if(s.planet){expeditionFocus(s);return}
  if(s.index!==3){toggleRover(s);return}
  if(s.drop||s.flight||s.world?.outside)return;
  suitEnd(s);walkPanel(s,'');
  visitEclipse(s);
}
function walkMode(s){
  const d=s.driving;
  $('#walk-suit span').textContent=s.exterior?'Helmet':'Suit view';
  $('#walk-suit').title=s.exterior?'First person · B':'See your astronaut · B';
  $('#walk-suit').classList.toggle('external',!!s.exterior);
  $('#walk-mast').setAttribute('aria-pressed',d&&!s.follow);
  $('#walk-follow').setAttribute('aria-pressed',d&&!!s.follow);
  $('#walk-site b').textContent=d?'Yutu 2':s.site.name;
  $('#walk-site small').textContent=s.exterior?'Simulated suit':s.portrait?'Simulated camera':d?s.follow?'Simulated follow':'Simulated drive':s.site.en.split(' · ')[0];
  $('#walk-drive').textContent=s.index===3?(s.epoch?.name==='eclipse'?'Watch sky':'Eclipse'):walkRemote(s)?'On foot':s.index===2?'Rover camera':'Drive Yutu 2';
  $('#walk-drive').title=s.index===3?'View the March 2025 eclipse · V':walkRemote(s)?'Leave the rover camera · V':s.index===2?'Camera rover · V':'Remote drive · V';
  $('#walk-jump').title=s.portrait?'Take a photo · Space':d?'Align with the wheels · Space':'Jump · Space';
  $('#walk-jump').classList.toggle('shutter',!!s.portrait);
  $('#walk-stick').setAttribute('aria-label',d?'Drag to drive':'Drag to walk');
  $('#walk-instructions').innerHTML=s.portrait?'<span>Drag to compose</span><span><kbd>Space</kbd> Shutter</span>':
    d?'<span><kbd>W S</kbd> Drive</span><span><kbd>A D</kbd> Steer</span><span><kbd>B</kbd> Camera</span>':
    s.exterior?'<span><kbd>WASD</kbd> Walk</span><span>Drag to orbit</span><span><kbd>B</kbd> Helmet</span>':
    '<span><kbd>WASD</kbd> Walk</span><span>Drag to look</span><span><kbd>Shift</kbd> Run</span>';
}
function toggleRover(s){
  if(s.instrument){leaveInspection(s);return}
  if(!walkHasRover(s)||s.drop||s.flight||s.world?.outside)return;
  walkPanel(s,'');
  s.edge=false;s.clean=false;
  if(!walkRemote(s)){
    suitEnd(s);
    s.bootView={yaw:s.yaw,tilt:s.tilt,zoom:s.zoom};
    Object.assign(s,{zoom:1,vy:0,air:0});
    if(s.index===2)Object.assign(s,{portrait:true,yaw:.563,tilt:.263,target:0});
    else Object.assign(s,{driving:true,yaw:s.rover.heading,tilt:-.31,target:2});
  }else{
    const drive=s.driving;
    s.driving=s.portrait=s.follow=false;s.roverLenses=null;
    Object.assign(s,s.bootView);
    if(drive)walkAim(s,1);
  }
  walkMode(s);dirty=true;save();
}
function walkAction(s){
  if(s.portrait)return takeWalkPhoto(s);
  if(!s.driving)return walkJump(s);
  yutuDefaultLens(s);s.yaw=s.rover.heading;
}
function walkPanel(s,panel){
  if(s.planet){expeditionPanel(s,panel);return}
  if(panel==='guide'&&(s.flight||s.world?.outside))panel='moon';
  if(panel==='object'&&(s.flight||s.world?.outside))return;
  if(!s.restoring)s.pending=null;
  if(s.photoCard)closeWalkPhoto(s);
  releaseWalk(s);
  if(s.info==='moon'&&panel!=='moon'){
    closeMoonLookup();s.chart=null;s.atlasId=null;s.chartHits=null;s.mapInput=null;save();
  }
  s.info=panel;
  // Browsing destinations must not replace an active route or a saved bearing.
  s.mapChoice=panel==='moon'?s.world.selected:null;
  const sheet=$('#walk-sheet');
  const experiment=panel==='object'&&s.index===0&&s.target===1;
  s.echo=null;
  $('#expedition-panel').hidden=true;
  sheet.classList.toggle('ranging',experiment);
  sheet.classList.toggle('planning',panel==='moon');
  $('#moon-planner').hidden=panel!=='moon';
  $('#walk-laser').hidden=!experiment;
  if(experiment)walkEcho(s,'record');
  sheet.hidden=!panel;
  for(const value of ['notes','guide','object'])$('#walk-'+value).hidden=panel!==value;
  if(!panel){$('#walk-glass').focus({preventScroll:true});return}
  s.clean=false;
  if(panel==='moon'){
    s.retryPosition=null;
    moonAtlasInit(s);moonOpenMap(s);
    sheet.scrollTop=0;$('#walk-dismiss').focus({preventScroll:true});return;
  }
  if(panel==='notes'&&s.world)moonUpdateSite(s);
  const target=walkStop(s);
  $('#walk-heading').textContent=panel==='guide'?'Field map':panel==='notes'?'Moonwalk':target.name;
  if(panel==='guide'){
    const stops=$('#walk-stops');stops.replaceChildren();
    s.spots.forEach((o,i)=>{
      const b=document.createElement('button');
      const here=walkRemote(s)&&i===1;
      b.setAttribute('aria-label',here?'Return to your boots':'Face '+o.name);
      b.innerHTML='<em>0'+(i+1)+'</em><span>'+o.name+'</span><small>'+(here?'On foot':walkRange(s,o))+'</small>'+icon('locate');
      b.onclick=()=>{if(here)toggleRover(s);else{walkPanel(s,'');walkAim(s,i);save()}};
      stops.append(b);
    });
    if(!s.relief)surveyPhoto(s);
    walkSurvey(s);
  }
  if(panel==='object'){
    s.seen.add(s.target);
    const n=s.target===3?'Pin':'0'+(s.target+1)+' / 03';
    $('#walk-range').textContent=n+'   ·   '+walkRange(s,target)+'   ·   '+(target.r?'Model':'LROC terrain');
    $('#walk-story').textContent=target.blurb||'This point lies at about '+round(target.elevation).toLocaleString('en-US')+' m relative to the lunar reference sphere, interpolated from LROC stereo terrain.';
    const p=walkCenter(s);
    $('#walk-route').hidden=walkRemote(s)||hypot(p.x-target.x,p.z-target.z)<(s.target===0?8:s.target===1?2.7:1.85);
    $('#walk-route').textContent='Walk closer · '+walkRange(s,target);
    $('#walk-link').hidden=!s.index||s.target!==1;
    $('#walk-link').textContent=s.index===3?'Watch the eclipse':s.index===2?'Use rover camera':'Drive Yutu 2';
    $('#walk-next').innerHTML='Face '+s.spots[walkNext(s)].name+icon('locate');
  }
  sheet.scrollTop=0;$('#walk-dismiss').focus({preventScroll:true});
}
function walkNext(s){return s.target===3?0:walkRemote(s)&&s.target===0?2:(s.target+1)%3}
function walkRange(s,o){
  const p=walkCenter(s),r=hypot(p.x-o.x,p.z-o.z);
  return (r<10?r.toFixed(1):round(r))+' m';
}
function walkMagnify(s,value){
  if(s.flight?.approach||s.flight?.lunarPass){
    // Releasing the automatic controls clears all pointer state. Keep
    // both fingers for the rest of this same pinch gesture.
    const fingers=s.touches&&new Map(s.touches);
    moonBrake(s);s.touches=fingers;
  }
  const air=(s.planet||moonAirspace(s))&&s.flight?.mode==='free';
  s.look=null;s.zoom=clamp(value,air?.24:1,s.reel?38:air?8:7);
  if(s.reel?.lock&&s.skyPose)aimSky(s);
  dirty=true;save();
}
function walkKey(e,k){
  const s=visit.walk;
  if(!s){if(k==='escape'&&visit.loadingWalk)endWalk();return}
  if(s.planet&&expeditionKey(s,e,k))return;
  if(s?.reel&&!s.info){skyKeys(s,e,k);return}
  if(s?.info==='moon'&&e.target===$('#moon-lookup'))return;
  if(s?.restoring){if(k==='escape')endWalk();return}
  if(s?.epoch&&e.target.closest('#epoch-slider')&&k!=='escape')return;
  if(s?.route){
    releaseWalk(s);
    if(k==='escape')return;
  }
  if(k==='escape'){
    if(s?.info)walkPanel(s,'');
    else if(s?.clean)s.clean=false;
    else if(s?.epoch?.open){s.epoch.open=false;$('#walk-glass').focus({preventScroll:true})}
    else if(s?.pending)s.pending=null;
    else if(s?.flight){if(s.flight.mode==='free')moonLand(s);else moonBrake(s)}
    else if(s.exterior)suitToggle(s);
    else if(walkRemote(s))toggleRover(s);
    else liftWalk();
    dirty=true;return;
  }
  if(k==='tab'||e.target.closest('button')&&(k===' '||k==='enter'))return;
  if(s.drop){
    if(k===' '||k==='enter'){e.preventDefault();skipWalkFlight()}
    return;
  }
  if(k==='m'||k==='n'||k==='h'||k==='?'){
    if(!e.repeat)walkPanel(s,s.info?'':k==='m'?'guide':k==='n'?'moon':'notes');
    return;
  }
  if(s.info)return;
  if(k==='g'){
    if(!e.repeat)moonLift(s);
    return;
  }
  if(s.flight&&moonFlightKey(s,e,k))return;
  if(['a','d','w','s','shift','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    e.preventDefault();s.look=null;s.keys.add(k);return;
  }
  if(e.repeat)return;
  if(k===' '){e.preventDefault();walkAction(s)}
  if(k==='p')toggleHelmet(s);
  if(k==='j')suitGreeting(s);
  if(k==='v')walkAccessory(s);
  if(k==='b'){if(s.driving)yutuCamera(s,!s.follow);else suitToggle(s)}
  if(k==='c')takeWalkPhoto(s);
  if(k==='r')walkReset(s);
  if(k==='e'||k==='enter')walkPanel(s,'object');
  if(k==='i')s.clean=!s.clean;
  if(k==='l')walkClock(s);
  if(k==='k')playEpoch(s);
  if(k==='t')walkAim(s,'earth');
  if(k==='f')$('#full').click();
  if(k==='z')walkMagnify(s,s.zoom>1?1:3);
  if(k==='+'||k==='=')walkMagnify(s,s.zoom*1.4);
  if(k==='-')walkMagnify(s,s.zoom/1.4);
  dirty=true;save();
}
function advanceWalk(s,dt){
  if(s.navcam){navAdvance(s.navcam,dt);return}
  if(s.dust?.count)settleDust(s,dt);
  if(s.touchdown)settleSuit(s,dt);
  if(s.transit){advancePhobos(s,dt);return}
  if(s.sunWatch&&!s.info)advancePhobos(s,dt);
  if(s.depot){
    if(s.depot.lens){advanceTubeCamera(s,dt);return}
    if(!s.info)sampleAttention(s,dt);
  }
  if(s.greeting)waveStep(s,dt);
  if(s.planet?.lights)advanceLights(s,dt);
  if(s.planet?.flare)advanceFlare(s,dt);
  if(s.sortie&&!s.info){advanceSortie(s,dt);if(s.flight)return}
  if(s.planet&&s.flight){if(!s.info)expeditionFly(s,dt);return}
  if(s.reel){advanceSkyReplay(s,dt);return}
  if(s.restoring)return;
  if(s.edge&&s.world&&moonField.grid&&!walkRemote(s)){s.edge=false;dirty=true}
  if(s.deferHorizon&&!s.wild&&!s.info&&!s.flight){
    s.deferHorizon=false;
    lunarHeights(s.site);
  }
  if(!s.wild&&!s.hasHorizon&&window.LOLA?.[s.site.id]&&lunarHeights(s.site)){
    walkExtendHorizon(s);
  }
  if(s.drop){
    s.drop=clamp(s.drop+dt*(s.lifting?1/3.35:-1/walkSeconds));dirty=true;
    if(s.lifting&&s.drop>=1)endWalk();
    else if(!s.drop)skipWalkFlight();
    return;
  }
  if(s.echo?.running)advanceEcho(s,last);
  if(s.info)return;
  advanceEpoch(s,dt);
  if(s.flight){moonFly(s,dt);return}
  if(s.depot?.walking&&depotStride(s,dt))return;
  if(s.route){walkTravel(s,dt);return}
  if(s.look){walkPan(s,dt);dirty=true;if(!s.look)save()}
  const dir=(a,b)=>Number(s.keys.has(a))-Number(s.keys.has(b));
  const h=dir('arrowright','arrowleft'),v=dir('arrowup','arrowdown');
  const right=dir('d','a')+s.stick[0],forward=dir('w','s')+s.stick[1];
  if(h||v){
    s.yaw=shortAngle(s.yaw+h*dt*1.58/s.zoom);
    s.tilt=walkPitch(s,s.tilt+v*dt*1.33/s.zoom);
  }
  if(h||v||right||forward||s.pace||s.exterior?.strength||s.air||s.vy||s.rover?.speed){
    if(s.retryPosition){s.retryPosition=null;s.mapError=false}
    const fast=s.keys.has('shift')||hypot(...s.stick)>1.06;
    if(s.instrument){
      s.yaw=shortAngle(s.yaw+right*dt*1.58/s.zoom);
      s.tilt=walkPitch(s,s.tilt+forward*dt*1.33/s.zoom);
      holdInspection(s);
    }else if(s.driving)driveRover(s,dt,right,forward,fast);
    else if(!s.portrait)walkStep(s,dt,right,forward,fast);
    dirty=true;save();
  }
}
function initWalk(){
  initLandingPicker();
  initExpeditions();
  initSkyControls();
  initSurvey();
  initMoonFlight();
  $('#walk-enter').onclick=()=>requestWalk();
  $('#lunar-drop').onclick=()=>requestMoonDrop(null,new URLSearchParams({start:'ground'}));
  $('#walk-cancel').onclick=()=>endWalk();
  $('#walk-orbit').onclick=liftWalk;
  $('#walk-skip').onclick=skipWalkFlight;
  const glass=$('#walk-glass'),stick=$('#walk-stick');
  const bind=(id,fn)=>$('#walk-'+id).onclick=()=>{
    const s=visit.walk;
    if(!s)return;
    fn(s);dirty=true;save();
    if(!s.info)glass.focus({preventScroll:true});
  };
  bind('map',s=>walkPanel(s,s.info==='guide'?'':'guide'));
  bind('help',s=>walkPanel(s,s.info==='notes'?'':'notes'));
  bind('dismiss',s=>walkPanel(s,''));
  bind('pin',s=>{
    if(walkTurn(s,walkCamera(s,W,H))){
      releaseWalk(s);walkAim(s,s.target);
    }else walkPanel(s,'object');
  });
  bind('next',s=>{walkPanel(s,'');walkAim(s,walkNext(s))});
  bind('drive',walkAccessory);bind('suit',suitToggle);
  bind('mast',s=>yutuCamera(s,false));bind('follow',s=>yutuCamera(s,true));
  bind('ranging',s=>walkApproach(s,1,true));
  bind('route',s=>walkApproach(s,s.target));
  bind('stroll',releaseWalk);
  bind('link',walkAccessory);
  bind('shot',takeWalkPhoto);
  bind('retake',s=>walkPanel(s,''));
  bind('caption',s=>{if(s.photoCard){s.photoCard.caption=!s.photoCard.caption;writeWalkPhoto(s)}});
  bind('pulse',startEcho);
  bind('mean',s=>walkEcho(s,'mean'));
  bind('record',s=>walkEcho(s,'record'));
  bind('clean',s=>{walkPanel(s,'');s.clean=true});
  bind('full',()=>$('#full').click());
  bind('reset',walkReset);
  bind('jump',walkAction);
  bind('wave',suitGreeting);
  bind('earth',s=>walkAim(s,'earth'));
  bind('light',walkClock);
  bind('lamp',toggleHelmet);
  bind('zoom',s=>walkMagnify(s,s.zoom>1?1:3));
  const steer=e=>{
    const s=visit.walk;if(!s||s.stickPointer!==e.pointerId)return;
    const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=r.top+r.height/2-e.clientY;
    const d=hypot(x,z),k=1/max(r.width*.31,d);
    const gain=d>r.width*.43?1.1:1;
    s.stick=d<4?[0,0]:[x*k*gain,z*k*gain];
    $('#walk-stick i').style.transform='translate('+x*k*30+'px,'+-z*k*30+'px)';
  };
  stick.onpointerdown=e=>{
    const s=visit.walk;
    if(!s||s.drop||s.info||s.stickPointer!=null||s.restoring)return;
    if(s.flight?.mode&&s.flight.mode!=='free')moonBrake(s);
    if(s.route)releaseWalk(s);
    s.stickPointer=e.pointerId;s.look=null;
    stick.setPointerCapture(e.pointerId);steer(e);
  };
  stick.onpointermove=steer;
  stick.onpointerup=stick.onlostpointercapture=stick.onpointercancel=e=>{
    const s=visit.walk;if(!s||s.stickPointer!==e.pointerId)return;
    s.stickPointer=null;s.stick=[0,0];$('#walk-stick i').style.transform='';
  };
  glass.onwheel=e=>{
    if(journey.active)endJourney();
    const s=visit.walk;if(!s||s.info||s.drop||s.restoring)return;
    if(s.reel&&(s.reel.waiting||s.reel.error||s.reel.remote||s.reel.notes||s.reel.transfer))return;
    if(s.route)releaseWalk(s);
    e.preventDefault();walkMagnify(s,s.zoom*exp(-e.deltaY*.0016));
  };
  const pinch=s=>{
    const [a,b]=s.touches.values();
    return max(2,hypot(a.x-b.x,a.y-b.y));
  };
  glass.onpointerdown=e=>{
    if(journey.active)endJourney();
    const s=visit.walk;if(!s||e.button!==0||s.drop||s.restoring)return;
    if(s.transit){s.clean=false;dirty=true;return}
    if(s.reel?.notes){skyNotes(s,false);return}
    if(s.reel&&(s.reel.waiting||s.reel.error||s.reel.transfer))return;
    if(s.route||s.depot?.walking)releaseWalk(s);
    if(s.info){walkPanel(s,'');return}
    glass.focus({preventScroll:true});glass.setPointerCapture(e.pointerId);
    if(s.flight){s.flight.lift=null;s.flight.frameHorizon=false}
    s.touches??=new Map();s.look=null;
    s.touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    s.moved=s.touches.size>1;
  };
  glass.onpointermove=e=>{
    const s=visit.walk,p=s?.touches?.get(e.pointerId);
    if(!p)return;
    const prev=s.touches.size>1&&pinch(s);
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(s.reel?.remote){s.moved||=!!(dx||dy);return}
    if(prev)walkMagnify(s,s.zoom*pinch(s)/prev);
    else{
      if((dx||dy)&&s.reel)s.reel.lock=false;
      else if((dx||dy)&&s.flight&&s.flight.mode!=='free'&&s.flight.mode!=='rotor'){
        moonBrake(s);s.touches.set(e.pointerId,p);
      }
      // On foot, at the mast or in flight, turn the camera toward the
      // pointer. Only the replay lens pans the image under the pointer.
      const k=(s.reel?-1:1)/(s.zoom*min(.75*H,.94*W));
      s.yaw=shortAngle(s.yaw+dx*k);
      s.tilt=walkPitch(s,s.tilt-dy*k);
      if(s.instrument)holdInspection(s);
      if(dx||dy)s.moved=true;
    }
    dirty=true;
  };
  glass.onpointerup=glass.onpointercancel=glass.onlostpointercapture=e=>{
    const s=visit.walk;
    if(!s?.touches?.delete(e.pointerId))return;
    if(!s.moved&&e.type==='pointerup'){
      if(s.clean)s.clean=false;
      else if(s.reel)skyTap(s,e.clientX,e.clientY);
      else walkTap(s,e.clientX,e.clientY);
    }
    dirty=true;save();
  };
}
function walkTap(s,x,y){
  if(s.world?.outside||s.flight||s.instrument)return;
  const c=walkCamera(s,W,H);
  if(s.depot&&tubeTap(s,c,x,y))return;
  let best=Infinity,hit=-1;
  s.spots.forEach((o,i)=>{
    if(walkRemote(s)&&i===1)return;
    const p=c.project([o.x,walkFloor(s.mesh,o.x,o.z)+o.h,o.z]);
    const d=hypot(x-p.x,y-p.y);
    if(p.depth>.02&&d<best&&d<max(26,c.focal*max(.6,o.r)/p.depth)){
      best=d;hit=i;
    }
  });
  if(hit>=0){s.target=hit;walkPanel(s,'object')}
}

const lunarLightSpeed=299792.458;
function walkReflector(s){
  const o=s.spots[1];
  return [o.x,walkFloor(s.mesh,o.x,o.z)+.365,o.z];
}
function walkEcho(s,kind){
  if(s.info!=='object'||s.index!==0||s.target!==1)return;
  suitEnd(s);
  const record=kind==='record';
  // McDonald Observatory, 20 August 1969, Apollo 11 mission report §11.5.
  const total=record?2.49596311:2*384400/lunarLightSpeed;
  s.echo={kind,total,elapsed:0,stage:'ready',running:false};
  $('#walk-record').setAttribute('aria-pressed',record);
  $('#walk-mean').setAttribute('aria-pressed',!record);
  $('#walk-echo-note').textContent=record?'Replay the round trip measured by McDonald Observatory on 20 August 1969.':
    'Compare a light pulse at the mean Earth–Moon distance of 384,400 km. This is a model.';
  echoReadout(s.echo);
}
function startEcho(s){
  const e=s.echo;
  if(!e||e.running)return;
  e.running=true;e.elapsed=0;e.start=performance.now();
  advanceEcho(s,e.start);
}
function advanceEcho(s,now){
  const e=s.echo;
  // Use the frame timestamp without the animation step cap. A slow
  // graphics device should still play the measured round trip in real time.
  e.elapsed=clamp((now-e.start)/1000,0,e.total);
  e.running=e.elapsed<e.total;
  e.stage=!e.running?'done':e.elapsed>=e.total*.5?'back':'out';
  echoReadout(e);dirty=true;
}
function echoReadout(e){
  const done=e.stage==='done',record=e.kind==='record';
  const relay=$('#walk-baseline em'),label=$('#walk-echo-state');
  const stage={ready:record?'Measured · replay':'Calculated',out:'To the Moon',back:'Back to Earth',done:'Echo received'}[e.stage];
  if(label.textContent!==stage)label.textContent=stage;
  const position=1-abs(2*e.elapsed/e.total-1);
  relay.hidden=!e.running||still;
  relay.style.left=position*100+'%';
  $('#walk-duration').textContent=e.elapsed.toFixed(done?record?8:5:3)+' s';
  const send=$('#walk-pulse');
  send.disabled=e.running;
  send.textContent=e.running?'Timing…':done?'Send again':'Send pulse from Earth';
  if(done){
    const km=round(e.total*lunarLightSpeed*.5).toLocaleString('en-US');
    $('#walk-echo-note').textContent=record?
      'Light speed × time ÷ 2 gives about '+km+' km from the station to the reflector.':
      'The model gives '+km+' km between the centers. Real distances vary with the orbit and station.';
  }
}

function initLandingPicker(){
  const picker=$('#walk-picker');
  let fly=false;
  function choose(value){
    fly=value&&!still;
    $('#walk-now').setAttribute('aria-pressed',!fly);
    $('#walk-fly').setAttribute('aria-pressed',fly);
  }
  for(const route of ['mars','proxima']){
    $('#pick-'+route+'-flight').onclick=()=>{picker.close();requestLandingFlight(route)};
  }
  $('#walk-now').onclick=()=>choose(false);
  $('#walk-fly').onclick=()=>choose(true);
  $('#walk-pick').onclick=()=>{
    if(!flags.model)return;
    closeSearch();closeOptions();
    for(const photo of $$('#walk-sites img'))if(!photo.src)photo.src=photo.dataset.map;
    $('#walk-fly').hidden=still;
    choose(fly);picker.showModal();picker.scrollTop=0;
  };
  // On a cold mobile visit the site previews can occupy every available
  // connection. Keep completed images, release the rest on selection and
  // let the next opening retry any cancelled or failed preview.
  picker.onclose=()=>{
    if(picker.open)return;
    for(const photo of $$('#walk-sites img')){
      if(!photo.complete||!photo.naturalWidth)photo.removeAttribute('src');
    }
  };
  $('#walk-replays').onclick=()=>{
    picker.scrollTop=picker.scrollHeight;
    $('#pick-rise').focus({preventScroll:true});
  };
  $('#walk-leave').onclick=()=>picker.close();
  picker.onclick=e=>{
    if(e.target!==picker)return;
    const r=picker.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)picker.close();
  };
  for(const body of ['jezero','proxima-b']){
    $('#land-'+body).onclick=()=>{
      picker.close();
      const route=body==='jezero'?{descent:1,phase:.448}:{descent:1};
      requestExpedition(body,fly&&!still?route:{start:'ground'});
    };
  }
  lunarSites.forEach(site=>{
    $('#pick-'+site.id+'-flight').onclick=()=>{
      picker.close();
      requestLandingFlight('moon',new URLSearchParams({site:site.id}));
    };
    $('#land-'+site.id).onclick=()=>{
      picker.close();
      if(fly&&!still){requestWalk(false,site);return}
      haltFlight();stopMove();stopTour();setSpin(false);dismiss();resetPilot();clearTimeout(saveTimer);
      if(m31.active)m31Frame(false);
      restoreVisit(new URLSearchParams({visit:site.id,view:'surface',start:'ground'}));
      dirty=true;lastHud=-1;
    };
  });
}

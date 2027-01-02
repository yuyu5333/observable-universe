'use strict';
// Local magnification is anchored to a catalog object. All close views share
// the atlas orientation, input handling, time step and return flight.
const visit={body:'',time:0,playing:false,transition:null};
function visitInMotion(){
  return !!(anim&&!anim.paused||spinning||journey.active&&!journey.paused||visit.playing||visit.cupola?.pan||visit.scrubbing||pointers.size||held.size||cruise||pressedFlight||pendingZoom);
}
const visitHosts={earth:['earth','moon',orbitGroup.id,...lunarSites.map(s=>s.id),...orbiters.map(o=>o.id)],proxima:['proxima',...proximaWorlds.map(o=>o.id)]};
visitHosts.mars=['mars',...marsSites.map(s=>s.id)];
visitHosts.jupiter=jovianDestinations.map(o=>o.id);
for(const o of bodies)visitHosts[o.id]||=[o.id];
for(const [id,system] of Object.entries(multipleStars)){
  visitHosts[id]=[id,...(system.pair?[system.pair.id]:[]),...system.members.map(o=>o.id)];
}
for(const [id,model] of Object.entries(gravity))visitHosts[id]=[model.id];
function visitHost(){
  if(m31.active||!focus||!visitHosts[focus.id]||detailPower()<=1.45||guideWeight(focus,fieldRadius())<=.46)return null;
  const lens=gravity[focus.id];
  if(lens&&(lens.id!==visit.body||lens!==wormhole&&detailPower()<=closeZoom(focus)*(1+1e-9)))return null;
  return flags.model||solarBody(focus)||lens&&lens!==wormhole?focus:null;
}
function visitDestination(){
  const host=visitHost();
  if(!host&&nucleusOf(focus)&&detailPower()>1.45)return nucleusOf(focus);
  if(!host||visit.observation)return null;
  if(host===saturn&&flags.model&&!pilot.free)return voyageRoutes[0];
  if(host.id==='sun'&&flags.model&&!pilot.free)return voyageRoutes.find(o=>o.id==='star');
  if((host===mars||host===proxima&&visit.body==='proxima-b')&&flags.model&&!pilot.free)return pointDescent;
  if(host===earth&&canAimMoon())return pointDescent;
  if(host===earth&&visit.body===orbitGroup.id)return orbiters[0];
  if(host===earth&&siteById(visit.body)&&flags.model&&!pilot.free)return walkEntry;
  if(host===earth&&visit.body==='iss'&&flags.model&&!visit.leo.fresh&&!visit.leo.requesting)return cupolaEntry;
  if(host===jupiter){
    if(visit.body===galileanSystem.id)return galileans[0];
    if(visit.body===jupiter.id)return galileanSystem;
    return galileans.find(o=>o.id===visit.body)?.site||null;
  }
  const next={earth:'moon',sirius:'sirius-b','alpha-centauri':'alpha-centauri-c',
    'alpha-centauri-ab':'alpha-centauri-a','alpha-centauri-c':'proxima',proxima:'proxima-b'};
  return byId(next[visit.body||host.id])||null;
}
// Reverse one local leg at a time. The wider atlas remains a separate
// action so a return from a moon or spacecraft keeps the same clock.
function visitParent(){
  const host=visitHost(),id=visit.body;
  if(!host||host===wormhole)return null;
  if(nucleusOf(host))return host;
  if(host===earth){
    if(orbiter(id))return orbitGroup;
    if(siteById(id))return moon;
  }
  if(host===jupiter){
    if(galileanSite(id))return galileanBody(id);
    if(galileanBody(id))return galileanSystem;
  }
  if(host===proxima&&id===host.id)return componentC;
  if(id==='alpha-centauri-a'||id==='alpha-centauri-b')return multipleStars[host.id].pair;
  return id&&id!==host.id?host:null;
}
// Preserve the physical ruler when magnifying a local illustration.
// Reverse through the exact same scale before rejoining the atlas.
function visitLimit(body=visit.body){
  const moon=galileanBody(body);
  const layout=visitHosts.jupiter.includes(body)&&visit.jove?.layout;
  if(moon===galileans[1]||layout?.[4])return 72;
  return moon?.tile||layout&&layout.slice(5).some(Boolean)?22:3.25;
}
function magnifyVisit(delta){
  const host=visitHost();
  if(!host||host===wormhole||visit.observation)return null;
  const old=visit.mag;
  if(delta>=0&&old===1)return null;
  const approach=Math.log(arrivalZoom(host,visit.body)/detailPower());
  if(delta<0&&approach>1e-7){
    if(-delta<=approach+1e-10)return null;
    advanceFlight(-approach);delta+=approach;
  }
  const log=Math.log(old)-delta;
  visit.mag=clamp(exp(log),1,visitLimit());
  if(log<-.0000001)advanceFlight(-log);
  dirty=true;
  return abs(old-visit.mag)>1e-9;
}
function visitPose(body){
  const o=byId(body),system=multipleStars[o.host||body];
  if(o===proxima||o.host===proxima.id)return proximaPose;
  if(gravity[o.host||body])return {yaw:0,pitch:0,orbit:0};
  if(system)return binaryPose(system);
  if(moonView(body))return lunarPose(visit.time,siteById(body));
  if(isEarthOrbit(body))return orbitPose();
  if(visitHosts.mars.includes(body))return marsPose(visit.time,body);
  if(visitHosts.jupiter.includes(body))return jovianPose(body);
  if(o!==earth&&solarBody(o))return solarPose(o);
  return {yaw:-2.92,pitch:-.27,orbit:0};
}
// Continuous Earth–Moon framing. Zero centers Earth, one centers the
// Moon and two approaches a landing site. A takeover can stop in between.
const lunarLeg=id=>siteById(id)?2:id==='moon'?1:0;
function resetVisit(body='',time=0,h=null){
  if(moonView(body))surveys.hold?.();
  else resumeAtlasSurveys();
  if(visit.walk||visit.loadingWalk)endWalk(false,moonView(body));
  visit.cupola=null;
  visit.body=body;visit.time=Number.isFinite(time)&&time>=0&&time<=1?time:0;
  visit.playing=false;visit.scrubbing=false;visit.transition=null;
  const site=siteById(body);
  if(site&&!h?.has('phase'))visit.time=siteLightTime(site);
  const laps=Number(h?.get('lap'));
  const localEarth=visitHosts.earth.includes(body);
  visit.leo=isEarthOrbit(body)?readOrbitClock(h):null;
  visit.ground=!!visit.leo&&h?.get('track')==='1';
  const localMars=visitHosts.mars.includes(body);
  const localJupiter=visitHosts.jupiter.includes(body);
  visit.jove=localJupiter?readJovian(body,h):null;
  if(localMars&&!h?.has('phase'))visit.time=marsPhase(body);
  const leg=h?.has('leg')?Number(h.get('leg')):NaN;
  visit.leg=localEarth&&leg>=0&&leg<=2?leg:lunarLeg(body);
  visit.laps=(localEarth||localJupiter||visitHosts.proxima.includes(body))&&Number.isInteger(laps)&&laps>=0&&laps<1e7?laps:0;
  visit.map=localEarth&&earthLayers.includes(h?.get('map'))?h.get('map'):'globe';
  if(localMars)visit.map=marsLayers.includes(h?.get('map'))?h.get('map'):'relief';
  if(localJupiter)visit.map=opalLayers.includes(h?.get('map'))?h.get('map'):'color';
  const split=Number(h?.get('split'));
  visit.split=localJupiter&&split>=4&&split<=96?round(split):50;
  visit.inspect=localJupiter&&(body===redSpot.id?h?.get('probe')!=='0':h?.get('probe')==='1');
  const shade=h?.get('shade');
  visit.shade=localJupiter&&(shade==='1'||shade!=='0'&&opalDefaultLight(body,visit.time));
  visit.orbitClock=localEarth&&h?.get('clock')==='orbit';
  const ring=Number(h?.get('ring'));
  visit.ring=body==='saturn'&&ring>=ringMin&&ring<=ringMax?round(ring/ringStep)*ringStep:0;
  const band=Number(h?.get('bandkm'));
  visit.band=visit.ring&&band>=ringMin&&band<=ringMax?round(band/ringStep)*ringStep:0;
  if(visit.band&&!ringContains(visit.band,visit.ring))visit.band=0;
  visit.endDay=body==='earth'&&h?.get('dayend')==='1'&&abs(earthDays()-round(earthDays()))<.000002&&earthDays()>.5;
  const mag=Number(h?.get('mag'));
  visit.mag=body!=='wormhole'&&Number.isFinite(mag)?clamp(mag,1,visitLimit(body)):1;
  if(localMars&&!h?.has('mag'))visit.mag=marsZoom(body);
  if(localJupiter&&!h?.has('mag'))visit.mag=jovianZoom(body);
  visit.observation=blackHoles.some(o=>o.id===body)&&(!flags.model||h?.get('eht')==='1');
  visit.otherSky=body===wormhole.id&&h?.get('sky')==='2';
  lastHud=-1;dirty=true;
}
function visitHash(){
  if(!visitHost())return '';
  const phase=visit.body==='moon'?+visit.time.toFixed(12):round(visit.time*1e7)/1e7;
  const terrain=focus===mars;
  const jovian=focus===jupiter,spot=visit.body===redSpot.id;
  return '&body='+(visit.body||focus.id)+(phase||siteById(visit.body)||terrain?'&phase='+phase:'')+
    (visit.observation?'&eht=1':'')+(visit.otherSky?'&sky=2':'')+(visit.laps?'&lap='+visit.laps:'')+
    (visit.ring?'&ring='+visit.ring:'')+
    (visit.band?'&bandkm='+visit.band:'')+
    (visit.map!==(terrain?'relief':jovian?'color':'globe')?'&map='+visit.map:'')+
    (jovian&&visit.split!==50?'&split='+visit.split:'')+
    (jovian&&visit.inspect!==spot?'&probe='+Number(visit.inspect):'')+
    (jovian&&visit.shade!==opalDefaultLight(visit.body,visit.time)?'&shade='+Number(visit.shade):'')+
    (jovian&&visit.jove?jovianHash():'')+
    (visit.leo?orbitClockHash()+cupolaHash():'')+
    (visit.orbitClock?'&clock=orbit':'')+(visit.endDay?'&dayend=1':'')+
    (focus===earth&&visit.leg!==lunarLeg(visit.body)?'&leg='+Number(visit.leg.toFixed(8)):'')+
    (visit.mag>1||jovian&&jovianZoom(visit.body)>1||terrain&&marsSite(visit.body)?'&mag='+Number(visit.mag.toFixed(8)):'');
}
function restoreVisit(h){
  if(h.get('flight')==='sunrise'&&!['v','visit','m31'].some(k=>h.has(k))){
    h=new URLSearchParams(h);h.set('visit','cupola');h.set('board','1');
  }
  const windowView=h.get('visit')==='cupola';
  const onFoot=h.get('visit')===lunarAtlas.id||h.get('visit')==='moonwalk'||isSkyReplay(h.get('visit'))||h.get('view')==='surface'&&h.get('visit')==='moon'&&!h.has('at');
  const rover=h.get('visit')==='yutu-2';
  const landing=surfaceLanding(h);
  const id=landing?landing:windowView?'iss':rover?'change-4':onFoot?'apollo-11':h.get('visit');
  const host=Object.keys(visitHosts).find(key=>visitHosts[key].includes(id));
  if(!host&&id){
    const target=flightTarget(byId(id));
    if(target&&target!==M31){
      focus=target;selected=null;detail.hidden=true;
      level=goal=target.stage;
      const r=scales[level];
      state={...baseState(),...(isCloud(target)?cloudPose(target):{}),zoom:closeZoom(target),
        shift:mul(add(worldPosition(target),targetAt(r),-1),1/r)};
      if(target.survey){
        Object.assign(state,sourcePose(target));
        setWorldTarget(r/closeZoom(target),worldPosition(target));
      }
      return true;
    }
  }
  if(!host||id===wormhole.id&&!flags.model)return false;
  focus=byId(host);selected=null;detail.hidden=true;
  resetVisit(id,Number(h.get('phase')),h);
  level=goal=focus.stage;
  state={...baseState(),...visitPose(id),zoom:arrivalZoom(focus,id),
    shift:mul(add(worldPosition(focus),targetAt(scales[level]),-1),1/scales[level])};
  if(visit.leo&&!still&&!h.has('utc')&&h.get('play')!=='0')visit.playing=true;
  if(windowView||h.get('view')==='cupola')stepInside(h);
  if(id==='moon'){
    const point=readMoonAim(h);
    if(point){
      Object.assign(state,lunarPose(visit.time,point));
      if(h.get('descent')==='1'||h.get('start')==='ground'||h.get('view')==='surface'){
        requestMoonDrop(point,h);return true;
      }
    }
  }
  if(landing||onFoot||rover||h.get('view')==='surface')landAtSite(h);
  return true;
}
function openVisit(body,observed=false,localZoom){
  if(body===pointDescent.id){beginDescent();return}
  if(body===phobosVisit.id){
    requestLandingFlight('mars',visitParams('#visit=phobos'));return;
  }
  if(expeditionNames.includes(body)){requestExpedition(body);return}
  if(body===lunarAtlas.id){openMoonAtlas();return}
  if(isSkyReplay(body)){openSkyReplay(body);return}
  if(body==='moonwalk'||body==='yutu-2'){requestWalk(body==='yutu-2');return}
  if(moonView(body)){loadLunarMaps();retryLunarMaps()}
  if(body==='cupola'){watchSunrise();return}
  const id=Object.keys(visitHosts).find(key=>visitHosts[key].includes(body));
  if(!id)return;
  if(body===wormhole.id&&!flags.model){
    statusMsg('Enable Simulated structures to explore the hypothesis.');return;
  }
  const host=byId(id),previous=visitHost();
  if(previous&&previous!==host&&previous.stage===0&&host.stage===0&&!still){
    go(0);
    anim.nextVisit=body;
    return;
  }
  const transfer=(previous===proxima&&id==='alpha-centauri')||(previous?.id==='alpha-centauri'&&host===proxima);
  const from=previous===host||transfer?visit.body:null;
  const stationTime=body==='iss'&&from==='earth'?earthISSTime():undefined;
  // First locate the planet, then fly to the moving target. A direct
  // transfer between the two local clocks also passes through Earth.
  if(host===earth&&!still){
    if(orbiter(from)&&!isEarthOrbit(body)){
      openVisit(orbitGroup.id);anim.nextVisit=body;return;
    }
    if(moonView(from)&&isEarthOrbit(body)||isEarthOrbit(from)&&moonView(body)){
      openVisit('earth');anim.nextVisit=body;return;
    }
    if(orbiter(body)&&!isEarthOrbit(from)){
      openVisit(orbitGroup.id);anim.nextVisit=body;
      if(stationTime){
        visit.leo.ms=stationTime;
        anim.orbitHandoff.iss=true;
      }
      return;
    }
  }
  if(transfer&&!still&&from!==componentC.id&&body!==componentC.id){
    openVisit(componentC.id);
    if(anim)anim.nextVisit=body;
    return;
  }
  const time=from&&!transfer?visit.time:0;
  const mag=from?visit.mag:1;
  const laps=previous===host&&(host===earth||host===proxima||host===jupiter)?visit.laps:0;
  const {map,orbitClock,leg,split,inspect,shade,jove,leo,playing,ground}=visit;
  const days=previous===proxima?proximaDays():0;
  haltFlight();stopTour();stopMove();setSpin(false);closeSearch();closeOptions();dismiss();
  resetVisit(body,time);
  if(stationTime)visit.leo.ms=stationTime;
  if(localZoom)visit.mag=clamp(localZoom,1,visitLimit());
  visit.laps=laps;
  if(previous===earth&&host===earth)Object.assign(visit,{map,orbitClock});
  if(visit.leo&&leo&&isEarthOrbit(from))Object.assign(visit,{leo,ground});
  if(previous===mars&&host===mars)visit.map=map;
  if(previous===jupiter&&host===jupiter){
    Object.assign(visit,{map,split,inspect:body===redSpot.id||inspect});
    if(!shade&&opalDefaultLight(from,time))visit.shade=false;
    continueJovian(from,jove);
  }
  if(observed)visit.observation=true;
  const i=host.stage;
  const dest={...baseState(),...visitPose(body),zoom:arrivalZoom(host,body),
    shift:mul(add(worldPosition(host),targetAt(scales[i]),-1),1/scales[i])};
  focus=host;
  if(solarBody(host)&&!from&&!still&&fieldRadius()>scales[0]*2.2){
    quickSolarVisit(body,host);
    return;
  }
  if(body==='earth'||visit.leo)loadEarthMaps(visit.leo?'globe':earthLayer());
  if(host===mercury)loadMercury();
  if(host===mars)loadMarsMaps();
  if(host===jupiter){loadOpal();if(!jovianDisk(body))loadGalileans()}
  if(host===saturn)loadRingProfile();
  travel(dest,i,from?1480:1520+abs(level-i)*240);
  if(visit.leo){
    anim.playOrbit=!still&&(!isEarthOrbit(from)||playing);
    if(!still&&isEarthOrbit(from)){
      anim.ms=orbiter(from)&&orbiter(body)?2940:1920;
      if(playing)setVisitPlaying(true);
    }
  }
  if(previous===jupiter&&host===jupiter&&jove&&!still){
    anim.jovian={a:jove.layout,b:visit.jove.layout,mosaic:mosaicWeight(jove),depart:jove.depart??jove.minute};
    blendJovian(anim.jovian,0);
    if(galileanBody(from)!==galileanBody(body))anim.ms=2040;
    if(max(mag,visit.mag)>22)anim.ms=2580;
  }
  if(previous===earth&&host===earth&&!still){
    if(!!leo!==!!visit.leo){
      anim.orbitHandoff={clock:leo||visit.leo,weight:leo?1:0};
      anim.ms=1800;
    }
    anim.earthLeg={start:leg,end:visit.leg};
    visit.leg=leg;
  }
  if(!still&&(mag>1||visit.mag>1)){
    anim.magnify={start:mag,end:visit.mag};
    visit.mag=mag;
  }
  if(from&&(moonView(from)&&moonView(body)||host===mars)&&!still){
    anim.phase={time,end:visit.time,step:shortAngle((visit.time-time)*TAU)/TAU};
    visit.time=time;
  }
  if(!flags.model&&!solarBody(host)&&!gravity[id])statusMsg('Enable Simulated structures to view the model.');
  if(from&&from!==body&&!still)visit.transition={from,motion:anim,days};
}
function currentTransfer(){
  const t=visit.transition;
  return t&&anim===t.motion?t:null;
}
function visitBlend(body){
  const t=currentTransfer();
  const matches=id=>body==='moon'?moonView(id):id===body;
  if(!t)return Number(matches(visit.body));
  const m=t.motion;
  const f=clamp(((m.frameTime??performance.now())-m.start)/m.ms);
  const leaf=id=>byId(id)?.host&&id!=='alpha-centauri-ab'&&id!==orbitGroup.id;
  if(!moonView(body)&&leaf(t.from)&&leaf(visit.body)){
    // Pull back to the orbits before approaching a different component.
    if(body===t.from)return 1-smooth(f/.47);
    if(body===visit.body)return smooth((f-.53)/.47);
    return 0;
  }
  return lerp(Number(matches(t.from)),Number(matches(visit.body)),smooth(f));
}
function setVisitPlaying(playing){
  visit.playing=playing;
  const button=$('#orbit-play');
  button.setAttribute('aria-pressed',playing);
  button.title=(playing?'Pause ':'Play ')+(visit.leo?'satellite orbits':gravity[focus?.id]?'disk':focus===mars?'sol':focus===jupiter?jovianPlayLabel():earthDayClock()?'day':'orbit');
  button.setAttribute('aria-label',button.title);
  button.innerHTML=icon(playing?'pause':'play');
  if(!playing)save();
  dirty=true;
}
function advanceVisit(dt){
  if(visit.cupola?.pan)turnCupola(dt);
  if(!visit.playing)return;
  if(!visitHost()||!flags.model&&!visit.leo||document.hidden){setVisitPlaying(false);return}
  if(visit.cupola)return advanceCupola(dt);
  if(visit.leo)return advanceOrbitClock(dt);
  if(jovianClock())return advanceJovian(dt);
  visit.endDay=false;
  visit.time+=dt/(earthDayClock()?30*moon.period:24);
  if(focus===proxima||focus===earth||focus===jupiter)visit.laps+=floor(visit.time);
  if(focus===jupiter&&visit.body===redSpot.id)visit.body=jupiter.id;
  visit.time%=1;
  trackSite();
  if(focus===mars&&marsSite(visit.body))Object.assign(state,marsPose(visit.time,visit.body));
  dirty=true;
}
function visitHud(){
  const host=visitHost(),panel=$('#visit');
  panel.classList.toggle('jovian',host===jupiter);
  panel.hidden=!host||illustratedBody(host);
  $('#saturn-panel').hidden=host!==saturn;
  $('.visit-options').hidden=host===saturn;
  $('main').classList.toggle('ring-data',host===saturn&&!flags.model);
  $('main').classList.toggle('solo-world',illustratedBody(host));
  const mag=$('#local-zoom');
  mag.hidden=!host||visit.observation||visit.mag<1.005;
  if(!mag.hidden)mag.textContent=visit.mag.toFixed(2)+'×';
  const dest=[host?.id,visit.body,visitDestination()?.id,visit.observation,focus?.id,selected?.id,inspectTarget()?.id,pilot.free].join('|');
  if(panel.link!==dest){panel.link=dest;displayFlight(cruise)}
  const sites=$('#lunar-sites');
  sites.hidden=host!==earth||!moonView(visit.body);
  $('#walk-enter').hidden=sites.hidden||!flags.model;
  lunarAimHud();
  const aroundC=host===proxima||visit.body===componentC.id;
  $('#planet-landing').hidden=host!==mars&&!aroundC||!flags.model;
  $('#planet-land span').textContent=visit.body==='proxima-b'?'Land at Twilight ridge':aroundC?'Land on Proxima b':'Land at Jezero';
  $('#planet-pin').hidden=aroundC;
  $('#walk-enter span').textContent=siteById(visit.body)?'Land here':'Land at Apollo 11';
  const inOrbit=host===earth&&!!visit.leo;
  const onEarth=host===earth&&sites.hidden&&!inOrbit;
  panel.classList.toggle('in-orbit',inOrbit);
  $('#orbit-fleet').hidden=$('#orbit-now').hidden=$('#orbit-map-toggle').hidden=!inOrbit;
  $('#orbit-map').hidden=!inOrbit||!visit.ground;
  $('#orbit-dawn').hidden=!inOrbit||!flags.model||!!visit.leo.fresh||!orbiter(visit.body);
  $('#orbit-cupola').hidden=!inOrbit||!flags.model||!!visit.leo.fresh||visit.body!=='iss';
  $('#orbit-cupola').disabled=!!visit.leo?.requesting;
  $('#orbit-speed').hidden=!inOrbit||!!visit.leo?.fresh;
  $('#orbit-phase').hidden=inOrbit&&!!visit.leo.fresh;
  earthControls(onEarth);
  $('#mars-maps').hidden=host!==mars;
  const disk=host===jupiter&&jovianDisk(visit.body);
  $('#opal-maps').hidden=!disk;
  $('#opal-light').hidden=!disk||!opalReady()||!flags.model;
  $('#transit-panel').hidden=host!==jupiter||!inTransit();
  $('#moon-picks').hidden=host!==jupiter||disk||inTransit();
  $('#moon-surface').hidden=host!==jupiter||!galileanBody(visit.body);
  $('#moon-system').hidden=host!==jupiter||visit.body!==galileanSystem.id;
  $('#track-title').hidden=onEarth||inOrbit&&!visit.leo.fresh;
  if(!host)return;
  if(inOrbit)return orbitHud(panel);
  if(host===mercury)return mercuryCaption();
  if(illustratedBody(host))return {name:host.name,en:host===bodies[0]?'Simulated star':'Simulated planet',
    source:host===bodies[0]?'1 AU from Earth':distance(host)+' from Sun',note:'Illustration'};
  if(host===saturn)return saturnHud(panel);
  if(host===mars)return marsHud(panel);
  if(host===jupiter)return jupiterHud(panel);
  if(gravity[host.id])return lensHud(gravity[host.id],panel);
  const proximal=host===proxima||visit.body===componentC.id;
  const choices=proximal?['alpha-centauri','proxima',componentC.id,...proximaWorlds.map(o=>o.id)]:visitHosts[host.id];
  const system=multipleStars[host.id];
  const id=choices.includes(visit.body)?visit.body:host.id;
  const key=[host.id,id,flags.model,visit.orbitClock].join('|');
  if(panel.view!==key){
    panel.view=key;
    $('#visit-destinations').replaceChildren();
    sites.replaceChildren();
    for(const value of choices){
      if(host===earth&&orbiter(value))continue;
      const option=document.createElement('button');
      const name=byId(value).name;
      option.textContent=system?(byId(value).letter||(system.outer?'Trio':'Pair')):name;
      if(proximal)option.textContent=({'alpha-centauri':'Trio',proxima:'Planets',[componentC.id]:'Star'})[value]||byId(value).letter;
      option.setAttribute('aria-pressed',id===value);
      option.setAttribute('aria-label','View '+name);
      option.onclick=()=>openVisit(value);
      (siteById(value)?sites:$('#visit-destinations')).append(option);
    }
    $('#orbit-track').hidden=$('#orbit-play').hidden=!flags.model||id===componentC.id;
    $('#track-title').textContent=host===proxima?'b phase':'Model time';
    $('#orbit-phase').setAttribute('aria-label',earthDayClock()?'Solar day':'Orbital phase');
    setVisitPlaying(visit.playing&&flags.model);
  }
  const clock=host===proxima?proximaWorlds[1]:system||moon;
  const day=earthDayClock(),phase=day?earthDayPart():visit.time;
  const time=((day?24:clock.period)*phase).toFixed(1)+(day?' h':system?' yr':' d');
  $('#orbit-clock').textContent=time;
  $('#orbit-phase').value=round(phase*10000);
  $('#orbit-phase').setAttribute('aria-valuetext',time);
  const info=$('#orbit-note');
  info.hidden=!system&&!proximal;
  if(proximal){
    if(host!==proxima){
      info.textContent='Red dwarf · Select Planets for its two orbits';
      return {name:componentC.name,en:'Simulated star',source:'Proxima Centauri',note:'≈ 12,950 AU from AB'};
    }
    const o=byId(id);
    if(o.id==='proxima-b'){
      const q=bOrbitPoint(getCam().back);
      const hemi=abs(q.lat).toFixed(1)+'° '+(q.lat<0?'S':'N')+' · '+q.lon.toFixed(1)+'° E';
      const z=cos(q.lon*RAD)*cos(q.lat*RAD);
      info.textContent='RV fit · '+hemi+' · '+(z< -sin(10*RAD)?'Night':z>sin(10*RAD)?'Day':'Twilight');
    }else info.textContent='RV fit · Circular orbits · Simulated views';
    return {name:o===proxima?'Proxima Centauri':o.name,en:o===proxima?'Simulated orbits':'Simulated surface',
      source:o===proxima?'2 fitted orbits':o.orbitAU+' AU',note:o===proxima?'Radial velocities':o.period+' days'};
  }
  if(system){
    const {a,b}=binaryPositions(system,visit.time);
    const distance=hypot(...add(a,b,-1)).toFixed(1);
    info.textContent='A–B separation · '+distance+' AU'+(system.outer&&id===host.id?' · C gap shortened':'');
    const o=byId(id);
    return {name:o.name,en:system.outer?'Simulated triple':'Simulated binary',
      source:(o.host?o.kind:'Orbit · '+system.period.toFixed(2)+' yr'),note:'Model time from apastron'};
  }
  const site=siteById(id);
  if(moonView(id)){
    const {color,relief,lrocFailed,preview}=lunarMaps;
    const en=color||preview?'LRO · Simulated light':'Simulated light';
    const note=!color?(preview?(lrocFailed?'Preview · HD unavailable':'Preview · Loading HD'):'Illustration'):
      site&&flags.names?'Landing marker':relief?'LROC + LOLA':'LROC color';
    return {name:site?.name||'Moon',en,source:site?.metric||moon.metric+' from Earth',note};
  }
  return earthCaption(earthLayer());
}
function adjustVisitClock(){
  haltFlight();
  if(visit.leo?.unavailable)delete visit.leo.unavailable;
  // The Jupiter ephemeris and the camera can advance independently.
  // Seeking during an approach should still arrive at the selected view.
  if(!jovianClock()&&!visit.leo||anim?.origin||anim?.nextVisit)stopMove();
  stopTour();setSpin(false);dismiss();
}
function initVisitControls(){
  initWalk();
  initCupola();
  initEarthControls();
  initOrbitControls();
  initMarsControls();
  initOpalControls();
  initJovianControls();
  initRingControls();
  initVoyagePicker();
  $('#orbit-play').onclick=()=>{
    const start=!visit.playing;
    adjustVisitClock();
    if(start&&jovianClock()&&visit.jove.minute>=(inTransit()?transitEnd:jovianMinutes))seekJovian(0);
    if(visit.leo&&!visit.leo.fresh&&start&&visit.leo.ms>=orbitEnd)seekOrbit(0);
    if(visit.leo&&anim)anim.playOrbit=start;
    setVisitPlaying(start);
  };
  const phase=$('#orbit-phase');
  phase.onpointerdown=()=>{visit.scrubbing=true};
  phase.onchange=phase.onblur=phase.onpointerup=phase.onpointercancel=phase.onlostpointercapture=()=>{
    if(visit.scrubbing){visit.scrubbing=false;dirty=true}
  };
  phase.oninput=e=>{
    adjustVisitClock();
    const value=clamp(+e.target.value/10000);
    if(visit.leo){
      if(anim)anim.playOrbit=false;
      seekOrbit(value);
    }else if(jovianClock())seekJovian(value);
    else if(earthDayClock())setEarthTime(value);
    else visit.time=value;
    trackSite();
    setVisitPlaying(false);
  };
}

// Distances and body radii are enlarged separately. The plane and the
// line of sight are shared with the rest of the Solar System.
function earthMoonGeometry(c,p){
  const main=focus===earth,zoom=main?detailPower():scales[0]/c.span;
  const power=main?fadeLog(zoom,1.25,15):0;
  const near=main?clamp(visit.leg)*fadeLog(zoom,2,17):0;
  const show=flags.model||near>.5;
  const time=main?visit.time:0,frame=lunarFrame(time);
  const anchor=mul(worldPosition(earth),1/c.span);
  const space=max(.065,min(.22,16/R));
  const span=lerp(space,max(space,min(1.025,zoom*.061)),power);
  const scale=span*(1+1.35*near);
  const center=add(anchor,frame.radial,-scale*near);
  const e=c.project(center),m=c.project(add(center,frame.radial,scale));
  e.size=earthRadius(p.size,power)*(1-.62*near);
  const siteScale=clamp(visit.leg-1);
  m.size=lerp(max(1.85,e.size*.273),R*(.61+.225*siteScale),near);
  return {main,power,near,show,frame,center,scale,e,m};
}
function drawEarthMoon(c,p,records){
  const {main,power,near,show,frame,center,scale,e,m}=earthMoonGeometry(c,p);
  if(show&&flags.grid&&near<.95&&!immersive&&power>.02){
    pen.save();pen.globalAlpha=power*(1-near)*.66;
    path3(c,t=>add(center,lunarFrame(t/TAU).radial,scale),'#b8d8ef94',.94,[3,4]);
    pen.restore();
  }
  const drawEarth=()=>{
    if(e.z<.05||near>=1)return;
    pen.save();pen.globalAlpha*=1-smooth((near-.46)/.54);
    const sun=frame.sun,angle=Math.atan2(-dot(sun,c.up),dot(sun,c.right));
    if(!main||!drawEarthMaps(c,e)){
      drawBody(pen,'earth',e.x,e.y,e.size,angle,main?{...state,yaw:state.yaw-2.96}:null,main?dot(c.back,sun):.56);
    }
    pen.restore();
  };
  const drawSatellite=()=>{
    if(!show||m.z<.05)return;
    if(m.size>3.5)drawMoon(c,m,frame);
    else circle(pen,m.x,m.y,m.size,'#dfddcf');
  };
  if(m.z>e.z){drawSatellite();drawEarth()}else{drawEarth();drawSatellite()}
  Object.assign(p,e);
  if(show&&m.z>.05&&near<.05&&(!focus||main)&&
      (m.z<e.z||hypot(m.x-e.x,m.y-e.y)>e.size+m.size)){
    records.push({o:moon,p:m,satellite:true,origin:false,selected:selected===moon});
  }
  if(near>.5)Object.assign(p,m);
}

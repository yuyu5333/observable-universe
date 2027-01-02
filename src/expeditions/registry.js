'use strict';
// Keep the search entries, globe controls and links usable without making
// lunar landings pay for the other planets' terrain, maps or cameras.
const marsWalk={id:'jezero',host:'mars',name:'Jezero Crater',stage:0,kind:'Surface',
  en:'Mars · Walk with Perseverance',aliases:['Land on Mars','Mars landing','Mars walk','Mars 2020','Perseverance rover','Jezero delta']};
catalog.push(marsWalk);
const navcamSite={id:'navcam',host:'mars',name:'Perseverance Navcam',stage:0,kind:'Surface',
  en:'Measure Mars in stereo · Sol 13',aliases:['Mars rocks','Jezero stereo','Navcam measurements','3D points']};
catalog.push(navcamSite);
const flightArchive={id:'ingenuity',host:'mars',name:'Ingenuity',stage:0,kind:'Surface',
  en:'Mars · Replay 72 helicopter flights',aliases:['Mars helicopter','Wright Brothers Field','Ingenuity flight log','Rotorcraft']};
catalog.push(flightArchive);
const depotWalk={id:'three-forks',host:'mars',name:'Three Forks',stage:0,kind:'Surface',
  en:'Mars · Inspect 10 sample tubes',aliases:['Sample depot','Mars samples','Perseverance sample tubes','WATSON','Roubion','Malay']};
catalog.push(depotWalk);
const phobosVisit={id:'phobos',host:'mars',name:'Phobos',stage:0,kind:'Moon',
  en:'Mars I · Explore the 3D surface',aliases:['Stickney','Martian moon','Phobos flyby','Mars Express','Mars I']};
catalog.push(phobosVisit);
const phobosEvent={id:'phobos-transit',host:'mars',name:'Phobos transit',stage:0,kind:'Surface',
  en:'Jezero · Solar eclipse on Mars',aliases:['Phobos','Solar eclipse on Mars','Martian eclipse','Mastcam-Z','Jezero eclipse','Martian moon']};
catalog.push(phobosEvent);
const expeditionNames=[navcamSite.id,'jezero','perseverance','proxima-landing',flightArchive.id,depotWalk.id,phobosEvent.id];
const bWalk={id:'proxima-landing',host:'proxima',name:'Land on Proxima b',stage:1,kind:'Surface',
  en:'Proxima Centauri b · Simulated world',aliases:['Proxima b landing','Land on Proxima Centauri b','Red dwarf surface','Twilight ridge','Stellar flare','Alien world']};
catalog.push(bWalk);
const planetShows=[
  {id:'olympus-flight',host:'mars',name:'Olympus descent',stage:0,kind:'Surface',
    en:'Mars · Flight to the caldera',aliases:['Olympus Mons flight','Volcano flyover','Fly to Mars']},
  {id:'proxima-dawn',host:'proxima',name:'Proxima dawn',stage:1,kind:'Surface',
    en:'Proxima b · Simulated star rise',aliases:['Proxima sunrise','Alien dawn','Red dwarf sunrise','Dawn flight']}
];
for(const entry of planetShows){expeditionNames.push(entry.id);catalog.push(entry)}
function surfaceLanding(h){
  const id=h?.get('visit');
  if(id==='proxima-landing'||id==='proxima-dawn')return 'proxima-b';
  return expeditionNames.includes(id)?'mars':null;
}
function requestExpedition(id,args={}){
  if(!flags.model){statusMsg('Enable Simulated structures to explore on foot.');return}
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();closeSearch();resetPilot();clearTimeout(saveTimer);
  if(m31.active)m31Frame(false);
  restoreVisit(new URLSearchParams({visit:id,view:'surface',...args}));
  lastHud=-1;dirty=true;
}
function entryAxes(c,frame,q){
  const local=v=>[dot(v,frame.east),dot(v,frame.north),dot(v,frame.front)];
  const right=local(c.right);
  return Math.atan2(dot(right,q.s),dot(right,q.e));
}
// Preserve the chosen surface normal at the handoff to the terrain.
const pointDescent={id:'orbit-descent',name:'Descend here'};
function entryCamera(q,red){
  const c=getCam(),frame=red?marsFrame(visit.time):bOrbitFrame();
  const p=red?c.projectWorld(worldPosition(mars)):proximaLayout(c).bodies.find(b=>b.o.id==='proxima-b').p;
  if(red)p.size=R*.768;
  const bearing=entryAxes(c,frame,moonFrame(q.lat,q.lon));
  const zoom=p.size*sqrt(bEyeDistance**2-1)/min(.895*H,.855*W);
  return [bearing,zoom,p.x/W-.5,p.y/H-.5];
}
function beginDescent(){
  if(canAimMoon()){requestMoonDrop();return}
  const host=visitHost(),red=host===mars;
  if(!flags.model||!red&&(visit.body!=='proxima-b'||host!==proxima))return;
  haltFlight();stopMove();stopTour();setVisitPlaying(false);resetPilot();dismiss();showHover(null);
  const c=getCam(),q=red?marsProbe(c):bOrbitPoint(c.back);
  const entry=entryCamera(q,red);
  landAtSite(new URLSearchParams({at:[q.lat,q.lon].join(','),entry:entry.join(','),start:'ground',descent:'1'}));
}
function initPassages(){
  for(const o of [...planetShows,phobosEvent,flightArchive]){
    $('#pick-'+o.id).onclick=()=>{
      $('#walk-picker').close();
      requestExpedition(o.id);
    };
  }
  const slider=$('#pass-timeline');
  slider.oninput=()=>{if(visit.walk?.planet)seekPlanetTrip(visit.walk,Number(slider.value))};
}
function initExpeditions(){
  initPassages();
  $('#walk-navcam').onclick=()=>requestNavcam(visit.walk);
  $('#walk-depot').onclick=()=>{if(visit.walk?.planet)joinDepot(visit.walk)};
  $('#walk-rotor').onclick=()=>{if(visit.walk?.planet)visitIngenuity(visit.walk)};
  $('#planet-land').onclick=()=>requestExpedition(visitHost()===mars?'jezero':'proxima-landing');
  $('#planet-pin').onclick=()=>{
    if(visitHost()!==mars)return;
    const p=marsProbe(getCam());
    setVisitPlaying(false);stopMove();stopTour();resetPilot();dismiss();
    landAtSite(new URLSearchParams({at:[p.lat,p.lon].join(',')}));
  };
}
let inspectionBound=false;
const landingScripts=new Map();
function needSurfaceScript(name,available){
  if(available())return Promise.resolve();
  if(landingScripts.has(name))return landingScripts.get(name);
  const url=$('script[data-terrain*="web/'+name+'.js"]')?.dataset?.terrain;
  if(!url)return Promise.reject(new Error('Missing landing module'));
  const js=document.createElement('script');
  const load=new Promise((resolve,reject)=>{
    js.src=url;
    js.onload=js.onerror=()=>{
      js.remove();
      landingScripts.delete(name);
      if(available())resolve();
      else reject(new Error('Landing module unavailable'));
    };
  });
  landingScripts.set(name,load);
  document.head.appendChild(js);
  return load;
}
function canEnterNavcam(s){
  return s?.planet?.id==='mars'&&s.planet.sol===13&&s.planet.marker&&!s.flight&&!s.sortie&&!s.transit&&
    !s.sunWatch&&!s.depot&&!s.info&&!s.air&&!s.vy&&!s.lifting&&rigAvailable(s);
}
function requestNavcam(s,h=s?.navRetry||new URLSearchParams()){
  if(!canEnterNavcam(s)||s.navLoading||s.navcam)return;
  s.navRetry=null;
  if(typeof enterNavcam==='function'){enterNavcam(s,h);return}
  const token=s.navLoading={};
  $('#walk-navcam').disabled=true;dirty=true;
  needSurfaceScript('navcam',()=>typeof enterNavcam==='function').then(finish,finish);
  function finish(){
    if(visit.walk!==s||s.navLoading!==token)return;
    s.navLoading=null;dirty=true;
    $('#walk-navcam').disabled=false;
    if(typeof enterNavcam==='function'&&canEnterNavcam(s))enterNavcam(s,h);
    else if(typeof enterNavcam!=='function')s.navRetry=h;
  }
}
function wantsPhobos(h){
  return visitHost()===mars&&(h?.get('visit')===phobosEvent.id||h?.get('transit')==='phobos');
}
function wantsRotor(h){
  return visitHost()===mars&&(h?.get('visit')==='ingenuity'||h?.has('sortie'));
}
function rotorAssets(){
  return [needSurfaceScript('ingenuity',()=>typeof sortiePlan==='function'),loadSurfaceModel('ingenuity')];
}
function wantsDepot(h){
  return visitHost()===mars&&(h?.get('visit')===depotWalk.id||h?.has('tube'))&&!wantsRotor(h)&&!h?.has('pass');
}
function depotAsset(){
  return needSurfaceScript('depot',()=>typeof depotPlan==='function');
}
function flybyAssets(){
  return needSurfaceScript('mars-flight',()=>typeof loadFlybyGrid==='function');
}
function startExpedition(h,arrival=!atlasStarted){
  if(!flags.model||visit.walk||visit.loadingWalk)return;
  const eclipse=wantsPhobos(h),rotor=!eclipse&&wantsRotor(h),depot=!eclipse&&wantsDepot(h);
  const camera=navcamLink(h)&&visitHost()===mars;
  const orbital=visitHost()===mars&&savedFlyby(h);
  if(typeof enterExpedition==='function'&&(!orbital||typeof phobosSurvey!=='undefined'&&phobosSurvey.radii)&&
    (!eclipse||typeof phobosPlan==='function')&&
    (!depot||typeof depotPlan==='function')&&
    (!rotor||typeof sortiePlan==='function'&&surfaceModels.has('ingenuity'))){
    if(!inspectionBound){initInspection();inspectionBound=true}
    enterExpedition(h,arrival);
    return;
  }
  visit.playing=false;
  const token=visit.loadingWalk={arrival,planet:true};
  const pane=$('#walk-load');
  pane.hidden=false;
  pane.classList.toggle('arrival',token.arrival);
  $('#walk-load span').textContent=camera?'Opening Perseverance Navcam…':eclipse?'Finding Phobos over Jezero…':rotor?'Reading Ingenuity flights…':depot?'Locating Three Forks…':'Preparing landing…';
  $('#walk-approach').hidden=true;
  function complete(ready){
    if(visit.loadingWalk!==token)return;
    visit.loadingWalk=null;
    pane.hidden=true;
    $('#walk-load span').textContent='Reading lunar terrain…';
    // A direct arrival owns the loading screen until terrain is ready,
    // including when the atlas finished booting while the code loaded.
    if(ready&&flags.model){startExpedition(h,token.arrival);return}
    surveys.wakeStars?.();
    dirty=true;
    if(!ready)statusMsg('Landing unavailable. Check your connection and retry.',4500);
  }
  const load=needSurfaceScript('landings',()=>typeof enterExpedition==='function');
  const tasks=[load];
  if(orbital)tasks.push(flybyAssets());
  if(eclipse)tasks.push(needSurfaceScript('phobos',()=>typeof phobosPlan==='function'));
  else if(rotor)tasks.push(...rotorAssets());
  else if(depot)tasks.push(depotAsset());
  // If this optional module fails, the visitor can still walk. The
  // normal Navcam entry retries it once from the landing site.
  else if(camera)tasks.push(needSurfaceScript('navcam',()=>typeof enterNavcam==='function').catch(()=>{}));
  const ready=tasks.length===1?load:Promise.all(tasks);
  // The radius image uses readSurfacePNG from the terrain module.
  // Either script can finish first, even when both are preloaded.
  const prepared=orbital?ready.then(()=>{
    if(visit.loadingWalk!==token)return;
    loadPhobosImage();
    return loadFlybyGrid();
  }):ready;
  prepared.then(()=>complete(true),()=>complete(false));
}

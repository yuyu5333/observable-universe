'use strict';
// This registry and the close/retry controls are available even if a
// connection fails before the optional renderer arrives.
const voyageRoutes=[
  {id:'rings',name:'Saturn’s rings',kind:'Flight',en:'Dive into the ice · Cassini and Voyager 2',
    aliases:['Saturn rings','Ring flight','Cassini Division','Fly through the rings'],
    back:'Saturn',destination:'visit=saturn',prepare:()=>window.saturnBandsJob(),
    ready:()=>typeof createRingFlight==='function',create:s=>createRingFlight(s)},
  {id:'comet',name:'Comet 67P',kind:'Flight',en:'Ride a comet · 2012–2018 orbit',
    aliases:['67P','Comet','Ride a comet','Rosetta','Churyumov-Gerasimenko'],
    back:'Solar System',destination:'v=0,0,0.22,1,0,0,0',
    ready:()=>typeof createCometFlight==='function',create:s=>createCometFlight(s)},
  {id:'star',name:'A star’s life',kind:'Flight',en:'From birth to a white dwarf or supernova',
    aliases:['Supernova','Stellar evolution','Life cycle','Neutron star','Red giant','White dwarf','H–R diagram','MIST'],
    back:'Sun',destination:'visit=sun',entry:'Life cycle',action:'Witness the life of a star',
    ready:()=>typeof createStarFlight==='function',create:s=>createStarFlight(s)},
  {id:'infall',name:'Black hole plunge',kind:'Flight',en:'Fall through the horizon · Sgr A* or M87*',
    aliases:['Fall into a black hole','Plunge','Event horizon','Black hole flight','Photon sphere','Schwarzschild'],
    back:'Sgr A*',destination:'visit=sgr-a',prepare:()=>lensFieldJob(),
    ready:()=>typeof createInfallFlight==='function',create:s=>createInfallFlight(s)}
];
// Optional destinations appear on a typed search without crowding the
// four starting points. They reuse the same shareable URL as a flight.
const voyageSearch=voyageRoutes.concat([
  {id:'philae',name:'Philae',kind:'Lander',en:'Rosetta · 67P · Touchdown and rebounds',
    aliases:['Abydos','Agilkia','Rosetta lander','Land on a comet'],link:'flight=comet&view=philae'},
  {id:'pan',name:'Pan',kind:'Moon',en:'Saturn · Encke Gap · Flyby',
    aliases:['Encke Gap','Saturn XVIII','Saturn 18','Cassini Pan','Ring moon'],link:'flight=rings&flyby=pan'},
  {id:'daphnis',name:'Daphnis',kind:'Moon',en:'Saturn · Keeler Gap · Flyby',
    aliases:['Keeler Gap','Saturn XXXV','Saturn 35','Cassini Daphnis','Ring moon'],link:'flight=rings&flyby=daphnis'}
]);
let voyage=null;
function voyageLink(h){
  if(h.has('v')||h.has('visit')||h.has('m31')||h.has('course'))return;
  return voyageRoutes.find(route=>route.id===h.get('flight'));
}
function launchRings(){
  return requestVoyage(voyageRoutes[0],new URLSearchParams(visit.ring?'ring='+visit.ring:''));
}
function launchInfall(hole){
  return requestVoyage(voyageRoutes.find(o=>o.id==='infall'),new URLSearchParams({hole:hole.id}));
}
function initVoyagePicker(){
  const panel=$('#voyage-picker');
  function choose(){
    if(voyage)voyage.pause?.();
    else{haltFlight();stopMove();stopTour();setSpin(false);closeOptions();closeSearch();showHover(null)}
    for(const img of $$('#voyage-cards img')){
      if(!img.getAttribute('src'))img.src=img.dataset.map;
    }
    panel.showModal();
    panel.scrollTop=0;
  }
  $('#voyage-pick').onclick=choose;
  $('#voyage-switch').onclick=choose;
  $('#voyage-picker-close').onclick=()=>panel.close();
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
  };
  for(const button of $$('#voyage-cards button')){
    button.onclick=()=>{
      const route=voyageRoutes.find(item=>item.id===button.dataset.voyage);
      panel.close();
      if(route)requestVoyage(route,new URLSearchParams(),!!voyage?.deep);
    };
  }
}
function requestVoyage(route,h=new URLSearchParams(),deep=false){
  if(!flags.model){
    if(deep){
      history.replaceState(null,'','#'+route.destination+'&layers='+Object.values(flags).map(Number).join(''));
      restore();dirty=true;
    }
    statusMsg('Turn on Simulated structures to start this flight.');return;
  }
  if(voyage)leaveVoyage(false);
  const ring=route.id==='rings';
  const sat=ring&&visitHost()===saturn;
  const current=sat&&hot.find(o=>o.o===saturn)?.p;
  const departure=current?.size?{view:globeView(getCam(),saturnFrame,saturnFrame.sun),p:{...current},w:W,h:H}:null;
  if(sat&&visit.ring&&!h.has('ring'))h.set('ring',visit.ring);
  haltFlight();stopMove();stopTour();setSpin(false);
  closeOptions();closeSearch();dismiss();showHover(null);
  clearTimeout(saveTimer);
  const modal=$('#voyage'),s=voyage={route,h,departure,deep,playing:false,dirty:true};
  $('#voyage-home').textContent=deep||sat?route.back:'Atlas';
  $('#voyage-close').setAttribute('aria-label','Return to '+$('#voyage-home').textContent);
  $('#voyage-title').textContent=route.name;
  $('#voyage-close').onclick=()=>leaveVoyage();
  $('#voyage-retry').onclick=()=>requestVoyage(route,h,deep);
  $('#voyage-loading').hidden=false;
  $('#voyage-loading span').textContent='Preparing '+route.name+'…';
  $('#voyage-retry').hidden=$('#voyage-hud').hidden=$('#voyage-view').hidden=true;
  modal.className='preparing';
  modal.oncancel=e=>{e.preventDefault();if(!e.cancelable||!s.escape?.())leaveVoyage()};
  modal.showModal();
  const modules=[needSurfaceScript('voyage',()=>typeof beginVoyage==='function'),
    needSurfaceScript(route.id,route.ready)];
  if(ring)modules.push(ringProfileRequest());
  // Fetch an explicitly linked landing in parallel. On a slow connection
  // the comet can still open, and failed requests can be retried in place.
  if(route.id==='comet'&&h.get('view')==='philae'){
    s.philaeRequest=needSurfaceScript('philae',()=>typeof makePhilaeReplay==='function')
      .then(()=>true,()=>false);
  }
  return Promise.all(modules).then(async()=>{
    if(voyage!==s)return;
    const step=route.prepare?.();
    if(step)await prepareVoyageTexture(()=>voyage===s,step);
    if(voyage===s)beginVoyage(s);
  }).catch(error=>{
    if(voyage===s){
      console.warn('Could not open '+route.name,error);
      voyageFailure(s);
    }
  });
}
function voyageFailure(s){
  s.playing=false;s.frame=null;
  $('#voyage').className='preparing';
  $('#voyage-view').hidden=$('#voyage-hud').hidden=true;
  $('#voyage-retry').hidden=$('#voyage-loading').hidden=false;
  $('#voyage-loading span').textContent='Flight unavailable. Check the connection and try again.';
}
function leaveVoyage(restoreView=true){
  const s=voyage;
  if(!s)return;
  voyage=null;
  clearTimeout(saveTimer);
  s.dispose?.();
  $('#voyage').close();
  dirty=true;lastHud=-1;
  if(!restoreView)return;
  if(s.deep){
    const target=s.route.id==='rings'&&s.target?'&ring='+s.target:'';
    history.replaceState(null,'','#'+(s.destination||s.route.destination)+target+'&layers='+Object.values(flags).map(Number).join(''));
    restore();resize();
  }else if(visitHost()===saturn&&s.target)readRing(s.target);
  resumeAtlasSurveys();
  save();canvas.focus({preventScroll:true});
}

'use strict';
// This registry and the close/retry controls are available even if a
// connection fails before the optional renderer arrives.
const voyageRoutes=[
  {id:'rings',name:'Saturn’s rings',kind:'Flight',en:'Dive into the ice · Cassini and Voyager 2',
    aliases:['Saturn rings','Ring flight','Cassini Division','Encke Gap','Fly through the rings'],
    back:'Saturn',destination:'visit=saturn',
    ready:()=>typeof createRingFlight==='function',create:s=>createRingFlight(s)}
];
let voyage=null;
function voyageLink(h){
  if(h.has('v')||h.has('visit')||h.has('m31')||h.has('course'))return;
  return voyageRoutes.find(route=>route.id===h.get('flight'));
}
function launchRings(){
  return requestVoyage(voyageRoutes[0],new URLSearchParams(visit.ring?'ring='+visit.ring:''));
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
  modal.oncancel=e=>{e.preventDefault();if(!s.escape?.())leaveVoyage()};
  modal.showModal();
  const modules=[needSurfaceScript('voyage',()=>typeof beginVoyage==='function'),
    needSurfaceScript(route.id,route.ready)];
  if(ring)modules.push(ringProfileRequest());
  return Promise.all(modules).then(()=>{
    if(voyage===s)beginVoyage(s);
  }).catch(()=>{
    if(voyage===s)voyageFailure(s);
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
    history.replaceState(null,'','#'+s.route.destination+target+'&layers='+Object.values(flags).map(Number).join(''));
    restore();resize();
  }else if(visitHost()===saturn&&s.target)readRing(s.target);
  resumeAtlasSurveys();
  save();canvas.focus({preventScroll:true});
}

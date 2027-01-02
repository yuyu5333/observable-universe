'use strict';
const search=$('#search'),detail=$('#detail'),matches=$('#matches'),options=$('#options'),manual=$('#manual');
const exploreButton=$('#explore');
let lastHud=-1,results=[],cursor=0,saveTimer,tourTimer,notice;
const held=new Set();
let cruise=0, pendingZoom=0, straight=false, pressedFlight=null;
let courseStop=null;
const flightControls=[[$('#inward'),-1,'Fly in','inward'],[$('#outward'),1,'Fly out','outward']];
function displayFlight(direction){
  if(cruise&&!direction)dirty=true;
  cruise=direction;
  if(!cruise)courseStop=null;
  const throat=visitHost()===wormhole;
  const aim=flightTarget(selected)||flightTarget(focus);
  const next=!pickedDestination()&&visitDestination();
  const inspect=inspectTarget();
  const parent=visitParent();
  for(const [button,d,name,svg] of flightControls){
    const on=cruise===d;
    button.setAttribute('aria-pressed',on);
    if(!on&&(pilot.free||d<0&&inspect)){
      const label=pilot.free?(d<0?'Forward':'Back'):'Inspect';
      button.querySelector('span').textContent=label;
      button.querySelector('i').innerHTML=icon(pilot.free?svg:'info');
      button.title=pilot.free?(d<0?'Fly forward · Hold W':'Fly backward · Hold S'):'Inspect '+inspect.name;
      button.setAttribute('aria-label',button.title.split(' · ')[0]);
      continue;
    }
    const subject=next&&d<0&&!on;
    if(subject&&voyageRoutes.includes(next)){
      button.querySelector('span').textContent=next.entry||'Dive in';
      button.querySelector('i').innerHTML=icon('inward');
      button.setAttribute('aria-label',next.action||'Fly into '+next.name);
      button.title='Fly into '+next.name;
      continue;
    }
    if(subject&&next===pointDescent){
      button.querySelector('span').textContent='Descend';
      button.querySelector('i').innerHTML=icon('inward');
      button.setAttribute('aria-label',next.name);
      button.title='Descend at the crosshair';
      continue;
    }
    const target=subject&&({'alpha-centauri-c':'Proxima','alpha-centauri-a':'Star A','proxima-b':'Proxima b',proxima:'Planets','galilean-moons':'Moons','galileo-regio':'Regio','sgr-a':'Sgr A*',cupola:'Cupola',moonwalk:'Land'})[next.id];
    if(!on&&d>0&&parent){
      const short={'galactic-center':'Center','alpha-centauri':'Trio','alpha-centauri-ab':'Pair',
        'alpha-centauri-c':'Star C',proxima:'Planets','galilean-moons':'Moons',satellites:'Orbits'};
      button.querySelector('span').textContent=short[parent.id]||parent.name;
      button.querySelector('i').innerHTML=icon(svg);
      button.title='Return to '+parent.name;
      button.setAttribute('aria-label',button.title);
      continue;
    }
    button.querySelector('span').textContent=on?'Pause':throat&&d<0?'Cross throat':subject?target||next.name:name;
    if(subject)button.setAttribute('aria-label','Approach '+next.name);
    else button.removeAttribute('aria-label');
    button.querySelector('i').innerHTML=icon(on?'pause':svg);
    button.title=on?'Pause flight':subject?'Approach '+next.name:
      throat&&d<0?'Cross to the other simulated sky · Hold W':visitHost()&&!visit.observation&&d<0?'Magnify the view · Hold W':
      m31.active?(d<0?'Fly into M31 · Hold W':'Fly back toward the Local Group · Hold S'):
      d<0?'Fly toward '+(aim?.name||'the Sun')+' · Hold W':'Fly toward the horizon · Hold S';
  }
  updatePilot();
}
function haltFlight({keepOrbit=false}={}){
  if(visit.playing&&!(keepOrbit&&visit.leo))setVisitPlaying(false);
  queueAfterSurvey();
  if(journey.active)endJourney();
  if(cruise)displayFlight(0);
  if(pressedFlight){pressedFlight.button.classList.remove('flying');pressedFlight=null}
  if(pendingZoom||held.size)dirty=true;
  pendingZoom=0;held.clear();straight=false;
}
function beginFlight(direction=-1,free=false){
  stopTour();setSpin(false);stopMove();
  const aim=!m31.active&&!free&&direction<0&&flightTarget(selected);
  if(aim&&focus!==aim){
    focus=aim;
    resetVisit(visitHosts[aim.id]?.includes(aim.id)?aim.id:'');
  }
  if(selected)dismiss();
}
function flyDistance(delta,free=pilot.free){
  if(!free&&delta<0&&flags.model&&visitHost()===saturn&&visit.mag>=visitLimit()){
    launchRings();return true;
  }
  const crossing=visitHost()===wormhole&&(delta<0||visit.time>0);
  const moved=crossing?traverseThroat(delta):m31.active?m31Step(delta,free):
    free?advanceStraight(delta):magnifyVisit(delta)??advanceFlight(delta);
  if(!moved&&cruise){
    if(pilot.free)statusMsg('Flight limit · Turn around or reverse');
    displayFlight(0);save();
  }
  if(moved)save();
  return moved;
}
for(const [button,d] of flightControls)button.onclick=()=>{
  const pause=cruise===d;
  const aim=d<0&&!pause&&pickedDestination();
  // At close range a new selection can already be inside its own
  // framing radius. Back out and transfer instead of inspecting the old one.
  if(aim&&fieldRadius()<=approachLimit(aim)*1.05)return approach(aim,true);
  if(!pause&&d<0&&inspectTarget())return selectObject(focus);
  const parent=d>0&&!pause&&visitParent();
  if(parent&&!nucleusOf(parent)){openVisit(parent.id);return}
  const next=d<0&&!pause&&!aim&&visitDestination();
  if(voyageRoutes.includes(next)){requestVoyage(next);return}
  if(next&&!blackHoles.includes(next)){openVisit(next.id);return}
  if(d<0&&!pause&&!aim&&visitHost()&&visit.mag>=visitLimit()&&!visit.observation){
    statusMsg('Maximum magnification · Fly out to return');return;
  }
  haltFlight({keepOrbit:true});beginFlight(d,pilot.free);
  if(!pause){
    courseStop=planArrival(d);
    if(!pilot.free&&((d<0&&fieldRadius()<=(m31.active?m31Limit():INNER_LIMIT)*1.000001)||(d>0&&fieldRadius()>=horizon*.999999))){
      statusMsg(d<0?'At the inner limit · Fly out to return':'At the outer limit · Fly in to return');
    }else displayFlight(d);
  }
  if(pilot.free)canvas.focus({preventScroll:true});
  save();
};

const formatRadius=s=>{
  const [n,unit]=s<1?[s/AU,'AU']:s>=1e9?[s/1e9,'B ly']:s>=1e6?[s/1e6,'M ly']:[s,'ly'];
  return n.toLocaleString('en-US',{maximumSignificantDigits:3})+' '+unit;
};
function updateHud(i){
  const s=fieldRadius(),au=s/AU;
  updatePilot();
  solarHud();
  journeyLength(s);
  const tracking=focus&&detailPower()>1.45&&guideWeight(focus,s)>.46;
  const approachCloud=tracking&&isCloud(focus)&&s>=localRadii[focus.id]*4.5;
  const closeUp=tracking&&!approachCloud;
  const cloud=closeUp&&isCloud(focus);
  const observed=cloud&&window.MAGELLANIC;
  variablesHud(observed?focus:null);
  let {en,name,source}=stages[i];
  const local=visitHud();
  if(local){
    ({name,en,source}=local);
  }else if(approachCloud){
    ({en,name,source}=stages[3]);
  }else if(cloud){
    name=W>1030?focus.en:focus.name;
    en=observed?(flags.model?'OGLE · Simulated depth':'OGLE · Shared distance'):
      (surveys.loaded?'OGLE unavailable':'Loading OGLE…');
    source=distance(focus);
  }else if(closeUp&&focus.survey){
    const o=focus,star=o.survey==='HYG';
    name=o.name;
    en=o.survey+(flags.model?(star?' · Simulated star':' · Simulated view'):' · Catalog position');
    source=(star?'':'≈ ')+distance(o);
  }else if(closeUp){
    name=focus.name;en=focus.kind+(flags.model?'  ·  ILLUSTRATION':'');source=distance(focus);
  }else if(au>40&&au<=180){
    name='Kuiper Belt';en='Beyond Neptune';source='Illustration';
  }else if(au>180&&au<1900){
    name='Outer Solar System';en='Scattered disk';source='Illustration';
  }else if(au>=1900&&s<1.65){
    name='Oort Cloud';en='Hypothetical comet reservoir';source='Illustration';
  }else if(s>=1.65&&s<540){
    ({en,name,source}=stages[1]);
  }else if(s>=540&&s<12400){
    name='Orion Arm';en='Inside the Milky Way';source='Illustration';
  }else if(s>=12400&&s<220000){
    ({en,name,source}=stages[2]);
  }else if(s>1.6e9&&s<10e9){
    name='Cosmic Web';en=flags.model?'Simulated filaments':'Beyond the local survey';source='Illustration';
  }else if(i===6&&flags.model){
    en='Simulated web';source='Catalog landmarks';
  }
  if(!flags.model&&source==='Illustration')source='Landmarks only';
  if(name==='Milky Way'&&flags.model&&W<=660)en='Illustrated galaxy';
  $('#cursor').style.left=clamp(rulerPosition()/6)*100+'%';
  const label=closeUp?source:'View radius ≈ '+formatRadius(s);
  const hash=[i,name,label,source,en,local?.note].join('|');
  if(hash===lastHud)return;
  lastHud=hash;
  $('#english').textContent=en.toUpperCase();
  $('#english').setAttribute('data-evidence',!!local||i===6);
  $('#current').textContent=name;
  const surveyNote=closeUp&&focus.survey&&(focus.morph||focus.spectrum||focus.identity);
  $('#metric').innerHTML=label+'<span>'+(local?.note||surveyNote||(observed?'Observed positions':closeUp?stages[focus.stage].name:source))+'</span>';
  $('#back').hidden=!closeUp;
  $$('#stops button').forEach((el,j)=>el.setAttribute('aria-current',clamp(round(rulerPosition()),0,6)===j));
}
const baseState=()=>({yaw:0,pitch:0,orbit:0,zoom:1,shift:[0,0,0]});
const orbitHash=()=>abs(state.orbit)>.0000005?'&orbit='+Number(state.orbit.toFixed(6)):'';
function readOrbit(h){
  const n=Number(h.get('orbit'));
  return Number.isFinite(n)?shortAngle(n):0;
}
function save(){
  if(voyage){voyage.save?.();return}
  if(!atlasStarted)return;
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>{
    if(homeMotion&&!location.hash)return; // A fresh landing URL should reopen in motion.
    if(visit.walk?.lifting||visit.walk?.retryPosition||visit.walk?.restoring||visit.loadingWalk)return;
    if(journey.active&&landingRoute(journey.route)){
      if(journey.chart)return;
      const destination=journey.route==='moon'?'&site='+journey.landing.key:
        journey.route==='mars'?phobosStudyHash(journey.study):flightDestinationHash(journey.legs.zone);
      const hash='#flight='+journey.route+'&t='+Number(journey.time.toFixed(3))+'&play=0'+
        destination+'&orbit='+Number(journey.launch.orbit.toFixed(6))+'&layers='+Object.values(flags).map(Number).join('');
      try{history.replaceState(null,'',hash)}catch{}
      return;
    }
    if(visit.walk?.reel){
      try{history.replaceState(null,'','#'+skyReelHash(visit.walk))}catch{}
      return;
    }
    // At a distant target, rounding the log radius and pan independently
    // would move a paused camera sideways when a shared URL reopens.
    const nums=[level,state.yaw%TAU,state.pitch%TAU,state.zoom,...state.shift]
      .map((x,i)=>pilot.free||focus&&(i!==1&&i!==2||focus===earth&&visit.body==='moon')?+x.toPrecision(14):+x.toFixed(5));
    const hash=m31.active?m31Hash():'v='+nums.join(',')+orbitHash()+'&layers='+Object.values(flags).map(Number).join('')+(selected?'&id='+selected.id:'')+(focus?'&near='+focus.id:'')+variableHash()+visitHash()+pilotHash();
    try{history.replaceState(null,'','#'+hash+walkHash())}catch{}
  },200);
}
function restore(){
  const h=visitParams(),n=(h.get('v')||'').split(',').map(Number);
  resetPilot();setRate(1);
  if(m31.active)m31Frame(false);
  variableType=['cep','rr'].includes(h.get('type'))?h.get('type'):'all';
  const layers=h.get('layers')||'1111';
  if(/^[01]{4}$/.test(layers))Object.keys(flags).forEach((k,i)=>$('#'+k).checked=flags[k]=layers[i]==='1');
  spinning=homeMotion=false;
  $('#spin').setAttribute('aria-pressed',false);
  resetVisit();
  if(restoreVisit(h))return;
  if(h.has('m31')&&M31_COUNT){
    restoreM31(h);return;
  }
  if(n.length!==7||!n.every(Number.isFinite)){
    level=goal=2;state={...baseState(),...openingPose};
    focus=selected=null;detail.hidden=true;
    spinning=homeMotion=!location.hash&&!still;
    $('#spin').setAttribute('aria-pressed',spinning);
    return;
  }
  {
    level=goal=clamp(n[0],levelAt(INNER_LIMIT),levelAt(OUTER_LIMIT));
    state={yaw:n[1]%TAU,pitch:n[2]%TAU,orbit:readOrbit(h),zoom:clamp(n[3],.45,200),shift:n.slice(4).map(v=>abs(v)<1e25?v:0)};
    const span=fieldRadius();
    if(span<INNER_LIMIT||span>OUTER_LIMIT){
      const r=clamp(span,INNER_LIMIT,OUTER_LIMIT);
      state.zoom=scaleAt(level)/r;
    }
    focus=byId(h.get('near'))||null;
    if(focus&&(stages.includes(focus)||shells.includes(focus)||focus.host))focus=null;
    if(focus===wormhole&&!flags.model)focus=null;
    // Links from the original EHT viewer used the host's framing for
    // both destinations. Its full lens now lives one flight farther in.
    const lens=nucleusOf(focus);
    if(lens&&h.get('body')===lens.id&&abs(detailPower()/closeZoom(focus)-1)<1e-10)
      state.zoom=scaleAt(level)*arrivalZoom(focus,lens.id)/scales[focus.stage];
    if(visitHosts[focus?.id])resetVisit(visitHosts[focus.id].includes(h.get('body'))?h.get('body'):focus.id,Number(h.get('phase')),h);
    if(h.get('view')==='cupola'&&!h.has('id'))stepInside(h);
    if(h.get('view')==='surface'&&!h.has('id'))landAtSite(h);
    const sel=byId(h.get('id'));
    selected=null;detail.hidden=true;
    if(sel)showDetail(sel);
    readPilot(h);
  }
}
function setImmersive(on){
  immersive=on;dirty=true;
  closeSearch();closeOptions();showHover(null);
  $('main').classList.toggle('immersive',on);
  $('#reveal').hidden=!on;
  resize();
}
$('#hide-ui').onclick=()=>setImmersive(true);
$('#reveal').onclick=()=>setImmersive(false);
function statusMsg(s,duration=1800){
  clearTimeout(notice);$('#status').hidden=false;$('#status').textContent=s;
  notice=setTimeout(()=>$('#status').hidden=true,duration);
}
function dismiss(){
  selected=null;detail.hidden=true;dirty=true;save();
}
function showHover(o){
  if(hover!==o){hover=o;dirty=true;canvas.classList.toggle('over',!!o)}
  const t=$('#tooltip'),pt=hot.find(h=>h.o===o)?.p||(m31.active&&o&&m31.point?.o===o?m31.point.p:surveyHover(o));
  t.hidden=!pt||o===selected||!!visit.leo&&o===orbiter(visit.body);
  if(t.hidden)return;
  t.innerHTML=o.name+'<span>'+o.kind+' · '+distance(o)+'</span>';
  t.style.left=clamp(pt.x+15,10,W-t.offsetWidth-10)+'px';
  t.style.top=clamp(pt.y-t.offsetHeight-17,8,H-t.offsetHeight-10)+'px';
}
function showDetail(o){
  selected=o;showHover(null);dirty=true;
  const scale=stages.includes(o), shell=shells.includes(o);
  const label=o.survey==='2MRS'?'Estimated distance':o===orbitGroup?'Coverage':orbiter(o.id)?'Mean period':scale?'Scale':o===wormhole?'Location':o.host==='moon'?'Lunar coordinates':
    o.host==='mars'||galileanSite(o.id)?'Feature center':o===redSpot?'2015 map position':
    o===tripleTransit?'Event':o===galileanSystem?'Coverage':galileans.includes(o)?'Semimajor axis':
    o===moon?'Mean distance from Earth':o.au!==undefined?'Mean solar distance':
    o.z||shell?'Comoving distance':'Distance from Earth';
  detail.innerHTML='<div class="category">'+o.kind+'</div><button aria-label="Close details" class="close">'+icon('close')+'</button><h2>'+o.name+'</h2><div class="sub">'+o.en+'</div><div class="measure">'+label+'<b>'+distance(o)+'</b></div>'+(o.z?'<div class="measure">Redshift z<b>'+o.z+'</b></div>':'')+'<p>'+o.desc+'</p><button class="fly"></button>';
  if(o.survey)detail.innerHTML+=sourceDetails(o);
  detail.hidden=false;detail.scrollTop=0;
  $('.close').onclick=dismiss;
  if(o===moon||o===earth)lunarDetails(o);
  if(isEarthOrbit(o.id))orbitDetails(o);
  if(o===mercury||o===bodies[0]||o===jupiter||o===redSpot){
    const notes=document.createElement('section');
    notes.innerHTML=$('#'+(o===redSpot?'jupiter':o.id)+'-evidence').innerHTML;
    detail.append(notes);
  }
  if(o===mars||o.host==='mars')marsDetails(o);
  if(o===tripleTransit||o===galileanSystem||galileanBody(o.id))galileanDetails(o);
  if(o===saturn)saturnDetails();
  if(o.host==='moon')landingDetails(o);
  if(o===proxima||o.host===proxima.id)proximaDetails(o);
  const system=multipleStars[o.host||o.id];
  if(system)binaryDetails(o,system);
  gravityDetails(o);
  const fly=$('.fly');
  const inView=abs(goal-o.stage)<.01;
  fly.innerHTML=icon('locate')+(o===moon?'Fly to Moon':o===M31?'Enter Andromeda':scale&&inView||shell?'About the data':scale?'Explore '+o.name:focus===o?'Return to overview':system&&!o.host?'Explore system':'Fly closer');
  if(blackHoles.includes(o))fly.innerHTML=icon('locate')+(flags.model?'Explore 3D model':'View EHT image');
  if(o===proxima&&focus!==o)fly.innerHTML=icon('locate')+'Explore planets';
  if(o.host==='moon')fly.innerHTML=icon('locate')+'View landing site';
  if(o.host==='mars')fly.innerHTML=icon('locate')+'Center on '+o.short;
  if(o===redSpot)fly.innerHTML=icon('locate')+'Center on storm';
  if(galileanSite(o.id))fly.innerHTML=icon('locate')+'Center on '+o.name;
  if(o===galileanSystem)fly.innerHTML=icon('locate')+'View the orbits';
  if(isEarthOrbit(o.id))fly.innerHTML=icon('locate')+(o===orbitGroup?'View all orbits':'Follow '+o.name);
  if(o===tripleTransit)fly.innerHTML=icon('locate')+'Return to Earth view';
  fly.onclick=()=>{
    if(shell||scale&&inView){openManual(true);return}
    if(o.survey&&focus!==o&&fieldRadius()>approachLimit(o)*1.05&&!still){
      $('#inward').onclick();return;
    }
    if(o===M31){approach(o,true);return}
    if(scale||focus===o){go(o.stage);return}
    approach(o,true);
  };
  save();
}
function travel(s,i,ms=720){
  if(anim?.enterCupola)stopMove();
  resetPilot();
  haltFlight();
  const start=performance.now();
  anim={s,from:state,i,level,start,ms:still?0:ms};goal=i;dirty=true;
}
function approach(o,near){
  if(m31.active)leaveM31();
  if(o.host||o===wormhole||near&&(solarBody(o)||o===proxima||multipleStars[o.id])){openVisit(o.id);return}
  resetVisit();
  if(o===M31&&near){quickAndromeda();return}
  const i=o.stage;
  const c=getCam();
  const dest={...state};
  if(near&&isCloud(o))Object.assign(dest,cloudPose(o));
  dest.shift=mul(add(worldPosition(o),targetAt(scales[i]),-1),1/scales[i]);
  dest.zoom=near?closeZoom(o):1.15;
  focus=near?o:null;
  const end=scales[i]/dest.zoom;
  if(near&&o.survey){
    dest.shift=mul(add(worldPosition(o),targetAt(end),-1),1/end);
    dest.zoom=1;
  }
  travel(dest,near&&o.survey?levelAt(end):i,1120+abs(level-i)*185);
  if(o!==M31)planGroupLeg(c,worldPosition(o),end);
  if(near)dismiss();else showDetail(o);
}
function selectObject(o,fromSearch=false){
  if(voyageSearch.includes(o)){
    if(!o.link)return requestVoyage(o);
    const params=new URLSearchParams(o.link);
    return requestVoyage(voyageLink(params),params);
  }
  resetPilot();
  haltFlight({keepOrbit:fromSearch&&isEarthOrbit(o.id)});
  stopMove();stopTour();setSpin(false);closeSearch();closeOptions();showHover(null);
  if(o===lunarAtlas||o.atlasFeature){openMoonAtlas(o.atlasFeature?.id);return}
  if(o===M31&&waitForM31(()=>selectObject(o,fromSearch)))return;
  if(typeof o.source==='number'||o.planet!==undefined){
    if(!m31.active){m31Frame(true);state={...baseState(),...M31_POSE};focus=null;m31SetRadius(M31_DISK)}
    if(fromSearch){m31Go(o.source===M31_ANCHOR||o.source>=M31_W?460:2100,o.source);return}
    m31Details(o);return;
  }
  if(m31.active){
    if(o===M31){m31Go(M31_DISK,M31_ANCHOR,-1,M31_POSE);return}
    m31Go(M31_OUT,m31.source,-1,null,()=>selectObject(o,fromSearch));return;
  }
  if(stages.includes(o)||shells.includes(o)){
    if(fromSearch){go(o.stage);focus=null}
    showDetail(o);
  }else if(fromSearch)approach(o,solarBody(o)||o===proxima||!!multipleStars[o.id]);
  else showDetail(o);
}
function go(i,automatic=false,reset=false){
  if(m31.active){
    if(reset){m31Go(M31_DISK,M31_ANCHOR,-1,M31_POSE);return}
    m31Go(M31_OUT,m31.source,-1,null,()=>go(i,automatic));return;
  }
  if(!automatic){stopTour();setSpin(false)}
  // Keep the projected surface on the way out. The camera may cross the
  // orbit view without stopping there when a distant bookmark was chosen.
  const retreat=focus&&(i===focus.stage||solarBody(focus))&&detailPower()>1;
  const c=getCam(),origin=journeyOrigin(c);
  const viaGroup=i===2&&(focus?.stage===3||selected?.stage===3);
  if(!retreat)focus=null;
  dismiss();showHover(null);closeSearch();closeOptions();
  const dest=baseState();
  if(!reset){dest.yaw=state.yaw;dest.pitch=state.pitch;dest.orbit=state.orbit}
  // A bookmark chosen during the opening orbit should not land on an
  // edge-on Solar System. Manual flight and hand-picked poses stay free.
  const frame=!reset&&((atOpeningPose()&&(i===0||i===3))||(retreat&&solarBody(focus)&&i===0));
  if(frame)Object.assign(dest,i===3?groupPose:{yaw:0,pitch:.22,orbit:0});
  const steps=abs(level-i);
  const turn=frame?1250+590*abs(shortAngle(dest.orbit-state.orbit)):0;
  const ms=automatic?(i===0?2850:i===1?8900:4650):max(680+steps*372,turn);
  travel(dest,i,ms);anim.retreat=retreat;
  anim.origin=origin;
  if(retreat&&visit.mag>1)anim.magnify={start:visit.mag,end:1};
  if(viaGroup)planGroupLeg(c,galacticCenter,scales[2]);
  if(retreat&&i===3&&focus!==M31)planGroupLeg(c,groupCenter,scales[3]);
  if(retreat&&focus.survey)planGroupLeg(c,targetAt(scales[i]),scales[i]);
  if(retreat&&focus===M31){
    const residual=add(targetAt(origin.r),m31ApproachPoint(origin.r),-1);
    origin.offset=add(origin.offset,residual,1/origin.r);
    anim.fromM31=true;
  }
}
function stopMove(){
  if(anim?.enterCupola)$('#iss-inbound').hidden=true;
  m31.motion=null;anim=null;goal=level;showHover(null);dirty=true;
}
function stopTour(){
  clearTimeout(tourTimer);touring=false;
  $('#tour').setAttribute('aria-pressed','false');$('#tour span').textContent='Start tour';$('#tour i').innerHTML=icon('play');
}
function setSpin(on){
  if(on)resetPilot();
  spinning=on;
  homeMotion=on&&!m31.active&&!focus&&abs(level-2)<.02&&abs(dot(getCam().back,galacticPole))>.6;
  $('#spin').setAttribute('aria-pressed',on);dirty=true;save();
}
function tourStep(i){
  if(!touring)return;
  if(i>6){stopTour();setSpin(false);return}
  go(i,true);
  tourTimer=setTimeout(()=>tourStep(i+1),still?4000:(i===0?4600:i===1?10600:6500));
}
$('#tour').onclick=()=>{
  if(touring){stopMove();stopTour();setSpin(false);return}
  setSpin(false);
  touring=true;$('#tour').setAttribute('aria-pressed','true');$('#tour span').textContent='Stop tour';$('#tour i').innerHTML=icon('pause');
  tourStep(0);
};
$('#spin').onclick=()=>{haltFlight({keepOrbit:true});stopMove();stopTour();setSpin(!spinning)};
$('#back').onclick=()=>go(focus?.stage??active());
$('#reset').onclick=()=>go(focus?.stage??active(),false,true);
function flyHome(){
  if(m31.active){m31Go(M31_OUT,m31.source,-1,null,flyHome);return}
  go(2);
  const {s,from,origin}=anim;
  anim.home=true;
  Object.assign(s,openingPose);
  if(!atOpeningPose())s.orbit=0;
  const turn=max(...['yaw','pitch','orbit'].map(k=>abs(shortAngle(s[k]-from[k]))));
  const travel=abs(Math.log(origin.r/scales[2]));
  if(!still)anim.ms=max(anim.ms,940+530*turn,min(6200,860+205*travel));
}
$('.brand').onclick=()=>{
  canvas.focus({preventScroll:true});
  flyHome();
};
$('#info').onclick=()=>{
  if(m31.active){m31ShowInfo();return}
  if(visitHost()===earth&&siteById(visit.body)){selectObject(siteById(visit.body));return}
  if(visitHost()===jupiter&&galileanSite(visit.body)){selectObject(byId(visit.body));return}
  if(visitHost()&&byId(visit.body)?.host===focus.id){selectObject(byId(visit.body));return}
  if(focus){selectObject(focus);return}
  const stage=stages.find(s=>s.name===$('#current').textContent);
  if(stage)selectObject(stage);else openManual(true);
};
function zoom(n){
  if(!n||visit.walk||visit.loadingWalk)return;
  if(visit.cupola){cupolaZoom(n);return}
  queueAfterSurvey();
  if(journey.active||cruise||pressedFlight||held.has('w')||held.has('s'))haltFlight({keepOrbit:true});
  if(anim||m31.motion||touring||spinning||selected)beginFlight(n);
  showHover(null);
  if(n*pendingZoom<0)pendingZoom=0;
  pendingZoom+=n;
  if(still){flyDistance(pendingZoom);pendingZoom=0}
}
for(const [button,d] of [[$('#plus'),-1],[$('#minus'),1]]){
  button.onpointerdown=e=>{
    if(e.button!==0)return;
    haltFlight({keepOrbit:true});beginFlight(d);
    button.setPointerCapture(e.pointerId);button.classList.add('flying');
    pressedFlight={button,d,id:e.pointerId,moved:0};
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
    if(pressedFlight?.id!==e.pointerId)return;
    const {moved}=pressedFlight;
    pressedFlight=null;button.classList.remove('flying');dirty=true;
    if(e.type==='pointerup'&&moved<.27)zoom(d*(.54-moved));
    save();
  };
  button.onclick=e=>{if(e.detail===0)zoom(d*.54)};
}
$('main').addEventListener('wheel',e=>{
  if(visit.walk||visit.loadingWalk)return;
  if(journey.chart){e.preventDefault();return}
  if(e.target.closest('.panel,header,nav'))return;
  e.preventDefault();zoom(clamp(e.deltaY*(e.deltaMode===1?.095:e.ctrlKey?.021:.0045),-.81,.81));
},{passive:false});
function closeSearch(){
  const shown=!matches.hidden;
  matches.hidden=true;search.setAttribute('aria-expanded','false');search.removeAttribute('aria-activedescendant');search.blur();
  exploreButton.hidden=false;exploreButton.setAttribute('aria-expanded','false');
  search.value='';$('#clear').hidden=true;$('kbd').hidden=false;
  if(shown)solarHud();
}
function closeOptions(){options.hidden=true;$('#layers').setAttribute('aria-expanded','false')}
document.addEventListener('pointerdown',e=>{
  if(pilot.open&&!e.target.closest('#pilot,#pilot-toggle'))pilotPanel(false);
  if(!e.target.closest('#finder'))closeSearch();
  if(!e.target.closest('#options,#layers'))closeOptions();
});
const simplify=s=>s.toLowerCase().replace(/[\s'’\-−·]/g,'');
const featured=['moon','sgr-a','wormhole','sirius','alpha-centauri','moonwalk','jezero','proxima-landing','satellites','cupola','earthrise','lunar-atlas','lunar-eclipse','triple-transit','m87-star',
  'andromeda','scale-6','earth','great-red-spot','mars','saturn','scale-2','lmc','smc','virgo','gn-z11','cmb'];
function suggestedObjects(){
  const standard=featured.map(byId);
  if(flags.model)standard.splice(3,0,...voyageRoutes);
  if(visitHost()!==earth)return standard;
  const local=visit.leo?[...orbiters,orbitGroup,earth]:[moon,orbitGroup];
  return [...new Set([...local,...standard])];
}
function searchSymbol(o){
  if(voyageSearch.includes(o))return icon('play');
  if(isSkyReplay(o.id))return icon('dawn');
  if(o===walkEntry||o===roverEntry||expeditionNames.includes(o.id))return icon('walk');
  if(o===phobosVisit)return icon('orbit');
  if(o===cupolaEntry)return icon('dawn');
  if(isEarthOrbit(o.id))return icon('satellite');
  const glyph=o===tripleTransit?'transit':o===redSpot||o===jupiter?'storm':
    o===moon||o===lunarAtlas||o.atlasFeature?'moon':o===wormhole?'throat':blackHoles.includes(o)?'shadow':
    multipleStars[o.id]?.outer?'triple':multipleStars[o.id]?'binary':'';
  return glyph?'<i aria-hidden="true" class="preview '+glyph+'"></i>':icon('locate');
}
function listMatches(){
  if(search.value)resumeAtlasSurveys();
  haltFlight({keepOrbit:true});stopTour();stopMove();setSpin(false);
  closeOptions();const q=simplify(search.value);
  solarPicker($('#solar-picker'),!q&&solarRegion());
  const rating=o=>simplify(o.name)===q?-1:Math.min(...[o.name,o.en,o.id,...(o.aliases||[]),o.kind].map(v=>{
    const str=simplify(v);return str===q?0:str.startsWith(q)?1:str.includes(q)?2:3;
  }));
  results=q?catalog.concat(flags.model?voyageSearch:[]).filter(o=>rating(o)<3).sort((a,b)=>rating(a)-rating(b)):suggestedObjects();
  if(q){
    const survey=m31Search(q);
    results.push(...searchSources(search.value));
    // HST names both the telescope and a field in Andromeda.
    const exact=results[0]&&rating(results[0])<=0;
    results=exact?results.concat(survey):survey.concat(results);
    results=addLunarMatches(results,search.value,exact);
  }
  cursor=0;matches.hidden=false;search.setAttribute('aria-expanded','true');
  exploreButton.hidden=!!q;exploreButton.setAttribute('aria-expanded','true');
  solarHud();
  $('#caption').textContent=q?results.length+' result'+(results.length===1?'':'s'):'Explore destinations';
  $('#clear').hidden=!q;$('kbd').hidden=!!q;
  $('#results').replaceChildren();
  if(!results.length)$('#results').innerHTML='<p>No matches. Try Saturn, M31 or GN-z11.</p>';
  results.forEach((o,i)=>{
    const button=document.createElement('button');button.id='match-'+i;
    button.setAttribute('role','option');
    const kind=multipleStars[o.id]?.outer?'Triple system':multipleStars[o.id]?'Binary system':o.kind;
    button.innerHTML=searchSymbol(o)+'<span>'+o.name+'<small>'+o.en+'</small></span><small class="kind">'+kind+'</small>';
    button.onclick=()=>selectObject(o,true);
    button.onpointermove=()=>highlight(i);
    $('#results').append(button);
  });
  matches.scrollTop=0;highlight(0);
}
function highlight(n){
  if(!results.length){search.removeAttribute('aria-activedescendant');return}
  cursor=(n+results.length)%results.length;
  $$('#results button').forEach((el,i)=>el.setAttribute('aria-selected',i===cursor));
  search.setAttribute('aria-activedescendant','match-'+cursor);
}
search.onfocus=search.oninput=listMatches;
// Touch users can browse without a software keyboard covering the list.
// Keyboard activation hands navigation to the existing combobox.
exploreButton.onclick=e=>{
  if(!matches.hidden)closeSearch();
  else if(e.detail===0)search.focus();
  else listMatches();
};
exploreButton.onkeydown=e=>{
  if(e.key==='Tab'||e.key==='Escape'){
    if(!matches.hidden){e.stopPropagation();closeSearch()}
  }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();e.stopPropagation();search.focus();
  }
};
search.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'||e.key==='Tab'){closeSearch();return}
  if(e.key==='Enter'&&results[cursor]){e.preventDefault();selectObject(results[cursor],true)}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();highlight(cursor+(e.key==='ArrowDown'?1:-1));$('#match-'+cursor)?.scrollIntoView({block:'nearest'});
  }
};
$('#clear').onclick=()=>{search.value='';search.focus();listMatches()};
$('#layers').onclick=()=>{
  if(journey.active)endJourney();
  if(homeMotion)setSpin(false);
  options.hidden=!options.hidden;$('#layers').setAttribute('aria-expanded',!options.hidden);
};
Object.keys(flags).forEach(k=>$('#'+k).onchange=e=>{
  if(k==='model'&&!e.target.checked&&visit.playing&&!visit.leo)setVisitPlaying(false);
  if(k==='model'&&!e.target.checked&&gravity[visitHost()?.id]){
    if(focus===wormhole)go(2);else setObservation(true);
  }
  if(k==='model'&&m31.active){
    haltFlight();stopMove();dismiss();m31.planet=-1;
    if(!e.target.checked&&fieldRadius()<m31Sys().span)m31SetRadius(m31Sys().span);
  }
  flags[k]=e.target.checked;if(k==='stars')background();lastHud=-1;dirty=true;save();
});
function openManual(src){
  closeOptions();closeSearch();stopTour();setSpin(false);
  haltFlight();stopMove();
  if(!manual.open)manual.showModal();
  $('#controlsPane').hidden=src;$('#sourcesPane').hidden=!src;
  $('#controlsTab').classList.toggle('active',!src);$('#sourcesTab').classList.toggle('active',src);
  $(src?'#sourcesPane':'#controlsPane').scrollTop=0;
}
$('#controlsTab').onclick=$('#help').onclick=()=>openManual(false);
$('#sourcesTab').onclick=$('#about').onclick=()=>openManual(true);
$('#dismiss').onclick=()=>manual.close();
manual.onclick=e=>{if(e.target===manual){const r=manual.getBoundingClientRect();if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)manual.close()}};
$$('a').forEach(a=>{a.target='_blank';a.rel='noreferrer noopener'});
$('#full').onclick=async()=>{
  try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}
  catch{statusMsg('Full screen is unavailable in this window.')}
};
document.onfullscreenchange=()=>{
  dirty=true;
  $('#full i').innerHTML=icon(document.fullscreenElement?'shrink':'full');
  $('#full').title=document.fullscreenElement?'Exit full screen':'Full screen';
  $('#full').setAttribute('aria-label',$('#full').title);
};
const ruler=$('#ruler');
for(let i=1;i<120;i++){
  const tick=document.createElement('span');tick.style.left=i/120*100+'%';$('#tickmarks').append(tick);
}
stages.forEach((s,i)=>{
  const b=document.createElement('button');
  const short=['Solar','Stars','Milky Way','Group','Galaxies','Web','Universe'][i];
  b.innerHTML='<span>'+s.name+'</span><span class="brief">'+short+'</span>';
  b.setAttribute('aria-label',s.name);
  b.style.left=i/6*100+'%';b.title=s.name+'  '+(i+1);
  b.onclick=()=>go(i);$('#stops').append(b);
});
let scrub=null;
function readScale(e){
  const b=ruler.getBoundingClientRect();return clamp((e.clientX-b.x)/b.width)*6;
}
ruler.onpointerdown=e=>{
  if(e.button!==0)return;
  resetPilot();
  haltFlight();
  scrub={x:e.clientX,id:e.pointerId,drag:false};
  if(!e.target.closest('button'))ruler.setPointerCapture(e.pointerId);
};
ruler.onpointermove=e=>{
  if(!scrub||scrub.id!==e.pointerId)return;
  if(abs(e.clientX-scrub.x)>4||scrub.drag){
    if(!scrub.drag){ruler.setPointerCapture(e.pointerId);stopMove();stopTour();setSpin(false);dismiss();focus=null;state={...state,zoom:1,shift:[0,0,0]}}
    scrub.drag=true;level=goal=readScale(e);dirty=true;
  }
};
ruler.onpointerup=e=>{
  if(scrub?.drag){level=goal=readScale(e);dirty=true;save()}
  else if(scrub&&!e.target.closest('button'))go(readScale(e));
  scrub=null;
};
ruler.onpointercancel=()=>scrub=null;
window.addEventListener('pointerup',()=>scrub=null);
const pointers=new Map();
let start=null,lastPinch=0;
const pinch=()=>{const [a,b]=[...pointers.values()];return hypot(a.x-b.x,a.y-b.y)};
function pick(x,y,aim=false){
  let hit=null,near=Infinity;
  for(const {p,o,box} of hot){
    if(box){
      if(aim)continue;
      if(abs(p.x-x)<=box.w&&abs(p.y-y)<=box.h)return o;
      continue;
    }
    const d=hypot(p.x-x,p.y-y);
    if(d<near&&d<max(aim?8:mobile()?19:11,(p.size||0)+(aim?0:4))){hit=o;near=d}
  }
  return hit||(m31.active?m31Pick(x,y):surveyPick(x,y,aim?8:undefined));
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(e.button!==0&&e.button!==2)return;
  if(journey.active&&journey.route==='proxima'&&flightChartDown(e))return;
  const target=visitHost()===earth&&pick(e.clientX,e.clientY);
  const spacecraft=orbiter(target?.id);
  if(!pilot.free)haltFlight({keepOrbit:true});
  stopTour();setSpin(false);stopMove();
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  const p={x:e.clientX,y:e.clientY};
  pointers.set(e.pointerId,p);
  if(pointers.size===1){
    const pan=e.shiftKey||e.button===2;
    start={...p,moved:false,pan,spacecraft,divider:!pan&&opalGrab(p.x,p.y)};
  }
  if(pointers.size===2){start.moved=true;start.divider=null;lastPinch=pinch()}
};
canvas.onpointermove=e=>{
  if(journey.chart){flightChartMove(e);return}
  const prev=pointers.get(e.pointerId),x=e.clientX,y=e.clientY;
  if(!prev){if(!visit.cupola&&!immersive&&e.pointerType!=='touch')showHover(pick(x,y));return}
  pointers.set(e.pointerId,{x,y});
  if(pointers.size>=2){
    const d=pinch();zoom(Math.log(max(1,lastPinch)/max(d,1))*.85);lastPinch=d;return;
  }
  if(!start.moved&&hypot(x-start.x,y-start.y)<3)return;
  start.moved=true;
  const dx=x-prev.x,dy=y-prev.y;
  if(visit.cupola){
    skipBoarding();
    const s=visit.cupola,gain=1/cupolaFocal(W,H,s.zoom);
    cupolaLook(s,s.yaw-dx*gain,s.tilt+dy*gain,s.zoom);return;
  }
  if(start.divider){
    setOpalSplit(start.divider.split+50*(x-start.x)/start.divider.span);
    return;
  }
  if(start.pan){
    const c=getCam(),k=c.dist/c.focal/state.zoom;
    moveSideways(c,-dx*k,dy*k);
  }else{
    const gain=visitHost()===mars||visitHost()===jupiter?1/visit.mag:1;
    turnCamera(-dx*3.65*gain/min(W,H),dy*3.65*gain/min(W,H));
    releaseLandmark();
  }
  dirty=true;
};
canvas.onpointerleave=()=>showHover(null);
canvas.onpointercancel=canvas.onpointerup=e=>{
  if(journey.chart){flightChartUp(e);return}
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(!pointers.size){
    dirty=true;
    canvas.classList.remove('dragging');
    if(visit.cupola){
      const s=visit.cupola;
      if(start&&!start.moved&&!start.pan&&e.type==='pointerup'){
        if(s.info)s.info=false;else s.clean=!s.clean;
      }
    }else if(!immersive&&start&&!start.moved&&!start.pan&&e.type==='pointerup'){
      const lock=pilot.free&&hypot(e.clientX-CX,e.clientY-CY)<=9&&pilot.sight;
      const hit=start.spacecraft||lock||pick(e.clientX,e.clientY);
      const km=ringHit(e.clientX,e.clientY);
      if(km)readRing(km);
      else if(orbiter(hit?.id)&&visit.body!==hit.id)openVisit(hit.id);
      else if(hit===moon&&canAimMoon()){
        if(!centerMoon(e.clientX,e.clientY))selectObject(hit);
      }
      else if(!hit)dismiss();
      else if(visitHost()===jupiter&&(hit===jupiter||galileans.includes(hit)))pickJovian(hit,e.clientX,e.clientY);
      else if(hit.id==='proxima-b'&&visit.body===hit.id){
        if(!centerProxima(e.clientX,e.clientY))selectObject(hit);
      }else if(hit!==mars||visitHost()!==mars||!centerMars(e.clientX,e.clientY))selectObject(hit);
    }
    start=null;save();
  }
};
window.addEventListener('keydown',e=>{
  if($('#voyage-picker').open)return;
  if(voyage){voyage.key?.(e);return}
  if(!atlasStarted||manual.open||$('#walk-picker').open||e.target===search||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(journey.study){studyKeys(e,k);return}
  if(journey.chart){flightChartKey(e,k);return}
  if(visit.walk&&journey.active){
    if(k==='p'&&journey.route==='mars'&&!$('#inspect-phobos').hidden&&!immersive){
      e.preventDefault();if(!e.repeat)openPhobosStudy();return;
    }
    if(k===' '){
      if(!e.target.closest('button')){e.preventDefault();if(!e.repeat)toggleJourney()}
      return;
    }
    if(k==='i'&&!e.repeat){setImmersive(!immersive);return}
    if(k==='escape'){e.preventDefault();endJourney();return}
    if(e.target===$('#journey-seek')&&(k.startsWith('arrow')||['home','end','pageup','pagedown'].includes(k)))return;
    if(!['w','a','s','d','q','e','g','n','b','h','p','arrowleft','arrowright','arrowup','arrowdown'].includes(k))return;
    endJourney();
  }
  if(visit.walk||visit.loadingWalk){walkKey(e,k);return}
  if(visit.cupola){cupolaKey(e,k);return}
  if(anim?.enterCupola){
    if(k===' '&&!e.target.closest('button')){
      e.preventDefault();if(!e.repeat)pauseTransfer(!anim.paused);return;
    }
    if(['g','/','?','h'].includes(k))stopMove();
  }
  if(k.startsWith('arrow')&&(e.target===$('#orbit-phase')||e.target===$('#ring-range')||e.target===$('#opal-range')))return;
  if(journey.active){
    if(k==='l'&&journey.route==='earth'&&!$('#journey-land').hidden&&!immersive){e.preventDefault();continueToMoon();return}
    if(k==='l'&&journey.route==='proxima'&&!$('#journey-site').hidden&&!immersive){e.preventDefault();openFlightChart();return}
    if(k===' '&&!e.repeat&&!e.target.closest('button')){e.preventDefault();toggleJourney();return}
    if(e.target===$('#journey-seek')&&k.startsWith('arrow'))return;
    if(k==='/'&&immersive)setImmersive(false);
    if(['w','s','a','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k))endJourney();
  }
  if(k==='shift')straight=true;
  if(k==='l'&&!e.repeat&&!immersive&&detail.hidden&&canAimMoon()){
    e.preventDefault();requestMoonDrop();return;
  }
  if(!journey.active&&pilotKey(e,k))return;
  if(k==='i'&&!e.repeat){setImmersive(!immersive);return}
  if(immersive&&k==='escape'){haltFlight();setImmersive(false);return}
  if(immersive&&k==='/')setImmersive(false);
  if(k==='escape'){haltFlight();closeSearch();closeOptions();if(touring||m31.motion||anim)stopMove();dismiss();stopTour();setSpin(false);return}
  if(k==='/'&&!e.repeat){e.preventDefault();search.focus();return}
  if(k==='?'||k==='h')openManual(false);
  if(k==='r')go(focus?.stage??active(),false,true);
  if(k==='f'&&!e.repeat)$('#full').click();
  if(k===' '&&!e.repeat&&!e.target.closest('button,input')){
    e.preventDefault();
    if(visitHost()===earth&&visit.leo)$('#orbit-play').click();
    else $('#spin').click();
  }
  if(k==='='||k==='+')zoom(-.54);
  if(k==='-'||k==='_')zoom(.54);
  if(/^[1-7]$/.test(k))go(Number(k)-1);
  if(['w','s','a','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
    e.preventDefault();
    if(!held.has(k)&&!e.repeat){
      if(pressedFlight||cruise&&(!pilot.free||k==='w'||k==='s'))haltFlight({keepOrbit:true});
      pendingZoom=0;beginFlight(k==='w'?-1:k==='s'?1:0,e.shiftKey);held.add(k);straight=e.shiftKey;flyKeys(.023);
    }
  }
});
window.addEventListener('keyup',e=>{
  if(voyage){voyage.release?.(e);return}
  if(visit.walk){if(visit.walk.keys.delete(e.key.toLowerCase())){dirty=true;save()}return}
  if(held.delete(e.key.toLowerCase())){dirty=true;save()}
  straight=e.shiftKey;
});
function suspendFlight(){
  if(voyage){voyage.pause?.();return}
  if(visit.walk){if(journey.active)pauseJourney(true);releaseWalk(visit.walk);save();return}
  if(anim?.enterCupola)pauseTransfer(true);
  if(journey.active)pauseJourney(true);
  else haltFlight();
  save();
}
window.addEventListener('blur',suspendFlight);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendFlight()});
function flyKeys(dt){
  const dir=(a,b)=>Number(held.has(a))-Number(held.has(b));
  const forward=dir('s','w');
  const free=straight||pilot.free;
  if(forward)flyDistance(free?forward*cameraStep(dt):guidedStep(forward*cameraStep(dt)),free);
  const c=getCam(),k=clamp(c.dist*.43,.18,2.5)*dt/state.zoom;
  if(dir('arrowup','arrowdown')||dir('arrowright','arrowleft'))releaseLandmark();
  moveSideways(c,dir('d','a')*k*pilot.rate,dir('q','e')*k*pilot.rate);
  const turn=dt*1.4/(focus===jupiter?visit.mag:1);
  turnCamera(dir('arrowright','arrowleft')*turn,dir('arrowup','arrowdown')*turn);
  dirty=true;save();
}
let last=0,lastSave=0,lastOrbit=0;
function tick(now){
  const dt=clamp((now-last)*.001,0,.09);last=now;
  if(voyage){
    if(!document.hidden&&voyage.frame){
      try{voyage.frame(dt)}catch(error){console.error(error);voyageFailure(voyage)}
    }
    requestAnimationFrame(tick);
    return;
  }
  if(visit.walk){
    if(journey.active)advanceJourney(dt);
    else if(!document.hidden)advanceWalk(visit.walk,dt);
    if(dirty)render();
    requestAnimationFrame(tick);
    return;
  }
  advanceVisit(dt);
  if(anim?.enterCupola&&!anim.paused)anim.frameTime=now;
  if(anim?.paused){/* Keep the current frame until the transfer resumes. */}
  else if(journey.active){advanceJourney(dt)}
  else if(m31.motion){m31Animate(now)}
  else if(anim?.express)quickAndromedaFrame(now);
  else if(anim?.solarRoute)quickSolarVisitFrame(now);
  else if(anim){
    const f=anim.ms?smooth((now-anim.start)/anim.ms):1;
    const {from,s}=anim;
    let turn=f;
    if(anim.magnify){
      const {start,end}=anim.magnify;
      if(focus===jupiter&&max(start,end)>3.25)turn=jovianLens(anim.magnify,anim.jovian,f);
      else visit.mag=exp(lerp(Math.log(start),Math.log(end),f));
    }
    if(anim.earthLeg)visit.leg=lerp(anim.earthLeg.start,anim.earthLeg.end,f);
    if(anim.orbitHandoff)anim.orbitHandoff.weight=visit.leo?f:1-f;
    if(anim.jovian&&visit.jove)blendJovian(anim.jovian,f);
    if(anim.phase){
      const {time,end,step}=anim.phase;
      visit.time=f>=1?end:(1+time+step*f)%1;
    }
    const yaw=from.yaw+shortAngle(s.yaw-from.yaw)*turn;
    const pitch=from.pitch+shortAngle(s.pitch-from.pitch)*turn;
    const orbit=shortAngle(from.orbit+shortAngle(s.orbit-from.orbit)*turn);
    if(anim.groupLeg){
      const {r,shift}=groupLegPose(anim.groupLeg,f);
      level=levelAt(r);state={yaw,pitch,orbit,zoom:1,shift};
    }else if(anim.origin){
      // Interpolate physical radius. An existing offset may fade but must
      // never be multiplied by the expanding scale of a distant bookmark.
      const {r,offset}=anim.origin;
      const radius=r*exp(Math.log(scaleAt(anim.i)/r)*f);
      const residual=mul(offset,(1-f)*min(1,r/radius));
      const drift=anim.fromM31?mul(add(m31ApproachPoint(radius),targetAt(radius),-1),1/radius):O;
      state={yaw,pitch,orbit,zoom:1,shift:add(residual,drift)};
      level=levelAt(radius);
      if(anim.retreat&&solarBody(focus)&&guideWeight(focus,radius)===0)focus=null;
    }else{
      const flight=focus&&s.zoom>1.2;
      const pan=flight?smooth(min(1,f*1.63)):f;
      const lens=flight?f*f:f;
      state={yaw,pitch,orbit,zoom:exp(lerp(Math.log(from.zoom),Math.log(s.zoom),lens)),shift:from.shift.map((v,i)=>lerp(v,s.shift[i],pan))};
      level=levelAt(exp(lerp(Math.log(scaleAt(anim.level)),Math.log(scaleAt(anim.i)),f)));
    }
    if(f>=1){
      const {home,nextVisit:next,playOrbit,enterCupola,land}=anim;
      if(anim.retreat)focus=null;
      state=s;level=goal;anim=null;
      if(playOrbit&&visit.leo&&!still)setVisitPlaying(true);
      if(next||enterCupola||land)arriveAtVisit(next,enterCupola,land);
      else if(home){
        setSpin(!still);
        // Keep custom layer choices shareable. A default home visit
        // should reload in orbit without a stale destination hash.
        if(Object.values(flags).every(Boolean)){
          clearTimeout(saveTimer);
          if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
        }
      }else save();
    }
    dirty=true;
  }else if(pendingZoom){
    const amount=abs(pendingZoom)<.001?pendingZoom:guidedStep(clamp(pendingZoom*(1-exp(-17*dt)),-.28,.28));
    pendingZoom-=amount;
    if(!flyDistance(amount)){pendingZoom=0;dirty=true}
  }else if(pressedFlight){
    const n=cameraStep(dt);
    pressedFlight.moved+=n;flyDistance(guidedStep(pressedFlight.d*n));
  }else if(cruise){
    let step=cruise*cameraStep(dt);
    if(courseStop)step*=coursePace(courseStop);
    step=guidedStep(step);
    if(courseStop){
      const span=opticalSpan();
      const remaining=Math.log(courseStop.end/span);
      if(cruise*step>=cruise*remaining){step=remaining;displayFlight(0)}
    }
    // End a hands-free return with the entire visible horizon in frame.
    if(!pilot.free&&cruise===1&&fieldRadius()<horizon){
      const remaining=Math.log(horizon/fieldRadius());
      if(step>=remaining){
        step=remaining;displayFlight(0);
      }
    }
    flyDistance(step);
  }else if(homeMotion){
    if(!document.hidden){
      orbitMilkyWay(dt);
      if(now-lastOrbit>=30){lastOrbit=now;dirty=true}
    }
  }else if(spinning||touring){
    releaseLandmark();
    state.yaw+=dt*(touring?.031:.095);dirty=true;
    if(now-lastSave>500){lastSave=now;save()}
  }
  if(held.size)flyKeys(dt);
  if(anim?.enterCupola&&dirty)transferPlace();
  if(dirty){
    if(m31.active)updatePilot();
    render();
  }
  requestAnimationFrame(tick);
}
window.addEventListener('resize',resize);
motionQuery.addEventListener?.('change',e=>{
  still=e.matches;
  if(!still)return;
  if(voyage){voyage.pause?.();return}
  if(visit.walk?.reel){visit.walk.reel.playing=false;dirty=true}
  else if(visit.walk)skipWalkFlight();
  if(visit.walk?.epoch)visit.walk.epoch.playing=false;
  if(anim?.enterCupola)pauseTransfer(true);
  if(journey.active)pauseJourney(true);
  if(touring){stopTour();stopMove()}
  if(spinning)setSpin(false);
  if(visit.playing)setVisitPlaying(false);
});
let atlasStarted=false,deferDisks=false;
function followFlightLink(){
  const p=visitParams(),route=p.get('flight');
  const local=voyageLink(p);
  if(local){requestVoyage(local,p,true);return}
  if(p.has('visit')||p.has('m31')||p.has('v'))return;
  if(p.has('course')){loadCourse(p.get('course'));return}
  if(landingRoute(route)){if(earlyLandingFlight(p))requestLandingFlight(route,p);return}
  if(route==='earth'||route==='andromeda'||route==='jupiter')startJourney(route);
}
function launchAtlas(){
  initVisitControls();
  restore();resize();
  const direct=flags.model&&voyageLink(visitParams());
  deferDisks=!!(direct||visit.loadingWalk?.arrival||visit.walk);
  if(!deferDisks)prepareDisks();
  $('main').inert=false;$('main').setAttribute('aria-busy',false);
  if(!direct)render();
  requestAnimationFrame(tick);atlasStarted=true;
  followFlightLink();
}
function applyLink(){
  if($('#voyage-picker').open)$('#voyage-picker').close();
  if(voyage)leaveVoyage(false);
  if($('#walk-picker').open)$('#walk-picker').close();
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();clearTimeout(saveTimer);
  restore();resize();followFlightLink();
}
// A link can refer to both an existing focus and a new selection. Wait
// only for the required fields, even when other downloads finish first.
function linkCatalogs(h){
  const ids=['visit','course','near','id'].map(k=>h.get(k)||'');
  const stars=h.get('course')==='free'||ids.some(id=>/^hyg-\d+$/.test(id));
  const galaxies=ids.some(id=>/^2mass-j\d{8}[mp]\d{7}$/.test(id));
  return {stars,galaxies,missing:(stars&&!window.HYG_SOURCES)||(galaxies&&!window.TWOMASS_SOURCES)};
}
function catalogArrived(){
  dirty=true;
  if(!atlasStarted){launchLocalVisit();return}
  if(surveys.pending){
    if(surveys.source==='catalog'&&(surveys.loaded||!linkCatalogs(new URLSearchParams(location.hash.slice(1))).missing)){
      const goTo=surveys.pending;
      queueAfterSurvey();goTo();
    }
    return;
  }
  if(!matches.hidden&&search.value&&searchSources(search.value).some(o=>!results.includes(o)))listMatches();
}
// Keep mobile entry responsive while optional sky catalogs are arriving.
// Downloads already in progress finish. Unstarted ones can wait behind a
// lunar visit without canceling or refetching any file.
function scheduleSurveyLoads(files,load){
  let active=0,paused=false;
  const queue=[];
  const jobs=files.map(file=>new Promise(resolve=>queue.push({file,resolve})));
  const priority=o=>/\/(stars|magellanic)\//.test(o.file.dataset.survey)?0:1;
  queue.sort((a,b)=>priority(a)-priority(b));
  function pump(){
    while(!paused&&active<2&&queue.length){
      const {file,resolve}=queue.shift();
      active++;
      const done=()=>{active--;resolve();pump()};
      load(file).then(done,done);
    }
    if(!queue.length)surveys.hold=null;
  }
  surveys.hold=()=>{
    if(!queue.length||paused||surveys.pending)return;
    paused=true;$('#survey-state').hidden=true;
    surveys.deferred=()=>{paused=false;$('#survey-state').hidden=false;pump()};
  };
  pump();
  return jobs;
}
function resumeAtlasSurveys(force=false){
  if(voyage&&!force)return;
  if(!force&&journey.active&&landingRoute(journey.route))return;
  const resume=surveys.deferred;
  if(!resume)return;
  surveys.deferred=null;
  resume();
}
window.addEventListener('hashchange',()=>{
  if(!atlasStarted){launchLocalVisit();return}
  if(voyage)leaveVoyage(false);
  const h=visitParams();
  const destination=h.get('visit')||h.get('body');
  const lunar=moonView(destination)||isSkyReplay(destination)||[lunarAtlas.id,'moonwalk','yutu-2'].includes(destination);
  if(!lunar||h.has('m31')||linkCatalogs(h).missing)resumeAtlasSurveys(true);
  const pending=!surveys.andromeda&&h.has('m31')?'andromeda':
    !surveys.loaded&&linkCatalogs(h).missing?'catalog':null;
  if(pending){
    haltFlight();stopMove();stopTour();setSpin(false);clearTimeout(saveTimer);
    queueAfterSurvey(applyLink,pending);return;
  }
  applyLink();
});
function finishAndromeda(){
  if(surveys.andromeda)return;
  surveys.andromeda=true;
  if(window.M31_WIDE?.length&&window.M31_HST?.length){
    M31_W=window.M31_WIDE.length/4;M31_COUNT=M31_W+window.M31_HST.length/4;
  }
  m31.infrared=!!(window.M31_FLUX?.data&&window.M31_DUST?.data);
  if(m31.infrared){
    flightPreview();$('#preview-pending').hidden=true;
  }
  if(!atlasStarted&&new URLSearchParams(location.hash.slice(1)).has('m31'))launchAtlas();
  if(surveys.pending){
    if(surveys.source==='andromeda'){
      const begin=surveys.pending;
      queueAfterSurvey();begin();
    }
  }
  else if(atlasStarted&&!matches.hidden&&search.value)listMatches();
  dirty=true;
}
function finishSurveys(){
  finishAndromeda();
  surveys.loaded=true;
  const msg=$('#survey-state');
  const catalogs=M31_COUNT&&window.STARS&&window.GALAXIES&&window.MAGELLANIC;
  msg.hidden=!!(catalogs&&m31.infrared);
  if(!msg.hidden){
    msg.classList.add('unavailable');
    msg.textContent=!m31.infrared&&catalogs?'Infrared maps unavailable. Stellar catalogs loaded.':'Some surveys are unavailable. Reload to retry.';
  }
  if(!atlasStarted)launchAtlas();
  else catalogArrived();
  dirty=true;
}
// A local visit can draw its subject before the distant surveys arrive.
// Wait for the terrain descriptors at the end of the document first.
function launchLocalVisit(){
  if(atlasStarted)return;
  const h=visitParams();
  if(h.has('m31'))return;
  const catalogs=linkCatalogs(h);
  if(catalogs.missing)return;
  const id=h.get('visit'),host=h.get('near'),course=h.get('course');
  const local=id?expeditionNames.includes(id)||isSkyReplay(id)||id===lunarAtlas.id||id==='cupola'||id==='moonwalk'||id==='yutu-2'||Object.values(visitHosts).some(ids=>ids.includes(id)):
    host&&Object.hasOwn(visitHosts,host)&&visitHosts[host].includes(h.get('body'));
  const nucleus=nucleusOf(byId(id||host))||blackHoles.some(o=>o.id===course);
  if(local||nucleus||catalogs.stars||catalogs.galaxies||voyageLink(h)||earlyLandingFlight(h)||h.get('flight')==='sunrise'&&!host){
    $('#survey-state').hidden=false;launchAtlas();
  }
}
// Catalog views wait for their data. The home page starts immediately.
if(!location.hash){$('#survey-state').hidden=false;launchAtlas()}
window.addEventListener('DOMContentLoaded',()=>{
  launchLocalVisit();
  // Avoid speculative catalog downloads occupying every connection before
  // the camera scripts arrive. The offline build already embeds the data.
  const files=$$('script[data-survey]');
  if(!files.length){finishSurveys();return}
  const needed=linkCatalogs(new URLSearchParams(location.hash.slice(1)));
  const linkSource=file=>file.dataset.survey.match(/\/(star|galaxy)-data\.js(?:\?|$)/)?.[1];
  const priority=file=>Number(needed.stars&&linkSource(file)==='star'||
    needed.galaxies&&linkSource(file)==='galaxy');
  files.sort((a,b)=>priority(b)-priority(a));
  const load=file=>new Promise(resolve=>{
    const script=document.createElement('script');
    script.src=file.dataset.survey;script.fetchPriority='low';
    script.onload=script.onerror=()=>{
      dirty=true;resolve();
      if(linkSource(file))catalogArrived();
    };
    document.head.append(script);
  });
  const flight=visit.loadingWalk?.flight||(journey.active&&journey.route);
  const interstellar=flight==='proxima';
  const local=interstellar||moonView(visit.body)||visit.walk||visit.loadingWalk;
  const first=files.map(()=>null);
  const stars=()=>files.forEach((file,i)=>{
    if(linkSource(file)==='star'&&!first[i])first[i]=load(file);
  });
  const rest=()=>{
    surveys.wakeStars=null;
    const loads=!location.hash&&min(W,H)<=760?scheduleSurveyLoads(files,load):files.map((file,i)=>first[i]||load(file));
    // A slow download for another field must not block an M31 departure.
    Promise.all(loads.filter((_,i)=>files[i].dataset.survey.startsWith('catalog/m31-'))).then(finishAndromeda);
    Promise.all(loads).then(finishSurveys);
  };
  if(voyage){
    $('#survey-state').hidden=true;
    surveys.deferred=rest;
  }else if(local){
    $('#survey-state').hidden=true;
    surveys.deferred=rest;
    const brief=$('script[data-terrain*="/stars/moon-stars.js"]')?.dataset?.terrain;
    if(interstellar||visit.body==='proxima-b'){
      surveys.wakeStars=stars;stars();
    }else if(flight==='mars'||visit.body==='mars'||visitHost()===mars){
      // Reserve bandwidth for elevations on the ground. The brief
      // catalog is enough for high-altitude flights over Mars.
      surveys.wakeStars=null;
      surveys.passStars=brief?()=>loadMoonStars(brief,stars):stars;
      if(visit.walk?.planet?.skyMap||visit.walk?.solar?.night)surveys.passStars();
    }else if(brief){
      surveys.wakeStars=()=>loadMoonStars(brief,stars);
      if(visit.walk)surveys.wakeStars();
    }else if(visit.loadingWalk)surveys.wakeStars=stars;
    else stars();
  }else rest();
},{once:true});

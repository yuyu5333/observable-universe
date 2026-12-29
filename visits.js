'use strict';
// Local magnification is anchored to a catalog object. All close views share
// the atlas orientation, input handling, time step and return flight.
const visit={body:'',time:0,playing:false,transition:null};
function visitInMotion(){
  return !!(anim||spinning||visit.playing||visit.scrubbing||pointers.size||held.size||cruise||pressedFlight||pendingZoom);
}
const visitHosts={earth:['earth','moon',...lunarSites.map(s=>s.id)],proxima:['proxima',...proximaWorlds.map(o=>o.id)]};
for(const [id,system] of Object.entries(multipleStars)){
  visitHosts[id]=[id,...(system.pair?[system.pair.id]:[]),...system.members.map(o=>o.id)];
}
for(const [id,model] of Object.entries(gravity))visitHosts[id]=[model.id];
function visitHost(){
  if(m31.active||!focus||!visitHosts[focus.id]||detailPower()<=1.45||guideWeight(focus,fieldRadius())<=.46)return null;
  const lens=gravity[focus.id];
  if(lens&&lens.id!==visit.body)return null;
  return flags.model||focus===earth||lens&&lens!==wormhole?focus:null;
}
function visitDestination(){
  const host=visitHost();
  if(!host||visit.observation)return null;
  const next={earth:'moon',sirius:'sirius-b','alpha-centauri':'alpha-centauri-c',
    'alpha-centauri-ab':'alpha-centauri-a','alpha-centauri-c':'proxima',proxima:'proxima-b'};
  return byId(next[visit.body||host.id])||null;
}
// Preserve the physical ruler when magnifying a local illustration.
// Reverse through the exact same scale before rejoining the atlas.
function magnifyVisit(delta){
  const host=visitHost();
  if(!host||host===wormhole||visit.observation)return null;
  const old=visit.mag;
  if(delta>=0&&old===1)return null;
  const approach=Math.log(closeZoom(host)/detailPower());
  if(delta<0&&approach>1e-7){
    if(-delta<=approach)return null;
    advanceFlight(-approach);delta+=approach;
  }
  const log=Math.log(old)-delta;
  visit.mag=clamp(exp(log),1,3.25);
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
  return {yaw:2.76,pitch:.225,orbit:0};
}
function resetVisit(body='',time=0,h=null){
  visit.body=body;visit.time=Number.isFinite(time)&&time>=0&&time<=1?time:0;
  visit.playing=false;visit.scrubbing=false;visit.transition=null;
  const site=siteById(body);
  if(site&&!h?.has('phase'))visit.time=siteLightTime(site);
  const laps=Number(h?.get('lap'));
  visit.laps=visitHosts.proxima.includes(body)&&Number.isInteger(laps)&&laps>=0&&laps<1e7?laps:0;
  const mag=Number(h?.get('mag'));
  visit.mag=body!=='wormhole'&&Number.isFinite(mag)?clamp(mag,1,3.25):1;
  visit.observation=blackHoles.some(o=>o.id===body)&&(!flags.model||h?.get('eht')==='1');
  visit.otherSky=body===wormhole.id&&h?.get('sky')==='2';
  lastHud=-1;dirty=true;
}
function visitHash(){
  if(!visitHost())return '';
  const phase=round(visit.time*1e7);
  return '&body='+(visit.body||focus.id)+(phase||siteById(visit.body)?'&phase='+phase/1e7:'')+
    (visit.observation?'&eht=1':'')+(visit.otherSky?'&sky=2':'')+(visit.laps?'&lap='+visit.laps:'')+
    (visit.mag>1?'&mag='+Number(visit.mag.toFixed(8)):'');
}
function restoreVisit(h){
  const id=h.get('visit');
  const host=Object.keys(visitHosts).find(key=>visitHosts[key].includes(id));
  if(!host||id===wormhole.id&&!flags.model)return false;
  focus=byId(host);selected=null;detail.hidden=true;
  resetVisit(id,Number(h.get('phase')),h);
  level=goal=focus.stage;
  state={...baseState(),...visitPose(id),zoom:closeZoom(focus),
    shift:mul(add(worldPosition(focus),targetAt(scales[level]),-1),1/scales[level])};
  return true;
}
function openVisit(body,observed=false){
  const id=Object.keys(visitHosts).find(key=>visitHosts[key].includes(body));
  if(!id)return;
  if(body===wormhole.id&&!flags.model){
    statusMsg('Enable Simulated structures to explore the hypothesis.');return;
  }
  const host=byId(id),previous=visitHost();
  const transfer=(previous===proxima&&id==='alpha-centauri')||(previous?.id==='alpha-centauri'&&host===proxima);
  const from=previous===host||transfer?visit.body:null;
  if(transfer&&!still&&from!==componentC.id&&body!==componentC.id){
    openVisit(componentC.id);
    if(anim)anim.nextVisit=body;
    return;
  }
  const time=from&&!transfer?visit.time:0;
  const mag=from?visit.mag:1;
  const laps=previous===proxima&&host===proxima?visit.laps:0;
  const days=previous===proxima?proximaDays():0;
  haltFlight();stopTour();stopMove();setSpin(false);closeSearch();closeOptions();dismiss();
  resetVisit(body,time);
  visit.laps=laps;
  if(observed)visit.observation=true;
  const i=host.stage;
  const dest={...baseState(),...visitPose(body),zoom:closeZoom(host),
    shift:mul(add(worldPosition(host),targetAt(scales[i]),-1),1/scales[i])};
  focus=host;
  travel(dest,i,from?1480:1520+abs(level-i)*240);
  if(mag>1&&!still)anim.releaseMag=visit.mag=mag;
  if(from&&moonView(from)&&moonView(body)&&!still){
    anim.lunar={time,end:visit.time,step:shortAngle((visit.time-time)*TAU)/TAU};
    visit.time=time;
  }
  if(!flags.model&&host!==earth&&!gravity[id])statusMsg('Enable Simulated structures to view the model.');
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
  const f=clamp((performance.now()-m.start)/m.ms);
  const leaf=id=>byId(id)?.host&&id!=='alpha-centauri-ab';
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
  button.title=(playing?'Pause ':'Play ')+(gravity[focus?.id]?'disk':'orbit');
  button.setAttribute('aria-label',button.title);
  button.innerHTML=icon(playing?'pause':'play');
  if(!playing)save();
  dirty=true;
}
function advanceVisit(dt){
  if(!visit.playing)return;
  if(!visitHost()||!flags.model||document.hidden){setVisitPlaying(false);return}
  visit.time+=dt/24;
  if(focus===proxima)visit.laps+=floor(visit.time);
  visit.time%=1;
  trackSite();
  dirty=true;
}
function visitHud(){
  const host=visitHost(),panel=$('#visit');
  panel.hidden=!host;
  const mag=$('#local-zoom');
  mag.hidden=!host||visit.observation||visit.mag<1.005;
  if(!mag.hidden)mag.textContent=visit.mag.toFixed(2)+'×';
  const dest=host?[host.id,visitDestination()?.id,visit.observation].join('|'):'';
  if(panel.link!==dest){panel.link=dest;displayFlight(cruise)}
  const sites=$('#lunar-sites');
  sites.hidden=host!==earth||!moonView(visit.body);
  if(!host)return;
  if(gravity[host.id])return lensHud(gravity[host.id],panel);
  const proximal=host===proxima||visit.body===componentC.id;
  const choices=proximal?['alpha-centauri','proxima',componentC.id,...proximaWorlds.map(o=>o.id)]:visitHosts[host.id];
  const system=multipleStars[host.id];
  const id=choices.includes(visit.body)?visit.body:host.id;
  const key=[host.id,id,flags.model].join('|');
  if(panel.view!==key){
    panel.view=key;
    $('#visit-destinations').replaceChildren();
    sites.replaceChildren();
    for(const value of choices){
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
    $('#orbit-phase').setAttribute('aria-label','Orbital phase');
    setVisitPlaying(visit.playing&&flags.model);
  }
  const clock=host===proxima?proximaWorlds[1]:system||moon;
  const time=(clock.period*visit.time).toFixed(1)+(system?' yr':' d');
  $('#orbit-clock').textContent=time;
  $('#orbit-phase').value=round(visit.time*10000);
  $('#orbit-phase').setAttribute('aria-valuetext',time);
  const info=$('#orbit-note');
  info.hidden=!system&&!proximal;
  if(proximal){
    if(host!==proxima){
      info.textContent='Red dwarf · Select Planets for its two orbits';
      return {name:componentC.name,en:'Simulated star',source:'Proxima Centauri',note:'≈ 12,950 AU from AB'};
    }
    const o=byId(id);
    info.textContent='RV fit · Circular orbits · Simulated views';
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
    const missing=lunarMaps.lrocFailed,terrain=lunarMaps.relief&&lunarMaps.color;
    const en=missing?'Map unavailable':lunarMaps.color?'LRO · Simulated light':'Loading · Simulated light';
    const note=missing?'Surface missing':site&&flags.names?'Landing marker':terrain?'LROC + LOLA':'LROC color';
    return {name:site?.name||'Moon',en,source:site?.metric||moon.metric+' from Earth',note};
  }
  return {name:'Earth',en:flags.model?'Simulated orbit':'Illustrated planet',
    source:'1 AU from Sun',note:'Earth and Moon'};
}
function initVisitControls(){
  $('#orbit-play').onclick=()=>{
    const start=!visit.playing;
    haltFlight();stopMove();stopTour();setSpin(false);dismiss();
    setVisitPlaying(start);
  };
  const phase=$('#orbit-phase');
  phase.onpointerdown=()=>{visit.scrubbing=true};
  phase.onchange=phase.onblur=phase.onpointerup=phase.onpointercancel=phase.onlostpointercapture=()=>{
    if(visit.scrubbing){visit.scrubbing=false;dirty=true}
  };
  phase.oninput=e=>{
    haltFlight();stopMove();stopTour();setSpin(false);dismiss();
    visit.time=clamp(+e.target.value/10000);
    trackSite();
    setVisitPlaying(false);
  };
}

// Distances and body radii are enlarged separately. The plane and the
// line of sight are shared with the rest of the Solar System.
function drawEarthMoon(c,p,records){
  const main=focus===earth,zoom=main?detailPower():scales[0]/c.span;
  const power=main?fadeLog(zoom,1.25,15):0;
  const near=main?visitBlend('moon')*fadeLog(zoom,2,17):0;
  const show=flags.model||near>.5;
  const time=main?visit.time:0,frame=lunarFrame(time);
  const anchor=mul(worldPosition(earth),1/c.span);
  const space=max(.065,min(.22,16/R));
  const span=lerp(space,max(space,min(1.025,zoom*.061)),power);
  const scale=span*(1+1.35*near);
  const center=add(anchor,frame.radial,-scale*near);
  const e=c.project(center),m=c.project(add(center,frame.radial,scale));
  e.size=min(p.size,R*.47)*(1-.62*near);
  const site=siteById(visit.body),motion=currentTransfer();
  const siteScale=motion?lerp(Number(!!siteById(motion.from)),Number(!!site),
    smooth((performance.now()-motion.motion.start)/motion.motion.ms)):Number(!!site);
  m.size=lerp(max(1.85,e.size*.273),R*(.61+.225*siteScale),near);
  if(show&&flags.grid&&near<.95&&!immersive&&power>.02){
    pen.save();pen.globalAlpha=power*(1-near)*.66;
    path3(c,t=>add(center,lunarFrame(t/TAU).radial,scale),'#b8d8ef94',.94,[3,4]);
    pen.restore();
  }
  const drawEarth=()=>{
    if(e.z<.05||near>=1)return;
    pen.save();pen.globalAlpha*=1-smooth((near-.46)/.54);
    const sun=frame.sun,angle=Math.atan2(-dot(sun,c.up),dot(sun,c.right));
    drawBody(pen,'earth',e.x,e.y,e.size,angle,main?{...state,yaw:state.yaw-2.96}:null,main?dot(c.back,sun):.56);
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

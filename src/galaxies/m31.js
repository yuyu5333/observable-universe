'use strict';
// M31 frame in equatorial axes. PA is measured east of north. The northwest
// minor axis points toward us. Coordinates within this file are light-years.
const M31 = byId('andromeda'), M31_CENTER = worldPosition(M31), M31_LOS = norm(M31_CENTER);
const M31_E = sky(M31.ra+90,0), M31_N = cross(M31_LOS,M31_E);
const M31_MAJOR = add(mul(M31_N,cos(38*RAD)),M31_E,sin(38*RAD));
const M31_NW = add(mul(M31_N,sin(38*RAD)),M31_E,-cos(38*RAD));
const M31_MINOR = add(mul(M31_NW,cos(77*RAD)),M31_LOS,-sin(77*RAD));
const M31_NORMAL = cross(M31_MAJOR,M31_MINOR);
// The atlas can already orbit the Milky Way while the larger catalogs
// download. Enable M31 source IDs only once the two indexes are complete.
let M31_W=0,M31_COUNT=0;
const surveys={loaded:false,andromeda:false,pending:null};
function queueAfterSurvey(action=null,source='andromeda'){
  if(!action&&!surveys.pending)return;
  surveys.pending=action;surveys.source=action?source:null;
  if(!surveys.loaded)$('#survey-state').textContent=action?
    (source==='andromeda'?'Loading Andromeda':'Loading catalog')+' · Flight queued':'Loading survey data…';
}
function waitForM31(action){
  resumeAtlasSurveys();
  if(M31_COUNT)return false;
  if(!surveys.andromeda)queueAfterSurvey(action);
  else statusMsg('Andromeda data unavailable. Reload to retry.');
  return true;
}
const M31_ANCHOR = 7401, M31_DISK = 63800, M31_OUT = 320000;
const M31_POSE = {yaw:2.65-1.38,pitch:.35-.43,orbit:0};
const m31 = {active:false, infrared:false, band:0, source:M31_ANCHOR, planet:-1, motion:null, data:null, system:null};
const catalogOf = i => i<M31_W ? window.M31_WIDE : window.M31_HST;
const rowOf = i => 4*(i<M31_W ? i : i-M31_W);
const validSource = i => Number.isInteger(i)&&i>=0&&i<M31_COUNT;
const m31Name = i => i<M31_W ? window.m31WideId(i) : 'PHAT field #'+(i-M31_W+1);
const m31Short = i => i===M31_ANCHOR?'M1.5 I supergiant':i<M31_W?m31Name(i).split('+')[0]:'PHAT #'+(i-M31_W+1);
const m31Index = i => {
  const a=catalogOf(i),j=rowOf(i);
  // A display palette, not a calibrated transformation between HST and UBV.
  return i<M31_W ? a[j+3] : .61*(a[j+2]-a[j+3])-.08;
};
function m31Point(i,thickness=flags.model){
  const a=catalogOf(i),j=rowOf(i),ray=sky(a[j],a[j+1]);
  // Intersect the measured sightline with the inclined disk. Optional
  // thickness ONLY moves the intersection along that very same sightline.
  const d=dot(ray,M31_NORMAL);
  let height=0;
  if(thickness&&i!==M31_ANCHOR){
    const random=rng(Math.imul(i+13,2654435761));
    height=(random()+random()+random()+random()-2)*(i<M31_W?390:102);
  }
  return add(mul(ray,(dot(M31_CENTER,M31_NORMAL)+height)/d),M31_CENTER,-1);
}
function m31Stars(){
  if(m31.data?.thickness===flags.model)return m31.data;
  const wide=new Float32Array(8*M31_W),hst=new Float32Array(8*(M31_COUNT-M31_W));
  for(let i=0;i<M31_COUNT;i++){
    const deep=i>=M31_W,buf=deep?hst:wide,j=2*rowOf(i);
    const p=m31Point(i),mag=catalogOf(i)[rowOf(i)+2];
    const t=clamp((m31Index(i)+.25)/2);
    const light=clamp(10**((deep?24.8-mag:21.3-mag)*.265),.18,4.8);
    buf[j]=p[0];buf[j+1]=p[1];buf[j+2]=p[2];
    buf[j+3]=lerp(.46,1,smooth(t*2));buf[j+4]=.72+.21*sin(t*PI)-t*.19;
    buf[j+5]=lerp(1,.31,smooth(t));
    buf[j+6]=light;buf[j+7]=1.55+sqrt(light)*1.85;
  }
  // Fade the edges of the survey footprint only at galaxy-wide scales.
  const far=wide.slice();
  for(let j=0;j<far.length;j+=8){
    const radius=hypot(far[j],far[j+1],far[j+2]);
    far[j+6]*=.015+.985*(1-smooth((radius-44000)/31500));
    far[j+7]*=.68;
  }
  if(m31.data&&gpu.gl)for(const buf of [m31.data.wide,m31.data.hst,m31.data.far]){
    if(gpu.cache.has(buf))gpu.gl.deleteBuffer(gpu.cache.get(buf));
  }
  return m31.data={wide,hst,far,thickness:flags.model};
}

// The hypothetical systems have reproducible orbital radii, phase angles,
// and appearances. No orbital parameter comes from a planet survey.
const m31Types={lava:'Lava world',rocky:'Rocky planet',ocean:'Ocean world',gas:'Gas giant',ringed:'Ringed giant',ice:'Ice giant'};
function m31Axes(frame,type,seed){
  // Use a separate stream so changing a pole never reshuffles the system.
  const random=rng(seed),ringed=type==='ringed';
  const tilt=ringed?-.32-.12*random():.79*(random()-.5);
  const latitude=ringed?.34+.13*random():.42*(random()-.5);
  const east=add(mul(frame.right,cos(tilt)),frame.up,-sin(tilt));
  const pole=add(mul(cross(frame.back,east),cos(latitude)),frame.back,sin(latitude));
  return {east,pole,prime:cross(east,pole)};
}
function m31System(i){
  if(m31.system?.i===i)return m31.system;
  const seed=Math.imul(i+593,196613)>>>0,random=rng(seed);
  const span=(i===M31_ANCHOR?64:14+random()*12)*AU;
  const frame=camera(0,0,1,2.65,.35,3.2,O,-.12);
  const u=norm(add(mul(frame.right,.975),frame.up,.222));
  const plane=cross(frame.back,u);
  const tilt=.78+random()*.26,v=add(mul(plane,cos(tilt)),frame.back,sin(tilt));
  const count=i===M31_ANCHOR?6:4+floor(random()*3);
  const types=['lava','rocky','ocean','gas','ringed','ice'];
  const worlds=Array.from({length:count},(_,k)=>{
    const type=types[count===4?[0,2,4,5][k]:count===5?[0,1,3,4,5][k]:k];
    const angle=[.2,2.82,4.64,1.34,5.91,3.66][k]+.32*(random()-.5);
    const a=(.158+.925*k/(count-1))*(.95+.10*random())*span;
    const orbit=t=>add(mul(u,a*cos(t)),v,a*sin(t));
    const id=floor(random()*1e9);
    return {type,k,seed:id,axes:m31Axes(frame,type,id),a,orbit,pos:orbit(angle),name:m31Types[type],
      size:[7,8,10,17,15,13][types.indexOf(type)]*(.9+.2*random())};
  });
  return m31.system={i,seed,span,worlds};
}
const m31Sys=()=>m31System(m31.source);
const m31World=()=>flags.model?m31Sys().worlds[m31.planet]:null;
function m31PickerVisible(){
  return m31.active&&flags.model&&!journey.active&&fieldRadius()<m31Sys().span*2.35;
}
// A button approach starts on a lit face. Rotate the camera, leaving the
// planets, light source and physical phases exactly where they were.
function m31Landing(w){
  const c=camera(0,0,1,1.38+M31_POSE.yaw,.43+M31_POSE.pitch,3.2,O,-.12);
  const light=norm(mul(w.pos,-1)),mu=dot(light,c.back);
  if(mu>.16)return M31_POSE;
  const x=abs(mu)>.999999?c.right:norm(add(c.back,light,-mu));
  const y=cross(light,x);
  for(const angle of [0,.24,-.24,.53,-.53,1,-1,PI/2,-PI/2]){
    const v=add(mul(x,cos(angle)),y,sin(angle));
    const back=norm(add(mul(v,sqrt(1-.31**2)),light,.31));
    if(w.type==='ringed'&&abs(dot(back,w.axes.pole))<.18)continue;
    return {yaw:shortAngle(Math.atan2(back[0],back[2])-1.38),pitch:Math.asin(back[1])-.43,orbit:0};
  }
  return M31_POSE;
}
function visitM31Body(k){
  if(!m31.active||!flags.model)return;
  const system=m31Sys(),w=system.worlds[k];
  if(k!==-1&&!w)return;
  m31Go(system.span*(w ? .012 : .037),m31.source,k,w?m31Landing(w):M31_POSE);
}
const m31Limit=()=>m31Sys().span*(m31World() ? .012 : .037);
const m31Field=()=>m31.source>=M31_W||m31.source===M31_ANCHOR?460:2100;
const m31Weight=r=>1-fadeLog(r,6800,M31_DISK);
function m31Offsets(r){
  const star=m31Point(m31.source);
  const planet=m31World();
  // The second origin moves in AU relative to the star. Never subtract two
  // 2.5-million-ly float32 coordinates to locate a planet.
  const zoom=planet?1-fadeLog(r,.12*m31Sys().span,m31Sys().span):0;
  const aim=mul(star,m31Weight(r));
  const local=add(mul(state.shift,r),planet?planet.pos:O,zoom);
  return {star,aim,local,zoom};
}
function m31Camera(){
  const r=fieldRadius(),{star,aim,local,zoom}=m31Offsets(r);
  const c=atlasCamera(mul(local,1/r));
  c.span=r;c.aim=aim;c.zoom=zoom;
  c.star=mul(star,(1-m31Weight(r))/r);
  c.fromDisk=p=>c.project(mul(add(p,aim,-1),1/r));
  c.projectWorld=p=>c.fromDisk(add(p,M31_CENTER,-1));
  return c;
}
function m31Frame(active){
  if(active)variablesHud(null);
  m31.active=active;m31.motion=null;lastHud=-1;
  if(!active){m31.band=0;$('#m31-bands').hidden=$('#m31-worlds').hidden=true;$('main').classList.remove('band-view')}
  $('main').classList.toggle('in-m31',active);
  displayFlight(cruise);
  $('#route').hidden=$('#provenance').hidden=!active;
  $('nav').hidden=active;$('#back').hidden=true;
  solarHud();
  hot=[];dirty=true;
}
function m31SetRadius(r){
  if(r<5900||r>=M31_OUT)m31.band=0;
  level=goal=levelAt(r);state.zoom=1;dirty=true;
}
function dockM31(){
  const c=getCam();
  const pan=add(c.target,M31_CENTER,-1/c.span);
  m31.source=M31_ANCHOR;m31.planet=-1;
  state.shift=add(pan,m31Point(m31.source),-m31Weight(c.span)/c.span);
  focus=selected=null;detail.hidden=true;
  m31SetRadius(c.span);m31Frame(true);
}
function leaveM31(){
  if(!m31.active)return;
  const {aim,local}=m31Offsets(fieldRadius());
  const target=add(add(M31_CENTER,aim),local);
  m31Frame(false);focus=M31;setWorldTarget(fieldRadius(),target);
}
function m31Step(delta,free){
  const r=fieldRadius(),end=delta>0?M31_OUT:m31Limit();
  const pause=cruise<0&&r>m31Sys().span*1.000001;
  const lower=pause?m31Sys().span:m31Limit();
  const next=clamp(r*exp(delta),lower,M31_OUT);
  if(free){
    const start=m31Offsets(r),finish=m31Offsets(next);
    state.shift=mul(add(add(start.aim,finish.aim,-1),start.local),1/next);
    const planet=m31World();
    if(planet)state.shift=add(state.shift,planet.pos,-finish.zoom/next);
  }else state.shift=mul(state.shift,exp(-abs(delta)*2.2));
  m31SetRadius(next);
  if(pause&&next===lower)displayFlight(0);
  if(delta>0&&next>=m31Sys().span)m31.planet=-1;
  if(next===M31_OUT&&delta>0){
    leaveM31();
    const extra=delta-Math.log(next/r);
    if(extra>1e-9)return free?advanceStraight(extra):advanceFlight(extra);
  }
  if(abs(next-end)<1e-13&&cruise<0)displayFlight(0);
  return next!==r;
}
function m31Target(source,planet=-1){
  if(source===m31.source&&planet===m31.planet)return;
  const r=fieldRadius(),before=m31Offsets(r);
  m31.source=source;m31.planet=planet;
  const after=m31Offsets(r);
  state.shift=add(state.shift,add(add(before.aim,after.aim,-1),add(before.local,after.local,-1)),1/r);
  dirty=true;
}
function m31Go(to,source=m31.source,planet=-1,pose=null,exit=false){
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();closeSearch();closeOptions();
  const r=fieldRadius();
  // Retrace the same planet leg before leaving a system. Keep the current
  // source until the whole disk is visible on reset or a distant search.
  let follow=null;
  if(source!==m31.source&&r<30){
    follow={source,to,planet,pose};
    to=M31_DISK;source=m31.source;planet=-1;
  }else if(!still&&source===m31.source&&planet!==m31.planet&&r<m31Sys().span*.96&&to<m31Sys().span){
    follow={source,to,planet,pose};
    to=m31Sys().span;planet=-1;
  }
  if(planet<0&&to>=m31Sys().span&&r<m31Sys().span&&m31World())planet=m31.planet;
  m31Target(source,planet);
  const travel=abs(Math.log(to/r));
  m31.motion={r,to,follow,pan:state.shift,yaw:state.yaw,pitch:state.pitch,orbit:state.orbit,pose,exit,
    start:performance.now(),ms:still?0:clamp(to<=m31Sys().span&&r<=m31Sys().span*1.05?
      720+travel*192:820+travel*325,850,6750)};
  dirty=true;
}
function m31Animate(now){
  const f=m31.motion,t=f.ms?smooth((now-f.start)/f.ms):1;
  const r=exp(lerp(Math.log(f.r),Math.log(f.to),t));
  // Dampen the residual in screen units so a newly picked off-axis source
  // travels smoothly to the optical axis even on long approaches.
  state.shift=mul(f.pan,(1-t)**4*min(1,f.r/r));
  if(f.pose)for(const key of ['yaw','pitch','orbit']){
    const d=f.pose[key]-f[key];
    state[key]=f[key]+Math.atan2(sin(d),cos(d))*t;
  }
  m31SetRadius(t===1?f.to:r);
  if(t>=1){
    m31.motion=null;
    if(f.to>=m31Sys().span)m31.planet=-1;
    if(f.follow){
      const {source,to,planet,pose}=f.follow;
      m31.source=source;
      if(to!==M31_DISK)m31Go(to,source,planet,pose);
    }
    if(f.exit){
      leaveM31();
      if(typeof f.exit==='function')f.exit();else go(3);
    }
    save();
  }
}
function restoreM31(h){
  const values=h.get('m31').split(',').map(Number);
  let [id,r,planet,yaw,pitch,...pan]=values;
  m31.source=validSource(id)&&h.get('m31')!==''?id:M31_ANCHOR;
  m31.planet=Number.isInteger(planet)&&flags.model&&m31Sys().worlds[planet]?planet:-1;
  const angle=(a,b)=>Number.isFinite(a)?a%TAU:b;
  state={...baseState(),yaw:angle(yaw,M31_POSE.yaw),pitch:angle(pitch,M31_POSE.pitch),orbit:readOrbit(h)};
  if(pan.length===3&&pan.every(n=>abs(n)<1e9))state.shift=pan;
  m31.band=!m31.infrared?0:h.get('band')==='w1'?1:h.get('band')==='w3'?3:0;
  m31SetRadius(Number.isFinite(r)&&r>0?clamp(r,m31Limit(),M31_OUT):M31_DISK);
  focus=selected=null;detail.hidden=true;m31Frame(true);
}
function m31Hash(){
  const a=[m31.source,+fieldRadius().toPrecision(10),m31.planet,...[state.yaw%TAU,state.pitch%TAU,...state.shift].map(x=>+x.toFixed(6))];
  return 'm31='+a.join(',')+orbitHash()+(m31.band?'&band=w'+m31.band:'')+'&layers='+Object.values(flags).map(Number).join('');
}

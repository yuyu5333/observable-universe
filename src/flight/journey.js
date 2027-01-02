'use strict';
// Display a small false-color crop of the two WISE images in their observed
// sky projection. This preview uses the same arrays as the full disk.
function flightPreview(){
  const el=$('#m31-preview'),ctx=el.getContext('2d');
  if(!ctx)return;
  const w=el.width,h=el.height,f=window.M31_FLUX,d=window.M31_DUST;
  const frame=ctx.createImageData(w,h),out=frame.data;
  const angle=-(90-38+27)*RAD,co=cos(angle),si=sin(angle);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const u=(x+.5-w/2)*3.7,v=(y+.5-h/2)*3.7;
    const col=round(f.x0+u*co-v*si),row=round(f.y0+u*si+v*co);
    if(col<1||row<1||col>=f.width-1||row>=f.height-1)continue;
    const j=row*f.width+col;
    const flux=map=>max(0,(4*map[j]+map[j-1]+map[j+1]+map[j-f.width]+map[j+f.width])/8);
    const a=Math.asinh(max(0,flux(f.data)-.025)*6)*.245;
    const b=Math.asinh(max(0,flux(d.data)-.06)*3.7)*.39;
    const edge=1-smooth((hypot(2*x/w-1,2*y/h-1)-.61)/.38);
    out[k]=255*(.56*a+.68*b+.54*a*a);
    out[k+1]=255*(.86*a+.33*b+.12*a*a);
    out[k+2]=255*(1.17*a+.56*b);
    out[k+3]=255*edge*clamp(2.9*(a+b));
  }
  ctx.putImageData(frame,0,0);
}

const journey={active:false,paused:false};
// Reserve the visible cards in the stacked, horizontal and landscape layouts.
function underFlightCards(x,y){
  if(pilot.free||courseStop)return false;
  if(H<=540)return x<196&&y<(flags.model?248:185);
  if(mobile())return y<192||flags.model&&x<171&&y<230;
  const horizontal=W<=1050||H<=650;
  const top=clamp(.034*H,19,42)+65;
  if(flags.model&&horizontal&&x<196&&y<top+101)return true;
  return y<top+(horizontal?62:flags.model?328:207)&&x<clamp(.03*W,24,60)+(horizontal?flags.model?753:570:259);
}
const clockText=t=>floor(t/60)+':'+String(floor(t%60)).padStart(2,'0');
const flightTime=r=>r>1.6e9?9.1:r<5000?7:r>8e6?5:4;
function journeyLength(r){
  if(journey.active)return;
  if(journey.lastRadius===r&&journey.lastModel===flags.model)return;
  journey.lastRadius=r;journey.lastModel=flags.model;
  const text=round(flightTime(r)+(flags.model?30.9:16.1))+'s';
  if($('#journey-length').textContent!==text)$('#journey-length').textContent=text;
  const arrival=earthFlightStops(r).at(-1);
  const home=round(arrival.t+arrival.hold)+'s';
  if($('#earth-length').textContent!==home)$('#earth-length').textContent=home;
  const end=jupiterFlightStops(r).at(-1);
  const giant=round(end.t+end.hold)+'s';
  if($('#jupiter-length').textContent!==giant)$('#jupiter-length').textContent=giant;
  $('#sunrise-card').hidden=!flags.model;
  $('#walk-pick').hidden=!flags.model;
  $('#voyage-pick').hidden=!flags.model;
  const orbit=r>scales[0]*2.2?solarApproachDelay(r)+65+1860:1520+abs(level)*240;
  const dawn=round(35+(orbit+1920)/1000)+'s';
  if($('#sunrise-length').textContent!==dawn)$('#sunrise-length').textContent=dawn;
}
function journeyPath(r){
  const stops=[],sys=m31System(M31_ANCHOR);
  const addStop=(key,t,radius,hold,kind,title,kicker,note)=>{
    stops.push({key,t,r:radius,hold,kind,title,kicker,note});
  };
  const t=flightTime(r);
  if(r>1.6e9){
    addStop('start',0,r,0,'sim','The distant universe',flags.model?'Illustrated structure':'Distant landmarks',
      'We are heading for Andromeda, a neighbor of the Milky Way.');
    addStop('web',4.6,530e6,0,'inf','The cosmic web','2MRS · Inferred distances',
      'Galaxy redshifts help reveal the filaments and voids of the nearby universe.');
  }else{
    const fromGalaxy=r>12400&&r<220000&&!focus;
    addStop('start',0,r,0,fromGalaxy&&flags.model?'sim':'obs',
      fromGalaxy?'Milky Way':$('#current').textContent||'Our neighborhood',
      fromGalaxy&&flags.model?'Our galaxy · Illustration':'Flight to Andromeda',
      'Follow a red supergiant in Andromeda, about 2.5 million light-years from Earth.');
  }
  addStop('group',t,scales[3],1.1,'inf','Local Group','Estimated distances',
    'About 2.5 million light-years separate the Milky Way and Andromeda.'+(flags.model?' Galaxy sizes are enlarged.':''));
  addStop('disk',t+4.1,M31_DISK,1.7,'inf','Andromeda','M31 · Inferred depth',
    flags.model&&m31.infrared&&gpu.volume!==false?
    'Two WISE infrared bands reveal the disk. Its tilt helps us estimate stellar depths.':
    'The stars follow measured sky positions. Their depths come from a tilted disk model.');
  addStop('field',t+10.4,460,1.6,'obs','Hubble star field','PHAT · Observed positions',
    'Hubble measured 76,600 sources in this patch of sky. Their depths are estimated.');
  addStop('source',t+15.2,7,.9,'obs','Red supergiant','LGGS · Observed',
    'LGGS J004633.50+421109.4 is a confirmed member of Andromeda.');
  if(flags.model){
    addStop('star',t+21.5,sys.span*.037,1,'sim','Stellar surface','Simulation',
      'The survey measured the star’s position and brightness. Its glowing surface is imagined.');
    addStop('system',t+25,sys.span,1.6,'sim','Planetary system','Simulated orbits',
      'Six fictional worlds orbit the supergiant. Their sizes are exaggerated for visibility.');
    addStop('ring',t+30,sys.span*.012,.9,'sim','Ringed giant','Simulated planet',
      'This planet and its rings are fictional. Drag to look around or return to the system.');
  }
  return stops;
}

// Shape-preserving Hermite interpolation. Height varies logarithmically
// to keep the last few meters of the approach under control.
function passageCurve(path,time,key,logarithmic=key===2){
  let j=0;
  while(j<path.length-2&&path[j+1][0]<time)j++;
  const value=i=>logarithmic?Math.log1p(path[i][key]):path[i][key];
  const slope=i=>(value(i+1)-value(i))/(path[i+1][0]-path[i][0]);
  const derivative=i=>{
    if(i===0||i===path.length-1)return 0;
    const left=slope(i-1),right=slope(i);
    return left*right<=0?0:2*left*right/(left+right);
  };
  const dt=path[j+1][0]-path[j][0],u=clamp((time-path[j][0])/dt);
  const y=lerp(value(j),value(j+1),smooth(u))+
    dt*u*(1-u)*((1-u)*derivative(j)-u*derivative(j+1));
  return logarithmic?Math.expm1(y):y;
}
// Interpolate log radius with a continuous velocity. A chapter with a hold
// comes to rest. At fly-through points use a monotone harmonic mean.
function journeyRadius(stops,time){
  let i=0;
  while(i+1<stops.length&&time>=stops[i+1].t)i++;
  const a=stops[i],b=stops[i+1];
  if(!b||time<=a.t+a.hold)return a.r;
  const rate=j=>Math.log(stops[j+1].r/stops[j].r)/(stops[j+1].t-stops[j].t-stops[j].hold);
  const tangent=j=>{
    if(j===0||j===stops.length-1||stops[j].hold)return 0;
    const p=rate(j-1),q=rate(j);
    return p*q>0?2*p*q/(p+q):0;
  };
  const dt=b.t-a.t-a.hold,x=(time-a.t-a.hold)/dt;
  const slope=dt*x*(1-x)*((1-x)*tangent(i)-x*tangent(i+1));
  return a.r*exp(smooth(x)*Math.log(b.r/a.r)+slope);
}
function journeyOrigin(c){
  return {r:c.span,yaw:state.yaw,pitch:state.pitch,orbit:state.orbit,offset:add(c.target,targetAt(c.span),-1/c.span)};
}
function m31ApproachPoint(r){
  const weight=1-fadeLog(r,510000,scales[3]);
  return add(mul(targetAt(r),1-weight),M31_CENTER,weight);
}
function journeyPose(time,path=journey){
  if(path.route==='moon')return lunarFlightPose(time,path);
  if(path.route==='mars')return marsFlybyPose(time,path);
  if(path.route==='proxima')return interstellarPose(time,path);
  if(path.route==='earth')return earthFlightPose(time,path);
  if(path.route==='jupiter')return jupiterFlightPose(time,path);
  const {stops,from,group,disk,system,ring,express}=path;
  const r=journeyRadius(stops,time);
  const approach=express||time>=group.t;
  const first=express?0:approach?group.t+group.hold:0;
  const last=express?disk.t:approach?disk.t+1:group.t;
  const turn=smooth((time-first)/(last-first));
  const fromPose=express||!approach?from:groupPose;
  const toPose=approach?M31_POSE:groupPose;
  const wind=express?0:smooth((time-group.t)/12),arrival=express?0:smooth((time-disk.t-6)/12);
  const pass=system?smooth((time-system.t-1.1)/5):0;
  for(const key of ['yaw','pitch','orbit']){
    const yaw=key==='yaw';
    const steer=key!=='orbit'&&!express&&approach;
    const angle=toPose[key]-fromPose[key]-(steer?(yaw?.24:.08):0);
    const drift=steer?(yaw?.42:.17)*wind-(yaw?.18:.09)*arrival+(yaw?.24:.15)*pass:0;
    state[key]=shortAngle(fromPose[key]+shortAngle(angle)*turn+drift);
  }
  // The reference frame changes only after the focus is exactly on M31.
  // This makes forward motion and arbitrary backward seeks identical.
  const inbound=time>group.t;
  const inDisk=inbound&&r<=M31_OUT;
  if(m31.active!==inDisk)m31Frame(inDisk);
  if(inDisk){
    focus=null;m31.source=M31_ANCHOR;
    m31.planet=system&&time>=system.t+system.hold?ring:-1;
    state.shift=[0,0,0];m31SetRadius(r);
  }else{
    focus=inbound&&r<1.75e6?M31:null;
    const aim=inbound?m31ApproachPoint(r):targetAt(r);
    const drift=1-smooth(time/group.t);
    setWorldTarget(r,add(aim,from.offset,drift*min(r,from.r)));
  }
  return r;
}
// The shortcut traverses the same arc without the chapter holds. Widen
// the view to include both galaxies before steering toward the M31 disk.
function quickAndromeda(){
  if(waitForM31(quickAndromeda))return;
  const from=journeyOrigin(getCam());
  const away=abs(Math.log(scales[3]/from.r));
  const approach=Math.log(scales[3]/M31_DISK);
  const group={r:scales[3],t:clamp(away/(away+approach),.18,.72),hold:0};
  const disk={r:M31_DISK,t:1,hold:0};
  const stops=[{r:from.r,t:0,hold:0},group,disk];
  const ms=still?0:clamp(1400+285*min(away,8),1680,3650);
  haltFlight();stopTour();setSpin(false);dismiss();
  anim={express:true,from,stops,group,disk,start:performance.now(),ms};
  focus=null;dirty=true;
}
function quickAndromedaFrame(now){
  const t=anim.ms?clamp((now-anim.start)/anim.ms):1;
  journeyPose(t,anim);
  if(t===1){anim=null;goal=level;save()}
}
function updateJourneyCaption(){
  const {route,chapter}=journey;
  const copy=route==='mars'?flybyCaption(chapter):route==='moon'?lunarFlightCaption(chapter):
    route==='earth'?earthFlightCaption(chapter):route==='jupiter'?jupiterFlightCaption(chapter):chapter;
  const label=copy.kicker+'|'+copy.note;
  if(journey.caption===label)return;
  journey.caption=label;
  $('#journey-kicker').textContent=copy.kicker;
  $('#journey-kicker').setAttribute('data-kind',copy.kind);
  $('#journey-note').textContent=copy.note;
}
function paintJourney(time){
  const {stops,duration,marks}=journey;
  const r=journeyPose(time);
  $('#journey-land').hidden=journey.route!=='earth'||!journey.landing||time<journey.moon.t-1;
  dirty=true;
  let step=0;
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i];
    const fraction=b.key==='star'?.23:b.key==='disk'?.62:b.key==='galileo-e6'?.25:.54;
    if(time<(b.since??lerp(a.t+a.hold,b.t,fraction)))break;
    step=i;
  }
  const chapter=stops[step];
  if(journey.chapter!==chapter){
    journey.chapter=chapter;
    $('#journey-title').textContent=chapter.title;
    updateJourneyCaption();
  }
  journey.time=time;
  const local=(journey.route==='earth'||journey.route==='moon')&&visitHost()===earth&&chapter.key!=='solar';
  const detail=journey.route==='moon'?lunarFlightScale(time,journey):
    journey.route==='mars'?flybyScale(time,journey):journey.route==='proxima'?interstellarScale(time,journey):journey.route==='jupiter'?jupiterFlightReadout(chapter.key):'';
  const radius=detail||(local?(chapter.key==='earth'?'Mean solar distance · 1 AU':'Mean lunar distance · 384,400 km'):
    'View radius ≈ '+formatRadius(r));
  const clock=clockText(time)+' / '+clockText(duration);
  if($('#journey-radius').textContent!==radius)$('#journey-radius').textContent=radius;
  $('#journey-seek').value=time;
  $('#journey-track').style.setProperty('--progress',100*time/duration+'%');
  if($('#journey-time').textContent!==clock){
    $('#journey-time').textContent=clock;
    $('#journey-seek').setAttribute('aria-valuetext',chapter.title+' · '+clock);
  }
  $('#journey-prev').disabled=time<.1;
  $('#journey-next').disabled=time>=stops.at(-1).t-.01;
  marks.forEach((mark,i)=>mark.classList.toggle('passed',time>=stops[i].t));
  if(abs(time-journey.savedAt)>1||journey.paused){journey.savedAt=time;save()}
}
function lunarRouteAssets(h){
  const site=siteById(lunarFlightSite(h));
  return [
    needSurfaceScript('lunar-flight',()=>typeof lunarFlightPose==='function'),
    loadLunarSurvey(site),
    prepareMoonField().then(ok=>{if(!ok)throw Error('Lunar relief unavailable')})
  ];
}
// The Earth flight can start at any scale. The two timelines have
// identical final legs, measured relative to the Apollo 11 chapter.
function lunarTransferTime(path){
  const mark=earthFlightStops(scales[2]).at(-1).t;
  return mark+min(0,path.time-path.landing.t);
}
async function continueToMoon(){
  const btn=$('#journey-land');
  if(btn.hidden||btn.disabled||!journey.active||journey.route!=='earth')return;
  const {time,stops,from}=journey;
  const same=()=>journey.active&&journey.stops===stops&&time===journey.time&&journey.paused;
  pauseJourney(true);
  btn.disabled=true;$('#journey-land span').textContent='Preparing descent…';
  const h=new URLSearchParams({site:'apollo-11',t:lunarTransferTime(journey),orbit:from.orbit,play:'1'});
  try{
    await Promise.all(lunarRouteAssets(h));
  }catch{
    if(same())statusMsg('Landing survey unavailable. Try again or resume the Earth flight.',4500);
    return;
  }finally{
    if(journey.stops===stops){
      btn.disabled=false;$('#journey-land span').textContent='Land at Apollo 11';
    }
  }
  if(!same()||!flags.model)return;
  endJourney();startJourney('moon',h);
}
function requestLandingFlight(route,h){
  if(!flags.model||visit.walk||visit.loadingWalk||journey.active)return;
  if(m31.active)m31Frame(false);
  haltFlight();stopMove();stopTour();setSpin(false);closeSearch();closeOptions();
  const red=route==='mars',lunar=route==='moon';
  function start(patch){
    if(!lunar&&!inspectionBound){initInspection();inspectionBound=true}
    startJourney(route,h,patch);
  }
  if(!red&&!lunar&&typeof interstellarPose==='function'&&typeof enterExpedition==='function'){
    start();return;
  }
  const token=visit.loadingWalk={planet:!lunar,flight:route};
  const pane=$('#walk-load');
  pane.hidden=false;
  pane.classList.remove('arrival');
  $('#walk-load span').textContent=lunar?'Reading lunar terrain…':red?'Preparing Phobos and Jezero…':'Preparing the flight to Proxima b…';
  $('#walk-approach').hidden=true;
  function complete(ready,patch){
    if(visit.loadingWalk!==token)return;
    visit.loadingWalk=null;pane.hidden=true;dirty=true;
    $('#walk-load span').textContent='Reading lunar terrain…';
    if(ready&&flags.model)start(patch);
    else{
      resumeAtlasSurveys();
      statusMsg('Flight unavailable. Check your connection and retry in Landings.',4500);
    }
  }
  const tasks=lunar?lunarRouteAssets(h):[
    needSurfaceScript('landings',()=>typeof enterExpedition==='function'),
    red?flybyAssets():
      needSurfaceScript('interstellar',()=>typeof interstellarPose==='function')
  ];
  Promise.all(tasks).then(()=>{
    if(visit.loadingWalk!==token||!red)return;
    return prepareFlybyData(h);
  }).then(patch=>complete(true,patch),()=>complete(false));
}
function startJourney(route='andromeda',h,patch){
  resetPilot();
  if(m31.active||journey.active)return;
  const home=route==='earth',giant=route==='jupiter',neighbor=route==='proxima';
  const red=route==='mars',lunar=route==='moon',landing=landingRoute(route);
  if(!home&&!giant&&!landing&&waitForM31(startJourney))return;
  const c=getCam(),r=c.span;
  const from=journeyOrigin(c);
  const stops=lunar?lunarFlightStops(h):red?marsFlightStops():neighbor?interstellarStops():home?earthFlightStops(r):giant?jupiterFlightStops(r):journeyPath(r);
  const byKey=key=>stops.find(stop=>stop.key===key);
  haltFlight();stopTour();stopMove();setSpin(false);dismiss();closeSearch();closeOptions();
  if(home){
    resetVisit('earth');
    loadEarthMaps();
    if(flags.model)lunarHeights(lunarSites[0]);
  }
  if(giant){
    resetVisit('jupiter');
    loadOpal();loadGalileans();
    requestMoonTile(pwyllPass,pwyllPass.id);
  }
  const duration=round(stops.at(-1).t+stops.at(-1).hold);
  const marks=stops.map(({t})=>{
    const span=document.createElement('span');span.style.left=100*t/duration+'%';return span;
  });
  Object.assign(journey,{active:true,route,from,stops,duration,marks,chapter:null,savedAt:0,
    solar:byKey('solar'),earth:byKey('earth'),moon:byKey('moon'),landing:byKey(lunar?lunarFlightSite(h):'apollo-11'),
    group:byKey('group'),disk:byKey('disk'),system:byKey('system'),
    ring:home||giant||landing?-1:m31System(M31_ANCHOR).worlds.find(w=>w.type==='ringed').k});
  if(home){
    $('#journey-land').disabled=false;$('#journey-land span').textContent='Land at Apollo 11';
  }
  if(lunar)prepareLunarRoute(journey,h);
  if(red)prepareMarsRoute(journey,h,patch);
  if(neighbor)setupInterstellar(journey,h);
  if(giant)prepareJupiterFlight(journey,byKey);
  $('#journey-marks').replaceChildren(...marks);
  $('#journey-seek').max=duration;
  $('#journey').setAttribute('aria-label','Guided '+(lunar?'Moon':red?'Mars':neighbor?'Proxima b':home?'Earth':giant?'Jupiter':'Andromeda')+' flight');
  $('#journey').hidden=false;$('main').classList.add('guided');
  const start=landing&&h?.has('t')?clamp(Number(h.get('t'))||0,0,duration):0;
  pauseJourney(still||!!(landing&&h&&(h.get('play')==='0'||h.has('t')&&h.get('play')!=='1')));
  paintJourney(start);
  if(still)statusMsg('Reduced motion · Use Next chapter to advance');
  $('#journey-toggle').focus({preventScroll:true});
  if(red&&h?.get('phobos')){
    if(start<28||start>42.25)paintJourney(37.65);
    openPhobosStudy(h.get('phobos'));
  }
  if(neighbor&&h?.get('choose')==='1'){
    if(start!==39.2)paintJourney(39.2);
    openFlightChart();
  }
}
function pauseJourney(paused){
  journey.paused=paused;dirty=true;
  const btn=$('#journey-toggle');
  btn.title=paused?'Resume flight':'Pause flight';
  btn.setAttribute('aria-label',btn.title);
  btn.querySelector('i').innerHTML=icon(paused?'play':'pause');
  if(paused)save();
}
function toggleJourney(){
  if(journey.paused&&journey.time>=journey.duration)paintJourney(0);
  pauseJourney(!journey.paused);
}
function endJourney(){
  if(!journey.active)return;
  journey.active=false;
  $('#journey').hidden=true;$('#journey-land').hidden=true;$('main').classList.remove('guided');
  lastHud=-1;dirty=true;
  if(journey.route==='moon')leaveLunarRoute(journey);
  if(journey.route==='mars')leaveMarsRoute(journey);
  if(journey.route==='proxima')leaveInterstellar(journey);
  if(visit.walk){save();return}
  if(m31.active)m31Hud(m31Camera());else updateHud(active());
  save();
}
function advanceJourney(dt){
  if(journey.study){if(!document.hidden)advancePhobosStudy(dt);return}
  if(journey.chart){if(!document.hidden)advanceFlightChart(dt);return}
  if(journey.paused||document.hidden)return;
  const next=min(journey.duration,journey.time+dt);
  paintJourney(next);
  if(next===journey.duration)endJourney();
}
function seekChapter(direction){
  const {stops,time}=journey;
  const stop=direction>0?stops.find(s=>s.t>time+.04):stops.slice().reverse().find(s=>s.t<time-.04);
  if(stop){pauseJourney(true);paintJourney(stop.t)}
}
$('#journey-start').onclick=()=>startJourney();
$('#earth-flight').onclick=()=>startJourney('earth');
$('#journey-land').onclick=continueToMoon;
$('#journey-toggle').onclick=toggleJourney;
$('#journey-exit').onclick=()=>{endJourney();if(!visit.walk)canvas.focus({preventScroll:true})};
$('#journey-prev').onclick=()=>seekChapter(-1);
$('#journey-next').onclick=()=>seekChapter(1);
$('#journey-seek').oninput=e=>{pauseJourney(true);paintJourney(clamp(Number(e.target.value),0,journey.duration))};

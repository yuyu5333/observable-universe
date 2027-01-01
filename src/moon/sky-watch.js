'use strict';
const surfaceDescription=$('#walk-glass').getAttribute?.('aria-label')||'Lunar surface';
function skyNotes(s,open){
  const e=s.reel;
  e.notes=open;dirty=true;
  $('#sky-source').hidden=!open;
  if(open){
    $('#sky-source').scrollTop=0;
    $('#sky-close').focus({preventScroll:true});
  }else $('#walk-glass').focus({preventScroll:true});
}
function skyCompare(s){
  const e=s.reel;
  if(e.rise&&!riseAssets.image)return;
  e.remote=!e.remote;
  if(e.rise&&e.remote)e.playing=false;
  updateSkyStops(e);
  s.clean=false;dirty=true;
}
function skyTap(s,x,y){
  const e=s.reel;
  if(e.remote&&e.rise)skyCompare(s);
  else if(e.remote){
    const d=eclipseDisplay(s,W,H);
    const p=eclipsePick(eclipsePlane(s.skyPose.sample),(x-d.x)/d.r,(d.y-y)/d.r);
    if(p)moveEclipseObserver(s,p);
    else s.clean=!s.clean;
  }else s.clean=!s.clean;
}
function updateSkyStops(e){
  const [a,b,c,d,f]=e.stops;
  if(e.rise){
    e.steps=e.stops;e.labels=['Start','Earthrise','Photo point'];
  }else if(e.remote){
    e.steps=earthEclipseTimes();
    e.labels=['Start','Partial','Totality','Maximum','Egress','Last partial','End'];
  }else{
    e.steps=[a,b-42,b+2,c,d+42,f];
    e.labels=['Start','Last light','Totality','Maximum','First light','End'];
  }
  const ticks=$('#sky-ticks');ticks.replaceChildren();
  for(const t of e.rise?e.stops.slice(1):e.remote?e.steps:e.stops){
    const tick=document.createElement('i');
    tick.style.left=100*(t-e.first)/(e.end-e.first)+'%';ticks.append(tick);
  }
}
function skyMoveToStop(s){
  const e=s.reel;
  const index=e.steps.findIndex(t=>t>e.t+.1);
  e.playing=false;
  if(e.rise)e.remote=false;
  seekSky(s,e.steps[index===-1?0:index]);
}
function initSkyControls(){
  initEpoch();
  for(const id of ['pick','moon']){
    $('#'+id+'-rise').onclick=()=>openSkyReplay('earthrise');
    $('#'+id+'-shadow').onclick=()=>openSkyReplay('lunar-eclipse');
  }
  const bind=(id,apply)=>$('#sky-'+id).onclick=()=>{
    const s=visit.walk,e=s?.reel;
    if(!e||(e.waiting||e.error||e.transfer)&&!['exit','retry','cancel'].includes(id))return;
    apply(s,e);
    if(visit.walk===s&&!s.info&&!e.notes)$('#walk-glass').focus({preventScroll:true});
    dirty=true;save();
  };
  bind('exit',exitSkyReplay);
  bind('detail',requestRiseDetail);
  bind('retry',(s,e)=>e.transfer?skyWorld(s,e.transfer.action,e.transfer.prepare):e.retry());
  bind('cancel',(s,e)=>{e.transfer=null});
  bind('lock',aimSky);
  bind('stars',(s,e)=>{e.names=!e.names});
  bind('hide',s=>{s.clean=true});
  bind('full',()=>$('#full').click());
  bind('notes',s=>skyNotes(s,true));
  bind('close',s=>skyNotes(s,false));
  bind('play',skyCyclePlay);
  bind('marks',skyMoveToStop);
  bind('other',skyCompare);
  bind('origin',s=>moveEclipseObserver(s,null));
  bind('rate',(s,e)=>{e.speed=e.rates[(e.rates.indexOf(e.speed)+1)%e.rates.length]});
  bind('camera',(s,e)=>{e.playing=false;takeWalkPhoto(s)});
  bind('leave',s=>leaveSkyCamera(s));
  bind('lens',(s,e)=>{
    const preset=e.rise?7:15;
    walkMagnify(s,s.zoom<preset*.8?preset*2.1:s.zoom<preset*1.3?1:preset);
  });
  const slider=$('#sky-clock');
  slider.oninput=()=>{
    const s=visit.walk,e=s?.reel;
    if(!e||e.waiting||e.error||e.transfer)return;
    if(e.rise)e.remote=false;
    e.playing=false;
    seekSky(s,+slider.value);save();
  };
}
function setReelControls(s){
  const e=s.reel;
  const slider=$('#sky-clock');
  slider.min=e.first;slider.max=e.end;slider.step=e.rise?.1:1;
  updateSkyStops(e);
  $('#sky-leave span').textContent=e.rise?'Take control':'Explore here';
  $('#rise-notes').hidden=!e.rise;
  $('#eclipse-notes').hidden=e.rise;
  $('#sky-terrain-credit').textContent=riseAssets.height?
    'The horizon uses SLDEM2015 heights about every 240 m.'+(riseAssets.albedo?' Regional brightness uses LROC WAC 566 nm reflectance.':'')+' Fine grain is simulated.':
    riseAssets.preview?'The compact view uses SLDEM2015 heights every 950 m and LROC WAC brightness. Choose HD for the 240 m grid. Fine grain is simulated.':
    'The regional strip is unavailable. This view uses the coarser LOLA global map.';
  $('#walk-glass').setAttribute('aria-label','Lunar replay. Drag to look. R to track Earth, Space to pause, V to switch view and H for details.');
}
function skyTime(e){
  if(e.rise){
    const sec=round(e.t-riseAnchor),n=abs(sec);
    return (sec<0?'−':'+')+String(floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  }
  return new Date(Date.parse(window.LUNAR_SKY.eclipse.start)+1000*round(e.t)).toISOString().slice(11,19)+' UTC';
}
function skyMoment(e){
  if(e.rise){
    if(e.remote)return 'NASA · Bill Anders';
    if(e.t<e.stops[1]-19)return 'Far side';
    if(e.t<e.stops[1]+19)return 'Earth rising';
    if(e.t<riseAnchor-1)return 'Above the limb';
    return abs(e.t-riseAnchor)<=1?'Photo position':'Orbit 4';
  }
  if(e.remote){
    const [p1,u1,u2,mid,u3,u4,p4]=earthEclipseTimes();
    if(e.t<p1||e.t>p4)return 'Full Moon';
    if(e.t<u1||e.t>u4)return 'Penumbral';
    if(e.t<u2||e.t>u3)return 'Partial eclipse';
    return abs(e.t-mid)<120?'Deepest eclipse':'Totality';
  }
  const [start,inside,middle,outside,finish]=e.stops;
  if(e.t<start)return 'Approach';
  if(e.t>finish)return 'Sunlight returns';
  if(e.t<inside)return inside-e.t<110?'Diamond ring':'Partial eclipse';
  if(e.t<=outside)return abs(e.t-middle)<120?'Deepest eclipse':'Totality';
  return e.t-outside<110?'Diamond ring':'Partial eclipse';
}
function skyText(id,text){
  const el=$('#sky-'+id);
  if(el.textContent!==text)el.textContent=text;
}
function reelHud(s){
  const e=s.reel,watch=$('#sky-watch');
  $('#walk-console').classList.add('skywatch');
  watch.hidden=!!s.info;
  if(s.info)return;
  const pending=!!(e.waiting||e.error||e.transfer);
  $('#sky-top').hidden=!!e.notes;
  $('#sky-source').hidden=!e.notes;
  $('#sky-tools').hidden=pending;
  $('#sky-message').hidden=!pending;
  $('#sky-dock').hidden=!!pending||!!e.notes;
  $('#sky-hint').hidden=!!pending||!!e.notes||!e.remote||e.rise;
  skyText('title h2',e.rise?e.remote?'AS08-14-2383':'Earthrise':e.remote?'Lunar eclipse':'Solar eclipse');
  skyText('title small',e.rise?e.remote?'Apollo 8 · Original photograph':'Apollo 8 · 24 Dec 1968 · Model':
    (e.remote?'From Earth':e.custom?'Lunar surface':'Mare Crisium')+' · 14 Mar 2025 · Model');
  if(pending){
    const failed=e.error||e.transfer?.failed;
    $('#sky-retry').hidden=!failed;
    $('#sky-cancel').hidden=!e.transfer;
    skyText('message span',failed?'Lunar terrain unavailable':moonField.loading?moonLoadingLabel():
      e.rise?'Loading the lunar horizon…':'Preparing the eclipse…');
    return;
  }
  if(e.notes)return;
  const photo=e.rise&&e.remote;
  const hd=$('#sky-detail');
  hd.hidden=!e.rise||photo||riseFull();
  if(!hd.hidden){
    hd.disabled=!!e.hd;
    skyText('detail',e.hd?'HD…':e.failedDetail?'Retry HD':'HD · 7 MB');
    hd.setAttribute('aria-label',e.hd?'Loading full terrain':e.failedDetail?'Retry full terrain':'Load full Earthrise terrain, about 7 MB');
  }
  $('#sky-camera').hidden=photo;
  $('#sky-stars').hidden=e.rise||e.remote||!flags.stars;
  $('#sky-stars').setAttribute('aria-pressed',e.names);
  $('#sky-lock').hidden=$('#sky-lens').hidden=e.remote;
  $('#sky-origin').hidden=!e.custom||!e.remote;
  $('#sky-marks').hidden=$('#sky-scrub').hidden=photo;
  $('#sky-lock').setAttribute('aria-pressed',e.lock);
  $('#sky-other').hidden=e.rise&&!riseAssets.image;
  $('#sky-other').setAttribute('aria-pressed',e.remote);
  skyText('other span',e.rise?(photo?'Back to model':'1968 photo'):e.remote?'From Moon':'From Earth');
  const preset=e.rise?7:15;
  skyText('lens span',s.zoom<preset*.8?'Close-up':s.zoom<preset*1.3?(e.rise?'Wide view':'Wide sky'):'Telephoto');
  const next=e.steps.findIndex(t=>t>e.t+.1);
  skyText('marks span',e.labels[next===-1?0:next]);
  skyText('moment',skyMoment(e));
  skyText('metric',photo?'':e.rise?'110 km · '+(riseAssets.height?'SLDEM':riseAssets.preview?'Preview':'LOLA'):
    e.remote?(e.custom?moonCoords(e.point):'Blue Ghost'):(s.skyPose.coverage*100).toFixed(1)+'% covered');
  const clock=photo?'24 Dec 1968':skyTime(e);
  skyText('time',clock);
  const play=$('#sky-play'),mode=e.playing?'pause':e.t>=e.end?'replay':'play';
  if(e.playIcon!==mode||play.getAttribute?.('data-mode')!==mode){
    play.innerHTML=icon(mode);e.playIcon=mode;
    play.setAttribute('data-mode',mode);
    play.setAttribute('aria-label',mode==='pause'?'Pause replay':mode==='play'?'Play replay':'Replay from start');
  }
  skyText('rate',e.speed?e.speed+'×':'Auto');
  $('#sky-clock').value=e.t;
  $('#sky-clock').setAttribute('aria-valuetext',clock+' · '+skyMoment(e));
}

'use strict';
// The cabin stays fixed in a local orbital frame. Its azimuth is chosen
// once at shadow exit. It does not track the Sun as the station moves.
function cupolaAxes(sample,bearing){
  const zenith=norm(sample.xyz),side=norm(cross(sample.vel,zenith));
  const along=cross(zenith,side),s=sin(bearing),c=cos(bearing);
  const right=add(mul(side,c),along,-s),ahead=add(mul(along,c),side,s);
  return vector=>[dot(right,vector),dot(zenith,vector),dot(ahead,vector)];
}
function cupolaPass(ms){
  const iss=orbiter('iss'),{crossings}=orbitPasses(iss);
  const index=max(0,crossings.findIndex(t=>t>=ms-62000));
  const rise=crossings[index],sample=orbitSample(iss,rise);
  const sun=cupolaAxes(sample,0)(orbitFrame(rise).sun);
  const bearing=Math.atan2(sun[0],sun[2])+.064;
  return {rise,index,bearing,begin:max(orbitStart,rise-28000),end:min(orbitEnd,rise+62000),
    yaw:0,tilt:-.39,zoom:1,speed:3};
}
// Camera-space +Z looks out through a trapezoidal pane, -Y through
// the circular nadir pane. The position vectors are in kilometres.
const cupolaFocal=(w,h,zoom)=>min(max(w*.565,h*.56),h*1.19)*zoom;
const entryZoom=.9,nadirEye=.126,nadirDepth=.60;
// A reflected ray on the outside and a direct ray on the inside share
// one ground point. Only turn toward the side pane once the rims align.
function windowPose(seat,ms){
  if(!seat.hatch||seat.manual)return seat;
  const u=smooth((ms-seat.hatch)/7200);
  return {yaw:seat.yaw*u,tilt:lerp(-PI/2,seat.tilt,u),zoom:lerp(entryZoom,seat.zoom,u)};
}
function cupolaView(ms,seat,w,h){
  const sample=orbitSample(orbiter('iss'),ms),local=cupolaAxes(sample,seat.bearing);
  const frame=orbitFrame(ms),sun=local(frame.sun);
  const distance=hypot(...sample.xyz);
  const dip=Math.acos(orbitEarthRadius/distance),alt=dip+Math.asin(clamp(sun[1],-1,1));
  // Apparent solar radius ~16 arcmin. Use the circular segment above
  // the local tangent for exposure. The per-ray mask clips the disc.
  const solarRadius=.00465,t=clamp(alt/solarRadius,-1,1);
  const light=(Math.acos(-t)+t*sqrt(max(0,1-t*t)))/PI;
  const {yaw,tilt,zoom}=windowPose(seat,ms),side=[cos(yaw),0,-sin(yaw)];
  const forward=[sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)];
  const skyward=cross(forward,side);
  const roll=.062*cos(tilt);
  const right=add(mul(side,cos(roll)),skyward,sin(roll));
  const up=cross(forward,right);
  const focal=cupolaFocal(w,h,zoom);
  const scale=focal/max(.00001,dot(sun,forward));
  const sx=.5*w+dot(sun,right)*scale,sy=.5*h-dot(sun,up)*scale;
  // Lean toward a selected pane. Turning down also pulls the observer
  // toward the centre of the dome to frame its circular window.
  const lean=clamp(.21+.1*(zoom-1)-.105*smooth((h/w-.9)/.9),.065,.32);
  const eye=[forward[0]*lean,lerp(-.014,nadirEye,smooth((-tilt-.62)/.92)),forward[2]*lean];
  return {sample,ms,distance,light,alt,dip,solarRadius,sun,sx,sy,w,h,focal,forward,right,up,
    front:local(frame.front),east:local(frame.east),north:local(frame.north),inertialX:local([1,0,0]),eye};
}
function cupolaRay(v,x,y){
  return norm(add(add(v.forward,v.right,(x-v.w*.5)/v.focal),v.up,(v.h*.5-y)/v.focal));
}

// The 24° by 16° high-resolution grids supplement the global night map.
// Keep a single field resident, even after stepping through every pass.
const dawnGrid={width:1920,height:1280,clamp:true,version:0};
function cupolaRegion(index){
  const id='dawn-'+index;
  const data=$('#'+id)?.dataset;
  if(data?.map&&Number.isFinite(Number(data.west)))return {id,west:Number(data.west),url:data.map};
}
function cupolaUV(tile,lon,v){
  const u=lon-tile.west/360;
  return [(u-floor(u))*15,(v*180-39)/16];
}
function loadCupolaLights(index){
  const tile=cupolaRegion(index),m=dawnGrid;
  if(m.id===tile?.id&&(m.pending||m.image))return;
  m.image=m.field=m.pending=null;
  m.id=tile?.id;m.version++;
  if(!tile)return;
  const img=m.pending=document.createElement('img');
  img.decoding='async';
  img.onerror=()=>{if(m.pending===img)m.pending=null};
  img.onload=()=>{
    if(m.pending!==img)return;
    m.pending=null;
    if(img.naturalWidth!==m.width||img.naturalHeight!==m.height)return;
    m.image=img;m.west=tile.west;m.version++;dirty=true;
  };
  img.src=tile.url;
}

// Sunrise is a camera on the dated ISS orbit. No position, heading or
// network request is taken from the visitor or a station video feed.
const cupolaEntry={id:'cupola',name:'ISS sunrise',en:'Inside the Cupola',kind:'Replay',
  host:'earth',stage:0,aliases:['ISS window','Space station sunrise','Sunrise','Dawn',
    'International Space Station sunrise','\u65e5\u51fa','\u8237\u7a97','\u7a7a\u95f4\u7ad9\u65e5\u51fa']};
catalog.push(cupolaEntry);
const cupolaRates=[1,3,6];
function cupolaHash(){
  const s=visit.cupola;
  if(!s)return '';
  const look=[s.yaw,s.tilt,s.zoom].map(x=>+x.toFixed(6));
  const heading=s.hatch&&!s.manual?'':'&look='+look.join(',');
  return '&view=cupola'+heading+'&speed='+s.speed+(s.hatch?'&board=1':'');
}
function cupolaLook(s,yaw,tilt,zoom){
  s.pan=null;
  s.yaw=shortAngle(yaw);
  s.tilt=clamp(tilt,-PI/2,-.07);
  s.zoom=clamp(zoom,.77,2.8);
  dirty=true;
}
// Pick a pass before the Earth transfer. The exterior model and the
// interior must agree on the same subpoint when the camera changes.
const previewSunrise=Date.parse('2026-12-30T04:07:00Z');
function sunriseTiming(ms,board){
  const seat=cupolaPass(ms);
  const inPass=ms>=seat.begin&&ms<=seat.end;
  if(board??(!still&&!inPass)){
    seat.hatch=seat.begin;
    seat.begin=max(orbitStart,seat.hatch-15000);
  }
  const aligned=ms>=seat.begin&&ms<=seat.end;
  return {seat,ms:aligned?ms:seat.begin,aligned};
}
function stepInside(h,plan){
  const clock=visit.leo;
  if(!flags.model||visit.body!=='iss'||!clock||clock.fresh||clock.requesting||!visitHost())return;
  // Open the direct link on a north Mediterranean crossing for a
  // distinctive night side. An in-orbit visit uses the selected pass.
  const preview=h?.get('visit')==='cupola'&&!h.has('utc');
  plan??=sunriseTiming(preview?previewSunrise:clock.ms,h?h.get('board')==='1':undefined);
  clock.ms=plan.ms;
  const s=visit.cupola=plan.seat;
  loadCupolaLights(s.index);
  const look=h?.get('look')?.split(',').map(Number);
  if(look?.length===3&&look.every(Number.isFinite)&&!(s.hatch&&clock.ms<s.hatch)){
    cupolaLook(s,...look);s.manual=true;
  }
  const speed=Number(h?.get('speed'));
  if(cupolaRates.includes(speed))s.speed=speed;
  const saved=h?.has('utc')&&plan.aligned;
  visit.playing=!still&&!saved&&clock.ms<s.end&&h?.get('play')!=='0';
  dirty=true;
  loadEarthMaps('globe');
  if(!h){canvas.focus({preventScroll:true});save()}
}
function watchSunrise(){
  if(!flags.model){statusMsg('Enable Simulated structures to watch the ISS sunrise.');return}
  resetPilot();
  if(visitHost()===earth&&visit.body==='iss'&&!visit.leo.fresh&&!visit.leo.requesting){
    haltFlight();stopMove();stopTour();setSpin(false);dismiss();
    stepInside();
    return;
  }
  // Finish the existing approach, even if it passes through another
  // body first. A manual takeover simply cancels that last camera move.
  const keepTime=visitHost()===earth&&visit.leo&&!visit.leo.fresh&&!visit.leo.requesting;
  const plan=sunriseTiming(keepTime?visit.leo.ms:previewSunrise);
  openVisit('iss');
  if(anim){
    loadCupolaLights(plan.seat.index);
    arriveAtVisit(null,plan);
    anim.departing=true;
  }
}
function arriveAtVisit(next,enter,land){
  if(next)openVisit(next);
  if(land){
    if(anim)anim.land=land;
    else if(visit.body===land||land==='yutu-2'&&visit.body==='change-4')landAtSite(null,land==='yutu-2');
    return;
  }
  if(enter){
    if(visit.leo){
      if(visit.leo.fresh||visit.leo.requesting)visit.leo=readOrbitClock();
      visit.leo.ms=enter.ms;
      if(visit.playing)setVisitPlaying(false);
    }
    if(anim){
      anim.enterCupola=enter;anim.playOrbit=false;
      anim.frameTime=anim.start;
      $('#iss-inbound').hidden=false;
      canvas.focus({preventScroll:true});
      pauseTransfer(false);
      transferPlace();
    }
    else if(visit.body==='iss')stepInside(null,enter);
  }else if(!next)save();
  if(!anim?.enterCupola)$('#iss-inbound').hidden=true;
}
function transferPlace(){
  const stage=visitHost()===earth&&visit.leo?'Earth orbit':stages[active()].name;
  const label=$('#transfer-place');
  if(label.textContent!==stage)label.textContent=stage;
}
function pauseTransfer(hold){
  if(!anim?.enterCupola||anim.paused===hold)return;
  if(anim.paused){
    // Resume at the exact orbital blend and sky pose last painted.
    const now=performance.now();
    anim.start+=now-anim.frameTime;
    anim.frameTime=now;
  }
  anim.paused=hold;
  const btn=$('#transfer-pause');
  btn.setAttribute('aria-label',hold?'Resume flight to ISS':'Pause flight to ISS');
  btn.innerHTML=icon(hold?'play':'pause');
  dirty=true;
}
function skipTransfer(){
  const plan=anim?.enterCupola;
  if(!plan)return;
  const paused=anim.paused;
  stopMove();
  restoreVisit(new URLSearchParams('visit=iss&utc='+new Date(plan.ms).toISOString()));
  stepInside(null,plan);
  if(paused)setVisitPlaying(false);
}
function stepOutside(){
  visit.cupola=null;
  visit.scrubbing=false;
  setVisitPlaying(false);
  lastHud=-1;
  canvas.focus({preventScroll:true});
}
function advanceCupola(dt){
  const t=visit.leo,s=visit.cupola;
  t.ms=min(s.end,t.ms+dt*1000*s.speed);
  if(t.ms===s.end)setVisitPlaying(false);
  dirty=true;
}
function cupolaToggle(){
  const s=visit.cupola;
  if(visit.leo.ms>=s.end)cupolaSeek(0);
  setVisitPlaying(!visit.playing);
  s.info=false;
}
function cupolaSeek(offset){
  const s=visit.cupola;
  visit.leo.ms=s.begin+clamp(offset,0,s.end-s.begin);
  if(s.hatch&&visit.leo.ms<s.hatch){
    cupolaLook(s,0,-.39,1);
    s.manual=false;
  }
  setVisitPlaying(false);
}
function skipBoarding(){
  const s=visit.cupola;
  if(!s?.hatch||s.manual)return;
  if(visit.leo.ms<s.hatch)visit.leo.ms=s.hatch;
  else Object.assign(s,windowPose(s,visit.leo.ms));
  s.manual=true;
  dirty=true;save();
}
function cupolaNext(){
  const s=visit.cupola,passes=orbitPasses(orbiter('iss')).crossings;
  const next=cupolaPass(passes[(s.index+1)%passes.length]);
  next.speed=s.speed;
  visit.cupola=next;
  loadCupolaLights(next.index);
  visit.leo.ms=next.begin;setVisitPlaying(!still);
  save();
}
function centerCupola(nadir=false){
  skipBoarding();
  const s=visit.cupola,tilt=nadir?-PI/2:-.39,zoom=nadir?.82:1;
  const angle=hypot(s.yaw,s.tilt-tilt,Math.log(s.zoom/zoom));
  if(still||angle<.015){cupolaLook(s,0,tilt,zoom);save();return}
  s.pan={from:[s.yaw,s.tilt,s.zoom],tilt,zoom,elapsed:0,duration:clamp(angle*.86,.35,1.45)};
}
function turnCupola(dt){
  const s=visit.cupola,pan=s.pan;
  const [a,b,c]=pan.from;
  pan.elapsed+=dt;
  const f=still?1:smooth(pan.elapsed/pan.duration);
  cupolaLook(s,a*(1-f),lerp(b,pan.tilt,f),lerp(c,pan.zoom,f));
  if(f<1)s.pan=pan;
  else save();
}
function cupolaZoom(delta){
  skipBoarding();
  const s=visit.cupola;
  cupolaLook(s,s.yaw,s.tilt,s.zoom*exp(-delta));save();
}
function cupolaKey(e,k){
  const s=visit.cupola;
  if(k==='escape'){
    if(s.info){s.info=false;dirty=true}
    else if(s.clean){s.clean=false;dirty=true}
    else stepOutside();
    return;
  }
  if(k==='f'&&!e.repeat){$('#full').click();return}
  if(k==='i'&&!e.repeat){s.info=false;s.clean=!s.clean;dirty=true;canvas.focus({preventScroll:true});return}
  if(k==='/'&&!e.repeat){e.preventDefault();stepOutside();search.focus();return}
  if(k===' '&&!e.target.closest('button')){
    e.preventDefault();if(!e.repeat)cupolaToggle();return;
  }
  if(k==='r'){centerCupola();return}
  if(k==='w'||k==='='||k==='+')cupolaZoom(-.085);
  if(k==='s'||k==='-'||k==='_')cupolaZoom(.085);
  if(!k.startsWith('arrow')||e.target===$('#cupola-time'))return;
  skipBoarding();
  e.preventDefault();
  const turn=.065/s.zoom;
  const dx=Number(k==='arrowright')-Number(k==='arrowleft');
  const dy=Number(k==='arrowup')-Number(k==='arrowdown');
  cupolaLook(s,s.yaw+turn*dx,s.tilt+turn*dy,s.zoom);save();
}
function initCupola(){
  $('#transfer-pause').onclick=()=>pauseTransfer(!anim?.paused);
  $('#transfer-skip').onclick=skipTransfer;
  $('#transfer-exit').onclick=()=>{stopMove();canvas.focus({preventScroll:true});save()};
  $('#sunrise-flight').onclick=watchSunrise;
  $('#sunrise-open').onclick=()=>{
    if(!flags.model)return;
    resetPilot();haltFlight();stopTour();stopMove();setSpin(false);
    dismiss();closeSearch();closeOptions();
    restoreVisit(new URLSearchParams('visit=cupola'));
    canvas.focus({preventScroll:true});save();
  };
  $('#orbit-cupola').onclick=watchSunrise;
  $('#cupola-board').onclick=()=>{skipBoarding();canvas.focus({preventScroll:true})};
  $('#cupola-exit').onclick=stepOutside;
  $('#cupola-aim').onclick=()=>centerCupola();
  $('#cupola-down').onclick=()=>centerCupola(true);
  $('#cupola-play').onclick=cupolaToggle;
  $('#cupola-next').onclick=cupolaNext;
  $('#cupola-time').oninput=e=>cupolaSeek(Number(e.target.value));
  $('#cupola-time').onpointerdown=()=>{visit.scrubbing=true};
  const time=$('#cupola-time');
  time.onchange=time.onblur=time.onpointerup=time.onpointercancel=time.onlostpointercapture=()=>{
    if(visit.scrubbing){visit.scrubbing=false;dirty=true}
  };
  $('#cupola-sun').onclick=()=>{cupolaSeek(visit.cupola.rise-visit.cupola.begin);centerCupola()};
  $('#cupola-rate').onclick=()=>{
    const s=visit.cupola;
    s.speed=cupolaRates[(cupolaRates.indexOf(s.speed)+1)%cupolaRates.length];dirty=true;save();
  };
  $('#cupola-info').onclick=()=>{
    const s=visit.cupola;s.info=!s.info;
    if(s.info)setVisitPlaying(false);
    dirty=true;
  };
  $('#cupola-clean').onclick=()=>{
    const s=visit.cupola;s.info=false;s.clean=true;dirty=true;canvas.focus({preventScroll:true});
  };
  $('#cupola-full').onclick=()=>$('#full').click();
}
function cupolaHud(view){
  const s=visit.cupola,{ms,sample}=view,stamp=new Date(ms).toISOString();
  const play=$('#cupola-play'),clock=$('#cupola-clock'),slider=$('#cupola-time');
  const part=ms-s.begin,dt=round((ms-s.rise)/1000);
  const boarding=!!s.hatch&&ms<s.hatch;
  const key=[s.index,s.begin,boarding,visit.playing,ms===s.end,s.speed,s.info,s.clean,document.fullscreenElement!=null].join('|');
  if(play.view!==key){
    play.view=key;
    $('#cupola').hidden=!!s.clean;
    $('#cupola-notes').hidden=!s.info;
    $('#cupola-info').setAttribute('aria-expanded',!!s.info);
    $('#cupola-title').textContent=boarding?'ISS approach':'Orbital sunrise';
    $('#cupola-board').hidden=!boarding;
    $('#cupola-angles').hidden=boarding;
    play.setAttribute('aria-label',visit.playing?'Pause sunrise':ms===s.end?'Replay sunrise':'Play sunrise');
    play.innerHTML=icon(visit.playing?'pause':ms===s.end?'replay':'play');
    $('#cupola-full').innerHTML=icon(document.fullscreenElement?'shrink':'full');
    $('#cupola-full').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen');
    $('#cupola-rate').textContent=s.speed+'×';
    const count=orbitPasses(orbiter('iss')).crossings.length;
    $('#cupola-next').title='Next sunrise · Pass '+((s.index+1)%count+1)+' of '+count;
    slider.max=s.end-s.begin;
    $('#cupola-sun').style.left=100*(s.rise-s.begin)/(s.end-s.begin)+'%';
  }
  if(s.clean)return;
  const utc=stamp.slice(11,19)+' UTC';
  if(clock.textContent!==utc){
    clock.textContent=utc;clock.dateTime=stamp;
    $('#cupola-date').textContent=stamp.slice(8,10)+' Dec 2026';
    $('#cupola-height').textContent=round(sample.height)+' km';
    slider.setAttribute('aria-valuetext',utc);
  }
  $('#cupola-sun span').textContent=!dt?'Sunrise':(dt<0?'−':'+')+abs(dt)+' s';
  slider.value=round(part);
  slider.style.setProperty('--progress',100*part/(s.end-s.begin)+'%');
}

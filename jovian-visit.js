'use strict';
// Shared time and continuous framing for the disk, wide orbit view,
// dated transit and four satellite close-ups. Zero UT is 19 January 2015.
const transitStart=7560,transitEnd=7650,transitPeak=7600;
const jovianClock=()=>focus===jupiter&&[tripleTransit.id,galileanSystem.id].includes(visit.body);
const inTransit=()=>focus===jupiter&&visit.body===tripleTransit.id;
const jovianDestinations=[jupiter,redSpot,galileanSystem,tripleTransit,...galileans,...galileans.map(o=>o.site)];
function jovianLayout(body){
  const moon=galileanBody(body);
  const index=moon?3+moon.index:body===galileanSystem.id?1:body===tripleTransit.id?2:0;
  return [0,1,2,3,4,5,6].map(k=>Number(index===k));
}
function viaGalileanOrbits(a,b){
  const same=a.some((v,i)=>i>=3&&v>0&&b[i]>0);
  return !same&&a[1]<1&&b[1]<1&&(a.slice(3).some(Boolean)||b.slice(3).some(Boolean));
}
function jovianMix(a,b,t){
  const blend=(x,y,f)=>x.map((v,i)=>lerp(v,y[i],f));
  // Sweep back through the shared orbital plane before zooming to a
  // different moon or going from a moon to the cloud deck.
  if(viaGalileanOrbits(a,b)){
    const middle=jovianLayout(galileanSystem.id);
    return t<=.5?blend(a,middle,smooth(t*2)):blend(middle,b,smooth(2*t-1));
  }
  return blend(a,b,t);
}
// Move the camera slowly across the surface while it fills the screen.
// On a transfer between two moons, reach the wide view at the midpoint.
function jovianLens({start,end},motion,f){
  if(motion&&viaGalileanOrbits(motion.a,motion.b)){
    const leaving=max(0,1-2*f),arriving=max(0,2*f-1);
    visit.mag=exp(Math.log(start)*leaving**2+Math.log(end)*arriving**2);
    return smooth((f-.12)/.76);
  }
  visit.mag=exp(lerp(Math.log(start),Math.log(end),f));
  const d=Math.log(start/end);
  return abs(d)<1e-6?f:Math.expm1(d*f)/Math.expm1(d);
}
function displayMoonFrame(moon){
  const {depart,layout}=visit.jove;
  if(depart==null||!layout[3+moon.o.index])return moon.frame;
  return jovianState(depart).moons[moon.o.index].frame;
}
// Keep the lighting continuous when leaving the unshaded map for
// a sunlit globe. A drag can interrupt the blend at any fraction.
const mosaicWeight=jove=>jove.mosaic??Number(jove.flat);
function blendJovian(motion,f){
  const jove=visit.jove;
  jove.layout=jovianMix(motion.a,motion.b,f);
  // A date preset can change the synchronous orientation by half a turn.
  // Finish pulling away from the original terrain before swapping frames.
  if(motion.depart!==jove.minute&&jove.layout.some((v,i)=>i>=3&&v>0&&motion.a[i]&&!motion.b[i]))
    jove.depart=motion.depart;
  else delete jove.depart;
  if(f<1&&motion.mosaic!=null&&motion.mosaic!==Number(jove.flat))
    jove.mosaic=lerp(motion.mosaic,Number(jove.flat),f);
  else delete jove.mosaic;
}
function readJovian(body,h){
  const minute=h?.has('minute')?Number(h.get('minute')):NaN;
  const transit=body===tripleTransit.id;
  const valid=transit?minute>=transitStart&&minute<=transitEnd:minute>=0&&minute<=jovianMinutes;
  const weights=h?.get('jview')?.split(',').map(Number);
  const sum=weights?.reduce((a,b)=>a+b,0);
  const partial=weights?.length===7&&abs(sum-1)<1e-5&&weights.every(n=>n>=0&&n<=1);
  const mosaic=h?.has('mosaic')?Number(h.get('mosaic')):NaN;
  const depart=h?.has('depart')?Number(h.get('depart')):NaN;
  return {minute:valid?minute:transitPeak,actual:h?.get('sizes')==='true',
    depart:partial&&depart>=0&&depart<=jovianMinutes?depart:undefined,
    pass:h?.get('pass')!=='0',
    mosaic:mosaic>=0&&mosaic<=1?mosaic:undefined,
    flat:h?.has('surface')?h.get('surface')==='flat':!!galileanSite(body),
    layout:partial?mul(weights,1/sum):jovianLayout(body)};
}
function jovianHash(){
  const {minute,layout,actual,flat,mosaic}=visit.jove;
  const partial=!layout.every((v,i)=>abs(v-jovianLayout(visit.body)[i])<1e-7);
  return (minute===transitPeak?'':'&minute='+Number(minute.toFixed(5)))+
    (actual?'&sizes=true':'')+
    (visit.jove.depart!=null?'&depart='+Number(visit.jove.depart.toFixed(5)):'')+
    (visit.jove.pass?'':'&pass=0')+
    (mosaic!=null&&mosaic!==Number(flat)?'&mosaic='+Number(mosaic.toFixed(7)):'')+
    (!!galileanBody(visit.body)&&flat!==!!galileanSite(visit.body)?'&surface='+(flat?'flat':'lit'):'')+
    (partial?'&jview='+layout.map(v=>Number(v.toFixed(7))).join(','):'');
}
function continueJovian(from,previous){
  if(!previous)return;
  const {body,jove}=visit;
  jove.actual=previous.actual;
  jove.pass=previous.pass;
  if(body!==tripleTransit.id||previous.minute>=transitStart&&previous.minute<=transitEnd)
    jove.minute=previous.minute;
  if(body===from)jove.flat=previous.flat;
}
function jovianPose(body){
  if(jovianDisk(body))return jupiterPose(body,visit.time);
  const epoch=jovianState(visit.jove.minute);
  if(body===tripleTransit.id)return globePose(epoch.earth);
  if(body===galileanSystem.id)return globePose(norm(jovianVector([.81,.59,.19])));
  const o=galileanBody(body),site=galileanSite(body),m=epoch.moons[o.index];
  const normal=surfaceNormal(m.frame,o.site);
  if(site)return globePose(normal);
  const look=add(add(epoch.sun,normal,.6),epoch.frame.north,.17);
  return globePose(norm(look));
}
function jovianZoom(body){
  const site=galileanSite(body);
  if(site)return site.id==='pwyll'?2.28:1.75;
  return body===tripleTransit.id?1.16:body===redSpot.id?2.6:1;
}
function setJovianMinute(minute,center=false){
  const transit=inTransit(),atEarth=transit&&(center||anim||dot(getCam().back,jovianState(visit.jove.minute).earth)>.99999999);
  visit.jove.minute=clamp(minute,transit?transitStart:0,transit?transitEnd:jovianMinutes);
  // A solar approach derives its destination directly from the clock.
  // Local transfers interpolate to a stored pose instead.
  if(atEarth&&!anim?.solarRoute)Object.assign(anim?.s||state,jovianPose(tripleTransit.id));
  dirty=true;
}
function advanceJovian(dt){
  const transit=inTransit(),end=transit?transitEnd:jovianMinutes;
  setJovianMinute(visit.jove.minute+dt*(transit?1.5:220));
  if(visit.jove.minute>=end)setVisitPlaying(false);
}
function seekJovian(value){
  setJovianMinute(inTransit()?lerp(transitStart,transitEnd,value):jovianMinutes*value);
}
function jovianPlayLabel(){
  return inTransit()?'transit':jovianClock()?'orbits':'rotation';
}
function jovianClockText(minute){
  const t=floor(minute+1e-7),days=floor(t/1440);
  const two=n=>String(n).padStart(2,'0');
  const date=days<13?19+days+' Jan':days-12+' Feb';
  const text=two(floor(t/60)%24)+':'+two(t%60)+' UT';
  return {date,text};
}
function jovianTimeHud(){
  const {minute}=visit.jove,{date,text}=jovianClockText(minute);
  const phase=inTransit()?(minute-transitStart)/(transitEnd-transitStart):minute/jovianMinutes;
  const clock=$('#orbit-clock'),title=$('#track-title'),range=$('#orbit-phase');
  if(title.textContent!==date)title.textContent=date;
  if(clock.textContent!==text)clock.textContent=text;
  if(+range.value!==round(phase*10000))range.value=round(phase*10000);
  range.setAttribute('aria-valuetext',date+' 2015 · '+text);
}
const closeZoomForMoon=o=>o===galileans[1]&&pwyllPass.field?pwyllPass.zoom:o.tile?.zoom;
function initJovianControls(){
  for(const [id,t] of [['early',transitMinute],['peak',transitPeak],['late',7630]]){
    $('#transit-'+id).onclick=()=>{
      adjustVisitClock();
      if(!anim&&visit.jove.layout[2]<1)openVisit(tripleTransit.id);
      setJovianMinute(t,true);dirty=true;save();
    };
  }
  $('#actual-sizes').onclick=()=>{
    visit.jove.actual=!visit.jove.actual;dirty=true;save();
  };
  $('#surface-light').onclick=()=>{
    if(anim?.jovian)delete anim.jovian.mosaic;
    delete visit.jove.mosaic;
    visit.jove.flat=!visit.jove.flat;dirty=true;save();
  };
  $('#moon-landmark').onclick=()=>{
    const o=galileanBody(visit.body);
    if(o)openVisit(o.site.id);
  };
  $('#moon-close').onclick=()=>{
    const o=galileanBody(visit.body);
    if(!o?.tile)return;
    const zoom=closeZoomForMoon(o),back=visit.mag>=zoom*.92||visit.mag>=o.tile.zoom*.92&&!galileanSite(visit.body);
    if(o===galileans[1]&&!back)visit.jove.pass=true;
    openVisit(o.site.id,false,back?0:zoom);
  };
  $('#moon-pass').onclick=()=>{
    visit.jove.pass=!visit.jove.pass;lastHud=-1;dirty=true;save();
  };
  for(const o of galileans)$('#pick-'+o.id).onclick=()=>openVisit(o.id);
}
function releaseLandmark(){
  if(focus===mars)visit.body='mars';
  if(focus!==jupiter)return;
  if(visit.body===redSpot.id)visit.body=jupiter.id;
  const o=galileanBody(visit.body);
  if(o)visit.body=o.id;
}

function satelliteHud(body,moon){
  const {minute,flat,actual}=visit.jove;
  const epoch=jovianState(minute);
  const set=(id,value)=>{
    const slot=$(id);
    if(slot.textContent!==value)slot.textContent=value;
  };
  if(inTransit()){
    for(const [id,t] of [['early',transitMinute],['peak',transitPeak],['late',7630]])
      $('#transit-'+id).setAttribute('aria-pressed',abs(minute-t)<.01);
    const n=epoch.moons.filter(m=>!!m.shadow).length;
    const count=n+' shadow'+(n===1?'':'s');
    set('#transit-note',!flags.model?'Shadows off':opalReady()?count+' · JPL':
      opalMap.failed||jupiterRaster.failed?'Map unavailable':'Loading clouds…');
    const fallback=opalMap.failed||jupiterRaster.failed?'Map unavailable':'Loading maps';
    return {name:body.name,en:!opalReady()?fallback:flags.model?'Modeled shadows':'Shadows off',
      source:'24 Jan 2015',note:'JPL + OPAL'};
  }
  for(const o of galileans)$('#pick-'+o.id).setAttribute('aria-pressed',o===moon);
  if(!moon){
    const trueScale=actual||!flags.model;
    $('#actual-sizes').hidden=!flags.model;
    $('#actual-sizes').setAttribute('aria-pressed',trueScale);
    set('#size-note',trueScale?'True proportions':'Bodies enlarged');
    return {name:body.name,en:'JPL · Ephemeris',source:'2015',note:'Jupiter system'};
  }
  const {frame}=epoch.moons[moon.index];
  const ready=satelliteField(moon)&&!moon.map.renderFailed;
  const fallback=moonDetail.target===moon&&moonDetail.failed;
  const failed=moon.map.renderFailed||moon.map.failed&&fallback;
  const lit=flags.model&&!flat;
  const v=getCam().back,west=(360-Math.atan2(dot(v,frame.east),dot(v,frame.front))/RAD)%360;
  const lat=Math.asin(clamp(dot(v,frame.north),-1,1))/RAD;
  set('#moon-coords',abs(lat).toFixed(1)+'° '+(lat<0?'S':'N')+' · '+(west>=359.95?0:west).toFixed(1)+'° W');
  const tile=moon.tile,site=body===moon.site;
  const back=tile&&(visit.mag>=closeZoomForMoon(moon)*.92||!site&&visit.mag>=tile.zoom*.92);
  const frameReady=moon===galileans[1]&&pwyllPass.field;
  $('#moon-close').hidden=!tile||!ready||!back&&(!site||tile.failed&&!frameReady);
  set('#moon-close',back?'Step back':'Close-up');
  const [u,mapY]=moonMapUV(moon,-west*RAD,dot(v,frame.north));
  const inFrame=frameReady&&visit.mag>4.25&&passOpacity(u,mapY)>.5;
  $('#moon-pass').hidden=!inFrame;
  $('#moon-pass').setAttribute('aria-pressed',visit.jove.pass);
  let native=false;
  if(tile?.field&&visit.mag>3.25){
    const [left,top,span]=tile.uv;
    native=tileMix((u-left)/span,(mapY-top)/(2*span))===1;
  }
  const inferred=ready&&!native&&!inFrame&&globeSample(satelliteField(moon),u,mapY,3,4)<127.5;
  const note=inferred?'Inferred color':moon===galileans[1]&&pwyllPass.failed&&visit.mag>22?'E6 unavailable':
    inFrame&&visit.jove.pass?(galileoBlend()<1?'E6 · Blended':'E6 · 242 m grid'):
    native?'USGS · '+tile.pitch+' grid':site&&tile?.failed?'Global map only':fallback?'Overview only':moon.credit;
  set('#moon-caption',ready?note:failed?'No map':'Loading…');
  set('#moon-landmark','Locate '+moon.site.name);
  $('#moon-landmark').setAttribute('aria-pressed',site);
  $('#surface-light').setAttribute('aria-pressed',lit);
  $('#surface-light').hidden=!flags.model||!ready;
  return {name:body.name,en:ready?inferred?'Inferred color':lit?'Simulated light':inFrame&&visit.jove.pass?'Galileo · Orbit 6':'USGS · Mosaic':failed?'No map':'Loading map',
    source:body===moon?moon.metric:moon.name,note:body===moon?'Semimajor axis':'Feature center'};
}

function pickJovian(hit,x,y){
  if(hit===jupiter){
    if(jovianDisk(visit.body))centerJupiter(x,y);
    else if(!inTransit())openVisit(jupiter.id);
    else selectObject(tripleTransit);
    return;
  }
  if(galileanBody(visit.body)!==hit){openVisit(hit.id);return}
  const p=hot.find(target=>target.o===hit)?.p;
  if(!p||!satelliteField(hit)||hit.map.renderFailed){selectObject(hit);return}
  const v=globeRay(getCam(),(x-p.x)/p.size,(p.y-y)/p.size);
  if(!v)return;
  visit.body=hit.id;dismiss();showHover(null);
  travel({...state,...globePose(v)},level,640);
}

function galileanDetails(o){
  const notes=document.createElement('section'),sat=galileanBody(o.id);
  if(sat){
    notes.innerHTML=m31Row('Mean radius',sat.radius.toLocaleString('en-US')+' km')+
      m31Row('Orbital period',sat.period.toFixed(3)+' days')+
      '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://planetarynames.wr.usgs.gov/Feature/'+sat.site.feature+'">USGS · '+sat.site.name+' ↗</a>'+
      $('#jovian-surfaces').innerHTML;
    const target=o===sat?sat.site:sat;
    const button=document.createElement('button');
    button.className='companion';
    button.innerHTML=icon('locate')+'View '+target.name;
    button.onclick=()=>openVisit(target.id);
    detail.append(button);
  }else{
    notes.innerHTML=$('#jovian-ephemeris').innerHTML;
  }
  detail.append(notes);
}

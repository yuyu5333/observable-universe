'use strict';
// CelesTrak GP elements are fitted in TEME. Keep the SGP4 time independent
// of the illustrative Earth–Moon clock. Only Now uses the system clock.
const orbitGroup={id:'satellites',host:'earth',stage:0,name:'Satellites',en:'ISS, Tiangong and more',
  kind:'Earth orbit',metric:'4 spacecraft',
  aliases:['Satellite','Artificial satellite','Artificial satellites','Space station','Space stations','Spacecraft',
    'Low Earth orbit','LEO','Orbits','\u536b\u661f','\u4eba\u9020\u536b\u661f','\u7a7a\u95f4\u7ad9'],
  desc:'Follow two space stations, a telescope and an Earth observatory on the same UTC clock. Select a point or a name to join it in orbit.'};
const orbiters=[
  {id:'iss',name:'ISS',en:'International Space Station',norad:25544,kind:'Space station',tint:'#73f7e0',
    aliases:['Zarya','\u56fd\u9645\u7a7a\u95f4\u7ad9'],reference:'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/',
    desc:'Look for the long truss carrying eight main solar arrays. Rotate the model to find the seven windows of the Cupola on the Earth-facing side of the pressurized modules.'},
  {id:'tiangong',name:'Tiangong',en:'China Space Station',norad:48274,kind:'Space station',tint:'#ffc985',
    aliases:['CSS','Tianhe','Chinese Space Station','Tiangong Space Station','\u5929\u5bab','\u5929\u5bab\u7a7a\u95f4\u7ad9','\u4e2d\u56fd\u7a7a\u95f4\u7ad9'],
    reference:'https://english.spacechina.com/n17212/c3655792/content.html',
    desc:'The Tianhe core and the Wentian and Mengtian laboratories form a T. The orbit follows the catalog entry for Tianhe, which moves with the assembled station.'},
  {id:'hubble',name:'Hubble',en:'Hubble Space Telescope',norad:20580,kind:'Telescope',tint:'#a4c9ff',
    aliases:['HST','\u54c8\u52c3','\u54c8\u52c3\u671b\u8fdc\u955c','\u54c8\u52c3\u7a7a\u95f4\u671b\u8fdc\u955c'],
    reference:'https://science.nasa.gov/resource/hubble-space-telescope-3d-model/',
    desc:'The telescope circles Earth above the two stations. Its orbit stays closer to the equator. Look for its open aperture door and the arrays on either side of the barrel.'},
  {id:'landsat-9',name:'Landsat 9',en:'Earth observation',norad:49260,kind:'Satellite',tint:'#dbaaff',
    aliases:['OLI-2','TIRS-2','\u9646\u5730\u536b\u661f9\u53f7'],reference:'https://science.nasa.gov/mission/landsat/outreach/landsat-9-3d-model/',
    desc:'Look for the long solar wing on one side. Zoom in on the two Earth-facing sensors, the OLI-2 optical imager and the TIRS-2 thermal infrared instrument. Landsat 9 follows a nearly polar, retrograde orbit.'}
];
function orbitalRecord(gp){
  // json2satrec uses a JS Date for initialization. Retain the fractional
  // millisecond of the OMM epoch when computing elapsed minutes.
  const epoch=Date.parse(gp.EPOCH+'Z')+Number('0.'+gp.EPOCH.slice(23));
  return {gp,epoch,rec:satellite.json2satrec(gp),period:86400/gp.MEAN_MOTION};
}
for(const o of orbiters){
  const data=orbitalRecord(orbitElements.find(row=>row.NORAD_CAT_ID===o.norad));
  Object.assign(o,{stage:0,host:'earth',data});
  o.aliases.push(String(o.norad),'NORAD '+o.norad,'Artificial satellite','Spacecraft','\u4eba\u9020\u536b\u661f');
}
catalog.push(orbitGroup,...orbiters);
const orbiter=id=>orbiters.find(o=>o.id===id);
const isEarthOrbit=id=>id===orbitGroup.id||!!orbiter(id);
const orbitJulian=ms=>2440587.5+ms/86400000;
// Rotate (X,Y,Z) to the atlas convention (X,Z,-Y), preserving handedness.
const orbitAxes=({x,y,z})=>[x,z,-y];
function orbitFrame(ms){
  const jd=orbitJulian(ms),a=satellite.gstime(jd);
  // Low-precision apparent solar direction for illustration, UTC ≈ UT1.
  const d=jd-2451545,anomaly=(357.528+.9856003*d)*RAD;
  const lon=(280.46+.9856474*d+1.915*sin(anomaly)+.02*sin(2*anomaly))*RAD;
  const tilt=(23.439-.0000004*d)*RAD;
  const sun=[cos(lon),sin(lon)*sin(tilt),-sin(lon)*cos(tilt)];
  return {front:[cos(a),0,-sin(a)],east:[-sin(a),0,-cos(a)],north:[0,1,0],sun};
}
function orbitVector(data,ms){
  return satellite.sgp4(data.rec,(ms-data.epoch)/60000);
}
function orbitSubpoint(position,ms){
  const geo=satellite.eciToGeodetic(position,satellite.gstime(orbitJulian(ms)));
  return {lat:geo.latitude/RAD,lon:geo.longitude/RAD,height:geo.height};
}
function orbitSample(o,ms,data=o.data){
  const state=orbitVector(data,ms);
  if(!state?.position)return null;
  const {position,velocity}=state,{x,y,z}=position;
  const xyz=orbitAxes(position),vel=orbitAxes(velocity);
  return {teme:[x,y,z],xyz,vel,speed:hypot(...vel),...orbitSubpoint(position,ms)};
}

const orbitStart=Date.parse('2026-12-29T12:00:00Z'),orbitEnd=orbitStart+86400000;
const orbitOpening=Date.parse('2026-12-29T22:44:30Z');
const orbitPose=()=>globePose(sky(-120,-45));
const orbitRates=[1,30,180,600];
function readOrbitClock(h){
  const stamp=h?.get('utc'),rate=Number(h?.get('rate'));
  const ms=stamp?.endsWith('Z')?Date.parse(stamp):NaN;
  if(h?.has('gp')){
    // Shared views never cause an external request. Restore a frozen
    // estimate only if the same elements are already available locally.
    for(const cache of [orbitCache(),{rows:orbitElements}]){
      try{
        const fresh=cachedOrbits(cache,ms);
        if(orbitBatchId(fresh)===h.get('gp'))return {fresh,ms,rate:1,archive:{ms:orbitOpening,rate:180,playing:false}};
      }catch{}
    }
    return {ms:orbitOpening,rate:180,unavailable:'Saved elements unavailable'};
  }
  return {ms:ms>=orbitStart&&ms<=orbitEnd?ms:orbitOpening,rate:orbitRates.includes(rate)?rate:180};
}
function orbitClockHash(){
  const {ms,rate,fresh}=visit.leo;
  return '&utc='+new Date(ms).toISOString()+(fresh?'&gp='+orbitBatchId(fresh):'&rate='+rate)+(visit.ground?'&track=1':'');
}
function seekOrbit(part){
  visit.leo.ms=lerp(orbitStart,orbitEnd,clamp(part));
  dirty=true;
}
function advanceOrbitClock(dt){
  const t=visit.leo;
  if(t.fresh){
    const now=Date.now();
    if(!orbiters.every(o=>orbitFresh(t.fresh[o.id],now))){
      setVisitPlaying(false);
      statusMsg('Elements expired · Return to replay and choose Now to refresh');
      return;
    }
    t.ms=now;dirty=true;return;
  }
  t.ms=min(orbitEnd,t.ms+dt*t.rate*1000);
  if(t.ms>=orbitEnd){
    if(anim)anim.playOrbit=false;
    setVisitPlaying(false);
  }
  dirty=true;
}
function initOrbitControls(){
  initOrbitMap();
  $('#orbit-now').onclick=toggleOrbitNow;
  $('#orbit-dawn').onclick=jumpToDawn;
  for(const o of orbiters){
    const el=document.createElement('button');
    el.textContent=o.name;el.id='follow-'+o.id;
    el.title=o.en+' · NORAD '+o.norad;
    el.setAttribute('aria-label','Follow '+o.name);
    el.style.setProperty('--tint',o.tint);
    el.onclick=()=>openVisit(o.id);
    $('#orbit-fleet').append(el);
  }
  $('#orbit-speed').onclick=()=>{
    const t=visit.leo;
    t.rate=orbitRates[(orbitRates.indexOf(t.rate)+1)%orbitRates.length];
    dirty=true;save();
  };
}
function orbitHud(panel){
  const {ms,rate,fresh,requesting,unavailable}=visit.leo,body=orbiter(visit.body);
  const stamp=new Date(ms).toISOString();
  const clock=stamp.slice(11,19)+' UTC';
  const date=stamp.slice(0,10);
  const key=['orbit',visit.body,flags.model,rate,!!fresh,!!requesting,visit.ground].join('|');
  if(panel.view!==key){
    panel.view=key;
    const dest=$('#visit-destinations');
    dest.replaceChildren();
    for(const [id,label] of [['earth','Earth'],[orbitGroup.id,'All orbits']]){
      const el=document.createElement('button');
      el.textContent=label;el.setAttribute('aria-pressed',id===visit.body);
      el.onclick=()=>openVisit(id);dest.append(el);
    }
    for(const o of orbiters)$('#follow-'+o.id).setAttribute('aria-pressed',body===o);
    $('#orbit-map-toggle').setAttribute('aria-expanded',visit.ground);
    $('#orbit-map-toggle').title=(visit.ground?'Hide':'Show')+' ground tracks';
    const now=$('#orbit-now');
    now.textContent=fresh?'Replay':requesting?'Loading…':'Now';
    now.disabled=!!requesting;
    now.title=fresh?'Return to the dated replay':'Estimate current positions using recent CelesTrak data';
    now.setAttribute('aria-label',fresh?'Return to replay':'Estimate positions now');
    if(fresh)$('#track-title').textContent='CelesTrak · 1×';
    const speed=$('#orbit-speed');
    speed.textContent=rate+'×';
    speed.title='Playback speed · Click for '+orbitRates[(orbitRates.indexOf(rate)+1)%orbitRates.length]+'×';
    speed.setAttribute('aria-label','Playback speed '+rate+'×. Change speed');
    $('#orbit-track').hidden=$('#orbit-play').hidden=$('#orbit-note').hidden=false;
    $('#orbit-phase').setAttribute('aria-label','Satellite replay time in UTC');
    setVisitPlaying(visit.playing);
  }
  const range=$('#orbit-phase');
  range.value=round(10000*(ms-orbitStart)/(orbitEnd-orbitStart));
  range.setAttribute('aria-valuetext',date+' · '+clock);
  $('#orbit-clock').textContent=clock;
  const info=$('#orbit-note');
  const p=body&&orbitSample(body,ms,orbitData(body));
  if(visit.ground&&!immersive)drawOrbitMap(body,ms);
  const coord=(x,a,b)=>abs(x).toFixed(1)+'°'+(x<0?b:a);
  const light=p&&craftSunlight(p.xyz,orbitFrame(ms).sun);
  const sky=light<.1?'In shadow':light<.9?'Penumbra':'Sunlit';
  info.textContent=date+'  ·  '+(p?coord(p.lat,'N','S')+'   '+coord(p.lon,'E','W')+'  ·  '+sky:'Select a spacecraft to follow');
  if(unavailable)info.textContent=date+'  ·  '+unavailable;
  if(!p)return {name:'Earth orbit',en:fresh?'SGP4 · Estimate':'SGP4 · Orbit replay',source:'4 spacecraft',note:'CelesTrak GP'};
  return {name:body.name,en:(fresh?'SGP4 estimate':'SGP4 replay')+(flags.model?' · 3D model':' · Locator'),
    source:round(p.height)+' km altitude',note:p.speed.toFixed(2)+' km/s'};
}
function orbitDetails(o){
  const notes=document.createElement('section');
  const source='https://celestrak.org/NORAD/documentation/gp-data-formats.php';
  const link=(href,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+href+'">'+title+'</a>';
  const record=o.data&&orbitData(o);
  const elements=record?'<div class="measure">NORAD ID<b>'+o.norad+'</b></div>'+
    '<div class="measure">Inclination<b>'+record.gp.INCLINATION.toFixed(2)+'°</b></div>'+
    '<p>Element epoch · '+record.gp.EPOCH.replace('T',' ')+' UTC</p>':'';
  notes.innerHTML=elements+'<p><b class="ev-inf">Derived</b> · SGP4 estimates from '+link(source,'CelesTrak GP')+
    (visit.leo?.fresh?' elements within 48 hours of the selected time.':' elements dated 29 December 2026. The 24-hour replay starts at 12:00 UTC.')+
    ' Maneuvers and drag can shift the actual tracks. No live telemetry.</p>'+
    '<p>Height is relative to WGS‑84. Speed uses the inertial frame. Coordinates mark the point directly below the vehicle.</p>'+
    '<p><b class="ev-sim">Illustrated</b> · Enlarged spacecraft, attitude and lighting. Docked vehicles and equipment may differ. Earth uses earlier NASA maps and a fixed cloud forecast with simulated fine detail.</p>'+
    (record?link(o.reference,'Spacecraft reference')+' · ':'')+link('https://github.com/shashwatak/satellite-js','SGP4 library');
  detail.append(notes);
}

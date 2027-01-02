'use strict';
// Position in the Mars frame, in km. Use a circular, synchronous,
// equatorial orbit at the MAR099 mean semimajor axis. Both the phase
// and fast camera path are illustrative, with no observing date.
const phobosCourse={
  phase:.448,meridian:56.2,orbit:9375,
  begin:22.4,entry:45.5,
  get axes(){return moonFrame(0,this.meridian)}
};
// Time, azimuth of the observer from the Mars–Phobos line, distance
// from the satellite center (km), latitude of the observer. The curve
// leaves the radial line to face the leading hemisphere and Stickney.
// The terrain module and this flight may download in either order.
let phobosTrack;
function encounterTrack(){
  return phobosTrack??=[
    [22.4,0,bEyeDistance*marsDatum*.001-phobosCourse.orbit,0],
    [24.8,1.4,3400,1.2],[27,6,604,3.2],[29,13,139,5.8],
    [31,23,57,8.6],[33.1,47,41,12],[35.1,83,37,13.4],
    [37.65,131,33,5.8],[38.58,136,32.5,-8.4],[39.6,119,38,-29],
    [40.52,84,46,-41],[41.87,28,77,-19.5],[43.22,0,246,0]
  ];
}
function marsFlightStops(){
  const {stops}=solarFlightStops(scales[2],mars);
  const r=scales[0]/closeZoom(mars);
  Object.assign(stops[0],{title:'Milky Way',kicker:'Simulated flight · 67 s',
    note:'Follow the Sun to Mars, pass the largest crater on Phobos and land beside Perseverance.'});
  stops.at(-1).note='Look for Mars, the fourth planet from the Sun. Planet sizes are exaggerated here.';
  stops.push(
    {key:'mars',r,t:22,hold:.4,kind:'sim',title:'Mars',kicker:'Simulated light · Time compressed',
      note:'We’re heading toward Phobos, the larger and closer of the two Martian moons.'},
    {key:'phobos',r,t:30.8,hold:0,kind:'inf',title:'Phobos',kicker:'DLR shape model · Simulated flyby',
      note:'A full orbit takes less than eight hours. This flight uses a fixed, illustrative orbital phase.'},
    {key:'stickney',r,t:37.65,hold:0,kind:'inf',title:'Stickney crater',kicker:'DLR shape model · Simulated light',
      note:'At about 9 km across, Stickney is the largest crater on Phobos. Look for the smaller crater inside it.'},
    {key:'jezero-orbit',r,t:45.5,since:40.42,hold:0,kind:'sim',title:'Back toward Mars',kicker:'Simulated flight · Jezero Crater',
      note:'Our destination is a former lake basin near the edge of Isidis Planitia.'},
    {key:'delta',r,t:53.7,hold:0,kind:'sim',title:'Jezero Crater',kicker:'Simulated descent · Mars',
      note:'The camera turns to follow the ground toward a recorded stop of the Perseverance rover.'},
    {key:'perseverance',r,t:61.3,hold:0,kind:'sim',title:'Perseverance',kicker:'Rover position · Sol 13',
      note:'The landing uses a surveyed height field. The rover, small rocks, lighting and camera path are simulated.'},
    {key:'boots',r,t:65.7,since:65.68,hold:1.3,kind:'sim',title:'On Mars',kicker:'Jezero · Walk on the surface',
      note:'Choose Navcam to measure real rocks. B shows the suit. G takes you back into the air.'}
  );
  return stops;
}
function flybyCaption(chapter){
  if(chapter.key!=='phobos'&&chapter.key!=='stickney')return chapter;
  if(!phobosSurvey.brightness)return chapter;
  return {...chapter,kicker:'DLR shape · HRSC mosaic · Simulated light'};
}
function prepareMarsRoute(path,h,patch){
  const orbit=h?readOrbit(h):atOpeningPose()?state.orbit:0;
  path.launch={...openingPose,orbit};
  path.patch=patch;
  path.mosaic=false;
  bindPhobosStudy();
  loadMarsMaps(false,true);
  if((Number(h?.get('t'))||0)<42)loadPhobosImage();
  path.lens=null;
  focus=null;resetVisit('mars',phobosCourse.phase);
  state={...baseState(),...path.launch};
  setWorldTarget(scales[2],targetAt(scales[2]));
  frameAtlas();
  const landing=phobosCourse.axes;
  path.inbound={
    from:journeyOrigin(getCam()),target:mars,body:'mars',direct:true,
    phase:phobosCourse.phase,solar:path.solar,mag:1,
    stops:path.stops,earth:path.stops.find(p=>p.key==='mars'),
    destination:globePose(surfaceNormal(marsFrame(phobosCourse.phase),landing))
  };
}
function marsFlybyPose(time,path){
  const local=time>=phobosCourse.begin;
  $('#inspect-phobos').hidden=!!path.study||time<28||time>42.25;
  if(!local&&visit.walk){endWalk(false);state=baseState()}
  $('main').classList.toggle('in-transit',local);
  if(!local||!visit.walk){
    const r=earthFlightPose(min(time,phobosCourse.begin),path.inbound);
    if(!local)return r;
    frameAtlas();
    const h=new URLSearchParams('visit=jezero&start=ground&descent=1&play=0');
    const s=visit.walk=expeditionModel(marsLanding(h,'jezero'),h,path.patch);
    $('main').classList.add('walking');$('#walk').hidden=false;
    expeditionControls(s);walkMode(s);$('#walk-sheet').hidden=true;
    startDescent(s,h);
    s.planet.satellite=true;
    s.flight.approach.perspective=true;
  }
  syncMarsFlyby(visit.walk,time,path);
  return path.inbound.earth.r;
}
function flybyScale(t,path){
  const f=visit.walk?.flight;
  if(!f)return focus===mars?'Mean solar distance · 1.52 AU':'';
  if(f.encounter&&t<42.65){
    const km=f.encounter.range;
    return 'Phobos center · '+(km<100?km.toFixed(1):round(km).toLocaleString('en-US'))+' km';
  }
  if(f.height<.01)return 'Jezero · Touchdown';
  return 'Altitude · '+(f.height<1000?f.height.toFixed(f.height<10?1:0)+' m':round(f.height/1000).toLocaleString('en-US')+' km');
}
function syncMarsFlyby(s,t,path=journey){
  const f=s.flight,a=f.approach;
  if(!phobosSurvey.brightness&&!path.mosaic&&t<42){
    path.mosaic=true;
    if(!phobosSurvey.loading)loadPhobosImage();
  }
  path.lens=[W,H,immersive];
  const cy=immersive?.5:H<=540?.357:.389;
  if(t<phobosCourse.entry){
    frameAtlas();
    const entry=entryCamera(phobosCourse.axes,true);
    const base=encounterPose(t,entry,a.lock.end,cy);
    const pass=path.study?studyPose(base,path.study):base;
    f.encounter=pass;
    f.height=f.riseTo=pass.height;
    f.ortho=1-smooth((t-phobosCourse.begin-.45)/2.4);
    f.chart=1-smooth((t-phobosCourse.begin)/1.66);
    f.time=0;f.speed=0;f.offX=pass.x;f.offY=pass.y;
    s.zoom=pass.zoom;
    marsSunAt(s,pass.anchor);
    return;
  }
  if(f.encounter){f.encounter=null;marsSunAt(s,expeditionPoint(s))}
  Object.assign(a,{bearing:0,zoom:1.08,x:0,y:cy-.5});
  flyDescent(s,clamp(t-phobosCourse.entry,0,f.seconds),0);
}
function leaveMarsRoute(path){
  $('main').classList.remove('in-transit');
  resetPhobosStudy();
  path.patch=path.inbound=null;
  const s=visit.walk;
  if(!s){resumeAtlasSurveys();return}
  if(immersive)setImmersive(false);
  const f=s.flight;
  const range=f.encounter?.range;
  if(f.encounter)releaseEncounter(s);
  if(f.time>=f.seconds-.001)finishDescent(s);
  else{
    moonBrake(s);
    // Free-flight gears are ground speeds. A small movement on Mars
    // sweeps nearly three times the distance at the orbit of Phobos.
    if(range<950)f.step=range<80?3:range<270?4:5;
  }
  walkPanel(s,'');
}

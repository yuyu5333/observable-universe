'use strict';
// The existing Earth flight stops at a modern LRO map. Keep that trip
// intact and reuse its first 36 seconds for a longer journey on foot.
const moonEntryTime=36.5,moonArrivalTime=60.65;
const lunarArrivals={
  'apollo-11':['Sea of Tranquility','Eagle','Try Laser echo at the reflector, or press B to see your suit beside Eagle.'],
  'change-4':['Von Kármán crater','Chang’e 4','Choose Drive Yutu 2 to take the rover across the floor of Von Kármán crater.'],
  'change-6':['Apollo basin','Chang’e 6','Press V to look back at the lander through the small rover’s camera.'],
  'blue-ghost':['Mare Crisium','Blue Ghost','Press V to replay the eclipse seen from the lander in March 2025.']
};
function lunarFlightStops(h){
  const site=siteById(lunarFlightSite(h));
  const stops=earthFlightStops(scales[2]),arrival=stops.at(-1),r=arrival.r;
  const [basin,craft,note]=lunarArrivals[site.id];
  Object.assign(stops[0],{kicker:'Simulated flight · 62 s',
    note:'Follow the Sun to Earth, cross to the Moon and touch down beside '+craft+'.'});
  Object.assign(arrival,{key:site.id,title:site.name,kicker:'Landing coordinates · LRO maps',
    note:'The camera turns toward '+basin+'. This approach uses modern surveys and time-compressed lighting.'});
  stops.push(
    {t:40.7,since:37.6,key:'lunar-orbit',r,hold:0,kind:'sim',title:'Lunar orbit',kicker:'LOLA terrain · Simulated light',
      note:'Watch the horizon curve as the camera tilts forward. Terrain samples become more closely spaced on approach.'},
    {t:47.35,since:46.8,key:'lunar-basin',r,hold:0,kind:'inf',title:basin,kicker:'Lunar relief · Simulated flight',
      note:'The broad relief comes from laser altimetry. Smaller craters and surface texture include simulated detail.'},
    {t:54.8,since:54.42,key:'lunar-module',r,hold:0,kind:'sim',title:craft,kicker:'LROC terrain · Reconstructed lander',
      note:'Look for the lander and its long shadow. Stereo images supply local heights. The hardware and rocks are modeled.'},
    {t:moonArrivalTime,since:moonArrivalTime-.12,key:'boots',r,hold:62-moonArrivalTime,kind:'sim',
      title:'On the Moon',kicker:site.name+' · Explore on foot',note}
  );
  return stops;
}
function prepareLunarRoute(path,h){
  const orbit=h?.has('orbit')?readOrbit(h):atOpeningPose()?state.orbit:0;
  const site=siteById(path.landing.key);
  path.launch={...openingPose,orbit};
  path.lens=null;
  focus=null;resetVisit('earth');
  state={...baseState(),...path.launch};
  setWorldTarget(scales[2],targetAt(scales[2]));
  frameAtlas();
  path.inbound={from:journeyOrigin(getCam()),stops:path.stops,solar:path.solar,
    earth:path.earth,moon:path.moon,landing:path.landing,site,
    sitePhase:site===lunarSites[0]?null:siteLightTime(site)};
  loadLunarMaps();lunarHeights(site);
  if(!(Number(h?.get('t'))>=moonEntryTime))loadEarthMaps();
}
function autoLandingDetail(s,point=s.site){
  s.nac=s.wild?null:nacFootprint(s.site);
  const inset=moonInsetAt(point);
  // A visitor can fly to another site before returning to orbit.
  // Follow that site only when the previous detail was automatic.
  if(s.inset){
    if(!s.inset.automatic||s.inset.def===inset)return;
    s.inset=null;
  }
  if(!inset||window.navigator?.connection?.saveData||!$('#inset-'+inset.id)?.dataset?.map)return;
  moonLoadInset(s,inset);
  if(s.inset)s.inset.automatic=true;
}
function lunarFlightPose(time,path){
  const local=time>=moonEntryTime;
  if(!local&&visit.walk){endWalk(false,true);state=baseState();loadEarthMaps()}
  $('main').classList.toggle('in-transit',local);
  if(!local||!visit.walk){
    const r=earthFlightPose(min(time,moonEntryTime),path.inbound);
    if(!local)return r;
    frameAtlas();
    const site=path.inbound.site;
    const ground=walkGround(site,readWalkGrid(site));
    const s=visit.walk=walkModel(ground,walkMesh(ground));
    s.hasHorizon=!!site.relief;s.visited=true;s.longFlight=true;
    moonInitialize(s);
    autoLandingDetail(s);
    s.flight={mode:'inbound',paused:true,step:0,speed:0,riseTo:0,height:0};
    $('main').classList.add('walking');$('#walk').hidden=false;
    walkMode(s);walkPanel(s,'');
    surveys.wakeStars?.();
  }
  syncLunarFlight(visit.walk,time,path);
  return path.inbound.landing.r;
}
function lunarFlightCaption(chapter){
  if(chapter.key!=='lunar-basin')return earthFlightCaption(chapter);
  const s=visit.walk,r=s&&nacView(s);
  if(r&&r.k>.5&&s.world.distance<2700){
    const step=r.a.step;
    return {kicker:'LROC NAC · '+step+' m grid · Simulated light',kind:'inf',
      note:'The landing zone comes into focus. Stereo images from lunar orbit reveal the slopes of individual crater rims.'};
  }
  const layer=moonActiveInset(s);
  if(layer)return {kicker:'SLDEM2015 · Simulated light',kind:'inf',
    note:'Laser altimetry and stereo images trace this landscape. Sunlight and fine surface texture are simulated.'};
  return chapter;
}
function lunarFlightScale(t,path){
  const f=visit.walk?.flight;
  if(!f)return '';
  if(t>=moonArrivalTime)return path.inbound.site.name+' · Touchdown';
  return 'Altitude · '+(f.height<10?f.height.toFixed(1)+' m':moonRange(f.height));
}

// Seconds, distance back along the ground track (m), altitude (m),
// pitch (rad) and lens multiplier. The last point is the walk spawn.
// These are camera keyframes, independent of any mission trajectory.
const lunarDescent=[
  [36.5,0,620000,-1.5707963267948966,1],
  [39,0,620000,-1.5707963267948966,1],
  [40.7,28300,563000,-1.518,1],
  [42.4,163000,330000,-1.008,1.01],
  [44.25,176000,132000,-.684,1.04],
  [46,90300,50300,-.54,1.08],
  [48.5,22600,13100,-.536,1.11],
  [50.8,5230,3660,-.611,1.12],
  [52.7,1150,1140,-.79,1.095],
  [54,287,375,-.882,1.065],
  [55,128,180,-.91,1.04],
  [56.5,52,63,-.807,1.022],
  [58.4,13,13,-.4,1.01],
  [59.65,3,2.7,-.145,1],
  [60.65,0,0,0,1]
];
// In the atlas the Moon has a parallel projection. Pull a long lens
// inward while keeping the apparent limb and principal point fixed.
// Both renderers then use the same finite perspective camera.
function moonOrbitCamera(s,c){
  const f=s.flight,k=f.lunarLens;
  if(!k)return c;
  return {...c,lunarHeight:(moonRadius+f.height+1.66)/k-moonRadius,focal:c.focal/k};
}
function lunarEntryMap(s,ctx){
  const v=s.flight.moonChart;
  ctx.save();ctx.globalAlpha=v.opacity;drawMoon(v.camera,v.disk,v.frame,ctx);ctx.restore();
}
function syncLunarFlight(s,t,path=journey){
  path.lens=[W,H,immersive];
  const f=s.flight,origin=path.ground?.point||s.world.origin;
  const track=key=>passageCurve(lunarDescent,t,key,key===2||key===1&&t>=44.25);
  const height=max(0,track(2)),set=clamp((t-36.5)/4.2);
  const zoomIn=smooth(set);
  frameAtlas();
  const c=getCam(),{frame,m}=earthMoonGeometry(c,{size:1});
  const angle=entryAxes(c,frame,origin);
  const anchor=path.ground||s.spawn,yaw=anchor.yaw;
  const distance=max(0,track(1));
  const x=anchor.x*zoomIn-distance*sin(yaw),z=anchor.z*zoomIn+distance*cos(yaw);
  const p=moonFrom(origin,x,z);
  const leg=anchor.point&&distance?moonLeg(origin,p):null;
  const twist=leg?shortAngle(moonCourse(leg,1,p)-leg.bearing):0;
  const a=smooth((t-56.4)/4.25);
  const bearing=shortAngle(angle+shortAngle(yaw-angle)*smooth((t-37)/6));
  f.height=f.riseTo=height;
  f.offX=(m.x/W-.5)*(1-zoomIn);
  f.offY=lerp(m.y/H-.5,immersive?0:H<=540?-.143:-.111,zoomIn)*(1-smooth((t-48)/5.5));
  f.lunarLens=t<40.7?.018+.982*zoomIn:0;
  const ratio=1+(height+1.66)/moonRadius;
  const disk=m.size*sqrt(ratio*ratio-(f.lunarLens||1)**2);
  const nominal=min(.895*H,.855*W);
  s.zoom=lerp(disk/nominal,track(4),smooth((t-37)/3.7));
  if(path.ground)s.zoom=lerp(s.zoom,anchor.zoom,a);
  f.moonChart=t<37.6?{camera:c,disk:m,frame,opacity:1-smooth((t-36.55)/1.05)}:null;
  s.x=x;s.z=z;s.yaw=shortAngle(bearing+twist);
  s.tilt=track(3)+a*anchor.tilt;
  s.sunAnchor=anchor.anchor??s.site.lon;
  moonPlace(s,p);
  const daylight=smooth((t-36.5)/10);
  if(daylight<1){
    const world=orbitalSun(frame);
    const local=[dot(world,p.e),dot(world,p.n),dot(world,p.s)];
    s.sun=norm(add(mul(local,1-daylight),s.sun,daylight));
  }
  if(t>=moonArrivalTime){s.tilt=anchor.tilt;s.yaw=yaw}
}
function leaveLunarRoute(path){
  $('main').classList.remove('in-transit');
  path.inbound=null;
  const s=visit.walk;
  if(!s){resumeAtlasSurveys();return}
  if(immersive)setImmersive(false);
  const f=s.flight;
  if(f.height<.001){
    s.flight=null;s.sunAnchor=null;s.trail=[[s.x,s.z]];
    moonPlace(s,s.world.point);
    walkBound(s);moonFollow(s);
  }else{
    alignLunarCamera(s);
    moonBrake(s);
  }
  showMoonwalk(s);walkMode(s);dirty=true;
}

// Keep the landing point on the sphere even when the final kilometers
// cross a pole, a regional mesh boundary or the antimeridian.
function orbitalSun(frame){
  return [dot(frame.sun,frame.east),dot(frame.sun,frame.north),dot(frame.sun,frame.front)];
}
function startMoonDrop(point,h=null){
  const {near,distance}=moonNearest(point);
  const site=lunarSites[near];
  // The nearest mission supplies the walking controls. Rebuild the
  // actual ground at the chosen point before showing any hardware.
  const s=visit.walk=walkModel({site},null);
  s.wild=true;s.atlasLanding=true;s.visited=true;s.longFlight=true;
  s.orbitSun=orbitalSun(lunarFrame(visit.time));
  s.lamp=h?.has('lamp')?h.get('lamp')==='1':dot(s.orbitSun,point.n)<.025;
  moonInitialize(s);
  if(distance>=moonSiteFrame)moonOpenTerrain(s,moonGroundOrigin(point,near,distance));
  // A flight opens above the globe. Its first ground frame will provide
  // the correct terrain origin and the latest downloaded survey.
  moonPlace(s,point,{deferMesh:!h?.has('walk')});
  s.world.selected=point;
  if(!h?.has('walk')){
    const hd=h?.get('hd'),region=moonInsetAt(point);
    s.skipDetail=hd==='0';
    if(!s.skipDetail){
      if(region&&(hd==='1'||hd===region.id))moonLoadInset(s,region);
      else autoLandingDetail(s,point);
    }
    const light=h?.get('light');
    if(/^[012]$/.test(light)){s.orbitSun=null;walkSun(s,+light)}
  }
  s.trail=[[s.x,s.z]];
  const yaw=entryAxes(getCam(),lunarFrame(visit.time),point);
  const ground={point,yaw,tilt:-.135,zoom:1,anchor:point.lon,x:0,z:0};
  s.yaw=yaw;s.tilt=ground.tilt;
  surveys.wakeStars?.();
  showMoonwalk(s);
  if(h?.has('walk')){
    if(!s.world.outside&&!h.has('glide')){
      if(restoreFieldWalk(s,h))moonFollow(s);
    }else{
      const a=h.get('walk').split(',').map(Number);
      if(a.length===7&&a.every(Number.isFinite)){
        s.yaw=shortAngle(a[2]);s.tilt=clamp(a[3],-PI/2,1.52);
        s.zoom=clamp(a[4],.24,8);s.light=clamp(round(a[5]),0,2);
      }
    }
    if(h.get('light')==='local')s.orbitSun=null;
    const anchor=h.get('meridian')?.trim();
    if(anchor&&abs(+anchor)<=180)s.sunAnchor=+anchor;
    walkSun(s,s.light);
    moonInsetLink(s,h);
    moonReadCourse(s,h.get('wayfinder'));
    readSkyEpoch(s,h.get('sky'));
    if(moonSurveyLink(s,h))return;
    if(h.get('glide'))moonRestoreLink(s,h.get('glide'));
    if(!s.flight&&h.get('camera')==='suit')suitStart(s,h.get('pose'));
    greetingLink(s,h);
    if(h.has('atlas')){s.atlasId=h.get('atlas');walkPanel(s,'moon')}
    moonUpdateSite(s);return;
  }
  const f=moonStart(s);
  const rate=Number(h?.get('rate'));
  Object.assign(f,{mode:'descent',lunarPass:{ground},seconds:15,time:0,rate:[.5,2,4].includes(rate)?rate:1,paused:false});
  if(h?.has('t')&&Number.isFinite(+h.get('t'))){
    f.time=clamp(+h.get('t'),0,f.seconds);f.paused=still||h.get('play')!=='1';
  }else if(still||h?.get('start')==='ground')f.time=f.seconds;
  advanceLunarPass(s,0);
  save();
}

// A return from the long flight reuses the same projection handoff.
// Anchor it at the visitor's feet and preserve their view and daylight.
function launchLunarReturn(s){
  const point=s.atlasLanding||s.world.outside?s.world.point:null;
  const ground={point,x:point?0:s.x,z:point?0:s.z,yaw:s.yaw,tilt:s.tilt,zoom:s.zoom,anchor:moonSunMeridian(s)};
  const f=moonStart(s);
  s.lifting=true;s.transition=false;
  if(point){
    s.atlasLanding=true;
    visit.body='moon';visit.leg=1;
    Object.assign(state,lunarPose(visit.time,point));
  }else{
    autoLandingDetail(s);
    visit.body=s.site.id;visit.leg=2;trackSite();
  }
  Object.assign(f,{mode:'ascent',lunarPass:{ground},seconds:9.6,time:0,rate:1,paused:false,step:s.world.pace,speed:0});
  advanceLunarPass(s,0);
}
function advanceLunarPass(s,dt){
  const f=s.flight,p=f.lunarPass,down=f.mode==='descent';
  const before=s.world.point;
  f.time=min(f.seconds,f.time+dt*f.rate);
  const t=lerp(moonEntryTime,moonArrivalTime,down?f.time/f.seconds:1-f.time/f.seconds);
  syncLunarFlight(s,t,p);
  f.speed=dt?moonLeg(before,s.world.point).length/dt:0;
  if(f.time===f.seconds){
    if(down)moonFinish(s);
    else endWalk();
  }else if(down&&dt&&(!f.saved||last-f.saved>650)){f.saved=last;save()}
  dirty=true;
}
function alignLunarCamera(s){
  const f=s.flight;
  const step=clamp(floor(Math.log(max(1,f.height*.6)/8)/Math.log(5)),0,moonSpeeds.length-1);
  if(f.mode==='descent'){
    s.world.selected=f.lunarPass.ground.point;
    s.world.nav=true;
  }
  s.lifting=false;f.lunarPass=null;
  s.world.pace=f.step=step;f.moonChart=null;
  f.moonAlign={x:f.offX,y:f.offY,lens:f.lunarLens||1,t:0,light:s.sun,zoom:s.zoom,last:s.zoom};
  if(still)releaseLunarLens(s,0);
}

// A manual camera keeps the same position and line of sight. Release
// the long lens and the space reserved for subtitles over a short turn.
function releaseLunarLens(s,dt){
  const f=s.flight,v=f.moonAlign;
  const t=still?1:smooth(v.t+=dt/.85);
  f.offX=v.x*(1-t);f.offY=v.y*(1-t);
  f.lunarLens=t<1?lerp(v.lens,1,t):0;
  const d=1+(f.height+1.66)/moonRadius,k=f.lunarLens||1;
  if(v.lens<1&&s.zoom===v.last){
    const factor=v.zoom/sqrt(d*d-v.lens*v.lens);
    const match=factor*sqrt(d*d-k*k),end=factor*sqrt(d*d-1);
    // A narrow atlas disk may need a shorter lens than the free-flight
    // camera permits. Ease to the same limit used by saved glides.
    s.zoom=v.last=t===1?max(.24,end):match+t*max(0,.24-end);
  }
  walkSun(s,s.light);
  if(t<1)s.sun=norm(add(mul(v.light,1-t),s.sun,t));
  else f.moonAlign=null;
  dirty=true;save();
}

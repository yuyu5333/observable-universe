'use strict';
// Solar flights share the inbound camera. Only include distant landmarks
// that lie ahead of the departure point.
function solarFlightStops(r,planet){
  const modeled=flags.model;
  const toJupiter=planet===jupiter;
  const start=r>=12400&&r<220000;
  const stops=[{key:'start',t:0,r,hold:.95,
    kind:modeled?'sim':'inf',title:start?'Milky Way':$('#current').textContent||'Journey to '+planet.name,
    kicker:start&&modeled?'Our galaxy · Illustration':'Flight to '+planet.name,
    note:toJupiter?'Follow the Sun to Jupiter. We’ll cross its cloud bands and trace a moon to a crater on the ice.':
      start?'The Sun is about 26,700 light-years from the center of our galaxy. Follow its light to Earth.':
      'Look for the Sun. Our destination orbits it at a mean distance of one astronomical unit.'}];
  function stop(key,radius,hold,kind,title,kicker,note,travel){
    const a=stops.at(-1);
    const dt=travel??max(2.1,.75+abs(Math.log(a.r/radius))/1.68);
    stops.push({key,t:a.t+a.hold+dt,r:radius,hold,kind,title,kicker,note});
  }
  if(r>2e9)stop('web',440e6,.3,'inf','Cosmic web','2MRS · Inferred distances',
    'Measured redshifts help place nearby galaxies along the line of sight.');
  if(r>5e6)stop('group',scales[3],.45,'inf','Local Group','Estimated distances',
    'The Milky Way and Andromeda belong to the same group of galaxies.');
  if(r>200000)stop('disk',scales[2],.9,modeled?'sim':'inf','Milky Way',
    modeled?'Spiral arms · Illustration':'Galactic landmarks',
    'The Sun lies in the Orion Arm, about halfway from the center to the edge of the bright disk.');
  if(r>200)stop('nearby',75,.8,'obs','Nearby stars','HYG · Stellar catalog',
    'The bright points trace our stellar neighborhood. Proxima Centauri is just over four light-years from the Sun.');
  if(modeled&&r>1.2)stop('oort',18000*AU,.45,'sim','Oort Cloud','Hypothesis · Illustration',
    'Long-period comets hint at a distant reservoir of icy bodies. Its shape and size remain uncertain.');
  stop('solar',scales[0],1.55,'sim','Solar System','Enlarged planets · Illustration',
    toJupiter?'Look beyond Mars for the largest planet. Jupiter orbits the Sun at about five times Earth’s distance.':
      'Eight planets circle the Sun. Look for Earth, the third planet from the Sun, and its Moon.');
  return {stops,stop};
}
function earthFlightStops(r){
  const modeled=flags.model,{stops,stop}=solarFlightStops(r,earth);
  const close=scales[0]/closeZoom(earth);
  stop('earth',close,modeled?4.85:2.6,modeled?'sim':'obs','Earth',
    modeled?'NASA maps · Simulated light':'Blue Marble · July 2004',
    modeled?'Night falls over Asia. NASA’s 2016 night lights meet a July 2004 surface map under model clouds.':
      'This satellite mosaic combines observations from July 2004 with shaded terrain.',4.95);
  if(modeled){
    stop('moon',close,1.2,'obs','Moon','LRO maps · Simulated light',
      'A lunar day lasts nearly a month on Earth. The Moon turns once per orbit, keeping one side toward us.',4.35);
    stop('apollo-11',close,1.7,'obs','Apollo 11','Landing coordinates · LRO maps',
      'Eagle touched down in the Sea of Tranquility in 1969. The camera centers on the site in a modern lunar map.',3.25);
  }
  return stops;
}

// Loading can finish while playback is paused. Never attribute a fallback
// illustration to a survey or narrate a layer that has not arrived yet.
function earthFlightCaption(chapter){
  const fallback=(kicker,note)=>({kicker,note,kind:'sim'});
  if(chapter.key==='earth'){
    const {day,night,cover}=earthMaps;
    if(day.failed)return fallback('Map unavailable · Illustration',
      'The daylight mosaic is unavailable. The globe shows an illustration. Reload to retry.');
    if(!day.image)return fallback('Loading · Illustration',
      'The globe shows an illustration while the satellite mosaic loads.');
    if(flags.model){
      if(night.failed)return fallback('Blue Marble · Simulated light',
        'The night map is unavailable. Sunlight moves across the July 2004 surface mosaic.');
      if(cover.failed)return fallback('Blue Marble · Simulated light',
        'The cloud grid is unavailable. Sunlight moves across the July 2004 surface mosaic.');
      if(!night.image||!cover.image)return fallback('Blue Marble · Simulated light',
        'The July 2004 surface mosaic is visible. The other layers are still loading.');
    }
  }
  if(chapter.key==='moon'||siteById(chapter.key)){
    if(!lunarMaps.color&&lunarMaps.preview)return fallback('Moon preview · Simulated light',
      lunarMaps.lrocFailed?'The full mosaic is unavailable. The Moon uses a low-resolution LROC brightness grid.':
        'The Moon uses a low-resolution LROC brightness grid while the color mosaic loads.');
    if(lunarMaps.lrocFailed)return fallback('Map unavailable · Illustration',
      'The lunar mosaic is unavailable. The globe shows the simulated lunar phase.');
    if(!lunarMaps.color)return fallback('Loading · Illustration',
      'The globe shows the simulated lunar phase while the lunar mosaic loads.');
    if(lunarMaps.lolaFailed)return fallback('LROC · Simulated light',
      'The global relief grid is unavailable. Sunlight falls on a lunar color mosaic.');
  }
  return chapter;
}

const solarView={yaw:-.35,pitch:.29,orbit:0};
function earthFlightPose(time,path){
  const {stops,from,solar,earth:home,moon:companion,landing}=path;
  const targetBody=path.target||earth;
  const r=journeyRadius(stops,time);
  const leg=(a,b)=>smooth((time-a)/max(.001,b-a));
  const depart=leg(stops[0].hold,solar.t);
  const inward=leg(solar.t+solar.hold,home.t);
  const across=companion?leg(home.t+home.hold,companion.t):0;
  const descent=landing?leg(companion.t+companion.hold,landing.t):0;
  const day=companion&&!path.direct?leg(home.t-1.3,home.t+home.hold+1.3):0;
  // Compute these fields from absolute time, so a seek never integrates
  // the spin twice or leaves the landing marker on an earlier chapter.
  visit.time=path.direct?path.phase:day*.164/moon.period;
  if(path.sitePhase!=null&&descent>0){
    const turn=shortAngle((path.sitePhase-visit.time)*TAU)/TAU;
    visit.time=(1+visit.time+turn*descent)%1;
  }
  visit.leg=across+descent;
  const portrait=path.direct?0:smooth((1.63-W/H)/.68);
  visit.mag=path.direct?lerp(1,path.mag,inward):1+(.37-.25*portrait)*day*(1-across)+(.18-.12*portrait)*descent;
  visit.body=targetBody!==earth||isEarthOrbit(path.body)?path.body:descent>0?landing.key:across>.5?'moon':'earth';
  const step=(a,b,t)=>a+shortAngle(b-a)*t;
  const spinning=path.destination||visitPose(targetBody===earth&&!isEarthOrbit(path.body)?'earth':path.body);
  const lunar=lunarPose(visit.time),site=lunarPose(visit.time,siteById(landing?.key));
  for(const key of ['yaw','pitch','orbit']){
    let v=step(from[key],solarView[key],depart);
    v=step(v,spinning[key],inward);
    v=step(v,lunar[key],across);
    state[key]=shortAngle(step(v,site[key],descent));
  }
  focus=inward>0?targetBody:null;
  const drift=mul(from.offset,(1-depart)*min(from.r,r));
  const approach=smooth(min(1,1.65*inward));
  const arrival=add(add(targetAt(r),drift),worldPosition(targetBody),approach);
  // Share the frame between Earth and Moon in portrait. Pan in the
  // actual camera basis so this composition survives a manual takeover.
  const target=add(arrival,atlasCamera(O).right,.21*r*inward*portrait*(1-across));
  if(r>scales[0])setWorldTarget(r,target);
  else{
    // Keep the local zoom representation used by ordinary visit links.
    level=goal=0;state.zoom=scales[0]/r;
    state.shift=mul(target,1/scales[0]);
  }
  return r;
}

// A direct jump still flies past the solar orbits. Reuse the guided
// camera without narration or chapter holds. Times here are milliseconds.
const solarApproachDelay=r=>clamp(740+112*Math.log(r/scales[0]),1160,3540);
function quickSolarVisit(body,target){
  const from=journeyOrigin(getCam());
  const approach=solarApproachDelay(from.r);
  const solar={t:approach,hold:65,r:scales[0]};
  const home={t:solar.t+solar.hold+1860,hold:0,r:scales[0]/closeZoom(target)};
  const stops=[{t:0,r:from.r,hold:0},solar,home];
  const route={direct:true,from,stops,solar,earth:home,phase:visit.time,mag:visit.mag,body,target};
  if(moonView(body)){
    route.moon={...home,t:home.t+1460};stops.push(route.moon);
    if(siteById(body)){
      route.landing={...home,t:route.moon.t+1020,key:body};
      stops.push(route.landing);
    }
  }
  if(target===earth)loadEarthMaps();
  if(target===mercury)loadMercury();
  if(target===mars)loadMarsMaps();
  if(target===jupiter){loadOpal();if(!jovianDisk(body))loadGalileans()}
  if(target===saturn)loadRingProfile();
  anim={solarRoute:route,start:performance.now(),ms:stops.at(-1).t};
  goal=0;dirty=true;
}
function quickSolarVisitFrame(now){
  const time=clamp(now-anim.start,0,anim.ms);
  earthFlightPose(time,anim.solarRoute);
  dirty=true;
  if(time===anim.ms){
    const {nextVisit,playOrbit,enterCupola,land}=anim;
    anim=null;goal=level;
    if(visit.leo&&!still&&playOrbit!==false)setVisitPlaying(true);
    arriveAtVisit(nextVisit,enterCupola,land);
  }
}
$('#earth-open').onclick=()=>openVisit('earth');
// Keep the landing page independent of the three large terrestrial maps.
// Its small illustrated icon uses the same Sun-facing side as the close-up.
function earthPreview(){
  const ctx=$('#earth-preview').getContext('2d');
  if(!ctx)return;
  ctx.beginPath();ctx.ellipse(91,77,83,20,-.31,0,TAU);
  ctx.strokeStyle='#98d4ff69';ctx.lineWidth=1.8;ctx.stroke();
  drawBody(ctx,'earth',84,77,54,-2.64);
  const light=ctx.createRadialGradient(154,43,1,159,46,12);
  light.addColorStop(0,'#fcf9e0');light.addColorStop(.58,'#cbcbd1');light.addColorStop(1,'#303448');
  circle(ctx,159,46,12,light);
}
requestAnimationFrame(earthPreview);

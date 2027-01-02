'use strict';
// Keep the timeline in the flight player across both renderers.
// Scrubbing back out of the atmosphere releases the walk and all input.
function setupInterstellar(path,h){
  const orbit=h?readOrbit(h):atOpeningPose()?state.orbit:0;
  path.launch={...openingPose,orbit};
  path.legs=interstellarLegs(path.stops);
  path.sky=null;
  path.lens=path.chart=null;
  const target=landingAnchor(h,'at',bWorldRadius)||bZones.find(q=>q.id===h?.get('zone'));
  setFlightDestination(path,target||bZones[0]);
  bindFlightChart();
  resetVisit();
  focus=null;
  state={...baseState(),...path.launch};
  setWorldTarget(scales[2],targetAt(scales[2]));
  frameAtlas();
}
function interstellarPose(t,path){
  const {lensEnd,lensStart,entry}=bMetric;
  const under=t>=entry;
  if(!under&&visit.walk){
    endWalk(false);
    resetVisit();
    state=baseState();focus=null;
  }
  const time=min(lensEnd,t),r=journeyRadius(path.legs.star,time);
  if(!under){
    const pose=globePose(sunward),turn=smooth((time-1.32)/7.82);
    for(const key of ['yaw','pitch','orbit']){
      state[key]=shortAngle(path.launch[key]+turn*shortAngle(pose[key]-path.launch[key]));
    }
    const k=smooth((time-4.8)/4.35);
    setWorldTarget(r,add(mul(targetAt(r),1-k),proximaOrigin,k));
  }
  $('main').classList.toggle('in-transit',t>=lensStart);
  $('#journey-site').hidden=under||t<bMetric.inbound;
  if(under)enterInterstellarGround(t,path);
  return r;
}
function interstellarHost(onPlanet){
  const id=onPlanet?'proxima-b':'proxima';
  focus=proxima;level=goal=proxima.stage;
  resetVisit(id);
  const zone=journey.legs.zone;
  const pose=onPlanet?globePose(surfaceNormal(bOrbitFrame(),moonFrame(zone.lat,zone.lon))):visitPose(id);
  state={...baseState(),...pose,zoom:arrivalZoom(proxima,id),
    shift:mul(add(proximaOrigin,targetAt(scales[level]),-1),1/scales[level])};
}
function enterInterstellarGround(t,path,orbit){
  if(!visit.walk){
    interstellarHost(true);
    const h=new URLSearchParams('visit=proxima-landing&descent=1&start=ground&play=0');
    const site=orbit?moonAt(orbit.back):path.legs.zone;
    h.set('at',[site.lat,site.lon].join(','));
    const s=visit.walk=expeditionModel(alienLanding(h),h);
    $('main').classList.add('walking');
    $('#walk').hidden=false;
    expeditionControls(s);walkMode(s);
    // Do not move focus off the shared seek slider.
    $('#walk-sheet').hidden=true;
    startDescent(s,h);
  }
  syncInterstellarEntry(visit.walk,t,path);
  if(orbit){
    const s=visit.walk;
    s.flight.height=s.flight.riseTo=(orbit.planetRange-bMetric.radius)*149597870700-1.66;
    expeditionFollow(s);
  }
}
function syncInterstellarEntry(s,t,path=journey){
  const c=interstellarCamera(bMetric.entry,path.stops,path.legs);
  const f=s.flight;
  Object.assign(f.approach,{bearing:0,zoom:c.focal/min(.895*H,.855*W),x:0,y:c.cy/H-.5});
  // Continue the sky during the brief stationary view after landing.
  const seconds=max(0,t-bMetric.entry);
  f.approach.skyOffset=max(0,seconds-f.seconds);
  flyDescent(s,min(seconds,f.seconds),0);
  path.lens=[W,H,immersive];
}
function leaveInterstellar(path){
  $('main').classList.remove('in-transit');
  $('#journey-site').hidden=true;
  resetFlightChart();
  path.sky=null;
  if(!visit.walk&&path.time>=bMetric.inbound){
    const orbit=interstellarCamera(path.time,path.stops,path.legs);
    if((orbit.planetRange-bMetric.radius)*149597870700<=expeditionCeiling){
      enterInterstellarGround(path.time,path,orbit);
    }
  }
  if(visit.walk){
    if(immersive)setImmersive(false);
    const s=visit.walk;
    if(s.flight.time>=s.flight.seconds-.001)finishDescent(s);
    else moonBrake(s);
    walkPanel(s,'');
  }else if(path.time>=bMetric.lensEnd){
    interstellarHost(path.time>=bMetric.inbound);
  }
  if(!visit.walk)resumeAtlasSurveys();
}
function interstellarScale(t,path){
  if(t<bMetric.lensEnd)return '';
  if(visit.walk){
    const h=visit.walk.flight.height;
    if(h<.01)return (path.legs.zone.name||'Selected site')+' · Touchdown';
    return 'Altitude · '+(h<1000?h.toFixed(h<10?1:0)+' m':(h/1000).toLocaleString('en-US',{maximumFractionDigits:h<10000?1:0})+' km');
  }
  const c=interstellarCamera(t,path.stops,path.legs);
  const planet=t>=28.9;
  if(t>=36.3){
    const km=(c.planetRange-bMetric.radius)*149597870.7;
    return 'Altitude · '+round(km).toLocaleString('en-US')+' km';
  }
  const d=planet?c.planetRange:c.starRange;
  const range=d*AU>=.2?(d*AU).toFixed(2)+' ly':d>=.12?Number(d.toPrecision(3)).toLocaleString('en-US')+' AU':
    round(d*149597870.7).toLocaleString('en-US')+' km';
  return (planet?'To Proxima b':'To Proxima Centauri')+' · '+range;
}

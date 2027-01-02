'use strict';
// Time-compressed guided transfers. Keep the observer on a great
// circle and vary height above the ground along a separate smooth arc.
function tripDestination(s,place){
  const q=groundFrame(place.lat,(place.lon%360+360)%360,s.planet.origin.radius);
  const mars=s.planet.id==='mars';
  const h=new URLSearchParams(fieldTarget(s,q,place));
  const model=mars?marsLanding(h,'mars'):alienLanding(h);
  const stop=model.marker&&hypot(...surfaceXZ(q,model.marker))<.1;
  const angle=stop?model.heading+.854:0;
  const end=stop?surfacePosition(q,5.92*sin(angle),-5.92*cos(angle)):q;
  const name=place.name||(stop?'Perseverance':'Map pin');
  if(place.depot!=null)return {model,end,name,stop:true,depot:place.depot,yaw:place.yaw,tilt:place.tilt};
  return {model,end,name,stop,yaw:stop?shortAngle(angle+PI):model.yaw,tilt:model.tilt??-.119};
}
function tripLink(s,h){
  const id=h?.get('fly');
  if(!id||s.flight||s.instrument)return;
  const mars=s.planet.id==='mars';
  const places=mars?[{...marsPins(s)[0],id:'jezero'},...marsSites]:bZones;
  const place=places.find(v=>v.id===id)||landingAnchor(h,'fly',s.planet.origin.radius);
  if(!place)return;
  s.drop=0;
  startPlanetTrip(s,place);
}
function preparePlanetPass(s){
  if(s.planet.id!=='mars')return;
  s.planet.skyMap=true;
  surveys.passStars?.();
  loadMarsMaps(false,true);
  if(!surfaceRegions.has(marsPreview.id)&&!pendingSurfaceRegions.has(marsPreview.id)){
    loadSurfaceTile(marsPreview).then(()=>{if(visit.walk===s)dirty=true}).catch(()=>{});
  }
}
function prefetchLanding(s,point){
  if(s.planet.id!=='mars')return;
  const {files,embedded}=marsRegionList(point,(s.flight?.peak||0)>840?1200:0);
  const requests=files.map(loadSurfaceTile);
  if(embedded)requests.push(loadGlobalMars());
  Promise.allSettled(requests).then(()=>{
    if(visit.walk!==s||s.planet.id!=='mars'||s.flight?.height>=fieldOrbit)return;
    const now=expeditionPoint(s);
    if(moonLeg(now,point).angle*marsDatum<180000){
      s.ground=marsGround(s.planet.origin,s.ground.approach);
      expeditionMesh(s,true);dirty=true;
    }
  });
}
function startPlanetTrip(s,place){
  if(!s?.planet||s.drop)return;
  if(s.info)walkPanel(s,'');
  if(s.instrument)leaveInspection(s);
  suitEnd(s);releaseWalk(s);s.look=null;
  const target=tripDestination(s,place),point=expeditionPoint(s);
  const leg=moonLeg(point,target.end),length=leg.angle*point.radius;
  const altitude=s.flight?.height||s.air;
  if(length<.5&&altitude<1){statusMsg('You are already here.');return}
  if(s.sortie)endSortie(s);
  const f=expeditionAir(s,altitude,s.flight?.step||0);
  const peak=min(expeditionCeiling,max(altitude,clamp(length*.157,7,point.radius*.215)));
  const seconds=clamp(2.62+Math.log10(max(12,length,altitude))*2.77,6.5,24);
  Object.assign(f,{mode:'route',leg,length,target,seconds,peak,time:0,rate:1,paused:still,
    originHeight:altitude,initialYaw:s.yaw,initialTilt:s.tilt,initialZoom:s.zoom,progress:0});
  s.air=s.vy=0;s.clean=false;s.greeting=null;
  s.planet.findSun=false;
  if(peak>=fieldBlend)preparePlanetPass(s);
  prefetchLanding(s,target.end);
  dirty=true;save();
}
function tripFraction(x,amount){
  // Long trips cover most of the distance above the atmosphere, with
  // time to orient at both ends. Short hops use a shallower curve.
  const a=x**5,b=(1-x)**5;
  return lerp(smooth(x),a/(a+b),amount);
}
function tripLocation(s,f,point){
  const p=s.planet;
  if(p.id==='mars'&&f.target.stop&&!f.switched&&f.progress>.51){
    f.switched=true;
    s.depot=null;
    Object.assign(p,{stop:f.target.model.stop,marker:f.target.model.marker,sol:f.target.model.sol});
    expeditionFit(s);
    s.art=null;
    expeditionMesh(s,true);
  }
  [s.x,s.z]=surfaceXZ(p.origin,point);
  expeditionFollow(s);
}
function followPlanetTrip(s,dt){
  const f=s.flight;
  if(f.paused||!dt)return;
  const time=min(f.seconds,f.time+dt*f.rate);
  if(f.show)flyPassage(s,time,dt);
  else followRoute(s,f,time,dt);
  if(time>=f.seconds)finishPlanetTrip(s,f);
  dirty=true;save();
}
function followRoute(s,f,time,dt){
  f.time=time;
  const t=time/f.seconds,leg=f.leg;
  const span=smooth((Math.log10(max(1,f.length))-2.6)/2.62);
  const u=clamp((t-.055)/.89),fraction=tripFraction(u,span);
  const q=moonAlong(leg,fraction);
  const climb=min(f.peak,16);
  const edge=smooth(t/.12)*smooth((1-t)/.12);
  const arch=sin(PI*u)**(2+2.5*span);
  const rise=climb*edge+(f.peak-climb)*arch;
  const initial=f.originHeight*(1-smooth(t/.68));
  f.height=f.riseTo=initial+rise*(1-initial/f.peak);
  f.speed=max(0,fraction-f.progress)*f.length/dt;
  f.progress=fraction;
  const start=smooth(t/.19),finish=smooth((t-.78)/.22);
  const course=leg.length>.01?moonCourse(leg,fraction,q):f.initialYaw;
  const horizon=Math.acos(1/(1+f.height/leg.p.radius));
  const pitch=clamp(-horizon-.132-.27*(1-smooth(f.height/42000)),-1.37,-.1);
  const departure=leg.length>.01?leg.bearing:f.initialYaw;
  const arrival=leg.length>.01?moonCourse(leg,1,leg.q):departure;
  s.yaw=shortAngle(course+(1-start)*shortAngle(f.initialYaw-departure)+finish*shortAngle((f.target.yaw??arrival)-arrival));
  s.tilt=lerp(lerp(f.initialTilt,pitch,start),f.target.tilt,finish);
  s.zoom=lerp(f.initialZoom,1,start);
  tripLocation(s,f,q);
}
function finishPlanetTrip(s,f){
  if(f.show==='descent'){finishDescent(s);return}
  const {model,end}=f.target;
  const light=s.light;
  s.planet=model;s.site=model.site;s.flight=null;s.depot=null;
  [s.x,s.z]=surfaceXZ(model.origin,end);
  s.ground=expeditionGround(model);model.twist=expeditionTwist(model.origin,end);
  s.air=s.vy=0;s.trail=[[s.x,s.z]];s.prints=[];s.stones=null;s.printVersion=(s.printVersion||0)+1;
  s.lastSolIndex=null;expeditionFit(s);expeditionMesh(s,true);
  walkBound(s);expeditionLight(s,light);walkMode(s);
  if(f.target.depot!=null)startDepot(s,{index:f.target.depot,place:f.target,logged:f.target.logged});
  if(model.id==='mars')expeditionStream(s);
}
function tripReadout(f){
  if(f.show)return passageTitle(f);
  const remain=(1-f.progress)*f.length;
  const when=f.time/f.seconds;
  return f.target.name+' · '+(when<.09?'Departing':when>.86?'Approach':moonRange(remain));
}

function bindPlanetTrip(s,button,place){
  const a=expeditionPoint(s),end=tripDestination(s,place).end;
  const distance=moonLeg(a,end).angle*a.radius;
  const here=distance<.5&&!(s.flight?.height||s.air);
  button.disabled=here;
  button.textContent=here?'You are here':'Fly here'+(distance>=1?' · '+moonRange(distance):'');
  button.title=here?'Choose another point':'Time-compressed flight · Steer to take over';
  button.onclick=()=>startPlanetTrip(s,place);
}

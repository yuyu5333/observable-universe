'use strict';
// Transfer from the selected point on a globe. The first
// camera has the orbital bearing, scale and principal point. Camera
// motion is compressed in time, not an atmospheric entry simulation.
const descentTimes=[
  [0,0,1,-90],[1.26,.04,.89,-88.8],[3.3,.24,.323,-75],
  [5.5,.49,.047,-43],[7.27,.71,.0057,-22],[9.13,.87,.00051,-13],
  [11.4,.964,.000022,-9],[13.38,1,.0000012,-6],[15.7,1,0,0]
];
function descentPath(radius,rover){
  const first=radius*(bEyeDistance-1)-1.66;
  const path=descentTimes.map(([t,b,h,a])=>[t,b,h*first,a]);
  if(rover)path.splice(7,2,[13.6,1,28,-18],[16,1,5.08,-14],[18.4,1,1.05,-9],[20.2,1,0,0]);
  return path;
}
// The Jezero arrival flies a short final leg over the survey. Anchor
// the path in geographic coordinates so re-centering the terrain and
// scrubbing backward place the rover under the same camera ray.
function roverArrival(s,h,up){
  if(up||!s.planet.marker||s.planet.id!=='mars')return null;
  const range=moonLeg(s.planet.home,s.planet.marker).angle*marsDatum;
  if(range>.1||h.get('visit')!=='jezero'&&h.get('rendezvous')!=='1')return null;
  return {end:expeditionPoint(s),marker:s.planet.marker};
}
function followArrival(s,a,time,height){
  const goal=a.lock.end;
  const run=2.18*height/(1+height/228)*(1-smooth((height-760)/6900));
  const q=surfacePosition(goal,-run*sin(a.end),run*cos(a.end));
  [s.x,s.z]=surfaceXZ(s.planet.origin,q);
  const blend=smooth((time-9.4)/3.72);
  if(blend){
    const [x,z]=surfaceXZ(q,a.lock.marker);
    const range=hypot(x,z);
    const aim=Math.atan2(x,-z);
    s.yaw=shortAngle(s.yaw+blend*shortAngle(aim-s.yaw));
    const sight=-Math.atan2(height+.67,range);
    s.tilt=lerp(s.tilt,lerp(sight,a.pitch,smooth((time-17)/3.2)),blend);
  }
}
function descentHash(s,pack){
  const f=s.flight,a=f.approach,q=a.lock?.marker||expeditionPoint(s);
  const study=s.planet.id==='mars'&&!a.up&&s.light<3?['morning','noon','sunset'][s.light]:'';
  return '&view=surface&descent=1&at='+[+q.lat.toFixed(9),+q.lon.toFixed(9)]+
    (s.planet.sol?'&sol='+s.planet.sol:'')+(a.up?'&reverse=1':'')+
    (a.lock?'&rendezvous=1':'&walk='+pack([0,0,a.end,a.pitch,a.groundZoom,s.light,0]))+
    (study?'&light='+study:'')+'&entry='+pack([a.bearing,a.zoom,a.x,a.y])+'&t='+Number(f.time.toFixed(3))+'&play=0'+polarHash(s);
}
function riseFromPlanet(s){
  const q=expeditionPoint(s),red=s.planet.id==='mars';
  const frame=red?marsFrame(visit.time):bOrbitFrame();
  Object.assign(state,globePose(surfaceNormal(frame,q)));
  frameAtlas();
  const entry=entryCamera(q,red);
  startDescent(s,new URLSearchParams({entry:entry.join(','),reverse:'1'}));
}
function startDescent(s,h){
  const p=s.planet;
  if(s.instrument||s.exterior||s.flight)return;
  s.drop=s.air=s.vy=0;
  const entry=readLandingNumbers(h,'entry',4);
  const up=h.get('reverse')==='1';
  const lock=roverArrival(s,h,up);
  const path=descentPath(p.origin.radius,lock),seconds=up?7.85:path.at(-1)[0];
  const bearing=entry?shortAngle(entry[0]):shortAngle(s.yaw-.824);
  const zoom=entry?clamp(entry[1],.24,8):1.14;
  const x=entry?clamp(entry[2],-.6,.6):0,y=entry?clamp(entry[3],-.6,.6):0;
  const end=s.yaw,pitch=s.tilt;
  const time=Number(h.get('t'));
  const at=Number.isFinite(time)?clamp(time,0,seconds):0;
  const f=expeditionAir(s,up?0:path[0][2]);
  const paused=still||h.get('play')==='0'||h.has('t')&&h.get('play')!=='1';
  Object.assign(f,{mode:'route',show:'descent',time:at,seconds,rate:1,paused,path,
    approach:{bearing,zoom,x,y,end,pitch,groundZoom:s.zoom,up,lock,skyOffset:p.lights?.time||0}});
  flyDescent(s,at,0);
  dirty=true;save();
}
function flyDescent(s,elapsed,dt){
  const f=s.flight,a=f.approach,path=f.path;
  const duration=path.at(-1)[0],time=a.up?duration*(1-elapsed/f.seconds):elapsed;
  const align=smooth(time/2.9),heading=passageCurve(path,time,1);
  const height=passageCurve(path,time,2);
  // The route owns the sky clock while scrubbing in either direction.
  const lights=s.planet.lights;
  if(lights&&!still&&!lights.paused){
    lights.time=(120+a.skyOffset+elapsed)%120;
    lights.carry=0;
  }
  f.speed=dt?abs(height-f.height)/dt:0;
  f.time=elapsed;f.height=f.riseTo=height;
  f.offX=a.x*(1-align);f.offY=a.y*(1-align);
  s.zoom=Math.pow(a.zoom,1-align)*Math.pow(a.groundZoom,smooth((time-13)/(duration-13)));
  s.yaw=shortAngle(a.bearing+heading*shortAngle(a.end-a.bearing));
  if(s.planet.id==='mars'){
    f.ortho=a.perspective?0:1-smooth((time-.63)/2.45);
    // A direct flight has no selected map to crossfade from.
    f.chart=a.lock?0:1-smooth(time/.82);
    if(a.lock&&!f.paused&&height>=fieldOrbit&&!window.navigator?.connection?.saveData){
      if(time>.48&&!a.prefetched){
        a.prefetched=true;
        prefetchLanding(s,a.lock.end);
      }
      if(time>4&&walkDevice&&!a.detail){
        a.detail=true;
        const tile=jezeroToneCell(a.lock.end,0);
        if(tile){
          readJezeroTone(jezeroOverview).then(()=>{
            if(visit.walk===s&&s.flight===f&&!f.paused)readJezeroTone(tile);
          });
        }
        loadSurfaceModel('perseverance').catch(()=>{});
      }
    }
  }
  const tilt=passageCurve(path,time,3)*RAD;
  s.tilt=lerp(tilt,a.pitch,smooth((time-12.5)/(duration-12.5)));
  if(f.chart)s.tilt=lerp(s.tilt,-PI/2,f.chart);
  if(a.lock)followArrival(s,a,time,height);
  expeditionFollow(s);
}
// Reproject the user's selected layer onto the flight disk until
// the perspective view takes over. Both passes use the same source
// coordinates, including when leaving at a different longitude.
function marsDepartureMap(s,c,ctx){
  const f=s.flight,layer=marsDisplay();
  if(!layer||marsRaster.failed)return;
  const {q,k}=passFrame(s);
  const frame=marsFrame(visit.time);
  const site=q.n;
  const up=add(mul(q.e,sin(s.yaw)),q.s,-cos(s.yaw));
  const right=add(mul(q.e,cos(s.yaw)),q.s,sin(s.yaw));
  const basis={east:[1,0,0],north:[0,1,0],front:[0,0,1]};
  const sun=[dot(frame.sun,frame.east),dot(frame.sun,frame.north),dot(frame.sun,frame.front)];
  const view=globeView({back:site,right,up},basis,sun);
  const p={size:c.focal/sqrt(k),x:c.w*.5+c.offX,y:c.h*.5+c.offY};
  ctx.save();
  ctx.globalAlpha=f.chart;
  try{paintGlobe(marsRaster,p,view,layer,marsVersion,ctx)}
  catch{marsRaster.failed=true;lastHud=-1}
  ctx.restore();
}
function finishDescent(s){
  const f=s.flight;
  if(f.approach.up){endWalk();return}
  flyDescent(s,f.seconds,0);
  s.flight=null;
  walkBound(s);
  s.trail=[[s.x,s.z]];
  walkMode(s);
  $('#walk-glass').focus({preventScroll:true});
  dirty=true;save();
}

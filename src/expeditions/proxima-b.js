'use strict';
// This surface is a thought experiment. Assume a circular, synchronous
// orbit, zero obliquity, an Earth-size sphere and a fixed substellar
// meridian. Only the stellar size and orbital scale use measured fits.
const bWorldRadius=6371000;
const bZones=[
  {id:'twilight',name:'Twilight ridge',lat:-10.79949,lon:279.38812},
  {id:'day',name:'Amber cliffs',lat:4.33563,lon:297.25876},
  {id:'night',name:'Polar ice',lat:67.17633,lon:137.67303}
];
function proximaRadius(){
  // Anugu et al. PHOENIX fit and NIRPS circular orbit, at center of
  // planet. Ignore the small angular shift across a planetary radius.
  return Math.asin(.162*695700/(proximaWorlds[1].orbitAU*149597870.7));
}
function alienStarlight(q){
  return [q.e[2],q.n[2],q.s[2]];
}
// Fraction of the stellar disk above a locally flat horizon. This
// controls direct ground light only. An airborne observer can still see
// the disk below the local horizontal through the depressed horizon.
function diskAboveHorizon(alt,radius){
  const u=clamp(alt/radius,-1,1);
  return (Math.acos(-u)+u*sqrt(max(0,1-u*u)))/PI;
}
// Extend local cast shadows across valleys using the relief along
// the star's azimuth. Fade this observer estimate out away from the
// landing site, where the skyline changes and the star can reappear.
function bRidgeLight(s){
  const p=s.planet,mesh=s.mesh;
  if(!p?.beacon)return 1;
  if(!mesh||!p.daylight||p.altitude>1.31)return p.daylight;
  const prev=p.horizon;
  if(prev?.mesh===mesh&&prev.alt===p.altitude&&prev.x===s.x&&prev.z===s.z)return prev.value;
  const az=p.azimuth-groundTwist(s),x=sin(az),z=-cos(az);
  const y=walkFloor(mesh,s.x,s.z)+1.1;
  const far=min(22000,mesh.rings.at(-1).extent*.76);
  let slope=0;
  for(let d=24;d<far;d*=1.085){
    const rise=walkFloor(mesh,s.x+x*d,s.z+z*d)-y;
    slope=max(slope,rise/d);
  }
  const value=diskAboveHorizon(p.altitude-Math.atan(slope),proximaRadius());
  p.horizon={x:s.x,z:s.z,alt:p.altitude,mesh,value};
  return value;
}
function alienSun(s){
  const p=s.planet,q=expeditionPoint(s);
  const a=p.beacon=alienStarlight(q);
  const az=p.azimuth=Math.atan2(a[0],-a[2]);
  p.altitude=Math.asin(clamp(a[1],-1,1));
  p.daylight=diskAboveHorizon(p.altitude,proximaRadius());
  p.day=smooth((a[1]+.075)/.45);
  p.night=1-smooth((a[1]+.21)/.29);
  // Keep the shadow projection finite at grazing incidence. The disk
  // and its coverage always use the unclipped direction.
  const alt=clamp(p.altitude,.052,1.5703);
  s.sun=[cos(alt)*sin(az),sin(alt),-cos(alt)*cos(az)];
}
// Keep the selected landing coordinates. If the first view would be
// filled by a nearby cliff, face an opening in the same landscape.
function bArrivalView(home,yaw,tilt){
  const ground=alienGround(home);
  function skyline(a){
    const x=sin(a),z=-cos(a);
    let slope=-2;
    for(let d=.72;d<170;d*=1.23)slope=max(slope,(ground.height(d*x,d*z)-1.66)/d);
    return Math.atan(slope);
  }
  if(skyline(yaw)<tilt+.245)return {yaw,tilt};
  const n=32,step=TAU/n;
  const ridge=Array.from({length:n},(_,i)=>skyline(yaw+step*i));
  let best,score=Infinity;
  for(let i=0;i<n;i++){
    const offset=shortAngle(i*step);
    const left=ridge[(i+n-1)%n],right=ridge[(i+1)%n];
    const wall=max(ridge[i],left,right);
    const flank=max(ridge[(i+n-2)%n],ridge[(i+2)%n]);
    const cost=max(-.11,wall)+.38*max(0,flank-.14)+.083*abs(offset);
    if(cost>=score)continue;
    score=cost;
    best={yaw:shortAngle(yaw+offset),tilt:clamp(wall+.075,-.17,.72)};
  }
  return best;
}
function alienLanding(h){
  const zone=bZones.find(z=>z.id===h?.get('zone'))||bZones[0];
  const home=landingAnchor(h,'at',bWorldRadius)||groundFrame(zone.lat,zone.lon,bWorldRadius);
  const origin=landingAnchor(h,'origin',bWorldRadius)||home;
  const light=alienStarlight(home);
  const bearing=Math.atan2(light[0],-light[2]);
  const site={...bWalk,name:'Proxima b'};
  const sun=neighborBearing(home);
  const lookHome=light[1]<0&&sun[1]>.04;
  const yaw=shortAngle(lookHome?Math.atan2(sun[0],-sun[2])-.245:bearing-.246);
  const tilt=light[1]<0?.108:light[1]<.31?.033:.129;
  const view=bArrivalView(home,yaw,tilt);
  return {id:'proxima-b',site,origin,home,gravity:9.81,...view,burst:0,lights:polarClock(h)};
}
function alienGround(origin){
  const {radius,n,e,s}=origin;
  // Sample a deterministic height field attached to the sphere. Two
  // differently oriented projections avoid a longitude seam or polar pinch.
  const u=[.92,.16,.35],v=[-.22,.966,.105],w=cross(u,v);
  const project=a=>[dot(a,n)*radius,dot(a,e),dot(a,s)];
  const [a0,a1,a2]=project(u),[b0,b1,b2]=project(v),[c0,c1,c2]=project(w);
  function relief(x,z,cosine){
    const d2=(x*x+z*z)/(radius*radius),k=1-d2/6+d2*d2/120;
    const a=a0*cosine+(a1*x+a2*z)*k;
    const b=b0*cosine+(b1*x+b2*z)*k;
    const c=c0*cosine+(c1*x+c2*z)*k;
    const bend=walkNoise(c*.00037,b*.00043);
    const fold=walkNoise(a*.000158+bend*.63,b*.000143+.27*bend);
    const hills=walkNoise(c*.0009+a*.00056,b*.00071-a*.00043);
    const rift=walkNoise(a*.0017+fold*1.05,c*.00258-b*.00123);
    const peaks=walkNoise(b*.0061-a*.0031,a*.0052+.00128*c);
    const cuts=walkNoise(a*.019+c*.023,b*.021);
    const layers=walkNoise(a*.049-c*.036,b*.104+a*.028);
    const small=walkNoise(c*.193+b*.085,a*.235-b*.067);
    const grit=walkNoise((a+c)*.962,b*1.35);
    // The same erosion field spans every precision level. Folded
    // ridges descend in terraces into basins of smooth volcanic glass.
    const seam=abs(fold*1.73+.5*hills+.236*rift+.065*peaks+.017*cuts);
    const spine=max(0,.525-seam);
    const r=spine*spine;
    const crag=abs(hills+.215*rift+.123*peaks+.025*cuts);
    const buttress=smooth((.171-crag)*6.8);
    const rough=1-abs(2*peaks+cuts*.294+layers*.081);
    const face=19.1*cuts+2.6*layers+.61*small;
    const height=762*fold+452*hills+98*rift-254+2100*r+
      (97+315*r)*buttress+(19.7+244*r+36*buttress)*rough+(.47+3*r+buttress)*face;
    const t=max(0,height+83),floor=-83+4.83*fold+2.4*rift;
    const lip=smooth((height+85)/36);
    const steps=1.24*sin(.279*height)+.41*sin(.942*height+.41*rift);
    return floor+t*t/(t+17)+lip*steps+(.038+.616*lip)*small+.087*grit;
  }
  const ref=relief(0,0,1);
  function height(x,z){
    const angle=sqrt(x*x+z*z)/radius,k=cos(angle);
    return relief(x,z,k)-ref-radius*(1-k);
  }
  function survey(x,z){
    const q=surfacePosition(origin,x,z);
    return {lat:q.lat,lon:q.lon,elevation:null,spacing:null};
  }
  return {origin,ref,survey,height};
}
function alienFlare(s){
  const p=s.planet;
  if(s.drop||s.info)return;
  if(p.flare){p.flare=null;p.burst=0}
  else if(p.altitude+passDepression(s)<=-proximaRadius()){
    statusMsg('The star is below the horizon. Choose Twilight ridge on the map.',4000);
  }else{
    p.flare={time:0};
    if(!s.exterior&&s.flight?.mode!=='route')expeditionAimStar(s);
    p.burst=still?1:0;
  }
  dirty=true;
}
function advanceFlare(s,dt){
  const p=s.planet;
  if(s.info||!p.flare||still)return;
  const t=p.flare.time+=dt;
  // Slow opt-in visualization. These are artistic exposure cues, not
  // photometry, radiative transfer or the 2016 light curve.
  p.burst=t<=3.25?smooth((t-.66)/2.59):1-smooth((t-3.25)/7.12);
  if(t>=10.37||p.altitude+passDepression(s)<=-proximaRadius()){p.flare=null;p.burst=0}
  dirty=true;
}

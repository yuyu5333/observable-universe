'use strict';
// One time-compressed path. Distances within the system are in AU.
// The planet frame is the same fixed-epoch scenario as the surface sky.
// +Z points from Proxima b to its star. The planet radius, orientation,
// atmosphere and terrain are assumptions, not measurements.
const bMetric={
  get radius(){return bWorldRadius/149597870700},
  star:.162*695700/149597870.7,
  orbit:proximaWorlds[1].orbitAU,
  axes:{east:[1,0,0],north:[0,1,0],front:[0,0,1]},
  lensStart:9.5,lensEnd:12.8,pass:27,inbound:32.5,entry:40.5
};
const bCenter=[0,0,-bMetric.orbit];
const flybyEye=mul(moonFrame(4,32).n,.00394);
const inboundStart=moonAt(add(flybyEye,bCenter,-1));
const inboundRange=hypot(...add(flybyEye,bCenter,-1));
function interstellarStops(){
  const end=AU*bEyeDistance*bMetric.radius/3.2;
  return [
    {key:'galaxy',t:0,hold:1.25,r:scales[2],kind:'sim',title:'Milky Way',kicker:'Simulated flight · 58 s',
      note:'Fly from the Milky Way to a planet around the nearest star beyond our Sun.'},
    {key:'neighborhood',t:8.7,hold:0,r:scales[1],kind:'inf',title:'The solar neighborhood',kicker:'Catalog positions · HYG',
      note:'Look for the Sun. Our nearest neighbors shift against the distant stars as we fly closer.'},
    {key:'sun',t:15.5,hold:.65,r:proxima.ly/3.2,kind:'sim',title:'Past the Sun',kicker:'Simulated route · Time compressed',
      note:'From the Sun, light takes about 4.25 years to reach Proxima Centauri.'},
    {key:'centauri',since:16.62,t:20.6,hold:0,r:12000*AU/3.2,kind:'inf',title:'Proxima Centauri',kicker:'Stellar parallax · Simulated flight',
      note:'Look for Alpha Centauri A and B. Proxima, a much fainter star, is the third member of this system.'},
    {key:'dwarf',since:22.8,t:bMetric.pass,hold:0,r:.00394*AU/3.2,kind:'sim',title:'A red dwarf',kicker:'Simulated stellar surface',
      note:'Proxima is about one sixth the radius of the Sun. Its mottled surface and glowing arcs are imagined.'},
    {key:'planet',since:28.9,t:bMetric.inbound,hold:0,r:.024*AU/3.2,kind:'inf',title:'Proxima b',kicker:'Radial velocity · Orbital fit',
      note:'The star’s tiny wobble reveals a planet that completes an orbit every 11.18 days.'},
    {key:'orbit',t:39.2,hold:1.3,r:end,kind:'sim',title:'The edge of night',kicker:'Simulated planet · Earth-size model',
      note:'Here the same side always faces the star. We’ll land where daylight meets darkness.'},
    {key:'ridge',t:46.1,hold:0,r:end,kind:'sim',title:'Twilight ridge',kicker:'Simulated descent · Proxima b',
      note:'The terrain and thin haze are imagined. Take control at any height to change course.'},
    {key:'boots',since:56.2,t:56.2,hold:1.8,r:end,kind:'sim',title:'On Proxima b',kicker:'Simulated surface',
      note:'Walk, lift off or turn back toward the stars. The red dwarf hangs just above the horizon.'}
  ];
}
// On the inbound leg use the distance to the planet, not the star.
// Both splines stop at the same eye position and share a view direction.
function interstellarLegs(stops){
  const i=stops.findIndex(p=>p.key==='dwarf');
  return {
    zone:bZones[0],
    star:[...stops.slice(0,i),{r:.012*AU/3.2,t:24.1,hold:0},stops[i]],
    planet:[{...stops[i],r:inboundRange*AU/3.2},...stops.slice(i+1)]
  };
}
function interstellarCamera(t,stops,legs=interstellarLegs(stops)){
  const {pass,inbound,entry}=bMetric;
  const blend=smooth((t-bMetric.lensStart)/(bMetric.lensEnd-bMetric.lensStart));
  const wide=smooth((t-bMetric.lensStart)/7);
  const cx=W/2,cy=lerp(CY,H*(immersive?.5:H<=540?.348:.39),wide);
  const focal=lerp(R*sqrt(3.2*3.2-1),min(.977*H,1.046*W),wide);
  const roll=-.12*(1-wide);
  let frame,eye;
  if(t<pass){
    const d=3.2*journeyRadius(legs.star,t)/AU;
    const turn=smooth((t-19.45)/(pass-19.45));
    frame=moonFrame(lerp(-5,4,turn),lerp(158,32,turn));
    // Miss the Sun by about 3,500 AU. Use a smooth sideways excursion
    // close to home instead of looking through the solar photosphere.
    const side=.056*smooth((t-12)/3.5)*(1-smooth((t-16.15)/3.45));
    eye=add(mul(frame.n,d),frame.e,side/AU);
    frame=moonAt(eye);
  }else{
    const d=3.2*journeyRadius(legs.planet,min(t,entry))/AU;
    const orbital=smooth((t-inbound)/(39.2-inbound));
    const swing=smooth((t-pass)/(inbound-pass));
    const zone=legs.zone;
    const lat=lerp(lerp(inboundStart.lat,.85,swing),zone.lat,orbital);
    const lon=lerp(inboundStart.lon,6.3,swing)+shortAngle((zone.lon-6.3)*RAD)*orbital/RAD;
    frame=moonFrame(lat,lon);
    eye=add(bCenter,frame.n,d);
    if(t<inbound){
      const track=smooth((t-pass)/1.4),ease=smooth((t-pass-1.25)/2.87);
      frame=moonFrame(lerp(4,lat,ease),lerp(32+16*track,lon,ease));
    }
  }
  const back=frame.n,right=add(mul(frame.e,cos(roll)),frame.s,-sin(roll));
  const up=cross(back,right);
  const starRange=hypot(...eye),planetRange=hypot(...add(eye,bCenter,-1));
  return {t,eye,right,up,back,focal,cx,cy,blend,starRange,planetRange};
}

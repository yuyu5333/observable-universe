'use strict';
// A route from the Milky Way to the ice on Europa. After
// approaching Jupiter, keep the atlas camera fixed on the system and
// change only the local projection, time and magnification.
function jupiterFlightStops(r){
  const {stops,stop}=solarFlightStops(r,jupiter);
  const close=scales[0]/closeZoom(jupiter);
  stop('jupiter',close,1.1,'obs','Jupiter',flags.model?'Hubble OPAL · Simulated light':'Hubble OPAL · Enhanced color',
    'On 19 January 2015 Hubble tracked Jupiter as it turned. Three filters reveal the swirling clouds in enhanced color.',4.35);
  stop('great-red-spot',close,4.45,'inf','Great Red Spot','Hubble OPAL · Two views',
    'Compare the red vortex with the same storm at 889 nm. Methane absorbs light at this wavelength, so high clouds stand out.',2.8);
  stop('galilean-moons',close,5,'inf','Galilean moons','JPL Horizons · Time-lapse',
    flags.model?'Watch Io sweep around Jupiter as the outermost moon, Callisto, traces a shorter arc. The disks are enlarged.':
      'Io, Europa, Ganymede and Callisto follow their paths at true relative sizes. Look for the four moving points.',3.35);
  if(flags.model)stop('triple-transit',close,7.85,'sim','Triple transit','Simulated shadows · 24 Jan 2015',
    'Three shadows cross Jupiter. Follow Europa’s shadow on the left. The cloud map is from five days earlier.',3.35);
  stop('europa',close,1.1,'obs','Europa','Voyager + Galileo · USGS mosaic',
    'Beyond Io lies Europa. The dark lines crossing this icy moon are visible in a mosaic of spacecraft images.',flags.model?4.85:3.1);
  stop('pwyll',close,1.86,'obs','Pwyll','Europa · USGS mosaic',
    'Bright rays spread from Pwyll. Follow them back to the dark spot where the impact broke through the surface.',2.85);
  stop('galileo-e6',close,2,'obs','Pwyll crater','Galileo · Orbit 6',
    'Galileo’s narrow strip reveals the crater rim and central peaks. After landing, toggle E6 to compare the maps.',3);
  return stops;
}
function prepareJupiterFlight(route,byKey){
  const disk=byKey('jupiter');
  route.jovian={
    disk,spot:byKey('great-red-spot'),wide:byKey('galilean-moons'),event:byKey('triple-transit'),
    moon:byKey('europa'),site:byKey('pwyll'),pass:byKey('galileo-e6'),
    inbound:{from:route.from,stops:route.stops,solar:route.solar,earth:disk,
      target:jupiter,body:jupiter.id,direct:true,phase:0,mag:1}
  };
}
function jupiterFlightPose(t,path){
  const {disk,spot,wide,event,moon,site,pass,inbound}=path.jovian;
  const r=earthFlightPose(min(t,disk.t),inbound);
  const during=(a,b)=>clamp((t-a)/(b-a));
  const travel=(a,b)=>smooth(during(a.t+a.hold,b.t));
  const zoom=travel(disk,spot),pullback=travel(spot,wide);
  const edge=event?travel(wide,event):0;
  const arrival=travel(event||wide,moon);
  const descent=travel(moon,site);
  path.jovian.fit=1-descent;
  const sweep=during(spot.t,spot.t+spot.hold);
  // Start the orbital sequence near an alignment with the independent
  // survey pose. The Sun's System III longitude is 114.04° W at 12:18 UT.
  const orbit=smooth(during(wide.t,wide.t+wide.hold));
  const transit=event?during(event.t,event.t+event.hold):0;
  const jove=visit.jove;
  jove.minute=lerp(3618,transitMinute,orbit)+42*transit;
  jove.flat=arrival>0;
  jove.actual=false;
  visit.time=flags.model?.943+.057*smooth(during(disk.t-2,spot.t)):0;
  if(visit.time>=1-1e-10)visit.time=0;
  visit.map=sweep>0||t===spot.t?'compare':'color';
  if(pullback>.06)visit.map='color';
  visit.split=round(96-77*smooth(sweep/.5)+31*smooth((sweep-.5)/.4)+46*smooth(pullback/.06));
  if(visit.map!=='compare')visit.split=50;
  visit.inspect=visit.map==='compare';
  visit.mag=1+1.45*zoom*(1-pullback)+.16*edge*(1-arrival)+3.25*descent;
  // If the image is still loading, hold above the rays. A late response
  // must never jump straight to the end of the descent. Rewinding retries it.
  if(t<=site.t+site.hold+.001)path.jovian.skipPass=false;
  else{
    const europa=galileans[1];
    if(!pwyllPass.field||!satelliteField(europa)||europa.map.renderFailed)path.jovian.skipPass=true;
    if(!path.jovian.skipPass)
      visit.mag=exp(lerp(Math.log(4.25),Math.log(pwyllPass.zoom),travel(site,pass)));
  }
  const a=jovianLayout(jupiter.id),b=jovianLayout(wide.key);
  const transitLayout=event?jovianLayout(event.key):b;
  jove.layout=arrival>0?jovianMix(transitLayout,jovianLayout(moon.key),arrival):
    edge>0?jovianMix(b,transitLayout,edge):jovianMix(a,b,pullback);
  const look=(body,f)=>{
    if(f<=0)return;
    const pose=jovianPose(body);
    for(const k of ['yaw','pitch','orbit'])state[k]=shortAngle(state[k]+f*shortAngle(pose[k]-state[k]));
  };
  look(spot.key,zoom);
  look(wide.key,pullback);
  if(event)look(event.key,edge);
  if(event)look(wide.key,smooth(arrival*2));
  look(moon.key,event?smooth(2*arrival-1):arrival);
  look(site.key,smooth(min(1,descent*1.38)));
  visit.body=descent>.6?site.key:arrival>.46?moon.key:edge>.45?event.key:
    pullback>.46?wide.key:zoom>.98&&pullback<.02?spot.key:disk.key;
  return r;
}
function jupiterFlightReadout(key){
  if(key==='jupiter')return 'Mean solar distance · 5.2 AU';
  if(key==='great-red-spot')return opalReady()?'22.4° S · 127.5° W · System III':'Jupiter';
  if(key==='galilean-moons'||key==='triple-transit'){
    const {date,text}=jovianClockText(visit.jove.minute);
    return date+' 2015 · '+text+(key==='triple-transit'&&visit.jove.layout[2]===1?' · Earth view':'');
  }
  if(key==='europa')return 'Orbital semimajor axis · 671,100 km';
  if(key==='pwyll')return '25.2° S · 271.4° W · Europa';
  if(key==='galileo-e6')return pwyllPass.field&&!journey.jovian.skipPass?'USGS · 242 m grid':'25.2° S · 271.4° W · Europa';
  return '';
}
function jupiterFlightCaption(chapter){
  const {key}=chapter;
  const fallback=(failed,what,note)=>({
    kind:'sim',kicker:failed?'Map unavailable':'Loading '+what+'…',note
  });
  if(['jupiter','great-red-spot','triple-transit'].includes(key)&&!opalReady()){
    const failed=opalMap.failed||jupiterRaster.failed;
    return fallback(failed,'Hubble maps',key==='triple-transit'?
      'The moons follow JPL positions. The clouds and shadow projections need the Jupiter maps.':
      'The globe shows an illustration. The Hubble measurements are unavailable here.');
  }
  if(key==='europa'||key==='pwyll'||key==='galileo-e6'){
    const europa=galileans[1];
    if(!satelliteField(europa)||europa.map.renderFailed){
      const failed=europa.map.renderFailed||europa.map.failed&&moonDetail.failed;
      return fallback(failed,'Europa','The disk marks Europa. Its surface needs the spacecraft mosaic.');
    }
    if(key==='galileo-e6'&&(!pwyllPass.field||journey.jovian.skipPass))
      return {kind:'obs',kicker:'Europa · USGS mosaic',note:pwyllPass.field?
        'Galileo’s image has arrived. Choose Close-up after landing to see the crater floor.':
        'The orbit 6 close-up is unavailable. The regional mosaic shows Pwyll and its bright rays.'};
  }
  return chapter;
}

const jupiterPortrait=()=>journey.active&&journey.route==='jupiter'&&W<=680&&H>540;
const jupiterStoryArea=()=>({top:mobile()?119:76,bottom:H-(H<=610?184:232)});
$('#jupiter-open').onclick=()=>openVisit(jupiter.id);
$('#jupiter-flight').onclick=()=>startJourney('jupiter');

// The thumbnail uses a small OPAL reduction and illustrated moon markers.
function jupiterPreview(){
  const img=$('#jupiter-icon'),ctx=$('#jupiter-preview').getContext('2d');
  if(!ctx||!img.dataset?.map)return;
  img.onload=img.onerror=()=>{
    ctx.save();
    ctx.translate(94,76);ctx.rotate(-.23);
    ctx.beginPath();ctx.ellipse(0,0,89,16,0,0,Math.PI*2);
    ctx.strokeStyle='#adc9f883';ctx.lineWidth=1.6;ctx.stroke();
    if(img.naturalWidth)ctx.drawImage(img,-59,-59,118,118);
    else drawBody(ctx,'jupiter',0,0,55,-2.66);
    for(const [x,y,d,color] of [[-79,7,7,'#ffcc8c'],[69,-10,10,'#e9edff']]){
      const fill=ctx.createRadialGradient(x-d*.48,y-d*.34,1,x,y,d*1.12);
      fill.addColorStop(0,color);fill.addColorStop(.52,'#969898');fill.addColorStop(1,'#17172a');
      circle(ctx,x,y,d,fill);
    }
    ctx.restore();
  };
  img.src=img.dataset.map;
}
if(typeof IntersectionObserver==='function'){
  const poster=new IntersectionObserver(rows=>{
    if(!rows.some(row=>row.isIntersecting))return;
    poster.disconnect();jupiterPreview();
  });
  poster.observe($('#jupiter-preview'));
}else requestAnimationFrame(jupiterPreview);

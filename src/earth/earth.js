'use strict';
// The Sun stays fixed in this local illustration. Use one turn per
// 24-hour solar day. The initial longitude and the season are illustrative.
const earthPole=(()=>{
  const a=23.4*RAD;
  const north=[-sin(a)*cos(.72),cos(a),-sin(a)*sin(.72)];
  const east=norm(cross(north,[0,0,1]));
  return {north,east,front:cross(east,north)};
})();
function earthFrame(days){
  const {north,east,front}=earthPole;
  const a=TAU*(days%1)-137*RAD;
  const zero=add(mul(front,cos(a)),east,sin(a));
  return {north,front:zero,east:cross(north,zero)};
}
function earthView(c,days){
  return globeView(c,earthFrame(days),norm(mul(earth.p,-1)));
}
function earthRadius(size,power,radius=R){
  // Once centered, the orbit and the globe must share one magnification.
  return lerp(min(size,radius*.47),radius*.60,power);
}
const earthDays=()=>moon.period*(visit.laps+visit.time);
const earthDayClock=()=>focus===earth&&!visit.leo&&!moonView(visit.body)&&!visit.orbitClock;
function earthDayPart(){
  if(visit.endDay)return 1;
  const days=earthDays();
  return days-floor(days);
}
function setEarthTime(fraction){
  // The range includes both midnights. Don't wrap its thumb back to
  // zero while the pointer is still down at the far end.
  const day=round(earthDays()-earthDayPart());
  const total=(day+fraction)/moon.period;
  visit.laps=floor(total);visit.time=total-visit.laps;
  visit.endDay=fraction===1;
}
const earthLayers=['globe','surface','lights'];
function earthLayer(){
  return visit.map==='globe'&&!flags.model?'surface':visit.map;
}
function initEarthControls(){
  for(const layer of earthLayers)$('#earth-'+layer).onclick=()=>{
    if(layer==='globe'&&!flags.model)return;
    visit.map=layer;lastHud=-1;dirty=true;save();
  };
  $('#earth-rate').onclick=()=>{
    visit.orbitClock=!visit.orbitClock;
    visit.endDay=false;
    setVisitPlaying(false);
    lastHud=-1;
  };
}
function earthControls(active){
  const row=$('#earth-layers'),rate=$('#earth-rate');
  row.hidden=!active;rate.hidden=!active||!flags.model;
  if(!active)return;
  const day=earthDayClock(),layer=earthLayer();
  const key=[day,layer,flags.model].join('|');
  if(row.view===key)return;
  row.view=key;
  rate.textContent=day?'Day ⇄':'Orbit ⇄';
  rate.title=day?'Switch to a lunar orbit':'Switch to one solar day';
  rate.setAttribute('aria-label',rate.title);
  $('#earth-globe').hidden=!flags.model;
  for(const name of earthLayers)$('#earth-'+name).setAttribute('aria-pressed',name===layer);
}

// The root page defers these requests until a terrestrial close-up. A
// gallery comparison can open either observation without the weather grid.
const earthMaps={
  day:{id:'blue-marble',width:5400,height:2700},
  night:{id:'black-marble',width:3600,height:1800},
  cover:{id:'gfs',width:1440,height:721}
};
function loadEarthMaps(layer=earthLayer()){
  for(const [name,map] of Object.entries(earthMaps)){
    if(map.requested||layer!=='globe'&&name!==(layer==='lights'?'night':'day'))continue;
    const img=$('#'+map.id);
    if(!img?.dataset?.map)continue;
    map.requested=true;
    img.decoding='async';
    img.onerror=()=>{map.failed=true;lastHud=-1;dirty=true};
    img.onload=()=>{
      if(img.naturalWidth!==map.width||img.naturalHeight!==map.height){img.onerror();return}
      map.image=img;earthMapsVersion++;lastHud=-1;dirty=true;
    };
    img.src=img.dataset.map;
  }
}
let earthMapsVersion=0;
function earthCaption(layer){
  const {day,night,cover}=earthMaps;
  const main=layer==='lights'?night:day;
  const label=(en,note)=>({name:'Earth',en,source:'1 AU from Sun',note});
  if(main.failed)return label('Map unavailable','Illustration');
  if(!main.image)return label('Loading map','Illustration');
  if(layer==='surface')return label('Satellite composite','Blue Marble · Jul 2004');
  if(layer==='lights')return label('Observed · False color','Black Marble · 2016');
  const missing=night.failed?'No night map':cover.failed?'No cloud grid':
    !night.image||!cover.image?'Loading layers':'NASA maps · GFS clouds';
  return label('Simulated light',missing);
}

// Longitude increases eastward. NASA's mosaics start at the antimeridian
// with samples at pixel centers. GFS starts on the Greenwich meridian and
// includes both poles. Keep its native grid even on a small display.
function earthSampler(view,layer,maps){
  const {day,night,cover}=maps,{sun,east,north,front}=view;
  const globe=layer==='globe',lights=layer==='lights';
  const out=new Uint8ClampedArray(4);
  const half=norm(add(sun,[0,0,1]));
  const q=view.inverseDistance||0;
  return (x,y)=>{
    const r2=x*x+y*y;
    const disk=sqrt(max(0,1-r2));
    let z=disk;
    if(q)[x,y,z]=orbitSurface(x,y,q);
    const light=x*sun[0]+y*sun[1]+z*sun[2];
    const sky=smooth((light+.28)/.64);
    if(r2>=1){
      out[0]=86;out[1]=168;out[2]=255;
      out[3]=globe?220*(.07+.93*sky)*exp(-54*(r2-1)):0;
      return out;
    }
    const e=x*east[0]+y*east[1]+z*east[2];
    const n=x*north[0]+y*north[1]+z*north[2];
    const f=x*front[0]+y*front[1]+z*front[2];
    const u=Math.atan2(e,f)/TAU,v=.5-Math.asin(clamp(n,-1,1))/PI;
    const sunlit=globe?smooth((light+.105)/.24):lights?0:1;
    const c=globe&&cover?(cover.centered?globeSample(cover,u,v):globeSample(cover,u+.5/1440,(v*720+.5)/721))/255:0;
    const cloud=.94*c;
    const city=night&&sunlit<1?globeSample(night,u+.5,v)/255:0;
    const lamp=max(0,city-.024)**.87*(1-sunlit)*(1-.46*cloud);
    const a=globe?sqrt(max(0,light))*.88+.17:.83+.17*disk;
    const d=lights?0:globeSample(day,u+.5,v,0,4);
    const g=lights?0:globeSample(day,u+.5,v,1,4);
    const b=lights?0:globeSample(day,u+.5,v,2,4);
    const sea=smooth((b-max(d,g)-5)/20)*(1-smooth((d-64)/85));
    let highlight=x*half[0]+y*half[1]+z*half[2];
    if(q&&globe&&sea&&sunlit){
      // The direction to a nearby observer varies over the disk.
      const inv=1/sqrt(1+q*q-2*q*z);
      highlight=(light+(z-q)*inv)/sqrt(max(1e-8,2+2*(sun[2]-q*light)*inv));
    }
    const spec=globe?clamp(highlight)**63*sea*(1-cloud):0;
    const rim=(1-disk)**2.7;
    const air=globe?rim*sky:0;
    const lit=sunlit*a*(1-.52*q*air);
    const base=globe?.052*(1-sunlit):0;
    const ocean=globe?sea:sea*.62;
    out[0]=3+d*base+lit*(lerp(d,237,cloud)+168*spec)+491*lamp+44*air;
    out[1]=8+g*base+lit*(lerp(g+ocean*37,241,cloud)+156*spec)+340*lamp+143*air+19*rim;
    out[2]=19+b*base+lit*(lerp(b+ocean*67,247,cloud)+128*spec)+145*lamp+226*air+46*rim;
    out[3]=255;
    return out;
  };
}

// Scale the sample cache to the device, without changing the source
// mosaics. This bounds memory on mobile and on WebGL implementations
// with a small maximum texture size.

const earthRaster={
  hardware:makeEarthGPU,
  software(view,layer){
    const {day,night,cover}=earthMaps;
    return earthSampler(view,layer,{day:globeField(day,true),night:globeField(night),cover:globeField(cover)});
  }
};
function drawEarthMaps(c,p,dated){
  if(p.size<13)return false;
  const layer=dated?(flags.model?'globe':'surface'):earthLayer();
  loadEarthMaps(layer);
  const source=layer==='lights'?earthMaps.night:earthMaps.day;
  if(!source.image)return false;
  try{paintGlobe(earthRaster,p,dated||earthView(c,earthDays()),layer,earthMapsVersion)}
  catch{
    source.failed=true;source.image=null;lastHud=-1;
    return false;
  }
  return true;
}

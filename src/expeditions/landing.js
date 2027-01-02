'use strict';
const marsSol13=[13,77.45088572,18.44462715,-2569.91,130.881569,0];
function readLandingNumbers(h,key,n){
  const a=h?.get(key)?.split(',');
  return a?.length===n&&a.every(s=>s.trim()&&Number.isFinite(Number(s)))?a.map(Number):null;
}
function landingAnchor(h,key,radius){
  const a=readLandingNumbers(h,key,2);
  if(!a||abs(a[0])>90||abs(a[1])>360)return null;
  return groundFrame(a[0],a[1]<0?a[1]+360:a[1],radius);
}
function marsLanding(h,body){
  const point=landingAnchor(h,'at',marsDatum);
  const site=marsSite(h?.get('site'))||marsSite(body);
  const local=point?marsWindow(point)?.id==='jezero':!site;
  const num=Number(h?.get('sol'));
  let stop=local?marsSol13:null;
  if(local&&Number.isFinite(num)&&num>0&&typeof jezeroRoute!=='undefined'){
    for(const row of jezeroRoute.stops)if(abs(row[0]-num)<abs(stop[0]-num))stop=row;
  }
  const home=point||groundFrame(stop?stop[2]:site.lat,stop?stop[1]:site.lon,marsDatum);
  const origin=landingAnchor(h,'origin',marsDatum)||home;
  const terrain=marsSites.find(o=>marsWindow(o)===marsWindow(home));
  const place=local?marsWalk:terrain||mars;
  return {id:'mars',site:place,origin,home,stop,sol:stop?.[0],gravity:3.71,
    heading:stop?stop[4]*RAD:0,marker:stop&&groundFrame(stop[2],stop[1],marsDatum)};
}
const marsLightNames=['Morning','High Sun','Sunset','Orbital light'];
function marsLightLabel(s){
  if(!s.solar)return marsLightNames[s.light];
  return s.solar.altitude<-.00306?'Night side':'Orbital light';
}
// The globe clock is illustrative. Its direction in body coordinates
// stays fixed as the visitor crosses time zones or moves over a pole.
function marsLocalSun(point){
  const frame=marsFrame(visit.time);
  const vector=[dot(frame.sun,frame.east),dot(frame.sun,frame.north),dot(frame.sun,frame.front)];
  return [dot(vector,point.e),dot(vector,point.n),dot(vector,point.s)];
}
// Keep a lighting preset near the ground if one was explicitly
// selected. Recover the orbital Sun before the globe fills the frame.
function marsSkyRay(s){
  if(s.solar)return s.solar.ray;
  const f=s.flight;
  if(!f?.approach||f.height<=3e5)return s.sun;
  const t=smooth((f.height-3e5)/2.1e6);
  const ray=marsLocalSun(expeditionPoint(s));
  return moonAlong(moonLeg(moonAt(s.sun),moonAt(ray)),t).n;
}
function marsSunAt(s,point=expeditionPoint(s)){
  const ray=marsLocalSun(point);
  const altitude=Math.asin(clamp(ray[1],-1,1)),bearing=Math.atan2(ray[0],-ray[2]);
  const daylight=diskAboveHorizon(altitude,.00306);
  const night=1-smooth((altitude+.263)/.291);
  if(night&&!s.solar?.night)surveys.passStars?.();
  s.solar={ray,altitude,night,daylight,exposure:[1-.56*night,1-.33*night,1-.07*night]};
  // A finite projection for near-horizontal shadow rays. The actual
  // altitude drives the sky and shuts off direct light after sunset.
  const up=clamp(altitude,.036,1.5703);
  s.sun=[sin(bearing)*cos(up),sin(up),-cos(bearing)*cos(up)];
}
function nextExpeditionLight(s){
  const n=s.sortie||s.instrument||s.depot||s.sunWatch?3:4;
  expeditionLight(s,s.light===3?0:(s.light+1)%n);
}
function expeditionLight(s,index){
  if(s.planet.id==='proxima-b'){alienSun(s);return}
  s.sunWatch=null;s.light=index;s.solar=null;
  if(index===3){marsSunAt(s);return}
  // Lighting studies without an ephemeris. A fixed bearing lets the
  // visitor turn away from the star without moving the shadows.
  const a=[2.13,1.116,-.491][index],b=[.443,1.127,.069][index];
  s.sun=[sin(a)*cos(b),sin(b),-cos(a)*cos(b)];
}
function expeditionPoint(s){
  return s.flight?.encounter?.anchor||surfacePosition(s.planet.origin,s.x,s.z);
}
function expeditionFit(s){
  const p=s.planet;
  s.spots=[];s.obstacles=[];
  if(s.depot)depotFit(s);
  if(!p.marker)return;
  const [x,z]=surfaceXZ(p.origin,p.marker);
  if(hypot(x,z)>6300)return;
  p.heading=p.stop[4]*RAD-expeditionTwist(p.origin,p.marker);
  const center={name:'Perseverance',x,z,h:1.18,r:1.74};
  s.spots.push(center);
  // Clearance follows two rows of wheels and the rear generator.
  const a=p.heading,c=cos(a),d=sin(a);
  for(const u of [-.98,0,.98])for(const v of [-1.04,.06,1.07]){
    s.obstacles.push({x:x+c*u-d*v,z:z+d*u+c*v,r:.712});
  }
  s.obstacles.push({x:x-1.61*d,z:z+1.61*c,r:.69});
  for(const u of [-.44,.05])s.obstacles.push({x:x+c*u+d*2.04,z:z+d*u-c*2.04,r:.7});
}
function expeditionBase(h){
  return h<65?.25:h<210?1:h<800?4:h<2600?16:32;
}
function expeditionMesh(s,force=false){
  const a=s.flight?.height||0,base=expeditionBase(a);
  const width=a>65?28:34,old=s.mesh;
  const unit=16*base,ox=round(s.x/unit)*unit,oz=round(s.z/unit)*unit;
  if(!force&&old?.base===base&&abs(s.x-old.ox)<unit&&abs(s.z-old.oz)<unit)return;
  s.mesh=fieldMesh(s.ground,width,base,max(10,14-floor(Math.log2(base*4)*.74)),ox,oz,old);
}
function expeditionGround(p,approach){
  return p.id==='proxima-b'?alienGround(p.origin):marsGround(p.origin,approach);
}
function expeditionModel(p,h,approach){
  const remote=p.id==='proxima-b';
  const spot=p.marker&&surfaceXZ(p.home,p.marker);
  const close=spot&&hypot(...spot)<.1;
  const angle=close?p.heading+.854:PI*.52;
  const x=close?sin(angle)*5.92:0,z=close?-cos(angle)*5.92:0;
  const yaw=remote?p.yaw:shortAngle(angle+PI),tilt=remote?p.tilt:close?-.119:-.114;
  const saved=readLandingNumbers(h,'walk',7);
  const restore=saved&&hypot(saved[0],saved[1])<=6000;
  if(!restore)p.origin=p.home;
  const s={planet:p,ground:expeditionGround(p,approach),mesh:null,site:p.site,spots:[],obstacles:[],index:remote?5:4,
    spawn:{x,z,yaw,tilt},x,z,yaw,tilt,earth:[0,-1,0],air:0,vy:0,pace:0,stride:0,distance:0,prints:[],foot:1,
    drop:0,lifting:false,keys:new Set(),stick:[0,0],drag:null,look:null,zoom:1,light:0,
    target:0,edge:false,elapsed:0,clean:false,seen:new Set(),info:'',hint:0,rover:null,driving:false,hasHorizon:true};
  expeditionFit(s);
  if(restore){
    const air=readLandingNumbers(h,'agl',2);
    s.x=saved[0];s.z=saved[1];s.yaw=shortAngle(saved[2]);s.light=clamp(round(saved[5]),0,remote?2:3);
    if(air)expeditionAir(s,air[0],air[1]);
    if(!remote&&savedFlyby(h)&&s.flight?.height>=fieldOrbit&&typeof phobosSurvey!=='undefined'&&phobosSurvey.radii){
      p.satellite=true;protectFlyby(s);
    }
    s.tilt=walkPitch(s,saved[3]);s.zoom=clamp(saved[4],air?.24:1,air?8:7);
  }else{
    s.drop=still||h?.get('start')==='ground'?0:1;
    const preset=h?.get('light');
    const orbit=!remote&&(preset==='globe'||!preset&&h?.get('descent')==='1');
    s.light=orbit?3:preset==='sunset'?2:preset==='noon'?1:0;
  }
  if(!s.flight)walkBound(s);
  p.twist=expeditionTwist(p.origin,expeditionPoint(s));
  s.trail=[[s.x,s.z]];
  expeditionMesh(s);expeditionLight(s,s.light);
  if(h?.get('camera')==='suit'){s.drop=0;suitStart(s,h.get('pose'))}
  else if(h&&inspectionViews.some(v=>v.id===h.get('camera'))&&rigAvailable(s)){
    s.drop=0;useInspection(s,h.get('camera'),h);
  }
  s.lamp=h?.get('lamp')==='1';
  greetingLink(s,h);
  return s;
}

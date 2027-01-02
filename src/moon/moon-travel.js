'use strict';
// A single position on the reference sphere survives changes of render
// origin. Local frames keep foot-scale coordinates small for the GPU.
const moonSpeeds=[8,40,200,1000,5000,25000,125000,300000];
const moonCeiling=650000,moonHandoff=360;
function moonAirspace(s){return !s.planet&&s.flight?.height>=moonHandoff}
function moonTargetHeight(f){
  if(f.planet)return f.riseTo;
  return moonField.grid?f.riseTo:min(160,f.riseTo);
}
function moonInMotion(s){
  if(journey.active&&visit.walk===s)return !journey.paused;
  if(s.sortie)return !s.info&&!s.sortie.paused;
  if(s.reel)return s.reel.playing&&!s.info&&!s.reel.notes;
  const f=s.flight;
  if(!f||s.info||f.paused)return false;
  if(f.mode!=='free')return true;
  return !!(f.speed||s.keys.size||s.touches?.size||abs(f.height-moonTargetHeight(f))>.01);
}
function moonInitialize(s){
  const origin=moonSite(s.index);
  s.world={origin,point:moonFrom(origin,s.x,s.z),near:s.index,distance:hypot(s.x,s.z),outside:false,
    selected:(s.index+1)%lunarSites.length,areas:[],pace:0};
  // A bookmark on the former limit can have zero forward displacement.
  // Start the next terrain load without waiting for a successful step.
  if(!walkRemote(s)){
    s.edge=!moonField.grid&&s.world.distance>=walkLimit-.01;
    moonPrepareTraverse(s);
  }
}
function moonPrepareTraverse(s){
  if(s.world.distance>220&&!moonField.grid&&!moonField.failed)prepareMoonField();
}
function moonSky(s,p){
  if(s.epoch){restoreSkyLight(s,p);return}
  if(s.sunAnchor==null&&abs(p.lat)>85&&(!s.flight||s.flight.mode==='free'))s.sunAnchor=p.lon;
  const lat=p.lat*RAD,lon=p.lon*RAD;
  s.earth=norm([-sin(lon),cos(lat)*cos(lon)-(moonRadius+(s.flight?.height||0))/384400000,sin(lat)*cos(lon)]);
  walkSun(s,s.light);
}

const moonRegionKeys=['index','site','spawn','ground','mesh','hasHorizon','spots','rover','obstacles',
  'target','trail','prints','printVersion','waypoint','pin','foot','stride','photo','map','seen','wide','relief'];
function moonRemember(s){
  if(!s.wild)s.world.areas[s.index]=Object.fromEntries(moonRegionKeys.map(k=>[k,s[k]]));
}
function moonRestore(s,index){
  const w=s.world;
  moonRemember(s);
  let area=w.areas[index];
  if(!area){
    const site=lunarSites[index];
    const g=walkGround(site,readWalkGrid(site));
    const model=walkModel(g,walkMesh(g));
    area=Object.fromEntries(moonRegionKeys.map(k=>[k,model[k]]));
    area.hasHorizon=!!site.relief;
  }
  Object.assign(s,area);
  w.origin=moonSite(index);
  s.wild=false;s.transition=false;s.target=0;s.trail.push(null);
  if(!s.atlasLanding){
    visit.body=s.site.id;visit.time=siteLightTime(s.site);
    trackSite();
  }
  lunarHeights(s.site);
}
function moonOpenTerrain(s,origin){
  moonRemember(s);
  const w=s.world;
  // Reproject nearby prints before replacing the old tangent frame.
  const prints=[];
  if(s.wild&&!s.flight)for(const old of s.prints){
    const location=moonFrom(w.origin,old.x,old.z);
    const [x,z]=moonLocal(origin,location);
    const path=moonLeg(origin,location);
    const twist=shortAngle(moonCourse(path,1,location)-path.bearing);
    prints.push({x,z,yaw:old.yaw+w.twist-twist});
  }
  w.origin=origin;
  s.ground=moonTerrain(w.origin,s.reel?.custom?eclipseElevation:s.reel?skyElevation:moonElevation);
  Object.assign(s,{wild:true,hasHorizon:true,mesh:null,prints,trail:[],printVersion:0,obstacles:[],
    rover:null,transition:false,waypoint:null,photo:null,map:null});
}
function moonFootMesh(s){
  const ox=round(s.x/16)*16,oz=round(s.z/16)*16;
  if(s.mesh?.ox===ox&&s.mesh.oz===oz)return;
  s.mesh=walkMesh(s.ground,24,.5,14,ox,oz,s.mesh);
}
function moonNearest(p){
  let near=0,distance=Infinity;
  for(let i=0;i<lunarSites.length;i++){
    const d=moonLeg(p,moonSite(i)).length;
    if(d<distance){near=i;distance=d}
  }
  return {near,distance};
}
function moonPlace(s,p,{walking=false,deferMesh=false}={}){
  const w=s.world,{near,distance}=moonNearest(p);
  const siteReady=distance>=moonSiteFrame||!!readWalkGrid(lunarSites[near]);
  const outside=!siteReady||distance>walkLimit+1e-6,old=w.outside,previous=s.index;
  Object.assign(w,{point:p,near,distance,outside});
  if(moonStreaming())moonFollowRegion(s);
  if(!moonAirspace(s)){
    let shift=false;
    if(distance<moonSiteFrame&&siteReady){
      if(s.wild||s.index!==near){moonRestore(s,near);shift=true}
    }else{
      const origin=moonGroundOrigin(p,near,distance);
      if(!s.wild||w.origin.lat!==origin.lat||w.origin.lon!==origin.lon){
        moonOpenTerrain(s,origin);shift=true;
      }
    }
    if(!walking||shift)[s.x,s.z]=moonLocal(w.origin,p);
    if(s.wild){
      const path=moonLeg(w.origin,p);
      w.twist=shortAngle(moonCourse(path,1,p)-path.bearing);
    }else w.twist=0;
    if(s.wild&&!deferMesh)moonFootMesh(s);
    if(shift||!s.trail.at(-1))s.trail.push([s.x,s.z]);
    if(shift){
      s.art=null;s.stones=null;s.softwareGround=null;s.gear=null;
    }
  }
  if(!s.reel)moonSky(s,p);
  if(w.nav&&moonLeg(p,moonDestination(w.selected)).length<2&&!s.flight)w.nav=false;
  if(previous!==s.index||outside!==old)moonUpdateSite(s);
}
function moonFollow(s){
  const w=s.world;
  if(!w||s.flight)return;
  if(!moonField.grid){
    w.point=moonFrom(w.origin,s.x,s.z);
    w.distance=hypot(s.x,s.z);
    if(s.epoch)restoreSkyLight(s,w.point);
    moonPrepareTraverse(s);
    return;
  }
  moonPlace(s,moonFrom(w.origin,s.x,s.z),{walking:true});
}
function moonSource(s){
  const h=s.flight?.height||0;
  if(s.wild||moonAirspace(s)||max(abs(s.x),abs(s.z))>=506)return 'LOLA';
  if(s.world?.outside||h>moonHandoff*.53)return 'LROC + LOLA';
  return 'LROC';
}
function moonCaption(s){
  const data=moonSource(s);
  const def=moonInsetForView(s);
  const r=nacView(s);
  const label=r&&nacWeight(r)>.45?'LROC NAC':
    def&&moonActiveInset(s)?.def===def&&(data==='LOLA'||r)?def.source:'';
  const note=(label|| (data==='LOLA'&&!moonNativeAt(s.world.point)?'LOLA overview':data))+(s.flight?' · Simulated flight':' · Simulated detail');
  if(s.world?.outside&&!s.flight){
    const d=s.world.selected?.feature;
    const at=d&&moonLeg(s.world.point,s.world.selected).length<max(75,min(12000,d.km*140));
    const crater=s.atlasLanding&&moonFeatured.find(o=>moonLeg(s.world.point,moonFrame(o.lat,o.lon)).length<=o.km*500);
    const title=at?d.name:crater?crater.name:s.atlasLanding&&W>700?moonCoords(s.world.point):'Lunar traverse';
    if($('#walk-site b').textContent!==title)$('#walk-site b').textContent=title;
  }
  const line=$('#walk-site small');
  if(line.textContent!==note)line.textContent=note;
}
function moonUpdateSite(s){
  const local=!s.world.outside&&!s.flight;
  $('#walk-ranging').hidden=!local||s.index!==0;
  $('#walk-reflector-note').hidden=!local||s.index!==0;
  $('#walk-drive').hidden=!local||!s.index;
  $('#walk-rover-note').hidden=!local||!s.rover;
  $('#walk-camera-note').hidden=!local||s.index!==2;
  $('#walk-ghost-note').hidden=!local||s.index!==3;
  $('#walk-earth').hidden=s.earth[1]<=0;
  const source=moonSource(s);
  $('#walk-source').hidden=source==='LOLA';
  $('#walk-source').href='https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_'+['APOLLO11','CHANGE4','CHANGE6','CRISHORSE'][s.index];
  const area=source==='LOLA'?'':'LROC stereo terrain · '+s.ground.field.step+' m per pixel at '+s.site.name+'. ';
  const layer=moonActiveInset(s),region=layer&&moonInsetForView(s)===layer.def?layer.def:null;
  const sourceNote=region?(region.pole?'The polar inset uses adjusted LOLA terrain at 80 m spacing. ':
    region.name+' uses SLDEM2015 at '+(region.ppd||256)+' samples per degree'+
      (region.band?' and LROC reflectance at 566 nm. ':'. '))+
    (layer.nac?'The landing approach adds LROC NAC stereo terrain at '+layer.nac.step+' m spacing. ':'')+
    'Local ridge shadows, light and camera exposure are simulated. ':'';
  $('#walk-resolution').textContent=area+sourceNote+
    'LOLA global terrain loads by region, starting with a 2-sample-per-degree overview (about 15 km at the equator). Detailed sectors have 16 samples per degree (about 1.9 km). Ground texture, small craters and rocks between surveys are simulated.';
  $('#walk-sky-note').textContent=s.epoch?
    'The historical sky uses JPL Horizons positions at your location. Use the sky clock to return to daylight.':
    s.earth[1]>0?
    'Earth is above the local horizon. On foot, select Earth for a magnified view. This model omits libration.':
    'Earth is below the local horizon here. From high above the surface you may still see it over the limb.';
  $('#walk-map small').textContent=local?'Field map':'Moon map';
  $('#walk-map').setAttribute('aria-label',local?'Open field map':'Open Moon map');
  $('#walk-map').title=local?'Field map · M':'Moon map · M';
  walkMode(s);
  if(!local){
    $('#walk-site b').textContent=s.flight?'Lunar flight':'Lunar traverse';
    moonCaption(s);
    if(s.flight)$('#walk-stick').setAttribute('aria-label','Drag to fly');
  }
  dirty=true;
}
function moonStart(s){
  suitEnd(s);
  if(walkRemote(s))toggleRover(s);
  releaseWalk(s);
  if(s.info)walkPanel(s,'');
  s.clean=false;s.earthFocus=null;s.edge=false;
  if(!s.flight){
    s.world.point=moonFrom(s.world.origin,s.x,s.z);
    s.flight={height:s.air,speed:0,step:s.world.pace,mode:'free',cruise:false};
  }
  s.zoom=1;s.air=s.vy=0;
  moonUpdateSite(s);dirty=true;
  return s.flight;
}
function moonFlightPitch(h){return -.18-Math.acos(moonRadius/(moonRadius+h))}
function moonTakeoff(s){
  if(s.drop||!moonField.grid&&!moonLocalLaunch(s))return;
  const f=moonStart(s);
  Object.assign(f,{mode:'free',riseTo:max(f.height,21),cruise:false});
  f.frameHorizon=s.tilt>-.6&&s.tilt<.3;
  // If the visitor starts by looking at a lander, keep it in the
  // frame as the ground falls away. Any steering releases the lens.
  const range=hypot(s.x,s.z);
  if(!s.world.outside&&!s.world.nav&&range<64&&range>1&&s.tilt>-.6&&s.tilt<.3&&
    abs(shortAngle(Math.atan2(-s.x,s.z)-s.yaw))<.55){
    f.lift={from:s.tilt,to:-Math.atan2(21-(s.index?0:2),range)};
  }
}
function moonPower(s,delta){
  if(s.planet){
    const f=s.flight;
    if(f?.mode==='free'){f.step=clamp(f.step+delta,0,flightGear(f.height));dirty=true;save()}
    return;
  }
  const f=s.flight;
  if(!f||f.mode!=='free')return;
  s.world.pace=f.step=clamp(f.step+delta,0,moonSpeeds.length-1);
  dirty=true;
}
function moonBrake(s){
  if(!s.flight)return;
  const f=s.flight;
  if(f.lunarPass)alignLunarCamera(s);
  if(s.planet&&f.mode==='route'){
    f.step=max(f.step,min(flightGear(f.height),floor(Math.log(max(1,f.height*.68)/8)/Math.log(5))));
    f.target=null;f.show=null;f.path=null;f.approach=null;
    if(f.offX||f.offY||f.ortho)f.recenter={x:f.offX,y:f.offY,ortho:f.ortho||0,chart:f.chart||0,t:0};
  }else if(f.mode==='route'||f.mode==='survey'){
    s.world.nav=true;
    s.sunAnchor=moonSunMeridian(s);
  }
  f.sweep=null;
  Object.assign(f,{speed:0,cruise:false,mode:'free',riseTo:f.height,leg:null,paused:false,lift:null,frameHorizon:false});
  releaseWalk(s);dirty=true;
}
function moonLand(s){
  if(s.planet){expeditionLand(s);return}
  if(!s.flight)return;
  moonBrake(s);
  const f=s.flight;
  const w=s.world;
  const aim=w.nav&&Number.isInteger(w.selected)&&moonLeg(w.point,moonDestination(w.selected)).length<2?w.selected:-1;
  Object.assign(f,{mode:'down',from:f.height,time:0,seconds:clamp(Math.log1p(f.height)*.55,1.15,7),
    pitch:s.tilt,yaw:s.yaw,aim});
}
function moonFinish(s){
  if(s.flight.mode==='route')s.sunAnchor=null;
  s.flight=null;
  moonPlace(s,s.world.point);
  walkBound(s);
  moonFollow(s);
  if(!s.world.outside&&s.world.selected===s.index)s.world.selected=(s.index+1)%lunarSites.length;
  s.trail.push(null,[s.x,s.z]);s.air=s.vy=0;
  releaseWalk(s);s.earthFocus=null;s.target=0;
  moonUpdateSite(s);walkPrint(s,true);save();dirty=true;
}
function moonDestination(i){
  if(!Number.isInteger(i))return i;
  const [x,z]=moonSpawns[i];
  return moonFrom(moonSite(i),x,z);
}
function moonDuration(d,h=0){return clamp(3.4+Math.log1p(max(d,h)/400)*2.01,4.2,25)}
function moonPadPitch(pitch,range,h){
  return clamp(Math.atan2(Math.tan(pitch)*range-h,range),-1.445,.55);
}
function moonDirect(s,i,circle=false){
  if(!moonField.grid)return;
  if(s.flight?.lunarPass)moonBrake(s);
  const f=moonStart(s),p=s.world.point;
  const site=Number.isInteger(i)?i:-1;
  const center=moonDestination(i);
  const sweep=circle&&center.feature?moonSurveyPlan(center,p):null;
  const q=sweep?moonSurveyPoint(sweep,sweep.angle):center;
  const leg=moonLeg(p,q),d=leg.length;
  const peak=clamp(d*.137,23,442000);
  const seconds=moonDuration(d,f.height);
  const range=hypot(s.x,s.z);
  const pad=!s.world.outside&&f.height<2&&range>1&&range<64&&s.tilt>-.5&&s.tilt<.35&&
    abs(shortAngle(Math.atan2(-s.x,s.z)-s.yaw))<.48;
  const lightFrom=moonSunMeridian(s),lightTurn=shortAngle((center.lon-lightFrom)*RAD);
  Object.assign(f,{mode:'route',leg,sweep,site,time:0,seconds,peak,rate:1,speed:0,paused:false,cruise:false,lift:null,
    lightFrom,lightTurn,
    launchPad:pad?range:0,
    startHeight:f.height,startYaw:s.yaw,startTilt:s.tilt});
  s.world.selected=i;s.world.nav=false;
  if(site>=0)lunarHeights(lunarSites[site]);
  else requestMoonRegion(center);
  dirty=true;
}
function moonAutopilot(s,dt){
  const f=s.flight;
  if(f.paused)return;
  f.time=min(f.seconds,f.time+dt*f.rate);
  const t=f.time/f.seconds,leg=f.leg;
  const q=clamp((t-.085)/.83);
  const k=q*q*q*(10+q*(-15+6*q));
  const next=moonAlong(leg,k);
  // Linger at low altitude on each end of a long arc. Match the lens
  // to the apparent elevation of the lander before pitching up to walk.
  const peak=f.peak,arch=sin(PI*t)**5.5;
  f.height=f.startHeight>=peak?f.startHeight*cos(PI*t*.5)**5.5:
    t<.5?lerp(f.startHeight,peak,arch):peak*arch;
  const lens=f.sweep&&moonSurveyLens(f.sweep,leg.q);
  if(lens)f.height=lerp(f.height,lens.height,smooth((t-.42)/.48));
  f.speed=leg.length*30*q*q*(1-q)*(1-q)/(.83*f.seconds)*f.rate;
  const enter=f.launchPad?smooth((t-.064)/.118):smooth(t/.116);
  const end=smooth((t-.82)/.113);
  const course=moonCourse(leg,k,next);
  const aim=lens?lens.yaw:f.site>=0?moonSpawnYaw(f.site):course;
  s.yaw=shortAngle(f.startYaw+shortAngle(course-f.startYaw)*enter+shortAngle(aim-course)*end);
  const start=f.launchPad?moonPadPitch(f.startTilt,f.launchPad,f.height-f.startHeight):f.startTilt;
  const cruise=-.36-.62*Math.acos(moonRadius/(moonRadius+f.height));
  const [x,z,tilt]=f.site>=0?moonSpawns[f.site]:[0,14,-.17];
  const view=lens?lens.tilt:moonPadPitch(tilt,hypot(x,z),f.height);
  s.tilt=lerp(lerp(start,cruise,enter),view,end);
  if(lens&&t>=1){moonBeginSurvey(s,f.sweep,false,f.rate);return}
  moonPlace(s,next);
  if(t>=1)moonFinish(s);
}
function moonFly(s,dt){
  const f=s.flight;
  if(!f||s.info||f.paused)return;
  if(f.lunarPass){advanceLunarPass(s,dt);return}
  if(f.moonAlign)releaseLunarLens(s,dt);
  if(f.mode==='route')moonAutopilot(s,dt);
  else if(f.mode==='survey')moonSurveyPose(s,dt);
  else if(f.mode==='down'){
    const t=clamp((f.time+=dt)/f.seconds);
    f.height=Math.expm1(Math.log1p(f.from)*(1-t*t));
    if(f.aim>=0){
      const [x,z,tilt]=moonSpawns[f.aim];
      const pitch=max(-1.37,tilt-Math.atan2(f.height,hypot(x,z)));
      s.tilt=lerp(f.pitch,pitch,smooth(t/.44));
      s.yaw=shortAngle(f.yaw+shortAngle(moonSpawnYaw(f.aim)-f.yaw)*smooth(t/.72));
    }else s.tilt=lerp(f.pitch,-.145-.75*smooth(f.height/430),smooth(t/.67));
    moonPlace(s,s.world.point);
    if(t>=1)moonFinish(s);
  }else{
    const dir=(a,b)=>Number(s.keys.has(a))-Number(s.keys.has(b));
    const v=dir('e','q')+(f.vertical||0);
    const right=dir('d','a')+s.stick[0],forward=dir('w','s')+s.stick[1]+(f.cruise?1:0);
    const mag=hypot(right,forward),speed=moonSpeeds[f.step]*(s.keys.has('shift')?4:1);
    const moving=mag>.001;
    if(v)f.riseTo=clamp((f.height+7)*exp(v*dt*1.8)-7,2,moonCeiling);
    if(moving)f.riseTo=max(f.riseTo,min(moonCeiling,speed*.86));
    const k=1-exp(-dt*3);
    // Limit the vertical rate in log altitude. A new cruise speed must
    // never vault the camera from the ground to tens of km in a frame.
    const targetHeight=moonTargetHeight(f);
    const ratio=Math.log((targetHeight+7)/(f.height+7));
    const height=(f.height+7)*exp(clamp(ratio,-2*dt,2*dt))-7;
    const prior=f.height;
    f.height=abs(height-targetHeight)<.02?targetHeight:height;
    if(f.lift){
      if(moving||v||s.keys.size||s.touches?.size)f.lift=null;
      else{
        s.tilt=lerp(f.lift.from,f.lift.to,smooth(Math.log1p(f.height/7)/Math.log(4)));
        if(f.height>=21)f.lift=null;
      }
    }
    if(prior!==f.height){dirty=true;if(f.height===f.riseTo)save()}
    if(f.frameHorizon&&!f.lift&&(moving||f.height>28)){
      const goal=moonFlightPitch(f.height);
      if(abs(s.tilt-goal)>.0002){
        s.tilt=lerp(s.tilt,goal,1-exp(-dt*4.1));dirty=true;
        if(abs(s.tilt-goal)<=.0002)save();
      }
    }
    const requested=moving?min(mag,1)*min(speed,300000,5+f.height*1.5):0;
    f.speed=moving?lerp(f.speed,requested,k):0;
    const p=s.world.point;
    s.yaw=shortAngle(s.yaw+dir('arrowright','arrowleft')*dt*1.46/s.zoom);
    s.tilt=clamp(s.tilt+dir('arrowup','arrowdown')*dt*1.24/s.zoom,min(s.tilt,-1.51),1.5);
    if(f.speed){
      const d=f.speed*dt;
      const next=moonAdvance(p,s.yaw,right*d/mag,forward*d/mag);
      if(s.world.nav&&f.cruise&&right===0&&forward===1){
        const target=moonDestination(s.world.selected),leg=moonLeg(p,target);
        if(leg.length<=d+.02&&abs(shortAngle(s.yaw-leg.bearing))<.0001){
          next.point=target;f.speed=0;f.cruise=false;f.riseTo=f.height;dirty=true;save();
        }
      }
      if(!moonField.grid&&moonLeg(s.world.origin,next.point).length>walkLimit){
        f.speed=0;s.edge=true;
      }else{
        s.yaw=next.yaw;
        moonPlace(s,next.point);
      }
    }else if(v||f.height!==targetHeight||f.moving)moonPlace(s,p);
    f.moving=f.height!==targetHeight||!!f.speed;
  }
  if(s.flight&&(f.mode!=='free'&&!f.paused||f.speed||abs(f.height-moonTargetHeight(f))>.01||s.keys.size)){
    dirty=true;
    if(!f.saved||last-f.saved>650){f.saved=last;save()}
  }
}

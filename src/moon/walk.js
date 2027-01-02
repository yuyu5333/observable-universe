'use strict';
const walkLimit=360,walkSeconds=6.8;
const walkEntry={id:'moonwalk',host:'earth',stage:0,name:'Moonwalk',kind:'Surface',
  en:'Land on the Moon',aliases:['Walk on the Moon','Lunar surface','Lunar landing','Moon walk','First person',
    'Lunar flight','Moon map','Fly over the Moon','Eagle','Tranquility Base']};
const roverEntry={id:'yutu-2',host:'earth',stage:0,name:'Yutu 2',kind:'Rover',
  en:'Chang’e 4 · Lunar far side',aliases:['Jade Rabbit','Chang’e 4 rover','Yutu-2','Lunar rover','Drive']};
catalog.push(walkEntry,roverEntry);
const walkStops={
  'apollo-11':[
    {name:'Eagle',x:0,z:0,h:3.15,r:2.47,blurb:'Armstrong and Aldrin landed here in July 1969. This reconstruction includes the ascent stage that carried them back to orbit.'},
    {name:'Laser reflector',x:-5.36,z:12.93,h:.35,r:.7,blurb:'A mirror array reflects laser pulses toward Earth. At the mean Earth–Moon distance a pulse makes the round trip in about 2.56 seconds.'},
    {name:'Little West',x:56,z:-5,h:0,r:0,blurb:'Walk east to the rim and look back toward Eagle. Neil Armstrong photographed this crater near the end of the first moonwalk.'}
  ],
  'change-4':[
    {name:'Chang’e 4',x:0,z:0,h:1.73,r:1.78,blurb:'The first spacecraft to land softly on the lunar far side arrived here in January 2019. Queqiao relayed signals around the Moon.'},
    {name:'Yutu 2',x:2.65,z:4.95,h:1,r:1.66,blurb:'The six-wheeled rover rolled down twin ramps. Look for the wheel tracks leading away from the lander. Its position and tracks here are illustrative.'},
    {name:'Shallow hollow',x:-15,z:35,h:0,r:0,blurb:'This low point lies southwest of the landing site. Follow the slope on the stereo map. The small pits and stones are simulated.'}
  ],
  'change-6':[
    {name:'Chang’e 6',x:0,z:0,h:2.27,r:1.85,blurb:'In June 2024 Chang’e 6 returned the first samples from the far side of the Moon. The model shows the craft before the ascent stage departed.'},
    {name:'Camera rover',x:-3.6,z:4.7,h:.27,r:.52,blurb:'A small mobile camera photographed the lander and its ascent stage. Its position here is illustrative. Turn around for a similar view.'},
    {name:'Northern basin',x:54,z:-81,h:0,r:0,blurb:'A depression northeast of the spacecraft appears in the stereo terrain. Walk across it and compare your height to the landing site.'}
  ],
  'blue-ghost':[
    {name:'Blue Ghost',x:0,z:0,h:1.06,r:1.24,blurb:'Four shock-absorbing legs supported this uncrewed lander through a lunar day. The model follows the overall dimensions. Its orientation and equipment layout are approximate.'},
    {name:'Eclipse camera',x:.75,z:-.49,h:1.38,r:.38,blurb:'On 14 March 2025, Blue Ghost saw a ring of sunlight around Earth. The lander’s cameras also recorded the lunar ground turning red. Replay the event, then return to walk under the darkened sky.'},
    {name:'Eastern hollow',x:168,z:68,h:0,r:0,blurb:'The stereo survey shows a depression about 9 m below the landing site. Compare the field map with the orbital mosaic, made before Blue Ghost arrived.'}
  ]
};
const moonSpawns=[[5,12.7,.085],[.84,10.5,-.043],[-2.4,10.65,-.025],[5.55,-2.55,-.09]];
function moonSpawnYaw(i){
  const [x,z]=moonSpawns[i];
  return Math.atan2(-x,z)+(i===1?.162:i===2?-.058:.047);
}
function walkModel(ground,mesh){
  const site=ground.site,a=site.lon*RAD,b=site.lat*RAD;
  const earth=norm([-sin(a),cos(a)*cos(b)-1737.4/384400,sin(b)*cos(a)]);
  const index=lunarSites.indexOf(site);
  const [x,z,tilt]=moonSpawns[index],yaw=moonSpawnYaw(index);
  const spots=walkStops[site.id].map(o=>({...o}));
  const rover=index===1?Object.assign(spots[1],{heading:PI,speed:0,range:0,
    spin:new Float64Array(6),steer:new Float64Array(6),imprint:new Float64Array(6),
    track:[],stamped:0,trail:[[spots[1].x,spots[1].z]],revision:0}):null;
  const obstacles=spots.filter(p=>p.r>0);
  // Leave room between the landing pads to approach the experiment deck.
  const leg=index===0?4.12:index===3?1.565:2.26;
  for(let k=0;k<4;k++){
    const angle=PI/2*k+(index===0?0:PI/4);
    obstacles.push({x:cos(angle)*leg,z:sin(angle)*leg,r:index===0?.85:index===3?.45:.64});
    if(index===0)obstacles.push({x:cos(angle)*3.052,z:sin(angle)*3.052,r:.862});
  }
  // Clearance for the low ends of the arrays, deployment ramps and scoop.
  if(index===1||index===2)for(const side of [-1,1]){
    for(const x of index===1?[1.79,2.53,3.29]:[1.85,2.56,3.26,3.97])
      obstacles.push({x:x*side,z:.24,r:index===1?.866:.95});
  }
  if(index===1)for(const z of [1.65,2.41,3.14])obstacles.push({x:0,z,r:1.047});
  if(index===2)for(const [x,z] of [[1.78,2.14],[2.26,2.48],[2.68,2.83],[2.74,2.34]])
    obstacles.push({x,z,r:.556});
  const s={ground,mesh,site,earth,spots,obstacles,index,spawn:{x,z,tilt,yaw},
    x,z,tilt,yaw,air:0,vy:0,pace:0,stride:0,distance:0,prints:[],trail:[[x,z]],foot:1,
    drop:0,lifting:false,keys:new Set(),stick:[0,0],drag:null,look:null,zoom:1,light:0,
    target:0,edge:false,elapsed:0,clean:false,seen:new Set(),info:'',hint:0,rover,driving:false};
  walkSun(s,0);
  return s;
}
// A preset has a reference meridian. Hold it fixed during a survey
// or a takeover. At high latitudes even a short walk can cross many
// meridians. Tying sunlight to the camera would spin the entire sky.
function moonSunMeridian(s){
  const f=s.flight;
  if(f?.mode==='survey')return f.sweep.center.lon;
  if(f?.mode==='route'&&f.lightFrom!=null){
    const a=smooth((f.time/f.seconds-.1)/.8);
    return shortAngle(f.lightFrom*RAD+a*f.lightTurn)/RAD;
  }
  return s.sunAnchor??s.world?.point.lon??s.site.lon;
}
function walkSun(s,index){
  if(s.epoch){s.epoch=null;s.skyPose=null}
  // Hour angle east of the reference meridian. This is a lighting
  // study independent of the date or orientation of the hardware.
  s.light=index;
  const p=s.world?.point||s.site,b=p.lat*RAD;
  if(s.orbitSun){
    s.sun=[dot(s.orbitSun,p.e),dot(s.orbitSun,p.n),dot(s.orbitSun,p.s)];
    return;
  }
  const line=[1.19,.46,-1.26][index]+(moonSunMeridian(s)-p.lon)*RAD;
  s.sun=[sin(line),cos(line)*cos(b),cos(line)*sin(b)];
}
function walkJump(s){
  if(walkRemote(s)||s.vy||s.air||s.drop||s.info)return false;
  s.touchdown=null;
  s.vy=s.planet?2.21:1.78;
  return true;
}
function walkBound(s,p=s,previous){
  const driver=p!==s,margin=driver?.79:0;
  const blocks=driver?[...s.obstacles.filter(o=>o!==p),{x:s.x,z:s.z,r:p.r-margin}]:s.obstacles;
  const limit=!driver&&(s.planet||s.world&&moonField.grid)?Infinity:walkLimit;
  const clear=(x,z)=>hypot(x,z)<=limit+.00001&&
    blocks.every(o=>hypot(x-o.x,z-o.z)>=o.r+margin-.00001);
  for(let pass=0;pass<5;pass++){
    let changed=false;
    for(const o of blocks){
      const a=p.x-o.x,b=p.z-o.z,radius=o.r+margin;
      if(a*a+b*b>=(radius-.000001)**2)continue;
      const r=hypot(a,b);
      p.x=o.x+(r?a/r:0)*radius;
      p.z=o.z+(r?b/r:1)*radius;changed=true;
    }
    const d=hypot(p.x,p.z);
    if(d>limit){p.x*=limit/d;p.z*=limit/d;changed=true}
    if(!changed)break;
  }
  // Resolve a bad bookmark inside overlapping keep-out areas. During a
  // walk we already have a known clear point at the previous simulation step.
  if(!clear(p.x,p.z)){
    if(previous&&clear(...previous))[p.x,p.z]=previous;
    else search:for(let radius=.09;radius<10;radius+=.18)for(let i=0;i<24;i++){
      const x=p.x+radius*sin(i*PI/12),z=p.z+radius*cos(i*PI/12);
      if(clear(x,z)){p.x=x;p.z=z;break search}
    }
  }
  s.edge=hypot(p.x,p.z)>=limit-.01;
}
function walkPrint(s,pair=false,impact=0){
  const side=s.foot;
  if(pair){
    s.stride=s.pace=0;
    if(!still&&impact>0)s.touchdown={force:clamp(impact/1.78,0,1.22),t:0,bend:0};
    if(s.exterior){s.exterior.beat=suitBeat(s);s.exterior.strength=0}
  }else s.foot*=-1;
  // Read the same ankle matrices that place the visible boot soles.
  // The next stride starts on the opposite side of the planted foot.
  const boots=suitFootContact(suitTransforms(s));
  const stamp=([x,z,a,b],i)=>{
    const force=pair?impact/1.78:(s.pace-.18)/2.93;
    const yaw=a||b?Math.atan2(b,a):suitYaw(s);
    s.prints.push({x,z,yaw});
    kickDust(s,x,z,yaw,i?1:-1,force,pair);
    if(s.prints.length>144)s.prints.shift();
  };
  if(pair)boots.forEach(stamp);else stamp(boots[side>0?1:0],side>0);
  s.printVersion=(s.printVersion||0)+1;
}
function walkStep(s,dt,side,forward,fast=false){
  const speed=(fast?3.65:1.67)/max(1,hypot(side,forward));
  const x=s.x,z=s.z,dx=side*cos(s.yaw)+forward*sin(s.yaw),dz=side*sin(s.yaw)-forward*cos(s.yaw);
  const wasAirborne=s.air>0||s.vy>0;
  const y0=walkFloor(s.mesh,x,z)+s.air;
  if(s.planet&&(side||forward))expeditionAdvance(s,side*dt*speed,forward*dt*speed);
  else if(s.world&&moonField.grid&&(side||forward)){
    const origin=s.world.origin;
    const next=moonAdvance(moonFrom(origin,x,z),s.yaw,side*dt*speed,forward*dt*speed);
    [s.x,s.z]=moonLocal(origin,next.point);
    s.yaw=next.yaw;
  }else{s.x+=dx*dt*speed;s.z+=dz*dt*speed}
  walkBound(s,s,[x,z]);
  const d=hypot(s.x-x,s.z-z);
  s.distance+=d;
  s.pace=d/max(.0001,dt);
  const length=fast?1.05:.69;
  // Keep the phase continuous when changing speed or camera.
  if(s.stepLength!==length){s.stride*=length/(s.stepLength||.69);s.stepLength=length}
  if(s.exterior)suitAdvance(s,d,dt);
  if(d>1e-6){
    const yaw=moonGroundYaw(s);
    s.strafe=((s.x-x)*cos(yaw)+(s.z-z)*sin(yaw))/d;
    s.forward=((s.x-x)*sin(yaw)-(s.z-z)*cos(yaw))/d;
    if(s.exterior)suitTurn(s,dt);
  }
  if(wasAirborne){
    const gravity=s.planet?.gravity??1.62;
    s.air=max(0,y0+s.vy*dt-gravity*.5*dt*dt-walkFloor(s.mesh,s.x,s.z));
    s.vy-=gravity*dt;
    if(!s.air){const hit=-s.vy;s.vy=0;walkPrint(s,true,hit)}
  }else{
    s.stride+=d;
    if(s.stride>=length){s.stride%=length;walkPrint(s)}
  }
  const end=s.trail[s.trail.length-1];
  if(hypot(s.x-end[0],s.z-end[1])>1.75){
    s.trail.push([s.x,s.z]);if(s.trail.length>360)s.trail.shift();
  }
  if(d>0||s.edge){
    if(s.planet)expeditionFollow(s);else moonFollow(s);
  }
}
function walkRemote(s){return s?.driving||s?.portrait||!!s?.instrument}
function walkCenter(s){return s.instrument?s.spots[0]:walkRemote(s)?s.spots[1]:s}
function driveRover(s,dt,side,throttle,fast){
  const r=s.rover,x=r.x,z=r.z;
  // These speeds compress a traverse into an interactive visit.
  const turn=clamp(side,-1,1)*dt*1.28;
  const target=clamp(throttle,-1,1)*(fast?3.32:1.95);
  r.speed+=clamp(target-r.speed,-dt*6,dt*6);
  r.heading=shortAngle(r.heading+turn);
  s.yaw=shortAngle(s.yaw+turn);
  const mid=r.heading-turn*.5;
  r.x+=sin(mid)*r.speed*dt;r.z-=cos(mid)*r.speed*dt;
  walkBound(s,r,[x,z]);
  const d=hypot(r.x-x,r.z-z);
  r.range+=d;
  if(turn||d){yutuRoll(s,x,z,turn,dt);r.revision++}
  const prev=r.trail.at(-1);
  if(hypot(r.x-prev[0],r.z-prev[1])>.98){
    r.trail.push([r.x,r.z]);if(r.trail.length>500)r.trail.shift();
  }
}
function walkCamera(s,w,h){
  const t=smooth(s.drop),height=exp((s.planet?7.85:6.55)*t)-1;
  const offset=.43*height;
  const x=s.x-offset*sin(s.yaw),z=s.z+offset*cos(s.yaw);
  const bob=still||s.air||s.drop?0:.034*s.pace/2*sin(s.distance*TAU/.74);
  const y=(moonAirspace(s)||!s.mesh?0:walkFloor(s.mesh,x,z))+1.66+s.air+height+bob+(s.flight?.height||0);
  let tilt=lerp(s.tilt,-1.18,smooth(1.8*t)),yaw=s.yaw;
  let focal=min(.895*h,.855*w)*s.zoom;
  if(s.reel){
    focal=replayFocal(s,w,h);
    if(s.reel.lock&&s.skyPose)tilt=lockedTilt(s,w,h);
  }else if(s.epoch?.name==='as8'&&s.flight)focal=min(.895*h,lerp(.855,1.22,smooth((s.zoom-1)/3))*w)*s.zoom;
  else if(s.epoch?.name==='eclipse'&&!walkRemote(s)){
    // Keep the ground and sky in frame together at eye level. Blend
    // continuously back to the normal flight and telephoto lenses.
    const a=s.look?.widen?smooth(s.look.time/.85):1;
    const k=a*(1-smooth((s.flight?.height||0)/22))*(1-smooth((s.zoom-1)/2));
    focal=lerp(focal,min(.642*h,.815*w)*s.zoom,k);
  }
  if(s.look?.pullback){
    const start=s.look.pullback,k=smooth(s.look.time/.98);
    const ratio=start.focal/min(.642*H,.815*W);
    focal*=Math.pow(ratio,1-k);
    yaw=start.yaw+shortAngle(yaw-start.yaw)*k*k;
    tilt=lerp(start.tilt,tilt,k*k);
  }
  // Bending over puts the visor in front of the pressure suit. Keep
  // remote cameras and the ranging instrument independent of this pose.
  const onFoot=!s.exterior&&!walkRemote(s)&&!s.echo&&!s.drop&&!s.flight;
  // Match the standing eye position at both ends of a lunar transfer.
  // Ease the helmet lean out before the camera points down at the ground.
  const stance=onFoot?1:s.flight?.lunarPass?1-smooth(s.flight.height/1.5):0;
  const head=s.flight?.lunarPass?.ground.tilt??tilt;
  const bend=stance*smooth((-head-.46)/1.06);
  const lean=stance*.318*smooth((-head-.08)/.38)+.11*bend;
  const gear=onFoot&&tilt<-.46&&s.info!=='sample';
  tilt-=.046*bend;
  const groundYaw=yaw-groundTwist(s);
  const follow=s.flight?.mode==='rotor'?sortieCamera(s,w,h):s.instrument?inspectionCamera(s,w,h):s.exterior?suitView(s,w,h):s.driving&&s.follow?yutuFollowView(s,yaw,tilt):null;
  if(follow?.focal)focal=follow.focal;
  if(follow){tilt=follow.tilt;yaw+=follow.pan||0}
  let eye=follow?follow.eye:s.driving?roverPose(s).camera:s.portrait?miniCamera(s):
    [x+lean*sin(groundYaw),y-.098*bend,z-lean*cos(groundYaw)];
  if(s.reel&&!s.flight&&!s.wild&&!walkClear(s,s.x,s.z))eye[1]+=[5.1,1.7,2.62,.43][s.index];
  if(s.look?.pullback){
    const from=s.look.pullback.eye;
    const t=smooth(s.look.time/.98);
    for(let i=0;i<3;i++)eye[i]=lerp(from[i],eye[i],i===1?t*t:t);
  }
  if(s.portrait)focal=min(.898*h,.468*w)*s.zoom;
  if(s.echo){
    // Frame the experiment beside the timing panel from the visitor's
    // actual position. Closing the panel restores the original lens.
    const [u,v,q]=add(walkReflector(s),eye,-1);
    const land=w>h,range=hypot(u,v,q);
    const lens=range*min(w*.46,h*(land?.58:.34));
    focal=clamp(lens,min(.89*h,.85*w),min(6.3*h,6*w));
    tilt=Math.atan2(v,hypot(u,q));
    const angle=land?Math.atan(min(193,w*.245)/(focal*cos(tilt))):0;
    yaw=Math.atan2(u,-q)-angle;
    tilt=Math.atan2(v,hypot(u,q)*cos(angle))-(land?0:Math.atan(.282*h/focal));
  }
  if(s.transit)({yaw,tilt,focal}=phobosLens(s,w,h,{yaw,tilt,focal}));
  if(s.depot?.lens)({eye,yaw,tilt,focal}=sampleLens(s,w,h,eye,yaw,tilt,focal));
  const flight=s.flight,pass=flight?.encounter;
  const forward=pass?.forward||[sin(yaw)*cos(tilt),sin(tilt),-cos(yaw)*cos(tilt)];
  let right=pass?.right||[cos(yaw),0,sin(yaw)],up=pass?.up||cross(right,forward);
  if(flight?.leveling){
    const a=flight.leveling.roll*(1-smooth(flight.leveling.t));
    right=add(mul(right,cos(a)),up,sin(a));up=cross(right,forward);
  }
  const offX=w*(s.flight?.offX||0),offY=h*(s.flight?.offY||0);
  function project(p){
    const delta=add(p,eye,-1),depth=dot(forward,delta);
    const a=focal/max(.01,depth);
    return {x:w*.5+offX+a*dot(right,delta),y:h*.5+offY-a*dot(up,delta),depth};
  }
  return {eye,forward,right,up,focal,project,w,h,height,gear,offX,offY};
}
function walkAim(s,id){
  if(id==='earth'&&s.earth[1]<=0)return;
  suitEnd(s);
  let delta;
  if(id==='earth'){
    if(s.earthFocus){
      const p=s.earthFocus;
      s.earthFocus=null;
      s.look={from:s.yaw,lower:s.tilt,zoom:s.zoom,dy:shortAngle(p.yaw-s.yaw),tilt:p.tilt,to:p.zoom,time:0};
      if(still)walkPan(s,1);
      return;
    }
    s.earthFocus={yaw:s.yaw,tilt:s.tilt,zoom:s.zoom};
    delta=s.earth;
  }else{
    s.earthFocus=null;
    const o=walkStop(s,id);
    if(!o)return;
    s.target=id;
    const eye=s.follow?yutuAimPoint(s):walkCamera(s,1,1).eye;
    delta=[o.x-eye[0],walkFloor(s.mesh,o.x,o.z)+o.h-eye[1],o.z-eye[2]];
  }
  const yaw=Math.atan2(delta[0],-delta[2])+(s.planet?.twist||0),tilt=Math.atan2(delta[1],hypot(delta[0],delta[2]));
  s.look={from:s.yaw,lower:s.tilt,zoom:s.zoom,dy:shortAngle(yaw-s.yaw),tilt,to:id==='earth'?5:1,time:0};
  if(still)walkPan(s,1);
}
function walkPan(s,dt){
  const a=s.look;
  if(a.pullback){
    if((a.time+=dt)>=.98)s.look=null;
    return;
  }
  const f=smooth((a.time+=dt)/.85);
  s.yaw=a.from+a.dy*f;s.tilt=lerp(a.lower,a.tilt,f);s.zoom=lerp(a.zoom,a.to,f);
  if(f>=1)s.look=null;
}

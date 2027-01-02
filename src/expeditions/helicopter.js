'use strict';
// An Ingenuity replay is a visitor to the same Jezero field. On foot,
// time can continue while the observer walks, photographs or waves.
function sortiePlan(h){
  const number=Number(h.get('sortie'));
  const leg=ingenuityFlights[Number.isInteger(number)?clamp(number,1,72)-1:0];
  const path=sortiePath(leg),stop=leg.stop;
  const params=new URLSearchParams(h);
  const view=['ground','nav'].includes(h.get('rotor'))?h.get('rotor'):'follow';
  if(view!=='ground'){
    for(const k of ['walk','camera','wave','pose','origin'])params.delete(k);
  }
  params.delete('agl');params.set('start','ground');
  params.set('at',[path.origin.lat,path.origin.lon].join(','));
  if(!params.has('light'))params.set('light','noon');
  const planet=marsLanding(params,'mars');
  const origin=view==='ground'&&params.has('walk')&&params.has('origin')?planet.origin:path.origin;
  Object.assign(planet,{home:path.origin,origin,stop,sol:stop[0],heading:stop[4]*RAD,
    marker:groundFrame(stop[2],stop[1],marsDatum)});
  const seconds=Number(h.get('t'));
  const time=Number.isFinite(seconds)?clamp(seconds,0,leg.seconds):0;
  const paused=h.get('play')==='0'||h.get('play')!=='1'&&(still||h.has('t'))||time===leg.seconds;
  return {params,planet,path,time,paused,view};
}
function sortieHash(s,pack){
  const r=s.sortie;
  const angle=r.view==='ground'?'':'&lens='+pack([s.yaw,s.tilt,s.zoom,s.light]);
  return '&sortie='+r.path.leg.number+'&rotor='+r.view+'&t='+Number(r.time.toFixed(4))+
    '&rate='+r.rate+'&play=0'+angle;
}
function startSortie(s,plan){
  bindSortie();
  const {time,path,paused,params,view}=plan;
  const rate=Number(params.get('rate'));
  s.sortie={time,path,paused,view,rate:[1,2,4].includes(rate)?rate:1,
    model:surfaceModels.get('ingenuity'),block:{r:.86},sample:rotorSample(path,time)};
  s.drop=0;
  if(view==='ground'&&params.has('walk')){
    sortieSafety(s);
  }else{
    sortieView(s,view,true);
    if(view==='ground'&&params.get('camera')==='suit'){
      suitStart(s,params.get('pose'));greetingLink(s,params);walkMode(s);
    }
    const lens=readLandingNumbers(params,'lens',4);
    if(lens&&view!=='ground'){
      s.yaw=shortAngle(lens[0]);s.tilt=walkPitch(s,lens[1]);
      s.zoom=clamp(lens[2],1,7);expeditionLight(s,clamp(round(lens[3]),0,2));
    }
  }
}
function endSortie(s){
  s.obstacles=s.obstacles.filter(o=>o!==s.sortie.block);
  if(s.flight?.mode==='rotor')s.flight=null;
  s.sortie=null;
  $('#air-console').hidden=true;
}
function sortieSafety(s){
  const r=s.sortie,block=r.block;
  const q=rotorPosition(s);
  block.x=q.x;block.z=q.z;
  const low=q.h<1.92&&r.view==='ground';
  const index=s.obstacles.indexOf(block);
  if(low&&index<0)s.obstacles.push(block);
  else if(!low&&index>=0)s.obstacles.splice(index,1);
  if(low&&!s.instrument&&hypot(s.x-q.x,s.z-q.z)<block.r)walkBound(s);
}
function sortieSync(s){
  const r=s.sortie;
  r.sample=rotorSample(r.path,r.time);
  if(r.view!=='ground'){
    const q=rotorPosition(s);
    s.x=q.x;s.z=q.z;
    s.flight.height=q.h;
    s.flight.paused=r.paused;
    expeditionFollow(s);
  }
  sortieSafety(s);
  dirty=true;
}
function sortieView(s,view,initial=false){
  if(s.info)walkPanel(s,'');
  const r=s.sortie,leg=r.path.leg;
  if(s.instrument)leaveInspection(s);
  suitEnd(s);releaseWalk(s);
  s.look=null;s.air=s.vy=s.stride=s.pace=0;
  r.view=view;
  const q=rotorPosition(s);
  if(view==='ground'){
    s.flight=null;
    const rise=smooth(q.h/2.85),range=lerp(1.68,3.05,rise);
    const yaw=Math.atan2(s.sun[0],-s.sun[2])+PI-lerp(1.55,1.12,rise)-.62;
    s.x=q.x-range*sin(yaw);s.z=q.z+range*cos(yaw);
    s.yaw=shortAngle(yaw+groundTwist(s));
    const dy=walkFloor(s.mesh,q.x,q.z)-walkFloor(s.mesh,s.x,s.z);
    s.tilt=Math.atan2(q.h+.29-1.66+dy,range)+.054*(1-rise);
    s.zoom=1;
    walkBound(s);expeditionFollow(s);
    s.trail.push(null,[s.x,s.z]);
  }else{
    s.flight={mode:'rotor',planet:true,step:0,height:q.h,paused:r.paused};
    if(view==='nav'){
      s.yaw=q.yaw;s.tilt=-1.52;
    }else{
      // Frame the craft in profile and avoid looking through the Sun.
      s.yaw=leg.number===1?-.78:shortAngle(leg.start[2]*RAD+.69);
      s.tilt=-.185;
    }
    s.zoom=1;
  }
  sortieSync(s);walkMode(s);
  if(!initial){$('#walk-glass').focus({preventScroll:true});save()}
}
function sortieCamera(s,w,h){
  const r=s.sortie,pose=rotorPose(s),q=rotorPosition(s);
  const eye=Array.from(pose.offsets.subarray(0,3));
  if(r.view==='nav'){
    // Place the lens below the body, aligned with the opening. Keep the
    // landing legs in frame when close to the ground.
    for(let i=0;i<3;i++)eye[i]+=.115*pose.body[3+i]-.046*pose.body[6+i];
    return {eye,tilt:min(-.34,s.tilt),focal:min(.552*h,.602*w)*s.zoom};
  }
  const yaw=moonGroundYaw(s),tilt=clamp(s.tilt,-1.48,1.16);
  const span=2.14+.58*smooth(q.h/6),radius=span*cos(tilt);
  eye[0]-=radius*sin(yaw);eye[2]+=radius*cos(yaw);
  const target=eye[1]+.294;
  eye[1]=max(target-span*sin(tilt),walkFloor(s.mesh,eye[0],eye[2])+.085);
  return {eye,tilt:Math.atan2(target-eye[1],radius),focal:min(.932*h,.914*w)*s.zoom};
}
function sortiePlay(s){
  const r=s.sortie;
  if(r.time>=r.path.leg.seconds){r.time=0;r.paused=false}
  else r.paused=!r.paused;
  sortieSync(s);save();
}
function seekSortie(s,t){
  if(!Number.isFinite(t))return;
  const r=s.sortie;
  r.paused=true;r.time=clamp(t,0,r.path.leg.seconds);
  sortieSync(s);save();
}
function advanceSortie(s,dt){
  const r=s.sortie;
  if(!r.paused){
    r.time=min(r.path.leg.seconds,r.time+r.rate*dt);
    if(r.time>=r.path.leg.seconds){r.paused=true;save()}
    sortieSync(s);
  }
  if(r.view==='ground')return;
  const held=k=>Number(s.keys.has(k));
  const right=held('arrowright')-held('arrowleft')+held('d')-held('a');
  const up=held('arrowup')-held('arrowdown')+held('w')-held('s');
  if(right||up){
    s.yaw=shortAngle(s.yaw+right*dt*1.57/s.zoom);
    s.tilt=walkPitch(s,s.tilt+up*dt*1.31/s.zoom);dirty=true;save();
  }
}
function sortieKey(s,e,k){
  if(s.info||e.target.closest('button')&&(k===' '||k==='enter'))return false;
  const field=s.sortie.view==='ground';
  if(e.target===$('#air-time')&&['arrowleft','arrowright','arrowup','arrowdown','home','end','pageup','pagedown'].includes(k))return true;
  if(k==='k'||k===' '&&!field){
    e.preventDefault();if(!e.repeat)sortiePlay(s);return true;
  }
  if(field)return false;
  if(k==='escape'&&s.clean)return false;
  if(['a','d','w','s','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
    e.preventDefault();s.keys.add(k);return true;
  }
  if(['1','2','3','b','v','escape','g','t'].includes(k)){
    if(!e.repeat){
      const lens=k==='1'?'follow':k==='2'?'nav':k==='b'||k==='v'?s.sortie.view==='nav'?'follow':'nav':'ground';
      sortieView(s,lens);
    }
    return true;
  }
  if(k==='r'){if(!e.repeat)seekSortie(s,0);return true}
  if(k==='m'){if(!e.repeat)walkPanel(s,'air');return true}
  return ['e','q','j','enter'].includes(k);
}

// A shared portrait is available when the walker faces the aircraft.
// Never turn the visitor or move their boots while dragging the camera.
function frameRotor(s){
  const q=rotorPosition(s),dx=q.x-s.x,dz=q.z-s.z;
  const bearing=Math.atan2(dx,-dz),rise=smooth(q.h/2.85);
  if(hypot(dx,dz)>4.7||abs(shortAngle(bearing-moonGroundYaw(s)))>.19)return false;
  s.yaw=shortAngle(bearing+groundTwist(s)+lerp(1.55,1.12,rise));
  return true;
}
function rotorPortrait(s,rig,w,h,close){
  const q=rotorPosition(s),yaw=moonGroundYaw(s);
  const dx=q.x-s.x,dz=q.z-s.z;
  const range=hypot(dx,dz);
  if(range>=6.4)return;
  const gap=abs(shortAngle(Math.atan2(dx,-dz)-yaw));
  const amount=(1-smooth((range-3.4)/3))*(1-smooth((gap-1.73)/.63))*(1-close);
  const angle=shortAngle(Math.atan2(q.x-rig.eye[0],rig.eye[2]-q.z)-yaw);
  rig.pan=lerp(rig.pan,.52*clamp(angle,-.72,.72),amount);
  // Fit boots, waving glove and the whole swept rotor disk. Adapt to
  // the angle subtended at this camera, even on a sloping launch pad.
  if(!amount)return;
  const forward=yaw+rig.pan;
  const depth=(x,z)=>(x-rig.eye[0])*sin(forward)-(z-rig.eye[2])*cos(forward);
  const base=walkFloor(s.mesh,s.x,s.z)-rig.eye[1];
  const rotor=walkFloor(s.mesh,q.x,q.z)+min(3.3,q.h)+.565-rig.eye[1];
  const low=Math.atan2(base,max(.96,depth(s.x,s.z)));
  const high=max(Math.atan2(base+2.10,max(.96,depth(s.x,s.z))),
    Math.atan2(rotor,max(.96,depth(q.x,q.z)-.613)));
  const span=.5*(high-low),pitch=.5*(low+high)+.053;
  const focal=min(.948*h,.879*w,.338*h/Math.tan(span));
  rig.tilt+=amount*(pitch+.136);
  rig.focal=lerp(rig.focal,focal*s.zoom,amount);
}
function helmetRotor(s){
  const q=rotorPosition(s),dx=q.x-s.x,dz=q.z-s.z;
  const head=Math.atan2(dx,-dz),turn=lerp(1.55,1.12,smooth(q.h/2.85));
  if(hypot(dx,dz)>4.7||abs(shortAngle(head+turn-moonGroundYaw(s)))>.077)return;
  s.yaw=shortAngle(head+groundTwist(s));
}

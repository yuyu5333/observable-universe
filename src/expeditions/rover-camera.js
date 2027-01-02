'use strict';
// Component centers in the NASA/JPL-Caltech model, expressed in the
// rover's right/up/aft axes. Only the mast has a stereo pair. The other
// three lenses are free inspection cameras outside the rover.
const inspectionViews=[
  {id:'mast',title:'Mastcam-Z',center:[.554,1.987,-.663],eye:[.554,1.987,-.968],
    note:'Switch eyes to see nearby objects shift against the horizon.'},
  {id:'arm',asset:'turret',title:'Sampling arm',center:[-.292,1.786,-2.015],eye:[.61,2.17,-3.12],
    note:'The turret carries a coring drill, PIXL and SHERLOC.'},
  {id:'wheels',asset:'wheel',title:'Wheels',center:[1.079,.269,-1.095],eye:[2.12,.66,-1.752],
    note:'Six aluminum wheels ride on a rocker-bogie suspension.'},
  {id:'power',asset:'generator',title:'Power',center:[0,1.16,1.23],eye:[1.584,1.89,2.83],
    note:'The generator at the rear turns heat from radioactive decay into electricity.'}
];
function inspectionPoint(p,[x,y,z]){
  return add(add(add(p.center,p.right,x),p.up,y),p.aft,z);
}
function rigAvailable(s){
  const o=s.spots[0];
  return !!(s.planet?.id==='mars'&&o&&!s.flight&&!s.air&&!s.vy&&hypot(o.x-s.x,o.z-s.z)<48);
}
function inspectionCamera(s,w,h){
  const lens=s.instrument,pose=perseverancePose(s,s.spots[0]);
  const anchor=inspectionPoint(pose,lens.view.center);
  const a=moonGroundYaw(s),right=[cos(a),0,sin(a)];
  const forward=[sin(a)*cos(s.tilt),sin(s.tilt),-cos(a)*cos(s.tilt)];
  const mast=lens.type==='mast';
  // Keep the axes parallel, so the apparent shift between views depends
  // on depth. Zoom and direction are shared by both eyes.
  const eye=mast?add(add(anchor,forward,.286),right,.121*lens.eye):
    add(anchor,forward,-lens.distance);
  if(!mast)eye[1]=max(eye[1],walkFloor(s.mesh,eye[0],eye[2])+.102);
  return {eye,tilt:s.tilt,focal:min(.93*h,1.21*w)*s.zoom};
}
function aimInspection(s,viewer=false){
  const lens=s.instrument,pose=perseverancePose(s,s.spots[0]);
  const focus=inspectionPoint(pose,lens.view.center);
  const mast=lens.type==='mast';
  const offset=add(inspectionPoint(pose,lens.view.eye),focus,-1);
  lens.distance=hypot(...offset);
  const shift=mast&&viewer?[s.x-focus[0],walkFloor(s.mesh,s.x,s.z)+.964-focus[1],s.z-focus[2]]:
    mast?add(pose.aft,pose.up,.165):offset;
  if(mast&&!viewer)for(let i=0;i<3;i++)shift[i]*=-1;
  const dir=mast?shift:mul(shift,-1);
  s.yaw=shortAngle(Math.atan2(dir[0],-dir[2])+groundTwist(s));
  s.tilt=Math.atan2(dir[1],hypot(dir[0],dir[2]));
  lens.yaw=s.yaw;lens.tilt=s.tilt;
  s.zoom=mast?(viewer?clamp((hypot(...dir)-.286)*.303,1,7):1):lens.type==='power'?1.24:lens.type==='arm'?1.12:1.25;
  s.look=null;
}
function useInspection(s,type='mast',h=null){
  const view=inspectionViews.find(v=>v.id===type);
  if(!view||!rigAvailable(s))return;
  const prev=s.instrument;
  if(type!=='mast')s.greeting=null;
  const align=h&&readLandingNumbers(h,'walk',7);
  const restore=align&&readLandingNumbers(h,'helmet',3);
  if(!prev){
    const helmet=restore?{yaw:shortAngle(restore[0]),tilt:clamp(restore[1],-1.52,1.52),zoom:clamp(restore[2],1,7)}:
      {yaw:s.yaw,tilt:s.tilt,zoom:s.zoom,exterior:s.exterior};
    const eye=inspectionPoint(perseverancePose(s,s.spots[0]),inspectionViews[0].center);
    s.bootView={yaw:Math.atan2(eye[0]-s.x,s.z-eye[2])};
    s.exterior=null;s.inHand=helmet;
  }
  releaseWalk(s);
  if(s.info&&!h)walkPanel(s,'');
  const eye=h?.get('eye')==='right'?1:-1;
  s.instrument={type,view,eye};
  aimInspection(s,type==='mast');
  if(align&&hypot(align[0],align[1])<=6000){
    s.yaw=shortAngle(align[2]);s.tilt=clamp(align[3],-1.52,1.52);s.zoom=clamp(align[4],1,7);
    holdInspection(s);
  }
  if(prev?.type!==type){
    if(s.planet.simple){s.planet.requested=false;s.planet.simple=false}
    s.mesh={...s.mesh};
  }
  if(view.asset&&!surfaceModels.has(view.asset))loadSurfaceModel(view.asset).then(()=>{
    if(visit.walk!==s||s.instrument?.type!==type)return;
    s.mesh={...s.mesh};dirty=true;
  }).catch(()=>{});
  if(!h){
    $('#walk-glass').focus({preventScroll:true});
    dirty=true;save();
  }
}
function holdInspection(s){
  const lens=s.instrument;
  if(!lens||lens.type==='mast')return;
  // Limit each inspection to the outside of the chassis.
  s.yaw=shortAngle(lens.yaw+clamp(shortAngle(s.yaw-lens.yaw),-.73,.73));
  s.tilt=clamp(s.tilt,-1.23,.115);
}
function leaveInspection(s){
  if(!s.instrument)return;
  s.mesh={...s.mesh};
  Object.assign(s,s.inHand);
  s.instrument=s.inHand=s.bootView=s.greeting=null;
  releaseWalk(s);walkMode(s);
  $('#rig-panel').hidden=true;
  $('#walk-glass').focus({preventScroll:true});dirty=true;save();
}
function inspectionLink(s,pack){
  const lens=s.instrument,returnTo=s.inHand;
  return '&camera='+lens.type+(lens.type==='mast'?'&eye='+(lens.eye>0?'right':'left'):'')+
    '&helmet='+pack([returnTo.yaw,returnTo.tilt,returnTo.zoom]);
}
function inspectionKey(s,e,k){
  if(s.info||s.clean&&k==='escape'||e.target.closest('button')&&(k===' '||k==='enter'))return false;
  if(k==='escape'||k==='v'||k==='b'){if(!e.repeat)leaveInspection(s);return true}
  if(k==='g'){if(!e.repeat){leaveInspection(s);expeditionLift(s)}return true}
  if(k==='t'||k==='q')return true;
  if(k===' '){
    e.preventDefault();
    if(!e.repeat){
      if(s.instrument.type==='mast')s.instrument.eye*=-1;
      else aimInspection(s);
      dirty=true;save();
    }
    return true;
  }
  if(['1','2','3','4'].includes(k)){
    if(!e.repeat)useInspection(s,inspectionViews[+k-1].id);
    return true;
  }
  return false;
}
function initInspection(){
  for(const view of inspectionViews){
    $('#rig-'+view.id).onclick=()=>useInspection(visit.walk,view.id);
  }
  function change(f){
    const s=visit.walk;
    if(!s?.instrument||s.info)return;
    f(s);dirty=true;save();
    $('#walk-glass').focus({preventScroll:true});
  }
  $('#rig-back').onclick=()=>change(leaveInspection);
  $('#rig-wave').onclick=()=>change(suitGreeting);
  $('#rig-center').onclick=()=>change(s=>aimInspection(s,s.instrument.type==='mast'));
  for(const side of [-1,1])$('#rig-'+(side<0?'left':'right')).onclick=()=>change(s=>{s.instrument.eye=side});
  $('#rig-zoom').onclick=()=>change(s=>walkMagnify(s,s.zoom>2.6?1:3));
}
function inspectionHud(s){
  const lens=s.instrument,mast=lens.type==='mast';
  $('#walk-stick').hidden=$('#walk-bottom').hidden=$('#moon-go').hidden=true;
  $('#walk-site b').textContent=lens.view.title;
  $('#walk-site small').textContent=mast?'Simulated · 24.2 cm':'Simulated · Sol '+s.planet.sol;
  $('#rig-eyes').hidden=!mast;
  $('#rig-left').setAttribute('aria-pressed',lens.eye<0);
  $('#rig-right').setAttribute('aria-pressed',lens.eye>0);
  $('#rig-center').textContent=mast?'Frame me':'Reset angle';
  const sketch=!surfaceModels.has('perseverance')&&!(lens.view.asset&&surfaceModels.has(lens.view.asset));
  $('#rig-note').textContent=(sketch&&!mast?'Simplified model · ':'')+lens.view.note;
  $('#rig-zoom').textContent=(+s.zoom.toFixed(1))+'×';
  for(const v of inspectionViews)$('#rig-'+v.id).setAttribute('aria-pressed',lens.type===v.id);
}

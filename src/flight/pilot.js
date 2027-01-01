'use strict';
// Only camera motion uses this rate. Replay clocks, orbits and wheel
// distances stay independent of the hands-free and keyboard controls.
const pilot={open:false,free:false,rate:1};
const flightRates=[.5,1,2,4];
const rateButton=value=>$(value===.5?'#rate-half':'#rate-'+value);
const steeringAvailable=()=>!m31.active&&!visitHost()&&(!focus||detailPower()<=1.45);
const cameraStep=dt=>cruiseSpeed*dt*pilot.rate;
function setRate(rate){
  pilot.rate=flightRates.includes(rate)?rate:1;
  for(const value of flightRates)rateButton(value).setAttribute('aria-pressed',value===pilot.rate);
  $('#pilot-toggle span').textContent=pilot.rate+'×';
  $('#pilot-toggle').title='Flight controls · '+pilot.rate+'× · G';
}
function pilotPanel(open){
  pilot.open=open;
  dirty=true;
  $('#pilot').hidden=!open;
  $('#pilot-toggle').setAttribute('aria-expanded',open);
  if(open){closeSearch();closeOptions();showHover(null)}
  updatePilot();
}
function resetPilot(){
  pilot.free=false;
  pilotPanel(false);
}
function setSteering(free){
  if(free&&!steeringAvailable())return;
  haltFlight();stopTour();stopMove();setSpin(false);
  if(free){dismiss();focus=null;resetVisit()}
  pilot.free=free;
  displayFlight(0);pilotPanel(false);
  canvas.focus({preventScroll:true});save();
}
// Turn about the eye while piloting. In the normal atlas the target is
// fixed and the eye orbits it. Both modes share one projection.
function turnCamera(yaw,pitch){
  const c=pilot.free?getCam():null;
  state.yaw+=yaw;state.pitch+=pitch;
  if(c){
    const back=getCam().back;
    state.shift=add(state.shift,add(c.back,back,-1),c.dist/state.zoom);
  }
  dirty=true;
}
function pilotHash(){
  return (pilot.free?'&steer=1':'')+(pilot.rate===1?'':'&pace='+pilot.rate);
}
function readPilot(h){
  pilot.free=h.get('steer')==='1'&&!focus&&!selected&&!m31.active;
  setRate(Number(h.get('pace')));
  displayFlight(0);updatePilot();
}
function approachComplete(o){
  return o&&o!==M31&&o!==wormhole&&fieldRadius()<=approachLimit(o)*(1+1e-9);
}
function inspectTarget(){
  return !pickedDestination()&&!m31.active&&!visitHost()&&focus&&!nucleusOf(focus)&&approachComplete(focus)?focus:null;
}
const opticalSpan=()=>fieldRadius()/max(1,visitHost()&&!visit.observation?visit.mag:1);
function planArrival(d){
  if(!focus||pilot.free||m31.active||focus===M31||focus===wormhole)return null;
  const child=nucleusOf(focus);
  if(d>0&&(!child||!visitHost()))return null;
  const start=opticalSpan(),end=d<0?approachLimit(focus):scales[focus.stage]/closeZoom(focus);
  if(d*Math.log(end/start)<=1e-8)return null;
  return {start,end,target:d<0&&child?child:focus};
}
const courseFraction=path=>clamp(Math.log(opticalSpan()/path.start)/Math.log(path.end/path.start));
function coursePace(path){
  // A survey galaxy may remain unresolved over four orders of magnitude.
  // Cruise faster in the long middle section, retaining a gentle arrival.
  const span=abs(Math.log(path.end/path.start));
  const gain=path.target.survey==='2MRS'?clamp((span-4)*.15,0,1.45):0;
  return .29+(.36+gain)*sin(PI*courseFraction(path));
}
function courseSight(c){
  const o=courseStop?.target;
  if(!o?.survey||!flags.names||immersive)return;
  const at=worldPosition(o),p=c.projectWorld(at);
  if(p.z<.04||p.x<23||p.x>W-23||p.y<58||p.y>H-72)return;
  const size=o.extent?p.k*o.extent/c.span:min(129,R*.46)*fadeLog(detailPower(),2,closeZoom(o))**2;
  const alpha=1-smooth((size-12)/48);
  if(alpha<=0)return;
  return {...p,size:max(18,size+11),alpha,range:hypot(...add(mul(c.eye,c.span),at,-1))};
}
function drawCourseSight(c){
  const aim=courseSight(c);
  if(!aim)return;
  const {x,y,size,alpha,range}=aim;
  pen.save();
  pen.translate(x,y);
  pen.globalAlpha=alpha;
  pen.shadowColor='#030c1d';pen.shadowBlur=5;
  pen.strokeStyle='#94f9e4';pen.lineWidth=1.3;
  for(let k=0;k<4;k++){
    pen.beginPath();pen.arc(0,0,size,k*PI/2-.27,k*PI/2+.27);pen.stroke();
  }
  pen.font='500 '+(mobile()?11:12)+'px -apple-system, BlinkMacSystemFont, sans-serif';
  pen.fillStyle='#b9ede5';pen.textAlign='center';
  if(y+size+23<H-(mobile()?228:146))
    pen.fillText('Range ≈ '+formatRadius(range),clamp(x,84,W-84)-x,size+21);
  pen.restore();
}
function setSight(target){
  if(pilot.sight===target)return;
  pilot.sight=target;
  const button=$('#pilot-lock');
  button.hidden=!target;
  $('#reticle').classList.toggle('locked',!!target);
  if(target){
    $('#pilot-lock span').textContent=target.name;
    button.setAttribute('aria-label','Select '+target.name);
    button.title='Select '+target.name+' · Enter';
  }
}
function updateSight(){
  const active=pilot.free&&flags.names&&!immersive&&!pilot.open&&matches.hidden&&options.hidden;
  const target=active?pick(CX,CY,true):null;
  // Avoid flickering through many designations during a fast turn.
  // When the camera stops, the source can be selected immediately.
  if(pilot.candidate!==target){pilot.candidate=target;pilot.since=performance.now()}
  const moving=cruise||held.size||pointers.size||pendingZoom;
  const passing=moving&&target?.survey&&target!==pilot.sight&&performance.now()-pilot.since<110;
  setSight(passing?null:target);
}
function inspectSight(){
  if(pilot.sight)selectObject(pilot.sight);
}
function updatePilot(){
  const free=pilot.free;
  if(!free||pilot.open||immersive){setSight(null);pilot.candidate=null}
  const sight=$('#reticle');
  sight.hidden=!free||immersive;
  if(free){
    sight.style.left=CX+'px';sight.style.top=CY+'px';
  }
  const canSteer=steeringAvailable();
  $('#pilot-free').disabled=!canSteer;
  const course=$('#course');
  const name=courseStop?.target.name;
  course.hidden=pilot.open||!name&&!free;
  if(!course.hidden){
    const text=free?(pilot.sight?'Free flight':cruise?'Free flight · Drag to steer':'Free flight · Ready'):name;
    if($('#course-title').textContent!==text)$('#course-title').textContent=text;
    $('#course-bar').hidden=!name;
    if(name)course.style.setProperty('--progress',courseFraction(courseStop));
  }
  if(!pilot.open)return;
  $('#pilot-guide').setAttribute('aria-pressed',!free);
  $('#pilot-free').setAttribute('aria-pressed',free);
  const hint=free?'Drag to steer. Aim at a point and tap its name or press Enter.':
    !canSteer?'Return to the atlas for free flight.':
    'Select a target, then fly in. Drag to orbit.';
  if($('#pilot-hint').textContent!==hint)$('#pilot-hint').textContent=hint;
}
for(const rate of flightRates)rateButton(rate).onclick=()=>{setRate(rate);save()};
$('#pilot-toggle').onclick=()=>pilotPanel(!pilot.open);
$('#pilot-close').onclick=()=>{pilotPanel(false);$('#pilot-toggle').focus()};
$('#pilot-guide').onclick=()=>setSteering(false);
$('#pilot-free').onclick=()=>setSteering(true);
$('#pilot-lock').onpointerdown=()=>{if(cruise)haltFlight()};
$('#pilot-lock').onclick=inspectSight;
function pilotKey(e,k){
  if(k==='g'&&!e.repeat&&!immersive){pilotPanel(!pilot.open);return true}
  if(k==='enter'&&!e.repeat&&pilot.sight&&!e.target.closest('button,input')){
    e.preventDefault();inspectSight();return true;
  }
  if(k==='['||k===']'){
    setRate(flightRates[clamp(flightRates.indexOf(pilot.rate)+(k===']'?1:-1),0,flightRates.length-1)]);
    save();return true;
  }
  if(k===' '&&!e.repeat&&!e.target.closest('button,input')&&(cruise||pilot.free)){
    e.preventDefault();
    if(cruise){haltFlight({keepOrbit:true});save()}
    else $('#inward').onclick();
    return true;
  }
  if(k==='escape'&&pilot.open){pilotPanel(false);return true}
  if(k==='escape'&&pilot.free)setSteering(false);
  return false;
}
// A course link starts at the host so the first part of the approach
// remains visible. A saved camera link always resumes paused.
function loadCourse(id){
  if(id==='free'){
    level=goal=1;state=baseState();setSteering(true);return;
  }
  const body=byId(id),hole=blackHoles.includes(body);
  const target=hole?byId(body.host):flightTarget(body);
  if(!target||target===M31)return;
  if(hole)restoreVisit(new URLSearchParams('visit='+target.id));
  else{
    state=baseState();level=goal=target.stage;focus=target;
    resetVisit(visitHosts[id]?.includes(id)?id:'');
  }
  dirty=true;
  if(!still)$('#inward').onclick();
}

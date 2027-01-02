'use strict';
function navSelect(n,c,x,y){
  navSpin(n,false);navStopDemo(n);
  const id=navLookup(n,c,x,y);
  const note=msg=>n.hint={msg,time:2.7};
  if(id===null){
    note(n.mode==='compare'&&x>c.w*n.split?'Use the photo side':n.mode==='photo'&&!n.height?'Try Height for depth':'No stereo point here');
    return;
  }
  if(n.pins.length===1&&n.pins[0]===id){note('Choose another point');return}
  n.hint=null;
  if(n.pins.length===2)n.pins.length=0;
  n.pins.push(id);
}
function navSpin(n,on){
  n.spinning=!!(on&&n.orbit&&n.mode==='stereo');
  dirty=true;
}
function navAdvance(n,dt){
  if(n.spinning&&!n.transition){
    n.orbit.yaw=shortAngle(n.orbit.yaw+.37*dt);dirty=true;
  }
  if(n.demo){
    n.demo.time+=dt;
    if(n.demo.time>=1.12)n.demo=null;
    dirty=true;
  }
  if(n.transition){
    n.transition.time+=dt;
    if(n.transition.time>=.97)n.transition=null;
    dirty=true;
  }
  if(n.hint&&(n.hint.time-=dt)<=0){n.hint=null;dirty=true}
}
function navExample(n,w,h){
  navChange(n,'photo');
  Object.assign(n,{pins:[155274,143265],hint:null,yaw:133*RAD,tilt:-34.4*RAD,zoom:min(2.42,2.76*w/h)});
  navLimit(n,w,h);
}
function navDemonstrate(n,instant=still){
  navStopDemo(n);
  const old={time:0,yaw:n.yaw,tilt:n.tilt,zoom:n.zoom};
  navExample(n,W,H);
  if(!instant&&hypot(old.yaw-n.yaw,old.tilt-n.tilt,old.zoom-n.zoom)>.025)n.demo=old;
}
function navReset(n){
  n.demo=null;
  n.hint=null;n.split=.5;
  Object.assign(n,{yaw:163*RAD,tilt:-20.5*RAD,zoom:1});
  navLimit(n,W,H);
  if(n.mode==='stereo'&&n.grid)navOrbit(n,true);
}
function navHelp(open){
  if(open&&visit.walk?.navcam?.spinning){navSpin(visit.walk.navcam,false);save()}
  $('#nav-notes').hidden=!open;
  $('#nav-help').setAttribute('aria-expanded',String(open));
  $(open?'#nav-dismiss':'#nav-ink').focus({preventScroll:true});
}
function navAction(n,action){
  n.hint=null;
  if(navModes.includes(action))navChange(n,action);
  else if(action==='height'&&n.grid)n.height=!n.height;
  else if(action==='spin')navSpin(n,!n.spinning);
  else if(action==='home')navReset(n);
  else if(action==='example'&&n.grid)navDemonstrate(n);
  else if(action==='closer'||action==='farther')navZoom(n,action==='closer'?1.25:.8,W,H);
  else if(action==='pin'&&n.grid){
    navSpin(n,false);navStopDemo(n);
    if(n.pins.length===2)n.pins=[];
    else navSelect(n,navLens(n,W,H),navAimX(n,W),H*.5);
  }
  dirty=true;save();
}
function navDivide(n,t){
  n.split=clamp(t,.08,.92);dirty=true;save();
}
function navKey(s,e,k){
  const n=s.navcam;
  if(k==='tab'||(k===' '||k==='enter')&&e.target.closest('button,a'))return;
  if(k==='h'||k==='escape'&&!$('#nav-notes').hidden){
    if(!e.repeat)navHelp($('#nav-notes').hidden);
    e.preventDefault();return;
  }
  if(!$('#nav-notes').hidden)return;
  if(k==='escape'||k==='x'){
    e.preventDefault();
    if(!e.repeat)exitNavcam(s);
    return;
  }
  const keys={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]};
  if(e.target===$('#nav-bar')&&(keys[k]||k==='home'||k==='end')){
    e.preventDefault();
    navDivide(n,k==='home'?0:k==='end'?1:n.split+.025*(keys[k][0]-keys[k][1]));
    return;
  }
  if(keys[k]){
    e.preventDefault();
    const p=e.shiftKey?3:22;
    navPan(n,keys[k][0]*p,keys[k][1]*p,W,H);dirty=true;save();return;
  }
  const action={1:'photo',2:'stereo',3:'compare',d:'height',o:'spin',enter:'pin',' ':'pin',r:'home',
    '+':'closer','=':'closer','-':'farther',_:'farther'}[k];
  if(!action)return;
  e.preventDefault();
  if(!e.repeat||action==='closer'||action==='farther')navAction(n,action);
}
function navInput(){
  const current=()=>visit.walk?.navcam;
  const ink=$('#nav-ink'),bar=$('#nav-bar');
  for(const id of [...navModes,'home','closer','farther','pin','example','height','spin']){
    $('#nav-'+id).onclick=()=>{
      const n=current();if(n)navAction(n,id);
    };
  }
  $('#nav-leave').onclick=()=>exitNavcam(visit.walk);
  $('#nav-help').onclick=()=>navHelp($('#nav-notes').hidden);
  $('#nav-dismiss').onclick=()=>navHelp(false);
  $('#nav-again').onclick=()=>{const n=current();if(n&&n.error)navFetch(n)};
  bar.onpointerdown=e=>{
    e.preventDefault();bar.focus({preventScroll:true});bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove=e=>{
    if(current()&&bar.hasPointerCapture(e.pointerId))navDivide(current(),e.clientX/W);
  };
  const gap=m=>{
    const [a,b]=m.values();
    return max(8,hypot(a.x-b.x,a.y-b.y));
  };
  ink.onpointerdown=e=>{
    const n=current();if(!n||e.button!==0)return;
    if(!$('#nav-notes').hidden){navHelp(false);return}
    e.preventDefault();ink.focus({preventScroll:true});ink.setPointerCapture(e.pointerId);
    if(n.spinning){navSpin(n,false);save()}
    if(n.drag.size===0)n.moved=false;
    else n.moved=true;
    n.drag.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  ink.onpointermove=e=>{
    const n=current(),p=n?.drag.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!n.moved&&hypot(dx,dy)<5)return;
    n.moved=true;
    const before=n.drag.size===2?gap(n.drag):0;
    p.x=e.clientX;p.y=e.clientY;
    if(before)navZoom(n,gap(n.drag)/before,W,H);
    else if(n.drag.size===1)navPan(n,dx,dy,W,H);
    dirty=true;save();
  };
  ink.onpointerup=e=>{
    const n=current();
    if(!n?.drag.delete(e.pointerId))return;
    dirty=true;
    if(!n.moved&&n.grid){
      navSelect(n,navLens(n,W,H),e.clientX,e.clientY);
      dirty=true;save();
    }
  };
  ink.onlostpointercapture=ink.onpointercancel=e=>current()?.drag.delete(e.pointerId);
  ink.onwheel=e=>{
    const n=current();if(!n)return;
    e.preventDefault();
    const factor=exp(-clamp(e.deltaY*(e.deltaMode?16:1)*.0016,-.65,.65));
    navZoom(n,factor,W,H);dirty=true;save();
  };
}
let navBound=false;
function enterNavcam(s,h){
  if(!navBound){navInput();navBound=true}
  releaseWalk(s);s.drop=0;
  const n=s.navcam=navSetup(h,W,H);
  $('#walk').classList.add('surveying');
  $('#navcam').hidden=false;
  navHelp(false);navFetch(n);
  dirty=true;save();
}
function exitNavcam(s,restore=true){
  if(!s?.navcam)return;
  s.navcam.drag.clear();s.navcam=null;navRelease();
  $('#navcam').hidden=true;$('#nav-notes').hidden=true;
  $('#walk').classList.remove('surveying');
  if(restore){$('#walk-glass').focus({preventScroll:true});save()}
  dirty=true;
}
async function navFetch(n){
  const active=()=>visit.walk?.navcam===n;
  n.error=null;dirty=true;
  try{
    const view=await navRead('view');
    if(!active())return;
    if(!n.colors)n.colors=navColors(view,navFields.get('detail'));
    dirty=true;
    const grid=await navRead('points');
    if(!active())return;
    n.grid=grid;n.cloud=navCloud(grid);navRestore(n);dirty=true;save();
    if(n.colors.scale===1||window.navigator?.connection?.saveData)return;
    try{
      const detail=await navRead('detail');
      if(active()){n.colors=navColors(view,detail);dirty=true}
    }catch{} // Preview covers the same field and retains all the stereo points.
  }catch{
    if(active()){n.error=n.colors?'Stereo unavailable':'Photo unavailable';dirty=true}
  }
}

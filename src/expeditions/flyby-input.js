'use strict';
function steerPhobos(dx,dy){
  const v=journey.study;
  if(!v||v.closing)return;
  v.turn=null;
  v.lon=bLongitude(v.lon+dx);v.lat=clamp(v.lat+dy,-90,90);
  updatePhobosStudy();
}
function studyKeys(e,k){
  if(k==='escape'){e.preventDefault();closePhobosStudy();return}
  if(k==='tab'){
    const buttons=['study-view','study-back','study-lit','study-hrsc','study-radius-map','study-out','study-stickney','study-in'];
    const enabled=buttons.map(id=>$('#'+id)).filter(el=>!el.disabled);
    const count=enabled.length,at=enabled.indexOf(e.target);
    e.preventDefault();enabled[(at+(e.shiftKey?-1:1)+count)%count].focus({preventScroll:true});
    return;
  }
  const step=(e.shiftKey?15:4)/journey.study.zoom;
  if(k==='arrowup'||k==='w')steerPhobos(0,step);
  else if(k==='arrowdown'||k==='s')steerPhobos(0,-step);
  else if(k==='arrowleft'||k==='a')steerPhobos(-step,0);
  else if(k==='arrowright'||k==='d')steerPhobos(step,0);
  else if(k==='home')aimPhobos(stickneyAim.lat,stickneyAim.lon);
  else if(k==='+'||k==='=')zoomPhobos(1.16);
  else if(k==='-')zoomPhobos(1/1.16);
  else if(['1','2','3'].includes(k))setPhobosMode(['lit','hrsc','radius'][Number(k)-1]);
  else return;
  e.preventDefault();
}
function bindPhobosStudy(){
  const view=$('#study-view');
  $('#inspect-phobos').onclick=()=>openPhobosStudy();
  $('#study-back').onclick=closePhobosStudy;
  $('#study-stickney').onclick=()=>aimPhobos(stickneyAim.lat,stickneyAim.lon);
  $('#study-in').onclick=()=>zoomPhobos(1.33);
  $('#study-out').onclick=()=>zoomPhobos(1/1.33);
  for(const mode of Object.keys(studyLayers))$('#'+studyLayers[mode]).onclick=()=>setPhobosMode(mode);
  view.onwheel=e=>{e.preventDefault();zoomPhobos(exp(-clamp(e.deltaY,-300,300)*.0018))};
  const gap=v=>{
    const [a,b]=v.touches.values();return max(3,hypot(a.x-b.x,a.y-b.y));
  };
  view.onpointerdown=e=>{
    const v=journey.study;
    if(!v||v.closing||e.button!==0||v.touches.size>=2)return;
    view.setPointerCapture(e.pointerId);
    v.touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    v.press=v.touches.size===1?{x:e.clientX,y:e.clientY}:null;
    v.turn=null;
  };
  view.onpointermove=e=>{
    const v=journey.study,p=v?.touches.get(e.pointerId);
    if(!p)return;
    const before=v.touches.size===2?gap(v):null;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(before){zoomPhobos(gap(v)/before);return}
    if(v.press){
      if(hypot(p.x-v.press.x,p.y-v.press.y)<=4)return;
      v.press=null;
    }
    const k=105/(v.zoom*studyBounds().size);
    steerPhobos(-dx*k,dy*k);
  };
  view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>{
    const v=journey.study;
    if(!v?.touches.delete(e.pointerId))return;
    if(e.type==='pointerup'&&v.press){
      const s=visit.walk,c=walkCamera(s,W,H),m=phobosProjection(s,c);
      const pick=m&&pickPhobos(c,m,e.clientX,e.clientY);
      if(pick)aimPhobos(pick.lat,pick.lon);
    }
    v.press=null;
  };
}

'use strict';
function readVoyageTime(h,duration,reduced){
  const t=Number(h.get('t'));
  const time=Number.isFinite(t)?clamp(t,0,duration):0;
  const [a,b,z]=(h.get('look')||'').split(',').map(Number);
  const finite=(n,fallback)=>Number.isFinite(n)?n:fallback;
  const playing=time<duration&&h.get('play')!=='0'&&(!h.has('t')||h.get('play')==='1')&&!reduced;
  return {time,playing,yaw:clamp(finite(a,0),-PI,PI),pitch:clamp(finite(b,0),-1.55,1.55),
    zoom:clamp(finite(z,1),.6,3),rate:[.25,.5,1,2,4].includes(+h.get('rate'))?+h.get('rate'):1};
}
function stepVoyageTime(s,dt){
  if(!s.playing)return;
  s.time=min(s.duration,s.time+clamp(dt,0,.09)*s.rate);
  if(s.time===s.duration)s.playing=false;
  s.dirty=true;
}
function voyageSnapshot(s,layers,extra){
  const look=[s.yaw,s.pitch,s.zoom].map(v=>+v.toFixed(5));
  return '#flight='+s.route.id+'&t='+Number(s.time.toFixed(3))+'&play=0'+
    (look.join(',')==='0,0,1'?'':'&look='+look.join(','))+(s.rate===1?'':'&rate='+s.rate)+
    (layers==='1111'?'':'&layers='+layers)+extra;
}
function voyageChapter(chapters,time){
  let i=0;
  while(i+1<chapters.length&&chapters[i+1][0]<=time)i++;
  return i;
}

// A cold start can include two million texture bytes. Keep the close
// button responsive, and drop unfinished rows when the user leaves.
async function prepareVoyageTexture(active,step){
  while(active()){
    const deadline=performance.now()+7;
    do{
      if(step())return;
    }while(performance.now()<deadline);
    if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
  }
}

// Consume nested navigation at keydown. A rapid second browser cancel
// can be non-cancelable, closing a dialog with its view still mounted.
function consumeVoyageEscape(s,event){
  if(!event.repeat&&!s.escape())return false;
  event.preventDefault();
  return true;
}

// An image dialog opened from a shared link can belong to the same
// browser close group as the flight. Close only the image on Escape.
function voyageDialogKey(modal,e){
  e.stopPropagation();
  if(e.key==='Escape'){
    e.preventDefault();
    if(!e.repeat)modal.close();
  }
}

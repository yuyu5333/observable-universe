'use strict';
// The dialog owns input while the main atlas clock is suspended. Each
// renderer supplies only its own data, camera, draw loop and extra tools.
function beginVoyage(s){
  const modal=$('#voyage'),view=$('#voyage-view'),controls=$('#voyage-hud');
  const tools=$('#voyage-tools'),button=$('#voyage-play'),extra=$('#voyage-extra');
  const notes=$('#voyage-notes'),info=$('#voyage-info'),rate=$('#voyage-speed');
  const rail=$('#voyage-time'),clock=$('#voyage-clock'),stops=$('#voyage-stops');
  const marks=$('#voyage-marks'),ctx=view.getContext('2d',{alpha:false});
  const controller=new AbortController(),signal=controller.signal;
  const listen=(el,event,fn,passive=false)=>el.addEventListener(event,fn,{signal,passive});
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  const pointers=new Map(),keys=s.keys=new Set();
  let timer,chapter=-1,prior='',previousSize=0,pinch=0,quiet=false;
  const module=s.route.create(s);
  s.duration=module.duration;
  Object.assign(s,readVoyageTime(s.h,s.duration,still));
  s.save=()=>{
    if(voyage!==s)return;
    const url=voyageSnapshot(module.bookmark?.()||s,Object.values(flags).map(Number).join(''),module.hash?.(s)||'');
    if(url!==location.hash)try{history.replaceState(null,'',url)}catch{}
  };
  const saveSoon=()=>{clearTimeout(timer);timer=setTimeout(s.save,200)};
  const label=()=>{
    const action=s.playing?'Pause':s.time===s.duration?'Replay':'Play';
    if(action===prior)return;
    prior=action;
    button.innerHTML=icon(action.toLowerCase());
    button.title=action+' · Space';button.setAttribute('aria-label',action+' flight');
  };
  s.pause=()=>{
    s.playing=false;keys.clear();pointers.clear();pinch=0;
    s.dirty=true;label();s.save();
  };
  function toggle(){
    if(s.playing)return s.pause();
    if(s.time===s.duration)seek(0);
    module.resume?.(s);
    keys.clear();s.playing=true;label();
  }
  function reset(){
    s.yaw=s.pitch=0;s.zoom=1;s.dirty=true;
  }
  function aim(az,el){
    s.yaw=shortAngle(s.yaw+az);
    s.pitch=clamp(s.pitch+el,-1.55,1.55);
    s.dirty=true;
  }
  function seek(t,play=false){
    s.time=clamp(t,0,s.duration);
    s.playing=play&&s.time<s.duration;
    s.dirty=true;keys.clear();
    module.seek?.(s);
    label();saveSoon();
  }
  function cover(on){
    quiet=on;
    modal.classList.toggle('quiet',on);
    $('#voyage-reveal').hidden=!on;
    if(on)view.focus({preventScroll:true});
  }
  const data=on=>{
    notes.hidden=!on;info.setAttribute('aria-expanded',on);
    modal.classList.toggle('reading',on);
    if(on){s.pause();module.data?.(s);notes.scrollTop=0;$('#voyage-dismiss').focus({preventScroll:true})}
    else view.focus({preventScroll:true});
  };
  s.escape=()=>{
    if(!notes.hidden){data(false);return true}
    if(quiet){cover(false);return true}
    if(module.escape?.(s)){s.dirty=true;return true}
    return false;
  };
  s.hud=(kind,scene,facts)=>{
    set($('#voyage-kind'),kind);set($('#voyage-scene'),scene);set($('#voyage-facts'),facts);
  };
  s.refresh=()=>{s.dirty=true;saveSoon()};
  s.showData=()=>data(true);
  s.seek=seek;s.reset=reset;
  s.listen=listen;
  s.dispose=()=>{
    clearTimeout(timer);controller.abort();
    module.dispose?.(s);
    tools.replaceChildren();$('#voyage-source').replaceChildren();
    view.width=view.height=1;
    s.frame=null;
  };
  modal.className='voyage-'+s.route.id;
  $('#voyage-reveal').hidden=notes.hidden=$('#voyage-loading').hidden=true;
  info.setAttribute('aria-expanded','false');
  view.hidden=controls.hidden=false;
  tools.innerHTML=module.tools||'';
  $('#voyage-source').innerHTML=module.notes+
    '<h3>Controls</h3><p>Drag or use the arrow keys to look around. Scroll to move through the flight. Pinch or use + and − to zoom. Press R to reset the view, Space to pause and I to hide the interface. Pause to save the current view in the address bar.</p>';
  extra.hidden=!module.action;
  if(module.action)listen(extra,'click',()=>{module.action(s);s.refresh();view.focus({preventScroll:true})});
  let chapters,tabs;
  rail.max=s.duration;
  s.guide=next=>{
    chapters=next;chapter=-1;
    stops.replaceChildren();marks.replaceChildren();
    tabs=chapters.map(([t,name],i)=>{
      const tab=document.createElement('button');set(tab,name);tab.value=t;
      tab.title=clockText(t)+' · '+name;
      stops.append(tab);
      if(i){
        const mark=document.createElement('i');mark.style.left=(100*t/s.duration)+'%';marks.append(mark);
      }
      return tab;
    });
    s.dirty=true;
  };
  s.guide(module.chapters);
  listen(stops,'click',e=>{
    const tab=e.target.closest('button');
    if(!tab)return;
    reset();seek(+tab.value,s.playing);view.focus({preventScroll:true});
  });
  set(rate,s.rate+'×');
  listen(rate,'click',()=>{
    const rates=[.25,.5,1,2,4];
    s.rate=rates[(rates.indexOf(s.rate)+1)%rates.length];
    set(rate,s.rate+'×');s.save();
  });
  listen(rail,'input',()=>seek(rail.valueAsNumber));
  listen(rail,'change',s.save);
  listen(info,'click',()=>data(notes.hidden));
  listen($('#voyage-dismiss'),'click',()=>data(false));
  listen($('#voyage-center'),'click',()=>{reset();s.save()});
  listen($('#voyage-hide'),'click',()=>cover(true));
  listen($('#voyage-reveal'),'click',()=>cover(false));
  listen(button,'click',()=>{toggle();view.focus({preventScroll:true})});
  const separation=()=>{const [a,b]=pointers.values();return hypot(a.x-b.x,a.y-b.y)};
  listen(view,'pointerdown',e=>{
    if(!notes.hidden){data(false);return}
    if(e.button!==0)return;
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0});
    if(pointers.size===2)pinch=separation();
  });
  listen(view,'pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.moved+=abs(dx)+abs(dy);
    p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2){
      const next=separation();
      if(pinch>1)s.zoom=clamp(s.zoom*next/pinch,.6,3);
      pinch=next;s.dirty=true;
      for(const item of pointers.values())item.moved=10;
    }else{
      const k=1.85/max(230,min(W,H))/s.zoom;
      aim(k*dx,-k*dy);
    }
  });
  function up(e){
    const p=pointers.get(e.pointerId);
    if(!p)return;
    pointers.delete(e.pointerId);
    if(e.type==='pointerup'&&p.moved<5){
      if(quiet)cover(false);
      else if(!module.pick?.(s,e.clientX,e.clientY))cover(true);
    }
    saveSoon();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(view,name,up);
  listen(view,'wheel',e=>{
    e.preventDefault();
    const step=clamp(e.deltaY*(e.deltaMode===1?.16:.012),-2,2);
    if(e.ctrlKey){s.zoom=clamp(s.zoom*exp(-step*.32),.6,3);s.refresh()}
    else seek(s.time-step);
  });
  view.oncontextmenu=e=>e.preventDefault();
  s.key=e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(k==='escape'){consumeVoyageEscape(s,e);return}
    if(!notes.hidden)return;
    if(e.target.closest('input,select')&&['arrowleft','arrowright','arrowdown','arrowup','home','end','pageup','pagedown'].includes(k))return;
    if(k===' '&&e.target.closest('button'))return;
    if(k===' '){if(!e.repeat)toggle()}
    else if(k==='i'){if(!e.repeat)cover(!quiet)}
    else if(k==='r')reset();
    else if(['=','+','-','_'].includes(k))s.zoom=clamp(s.zoom*(['-','_'].includes(k)?.87:1.15),.6,3);
    else if(k==='home'||k==='end')seek(k==='home'?0:s.duration);
    else if(k.startsWith('arrow'))keys.add(k);
    else if(!module.key?.(s,k,e))return;
    e.preventDefault();s.dirty=true;
  };
  s.release=e=>{
    keys.delete(e.key.toLowerCase());
    saveSoon();
  };
  module.init?.(s);
  function readout(){
    label();
    const i=voyageChapter(chapters,s.time);
    if(chapter!==i){
      chapter=i;
      tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',i===j));
    }
    const value=+s.time.toFixed(2);
    if(rail.valueAsNumber!==value)rail.value=value;
    rail.style.setProperty('--done',(100*value/s.duration)+'%');
    const time=clockText(s.time)+' / '+clockText(s.duration);
    if(clock.textContent!==time){
      set(clock,time);rail.setAttribute('aria-valuetext',chapters[i][1]+' · '+time);
    }
  }
  s.frame=dt=>{
    const before=s.playing;
    if(!module.holdTime?.(s))stepVoyageTime(s,dt);
    if(keys.size){
      const delta=(a,b)=>(+keys.has(a)-keys.has(b))*dt*1.3/s.zoom;
      aim(delta('arrowright','arrowleft'),delta('arrowup','arrowdown'));
    }
    module.step?.(s,dt);
    const ratio=min(devicePixelRatio||1,1.8,sqrt(2600000/max(W*H,1)));
    const w=max(1,round(W*ratio)),h=max(1,round(H*ratio));
    if(w!==view.width||h!==view.height||previousSize!==W){
      view.width=w;view.height=h;previousSize=W;s.dirty=true;
      ctx.setTransform(w/W,0,0,h/H,0,0);
    }
    if(s.dirty){
      s.dirty=false;
      ctx.save();
      module.draw(s,ctx,W,H);
      ctx.restore();
      readout();
      if(before&&!s.playing)s.save();
    }
  };
  s.frame(0);
  view.focus({preventScroll:true});
  if(!s.playing)s.save();
}

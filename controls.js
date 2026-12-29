'use strict';
const search=$('#search'),detail=$('#detail'),matches=$('#matches'),options=$('#options'),manual=$('#manual');
let lastHud=-1,results=[],cursor=0,saveTimer,tourTimer,notice;
const held=new Set();
function updateHud(i){
  $('#cursor').style.left=clamp(level/6)*100+'%';
  if(i===lastHud)return;
  lastHud=i;
  const stage=stages[i];
  $('#english').textContent=stage.en.toUpperCase();
  $('#current').textContent=stage.name;
  $('#metric').innerHTML=stage.metric+'<span>'+((!flags.model&&[2,6].includes(i))?'Landmarks only':stage.source)+'</span>';
  $$('#stops button').forEach((el,j)=>el.setAttribute('aria-current',i===j));
}
const baseState=()=>({yaw:0,pitch:0,zoom:1,shift:[0,0,0]});
function save(){
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>{
    const nums=[level,state.yaw%TAU,state.pitch%TAU,state.zoom,...state.shift].map(x=>+x.toFixed(5));
    const hash='v='+nums.join(',')+'&layers='+Object.values(flags).map(Number).join('')+(selected?'&id='+selected.id:'')+(focus?'&near='+focus.id:'');
    try{history.replaceState(null,'','#'+hash)}catch{}
  },200);
}
function restore(){
  const h=new URLSearchParams(location.hash.slice(1)),n=(h.get('v')||'').split(',').map(Number);
  if(n.length===7&&n.every(Number.isFinite)){
    level=goal=clamp(n[0],-1.25,6.55);
    state={yaw:n[1]%TAU,pitch:n[2]%TAU,zoom:clamp(n[3],.45,13),shift:n.slice(4).map(v=>clamp(v,-8,8))};
    const l=h.get('layers')||'';
    if(/^[01]{4}$/.test(l))Object.keys(flags).forEach((k,i)=>$('#'+k).checked=flags[k]=l[i]==='1');
    focus=byId(h.get('near'))||null;
    const sel=byId(h.get('id'));
    if(sel)showDetail(sel);
  }
}
function statusMsg(s){
  clearTimeout(notice);$('#status').hidden=false;$('#status').textContent=s;
  notice=setTimeout(()=>$('#status').hidden=true,1800);
}
function dismiss(){
  selected=null;detail.hidden=true;dirty=true;save();
}
function showHover(o){
  if(hover!==o){hover=o;dirty=true;canvas.classList.toggle('over',!!o)}
  const t=$('#tooltip'),pt=hot.find(h=>h.o===o)?.p;
  t.hidden=!pt||o===selected;
  if(t.hidden)return;
  t.innerHTML=o.name+'<span>'+o.kind+' · '+distance(o)+'</span>';
  t.style.left=clamp(pt.x+15,10,W-t.offsetWidth-10)+'px';
  t.style.top=clamp(pt.y-t.offsetHeight-17,8,H-t.offsetHeight-10)+'px';
}
function showDetail(o){
  selected=o;showHover(null);dirty=true;
  const scale=stages.includes(o), shell=shells.includes(o);
  const label=scale?'Scale':o.au!==undefined?'Mean solar distance':o.z||shell?'Comoving distance':'Distance from Earth';
  detail.innerHTML='<div class="category">'+o.kind+'</div><button aria-label="Close details" class="close">'+icon('close')+'</button><h2>'+o.name+'</h2><div class="sub">'+o.en+'</div><div class="measure">'+label+'<b>'+distance(o)+'</b></div>'+(o.z?'<div class="measure">Redshift z<b>'+o.z+'</b></div>':'')+'<p>'+o.desc+'</p><button class="fly"></button>';
  detail.hidden=false;detail.scrollTop=0;
  $('.close').onclick=dismiss;
  const fly=$('.fly');
  const inView=round(goal)===o.stage;
  fly.innerHTML=icon('locate')+(scale&&inView||shell?'About the data':scale?'Explore '+o.name:focus===o?'Return to overview':'Fly closer');
  fly.onclick=()=>{
    if(shell||scale&&inView){openManual(true);return}
    if(scale||focus===o){go(o.stage);return}
    approach(o,true);
  };
  save();
}
function travel(s,i,ms=720){
  const start=performance.now();
  anim={s,from:state,i,level,start,ms:still?0:ms};goal=i;dirty=true;
}
function approach(o,near){
  const i=o.stage;
  const dest=active()===i?{...state}:baseState();
  dest.shift=add(position(o,i),centers[i],-1);
  dest.zoom=near?(i===0?6.5:i===1?6.2:i===3?5:2.8):1.15;
  focus=near?o:null;
  travel(dest,i,800+abs(level-i)*85);showDetail(o);
}
function selectObject(o,fromSearch=false){
  stopTour();setSpin(false);closeSearch();closeOptions();showHover(null);
  if(stages.includes(o)||shells.includes(o)){
    if(fromSearch){go(o.stage);focus=null}
    showDetail(o);
  }else if(fromSearch)approach(o,false);
  else showDetail(o);
}
function go(i,automatic=false){
  if(!automatic){stopTour();setSpin(false)}
  focus=null;dismiss();showHover(null);closeSearch();closeOptions();
  travel(baseState(),i,automatic?1450:500+abs(level-i)*138);
}
function stopMove(){anim=null;goal=level;showHover(null);dirty=true}
function stopTour(){
  clearTimeout(tourTimer);touring=false;
  $('#tour').setAttribute('aria-pressed','false');$('#tour span').textContent='Start tour';$('#tour i').innerHTML=icon('play');
}
function setSpin(on){
  spinning=on;$('#spin').setAttribute('aria-pressed',on);dirty=true;save();
}
function tourStep(i){
  if(!touring)return;
  if(i>6){stopTour();setSpin(false);return}
  go(i,true);
  tourTimer=setTimeout(()=>tourStep(i+1),6000);
}
$('#tour').onclick=()=>{
  if(touring){stopTour();setSpin(false);return}
  touring=true;$('#tour').setAttribute('aria-pressed','true');$('#tour span').textContent='Stop tour';$('#tour i').innerHTML=icon('pause');
  tourStep(0);
};
$('#spin').onclick=()=>{stopTour();setSpin(!spinning)};
$('#reset').onclick=()=>go(active());
$('.brand').onclick=()=>go(6);
$('#info').onclick=()=>selectObject(stages[active()]);
function zoom(n){
  stopTour();showHover(null);
  if(anim){goal=level;anim=null}
  if(focus||state.zoom>1.001){
    state.zoom=clamp(state.zoom*exp(-n*1.2),1,13);
    if(state.zoom<=1){focus=null;state.shift=[0,0,0];dismiss()}
  }else{
    const next=clamp(goal+n,-1.25,6.55);
    if(Math.round(next)!==active()){dismiss();state.shift=[0,0,0]}
    goal=next;
  }
  dirty=true;
}
$('#plus').onclick=()=>zoom(-.25);
$('#minus').onclick=()=>zoom(.25);
$('main').addEventListener('wheel',e=>{
  if(e.target.closest('.panel,header,nav'))return;
  e.preventDefault();zoom(clamp(e.deltaY*(e.deltaMode===1?.028:.0018),-.38,.38));
},{passive:false});
function closeSearch(){
  matches.hidden=true;search.setAttribute('aria-expanded','false');search.removeAttribute('aria-activedescendant');search.blur();
  search.value='';$('#clear').hidden=true;$('kbd').hidden=false;
}
function closeOptions(){options.hidden=true;$('#layers').setAttribute('aria-expanded','false')}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#finder'))closeSearch();
  if(!e.target.closest('#options,#layers'))closeOptions();
});
const simplify=s=>s.toLowerCase().replace(/[\s'’\-−·]/g,'');
function listMatches(){
  closeOptions();const q=simplify(search.value);
  const rating=o=>Math.min(...[o.name,o.en,o.id,...(o.aliases||[]),o.kind].map(v=>{
    const str=simplify(v);return str===q?0:str.startsWith(q)?1:str.includes(q)?2:3;
  }));
  results=q?catalog.filter(o=>rating(o)<3).sort((a,b)=>rating(a)-rating(b)):['earth','sirius','scale-2','andromeda','virgo','gn-z11','cmb'].map(byId);
  cursor=0;matches.hidden=false;search.setAttribute('aria-expanded','true');
  $('#caption').textContent=q?results.length+' result'+(results.length===1?'':'s'):'Popular destinations';
  $('#clear').hidden=!q;$('kbd').hidden=!!q;
  $('#results').replaceChildren();
  if(!results.length)$('#results').innerHTML='<p>No matches. Try Saturn, M31 or GN-z11.</p>';
  results.forEach((o,i)=>{
    const button=document.createElement('button');button.id='match-'+i;
    button.setAttribute('role','option');
    button.innerHTML=icon('locate')+'<span>'+o.name+'<small>'+o.en+'</small></span><small class="kind">'+o.kind+'</small>';
    button.onclick=()=>selectObject(o,true);
    button.onpointermove=()=>highlight(i);
    $('#results').append(button);
  });
  matches.scrollTop=0;highlight(0);
}
function highlight(n){
  if(!results.length){search.removeAttribute('aria-activedescendant');return}
  cursor=(n+results.length)%results.length;
  $$('#results button').forEach((el,i)=>el.setAttribute('aria-selected',i===cursor));
  search.setAttribute('aria-activedescendant','match-'+cursor);
}
search.onfocus=search.oninput=listMatches;
search.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'||e.key==='Tab'){closeSearch();return}
  if(e.key==='Enter'&&results[cursor]){e.preventDefault();selectObject(results[cursor],true)}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();highlight(cursor+(e.key==='ArrowDown'?1:-1));$('#match-'+cursor)?.scrollIntoView({block:'nearest'});
  }
};
$('#clear').onclick=()=>{search.value='';search.focus();listMatches()};
$('#layers').onclick=()=>{options.hidden=!options.hidden;$('#layers').setAttribute('aria-expanded',!options.hidden)};
Object.keys(flags).forEach(k=>$('#'+k).onchange=e=>{
  flags[k]=e.target.checked;if(k==='stars')background();lastHud=-1;dirty=true;save();
});
function openManual(src){
  closeOptions();closeSearch();stopTour();setSpin(false);
  if(!manual.open)manual.showModal();
  $('#controlsPane').hidden=src;$('#sourcesPane').hidden=!src;
  $('#controlsTab').classList.toggle('active',!src);$('#sourcesTab').classList.toggle('active',src);
  manual.scrollTop=0;
}
$('#controlsTab').onclick=$('#help').onclick=()=>openManual(false);
$('#sourcesTab').onclick=$('#about').onclick=()=>openManual(true);
$('#dismiss').onclick=()=>manual.close();
manual.onclick=e=>{if(e.target===manual){const r=manual.getBoundingClientRect();if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)manual.close()}};
$$('a').forEach(a=>{a.target='_blank';a.rel='noreferrer noopener'});
$('#full').onclick=async()=>{
  try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}
  catch{statusMsg('Full screen is unavailable in this window.')}
};
document.onfullscreenchange=()=>{
  $('#full i').innerHTML=icon(document.fullscreenElement?'shrink':'full');
  $('#full').title=document.fullscreenElement?'Exit full screen':'Full screen';
  $('#full').setAttribute('aria-label',$('#full').title);
};
const ruler=$('#ruler');
for(let i=1;i<120;i++){
  const tick=document.createElement('span');tick.style.left=i/120*100+'%';$('#tickmarks').append(tick);
}
stages.forEach((s,i)=>{
  const b=document.createElement('button');
  const short=['Solar','Stars','Milky Way','Group','Galaxies','Web','Universe'][i];
  b.innerHTML='<span>'+s.name+'</span><span class="brief">'+short+'</span>';
  b.setAttribute('aria-label',s.name);
  b.style.left=i/6*100+'%';b.title=s.name+'  '+(i+1);
  b.onclick=()=>go(i);$('#stops').append(b);
});
let scrub=null;
function readScale(e){
  const b=ruler.getBoundingClientRect();return clamp((e.clientX-b.x)/b.width)*6;
}
ruler.onpointerdown=e=>{
  if(e.button!==0)return;
  scrub={x:e.clientX,id:e.pointerId,drag:false};
};
ruler.onpointermove=e=>{
  if(!scrub||scrub.id!==e.pointerId)return;
  if(abs(e.clientX-scrub.x)>4||scrub.drag){
    if(!scrub.drag){ruler.setPointerCapture(e.pointerId);stopMove();stopTour();dismiss();focus=null;state=baseState()}
    scrub.drag=true;level=goal=readScale(e);dirty=true;
  }
};
ruler.onpointerup=e=>{
  if(scrub&&(scrub.drag||!e.target.closest('button')))go(round(readScale(e)));
  scrub=null;
};
ruler.onpointercancel=()=>scrub=null;
window.addEventListener('pointerup',()=>scrub=null);
const pointers=new Map();
let start=null,lastPinch=0;
const pinch=()=>{const [a,b]=[...pointers.values()];return hypot(a.x-b.x,a.y-b.y)};
function pick(x,y){
  let hit=null,near=Infinity;
  for(const {p,o} of hot){
    const d=hypot(p.x-x,p.y-y);
    if(d<near&&d<max(mobile()?19:11,(p.size||0)+4)){hit=o;near=d}
  }
  return hit;
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(e.button!==0&&e.button!==2)return;
  stopTour();setSpin(false);stopMove();
  canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  const p={x:e.clientX,y:e.clientY};
  pointers.set(e.pointerId,p);
  if(pointers.size===1)start={...p,moved:false,pan:e.shiftKey||e.button===2};
  if(pointers.size===2){start.moved=true;lastPinch=pinch()}
};
canvas.onpointermove=e=>{
  const prev=pointers.get(e.pointerId),x=e.clientX,y=e.clientY;
  if(!prev){if(e.pointerType!=='touch')showHover(pick(x,y));return}
  pointers.set(e.pointerId,{x,y});
  if(pointers.size>=2){
    const d=pinch();zoom(Math.log(max(1,lastPinch)/max(d,1))*.85);lastPinch=d;return;
  }
  if(!start.moved&&hypot(x-start.x,y-start.y)<3)return;
  start.moved=true;
  const dx=x-prev.x,dy=y-prev.y;
  if(start.pan){
    const c=getCam(active()),k=c.dist/c.focal;
    state.shift=add(add(state.shift,c.right,-dx*k),c.up,dy*k);
  }else{
    state.yaw-=dx*3.65/min(W,H);state.pitch+=dy*3.65/min(W,H);
  }
  dirty=true;
};
canvas.onpointerleave=()=>showHover(null);
canvas.onpointercancel=canvas.onpointerup=e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(!pointers.size){
    canvas.classList.remove('dragging');
    if(start&&!start.moved&&!start.pan&&e.type==='pointerup'){
      const hit=pick(e.clientX,e.clientY);if(hit)selectObject(hit);else dismiss();
    }
    start=null;save();
  }
};
window.addEventListener('keydown',e=>{
  if(manual.open||e.target===search||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key.toLowerCase();
  if(k==='escape'){closeSearch();closeOptions();dismiss();stopTour();setSpin(false);return}
  if(k==='/'&&!e.repeat){e.preventDefault();search.focus();return}
  if(k==='?'||k==='h')openManual(false);
  if(k==='r')go(active());
  if(k==='f'&&!e.repeat)$('#full').click();
  if(k===' '&&!e.repeat&&!e.target.closest('button,input')){e.preventDefault();$('#spin').click()}
  if(k==='='||k==='+')zoom(-.2);
  if(k==='-'||k==='_')zoom(.2);
  if(/^[1-7]$/.test(k))go(Number(k)-1);
  if(['w','s','a','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
    e.preventDefault();
    if(!e.repeat){stopMove();stopTour();setSpin(false);held.add(k);flyKeys(.025)}
  }
});
window.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>held.clear());
function flyKeys(dt){
  const dir=(a,b)=>Number(held.has(a))-Number(held.has(b));
  const c=getCam(active()),k=clamp(c.dist*.43,.18,2.5)*dt;
  state.shift=add(add(add(state.shift,c.back,dir('s','w')*k),c.up,dir('q','e')*k),c.right,dir('d','a')*k);
  state.pitch+=dir('arrowup','arrowdown')*dt*1.4;
  state.yaw+=dir('arrowright','arrowleft')*dt*1.4;
  dirty=true;save();
}
let last=0,lastSave=0;
function tick(now){
  const dt=min(.07,(now-last)*.001);last=now;
  if(anim){
    const f=anim.ms?smooth((now-anim.start)/anim.ms):1;
    const {from,s}=anim;
    state={yaw:lerp(from.yaw,s.yaw,f),pitch:lerp(from.pitch,s.pitch,f),zoom:lerp(from.zoom,s.zoom,f),shift:from.shift.map((v,i)=>lerp(v,s.shift[i],f))};
    level=lerp(anim.level,anim.i,f);
    if(f>=1){anim=null;save()}
    dirty=true;
  }else if(abs(goal-level)>.0001){
    level=lerp(level,goal,1-exp(-18*dt));if(abs(level-goal)<.001)level=goal;
    dirty=true;save();
  }else if(spinning||touring){
    state.yaw+=dt*(touring?.13:.095);dirty=true;
    if(now-lastSave>500){lastSave=now;save()}
  }
  if(held.size)flyKeys(dt);
  if(dirty){
    if(hypot(...state.shift)>5)state.shift=mul(norm(state.shift),5);
    render();
  }
  requestAnimationFrame(tick);
}
window.addEventListener('resize',resize);
window.addEventListener('hashchange',()=>{stopMove();stopTour();dismiss();restore();resize()});
restore();resize();render();requestAnimationFrame(tick);

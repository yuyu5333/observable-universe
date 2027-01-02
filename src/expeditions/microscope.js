'use strict';
// A handheld-scale virtual camera. The walker stays put throughout
// inspection. Convert the off-center framing to a physical eye offset.
function sampleLens(s,w,h,eye,yaw,tilt,focal){
  const lens=s.depot.lens,o=depotTarget(s),t=smooth(lens.progress);
  const {center}=tubeFrame(s,o);
  const side=w>760||w>h*1.28;
  const page=side?min(412,max(299,w*.333))+26:0;
  const panel=side?0:h<=690&&h>w?min(h*.54,312)+14:min(h*.44,302)+14;
  const width=max(180,w-page),height=h-panel;
  const destX=width*.5+page*.005,destY=height*.49+(side?0:12);
  const ang=o.axis-PI*.5+lens.angle,roll=lens.tilt;
  const zoom=min(w*1.25,h*1.54);
  const range=max(.238,zoom*.186/min(width*.74,height*1.09))/lens.zoom;
  const front=[sin(ang)*cos(roll),sin(roll),-cos(ang)*cos(roll)];
  const right=[cos(ang),0,sin(ang)],up=cross(right,front);
  let q=add(center,front,-range);
  q=add(q,right,range*(w*.5-destX)/zoom);
  q=add(q,up,range*(destY-h*.5)/zoom);
  q[1]=max(q[1],walkFloor(s.mesh,q[0],q[2])+.078);
  const relative=add(eye,center,-1),end=add(q,center,-1);
  const startH=hypot(relative[0],relative[2]),endH=hypot(end[0],end[2]);
  const from=Math.atan2(-relative[0],relative[2]),to=Math.atan2(-end[0],end[2]);
  const down=-Math.atan2(relative[1],startH),dip=-Math.atan2(end[1],endH);
  const twist=groundTwist(s);
  // Close the range before circling to the serial. Linear eye motion
  // could cross the sample or cut through the walker on the far side.
  const orbit=smooth((t-.236)/.764);
  const bearing=from+shortAngle(to-from)*orbit;
  const pitch=lerp(down,dip,t)-.16*sin(t*PI);
  const r=exp(lerp(Math.log(hypot(...relative)),Math.log(hypot(...end)),t));
  const next=add(center,[sin(bearing)*cos(pitch),sin(pitch),-cos(bearing)*cos(pitch)],-r);
  const a=smooth(t/.36);
  yaw=bearing+twist+shortAngle(yaw-twist-from)*(1-a)+shortAngle(ang-to)*t;
  tilt=pitch+(tilt-down)*(1-a)+(roll-dip)*t;
  return {yaw,tilt,eye:next,focal:lerp(focal,zoom,t)};
}
function sampleNote(o){
  if(o.kind==='Witness')return 'An exposure control. Its materials help scientists check whether contaminants came from the rover or its surroundings.';
  if(o.kind==='Atmosphere')return 'The rock crumbled as Perseverance drilled. The tube sealed a sample of the Martian atmosphere instead.';
  if(o.kind==='Regolith')return 'Loose grains from '+o.feature+' may include both sedimentary and volcanic material. The sample is '+o.cm.toFixed(2)+' cm deep.';
  const text=o.kind==='Sedimentary'?'from the ancient delta front':'from the crater floor';
  return 'A '+o.cm.toFixed(2)+' cm core '+text+'. Perseverance sealed it on sol '+o.sealed+' and left it here '+(o.sol-o.sealed)+' sols later.';
}
function samplePicture(s){
  const photo=$('#tube-plate'),button=$('#tube-image');
  const index=s.depot.index;
  const path=photo.dataset.map;
  if(!path)return;
  photo.style.objectPosition=index*100/9+'% 50%';
  photo.hidden=false;
  button.title='See all ten tubes photographed on Mars';
  photo.onerror=()=>{
    photo.hidden=true;button.disabled=true;
    $('#tube-image small').textContent='No photo';
  };
  button.disabled=false;
  $('#tube-image small').textContent='WATSON';
  if(!photo.getAttribute('src')||photo.naturalWidth===0)photo.src=path;
}
function togglePlate(s,show){
  const sheet=$('#tube-montage');
  sheet.hidden=!show;
  if(show){
    const img=$('#tube-strip img');
    if(!img.getAttribute('src'))img.src=$('#tube-plate').dataset.map;
    $('#tube-strip i').style.left=s.depot.index*10+'%';
    $('#tube-montage span').textContent=tubeLabel(s.depot.index)+' · '+depotTarget(s).record.name;
    $('#tube-collapse').focus({preventScroll:true});
  }else $('#tube-image').focus({preventScroll:true});
}
function nextTube(d){
  for(let i=1;i<=10;i++){
    const n=(d.index+i)%10;
    if(!tubeLogged(d,n))return n;
  }
  return -1;
}
function inspectTube(s,instant=false){
  const d=s.depot,o=depotTarget(s);
  if(s.drop||s.air||s.vy||s.flight||s.info||s.instrument||depotDistance(s,o)>2.85)return;
  releaseWalk(s);
  s.info='sample';s.clean=false;
  d.logged|=1<<d.index;
  d.lens={progress:still||instant?1:0,angle:-.31,tilt:-.889,zoom:1};
  const m=o.record,k=nextTube(d);
  $('#tube-progress').textContent='Three Forks · '+tubeCount(d)+' / 10 logged';
  $('#tube-name').textContent=m.name;
  $('#tube-kind').textContent=(m.kind==='Igneous'||m.kind==='Sedimentary'?m.kind+' core':m.kind==='Witness'?'Contamination control':m.kind)+' · '+m.feature;
  $('#tube-story').textContent=sampleNote(m);
  $('#tube-sol').textContent='Sol '+m.sol;
  $('#tube-bearing').textContent=m.az+'°';
  $('#tube-id').textContent='SN '+m.serial;
  $('#tube-sun span').textContent=marsLightLabel(s);
  $('#tube-next').textContent=k<0?'View completed log':'Walk to '+d.points[k].record.name;
  $('#tube-strip i').style.left=d.index*10+'%';
  $('#tube-montage').hidden=true;
  const overlay=$('#tube-view');
  overlay.classList.remove('leaving');
  overlay.classList.toggle('entering',!still&&!instant);
  overlay.hidden=false;
  samplePicture(s);
  $('#tube-exit').focus({preventScroll:true});
  dirty=true;save();
}
function closeTube(s){
  s.depot.lens=null;
  s.info='';
  $('#tube-view').hidden=$('#tube-montage').hidden=true;
  $('#walk-glass').focus({preventScroll:true});
  dirty=true;save();
}
function turnTube(s,x,y){
  const lens=s.depot.lens;
  lens.angle=shortAngle(lens.angle+x);
  lens.tilt=clamp(lens.tilt+y,-1.44,-.49);
  dirty=true;
}
function sampleZoom(s,delta){
  const lens=s.depot.lens;
  lens.zoom=clamp(lens.zoom*delta,.65,2.08);
  dirty=true;
}
function lightTube(s){
  nextExpeditionLight(s);
  $('#tube-sun span').textContent=marsLightLabel(s);
  dirty=true;save();
}
function leaveTube(s,index=-1){
  const lens=s.depot.lens;
  if(!lens||lens.leaving)return;
  lens.leaving=true;lens.next=index;
  const overlay=$('#tube-view');
  overlay.classList.remove('entering');
  overlay.classList.add('leaving');
  dirty=true;
  if(still||!lens.progress)advanceTubeCamera(s,1);
}
function advanceTubeCamera(s,dt){
  const lens=s.depot.lens;
  if(lens.leaving){
    lens.progress=max(0,lens.progress-dt/.72);
    if(!lens.progress){
      closeTube(s);
      if(lens.next>=0){selectTube(s,lens.next);approachTube(s)}
    }
    dirty=true;
  }else if(lens.progress<1){
    lens.progress=min(1,lens.progress+dt/.88);dirty=true;
  }
}
function continueDepot(s){
  const index=nextTube(s.depot);
  if(index<0){closeTube(s);walkPanel(s,'samples')}
  else leaveTube(s,index);
}
function bindTubeCamera(s){
  const active=()=>visit.walk===s&&s.info==='sample'&&!s.depot.lens.leaving;
  const bind=(id,fn)=>{$('#tube-'+id).onclick=()=>{if(active())fn(s)}};
  bind('exit',leaveTube);
  bind('next',continueDepot);
  bind('spin',()=>turnTube(s,PI*.32,0));
  bind('sun',lightTube);
  bind('image',()=>togglePlate(s,true));
  bind('collapse',()=>togglePlate(s,false));
  const drag=$('#tube-orbit');
  let point;
  drag.onpointerdown=e=>{
    if(!active())return;
    point=[e.pointerId,e.clientX,e.clientY];
    drag.setPointerCapture(e.pointerId);
  };
  drag.onpointermove=e=>{
    if(!active()||point?.[0]!==e.pointerId)return;
    turnTube(s,(e.clientX-point[1])*.009,(e.clientY-point[2])*.004);
    point=[e.pointerId,e.clientX,e.clientY];
  };
  drag.onpointercancel=drag.onlostpointercapture=drag.onpointerup=()=>{point=null};
  drag.onwheel=e=>{
    if(!active())return;
    e.preventDefault();e.stopPropagation();sampleZoom(s,exp(-e.deltaY*.0018));
  };
}
function tubeCameraKey(s,e,k){
  if(!$('#tube-montage').hidden){
    if(k==='escape')togglePlate(s,false);
    return true;
  }
  if(k==='escape'||k==='e'){
    if(!e.repeat){if(k==='escape'||s.depot.lens.leaving)closeTube(s);else leaveTube(s)}
  }else if(s.depot.lens.leaving){return true;
  }else if(k==='l'&&!e.repeat)lightTube(s);
  else if(k==='arrowleft'||k==='arrowright')turnTube(s,k==='arrowleft'?-.12:.12,0);
  else if(k==='arrowdown'||k==='arrowup')turnTube(s,0,k==='arrowdown'?-.09:.09);
  else if(k==='+'||k==='=')sampleZoom(s,1.13);
  else if(k==='-')sampleZoom(s,1/1.13);
  else return true;
  e.preventDefault();return true;
}

// Project the assembly endpoints through the same lens as the hardware.
// Hide the dimension when looking down the tube or magnifying one end.
function tubeScale(s,c,ctx){
  const lens=s.depot.lens;
  if(lens.progress<.97)return;
  const {center,axis}=tubeFrame(s,depotTarget(s));
  const a=tubeProjectPoint(s,c,add(center,axis,-.093));
  const b=tubeProjectPoint(s,c,add(center,axis,.093));
  const d=hypot(a.x-b.x,a.y-b.y);
  if(d<130||abs(a.y-b.y)>.68*d)return;
  const p=b.x>a.x?a:b,q=p===a?b:a;
  const up=(q.y-p.y)/d,right=(q.x-p.x)/d;
  const offset=max(45,c.focal*.021/min(a.depth,b.depth)+24);
  const x=(p.x+q.x)*.5+offset*up,y=(p.y+q.y)*.5-offset*right;
  const card=c.w>760||c.w>c.h*1.28?min(412,max(299,c.w*.333))+18:0;
  if(p.y-offset*right<65||q.y-offset*right<46||p.x+up*offset<12||q.x+up*offset>c.w-card-12)return;
  ctx.save();ctx.globalAlpha=smooth((lens.progress-.97)/.03);
  ctx.translate(x,y);ctx.rotate(Math.atan2(up,right));
  ctx.shadowBlur=4;ctx.shadowColor='#130d0b';
  ctx.lineWidth=1.3;ctx.strokeStyle='#fff6dfeb';
  ctx.beginPath();
  for(const sign of [-1,1]){
    const end=sign*d*.5;
    ctx.moveTo(sign*32,0);ctx.lineTo(end,0);ctx.moveTo(end,-4);ctx.lineTo(end,8);
  }
  ctx.stroke();
  ctx.fillStyle='#fffbef';ctx.font='650 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('18.6 cm',0,0);ctx.restore();
}

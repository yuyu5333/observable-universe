'use strict';
// Looking at a photo is a preview. Change the actual radius only when
// a radial flight action is selected. Moon flybys preserve the old view.
function readPanorama(h){
  const raw=h.get('photo');
  if(!/^\d{5,6}$/.test(raw))return null;
  const km=round(Number(raw)/100)*100,scale=Number(h.get('scale'));
  if(km<ringPlate.min||km>ringPlate.max)return null;
  return {km,zoom:[2,4,8].includes(scale)?scale:1};
}
function enterPanoramaFlight(s,inside,reduced){
  s.target=s.photo.km;
  s.photo=null;
  s.reset();
  s.seek(inside?52:32,!inside&&!reduced);
}
function panoramaUI(){
  return `<dialog id="ring-photo" class="panel" aria-labelledby="ring-photo-title">
    <div class="plate-header">
      <div><small>Observed · Cassini<span> · </span><time datetime="2004-12-12">12 Dec 2004</time></small><h2 id="ring-photo-title">Panoramic Rings</h2></div>
      <div class="plate-zoom">
        <button id="plate-less" aria-label="Zoom out of photo">${icon('minus')}</button>
        <output id="plate-mag">1×</output>
        <button id="plate-more" aria-label="Zoom in on photo">${icon('plus')}</button>
      </div>
      <button id="plate-close" aria-label="Close Cassini photo">${icon('close')}</button>
    </div>
    <div class="plate-frame">
      <canvas id="plate-image" role="img" aria-label="Cassini’s natural-color mosaic of the C, B and A rings, with a guide tracing the selected radius"></canvas>
      <div id="plate-load" role="status"><span>Loading Cassini photo…</span><button hidden>Retry</button></div>
      <div id="plate-help">Tap a band to trace it</div>
    </div>
    <div class="plate-rail">
      <div class="plate-scale" aria-hidden="true"><span>74,700 km</span><span>VIMS · 2008</span><span>136,700 km</span></div>
      <div class="plate-track">
        <canvas id="plate-strip" width="1700" height="46" aria-hidden="true"></canvas>
        <span id="plate-window"></span><i></i>
        <input type="range" id="plate-radius" aria-label="Estimated photo radius in kilometers" step="100" min="${ringPlate.min}" max="${ringPlate.max}">
      </div>
      <div role="group" aria-label="Photo landmarks">
        <button value="80000">C<span> ring</span></button>
        <button value="105000">B<span> ring</span></button>
        <button value="119000">Cassini<span> Division</span></button>
        <button value="128000">A<span> ring</span></button>
        <button value="133600">Encke<span> Gap</span></button>
        <button value="136500">Keeler<span> Gap</span></button>
      </div>
    </div>
    <div class="plate-readout">
      <div><small>Estimated radius</small><h3 id="plate-km"><span></span> <span></span></h3></div>
      <div><small>Light blocked</small><h3 id="plate-depth"></h3></div>
      <div class="plate-go">
        <button id="plate-meet" hidden></button>
        <button id="plate-inside">Inside now</button>
        <button id="plate-dive">${icon('inward')}Dive here</button>
      </div>
    </div>
    <div class="plate-footer">
      <span id="plate-context">Gold estimates starlight blocked face-on. Ice and flight are simulated.</span>
      <a href="https://science.nasa.gov/photojournal/panoramic-rings/" target="_blank" rel="noopener noreferrer">NASA/JPL/Space Science Institute · PIA06175 ↗</a>
    </div>
  </dialog>`;
}

function tracePanorama(ctx,f,w,h,km){
  const column=y=>cassiniColumn(km,f.y+y/h*f.h);
  const toX=at=>(at-f.x)*w/f.w;
  ctx.save();
  ctx.beginPath();
  let run=false;
  for(let y=0;y<=h;y+=2){
    const x=column(y);
    if(x===null){run=false;continue}
    if(run)ctx.lineTo(toX(x),y);
    else ctx.moveTo(toX(x),y);
    run=true;
  }
  ctx.lineWidth=4;ctx.strokeStyle='#0b1a2ca1';ctx.stroke();
  ctx.lineWidth=1.7;ctx.strokeStyle='#82ffed';ctx.stroke();
  const mid=448;
  const center=toX(cassiniColumn(km,mid));
  const top=(mid-f.y)*h/f.h;
  ctx.beginPath();ctx.arc(center,top,8,0,TAU);
  ctx.lineWidth=2;ctx.fillStyle='#051422c4';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.arc(center,top,3,0,TAU);ctx.fillStyle='#fff';ctx.fill();
  ctx.restore();
}

function drawPanoramaProfile(field){
  const strip=$('#plate-strip'),ctx=strip.getContext('2d');
  const profile=panoramaProfile(field,strip.width);
  for(let i=0;i<profile.length;i++){
    const depth=profile[i];
    ctx.fillStyle='rgba(255,224,172,'+(.25+.75*sqrt(depth))+')';
    ctx.fillRect(i,strip.height,1,-max(1,strip.height*depth));
  }
}

function installPanorama(s,field){
  const trigger=$('#ring-open-photo'),image=$('#cassini-plate');
  trigger.insertAdjacentHTML('afterbegin',icon('camera'));
  $('#voyage-tools').insertAdjacentHTML('beforeend',panoramaUI());
  const modal=$('#ring-photo'),canvas=$('#plate-image'),ctx=canvas.getContext('2d');
  const loading=$('#plate-load'),retry=$('#plate-load button'),hint=$('#plate-help');
  const radius=$('#plate-radius'),minus=$('#plate-less'),plus=$('#plate-more');
  const buttons=$$('.plate-rail button'),meet=$('#plate-meet');
  const observer=new ResizeObserver(()=>{if(modal.open)draw(true)});
  let ready=false,frame,drag=null,resume=false;
  function draw(recenter){
    if(!modal.open||!s.photo)return;
    const {km,zoom}=s.photo;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const pr=min(devicePixelRatio||1,2);
    if(canvas.width!==round(w*pr)||canvas.height!==round(h*pr)){
      canvas.width=round(w*pr);canvas.height=round(h*pr);
      recenter=true;
    }
    if(recenter||!frame)frame=panoramaWindow(w,h,km,zoom);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    if(ready){
      const f=frame;
      ctx.drawImage(image,f.x,f.y,f.w,f.h,0,0,w,h);
      tracePanorama(ctx,f,w,h,km);
    }
    const v=readVims(km),name=ringZone(km),label='≈ '+km.toLocaleString('en-US')+' km';
    const formatted=panoramaBlocked(v);
    if(!$('#plate-strip').dataset.drawn){
      drawPanoramaProfile(field);$('#plate-strip').dataset.drawn='1';
    }
    const [start,end]=panoramaSpan(frame);
    const footprint=$('#plate-window');
    footprint.hidden=!ready;
    footprint.style.left=start*100+'%';
    footprint.style.width=(end-start)*100+'%';
    $('.plate-track i').style.left=(km-ringPlate.min)/(ringPlate.max-ringPlate.min)*100+'%';
    $('#plate-km span').textContent=name;
    $('#plate-km span:last-child').textContent=label;
    $('#plate-depth').textContent=formatted;
    $('#plate-depth').title=ringOpticalText(v);
    const moon=moonAtRing(km);
    meet.hidden=!moon;
    if(moon)meet.textContent=moon==='pan'?'Meet Pan':'Meet Daphnis';
    $('#plate-mag').textContent=zoom+'×';
    plus.disabled=zoom>=8;minus.disabled=zoom<=1;
    radius.value=km;
    radius.setAttribute('aria-valuetext',name+' · '+label);
    for(const b of buttons)b.setAttribute('aria-pressed',ringZone(+b.value)===name);
  }
  function loaded(){
    ready=image.naturalWidth===ringPlate.width&&image.naturalHeight===ringPlate.height;
    if(!ready)return failed();
    loading.hidden=true;hint.hidden=false;draw(true);
  }
  function failed(){
    ready=false;loading.hidden=false;hint.hidden=true;
    $('#plate-load span').textContent='Photo unavailable. You can still use the slider.';
    retry.hidden=false;
  }
  function request(){
    if(image.naturalWidth){loaded();return}
    loading.hidden=false;retry.hidden=true;hint.hidden=true;
    $('#plate-load span').textContent='Loading Cassini photo…';
    if(!image.hasAttribute('src')||image.complete)image.src=image.dataset.map;
  }
  function open(selection){
    resume=s.playing;
    s.pause();
    s.photo=selection||panoramaSelection(s);
    modal.showModal();modal.scrollTop=0;observer.observe(canvas);
    hint.textContent='Tap a band to trace it';
    request();draw(true);s.save();
  }
  function leave(){
    observer.disconnect();drag=null;
    if(s.photo){
      s.photo=null;
      if(resume&&!document.hidden)s.playing=true;
      s.dirty=true;s.save();
    }
  }
  function fly(inside){
    enterPanoramaFlight(s,inside,still);
    modal.close();
    $('#voyage-view').focus({preventScroll:true});
    s.save();
  }
  function select(km,recenter=true){
    if(!s.photo)return;
    if(km===null){
      hint.hidden=false;hint.textContent='Choose a visible band inside the A ring edge';return;
    }
    hint.hidden=true;
    s.photo.km=km;draw(recenter);
  }
  function pick(e){
    if(!ready||!frame)return;
    const rect=canvas.getBoundingClientRect();
    const u=(e.clientX-rect.left)/rect.width,v=(e.clientY-rect.top)/rect.height;
    if(u>=0&&u<=1&&v>=0&&v<=1)select(panoramaPick(frame,u,v),false);
  }
  s.listen(canvas,'pointerdown',e=>{
    if(e.button!==0||drag!==null||!ready)return;
    drag=e.pointerId;canvas.setPointerCapture(drag);pick(e);
  });
  s.listen(canvas,'pointermove',e=>{if(drag===e.pointerId)pick(e)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])s.listen(canvas,event,e=>{
    if(drag===e.pointerId){drag=null;s.save()}
  });
  for(const b of buttons)s.listen(b,'click',()=>{select(+b.value);s.save()});
  s.listen(radius,'input',()=>select(radius.valueAsNumber));
  s.listen(radius,'change',s.save);
  for(const b of [minus,plus])s.listen(b,'click',()=>{
    s.photo.zoom=clamp(s.photo.zoom*(b===plus?2:.5),1,8);
    hint.hidden=true;draw(true);s.save();
  });
  s.listen(trigger,'click',()=>open());
  s.listen($('#plate-close'),'click',()=>modal.close());
  s.listen(modal,'close',leave);
  s.listen(modal,'keydown',e=>voyageDialogKey(modal,e));
  s.listen(modal,'keyup',e=>e.stopPropagation());
  s.listen(image,'load',loaded);s.listen(image,'error',failed);
  s.listen(retry,'click',request);
  s.listen($('#plate-dive'),'click',()=>fly(false));
  s.listen($('#plate-inside'),'click',()=>fly(true));
  s.listen(meet,'click',()=>{
    const moon=moonAtRing(s.photo.km);
    if(!moon)return;
    s.photo=null;
    modal.close();s.openGap(moon);
  });
  const fromLink=readPanorama(s.h);
  if(fromLink)open(fromLink);
  return ()=>{observer.disconnect();if(modal.open)modal.close()};
}

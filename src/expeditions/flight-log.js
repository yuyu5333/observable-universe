'use strict';
// The timeline and the log share the same route and simulation clock.
function bindSortie(){
  const control=action=>()=>{
    const s=visit.walk;
    if(!s?.sortie||s.info)return;
    action(s);dirty=true;save();
    if(!s.info)$('#walk-glass').focus({preventScroll:true});
  };
  $('#air-play').onclick=control(sortiePlay);
  $('#air-index').onclick=control(s=>walkPanel(s,'air'));
  $('#air-rate').onclick=control(s=>s.sortie.rate=s.sortie.rate===4?1:s.sortie.rate*2);
  $('#air-time').oninput=e=>{
    if(visit.walk?.sortie)seekSortie(visit.walk,+e.target.value);
  };
  for(const k of ['follow','nav','ground']){
    $('#air-'+k).onclick=control(s=>sortieView(s,k));
  }
}
function sortiePhase(r){
  const {time:t,path:{rise,fall,leg}}=r;
  if(t===leg.seconds)return leg.number===72?'Hard landing':'Touchdown';
  if(!t)return 'Departure';
  if(t<rise)return 'Climbing';
  if(t>leg.seconds-fall)return 'Descent';
  return leg.speed?'In flight':'Hover';
}
function sortieHUD(s){
  const r=s.sortie,leg=r.path.leg;
  const onFoot=r.view==='ground';
  $('#air-console').classList.toggle('on-foot',onFoot);
  if(!onFoot){
    $('#moon-go').hidden=$('#moon-deck').hidden=true;
    $('#walk-bottom').hidden=$('#walk-stick').hidden=true;
  }
  $('#walk-site b').textContent='Ingenuity · '+leg.number;
  $('#walk-site small').textContent='Sol '+leg.sol+' · '+(onFoot?'On foot':'Replay');
  $('#air-caption b').textContent=sortiePhase(r)+' · '+r.sample.h.toFixed(1)+' m';
  $('#air-caption span').textContent='Simulated altitude';
  const button=$('#air-play'),done=r.time===leg.seconds;
  const label=done?'Replay flight':r.paused?'Resume flight':'Pause flight';
  if(button.title!==label){
    button.setAttribute('aria-label',label);button.title=label;
    button.innerHTML=icon(done?'replay':r.paused?'play':'pause');
  }
  const slide=$('#air-time');
  slide.max=leg.seconds;slide.value=r.time;
  slide.setAttribute('aria-valuetext',r.time.toFixed(1)+' seconds');
  $('#air-film time').textContent=r.time.toFixed(1)+' s';
  $('#air-rate').textContent=r.rate+'×';
  for(const id of ['follow','nav'])$('#air-'+id).setAttribute('aria-pressed',r.view===id);
}
function sortiePhoto(s){
  const r=s.sortie,leg=r.path.leg;
  return {title:r.view==='nav'?'Navcam':'Ingenuity',place:'Flight '+leg.number+' · Sol '+leg.sol,
    stamp:'Simulated · '+r.time.toFixed(1)+' s',file:'COSMOS-Ingenuity-'+leg.number+'.png'};
}
function sortieNotes(s,detail){
  const r=s.sortie,leg=r.path.leg;
  $('#walk-heading').textContent='Ingenuity · Flight '+leg.number;
  detail.innerHTML='<b>'+leg.date+' · '+leg.seconds+' seconds</b>'+
    '<p><b>Recorded</b> · The <a href="https://science.nasa.gov/wp-content/uploads/2024/06/ingenuity-helicopter-flight-log.pdf" target="_blank" rel="noopener">NASA flight record</a> and map give the ground track, duration and peak height of '+leg.peak+' m. Perseverance is shown at a reference stop from sol '+leg.stop[0]+'.</p>'+
    '<p><b>Terrain</b> · USGS HiRISE elevations and <a href="https://astrogeology.usgs.gov/search/map/Mars/Mars2020/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first" target="_blank" rel="noopener">orbital brightness</a> at Jezero.</p>'+
    '<p><b>Simulated</b> · Point timing, height between fixes, attitude, soil color, fine detail and camera views. The two rotors turn slowly for visibility. The <a href="https://science.nasa.gov/3d-resources/ingenuity-mars-helicopter/" target="_blank" rel="noopener">NASA model</a> by Brian E. Kumanchik has adapted materials.</p>'+
    '<p><b>Controls</b> · Drag to orbit the helicopter. Use 1 to follow, 2 to look down and 3 to walk nearby. K pauses or resumes the aircraft even on foot. Press Y to follow again. M opens the flight log during a replay.</p>'+
    '<p><b>On foot</b> · Move with WASD, B for suit view, P for the helmet light, J to wave, C to take a photo. G leaves the replay for free flight.</p>';
}
function flightBook(s){
  const slider=$('#air-number'),note=$('#air-note'),canvas=$('#air-map'),start=$('#air-start');
  const {width:w,height:h}=canvas,p=canvas.getContext('2d');
  const book=s.flightIndex??=rotorIndex(w,h);
  const join=$('#air-join');
  for(const item of $('#air-log').children||[])item.hidden=false;
  let mode='all',leg,path,chosen=null;
  function play(){
    const args={sortie:leg.number};
    if(chosen!==null){args.t=chosen;args.play=1}
    requestExpedition('ingenuity',args);
  }
  join.onclick=play;
  $('#air-meet').onclick=()=>requestExpedition('ingenuity',{sortie:leg.number,t:leg.seconds,rotor:'ground'});
  $('#air-pair').onclick=()=>requestExpedition('ingenuity',{sortie:leg.number,rotor:'ground',
    t:chosen??(leg.number===1?11:leg.seconds),camera:'suit',wave:'hold'});
  function draw(){
    const live=leg===s.sortie?.path.leg?s.sortie.time:null;
    const t=chosen??live;
    start.hidden=mode!=='height';
    start.max=leg.seconds;start.value=t??leg.seconds*.5;
    start.setAttribute('aria-valuetext',(+start.value).toFixed(1)+' seconds');
    join.textContent=chosen===null?'Fly along':'From '+chosen.toFixed(1)+' s';
    for(const b of $$('#air-views button'))b.setAttribute('aria-pressed',b.value===mode);
    const label=mode==='all'?'Tap a flight on the map or use the slider.':
      mode==='track'?'Departure in teal, touchdown in gold.':'Choose a start time on the simulated curve.';
    canvas.classList.toggle('selectable',mode!=='track');
    canvas.setAttribute('aria-label',label);
    note.textContent=label+' NASA ground tracks and flight totals. Altitude profiles, timing and camera views are simulated.';
    if(!p)return;
    p.save();p.lineCap='round';p.lineJoin='round';
    if(mode==='all')drawRotorRoute(p,book,w,h,leg);
    else{
      path??=sortiePath(leg);
      if(mode==='track')drawSingleFlight(p,path,w,h,t);
      else drawSortieGraph(p,path,w,h,+start.value);
    }
    p.restore();
  }
  function show(n){
    leg=ingenuityFlights[n-1];path=null;chosen=null;
    slider.value=n;slider.setAttribute('aria-valuetext','Flight '+n+' of 72');
    $('#air-title b').textContent='Flight '+n+' of 72';
    $('#air-title small').textContent=leg.date+' · Sol '+leg.sol;
    $('#air-label b').textContent=leg.peak+' m peak · '+leg.seconds+' s';
    $('#air-label span').textContent=leg.speed?leg.speed+' m/s max':'Vertical flight';
    for(const b of $$('#air-picks button'))b.setAttribute('aria-pressed',+b.value===n);
    $('#air-story').textContent=n===1?'First powered flight on another planet. Switch to Navcam to find the helicopter’s shadow.':
      n===72?'This final flight ended in a hard landing. The broken blades are shown schematically.':
      n===61?'Ingenuity reached its highest altitude on this vertical flight.':
      n===25?'Fly over the ripples of Séítah on the 704 m crossing from Airfield P to Q.':
      n===69?'Fly 705 m on a round trip from Airfield Chi.':
      leg.to===leg.from?'Departure and return at '+leg.to+'.':leg.from+' to '+leg.to+'.';
    draw();
  }
  canvas.onclick=e=>{
    const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*w/box.width,y=(e.clientY-box.top)*h/box.height;
    if(mode==='all')show(pickRotorFlight(book,x,y));
    else if(mode==='height'){
      chosen=min(leg.seconds,round(sortieGraph(path,w,h).time(x)*10)*.1);
      draw();
    }
  };
  function seek(){
    chosen=+start.value;
    draw();
  }
  start.oninput=seek;
  slider.oninput=()=>show(+slider.value);
  for(const b of $$('#air-picks button'))b.onclick=()=>show(+b.value);
  for(const b of $$('#air-views button'))b.onclick=()=>{mode=b.value;draw()};
  show(s.sortie?.path.leg.number||1);
  readJezeroTone(jezeroOverview).then(map=>{
    if(map&&s===visit.walk&&s.info==='field'&&!$('#air-log').hidden&&start.oninput===seek)draw();
  });
}

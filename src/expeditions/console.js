'use strict';
function expeditionLightIcon(name){
  const badge=$('#walk-light i');
  if(badge.getAttribute('data-icon')===name)return;
  badge.setAttribute('data-icon',name);badge.innerHTML=icon(name);
}
function expeditionControls(s){
  const active=!!s,alien=s?.planet.id==='proxima-b';
  const word=alien?'Proxima b':active?'Mars':'Moon';
  $('#walk').classList.toggle('expedition',active);
  $('#walk').setAttribute('aria-label',active?word+' landing':'Moonwalk');
  $('#walk-help').setAttribute('aria-label',active?word+' controls and sources':'Moonwalk controls and sources');
  $('#walk-glass').setAttribute('aria-label',(active?word:'Lunar')+' surface. Move with WASD and look with the arrow keys. B for suit view. P for the helmet light. G to take off or land. N for the '+word+' map. H for controls.');
  $('#walk-card').setAttribute('aria-label',word+' photo preview');
  $('#walk-print').setAttribute('aria-label','Simulated view from the '+(active?word:'lunar')+' surface');
  $('#moon-go').setAttribute('aria-label',(active?word:'Lunar')+' navigation');
  $('#moon-deck').setAttribute('aria-label',(active?word:'Lunar')+' flight');
  $('#moon-map span').textContent=word+' map';
  $('#walk-map small').textContent=alien?'World map':active?'Mars map':'Field map';
  $('#air-console').hidden=$('#walk-rotor').hidden=true;
  $('#walk-depot').hidden=$('#depot-guide').hidden=$('#tube-view').hidden=true;
  $('#phobos-view').hidden=$('#walk-watch').hidden=$('#watch-play').hidden=true;
  $('#walk-navcam').hidden=true;$('#walk-navcam').disabled=false;
  $('#walk-depot').disabled=false;
  $('#expedition-panel').hidden=$('#rig-panel').hidden=true;
  const light=$('#walk-light');
  expeditionLightIcon('dawn');
  light.hidden=false;
  light.removeAttribute('aria-expanded');
  light.removeAttribute('aria-pressed');
  const action=alien?'Simulate a stellar flare':'Change sunlight';
  light.setAttribute('aria-label',action);
  light.title=action+' · L';
  $('#walk-drive').hidden=true;
  if(!active)return;
  for(const id of ['moon-course','epoch-panel','moon-hd','walk-pin','walk-earth','walk-ranging','walk-cameras']){
    $('#'+id).hidden=true;
  }
}
function leaveExpedition(s,back){
  if(s.navcam)exitNavcam(s,false);
  $('#walk-load span').textContent='Reading lunar terrain…';
  expeditionControls(null);
  if(s&&back&&s.planet.id==='proxima-b'){
    const n=surfaceNormal(bOrbitFrame(),expeditionPoint(s));
    Object.assign(state,globePose(n));
  }
  if(s&&back&&s.planet.id==='mars'){
    const p=expeditionPoint(s);
    Object.assign(state,globePose(surfaceNormal(marsFrame(visit.time),p)));
  }
}
function expeditionCoords(s){
  const p=expeditionPoint(s);
  return abs(p.lat).toFixed(4)+'° '+(p.lat<0?'S':'N')+'  ·  '+((p.lon+360)%360).toFixed(4)+'° E';
}
function expeditionSource(sample){
  return {1:'HiRISE · 1 m',16:'HiRISE · 16 m',463:'MOLA · 128 px/°',1852:'MOLA · 32 px/°',7409:'MOLA · 8 px/°',59275:'MOLA · 1 px/°'}[sample.spacing]||'No grid · Simulated';
}
function expeditionPhoto(s){
  const q=s.ground.survey(s.x,s.z);
  if(s.sunWatch)return {title:'Jezero · Sol 397',place:'Phobos transit',stamp:'Simulated light · 2 Apr 2022',file:'COSMOS-Phobos.png'};
  if(s.planet.id==='proxima-b')return {title:'Proxima b',place:expeditionCoords(s),stamp:'Simulated world',file:'COSMOS-Proxima-b.png'};
  if(s.sortie&&!s.instrument)return sortiePhoto(s);
  if(s.instrument){
    const {view,type,eye}=s.instrument;
    return {title:view.title,place:'Sol '+s.planet.sol,stamp:type==='mast'?(eye<0?'Left':'Right')+' eye · Stereo simulation':'Inspection view',
      file:'COSMOS-Perseverance-'+type+(type==='mast'?(eye<0?'-L':'-R'):'')+'.png'};
  }
  const {sol,title}=marsLocation(s,q);
  return {title:s.flight?'Mars flight':sol?'Jezero':title,
    place:sol&&!s.flight?'Sol '+sol:martianCoordinates(q),stamp:passLabel(s)||expeditionSource(q),
    file:'COSMOS-Mars'+(sol?'-sol-'+sol:'')+'.png'};
}
function restartExpedition(s){
  const p=s.planet;
  if(s.depot){requestExpedition(depotWalk.id,{tube:s.depot.index+1,logged:s.depot.logged});return}
  requestExpedition(p.id,{at:p.home.lat+','+p.home.lon,start:'ground',...(p.sol?{sol:p.sol}:{}),
    ...(s.solar?{light:'globe',phase:visit.time}:{})});
}
function expeditionAimStar(s){
  if(s.drop||s.info)return;
  const p=s.planet;
  const home=p.beacon&&neighborBearing(expeditionPoint(s));
  const dip=passDepression(s);
  p.findSun=!!home&&home[1]>.05&&p.altitude+dip<0;
  const a=p.findSun?home:p.beacon||s.solar?.ray||s.sun,alt=Math.asin(clamp(a[1],-1,1));
  if(s.solar&&alt+dip<-.00306)statusMsg('Facing the Sun · '+(-(alt+dip)/RAD).toFixed(1)+'° below the horizon');
  if(p.findSun&&!flags.stars)statusMsg('Enable Stars in Layers to see our Sun.');
  const yaw=Math.atan2(a[0],-a[2]);
  if(s.exterior)suitEnd(s);
  s.look={from:s.yaw,lower:s.tilt,zoom:s.zoom,dy:shortAngle(yaw-s.yaw),
    tilt:clamp(alt-.069,.024-dip,1.51),to:alt<0?1:1.85,time:0};
  if(still)walkPan(s,1);
  dirty=true;save();
}
function expeditionFocus(s){
  if(s.planet.id==='proxima-b'){expeditionAimStar(s);return}
  if(s.drop||s.flight||!s.spots.length)return;
  if(s.info)walkPanel(s,'');
  walkAim(s,0);dirty=true;save();
}
function expeditionDial(s){
  const cv=$('#walk-dial'),ctx=cv.getContext('2d');
  if(!ctx)return;
  const o=s.spots[0],d=o?hypot(s.x-o.x,s.z-o.z):Infinity;
  const scale=s.depot?80/max(10,min(88,depotDistance(s,depotTarget(s)))):80/max(14,d<=360?d:s.flight?.height||21);
  ctx.save();ctx.translate(110,110);
  ctx.fillStyle='#081828d6';ctx.fillRect(-110,-110,220,220);
  ctx.strokeStyle='#c2e7ff42';ctx.lineWidth=1.8;
  for(const r of [38,77,102]){
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
  }
  ctx.save();ctx.rotate(-s.yaw);
  for(let i=0;i<32;i++){
    ctx.fillStyle=i%8?'#b7d3f274':'#cefffb';
    ctx.fillRect(-1.2,-102,2.4,i%8?6:12);ctx.rotate(PI/16);
  }
  ctx.font='600 22px system-ui';ctx.textAlign='center';ctx.fillStyle='#dafffa';ctx.fillText('N',0,-66);
  ctx.rotate(s.planet.twist||0);
  ctx.beginPath();
  for(const pt of s.trail)if(pt)ctx.lineTo((pt[0]-s.x)*scale,(pt[1]-s.z)*scale);else ctx.moveTo(0,0);
  ctx.strokeStyle='#95fff492';ctx.lineWidth=3.5;ctx.stroke();
  if(s.depot)depotDial(s,ctx,scale);
  if(o&&(!s.depot||d*scale<91)){
    const a=Math.atan2(o.x-s.x,s.z-o.z),r=min(84,d*scale);
    circle(ctx,sin(a)*r,-cos(a)*r,7,'#ffc591','#141b28',3);
  }
  ctx.restore();
  ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(11,13);ctx.lineTo(0,7);ctx.lineTo(-11,13);
  ctx.closePath();ctx.fillStyle='#8ffbe9';ctx.fill();ctx.restore();
}
function expeditionHud(s,c,pen){
  const f=s.flight,open=!s.drop&&!s.info;
  const survey=s.ground.survey(s.x,s.z),source=expeditionSource(survey);
  const p=s.planet;
  $('#walk-pin').hidden=true;
  const place=p.id==='mars'?marsLocation(s,survey).title:s.site.name;
  const compact=W<=380&&!f;
  $('#walk-site b').textContent=compact?place.replace(' · ','\n'):place;
  const alien=p.id==='proxima-b';
  const subtitle=$('#walk-site small');
  const polar=alien&&polarControl(s);
  subtitle.textContent=alien?(p.flare?'Simulated flare':polar?'Simulated aurora':'Simulated world'):(passLabel(s)||(W<=520?'':'Mars · ')+source);
  if(f?.show==='descent')subtitle.textContent=W<=520?'Simulated flight':'Simulated · Time compressed';
  $('#moon-go').hidden=!open;
  $('#moon-deck').hidden=!open||!f;
  $('#walk-suit').hidden=!!f;
  $('#walk-console').classList.toggle('flying',!!f);
  $('#moon-lift span').textContent=f?.show==='descent'?(f.approach.up?'Return now':'Touch down'):f?f.mode==='down'?'Hover':'Land here':'Take off';
  $('#moon-lift').classList.toggle('land',!!f&&f.mode!=='down');
  if(!alien){
    const light=$('#walk-light');
    light.title=s.solar?'Globe lighting · Simulated solar altitude '+(s.solar.altitude/RAD).toFixed(1)+'° · L':'Change simulated sunlight · L';
  }
  const toggle=polar?(p.lights.paused?'Play aurora':'Pause aurora'):'';
  $('#walk-light span').textContent=toggle||(alien?(p.flare?'Stop flare':'Flare'):marsLightLabel(s));
  if(alien){
    const button=$('#walk-light');
    button.hidden=polar?still:p.altitude+passDepression(s)<=-proximaRadius()&&!p.flare;
    const action=toggle||(p.flare?'Stop the flare':'Simulate a stellar flare');
    expeditionLightIcon(polar?(p.lights.paused?'play':'pause'):'dawn');
    button.setAttribute('aria-label',action);
    if(polar)button.removeAttribute('aria-pressed');
    else button.setAttribute('aria-pressed',!!p.flare);
    button.title=action+' · L';
  }
  const replay=f?.mode==='rotor',entry=$('#walk-rotor');
  $('#air-console').hidden=!open||!s.sortie||!!s.instrument;
  const watch=!!s.sunWatch;
  $('#walk-watch').hidden=$('#watch-play').hidden=!watch||!open||!!s.instrument;
  if(watch)watchButtons(s);
  const cam=$('#walk-navcam');
  cam.hidden=!open||!!s.exterior||!!s.instrument||!canEnterNavcam(s);
  if(!cam.hidden&&(s.navRetry||s.navLoading)){
    const live=$('#walk-live');
    live.hidden=false;
    live.textContent=s.navRetry?'Select Navcam to retry':'Opening Navcam…';
  }
  $('#walk-depot').hidden=watch||alien||!!s.sortie||!!f||!!s.instrument||!!s.exterior||!open||!place.startsWith('Jezero');
  $('#walk-depot').textContent=s.depot?'Tube log':'Samples';
  $('#walk-depot').title=s.depot?'Choose a tube or check the sources':'Travel to the Three Forks sample depot';
  $('#depot-guide').hidden=!s.depot||!open||!!f||!!s.instrument;
  $('#tube-view').hidden=s.info!=='sample';
  entry.hidden=watch||!!s.depot||alien||!!s.sortie||!!f||!!s.instrument||!!s.exterior||!place.startsWith('Jezero');
  if(s.drop){
    $('#walk-descent small').textContent=s.lifting?'RETURN TO ORBIT':'SIMULATED DESCENT';
    $('#walk-descent b').textContent=round(c.height+1.66).toLocaleString('en-US')+' m';
    $('#walk-skip span').textContent=s.lifting?'Return now':'Touch down';return;
  }
  $('#rig-panel').hidden=!open||!s.instrument;
  if(s.transit){phobosHUD(s);return}
  if(s.info==='sample'){tubeScale(s,c,pen);return}
  if(!open)return;
  if(s.instrument){inspectionHud(s);return}
  if(s.sortie){
    sortieHUD(s);
    if(replay)return;
  }
  walkCompass(s,c,pen);
  if(alien)neighborLabel(s,c,pen);
  if(f){
    $('#walk-bottom').hidden=true;$('#walk-stick').hidden=f.mode!=='free';
    moonFlightReadout(s);return;
  }
  $('#walk-drive').hidden=!alien&&!s.spots.length;
  $('#walk-drive').textContent=alien?p.altitude<0&&neighborBearing(expeditionPoint(s))[1]>.05?'Our Sun':'Star':rigAvailable(s)?'Mastcam':'Rover';
  $('#walk-drive').title=alien?'Face the star · T':rigAvailable(s)?'Explore Perseverance · V':'Face Perseverance · V';
  $('#walk-zoom span').textContent=(+s.zoom.toFixed(1))+'×';
  $('#walk-jump span').textContent=s.air?s.air.toFixed(1)+' m':'Jump';
  $('#walk-map b').textContent=round(s.distance)+' m walked';
  $('#walk-instructions').hidden=!!s.sortie||!!s.depot||s.distance>1.6;
  if(s.depot)depotHud(s,c,pen);
  expeditionDial(s);
}
function expeditionPanel(s,panel){
  if(s.info==='sample')closeTube(s);
  if(s.photoCard)closeWalkPhoto(s);
  releaseWalk(s);
  const field=panel==='moon'||panel==='guide'||panel==='log'||panel==='air';
  const sheet=$('#walk-sheet');
  s.info=field?'field':panel==='notes'?'help':panel;
  sheet.classList.remove('ranging','planning');
  sheet.hidden=!panel;
  for(const id of ['moon-planner','walk-laser','walk-object','walk-guide','walk-notes'])$('#'+id).hidden=true;
  $('#expedition-panel').hidden=!panel;
  if(!panel){$('#walk-glass').focus({preventScroll:true});return}
  s.clean=false;$('#expedition-details').hidden=field;$('#expedition-book').hidden=!field;
  const detail=$('#expedition-details');
  if(s.planet.id==='proxima-b'){
    $('#expedition-book').hidden=true;
    $('#field-world').hidden=!field;
    alienGuide(s,field,detail);
    sheet.scrollTop=0;$('#walk-dismiss').focus({preventScroll:true});return;
  }
  $('#field-world').hidden=true;
  const q=s.ground.survey(s.x,s.z);
  $('#expedition-reading').innerHTML='<b>'+(field?'You · ':'')+expeditionCoords(s)+'</b>'+expeditionSource(q)+
    (q.elevation==null?'':' · '+round(q.elevation).toLocaleString('en-US')+' m relative to the areoid');
  if(field){
    $('#walk-heading').textContent='Explore Mars';
    expeditionBook(s,panel);
  }else if(panel==='samples'&&s.depot){
    depotBook(s,detail);
  }else if(s.sortie&&panel!=='object'&&!s.instrument){
    sortieNotes(s,detail);
  }else if((panel==='object'||s.instrument)&&s.spots.length){
    $('#walk-heading').textContent='Perseverance';
    const a=s.planet.stop;
    detail.innerHTML='<b>Sol '+a[0]+' · '+moonRange(a[5])+' driven</b><p>Walk around the rover to find the stereo cameras, the extended sample arm and the finned power supply at the back.</p>'+
      '<p>NASA’s traverse log gives the position and heading. The <a href="https://science.nasa.gov/resource/mars-perseverance-rover-3d-model/" target="_blank" rel="noopener">NASA/JPL-Caltech model</a> is simplified for the web. The arm and suspension pose are illustrative.</p>'+
      '<p><b>Camera study</b> · The <a href="https://science.nasa.gov/mission/mars-2020-perseverance/science-instruments/" target="_blank" rel="noopener">Mastcam-Z cameras</a> are 24.2 cm apart. Press Space to compare simulated views with parallel axes. Drag to look around. Keys 1–4 inspect the rover. C saves a photo. V returns to your suit.</p>'+
      '<div id="expedition-buttons"><button id="expedition-face">Face the rover</button><button id="expedition-path">Recorded route</button></div>';
    if(rigAvailable(s)){
      const button=document.createElement('button');
      button.textContent=s.instrument?'On foot':'Mastcam-Z';
      button.onclick=()=>{walkPanel(s,'');if(s.instrument)leaveInspection(s);else useInspection(s)};
      $('#expedition-buttons').prepend(button);
    }
    $('#expedition-face').onclick=()=>{if(s.instrument)leaveInspection(s);expeditionFocus(s)};
    $('#expedition-path').onclick=()=>{walkPanel(s,'log');dirty=true};
  }else{
    $('#walk-heading').textContent='Mars field notes';
    detail.innerHTML='<b>Walking &amp; flight</b><p>Drag to look. Move with WASD or the stick. Hold Shift to run. Space to jump, B to see the suit, P for the helmet light, C for a photo. Near the rover, press V to look through its mast.</p>'+
      '<p>Press G to lift off or land. Q and E control altitude. Use + and − to set speed. Space toggles cruise. N opens the Mars map. Choose Fly here for a time-compressed flight or land instantly. Press Space to pause a flight and steer to take over. R returns to your landing point.</p>'+
      '<p><b>From orbit</b> · Tap a point on the Mars globe and choose Descend. Orbital light uses the simulated Sun from the globe. The model clock stays fixed during exploration. Use L to change the light and P to see nearby terrain at night.</p>'+
      '<p><b>Surveyed terrain</b> · <a href="https://doi.org/10.5066/P9REJ9JN" target="_blank" rel="noopener">USGS HiRISE</a> at Jezero and <a href="https://pds-geosciences.wustl.edu/missions/mgs/megdr.html" target="_blank" rel="noopener">MGS MOLA</a> beyond. Grid spacing differs from measurement accuracy.</p>'+
      '<p><b>Perseverance Navcam</b> · Select Navcam or press X by the rover on sol 13. Tap two rocks in a real image to estimate their separation. Choose 3D points to orbit the stereo samples. D shows height. Escape returns to your walk.</p>'+
      '<p><b>Three Forks</b> · Choose Samples at Jezero to visit ten sealed sample tubes. Press E nearby to inspect a model and open the real WATSON photos. Tube positions are estimated from rover data.</p>'+
      '<p><b>Ingenuity</b> · Press Y near Jezero to follow the Mars helicopter. The flight log includes 72 routes. At Jezero the soil also uses <a href="https://astrogeology.usgs.gov/search/map/Mars/Mars2020/JEZ_hirise_soc_006_orthoMosaic_25cm_Eqc_latTs0_lon0_first" target="_blank" rel="noopener">orbital brightness</a> where available.</p>'+
      '<p><b>Simulation</b> · Color, rocks, fine relief, sky, light, hardware, walkers and flight. L changes the light. Gravity is modeled at 3.71 m/s².</p>';
  }
  sheet.scrollTop=0;$('#walk-dismiss').focus({preventScroll:true});
}

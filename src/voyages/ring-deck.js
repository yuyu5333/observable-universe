'use strict';
const ringGuide=[
  [0,'Saturn','Saturn’s rings'],[14,'Approach','Over the rings'],
  [34,'Skim','Skimming the ice'],[47,'Inside','Inside the rings'],[69,'Below','Beneath the rings']
];
function ringView(s){
  const p=s.manual||ringFlightAt(s,s.time);
  const camera={...p,yaw:p.yaw+s.yaw,pitch:clamp(p.pitch+s.pitch,-1.568,1.568),lens:p.lens*s.zoom};
  if(s.join){
    const k=smooth(s.join.left/2);
    for(const key of ['x','r','h','yaw','pitch','roll','lens'])camera[key]=lerp(camera[key],s.join.p[key],k);
  }
  return camera;
}
function ringEvidence(s,km){
  const m=ringMeasure(s.gap?.options.orbit??km);
  const v=m.cassini,[t,lo,hi]=m.pps;
  const fix=n=>n.toLocaleString('en-US')+' km';
  const limits=lo===-9?'Unconstrained':(t===99?'Opaque':'τ '+ringText(t))+' · 68% limits '+ringText(lo)+' – '+(hi===99?'unbounded':ringText(hi));
  return {
    vims:(s.gap?'At the nominal orbit · ':'')+ringZone(v.km)+' · '+fix(v.km)+' · '+ringOpticalText(v)+
      (v.flags===3?' · interpolated':'')+'. Detectable τ from '+v.minTau.toFixed(4)+' to '+v.maxTau.toFixed(4)+'.',
    pps:fix(m.ppsRadius)+' · '+limits+'.'
  };
}
function ringReadout(s,p){
  const onScan=p.r>=ringMin&&p.r<=ringMax;
  const m=ringMeasure(onScan?p.r:s.target);
  const v=m.cassini,zone=ringZone(v.km);
  const format=n=>n.toLocaleString('en-US');
  const tau=ringOpticalText(v);
  const height=abs(p.h),above=p.h<0?'below':'above';
  const alt=height>=1000?format(round(height*.001))+' km':height>=20?round(height)+' m':height.toFixed(1)+' m';
  const status=height<.05?'At ring plane':alt+' '+above+' plane';
  const name=ringGuide[voyageChapter(ringGuide,s.time)][2];
  const heading=s.manual?'Free flight':s.time>=47&&s.time<69?'Inside the '+zone:name;
  s.hud('Simulation · '+(height<450?'Ice & lighting':'Flight & lighting'),heading,
    status+'  ·  '+m.speed.toFixed(2)+' km/s '+(onScan?'orbit':'at target'));
  const obs=$('#ring-instrument');
  const key=v.km+'|'+onScan;
  if(obs.key!==key){
    obs.key=key;
    $('#ring-scan-zone').textContent=(onScan?'':'Target · ')+zone;
    $('#ring-scan-km').textContent=format(v.km)+' km';
    $('#ring-scan-tau').textContent=tau;
    $('#ring-flight-range').value=v.km;
    $('#ring-flight-range').setAttribute('aria-valuetext',zone+' · '+format(v.km)+' km');
    $('#ring-flight-pin').style.left=100*(v.km-ringMin)/(ringMax-ringMin)+'%';
    s.ringSample=v.km;
  }
  const extra=$('#voyage-extra');
  extra.hidden=!s.manual&&(s.time<30||s.time>75);
  const title=s.manual?'Rejoin flight':'Fly free';
  if(extra.textContent!==title)extra.textContent=title;
  $('#ring-pilot').hidden=!s.manual;
}
function ringHandOver(s){
  if(s.manual||s.time<30||s.time>75)return;
  const p=ringView(s);
  s.pause();s.reset();
  s.manual=p;s.join=null;s.dirty=true;
}
function ringResume(s){
  if(!s.manual)return;
  s.join={left:2,p:ringView(s)};
  s.manual=null;s.reset();
}
function ringNavigator(s){
  const rail=$('#ring-flight-range');
  const plot=$('#ring-flight-chart'),ctx=plot.getContext('2d');
  const field=makeRingBins();
  const w=plot.width,h=plot.height;
  for(let i=0;i<w;i++){
    const r=lerp(ringMin,ringMax,(i+.5)/w);
    const depth=sampleRingBin(field,r,(ringMax-ringMin)/w);
    ctx.fillStyle='rgba(255,224,172,'+(.18+.82*sqrt(depth))+')';
    ctx.fillRect(i,h,1,-max(1,h*depth));
  }
  const change=value=>{
    s.target=ringTarget(value);
    s.seek(52);s.reset();
  };
  s.listen(rail,'input',()=>change(rail.valueAsNumber));
  s.listen(rail,'change',s.save);
  for(const b of $$('#ring-choices button'))s.listen(b,'click',()=>change(b.value));
  for(const b of $$('#ring-pilot button')){
    s.listen(b,'pointerdown',e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);s.keys.add(b.value);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])s.listen(b,name,()=>{s.keys.delete(b.value);s.refresh()});
    s.listen(b,'click',e=>{
      if(e.detail===0&&s.manual){
        s.keys.add(b.value);ringThrust(s,.19);s.keys.delete(b.value);s.refresh();
      }
    });
  }
  return field;
}
function ringThrust(s,dt){
  const k=s.keys;
  moveRingPilot(s,{forward:k.has('w')-k.has('s'),right:k.has('d')-k.has('a'),up:k.has('e')-k.has('q'),boost:k.has('shift')},dt);
}
function createRingFlight(s){
  const gap=gapLink(s.h);
  s.target=ringTarget(s.h.get('ring')??(gap?.name==='pan'?133584:gap?.name==='daphnis'?136504:null));
  if(s.departure){
    const {view,p,w,h}=s.departure;
    s.launch=ringDeparture(view,p,w,h);
  }else if(s.h.has('depart')){
    const a=s.h.get('depart').split(',').map(Number);
    const [tilt,roll,cx,cy,lens,az]=a;
    if(a.length===6&&a.every(Number.isFinite)&&abs(tilt)<=1.571&&abs(roll)<=3.142&&
      cx>=0&&cx<=1&&cy>=0&&cy<=1&&lens>.01&&lens<120&&abs(az)<=3.142){
      s.launch={tilt,roll,cx,cy,lens,az};
    }
  }
  const values=(s.h.get('pilot')||'').split(',').map(Number);
  if(values.length===7&&values.every(Number.isFinite)){
    const [x,h,r,yaw,pitch,roll,lens]=values;
    if(abs(x)<1e9&&abs(h)<=6e7&&r>=ringMin&&r<=ringMax&&abs(yaw)<=7&&abs(pitch)<1.57&&abs(roll)<4&&lens>.2&&lens<6){
      s.manual={x,h,r,yaw,pitch,roll,lens,cx:.5,cy:.47,az:-1.07};
    }
  }
  const tools=`<div id="ring-instrument">
    <div><b id="ring-scan-zone"></b><span id="ring-scan-km"></span></div>
    <div id="ring-profile-holder">
      <canvas id="ring-flight-chart" width="800" height="86" aria-hidden="true"></canvas>
      <i id="ring-flight-pin"></i>
      <input id="ring-flight-range" type="range" min="72000" max="142500" step="1" aria-label="Fly to ring radius in km">
    </div>
    <div class="ring-measure"><span>VIMS</span><b id="ring-scan-tau"></b>
      <button id="ring-open-photo" aria-label="Explore Cassini photo" aria-haspopup="dialog" aria-controls="ring-photo">Photo</button>
      <button id="ring-open-moons" aria-controls="ring-moon-list" aria-expanded="false">Moons</button>
    </div>
    ${gapChoices()}
    <div id="ring-choices" role="group" aria-label="Enter a ring">
      <button value="80000">C</button><button value="105000">B</button><button value="119000">Cassini</button>
      <button value="128000">A</button><button value="133570">Encke</button><button value="136504">Keeler</button>
    </div>
  </div>
  ${gapTools()}
  <div id="ring-pilot" hidden>${[['e','Up'],['w','Go'],['q','Down'],['a','Left'],['s','Back'],['d','Right']].map(([key,label])=>'<button value="'+key+'">'+label+'</button>').join('')}</div>`;
  const notes=`<div id="gap-notes" hidden></div><h3>Two scans of the rings</h3>
    <p><b>Observed · Cassini VIMS</b><br>16 Oct 2008 · γ Crucis · 2.866–2.977 μm · 1 km sampling</p>
    <p id="vims-local"></p>
    <p><b>Observed · Voyager 2 PPS</b><br>26 Aug 1981 · δ Scorpii · 0.264 μm · nearest 5 km sample</p>
    <p id="pps-local"></p>
    <p>τ is normal optical depth derived from starlight. These scans crossed different longitudes in different bands and years. A limit marks a saturated measurement. Interp. marks an archive interpolation. Noise can produce negative estimates.</p>
    <h3>Visit a ring moon</h3>
    <p>Open <b>Moons</b> to fly to Pan in the Encke Gap or Daphnis in the Keeler Gap. You can also select either gap on the photo. The moon buttons use catalog radii. The mosaic cannot resolve an individual moon at this scale.</p>
    <h3>Fly from a photograph</h3>
    <p><b>Observed</b> · <a href="https://science.nasa.gov/photojournal/panoramic-rings/" target="_blank" rel="noopener noreferrer">PIA06175</a> combines six Cassini camera views from 12 Dec 2004. NASA/JPL/Space Science Institute.</p>
    <p><b>Estimated</b> · The guide follows the curved rings using a fit to six landmarks. Photo picks are rounded to 100 km. Calibration residuals reach 163 km. The fit can miss a narrow gap. VIMS gives the 2008 measurement at the chosen radius, at a different longitude. The gold strip shows the average fraction of starlight blocked along the ring normal across the photo’s radial range. Use the main profile for fine control.</p>
    <h3>From a line to a world</h3>
    <p>The plot uses 1 − exp(−max(τ, 0)) from Cassini. Select a point to enter that radius from Saturn’s center. The speed is a circular orbit estimate, independent of camera speed.</p>
    <p><strong>Simulated</strong> · We repeat the scan around Saturn. A roughly 10 m sheet of model ice follows its optical contrast. Particle positions, spin, sizes, motion, shadows, clouds, color, orientation and the compressed flight are illustrative. Bright stars use HYG. Faint stars are procedural.</p>
    <p>Choose <b>Fly free</b> near the rings. Drag to steer. Use W/S for thrust, A/D to strafe, E/Q to rise or descend and Shift to accelerate. Select <b>Rejoin flight</b> to resume.</p>
    <p><a href="https://pds-rings.seti.org/ringocc/" target="_blank" rel="noopener noreferrer">PDS ring occultations</a> · <a href="https://science.nasa.gov/mission/cassini/science/rings/" target="_blank" rel="noopener noreferrer">Cassini rings</a> · <a href="https://github.com/yuyu5333/observable-universe/tree/main/catalog/saturn" target="_blank" rel="noopener noreferrer">Data notes</a></p>`;
  let scene,disposePhoto,gaps;
  return {duration:ringDuration,chapters:ringGuide,tools,notes,
    init(){
      if(s.manual)s.playing=false;
      scene=makeRingScene(ringNavigator(s));
      disposePhoto=installPanorama(s,scene.profile);
      s.drawExposure=(row,canvas)=>drawGapFrame(scene,s.gap,row,canvas);
      gaps=installGapPicker(s);
    },
    hash(state=s){
      const m=state.manual;
      const list=a=>a.map(n=>+n.toFixed(7)).join(',');
      const a=state.launch;
      const start=a?'&depart='+list([a.tilt,a.roll,a.cx,a.cy,a.lens,a.az]):'';
      const plate=state.photo?'&photo='+state.photo.km+(state.photo.zoom>1?'&scale='+state.photo.zoom:''):'';
      return '&ring='+state.target+start+plate+gapHash(state)+(m?'&pilot='+list([m.x,m.h,m.r,m.yaw,m.pitch,m.roll,m.lens]):'');
    },
    data(){
      if(s.gapPending)gaps.cancel();
      const evidence=ringEvidence(s,s.ringSample??s.target);
      $('#vims-local').textContent=evidence.vims;
      $('#pps-local').textContent=evidence.pps;
    },
    seek(){s.manual=s.join=null;gaps?.seek()},
    escape(){return gaps?.escape()},
    action(){
      if(s.gapPending)gaps.cancel();
      if(s.gap)return gaps.leave();
      if(s.manual){ringResume(s);s.playing=true}
      else ringHandOver(s);
    },
    key(_,k){
      if(s.gap||s.gapPending)return false;
      if(!['w','a','s','d','e','q','shift'].includes(k))return false;
      if(!s.manual)ringHandOver(s);
      if(!s.manual)return false;
      s.keys.add(k);return true;
    },
    resume(){if(s.gapPending)gaps.cancel();ringResume(s)},
    step(_,dt){
      if(s.gap)return gaps.step(dt);
      if(s.manual&&s.keys.size){ringThrust(s,dt);s.dirty=true}
      if(s.join&&s.playing){
        s.join.left-=dt;if(s.join.left<=0)s.join=null;
      }
    },
    draw(_,ctx,w,h){
      const p=s.gap?gapPose(s,s.gap):ringView(s);
      drawRingScene(scene,p,s,ctx,w,h);
      if(s.gap)gapReadout(s,p);
      else ringReadout(s,p);
    },
    dispose(){gaps?.dispose();disposePhoto?.();scene?.gpu?.dispose()}
  };
}

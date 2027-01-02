'use strict';
function infallStage(p){
  if(p.time>=infallDuration)return 'End of the simulation';
  if(p.r<1.995)return 'Inside the horizon';
  if(p.r<2.005)return 'The event horizon';
  if(p.r<2.9)return 'The last signals';
  if(p.r<3.15)return 'The photon sphere';
  if(p.r<5.8)return 'Inside the disk’s edge';
  if(p.r<6.22)return 'The last stable orbit';
  if(p.r<12)return 'Light bends around us';
  if(p.r<32)return 'Above the hot gas';
  return 'Falling inward';
}
function infallSignal(p){
  const strength=p.signal<=0?'Trapped':p.signal<.001?'<0.1%':(100*p.signal).toFixed(1)+'%';
  return {local:infallClock(p.local),received:infallClock(p.remote),strength};
}
function infallReadout(p,hole){
  const radius=(p.r/2).toFixed(p.r<3?3:2);
  return hole.name+'  ·  '+radius+' Rₛ  ·  '+infallClock(p.local)+' aboard';
}
function createInfallFlight(s){
  s.hole=infallTarget(s.h.get('hole'));
  s.destination='visit='+s.hole.id;
  s.facing=['rim','out'].includes(s.h.get('view'))?s.h.get('view'):'in';
  s.signals=s.h.get('signals')==='1';
  const tools=`<div id="infall-deck">
    <div id="infall-mass" role="group" aria-label="Black hole mass">
      <button value="sgr-a">Sgr A*</button><button value="m87-star">M87*</button>
    </div>
    <div id="infall-gaze" role="group" aria-label="Camera direction">
      <button value="in">Inward</button><button value="rim">Rim</button><button value="out">Look back</button>
    </div>
    <small id="infall-metric"></small>
  </div>
  <section id="infall-clock" hidden aria-label="Pulse reception at infinity">
    <h3>Outward signals</h3>
    <div>Aboard <b id="infall-local"></b></div>
    <div>Far away <b id="infall-arrival"></b></div>
    <div>Frequency <b id="infall-shift"></b></div>
    <div id="infall-meter"><i></i></div>
  </section>`;
  const notes=`<h3>Falling through a horizon</h3>
    <p id="infall-state"></p>
    <p><b>Inferred masses</b> · Sgr A* is about four million solar masses. M87* is about 6.5 billion. These approximate scales use the EHT Collaboration’s releases. Return to the object and select <b>EHT image</b> for the actual radio reconstruction.</p>
    <p><b>Gravity model</b> · The camera falls radially from rest at infinity toward an ideal nonrotating Schwarzschild black hole. We start at 21 horizon radii. Rₛ = 2GM/c² is the horizon radius. The photon sphere is at 1.5 Rₛ. The simulated thin disk ends at the innermost stable circular orbit, 3 Rₛ.</p>
    <p><b>What you see</b> · Light rays curve toward the hole. Light from behind the disk can reach you along several paths. The view follows a free-fall frame across the horizon. Turn to <b>Look back</b> to see incoming light from outside.</p>
    <p><b>Outward signals</b> · Send radial pulses toward a distant receiver. Each clock starts with the first pulse at 21 Rₛ. Arrival times exclude the common light travel time. Frequency is the ratio of received to emitted pulse frequency. No new pulse sent at or inside the horizon reaches that receiver.</p>
    <p><strong>Simulated</strong> · There are no observations from inside. Time and field of view vary to reveal the crossing. The last frame stops at 0.14 Rₛ, before the mathematical singularity. The model omits spin and damage. Disk geometry, gas motion, opacity, glow and colors are illustrative. The sky uses bright HYG directions with synthetic faint stars and dust.</p>
    <p><a href="https://www.eso.org/public/news/eso2208-eht-mw/" target="_blank" rel="noopener noreferrer">Sgr A*</a> · <a href="https://www.eso.org/public/news/eso1907a/" target="_blank" rel="noopener noreferrer">M87*</a> · <a href="https://arxiv.org/abs/0903.4717" target="_blank" rel="noopener noreferrer">Inside a black hole</a> · <a href="https://github.com/yuyu5333/observable-universe/tree/main/catalog/eht" target="_blank" rel="noopener noreferrer">Model notes</a></p>`;
  let scene,targets,views,meter,panel,extra,metric;
  const assign=(e,value)=>{if(e.textContent!==value)e.textContent=value};
  const controls=()=>{
    for(const b of targets)b.setAttribute('aria-pressed',s.hole.id===b.value);
    for(const b of views)b.setAttribute('aria-pressed',s.facing===b.value);
    assign(metric,'Inferred mass · '+s.hole.label);
    extra.setAttribute('aria-pressed',s.signals);extra.textContent='Signals';
    panel.hidden=!s.signals;
    s.destination='visit='+s.hole.id;
    if(s.deep){
      assign($('#voyage-home'),s.hole.name);
      $('#voyage-close').setAttribute('aria-label','Return to '+s.hole.name);
    }
    s.refresh();
  };
  const gaze=mode=>{
    const p=infallMoment(s.hole,s.time);
    s.turn=still||!scene.camera?null:infallTurn(scene.camera,mode,p.r);
    s.facing=mode;s.reset();
    controls();
  };
  return {duration:infallDuration,chapters:infallStops,tools,notes,
    init(){
      scene=makeInfallScene();
      targets=$$('#infall-mass button');views=$$('#infall-gaze button');
      panel=$('#infall-clock');meter=$('#infall-meter i');
      metric=$('#infall-metric');extra=$('#voyage-extra');
      for(const b of targets)s.listen(b,'click',()=>{s.hole=infallTarget(b.value);controls()});
      for(const b of views)s.listen(b,'click',()=>gaze(b.value));
      controls();
    },
    hash(){
      return (s.hole.id==='m87-star'?'&hole=m87-star':'')+(s.facing==='in'?'':'&view='+s.facing)+(s.signals?'&signals=1':'');
    },
    action(){s.signals=!s.signals;controls()},
    seek(){s.turn=null},
    step(_,dt){
      if(!s.turn)return;
      s.turn.t+=dt/1.38;
      if(s.turn.t>=1||still)s.turn=null;
      s.dirty=true;
    },
    draw(_,ctx,w,h){
      const p=infallMoment(s.hole,s.time);
      drawInfallScene(scene,s,p,ctx,w,h);
      s.hud(p.r<=2?'Theory · Simulated interior':'Free fall · Simulated light',
        infallStage(p),infallReadout(p,s.hole));
      if(s.signals){
        const value=infallSignal(p);
        assign($('#infall-local'),value.local);
        assign($('#infall-arrival'),value.received);
        assign($('#infall-shift'),value.strength);
        meter.style.transform='scaleX('+p.signal+')';
      }
    },
    data(){
      const p=infallMoment(s.hole,s.time);
      const radius=round(p.distance).toLocaleString('en-US')+' km';
      const title=infallReadout(p,s.hole);
      const shadow='Apparent shadow radius '+(infallShadow(p.r)/RAD).toFixed(1)+'°';
      const left=infallClock(p.left)+' of proper time to r = 0 in this idealization.';
      $('#infall-state').textContent=title+' · Radial coordinate '+radius+' · '+shadow+' · '+left;
    },
    dispose(){
      extra.removeAttribute('aria-pressed');
      scene?.gpu?.dispose();
    }
  };
}

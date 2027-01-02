'use strict';
const starStops=[[0,'Birth'],[14,'Fusion'],[37,'Giant'],[50,'Helium'],[65,'Winds'],[77,'Finale']];
function starReadout(p,mode,ref=null){
  if(mode==='hr'&&ref)return {kind:'Gaia DR3 · Derived estimates',title:'Source '+ref.source,
    facts:stellarNumber(ref.temp,6)+' K  ·  '+stellarNumber(10**ref.logL)+' L☉'};
  if(!p.data)return {kind:'Possible outcome · simulation',
    title:mode==='hr'?'End of the MIST track':p.title,
    facts:mode==='hr'?'Model ends during carbon burning':p.time<79?'The core gives way under gravity':
      p.time<92?'A shock drives gas into space':'A dense remnant with sweeping beams'};
  return {kind:mode==='hr'?'MIST model · Gaia DR3 estimates':mode==='core'?'MIST model · Schematic core':'MIST model · Simulated light',
    title:p.title,facts:stellarAge(p.age)+'  ·  '+stellarNumber(p.temperature,4)+' K  ·  '+stellarNumber(p.radius)+' R☉'};
}
function starPercent(n){
  return n<.000005?'0':n<.001?'<0.1':(n*100).toFixed(1);
}
function starStats(p,mode){
  if(mode==='hr')return 'Tap a point or the track';
  if(!p.data)return 'Beyond the MIST track';
  if(mode==='core')return 'Center  ·  '+p.fraction.map((v,i)=>['H','He','C','O'][i]+' '+starPercent(v)+'%').join('   ');
  return stellarNumber(p.mass)+' M☉   ·   '+stellarNumber(p.luminosity)+' L☉';
}
function createStarFlight(s){
  s.path=stellarPath(Number(s.h.get('mass')));
  const view=s.h.get('view');
  s.mode=['core','hr'].includes(view)?view:'surface';
  const id=s.h.get('source');
  s.reference=id&&s.mode==='hr'?starGaia().find(a=>a.source===id):null;
  const tools=`<div id="star-deck">
    <div id="star-controls">
      <div role="group" id="star-masses" aria-label="Initial mass in solar masses">
        ${starMasses.map(m=>`<button value="${m}" title="Initial mass · ${m} M☉">${m} M☉</button>`).join('')}
      </div>
      <button id="star-core" aria-pressed="false">Core</button>
      <button id="star-hr" aria-pressed="false" aria-label="H–R diagram" title="Hertzsprung–Russell diagram">H–R<span> diagram</span></button>
    </div>
    <small id="star-reading"></small>
  </div>`;
  const notes=`<h3>One star, three initial masses</h3>
    <p id="star-state"></p>
    <p><b>MIST v1.2</b> · Change the mass at birth to compare nonrotating models with a solar abundance pattern. M☉, R☉ and L☉ use the Sun as the unit for mass, radius and luminosity. The age and effective temperature follow the model. Time is compressed by different amounts at each stage.</p>
    <p><b>Core</b> · The percentages are central mass fractions of hydrogen-1, helium-4, carbon-12 and oxygen-16. Other isotopes also contribute. The cutaway and layer boundaries are schematic.</p>
    <h3>Read the H–R diagram</h3>
    <p>Toggle H–R to return to the star. Hot stars are on the left. Brighter stars sit higher. Both axes are logarithmic. Tap the MIST curve to jump to that stage or a dot to inspect a Gaia source. Play resumes the model.</p>
    <p><b>Gaia DR3 · 2,715 sources</b> · Each dot is a different star. Temperatures from GSP-Phot and luminosities from FLAME are estimates derived from observations. The selection favors well-measured stars. Credit to ESA/Gaia/DPAC.</p>
    <p><strong>Simulated</strong> · Gas, color, surface texture, rotation, scale and timing are illustrative. The 1 and 2 M☉ models reach white dwarf cooling. The glowing gas fades over tens of thousands of model years using an illustrative light curve. At 15 M☉ the track ends late in core carbon burning. The later explosion and neutron star are one possible outcome. No measurements are extrapolated past the track.</p>
    <p><a href="https://mist.science/model_grids.html" target="_blank" rel="noopener noreferrer">MIST grids</a> · <a href="https://gea.esac.esa.int/archive/documentation/GDR3/" target="_blank" rel="noopener noreferrer">Gaia DR3</a> · <a href="https://github.com/yuyu5333/observable-universe/tree/main/catalog/stellar" target="_blank" rel="noopener noreferrer">Data notes</a></p>`;
  let scene,buttons,core,stat,chart,previous='';
  function controls(){
    if(s.mode==='core'&&s.time>s.path.end)s.mode='surface';
    const key=[s.mode,s.path.initial,s.time>s.path.end,!!s.reference].join(':');
    if(key===previous)return;
    previous=key;
    for(const b of buttons)b.setAttribute('aria-pressed',Number(b.value)===s.path.initial);
    core.setAttribute('aria-pressed',s.mode==='core');
    core.disabled=s.time>s.path.end;
    chart.setAttribute('aria-pressed',s.mode==='hr');
    $('#voyage').classList.toggle('star-hr',s.mode==='hr');
    $('#voyage').classList.toggle('star-source',!!s.reference);
    $('#voyage').classList.toggle('star-cutaway',s.mode==='core');
  }
  function select(mode){
    s.mode=mode;s.reference=null;
    controls();s.refresh();
  }
  return {duration:stellarDuration,chapters:starStops,tools,notes,
    init(){
      scene=makeLifeScene();
      buttons=$$('#star-masses button');core=$('#star-core');
      stat=$('#star-reading');chart=$('#star-hr');
      for(const b of buttons)s.listen(b,'click',()=>{
        s.path=stellarPath(+b.value);
        select(s.mode);
      });
      s.listen(core,'click',()=>select(s.mode==='core'?'surface':'core'));
      s.listen(chart,'click',()=>select(s.mode==='hr'?'surface':'hr'));
      if(s.reference)s.pause();
      controls();
    },
    hash(){
      return (s.path.initial===1?'':'&mass='+s.path.initial)+(s.mode==='surface'?'':'&view='+s.mode)+
        (s.reference?'&source='+s.reference.source:'');
    },
    seek(){s.reference=null},
    resume(){s.reference=null},
    pick(_,x,y){
      if(s.mode!=='hr'||!scene.chart)return false;
      const {f,curve}=scene.chart;
      const hit=starHRPick(f,curve,starGaia(),x,y);
      if(hit?.eep)s.seek(stellarTime(s.path,hit.eep));
      else if(hit?.ref){
        s.reference=hit.ref;
        s.pause();s.refresh();
      }else if(s.reference)select('hr');
      else return false;
      return true;
    },
    step(){controls()},
    draw(_,ctx,w,h){
      const p=stellarMoment(s.path,s.time);
      drawLifeScene(scene,s,p,ctx,w,h);
      const a=starReadout(p,s.mode,s.reference);
      const line=starStats(p,s.mode);
      if(stat.textContent!==line)stat.textContent=line;
      s.hud(a.kind,a.title,a.facts);
    },
    data(){
      const p=stellarMoment(s.path,s.time);
      const more=s.reference?'Gaia DR3 '+s.reference.source+' · '+starReadout(p,s.mode,s.reference).facts:
        !p.data?'Possible outcome · '+p.title+' · model data have ended.':
        'MIST age '+round(p.age).toLocaleString('en-US')+' yr · '+starStats(p,'surface')+' · '+stellarNumber(p.radius)+' R☉ · '+
          stellarNumber(p.temperature,5)+' K · '+starStats(p,'core');
      $('#star-state').textContent=more;
    },
    dispose(){scene?.gpu?.dispose()}
  };
}

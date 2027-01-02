'use strict';
const cometStops=[
  [0,'Far out'],[12,'Arrival'],[23,'Landing'],[47,'Perihelion'],[55,'Jets'],[80,'Farewell']
];
function cometMilestone(p){
  if(p.jd<2456875.5)return p.time<1?'Far from the Sun':'Inbound to the Sun';
  if(p.jd<2456973.5)return p.jd<2456880?'Rosetta arrives':'Closing in on 67P';
  if(p.jd<2456977)return 'Philae lands';
  if(p.jd<2457152.5)return 'A changing season';
  if(p.jd<2457247.5)return 'Into southern summer';
  if(p.jd<2457250)return 'Closest to the Sun';
  if(p.jd<2457290)return p.jd<2457264?'A growing coma':'Peak water activity';
  if(p.jd<2457661.5)return 'Outbound again';
  if(p.jd<2457670)return 'Rosetta’s last descent';
  return p.time>95?'Back at aphelion':'Into the cold';
}
function createCometFlight(s){
  s.shape=makeCometMesh();
  const face=s.h.get('face'),view=s.h.get('view');
  s.site=cometPerch(s.shape,face&&/^[0-9]{1,5}$/.test(face)?+face:null);
  s.mount=['ride','orbit'].includes(view)?view:'follow';
  s.emit=s.h.get('jets')!=='0';
  const tools=`<div id="comet-deck">
    <div role="group" aria-label="Comet camera" id="comet-views">
      <button value="follow">Follow</button>
      <button value="ride">Ride</button>
      <button value="orbit">Orbit</button>
      <button value="philae">Philae</button>
    </div>
    ${philaeTools()}
    <small id="comet-tip"></small>
  </div>`;
  const notes=`<section id="philae-details" hidden></section><section id="comet-details"><h3>67P / Churyumov–Gerasimenko</h3>
    <p id="comet-position"></p>
    <p><b>Images → shape</b> · Rosetta’s OSIRIS cameras imaged the nucleus. The SHAP5 reconstruction has 49,748 triangles, including the deep saddle between the lobes. Credit to R. Gaskell, L. Jorda, C. Capanna, S. Hviid and P. Gutierrez.</p>
    <p><b>Orbit solution</b> · Sun-centered position and speed come from JPL Horizons K284/1. We interpolate states in the J2000 ecliptic frame over the 2012–2018 return. Dates are TDB. Solar latitude uses an approximate fixed pole.</p>
    <p><b>Observed activity</b> · Rosetta found peak water production roughly three weeks after the 13 August 2015 perihelion. The model follows the broad rise and fall. Individual plumes are illustrative.</p>
    <h3>Choose a viewpoint</h3>
    <p><b>Follow</b> · Drag around the nucleus or tap its surface to board there. <b>Ride</b> · Look around from just above a facet as it travels around the Sun. <b>Orbit</b> · Tap the path to visit a date. The dashed circle marks 1 AU. Solid guides are spaced 1 AU apart.</p>
    <p><strong>Simulated</strong> · The camera, shadows, boulders, fine relief, colors, dust, gas and tail are illustrative. Time runs at a variable rate, with a separate, deliberately slow rotation. The viewpoints do not replay Rosetta’s spacecraft track. Dates name mission events. Choose <b>Philae</b> for the separate landing reconstruction.</p>
    <p><a href="https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/dsk/" target="_blank" rel="noopener noreferrer">Rosetta shapes</a> · <a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank" rel="noopener noreferrer">Horizons</a> · <a href="https://blogs.esa.int/rosetta/2016/09/27/rosetta-measures-production-of-water-at-comet-over-two-years/" target="_blank" rel="noopener noreferrer">Water activity</a> · <a href="https://github.com/yuyu5333/observable-universe/tree/main/catalog/comet" target="_blank" rel="noopener noreferrer">Data notes</a></p></section>`;
  let scene,buttons,replay;
  function select(mode){
    if(mode==='philae'){replay.enter();return}
    const from=replay.leave()?null:scene.camera,prior=s.mount;
    s.approach=null;s.mount=mode;s.reset();
    if(from&&prior!=='orbit'&&mode!=='orbit'&&!still){
      const end=mode==='ride'?cometRide(s.site,s,W,H):cometFollow(cometFlightAt(s.time),s,W,H);
      const path=cometWaypoints(s.shape,from,end);
      if(path&&hypot(...add(from.eye,end.eye,-1))>.05){
        s.approach={path,from,t:0,duration:path.length>2?2.55:1.95};
      }
    }
    for(const b of buttons)b.setAttribute('aria-pressed',b.value===mode);
    const tip=mode==='follow'?'Tap the nucleus to ride there':mode==='orbit'?'Tap the path to travel in time':
      'On board · '+round(1000*s.site.height)+' m above the surface';
    $('#comet-tip').textContent=tip;
    $('#voyage-extra').textContent=mode==='orbit'?'Back to 67P':s.emit?'Hide jets':'Show jets';
    s.refresh();
  }
  return {duration:cometDuration,chapters:cometStops,tools,notes,
    init(){
      scene=makeCometScene(s);
      buttons=$$('#comet-views button');
      replay=installPhilae(s,scene,buttons);
      for(const b of buttons)s.listen(b,'click',()=>select(b.value));
      const {yaw,pitch,zoom}=s;
      select(s.mount);
      Object.assign(s,{yaw,pitch,zoom});
      if(view==='philae')replay.enter(true);
    },
    bookmark:()=>replay?.bookmark(),
    hash(){
      const ph=replay?.hash()||(!replay&&view==='philae'?philaeHash(philaeCam(s.h)):'');
      if(ph)return ph+(s.emit?'':'&jets=0');
      return (s.mount==='follow'?'':'&view='+s.mount)+(s.mount==='ride'?'&face='+s.site.index:'')+(s.emit?'':'&jets=0');
    },
    holdTime:()=>!!s.approach||replay.hold(),
    escape:()=>replay.esc(),
    step(_,dt){
      const a=s.approach;
      if(!a)return;
      a.t+=dt/a.duration;
      if(a.t>=1||still)s.approach=null;
      s.dirty=true;
    },
    seek(){s.approach=null;replay.cancel()},
    resume(){replay.cancel()},
    pick(_,x,y){
      if(s.mount==='philae')return replay.pick(x,y);
      if(s.mount==='orbit'){
        const t=cometChartTime(scene.chart,x,y);
        if(t===null)return false;
        s.seek(t);return true;
      }
      const c=scene.camera;
      const hit=cometImpact(s.shape,c.eye,voyageRay(c,x,y));
      if(!hit)return false;
      s.site=cometPerch(s.shape,hit.index);select('ride');return true;
    },
    action(){
      if(s.mount==='philae')return replay.contact();
      if(s.mount==='orbit')select('follow');
      else{
        s.emit=!s.emit;
        $('#voyage-extra').textContent=s.emit?'Hide jets':'Show jets';
      }
    },
    draw(_,ctx,w,h){
      if(s.mount==='philae')return replay.draw(ctx,w,h);
      const p=cometFlightAt(s.time);
      drawCometScene(scene,s,p,ctx,w,h);
      const label=s.mount==='orbit'?'JPL Horizons · Simulated tail':
        'OSIRIS shape · Simulated '+(s.emit?'jets':'light');
      const stats=p.date+'  ·  '+p.au.toFixed(3)+' AU  ·  '+p.kms.toFixed(2)+' km/s';
      s.hud(label,cometMilestone(p),stats);
    },
    data(){
      if(s.mount==='philae')return replay.data();
      const p=cometFlightAt(s.time);
      $('#comet-position').textContent=p.date+' TDB · '+p.au.toFixed(4)+' AU · '+p.kms.toFixed(3)+' km/s · Sun over '+abs(p.latitude).toFixed(1)+'° '+(p.latitude>=0?'N':'S');
    },
    dispose(){scene?.gpu?.dispose()}
  };
}

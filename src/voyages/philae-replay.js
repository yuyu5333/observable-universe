'use strict';
function philaeTitle(p){
  if(p.time<2)return 'Separation from Rosetta';
  if(p.time<31)return 'Falling toward 67P';
  if(p.time<39.96)return 'Approaching Agilkia';
  if(p.time<41.4)return 'First touchdown';
  if(p.time<58.3)return 'Back into space';
  if(p.time<60)return 'Grazing the rim';
  if(p.time<80.7)return 'Over the ridge';
  if(p.time<82.4)return 'Second touchdown';
  if(p.time<94.96)return 'One last hop';
  return 'At rest in Abydos';
}
function philaeFacts(p){
  const arrival=p.sec===philaeEpoch?philaeState(philaeEpoch-.0001).speed.toFixed(3)+' → ':
    p.time>=95?'Arrival ':'';
  return p.utc+' UTC  ·  '+arrival+p.speed.toFixed(3)+' m/s';
}
function philaeTip(p,cam){
  // A 2020 site analysis resolved contacts before the single second
  // touchdown event represented in the 2019 rebound kernel.
  if(p.sec>=31728&&p.sec<31826.98)return 'Earlier contacts unresolved';
  if(cam==='map')return 'Tap the path or a site';
  if(cam==='aboard')return 'Simulated camera';
  return (p.pose.reconstructed?'Reconstructed':'Simulated')+' attitude';
}
function makePhilaeReplay(s,scene){
  const f=philaeRoute(bodyVertices(philaeTerrain(s.shape)));
  const notes=`<h3>Philae · 12 November 2014</h3>
    <p id="philae-raw"></p><p id="philae-fit"></p>
    <p><b>Reconstructed trajectory</b> · ESA’s Rosetta mission kernels follow the lander from release to Agilkia. A separate 7Dwarfs solution traces its rebounds to Abydos. The clock shows UTC and runs slowly near contact. Speeds are relative to the rotating comet. The final sample gives the incoming speed.</p>
    <p><b>From OSIRIS images</b> · A local patch sampled from DLR’s four-million-plate SHAP4S stereo model blends into SHAP5 outside the corridor. Ridges are simplified. Fine relief, color and shadows are simulated.</p>
    <p><b>Orientation</b> · Five ROMAP and CONSERT intervals constrain the lander’s rotation during descent. Separate mission solutions supply release, first contact and the final pose. Gaps, including the rebound, use simulated rotation.</p>
    <p><strong>Display adjustments</strong> · The trajectory solutions differ by 9.2 m at handoff. We ease the drawing between them in the last two minutes of descent and move the illustrated lander close to the terrain at contact. The coordinates above keep the original solutions. In 2020, the team traced the first of several impacts at the second site to 17:23:48 UTC. This 2019 path only resolves the main encounter near 17:25:27.</p>
    <p><b>Chase</b> follows an approximate model. <b>Aboard</b> is a stabilized virtual camera above it. <b>Map</b> draws the path through foreground terrain. Tap the track or a label to jump to that moment. Select Follow, Ride or Orbit to rejoin the comet’s return.</p>
    <p><a href="https://naif.jpl.nasa.gov/pub/naif/ROSETTA/kernels/spk/aareadme.txt" target="_blank" rel="noopener noreferrer">ESA trajectories</a> · <a href="https://www.esa.int/articles/about-us/directorates/science/rosetta/philae-s-second-touchdown-site-discovered-at-skull-top-ridge" target="_blank" rel="noopener noreferrer">Touchdown sites</a> · <a href="https://github.com/yuyu5333/observable-universe/tree/main/catalog/comet#philae" target="_blank" rel="noopener noreferrer">Data notes</a></p>`;
  const tip=$('#comet-tip'),contact=$('#voyage-extra');
  return {notes,
    draw(cam,ctx,w,h){
      const p=philaeFrame(f,s.time);
      p.cam=cam;
      p.camera=philaeCamera(f,p,s,cam,w,h);
      drawCometScene(scene,s,p,ctx,w,h);
      if(cam==='map')philaeMap(ctx,p,p.camera);
      const guide='12 Nov 2014  ·  '+philaeTip(p,cam);
      if(tip.textContent!==guide)tip.textContent=guide;
      const label=s.time<95?'Next contact':'First contact';
      if(contact.textContent!==label)contact.textContent=label;
      s.hud('ESA reconstruction · Simulated view',philaeTitle(p),philaeFacts(p));
    },
    contact(){
      const site=f.sites.find(x=>x.t>s.time+.001)||f.sites[0];
      s.reset();s.seek(site.t);s.save();
    },
    pick(x,y){
      const time=philaePick(f,x,y);
      if(time===null)return false;
      s.seek(time);s.save();return true;
    },
    data(){
      const p=philaeFrame(f,s.time);
      $('#philae-raw').textContent=p.utc+' UTC · Body-fixed X, Y, Z (m) · '+p.position.map(v=>(v*1000).toFixed(1)).join(', ')+
        ' · '+p.speed.toFixed(3)+' m/s';
      $('#philae-fit').textContent='Lander display offset · '+p.registration.toFixed(1)+' m · '+
        (p.pose.reconstructed?'Mission attitude solution':'Simulated attitude');
    }
  };
}

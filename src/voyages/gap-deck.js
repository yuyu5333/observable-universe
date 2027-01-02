'use strict';
function gapReadout(s,p){
  const g=s.gap,info=g.options;
  const mode=g.from?'Changing camera':g.track?'JPL Horizons · Simulated lens':'Cassini shape · Simulated flyby';
  const range=p.range<1000?p.range.toFixed(1):round(p.range).toLocaleString('en-US');
  s.hud(mode,info.title+' · '+info.gap,info.day+' · '+p.epoch.utc.slice(11,19)+' UTC · '+range+' km range');
  const b=$('#voyage-extra');
  if(b.textContent!=='Back to rings')b.textContent='Back to rings';
  b.hidden=false;
}
function gapNotes(g){
  const {options:m}=g;
  const source=m.name==='pan'?'S18-Pan':'S35-Daphnis';
  return `<h3>${m.title} · ${m.gap}</h3>
    <p><b>Observed · Cassini ISS</b><br>Open Photo for the camera view from ${m.day}. The image and the current frame can be from different times.</p>
    <p><b>Compare frames</b> · The <a href="https://pds-rings.seti.org/cassini/iss/access.html" target="_blank" rel="noopener noreferrer">PDS ISS archive</a> gives UTC mid-exposure time, range, filters, phase, image center, north angle and native pixel scale. Each 512 px preview comes from a 1,024 px frame. The projected model uses the archive framing with Horizons geometry. The split tests the fit without shifting the images to match. Expect differences in aim, orientation and illumination. Filter colors are for display.</p>
    <p><b>Reconstructed · Shape and trajectory</b><br>Thomas, Joseph and Ansty’s <a href="https://doi.org/10.26033/ewy3-jy61" target="_blank" rel="noopener noreferrer">PDS shape</a> comes from Cassini images. This view uses the <a href="https://3d-asteroids.space/moons/${source}" target="_blank" rel="noopener noreferrer">OBJ conversion</a> with all ${g.product.shape.triangles.toLocaleString('en-US')} faces.</p>
    <p><b>Cassini</b> follows geometric positions from <a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank" rel="noopener noreferrer">JPL Horizons</a>. We interpolate one-minute vectors across 36 minutes of the pass. The clock converts barycentric dynamical time (TDB) to UTC. The archive and Horizons use different navigation solutions, so ranges may differ by several kilometers. Range is distance to the moon’s center. The tracking lens, pointing and zoom are virtual. Light travel time is omitted.</p>
    <p><b>Simulated</b> · Flyby takes you closer. Drag to orbit the moon. The poles and mean facing direction are approximate. Surface color, grooves, grain, shading, ice and camera motion are illustrations. The direction of sunlight follows the ephemeris.</p>
    <p><b>Wakes</b> applies the calculated radial drift of test particles to the 2008 VIMS profile. The local model omits collisions, self-gravity and vertical waves. Switch it off to see the scan repeated around Saturn. These rings are not a snapshot from 2017.</p>`;
}
function mountGapDeck(s,choose){
  const panel=$('#gap-deck');
  panel.innerHTML=`
    <div role="group" aria-label="Moon">
      <button id="gap-pan">Pan</button>
      <button id="gap-daphnis">Daphnis</button>
      <button id="gap-image" aria-label="View Cassini photograph" aria-haspopup="dialog">${icon('camera')}Photo</button>
    </div>
    <div role="group" aria-label="View and ring model">
      <button id="gap-close-view" title="Simulated camera around the moon">Flyby</button>
      <button id="gap-camera" title="Track the spacecraft with JPL Horizons vectors">Cassini</button>
      <button id="gap-waves" title="Simulated ring-edge waves">Wakes</button>
    </div>
    <dialog id="gap-capture" class="panel" aria-labelledby="gap-capture-name">
      <div><h2 id="gap-capture-name"></h2><button id="gap-close-image" aria-label="Close photograph">${icon('close')}</button></div>
      ${gapComparisonUI()}
      <section id="iss-released">
      <figure><img hidden alt=""><div role="status"><span></span><button hidden>Retry</button></div></figure>
      <p id="gap-caption"></p>
      <a target="_blank" rel="noopener noreferrer"></a>
      </section>
    </dialog>`;
  const modal=$('#gap-capture'),frame=$('#gap-capture figure');
  const photo=$('#gap-capture img'),status=$('#gap-capture figure div');
  const retry=$('#gap-capture figure button');
  const pressed=(id,on)=>$('#gap-'+id).setAttribute('aria-pressed',on);
  function configure(){
    const g=s.gap;
    pressed('pan',g.name==='pan');pressed('daphnis',g.name==='daphnis');
    pressed('camera',g.track);pressed('close-view',!g.track);pressed('waves',g.waves);
    $('#gap-notes').innerHTML=gapNotes(g);$('#gap-notes').hidden=false;
    s.guide(gapGuide(g));
    s.refresh();
  }
  function toggle(track){
    const g=s.gap;
    if(!g||g.track===track||s.gapPending)return;
    const from=gapPose(s,g);
    g.from=still?null:from;g.blend=0;g.track=track;
    s.reset();configure();
  }
  let resume=false;
  const comparison=mountISS(s,time=>{
    resume=false;
    comparison.close();modal.close();
    s.gap.track=true;
    s.reset();s.seek(time);configure();s.save();
    $('#voyage-view').focus({preventScroll:true});
  });
  function showImage(index){
    if(!s.gap||s.gapPending)return;
    const m=s.gap.options,pan=m.name==='pan';
    if(!modal.open){
      resume=s.playing;
      s.pause();
      $('#gap-capture-name').textContent=m.title+' · Cassini ISS';
      $('#gap-caption').textContent=m.day+' · '+(pan?
        'North at left, south at right. Both views face the trailing side. The camera was 24,583 and 37,335 km away.':
        'Daphnis lifts waves along the Keeler Gap. Cassini captured this view through its green filter from about 28,000 km away.');
      const link=$('#iss-released a');
      link.href='https://science.nasa.gov/photojournal/'+(pan?'pan-revealed':'daphnis-up-close')+'/';
      link.textContent='NASA/JPL/Space Science Institute · '+m.photo+' ↗';
      modal.showModal();modal.scrollTop=0;
    }
    if(index!==undefined){comparison.open(index);return}
    comparison.release();
    frame.className=m.name;
    status.hidden=false;retry.hidden=photo.hidden=true;
    $('#gap-capture figure span').textContent='Loading photograph…';
    photo.alt=pan?'Two views of Pan’s equatorial ridge':'Waves along the edges of the Keeler Gap around Daphnis';
    photo.src=$('#ring-image-'+m.name).dataset.map;
  }
  for(const name of ['pan','daphnis'])s.listen($('#gap-'+name),'click',()=>{
    if(s.gap)choose({name,track:s.gap.track,waves:s.gap.waves});
  });
  s.listen($('#gap-waves'),'click',()=>{
    if(!s.gap)return;
    s.gap.waves=!s.gap.waves;pressed('waves',s.gap.waves);s.refresh();
  });
  s.listen($('#gap-camera'),'click',()=>toggle(true));
  s.listen($('#gap-close-view'),'click',()=>toggle(false));
  s.listen($('#gap-image'),'click',()=>{
    if(!s.gap)return;
    const idx=s.gap.track?nearestExposure(s.gap.product.exposures,s.time*2160/ringDuration):undefined;
    showImage(idx);
  });
  s.listen($('#iss-release'),'click',()=>showImage());
  s.listen(modal,'close',()=>{
    comparison.close();
    if(resume&&!document.hidden&&voyage===s){s.playing=true;s.dirty=true}
    resume=false;
  });
  s.listen($('#gap-close-image'),'click',()=>modal.close());
  s.listen(modal,'keydown',e=>voyageDialogKey(modal,e));
  s.listen(modal,'keyup',e=>e.stopPropagation());
  s.listen(photo,'load',()=>{photo.hidden=false;status.hidden=true});
  s.listen(photo,'error',()=>{
    $('#gap-capture figure span').textContent='Photograph unavailable.';retry.hidden=false;
  });
  s.listen(retry,'click',()=>showImage());
  return {configure,showImage,dispose(){if(modal.open)modal.close()}};
}

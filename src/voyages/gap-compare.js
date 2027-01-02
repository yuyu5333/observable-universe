'use strict';
function issFlightTime(row){return row.seconds*ringDuration/2160}
function issDetails(row){
  return [
    ['Mid-exposure',row.utc.slice(11)+' UTC'],
    ['Filters',row.filters],['Range',round(row.km).toLocaleString('en-US')+' km'],
    ['Scale',round(row.scale*1000)+' m/px'],['Phase',row.phase.toFixed(1)+'°']
  ].map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
}
function issPreview(product,row){
  const path=product.name==='pan'?'COISS_2111/data/1867604117_1867668218':'COISS_2110/data/1863231911_1863269539';
  return 'https://opus.pds-rings.seti.org/holdings/previews/COISS_2xxx/'+path+'/'+row.id+'_full.png';
}
function gapComparisonUI(){
  return `<section class="iss-tabs" role="group" aria-label="Cassini images">
      <button id="iss-release" aria-pressed="true">Released image</button>
      <button id="iss-compare" aria-pressed="false">Compare frames</button>
    </section>
    <section id="iss-case" hidden>
      <div id="iss-stage">
        <img id="iss-image" hidden alt="">
        <div id="iss-virtual"><canvas id="iss-model" width="896" height="896" role="img" aria-label="Approximate projection of the reconstructed camera view"></canvas></div>
        <span id="iss-divider" aria-hidden="true"><i>‹ ›</i></span>
        <input type="range" id="iss-swipe" aria-label="Observed image share" min="0" max="100" value="50">
        <div id="iss-missing" role="status"><span></span><button hidden>Retry</button></div>
      </div>
      <div id="iss-panel">
        <div class="iss-step">
          <button id="iss-prev" aria-label="Previous exposure">‹</button>
          <output id="iss-index"></output>
          <button id="iss-next" aria-label="Next exposure">›</button>
        </div>
        <div id="iss-ident"></div>
        <dl id="iss-details"></dl>
        <div class="iss-split" role="group" aria-label="Compare the exposure">
          <button value="100">Observed</button><button value="50">Split</button>
          <button value="0">Model</button>
        </div>
        <p>Drag to compare. <span>Both sides use the archive framing. </span>Pointing and ring detail can differ. Filter colors are illustrative.</p>
        <div class="iss-actions"><button id="iss-crop"></button><button id="iss-fly">Go to this time</button></div>
        <a id="iss-full" target="_blank" rel="noopener noreferrer">NASA PDS · Full preview ↗</a>
      </div>
    </section>`;
}
function mountISS(s,fly){
  const stage=$('#iss-stage'),canvas=$('#iss-model'),image=$('#iss-image');
  const waiting=$('#iss-missing'),retry=$('#iss-missing button');
  const rail=$('#iss-swipe'),compare=$('#iss-compare'),release=$('#iss-release');
  const panel=$('#iss-case'),crop=$('#iss-crop'),split=$$('.iss-split button');
  const prev=$('#iss-prev'),next=$('#iss-next');
  let index=0,zoom=true;
  const rows=()=>s.gap.product.exposures;
  function selectTab(on){
    panel.hidden=!on;
    $('#iss-released').hidden=on;
    release.setAttribute('aria-pressed',!on);compare.setAttribute('aria-pressed',on);
  }
  function divide(value){
    rail.value=value;
    rail.setAttribute('aria-valuetext',value+'% observed, '+(100-value)+'% model');
    stage.style.setProperty('--iss-cut',value+'%');
    $('#iss-divider').hidden=value===0||value===100;
    for(const b of split)b.setAttribute('aria-pressed',value===+b.value);
  }
  function frame(){
    const factor=s.gap.name==='pan'?2:4;
    const size=zoom?factor:1,pos=exposureCrop(rows()[index],size);
    stage.style.setProperty('--iss-size',size*100+'%');
    stage.style.setProperty('--iss-left',pos.x*100+'%');
    stage.style.setProperty('--iss-top',pos.y*100+'%');
    crop.textContent=zoom?'Full frame':'Crop '+factor+'×';
  }
  function load(){
    const all=rows(),row=all[index];
    prev.disabled=index===0;next.disabled=index===all.length-1;
    s.iss=row;
    $('#iss-index').textContent='Frame '+(index+1)+' / '+all.length;
    $('#iss-ident').textContent=row.id+' · '+s.gap.options.day;
    $('#iss-details').innerHTML=issDetails(row);
    $('#iss-full').href=issPreview(s.gap.product,row);
    image.hidden=retry.hidden=true;waiting.hidden=false;
    $('#iss-missing span').textContent='Loading exposure…';
    image.alt=s.gap.options.title+' · Cassini ISS preview '+row.id;
    image.src=$('#iss-'+row.id).dataset.map;
    frame();
    s.drawExposure(row,canvas);
    s.save();
  }
  function open(i){
    selectTab(true);
    index=i??nearestExposure(rows(),s.time*2160/ringDuration);
    zoom=true;divide(50);load();
  }
  function close(){
    if(!s.iss)return;
    s.iss=null;
    s.save();
  }
  s.listen(image,'load',()=>{
    if(!image.complete||!image.naturalWidth)return;
    waiting.hidden=true;image.hidden=false;
  });
  s.listen(image,'error',()=>{
    if(!image.complete||image.naturalWidth)return;
    $('#iss-missing span').textContent='Exposure unavailable.';
    retry.hidden=false;
  });
  s.listen(retry,'click',load);
  s.listen(rail,'input',()=>divide(rail.valueAsNumber));
  s.listen(prev,'click',()=>{if(index>0){index--;load()}});
  s.listen(next,'click',()=>{if(index<rows().length-1){index++;load()}});
  s.listen(crop,'click',()=>{zoom=!zoom;frame()});
  for(const b of split)s.listen(b,'click',()=>divide(+b.value));
  s.listen(compare,'click',()=>{if(!s.iss)open()});
  s.listen($('#iss-fly'),'click',()=>fly(issFlightTime(rows()[index])));
  return {open,close,release(){close();selectTab(false)}};
}

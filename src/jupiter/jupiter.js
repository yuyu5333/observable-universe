'use strict';
// HST WFC3/UVIS, OPAL Cycle 22, rotation B. Retain the calibrated
// thousandths of I/F separately from the display contrast curves.
const opalMap={id:'opal',w:1800,h:900};
const opalLimits=[[559,1555],[392,1039],[229,1868],[17,442]];
const opalRows=51,opalEdge=90-180*opalRows/opalMap.h;
function opalValues(samples,west,lat){
  if(!samples||abs(lat)>=opalEdge)return null;
  const turn=-west/360;
  const x=floor((turn-floor(turn))*opalMap.w)%opalMap.w;
  const y=clamp(floor((90-lat)*5),opalRows,opalMap.h-1-opalRows);
  const k=4*(y*opalMap.w+x);
  return [samples[k],samples[k+1],samples[k+2],samples[k+3]];
}

// The input can be read in short strips on small devices. Each row is
// independent. Low and high bytes encode signed longitudinal differences.
function opalDecoder(){
  const {w,h}=opalMap,samples=new Uint16Array(w*h*4);
  const data=new Uint8Array(samples.length);
  let row=0,low=Infinity,high=-Infinity;
  const black=[495,376,135,38],scale=[.00236,.00198,.00180,.00625];
  return (bytes,stride=4)=>{
    const rows=bytes.length/(2*w*stride);
    if(!Number.isInteger(rows)||!rows||row+rows>h*4)throw Error('Invalid OPAL strip');
    for(let i=0;i<rows;i++,row++){
      const band=floor(row/h),y=row%h,start=i*2*w*stride;
      if(y>=opalRows&&y<h-opalRows){
        let q=0;
        for(let x=0,k=4*y*w+band;x<w;x++,k+=4){
          const a=start+x*stride;
          const delta=bytes[a]|(bytes[a+w*stride]<<8);
          q+=(delta<<16)>>16;
          if(q<low)low=q;
          if(q>high)high=q;
          samples[k]=q;
          const v=clamp((q-black[band])*scale[band]);
          data[k]=round(255*(band===3?sqrt(v):v));
        }
      }
      if(y===h-1){
        const [lo,hi]=opalLimits[band];
        if(low!==lo||high!==hi)throw Error('Invalid OPAL range');
        low=Infinity;high=-Infinity;
      }
    }
    if(row!==4*h)return null;
    const field={w,h,data};
    extendPolarColors(field,[opalRows,opalRows]);
    return {samples,field};
  };
}

function loadOpal(){
  const map=opalMap,img=$('#opal');
  if(map.requested||!img?.dataset?.map)return;
  map.requested=true;
  img.decoding='async';
  const finish=result=>{
    img.onerror=img.onload=null;
    img.removeAttribute('src');
    if(result)Object.assign(map,result);
    else map.failed=true;
    lastHud=-1;dirty=true;
  };
  img.onerror=()=>finish(null);
  img.onload=()=>{
    const width=2*map.w,height=4*map.h;
    if(img.naturalWidth!==width||img.naturalHeight!==height){finish(null);return}
    // Avoid creating a full second copy of the 3600-square image or one
    // long main-thread task in the middle of a flight.
    const canvas=document.createElement('canvas'),unpack=opalDecoder();
    const rows=150;
    canvas.width=width;canvas.height=rows;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    let y=0;
    function strip(){
      try{
        ctx.drawImage(img,0,y,width,rows,0,0,width,rows);
        const result=unpack(ctx.getImageData(0,0,width,rows).data);
        y+=rows;
        if(y<height){requestAnimationFrame(strip);return}
        finish(result);
      }catch{finish(null)}
      canvas.width=canvas.height=1;
    }
    strip();
  };
  img.src=img.dataset.map;
}

const opalReady=()=>!!opalMap.field&&!jupiterRaster.failed;
const opalLighting=()=>flags.model&&visit.shade;
function opalDefaultLight(body,time){
  if(body!==redSpot.id)return true;
  const frame=jupiterFrame(time);
  return dot(frame.sun,jupiterAim(redSpot,frame))>.32;
}
function setOpalSplit(percent){
  visit.split=round(clamp(percent,4,96));
  dirty=true;save();
}
function initOpalControls(){
  $('#opal-light').onclick=()=>{visit.shade=!visit.shade;dirty=true;save()};
  for(const layer of opalLayers)$('#opal-'+layer).onclick=()=>{
    haltFlight();setSpin(false);dismiss();
    visit.map=layer;dirty=true;save();
  };
  $('#opal-probe').onclick=()=>{
    visit.inspect=!visit.inspect;dirty=true;save();
  };
  const slider=$('#opal-range');
  slider.oninput=e=>{
    haltFlight();setSpin(false);
    setOpalSplit(+e.target.value);
  };
  slider.onpointerdown=()=>{visit.scrubbing=true};
  slider.onchange=slider.onblur=slider.onpointercancel=slider.onpointerup=slider.onlostpointercapture=()=>{
    if(visit.scrubbing){visit.scrubbing=false;dirty=true}
  };
}
function jupiterProbe(c){
  const frame=jupiterFrame(visit.time);
  const q=jupiterRay(globeView(c,frame,frame.sun),0,0);
  // The storm bookmark sits precisely on a row boundary. A rounded share
  // URL can otherwise put the probe in an adjacent bin at the same landmark.
  if(visit.body===redSpot.id&&abs(q.west-redSpot.west)<.001&&abs(q.lat-redSpot.lat)<.001)return redSpot;
  return q;
}
function opalReadout({west,lat}){
  const values=opalValues(opalMap.samples,west,lat);
  const coords=abs(lat).toFixed(1)+'° '+(lat<0?'S':'N')+' · '+(west>=359.95?0:west).toFixed(1)+'° W';
  const position=$('#opal-position');
  if(position.textContent!==coords)position.textContent=coords;
  $('#opal-bands').hidden=!values;
  const units=values?'I/F · nm':'No coverage';
  if($('#opal-units').textContent!==units)$('#opal-units').textContent=units;
  if(values)[631,502,395,889].forEach((nm,i)=>{
    const slot=$('#opal-'+nm),reading=(values[i]/1000).toFixed(3);
    if(slot.textContent!==reading)slot.textContent=reading;
  });
}
function jupiterHud(panel){
  const body=byId(visit.body)||jupiter;
  const ready=opalReady(),failed=opalMap.failed||jupiterRaster.failed;
  const moon=galileanBody(body.id),clock=jovianClock();
  const key=[body.id,flags.model,ready,!!failed].join('|');
  if(panel.view!==key){
    panel.view=key;
    const choices=$('#visit-destinations');
    choices.replaceChildren();
    for(const [target,name] of [[jupiter,'Jupiter'],[redSpot,'Red Spot'],[galileanSystem,'Moons'],[tripleTransit,'Transit']]){
      const button=document.createElement('button');
      button.textContent=name;button.title=target.name;
      button.setAttribute('aria-label','View '+target.name);
      button.setAttribute('aria-pressed',target===body||!!moon&&target===galileanSystem);
      button.disabled=target===redSpot&&!!failed;
      button.onclick=()=>openVisit(target.id);
      choices.append(button);
    }
    $('#orbit-note').hidden=true;
    $('#orbit-track').hidden=!clock;
    if(clock)$('#orbit-phase').setAttribute('aria-label',inTransit()?'Transit time':'Jupiter system time');
    $('#orbit-play').hidden=!!moon||!flags.model||!clock&&!ready;
    setVisitPlaying(visit.playing&&!$('#orbit-play').hidden);
    $('#opal-layers').hidden=!ready;
  }
  if(clock)jovianTimeHud();
  if(moon||clock)return satelliteHud(body,moon);
  const compare=ready&&visit.map==='compare',read=ready&&visit.inspect;
  $('#opal-light').setAttribute('aria-pressed',opalLighting());
  for(const value of opalLayers)$('#opal-'+value).setAttribute('aria-pressed',visit.map===value);
  $('#opal-probe').setAttribute('aria-pressed',read);
  $('#opal-divider').hidden=!compare;
  if(compare){
    const range=$('#opal-range');
    if(+range.value!==visit.split)range.value=visit.split;
    range.setAttribute('aria-valuetext',visit.split+'% toward the methane side');
  }
  $('#opal-readings').hidden=!read;
  const probe=ready&&jupiterProbe(getCam());
  const inferred=ready&&abs(probe.lat)>=opalEdge;
  if(read)opalReadout(probe);
  const caption=!ready?failed?'OPAL unavailable · Illustration':'Loading Hubble maps · Illustration':
    inferred?'Inferred from nearby latitudes':
    abs(probe.lat)>28?(visit.map==='methane'?'889 nm':'Hubble OPAL')+' · Inferred poles':
    visit.map==='methane'?'889 nm · High clouds appear bright':compare?'Drag the line to compare the maps':
    read?'Tap a cloud to center the probe':'Hubble OPAL · Enhanced color';
  if($('#opal-caption').textContent!==caption)$('#opal-caption').textContent=caption;
  const en=!ready?failed?'Map unavailable':'Loading maps':inferred?'Inferred poles':opalLighting()?'Simulated light':'Hubble OPAL';
  return {name:body.name,en,source:body===jupiter?'5.2 AU from Sun':'Jupiter',note:ready?'19 Jan 2015':'Illustration'};
}

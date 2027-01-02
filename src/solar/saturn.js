'use strict';
// Voyager 2 PPS, Delta Scorpii. Distances are measured from the planet's
// center in the ring plane. Status codes remain intact in the readout.
const saturn=byId('saturn');
const ringMin=72000,ringMax=142500,ringStep=5;
function ringReading(km){
  const data=window.PPS_SATURN;
  if(!data||!Number.isFinite(km)||km<ringMin||km>ringMax)return null;
  const i=3*round((km-ringMin)/ringStep);
  return [data[i]/1e4,data[i+1]/1e4,data[i+2]/1e4];
}
function ringZone(km){
  if(km<74491)return 'D ring';
  if(km<91975)return 'C ring';
  if(km<117570)return 'B ring';
  if(km<122050)return 'Cassini Division';
  if(km>=133423&&km<=133745)return 'Encke Gap';
  if(km>=136487&&km<=136522)return 'Keeler Gap';
  if(km<136770)return 'A ring';
  if(km>=139826&&km<=140612)return 'F ring';
  return 'Outer region';
}
const ringText=t=>t===99?'Opaque':t===-9?'Unconstrained':t.toFixed(4);
const ringOpacity=t=>t===99?1:1-exp(-max(t,0));
function ringTextureData(){
  // Area-weight the samples rather than dropping every few radial bins.
  // Red holds blocked light along the normal. Green and blue hold two
  // slant paths. The shader interpolates them and integrates over pixels.
  const w=4096,n=14101,values=new Float64Array(w*3);
  for(let k=0;k<n;k++){
    const i=3*k,t=window.PPS_SATURN[i]/1e4;
    const a=window.PPS_SATURN[i+1]===-90000?0:ringOpacity(t);
    const start=max(0,(k-.5)*w/(n-1)),end=min(w,(k+.5)*w/(n-1));
    for(let j=floor(start);j<end;j++){
      const weight=(min(end,j+1)-max(start,j));
      values[3*j]+=a*weight;
      values[3*j+1]+=(1-(1-a)**2.5)*weight;
      values[3*j+2]+=(1-(1-a)**8)*weight;
    }
  }
  const data=new Uint8Array(w*4);
  for(let j=0;j<w;j++){
    for(let i=0;i<3;i++)data[4*j+i]=round(values[3*j+i]*255);
    data[4*j+3]=255;
  }
  return {w,h:1,data};
}
const saturnFrame=(()=>{
  const sun=norm(mul(saturn.p,-1)),tilt=26.73*RAD;
  const axis=add(mul(sun,.72),cross([0,1,0],sun),sqrt(1-.72**2));
  const north=add([0,cos(tilt),0],axis,sin(tilt));
  const east=norm(cross(north,sun));
  return {front:cross(east,north),east,north,sun};
})();
function saturnPose(mode){
  const {front,east,north}=saturnFrame;
  const a=-.91,el=mode==='pole'?PI/2:mode==='edge'?0:.43;
  const forward=add(mul(front,cos(a)),east,sin(a));
  return globePose(add(mul(forward,cos(el)),north,sin(el)));
}

const ringMaps={gas:{id:'saturn'},bands:{id:'PPS',clamp:true}};
const saturnRaster={
  extent:saturnExtent,hardware:makeSaturnGPU,
  software:(view,layer,pixel)=>saturnSampler(view,ringMaps.gas.field,ringMaps.bands.field,pixel)
};
function loadRingProfile(){
  if(window.PPS_SATURN){
    if(!ringMaps.bands.field)ringMaps.bands.field=ringTextureData();
    return true;
  }
  if(!ringMaps.requested){
    const url=$('script[data-terrain*="/saturn/"]')?.dataset?.terrain;
    if(!url)return false;
    ringMaps.requested=true;
    let finish;
    ringMaps.pending=new Promise(resolve=>{finish=resolve});
    const script=document.createElement('script');
    script.src=url;
    script.fetchPriority='high';
    script.onload=script.onerror=()=>{
      ringMaps.failed=window.PPS_SATURN?.length!==42303;
      if(ringMaps.failed)window.PPS_SATURN=null;
      finish(!ringMaps.failed);
      script.remove();
      lastHud=-1;dirty=true;
    };
    document.head.append(script);
  }
  return false;
}
async function ringProfileRequest(){
  if(ringMaps.failed){
    ringMaps.failed=ringMaps.requested=false;
    ringMaps.pending=null;
  }
  if(!loadRingProfile()&&!await ringMaps.pending)throw Error('Voyager profile unavailable');
}
// The projected footprint of a circular ring along either screen axis is
// its radius times sqrt(1 − n²), where n is the axis component of the
// ring normal. Use the available space after reserving the controls.
function ringFrame(w,h,inspect,hidden=false){
  const pad=clamp(.03*w,24,60);
  if(hidden)return {left:.025*w,right:.975*w,top:.04*h,bottom:.96*h};
  if(h<=540)return {left:min(w*.58,266),right:w-62,top:62,bottom:h-120};
  if(w<=570){
    const short=h<=740;
    return {left:12,right:w-(short?50:12),top:short?inspect?252:181:inspect?338:211,
      bottom:h-(short?190:253)};
  }
  const foot=h<=700?81:clamp(.134*h,95,142);
  const bottom=h-foot-(w>=1150?88:78);
  if(w<950)return {left:pad+8,right:w-pad-55,top:inspect?min(bottom-123,268):169,bottom};
  const center=w/2+clamp((1470-w)*.265,0,126);
  const space=min(center-pad-297,w-pad-61-center,.324*w);
  return {left:center-space,right:center+space,top:clamp(.034*h,19,42)+56,bottom};
}
function fitRings(frame,view,mag){
  const envelope=i=>max(1,sqrt(max(0,1-view.north[i]**2))*ringMax/saturnRadius);
  const halfWidth=(frame.right-frame.left)/2,halfHeight=(frame.bottom-frame.top)/2;
  return max(20,min(halfWidth/envelope(0),halfHeight/envelope(1),halfHeight*.805))*.978*mag;
}
function drawSaturn(c,p){
  const power=fadeLog(detailPower(),1.65,17);
  if(!flags.model&&visitHost()===saturn){p.size=0;return true}
  if(p.size<11||!loadRingProfile()||saturnRaster.failed)return false;
  const view=globeView(c,saturnFrame,saturnFrame.sun);
  p.size=lerp(p.size,fitRings(ringFrame(W,H,!!visit.ring,immersive),view,visit.mag),power);
  ringMaps.gas.field||=window.bodyAtlas('saturn');
  view.probe=visit.ring&&flags.names&&!immersive?visit.ring/saturnRadius:0;
  try{paintGlobe(saturnRaster,p,view,'saturn',1)}
  catch{saturnRaster.failed=true;lastHud=-1;return false}
  return true;
}
function ringHit(x,y){
  if(visitHost()!==saturn||!flags.model||!ringMaps.bands.field||saturnRaster.failed)return 0;
  const p=hot.find(r=>r.o===saturn)?.p;
  if(!p?.size)return 0;
  const view=globeView(getCam(),saturnFrame,saturnFrame.sun);
  const pt=saturnRay(view,(x-p.x)/p.size,(p.y-y)/p.size);
  return pt.ring?round(pt.km/ringStep)*ringStep:0;
}
// Keep the interval fixed during a drag. A jump outside the interval
// recenters it, including at the inner and outer survey boundaries.
function ringWindow(center){
  if(!center)return [ringMin,ringMax];
  const start=clamp(center-1000,ringMin,ringMax-2000);
  return [start,start+2000];
}
function ringContains(center,km){
  const [a,b]=ringWindow(center);
  return a<=km&&km<=b;
}
function readRing(km){
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();showHover(null);
  visit.ring=km?clamp(round(km/ringStep)*ringStep,ringMin,ringMax):0;
  if(visit.band&&!ringContains(visit.band,visit.ring))visit.band=visit.ring;
  dirty=true;save();
}
function viewRings(id){
  haltFlight();stopMove();setSpin(false);dismiss();
  const target={...state,...saturnPose(id)};
  target.shift=mul(worldPosition(saturn),1/scaleAt(level));
  travel(target,level,1230);
}
function initRingControls(){
  $('#ring-dive').onclick=launchRings;
  $('#voyage-pick').onclick=launchRings;
  for(const id of ['oblique','edge','pole'])$('#ring-'+id).onclick=()=>viewRings(id);
  $('#ring-toggle').onclick=()=>readRing(visit.ring?0:119000);
  $('#ring-zoom').onclick=()=>{
    visit.band=visit.band?0:visit.ring||119000;
    readRing(visit.ring||119000);
  };
  $('#ring-range').oninput=e=>readRing(+e.target.value);
  for(const [id,km] of [['c',80000],['b',105000],['gap',119000],['a',128000],['encke',133570]]){
    $('#pick-'+id).onclick=()=>readRing(km);
  }
}
// Integrate over each column, also retaining the local peak. In the
// enlarged 2,000 km interval, a single measurement spans several pixels.
function ringBins(center,width){
  const [start,end]=ringWindow(center);
  const first=(start-ringMin)/ringStep,step=(end-start)/(width*ringStep);
  return Array.from({length:width},(_,x)=>{
    const lo=first+x*step,hi=lo+step;
    let peak=0,sum=0;
    for(let j=round(lo);j<=round(hi);j++){
      const weight=min(hi,j+.5)-max(lo,j-.5);
      if(weight<=0)continue;
      const value=ringOpacity(window.PPS_SATURN[j*3]/1e4);
      peak=max(peak,value);sum+=value*weight;
    }
    return {peak,mean:sum/step};
  });
}
function profileChart(){
  const canvas=$('#ring-chart'),ctx=canvas.getContext('2d');
  if(!ctx||canvas.band===visit.band||!window.PPS_SATURN)return;
  canvas.band=visit.band;
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  // Show a range of blocked fractions per screen column. The numeric
  // readout below keeps the original estimates and uncertainty limits.
  const gradient=ctx.createLinearGradient(0,0,w,0);
  gradient.addColorStop(0,'#9fbdec');gradient.addColorStop(.38,'#fff3c1');
  gradient.addColorStop(.67,'#e8b587');gradient.addColorStop(1,'#a2cce1');
  ctx.fillStyle=gradient;
  for(const [x,{peak,mean}] of ringBins(visit.band,w).entries()){
    ctx.globalAlpha=.48;ctx.fillRect(x,h,1,-h*peak);
    ctx.globalAlpha=.9;ctx.fillRect(x,h,1,-h*mean);
  }
  ctx.globalAlpha=1;
}
function saturnHud(panel){
  const ready=loadRingProfile(),dataOnly=!flags.model;
  const mode='saturn|'+dataOnly;
  if(panel.view!==mode){
    panel.view=mode;
    $('#orbit-track').hidden=$('#orbit-note').hidden=true;
    $('#ring-angles').hidden=dataOnly;
    $('#ring-toggle').hidden=dataOnly;
  }
  const inspect=dataOnly||!!visit.ring;
  const km=visit.ring||119000;
  const key=[mode,ready,ringMaps.failed,km,visit.band,inspect].join('|');
  if(panel.ringKey!==key){
    panel.ringKey=key;
    $('#ring-values').hidden=!ready||!inspect;
    const toggle=$('#ring-toggle');
    const status=$('#ring-status');
    status.hidden=ready||!dataOnly;
    if(!status.hidden)status.textContent=ringMaps.failed?'Profile unavailable. Reload to retry.':'Loading ring profile…';
    toggle.disabled=!ready;
    toggle.setAttribute('aria-expanded',inspect);
    toggle.textContent=ready?(inspect?'Hide profile':'Inspect rings'):(ringMaps.failed?'Profile unavailable':'Loading profile…');
    if(ready&&inspect){
      profileChart();
      const [t,lower,upper]=ringReading(km);
      const format=v=>v.toLocaleString('en-US')+' km';
      const zone=ringZone(km),r=format(km);
      const [start,end]=ringWindow(visit.band);
      const zoom=$('#ring-zoom');
      zoom.textContent=visit.band?'All rings':'Zoom plot';
      zoom.title=visit.band?'Show the full Voyager profile':'Expand 2,000 km around the selected sample';
      $('#ring-start').textContent=format(start);
      $('#ring-end').textContent=format(end);
      $('#ring-blocked').textContent=lower===-9?'Unknown':t===99?'Opaque':
        (100*ringOpacity(t)).toFixed(1)+'% blocked';
      const bounds=lower===-9?'Unconstrained':(lower===99?'Opaque':ringText(lower))+' to '+(upper===99?'unbounded':ringText(upper));
      $('#ring-feature').textContent=zone;
      $('#ring-km').textContent=r;
      $('#ring-depth').textContent=lower===-9?'Unconstrained':t===99?'Opaque':'τ '+ringText(t);
      $('#ring-limits').textContent='68% · '+bounds;
      $('#ring-range').min=start;
      $('#ring-range').max=end;
      $('#ring-range').value=km;
      $('#ring-range').setAttribute('aria-valuetext',zone+' · '+r+' · '+$('#ring-depth').textContent);
      $('#ring-line').style.left=100*(km-start)/(end-start)+'%';
    }
  }
  const status=ready?'Voyager 2 · PPS':ringMaps.failed?'Profile unavailable':'Loading profile';
  return {name:'Saturn',en:dataOnly?'Ring observations':'Simulated light',
    source:dataOnly?'5 km sampling':'9.58 AU from Sun',
    note:saturnRaster.failed&&!dataOnly?'Illustration':status};
}
function saturnDetails(){
  const section=document.createElement('section');
  section.innerHTML=$('#saturn-evidence').innerHTML;
  detail.append(section);
}

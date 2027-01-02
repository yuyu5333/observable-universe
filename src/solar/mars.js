'use strict';
// The first half of the MOLA transport grid holds low bytes of signed
// deltas. The other half holds high bytes. Each 1/8° row starts at zero.
const molaWidth=2880,molaHeight=1440;
function decodeMola(data,stride=4){
  const count=molaWidth*molaHeight;
  if(data.length!==2*count*stride)throw Error('Incomplete MOLA grid');
  const heights=new Int16Array(count);
  let low=0,high=0;
  for(let y=0,k=0;y<molaHeight;y++){
    let value=0;
    for(let x=0;x<molaWidth;x++,k++){
      const delta=data[k*stride]|data[(k+count)*stride]<<8;
      value+=(delta<<16)>>16;
      low=min(low,value);high=max(high,value);
      heights[k]=value;
    }
  }
  if(low!==-8135||high!==21159)throw Error('Invalid MOLA range');
  return heights;
}
function marsHeight(field,lon,lat){
  const col=floor((lon-360*floor(lon/360))*8)%molaWidth;
  const row=clamp(floor((90-lat)*8),0,molaHeight-1);
  return field[row*molaWidth+col];
}

// Keep the measured heights in meters for the cursor. The two extra
// texture channels hold bounded east and north slopes for relief lighting.
function marsSlopes(field,ppd=8,tile){
  const w=tile?.w||360*ppd,h=tile?.h||180*ppd,tex=new Uint8Array(w*h*4);
  const start=tile?(tile.row??(90-tile.north)*ppd):0;
  const dy=2*3389500*RAD/ppd;
  const pack=s=>round(128+127*s/(1+abs(s)));
  for(let j=0,k=0;j<h;j++){
    const dx=dy*max(.065,sin(PI*(j+start+.5)/(180*ppd)));
    const up=j===0?0:-w,down=j===h-1?0:w;
    for(let i=0;i<w;i++,k++){
      const e=field[i===w-1?(tile?k:k-w+1):k+1]-field[i===0?(tile?k:k+w-1):k-1];
      const n=field[k+up]-field[k+down];
      const a=field[k]+8192;
      tex[k*4]=pack(e*10/dx);
      tex[k*4+1]=pack(n*10/dy);
      tex[k*4+2]=a>>7;tex[k*4+3]=a&127;
    }
  }
  return tex;
}

const mars=byId('mars'),marsOverview={lon:261,lat:4};
const marsSites=[
  {id:'olympus-mons',name:'Olympus Mons',short:'Olympus',lon:226,lat:18.4,feature:4453,
    en:'Mars · Shield volcano',zoom:2.06,aliases:['Olympus','Volcano'],
    desc:'The broad flanks of Olympus Mons rise above the surrounding plains. Look for the steep rim around its base. The marker is the geographic center of the volcano. Its value can differ from the highest point.'},
  {id:'valles-marineris',name:'Valles Marineris',short:'Marineris',lon:300.8,lat:-13.74,feature:6288,
    en:'Mars · Canyon system',zoom:1.71,aliases:['Marineris','Canyons'],
    desc:'A network of chasms cuts across the equatorial highlands. Compare the elevation inside the troughs with the neighboring plateaus by dragging the surface under the crosshair.'},
  {id:'hellas-planitia',name:'Hellas Planitia',short:'Hellas',lon:70,lat:-42.66,feature:2432,
    en:'Mars · Impact basin',zoom:1.86,aliases:['Hellas','Impact basin'],
    desc:'This plain lies on the floor of a giant impact basin. Switch to Elevation to see the low basin in blue against the higher southern terrain.'}
];
function martianCoordinates({lat,lon}){
  return abs(lat).toFixed(2)+'° '+(lat<0?'S':'N')+' · '+lon.toFixed(2)+'° E';
}
for(const site of marsSites){
  Object.assign(site,{host:'mars',stage:0,kind:'Landform',metric:martianCoordinates(site)});
  catalog.push(site);
}
const marsSite=id=>marsSites.find(s=>s.id===id);
const marsTarget=id=>marsSite(id)||marsOverview;
const marsZoom=id=>marsSite(id)?.zoom||1;
// Illustrative season and prime meridian. The Sun direction uses the
// planet's position in the overview. One turn is one relative solar day.
const marsAxis=(()=>{
  const sun=norm(mul(mars.p,-1)),tilt=25*RAD;
  const axis=norm(add(mul(sun,-.42),cross([0,1,0],sun),.91));
  const north=add([0,cos(tilt),0],axis,sin(tilt));
  const east=norm(cross(north,sun)),midday=cross(east,north);
  return {north,sun,midday,east};
})();
function marsFrame(phase){
  const {north,sun,midday,east}=marsAxis;
  const a=TAU*phase-300*RAD;
  const front=add(mul(midday,cos(a)),east,sin(a));
  return {front,north,sun,east:cross(north,front)};
}
function marsPhase(id){
  const site=marsSite(id);
  return site?(1+(300-site.lon-43)/360)%1:0;
}
function marsPose(phase,id){
  return globePose(surfaceNormal(marsFrame(phase),marsTarget(id)));
}
function marsCoords(v,frame){
  const x=dot(v,frame.east),z=dot(v,frame.front);
  const lat=Math.atan2(dot(v,frame.north),hypot(x,z))/RAD;
  const lon=Math.atan2(x,z)/RAD;
  return {lon:(lon+360)%360,lat};
}
function marsProbe(c){
  const frame=marsFrame(visit.time),site=marsSite(visit.body);
  // The angle stored in a camera link is rounded. Snap within that
  // tolerance so an exact cell boundary reopens on the same side.
  if(site&&dot(c.back,surfaceNormal(frame,site))>1-1e-10)return site;
  return marsCoords(c.back,frame);
}

const marsMaps={
  base:{id:'viking',width:1024,height:512},
  topography:{id:'mola',width:molaWidth,height:2*molaHeight}
};
const marsLayers=['relief','viking','height'];
const marsLayer=()=>!flags.model&&visit.map==='relief'?'height':visit.map;
let marsVersion=0;
function loadMarsMaps(heightsOnly=false,imageOnly=false){
  for(const map of heightsOnly?[marsMaps.topography]:imageOnly?[marsMaps.base]:Object.values(marsMaps)){
    if(map.requested)continue;
    const img=$('#'+map.id);
    if(!img?.dataset?.map)continue;
    map.requested=true;img.decoding='async';
    function complete(){
      if(map.listeners)for(const handle of map.listeners.splice(0))handle();
      lastHud=-1;dirty=true;
    }
    img.onerror=()=>{map.failed=true;complete()};
    img.onload=()=>{
      if(img.naturalWidth!==map.width||img.naturalHeight!==map.height){img.onerror();return}
      if(map===marsMaps.base)map.image=img;
      else{
        // This PNG stores two byte planes of a numerical array. Decode it
        // at its native resolution, without scaling or color transforms.
        const canvas=document.createElement('canvas');
        canvas.width=map.width;canvas.height=map.height;
        try{
          const ctx=canvas.getContext('2d');
          ctx.drawImage(img,0,0);
          const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
          const values=decodeMola(pixels);
          map.field={w:molaWidth,h:molaHeight,data:marsSlopes(values)};
          map.heights=values;
        }catch{img.onerror();return}
        finally{canvas.width=canvas.height=1}
      }
      marsVersion++;complete();
    };
    img.src=img.dataset.map;
  }
}
const marsRaster={
  hardware:makeMarsGPU,
  software:(view,layer)=>marsSampler(view,layer,{
    topography:marsMaps.topography.field,base:globeField(marsMaps.base,true)
  })
};
function marsDisplay(){
  const {topography,base}=marsMaps,requested=marsLayer();
  if(requested==='viking')return base.image?'viking':null;
  if(requested==='height')return topography.field?flags.model?'height':'flat':null;
  if(topography.field&&base.image)return 'relief';
  return base.image?'viking':topography.field?'height':null;
}
function drawMars(c,p){
  const power=fadeLog(detailPower(),1.6,17);
  p.size=lerp(p.size,R*.768,power);
  if(p.size<12)return false;
  loadMarsMaps(false,journey.active&&journey.route==='mars');
  const layer=marsDisplay();
  if(!layer||marsRaster.failed)return false;
  const frame=marsFrame(visit.time);
  try{paintGlobe(marsRaster,p,globeView(c,frame,frame.sun),layer,marsVersion)}
  catch{
    marsRaster.failed=true;lastHud=-1;return false;
  }
  if(flags.names&&!immersive&&power>.25){
    // The altimeter always samples the central surface normal of the
    // disk, even after a pan. Small outlines keep the terrain visible.
    pen.save();
    pen.globalAlpha=power;
    planetReticle(p);
    pen.restore();
  }
  return true;
}
// Rotate a picked surface point under the altimeter without leaving the
// local view. Preserve the phase, display scale and chosen map.
function centerMars(x,y){
  const p=hot.find(r=>r.o===mars)?.p;
  if(!p||marsRaster.failed||!marsDisplay())return false;
  const v=globeRay(getCam(),(x-p.x)/p.size,(p.y-y)/p.size);
  if(!v)return false;
  visit.body='mars';setVisitPlaying(false);dismiss();showHover(null);
  travel({...state,...globePose(v)},level,640);
  return true;
}
function marsDetails(o){
  const section=document.createElement('section');
  const terrain=o.host==='mars';
  section.innerHTML=(terrain?'<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://planetarynames.wr.usgs.gov/Feature/'+o.feature+'">USGS · Feature center ↗</a>':'')+
    $('#mars-evidence').innerHTML;
  detail.append(section);
}

function initMarsControls(){
  const stops=marsScale.map(([h,r,g,b])=>'rgb('+r+','+g+','+b+') '+(h+8.2)/29.4*100+'%');
  $('#mars-ramp').style.background='linear-gradient(to right,'+stops.join(',')+')';
  for(const layer of marsLayers)$('#mars-'+layer).onclick=()=>{
    // Freeze the clock for comparison without cancelling the move to a site.
    haltFlight();setSpin(false);dismiss();
    visit.map=layer;lastHud=-1;dirty=true;save();
  };
}
function marsHud(panel){
  const layer=marsLayer(),display=marsRaster.failed?null:marsDisplay();
  const body=marsSite(visit.body)||mars,playing=layer==='relief';
  const key=[body.id,layer,flags.model].join('|');
  if(panel.view!==key){
    panel.view=key;
    const choices=$('#visit-destinations');
    choices.replaceChildren();
    for(const o of [mars,...marsSites]){
      const button=document.createElement('button');
      button.textContent=o.short||o.name;
      button.title=o.name;
      button.setAttribute('aria-label','View '+o.name);
      button.setAttribute('aria-pressed',o===body);
      button.onclick=()=>openVisit(o.id);
      choices.append(button);
    }
    $('#orbit-track').hidden=$('#orbit-note').hidden=true;
    $('#orbit-play').hidden=!playing;
    $('#mars-relief').hidden=!flags.model;
    for(const value of marsLayers)$('#mars-'+value).setAttribute('aria-pressed',layer===value);
    setVisitPlaying(visit.playing&&playing);
  }
  const {heights,failed}=marsMaps.topography;
  const coords=marsProbe(getCam());
  const h=heights&&marsHeight(heights,coords.lon,coords.lat);
  const reading=heights?(h>0?'+':'')+h.toLocaleString('en-US')+' m':failed?'No grid':'Loading…';
  const summary=martianCoordinates(coords);
  const probe=$('#mars-position'),elevation=$('#mars-value');
  if(probe.textContent!==summary)probe.textContent=summary;
  if(elevation.textContent!==reading)elevation.textContent=reading;
  const ramp=$('#mars-scale');
  ramp.hidden=display!=='height'&&display!=='flat';
  if(!ramp.hidden)$('#mars-pin').style.left=clamp((h+8200)/29400)*100+'%';
  const unavailable=marsRaster.failed||layer!=='height'&&marsMaps.base.failed||layer!=='viking'&&failed;
  const source=body===mars?'1.52 AU from Sun':'Mars';
  const label=(en,note)=>({name:body.name,en,source,note});
  if(!display)return label(unavailable?'Map unavailable':'Loading maps','Illustration');
  if(display==='viking')return label('Viking · Colorized',layer==='viking'?'MDIM 2.1':failed?'No elevation grid':'Loading relief');
  if(display==='height'||display==='flat')return label('MOLA · Elevation',layer==='height'?'Derived grid':unavailable?'No Viking map':'Loading color');
  return label('Simulated light','Viking + MOLA');
}

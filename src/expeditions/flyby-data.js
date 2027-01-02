'use strict';
// The transit and flyby use the same IAU_PHOBOS axes. Radii are in
// meters, not elevations above a reference ellipsoid.
function decodePhobosRadius(bytes){
  const field=readMoonRegion(bytes,720,361,1);
  for(const n of field)if(n<7900||n>14000)throw Error('Invalid Phobos radius');
  return field;
}
function phobosDistance(field,lon,lat){
  const u=lon/RAD*2+360,x=floor(u),i=(x%720+720)%720;
  const v=clamp(180-2*lat/RAD,0,360),j=min(359,floor(v));
  const row=l=>lerp(field[l*720+i],field[l*720+(i+1)%720],u-x);
  return lerp(row(j),row(j+1),v-j)*.001;
}
// The mosaic includes shadows from different orbits. Remove most of
// its broad lighting in the physical view, keeping the unmodified mean
// brightness field separate for inspection. Missing values are neutral.
function phobosContrast(data){
  const w=1440,h=720,n=w*h;
  if(data.length!==n)throw Error('Incomplete Phobos brightness grid');
  const out=new Uint8Array(n);
  const blur=new Float32Array(n),weight=new Float32Array(n);
  for(let y=0;y<h;y++){
    let sum=0,count=0;
    for(let x=-8;x<w;x++){
      const a=data[y*w+(x+8)%w];
      if(a){sum+=a;count++}
      if(x<0)continue;
      if(count){blur[y*w+x]=sum;weight[y*w+x]=count}
      const b=data[y*w+(x+w-8)%w];
      if(b){sum-=b;count--}
    }
  }
  for(let x=0;x<w;x++){
    let sum=0,count=0;
    for(let y=-8;y<h;y++){
      if(y+8<h){const k=(y+8)*w+x;sum+=blur[k];count+=weight[k]}
      if(y<0)continue;
      const i=y*w+x,v=data[i];
      const average=count?sum/count:v;
      const angular=clamp(min(y,h-1-y)/12);
      const detail=(v-average)*145/max(47,average)+(average-109)*.23;
      out[i]=v?round(128+clamp(detail,-78,80)*angular):128;
      if(y>=8){sum-=blur[i-8*w];count-=weight[i-8*w]}
    }
  }
  return out;
}
const phobosSurvey={};
function loadFlybyGrid(){
  if(phobosSurvey.radii)return Promise.resolve(phobosSurvey.radii);
  if(phobosSurvey.pending)return phobosSurvey.pending;
  const url=$('#field-phobos-radius')?.dataset?.map;
  if(!url)return Promise.reject(Error('Shape unavailable'));
  return phobosSurvey.pending=readSurfacePNG(url,decodePhobosRadius)
    .then(data=>phobosSurvey.radii=data)
    .finally(()=>phobosSurvey.pending=null);
}
function loadPhobosImage(){
  if(phobosSurvey.brightness||phobosSurvey.loading)return;
  const url=$('#field-phobos-hrsc')?.dataset?.map;
  if(!url)return;
  const image=new Image();
  phobosSurvey.loading=true;
  const finish=()=>{
    phobosSurvey.loading=false;dirty=true;
    if(journey.study)phobosStudyStatus();
    if(journey.active&&journey.route==='mars'&&journey.chapter)updateJourneyCaption();
  };
  image.onload=()=>{
    try{
      if(image.naturalWidth!==1440||image.naturalHeight!==720)return;
      const field=moonImageChannel(image);
      phobosSurvey.contrast=phobosContrast(field);
      phobosSurvey.brightness=field;
    }catch{/* Keep the shape model with a uniform surface. */}
    finally{finish()}
  };
  image.onerror=finish;
  image.decoding='async';image.src=url;
}

async function flybyTerrain(){
  try{return await loadApproach('jezero-rings-flight')}
  catch{
    // Standalone builds already contain the three full grids. They
    // also cover a missing or damaged arrival file in the web version.
    await Promise.all([jezeroTiles[0],jezeroBasin,marsWindows[0]].map(loadSurfaceTile));
    return null;
  }
}
async function prepareFlybyData(h){
  const at=clamp(Number(h?.get('t'))||0,0,67);
  const surface=flybyTerrain();
  // A low-resolution MOLA field covers the orbital view. Viking and
  // HRSC can arrive while the camera is traveling.
  const overview=loadSurfaceTile(marsPreview).catch(()=>null);
  const shape=loadFlybyGrid();
  if(at>=22.4&&at<=42)loadPhobosImage();
  const [patch]=await Promise.all([surface,overview,shape]);
  return patch;
}

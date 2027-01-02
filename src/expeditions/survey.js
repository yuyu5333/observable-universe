'use strict';
// Transport uses the same signed predictor as the lunar regions. These
// Mars grids are independent of the lunar cache and requested on demand.
const surfaceRegions=new Map(),pendingSurfaceRegions=new Map();
function unpackPlanetHeight(bytes,tile){
  const a=readMoonRegion(bytes,tile.w,tile.h,1);
  const low=tile.step?-12000:-9000,high=tile.step?28000:22000;
  for(const v of a)if((v<low||v>high)&&!(v===-32768&&tile.step===16))throw Error('Invalid topography');
  return a;
}
function readSurfaceGrid(field,w,h,x,y,backup){
  if(x<0||y<0||x>=w||y>=h)return null;
  const u=clamp(x-.5,0,w-1),v=clamp(y-.5,0,h-1);
  const i=min(w-2,floor(u)),j=min(h-2,floor(v)),k=j*w+i;
  const a=field[k],b=field[k+1],c=field[k+w],d=field[k+w+1];
  const low=min(a,b,c,d);
  if(low===-32768)return null;
  if(low===-32767){
    if(!backup)return null;
    const {wide,stride}=backup;
    return readSurfaceGrid(wide,w/stride,h/stride,min(w/stride,u/stride+.5),min(h/stride,v/stride+.5));
  }
  return lerp(lerp(a,b,u-i),lerp(c,d,u-i),v-j);
}
function surfaceFile(tile){
  return tile.ppd?tile.id:(tile.step?'jezero-':'meg128-')+tile.id;
}
function keepSurfaceTile(tile,field){
  const key=surfaceFile(tile);
  surfaceRegions.delete(key);surfaceRegions.set(key,field);
  // A traverse may use many one-meter windows. Keep at most three in
  // the shared cache. Active walks retain their own references.
  const swaths=[...surfaceRegions.keys()].filter(k=>k.startsWith('mola8-'));
  if(swaths.length>4)surfaceRegions.delete(swaths[0]);
  let high=0;
  for(const k of surfaceRegions.keys())if(/^jezero-\d+$/.test(k))high++;
  if(high>3)for(const k of surfaceRegions.keys())if(/^jezero-\d+$/.test(k)){surfaceRegions.delete(k);break}
  return field;
}
function loadSurfaceTile(tile){
  const key=surfaceFile(tile);
  if(surfaceRegions.has(key))return Promise.resolve(keepSurfaceTile(tile,surfaceRegions.get(key)));
  if(pendingSurfaceRegions.has(key))return pendingSurfaceRegions.get(key);
  const url=$('#field-'+key)?.dataset?.map;
  if(!url)return Promise.reject(Error('Missing map'));
  const request=readSurfacePNG(url,bytes=>keepSurfaceTile(tile,unpackPlanetHeight(bytes,tile)))
    .finally(()=>pendingSurfaceRegions.delete(key));
  pendingSurfaceRegions.set(key,request);
  return request;
}
function readSurfacePNG(url,decode){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.decoding='async';img.fetchPriority='high';
    img.onload=()=>{
      try{
        if(img.naturalWidth!==1024||img.naturalHeight>1024)throw Error('Incorrect survey dimensions');
        resolve(decode(moonImageChannel(img)));
      }catch(e){reject(e)}
    };
    img.onerror=()=>reject(Error('Map unavailable'));
    img.src=url;
  });
}
function loadMarsTraverse(){
  if(typeof jezeroRoute!=='undefined')return Promise.resolve(jezeroRoute);
  if(pendingSurfaceRegions.has('traverse'))return pendingSurfaceRegions.get('traverse');
  const url=$('script[data-terrain*="/mars/traverse.js"]')?.dataset?.terrain;
  if(!url)return Promise.reject(Error('Missing traverse path'));
  const request=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.onload=tag.onerror=()=>{
      tag.remove();
      if(typeof jezeroRoute!=='undefined')resolve(jezeroRoute);
      else reject(Error('Traverse unavailable'));
    };
    tag.src=url;tag.fetchPriority='high';document.head.append(tag);
  }).finally(()=>pendingSurfaceRegions.delete('traverse'));
  pendingSurfaceRegions.set('traverse',request);
  return request;
}

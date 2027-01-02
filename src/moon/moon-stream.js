'use strict';
// The first flight uses a small whole-Moon background and the original
// landing surveys. Exact 16/degree sectors fill the same address space
// as they arrive. Geographical coordinates and camera state never change.
function moonOverviewURL(){
  return $('script[data-terrain*="/walk/overview.js"]')?.dataset?.terrain;
}
function moonLocalLaunch(s){
  return !!(s.ground?.field&&!s.world?.outside&&(window.LUNAR_OVERVIEW||moonOverviewURL()));
}
function moonStreaming(){
  const active=moonField.progressive;
  return active&&active.grid===moonField.grid?active:null;
}
function readMoonOverview(){
  if(window.LUNAR_OVERVIEW)return Promise.resolve(window.LUNAR_OVERVIEW);
  const url=moonOverviewURL();
  if(!url)return Promise.reject();
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.onload=tag.onerror=()=>{tag.remove();if(window.LUNAR_OVERVIEW)resolve(window.LUNAR_OVERVIEW);else reject()};
    tag.fetchPriority='high';tag.src=url;document.head.append(tag);
  });
}
function expandMoonOverview(file){
  try{return moonOverviewGrid(file)}
  catch(error){
    if(window.LUNAR_OVERVIEW===file)delete window.LUNAR_OVERVIEW;
    throw error;
  }
}
function moonRegionChanged(state,x,y,w,h){
  state.changes.push({x,y,w,h});
  moonField.revision=(moonField.revision||0)+1;
  if(y===0||y+h===2880)moonField.poleGrid=null;
  dirty=true;lastHud=-1;
}
// Feather only the still-coarse cells on the far side of a patch. Native
// samples (including adjacent or overlapping surveys) stay bit-exact.
function exactMoonCell(state,x,y){
  if(state.caps?.has(moonPolarBand(y)))return true;
  if(state.native.has(floor(x/lolaSide)+floor(y/lolaSide)*lolaAcross))return true;
  for(const r of state.regions.values()){
    if(y>=r.y&&y<r.y+r.n&&(x-r.x+5760)%5760<r.n)return true;
  }
  return false;
}
function moonLongitudeRadius(lat,radius){
  return abs(lat)+radius>=90?180:Math.asin(clamp(sin(radius*RAD)/cos(lat*RAD)))/RAD;
}
// Intersect a spherical cap with a non-wrapping rectangle on the DEM.
// Include the neighboring half-cells used by bilinear interpolation.
function moonRectNear(p,radius,rect){
  const v=(90-p.lat)*16,u=(180+p.lon)*16;
  if(abs(v-rect.y-rect.h/2)>radius*16+rect.h/2+1)return false;
  const center=rect.x+rect.w/2,d=abs(u-center);
  return min(d,5760-d)<=16*moonLongitudeRadius(p.lat,radius)+rect.w/2+1;
}
function moonPatchNear(state,from,point,radius){
  for(let i=from;i<state.changes.length;i++)if(moonRectNear(point,radius,state.changes[i]))return true;
  return false;
}
function moonRefreshGround(state,from){
  const s=visit.walk;
  if(!s||s.reel)return;
  // A paused flyover won't tick when a sector finishes loading. Refit
  // its lens at the saved bearing without advancing along the path.
  if(s.flight?.mode==='survey'){
    const f=s.flight,point=s.world.point;
    const lens=moonSurveyLens(f.sweep,point);
    f.height=lens.height;s.tilt=lens.tilt;
    return;
  }
  if(!s.wild)return;
  if(state&&!moonPatchNear(state,from,s.world.origin,5.5))return;
  // Survey data can arrive above the surface renderer's altitude range.
  // Discard every ring now so descent cannot stitch old heights to new ones.
  s.ground=moonTerrain(s.world.origin);
  s.mesh=s.softwareGround=null;
  if(!moonAirspace(s))moonFootMesh(s);
}
function placeMoonPatch(state,source,n,x,y){
  const ox=(x+5760)%5760,g=state.grid;
  for(let j=0;j<n;j++)moonWriteRow(g,ox,y+j,source,n*j,n);
  const margin=10,top=max(0,y-margin),bottom=min(2880,y+n+margin);
  for(let row=top;row<bottom;row++){
    const j=row-y,sy=clamp(j,0,n-1);
    for(let i=-margin;i<n+margin;i++){
      if(j===sy&&i===0)i=n;
      const col=(ox+i+5760)%5760;
      if(exactMoonCell(state,col,row))continue;
      const sx=clamp(i,0,n-1),a=smooth(max(abs(sx-i),abs(sy-j))/(margin+1));
      moonFadeCell(g,col,row,source[sy*n+sx],a);
    }
  }
  const left=(ox+5760-margin)%5760,width=n+2*margin,part=min(5760-left,width);
  const from=state.changes.length;
  moonRegionChanged(state,left,top,part,bottom-top);
  if(part<width)moonRegionChanged(state,0,top,width-part,bottom-top);
  moonRefreshGround(state,from);
}
function stitchMoonSite(key,field,n=512){
  const state=moonStreaming();
  if(!state||!field||state.regions.has(key))return;
  state.regions.set(key,{x:field.x,y:field.y,n});
  placeMoonPatch(state,field.grid,n,field.x,field.y);
}
function stitchSkyWindows(){
  if(riseAssets.orbit)stitchMoonSite('orbit',{grid:riseAssets.orbit,x:4160,y:1104},1152);
  if(riseAssets.crisium)stitchMoonSite('crisium',{grid:riseAssets.crisium,x:3776,y:1040},192);
}
function moonTileReady(state,id){
  return typeof id==='number'?state.native.has(id):!!state.caps?.has(id);
}
function moonPolarBand(row){
  return row<80?'north':row>=2800?'south':null;
}
function placeMoonCap(state,source,id){
  const north=id==='north',y=north?0:2800,g=state.grid;
  (state.caps??=new Set()).add(id);
  const from=state.changes.length;
  for(let j=0;j<80;j++)moonWriteRow(g,0,y+j,source,j*5760,5760);
  // As with the ordinary sectors, feather only still-coarse cells
  // beyond the boundary. No special cut is needed at the date line.
  const row=north?79:0;
  for(let d=1;d<=10;d++){
    const j=y+row+(north?d:-d),a=smooth(d/11);
    for(let x=0;x<5760;x++){
      if(!exactMoonCell(state,x,j))moonFadeCell(g,x,j,source[row*5760+x],a);
    }
  }
  moonRegionChanged(state,0,north?0:y-10,5760,90);
  moonRefreshGround(state,from);
}
function useMoonTile(state,i){
  const tile=moonField.tiles[i];
  if(!tile||moonTileReady(state,i)||moonStreaming()!==state)return;
  if(typeof i==='string')placeMoonCap(state,tile,i);
  else{
    placeMoonPatch(state,tile,lolaSide,(i%lolaAcross)*lolaSide,floor(i/lolaAcross)*lolaSide);
    state.native.add(i);
  }
  moonField.tiles[i]=null;
}
function streamMoonTile(i){
  const state=moonStreaming();
  if(!state||moonTileReady(state,i))return Promise.resolve(true);
  if(state.work.has(i))return state.work.get(i);
  const promise=requestLolaTile(i).then(()=>{
    useMoonTile(state,i);
    return moonTileReady(state,i);
  },()=>{
    state.retry.set(i,performance.now()+15000);
    return false;
  }).finally(()=>{
    state.work.delete(i);
    pumpMoonRegions(state);
  });
  state.work.set(i,promise);
  return promise;
}
function moonSector(p){
  return ((floor((p.lon+180)/30)+lolaAcross)%lolaAcross)+min(lolaDown-1,floor((90-p.lat)/30))*lolaAcross;
}
function localMoonCoverage(state,p,pad=0){
  const x=(p.lon+180)*16-.5,y=(90-p.lat)*16-.5;
  if(state.caps?.has(moonPolarBand(y))&&(y<=79-pad||y>=2800+pad))return true;
  for(const region of state.regions.values()){
    const dx=(x-region.x+5760)%5760,dy=y-region.y;
    if(dx>=pad&&dx<region.n-1-pad&&dy>=pad&&dy<region.n-1-pad)return true;
  }
  return false;
}
function moonNativeAt(p){
  const state=moonStreaming();
  return !state||state.native.has(moonSector(p))||localMoonCoverage(state,p);
}
// An observer near a seam can see terrain from both sides. For a polar
// footprint, include every intersecting longitude in the same row.
function moonBorderSectors(p,radius=2.25){
  const first=moonSector(p),out=[first];
  const half=moonLongitudeRadius(p.lat,radius);
  const x=(p.lon+180)/30,y=(90-p.lat)/30;
  const j0=max(0,floor(y-radius/30)),j1=min(lolaDown-1,floor(y+radius/30));
  for(let j=j0;j<=j1;j++){
    for(let i=floor(x-half/30);i<=floor(x+half/30);i++){
      const id=j*lolaAcross+(i+lolaAcross)%lolaAcross;
      if(!out.includes(id))out.push(id);
    }
  }
  return out;
}
function pumpMoonRegions(state){
  if(!state.wanted||moonStreaming()!==state)return;
  for(const id of state.wanted){
    if(state.work.size>=2)break;
    if(!moonTileReady(state,id)&&!state.work.has(id)&&(state.retry.get(id)||0)<=performance.now())streamMoonTile(id);
  }
}
function requestMoonRegion(p,force=false){
  const state=moonStreaming();
  if(!state||state.native.size===lolaCount||!p)return;
  // A 2.25° footprint near the pole crosses all twelve meridians.
  // One 5° band contains the same samples at a fraction of the cost.
  const key=abs(p.lat)>=87.5?(p.lat>0?'north':'south'):null;
  if(key&&$('#moon-cap-'+key)?.dataset?.map)state.wanted=[key];
  else if(!force&&localMoonCoverage(state,p,38)){state.wanted=[];return}
  else state.wanted=moonBorderSectors(p);
  pumpMoonRegions(state);
}
function moonNearbySurvey(p){
  const {near,distance}=moonNearest(p);
  return distance<moonSiteFrame?lunarSites[near]:null;
}
function watchMoonSurvey(site,retry=false){
  if(!site||readWalkGrid(site))return true;
  if(site.surveyPending||site.surveyFailed&&!retry)return false;
  site.surveyFailed=false;site.surveyPending=true;
  const end=()=>{
    site.surveyPending=false;site.surveyFailed=!readWalkGrid(site);
    const s=visit.walk;
    if(s?.world){
      s.world.chartKey=null;
      if(!s.reel&&s.wild&&!s.flight&&!site.surveyFailed&&moonNearbySurvey(s.world.point)===site){
        moonPlace(s,s.world.point);walkBound(s);moonUpdateSite(s);
      }
    }
    dirty=true;
  };
  loadLunarSurvey(site).then(end,end);
  return false;
}
function moonTileTracking(s){
  const p=s.world.point,f=s.flight,{near,distance}=s.world;
  if(distance<85000){
    const site=lunarSites[near];
    if(!readWalkGrid(site))watchMoonSurvey(site);
    if(!moonAirspace(s)||f.height<120000){
      if(!site.relief&&!site.failed)lunarHeights(site);
      if(!site.failed)return;
    }
  }
  requestMoonRegion(p,!!(f&&f.height>175000));
}
function moonFollowRegion(s){
  const state=moonStreaming();
  if(!state||s.reel||s.info==='moon')return;
  const f=s.flight;
  if(f?.mode==='route'){
    if(f.site>=0)stitchMoonSite(lunarSites[f.site],lunarHeights(lunarSites[f.site]));
    else requestMoonRegion(f.leg.q);
  }
  if(!f||f.height<175000||f.mode==='free')moonTileTracking(s);
}
async function prepareMoonStream(){
  const data=await readMoonOverview();
  const grid=moonField.grid=expandMoonOverview(data);
  const state=moonField.progressive={grid,native:new Set(),regions:new Map(),changes:[],work:new Map(),retry:new Map()};
  for(const site of lunarSites)if(site.relief)stitchMoonSite(site,site.relief);
  stitchSkyWindows();
  for(let i=0;i<lolaCount;i++)if(moonField.tiles[i])useMoonTile(state,i);
  const s=visit.walk;
  if(s?.world)moonFollowRegion(s);
  return true;
}
function moonDetailNote(q){
  const layer=moonActiveInset();
  if(layer&&moonInsetAt(q)===layer.def){
    const label=layer.def.pole?'LOLA · 80 m grid':'SLDEM2015 · '+(layer.def.ppd||256)+'/°';
    return label+' · Simulated flight';
  }
  const state=moonStreaming();
  if(!state||state.native.size===lolaCount)return 'LOLA elevation · 1.9 km at the equator · Simulated flight';
  return 'LOLA overview · 15 km to 1.9 km · Simulated flight';
}
function moonDownloadAll(state){
  if(state.all)return state.all;
  state.canceled=false;state.interrupted=false;dirty=true;
  const remaining=Array.from({length:lolaCount},(_,i)=>i).filter(i=>!state.native.has(i));
  const next=async()=>{
    while(!state.canceled&&remaining.length){
      if(state.work.size>=2){await Promise.race(state.work.values());continue}
      const ok=await streamMoonTile(remaining.shift());
      if(!ok){state.interrupted=true;state.canceled=true}
    }
  };
  return state.all=Promise.all([next(),next()]).finally(()=>{state.all=null;dirty=true});
}
function moonResolutionButton(){
  const button=$('#moon-detail-load'),s=moonStreaming(),n=s?.native.size||0;
  button.hidden=!s||n===lolaCount;
  if(button.hidden)return;
  button.disabled=!!s.all&&s.canceled;
  if(s.amount?.n!==n){
    let bytes=0;
    for(let i=0;i<lolaCount;i++)if(!s.native.has(i))bytes+=+$('#moon-grid-'+i)?.dataset?.bytes||0;
    const mb=bytes/1e6;
    s.amount={n,label:mb>=1?Math.ceil(mb)+' MB':Math.ceil(bytes/1000)+' KB'};
  }
  const text=s.all?(s.canceled?'Pausing…':'Pause · '+n+'/'+lolaCount):
    (s.interrupted?'Retry':s.canceled?'Resume':'All sectors')+' · '+s.amount.label;
  if(button.textContent!==text)button.textContent=text;
  button.title=s.all?'Finish the active tiles and pause':'Download the remaining global LOLA sectors at 16 samples per degree';
}
// The GPU retains one copy of the elevation field. The staging array
// is reused for strips and dirty patches rather than duplicating the grid.
let moonTransferBytes;
function transferMoonRect(gl,g,stride,x,y,w,h){
  const limit=1024*1024,rows=max(1,floor(limit/(2*w)));
  const bytes=moonTransferBytes??=new Uint8Array(limit);
  const align=gl.getParameter(gl.UNPACK_ALIGNMENT);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  try{
    for(let j=y;j<y+h;j+=rows){
      const n=min(rows,y+h-j);
      for(let row=0,k=0;row<n;row++)for(let i=(j+row)*stride+x,end=i+w;i<end;i++){
        const v=g[i];
        bytes[k++]=v&255;bytes[k++]=(v+32768)>>8;
      }
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,j,w,n,gl.RG,gl.UNSIGNED_BYTE,bytes.subarray(0,2*w*n));
    }
  }finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,align)}
}
function uploadMoonGrid(gl,g,w,h){
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,w,h,0,gl.RG,gl.UNSIGNED_BYTE,null);
  transferMoonRect(gl,g,w,0,0,w,h);
}
function moonLoadingLabel(){
  return window.LUNAR_OVERVIEW||moonOverviewURL()?'Loading flight map…':'Loading terrain · '+moonField.ready+' / '+lolaCount;
}

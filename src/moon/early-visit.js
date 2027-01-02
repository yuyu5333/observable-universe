'use strict';
// Start the first survey and any required landing modules while
// the cameras are downloading. Only use existing paths from the document, never the
// fragment as a URL. The offline build already has every grid.
function lunarFlightSite(h){
  const key=h?.get('site');
  return ['change-4','change-6','blue-ghost'].includes(key)?key:'apollo-11';
}
function lunarCoordinates(h){
  const v=h?.get('at')?.split(',');
  if(v?.length!==2||v.some(e=>!e.trim()||!Number.isFinite(+e))||Math.abs(v[0])>90||Math.abs(v[1])>180)return null;
  return v.map(Number);
}
function lunarDropLink(h){
  return (h.get('visit')==='moon'||!h.has('visit')&&h.get('near')==='earth'&&h.get('body')==='moon')&&
    (h.get('descent')==='1'||h.get('start')==='ground'||h.get('view')==='surface')&&!!lunarCoordinates(h);
}
function earlyLunarAsset(h){
  if(h.get('flight')==='moon'&&earlyLandingFlight(h))return lunarFlightSite(h);
  const id=h.get('visit'),view=h.get('view'),body=id||h.get('body');
  if(h.has('m31')||h.has('id')||!id&&h.get('near')!=='earth')return;
  if(!/^0[01]{3}$/.test(h.get('layers'))){
    if(lunarDropLink(h))return 'overview';
    if(id==='earthrise')return 'rise-preview';
    if(id==='lunar-eclipse')return 'rise-crisium';
    if(id==='yutu-2')return 'change-4';
    if(id==='moonwalk'||view==='surface'&&id==='moon')return 'apollo-11';
    if(view==='surface'&&['apollo-11','change-4','change-6','blue-ghost'].includes(body))return body;
  }
  if(body==='moon'&&view!=='surface')return 'lroc';
}
// The opening Perseverance stop is included in the landing module.
// Only later stops need the complete route before we can place the rover.
function laterStop(h){
  const sol=Number(h?.get('sol'));
  return Number.isFinite(sol)&&sol>13;
}
function navcamLink(h){
  if(!h||['transit','tube','sortie','descent','pass','m31','id','agl','site'].some(k=>h.has(k))||
    /^0[01]{3}$/.test(h.get('layers')))return false;
  const id=h.get('visit');
  return id==='navcam'||h.has('navcam')&&(['jezero','perseverance','mars'].includes(id)||
    !id&&h.get('near')==='mars'&&h.get('view')==='surface');
}
function earlyMarsTiles(h){
  // Shared photos keep the walker's location. Use the compact local
  // survey only when the terrain origin is the same Sol 13 stop.
  if(navcamLink(h)&&h.get('at')==='18.44462715,77.45088572'&&!h.has('origin')&&!laterStop(h)){
    const walk=h.get('walk')?.split(',').map(Number);
    if(walk?.length===7&&Math.hypot(walk[0],walk[1])<32)return ['jezero-rings-flight'];
  }
  const id=h.get('visit')==='navcam'?'jezero':h.get('visit');
  if(!/^0[01]{3}$/.test(h.get('layers'))&&!h.has('m31')&&!h.has('id')&&
    (id==='phobos-transit'||h.get('transit')==='phobos'&&(id==='mars'||!id&&h.get('near')==='mars')))
    return ['jezero-4','jezero-rings-4'];
  if(!['jezero','perseverance','ingenuity','three-forks'].includes(id)||
    /^0[01]{3}$/.test(h.get('layers'))||
    ['m31','id','pass','site','at','origin','walk'].some(k=>h.has(k)))return [];
  if((id==='three-forks'||h.has('tube'))&&!h.has('sortie'))return ['jezero-7','jezero-rings-7'];
  const first=id==='ingenuity'||h.has('sortie')?Number(h.get('sortie'))<=1:!laterStop(h);
  // During a guided descent only the disk is visible at first. Keep
  // the one-meter grid ready in case the visitor skips the flight.
  if(id==='jezero'&&first&&h.get('descent')==='1'&&h.get('reverse')!=='1'&&
      !['sortie','camera','agl','transit'].some(k=>h.has(k))&&Number(h.get('t'))<=5)
    return ['jezero-rings-flight','mola1-world'];
  if(first&&id!=='ingenuity'&&h.get('descent')!=='1'&&!h.has('sortie'))return ['jezero-rings-flight'];
  return first?['jezero-0','jezero-rings']:['jezero-basin','meg128-jezero'];
}
// Use one route for Search, bookmarks and the early loading hints.
function visitParams(hash=location.hash){
  const h=new URLSearchParams(hash.slice(1));
  if(h.get('visit')==='phobos'&&!['m31','id','v','flight','course','near'].some(k=>h.has(k))){
    h.delete('visit');h.set('flight','mars');h.set('t','37.65');
    if(!h.get('phobos'))h.set('phobos','1');
  }
  return h;
}
function savedFlyby(h){
  return h?.get('phobos')==='orbit'&&h.get('view')==='surface'&&h.has('agl')&&h.has('walk');
}
function landingRoute(route){return route==='proxima'||route==='mars'||route==='moon'}
function earlyLandingFlight(h){
  return landingRoute(h.get('flight'))&&!/^0[01]{3}$/.test(h.get('layers'))&&
    !['m31','id','visit','near','course','v'].some(key=>h.has(key));
}
function earlyLandingScripts(h){
  if(h.has('m31')||h.has('id')||/^0[01]{3}$/.test(h.get('layers')))return [];
  const id=h.get('visit'),near=h.get('near'),surface=h.get('view')==='surface';
  if(earlyLandingFlight(h)){
    if(h.get('flight')==='moon')return ['lunar-flight'];
    return ['landings',h.get('flight')==='mars'?'mars-flight':'interstellar'];
  }
  if(lunarDropLink(h))return ['lunar-flight'];
  if(navcamLink(h))return ['landings','navcam'];
  if(id==='proxima-landing'||id==='proxima-dawn'||
      surface&&(id==='proxima-b'||!id&&near==='proxima'&&h.get('body')==='proxima-b'))return ['landings'];
  if(['jezero','perseverance','ingenuity','olympus-flight','three-forks','phobos-transit'].includes(id)||surface&&(id==='mars'||!id&&near==='mars')){
    if(savedFlyby(h))return ['landings','mars-flight'];
    if(id==='phobos-transit'||h.get('transit')==='phobos')return ['landings','phobos'];
    if(id==='ingenuity'||h.has('sortie'))return ['landings','ingenuity'];
    return id==='three-forks'||h.has('tube')?['landings','depot']:['landings'];
  }
  return [];
}
function warmLandingAsset(id,script=false){
  const image=!script&&$('#'+id)?.dataset?.map;
  const prefix=script?'web/':'/walk/';
  const url=image||$('script[data-terrain*="'+prefix+id+'.js"]')?.dataset?.terrain;
  if(!url||url.startsWith('data:'))return;
  const hint=document.createElement('link');
  hint.rel='preload';
  hint.as=image?'image':'script';
  hint.href=url;
  document.head.append(hint);
}
if(location.hash&&document.currentScript?.src){
  const h=visitParams(),id=earlyLunarAsset(h);
  if(id){
    warmLandingAsset(id);
    if(id==='overview'||h.get('flight')==='moon'&&earlyLandingFlight(h))warmLandingAsset('lunar-flight',true);
  }else{
    for(const name of earlyLandingScripts(h))warmLandingAsset(name,true);
    if(navcamLink(h))warmLandingAsset('nav-view');
    if(earlyLandingFlight(h)&&h.get('flight')==='mars'){
      for(const key of ['jezero-rings-flight','phobos-radius','mola1-world'])warmLandingAsset('field-'+key);
    }
    const tiles=earlyMarsTiles(h);
    if(tiles.includes('mola1-world'))warmLandingAsset('viking');
    for(const file of tiles)warmLandingAsset('field-'+file);
  }
}

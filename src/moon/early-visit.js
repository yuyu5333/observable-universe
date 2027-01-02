'use strict';
// Start the first survey and any required landing modules while
// the cameras are downloading. Only use existing paths from the document, never the
// fragment as a URL. The offline build already has every grid.
function earlyLunarAsset(h){
  const id=h.get('visit'),view=h.get('view'),body=id||h.get('body');
  if(h.has('m31')||h.has('id')||!id&&h.get('near')!=='earth')return;
  if(!/^0[01]{3}$/.test(h.get('layers'))){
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
function earlyMarsTiles(h){
  const id=h.get('visit');
  if(!/^0[01]{3}$/.test(h.get('layers'))&&!h.has('m31')&&!h.has('id')&&
    (id==='phobos-transit'||h.get('transit')==='phobos'&&(id==='mars'||!id&&h.get('near')==='mars')))
    return ['jezero-4','jezero-rings-4'];
  if(!['jezero','perseverance','ingenuity','three-forks'].includes(id)||
    /^0[01]{3}$/.test(h.get('layers'))||
    ['m31','id','pass','site','at','origin','walk'].some(k=>h.has(k)))return [];
  if((id==='three-forks'||h.has('tube'))&&!h.has('sortie'))return ['jezero-7','jezero-rings-7'];
  const first=id==='ingenuity'||h.has('sortie')?Number(h.get('sortie'))<=1:!laterStop(h);
  return first?['jezero-0','jezero-rings']:['jezero-basin','meg128-jezero'];
}
function earlyLandingScripts(h){
  if(h.has('m31')||h.has('id')||/^0[01]{3}$/.test(h.get('layers')))return [];
  const id=h.get('visit'),near=h.get('near'),surface=h.get('view')==='surface';
  if(id==='proxima-landing'||id==='proxima-dawn'||
      surface&&(id==='proxima-b'||!id&&near==='proxima'&&h.get('body')==='proxima-b'))return ['landings'];
  if(['jezero','perseverance','ingenuity','olympus-flight','three-forks','phobos-transit'].includes(id)||surface&&(id==='mars'||!id&&near==='mars')){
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
  const h=new URLSearchParams(location.hash.slice(1)),id=earlyLunarAsset(h);
  if(id)warmLandingAsset(id);
  else{
    for(const name of earlyLandingScripts(h))warmLandingAsset(name,true);
    for(const file of earlyMarsTiles(h))warmLandingAsset('field-'+file);
  }
}

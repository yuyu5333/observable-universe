'use strict';
// Requests are opt-in. Only these four catalog numbers leave the browser.
// Store the last attempt before fetching so failures and reloads back off too.
const orbitStore='cosmos.orbits.v1',orbitWait=7200000,orbitMaxAge=48*3600000;
const orbitBundledAt=Date.parse('2026-12-30T06:07:00Z');
let orbitMemory,orbitPending;
function orbitCache(){
  let disk;
  try{disk=JSON.parse(localStorage.getItem(orbitStore))}catch{}
  const candidates=[{checked:orbitBundledAt,rows:orbitElements},orbitMemory,disk];
  return candidates.filter(c=>Number.isFinite(c?.checked)).sort((a,b)=>b.checked-a.checked)[0];
}
function storeOrbitCache(value){
  orbitMemory=value;
  try{localStorage.setItem(orbitStore,JSON.stringify(value))}catch{}
}
function orbitFresh(data,ms){
  const age=ms-data.epoch;
  return age>=-7200000&&age<=orbitMaxAge;
}
function validatedGP(row,o,ms){
  const invalid=()=>{throw Error('Invalid or expired elements for '+o.name)};
  if(!row||row.OBJECT_ID!==o.data.gp.OBJECT_ID||
    ![o.norad,String(o.norad)].includes(row.NORAD_CAT_ID)||![0,'0'].includes(row.EPHEMERIS_TYPE)||
    row.CLASSIFICATION_TYPE!=='U'||typeof row.EPOCH!=='string'||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}$/.test(row.EPOCH))invalid();
  const epoch=Date.parse(row.EPOCH+'Z');
  if(!Number.isFinite(epoch)||new Date(epoch).toISOString().slice(0,-1)!==row.EPOCH.slice(0,23))invalid();
  // Never carry arbitrary text from a response or browser storage into a card.
  const gp={...o.data.gp,EPOCH:row.EPOCH};
  for(const [key,a,b] of [['INCLINATION',0,180],['MEAN_MOTION',13,17],['BSTAR',-1,1],
    ['ECCENTRICITY',0,.08],['RA_OF_ASC_NODE',0,360],['ARG_OF_PERICENTER',0,360],
    ['MEAN_ANOMALY',0,360],['MEAN_MOTION_DOT',-1,1],['MEAN_MOTION_DDOT',-1,1],
    ['REV_AT_EPOCH',0,1e9],['ELEMENT_SET_NO',0,1e9]]){
    const raw=row[key];
    if(typeof raw!=='number'&&(typeof raw!=='string'||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(raw.trim())))invalid();
    const v=Number(raw);
    if(!Number.isFinite(v)||v<a||v>b)invalid();
    if((key==='REV_AT_EPOCH'||key==='ELEMENT_SET_NO')&&!Number.isInteger(v))invalid();
    gp[key]=v;
  }
  const data=orbitalRecord(gp);
  if(!orbitFresh(data,ms)||Math.abs(gp.INCLINATION-o.data.gp.INCLINATION)>2)invalid();
  for(const d of [0,.25,.5,.75,1]){
    const p=orbitSample(o,ms-data.period*1000*d,data);
    if(!p||!(p.height>=150&&p.height<=1700&&p.speed>=6.5&&p.speed<=8.5))invalid();
  }
  return data;
}
function readPublicGP(csv,o,ms){
  // All four selected records have simple unquoted fields.
  const lines=csv.trim().split(/\r?\n/);
  if(lines.length!==2||csv.length>4096)throw Error('Unexpected GP response');
  const keys=lines[0].split(','),values=lines[1].split(',');
  if(values.length!==keys.length||new Set(keys).size!==keys.length)throw Error('Invalid GP columns');
  return validatedGP(Object.fromEntries(keys.map((k,i)=>[k,values[i]])),o,ms);
}
function cachedOrbits(cache,ms){
  if(!Array.isArray(cache.rows)||cache.rows.length!==orbiters.length)throw Error('Please try again later');
  return Object.fromEntries(orbiters.map((o,i)=>[o.id,validatedGP(cache.rows[i],o,ms)]));
}
async function currentOrbitBatch(ms){
  if(orbitPending)return orbitPending;
  const cached=orbitCache();
  if(ms-cached.checked<orbitWait){
    if(cached.failed)throw Error('Refresh on hold');
    return cachedOrbits(cached,ms);
  }
  const request=async()=>{
    storeOrbitCache({checked:ms,failed:true,rows:cached.rows});
    const data={};
    for(const o of orbiters){
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),8500);
      try{
        const url='https://celestrak.org/NORAD/elements/gp.php?CATNR='+o.norad+'&FORMAT=CSV';
        const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
        if(response.status!==200)throw Error('CelesTrak HTTP '+response.status);
        data[o.id]=readPublicGP(await response.text(),o,ms);
      }finally{clearTimeout(timer)}
    }
    storeOrbitCache({checked:ms,rows:orbiters.map(o=>data[o.id].gp)});
    return data;
  };
  orbitPending=request();
  try{return await orbitPending}finally{orbitPending=null}
}
// Compact version tags for sharing. Two fits can have the same epoch.
const orbitBatchId=data=>orbiters.map(o=>{
  let tag=2166136261;
  for(const ch of JSON.stringify(data[o.id].gp))tag=Math.imul(tag^ch.charCodeAt(0),16777619);
  return (tag>>>0).toString(36);
}).join('.');
const orbitData=o=>(visit.leo||anim?.orbitHandoff?.clock)?.fresh?.[o.id]||o.data;
function useOrbitBatch(fresh,ms){
  const {rate,ms:time}=visit.leo;
  visit.leo={fresh,ms,rate:1,archive:{rate,ms:time,playing:visit.playing}};
  if(anim)anim.playOrbit=!still;
  setVisitPlaying(!still);
  save();
}
async function toggleOrbitNow(){
  const t=visit.leo;
  if(!t||t.requesting)return;
  if(t.fresh){
    const {ms,rate,playing}=t.archive;
    visit.leo={ms,rate};
    if(anim)anim.playOrbit=playing;
    setVisitPlaying(playing);save();return;
  }
  const start=Date.now();
  t.requesting=true;dirty=true;
  try{
    const batch=await currentOrbitBatch(start);
    if(visit.leo===t&&visitHost()===earth)useOrbitBatch(batch,Date.now());
  }catch(error){
    if(visit.leo!==t||visitHost()!==earth)return;
    const reason=/^CelesTrak HTTP \d+$/.test(error.message)?error.message:'Current elements unavailable';
    const next=orbitCache().checked+orbitWait;
    if(error.message==='Refresh on hold'&&next>start&&next<=start+orbitWait){
      const utc=new Date(Math.ceil(next/1000)*1000).toISOString().slice(11,19);
      statusMsg('Refresh on hold until '+utc+' UTC · Replay available',4800);
    }else statusMsg(reason+' · Keeping the dated replay',4800);
  }finally{t.requesting=false;dirty=true}
}

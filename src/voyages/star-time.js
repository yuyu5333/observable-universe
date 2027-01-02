'use strict';
// Each track keeps its own age and composition. Shared EEP landmarks put
// stars side by side at equivalent stages rather than equal calendar ages.
const stellarDuration=104;
function stellarPath(mass){
  const initial=starMasses.includes(mass)?mass:1;
  const rows=starTrack(initial),massive=initial===15;
  const keys=[[0,1],[14,202],[24,353],[37,454],[50,605],[54,631],[65,707]];
  if(massive)keys.push([73,788],[77,808]);
  const peak=initial===1?1611:1627;
  if(!massive)keys.push([70,808],[80,1409],[86,1520],[94,peak],
    [97,initial===1?1627:1656],[100,initial===1?1645:1669],[104,1710]);
  return {initial,rows,massive,keys,peak,end:keys.at(-1)[0]};
}
function stellarTime(path,eep){
  let lo=0,hi=path.end;
  for(let i=0;i<24;i++){
    const t=(lo+hi)*.5;
    if(voyageCurve(path.keys,t)<eep)lo=t;else hi=t;
  }
  return (lo+hi)*.5;
}
function stellarStage(path,eep){
  if(eep<202)return 'A star takes shape';
  if(eep<454)return 'Main sequence';
  if(eep<605)return path.massive?'A swelling star':'Red giant branch';
  if(eep<631)return 'Helium ignites';
  if(eep<707)return 'Core helium burning';
  if(path.massive)return eep<799?'Red supergiant':'Carbon burning';
  if(eep<808)return 'A second expansion';
  if(eep<1409)return 'Thermal pulses';
  if(eep<1530)return 'Shedding the envelope';
  if(eep<path.peak)return 'A planetary nebula';
  return 'A cooling white dwarf';
}
function stellarMoment(path,time){
  time=clamp(time,0,stellarDuration);
  const initial=path.initial;
  if(time>path.end){
    // MIST stops near core carbon depletion for 15 solar masses. Do not
    // extrapolate a stellar age, temperature, mass or measured light curve.
    return {time,initial,data:false,possible:true,eep:null,
      title:time<79?'Core collapse':time<92?'A supernova':'A neutron star'};
  }
  const eep=clamp(voyageCurve(path.keys,time),1,path.rows.length);
  const i=min(path.rows.length-2,floor(eep)-1),f=eep-1-i;
  const a=path.rows[i],b=path.rows[i+1];
  const read=k=>lerp(a[k],b[k],f);
  const [age,mass,logT,logR,logL,h,he,carbon,oxygen]=
    ['age','mass','logT','logR','logL','h','he','carbon','oxygen'].map(read);
  return {time,initial,eep,age,mass,logT,logL,logR,h,he,carbon,oxygen,data:true,
    radius:10**logR,temperature:10**logT,luminosity:10**logL,
    fraction:[h,he,carbon,oxygen],title:stellarStage(path,eep)};
}
function stellarNumber(n,figures=3){
  return n.toLocaleString('en-US',{maximumSignificantDigits:figures});
}
function stellarAge(n){
  const [unit,name]=n>=1e9?[1e9,'billion yr']:n>=1e6?[1e6,'million yr']:[1,'yr'];
  return stellarNumber(n/unit,4)+' '+name;
}

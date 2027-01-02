'use strict';
const starMasses=[1,2,15],starGrid=new Map();
function starTrack(mass){
  if(starGrid.has(mass))return starGrid.get(mass);
  const {tracks,factors}=window.LIFE_TRACKS,{delta}=tracks[mass];
  const out=[],values=factors.map(()=>0);
  for(let i=0;i<delta.length;i+=factors.length){
    for(let k=0;k<factors.length;k++)values[k]+=delta[i+k];
    const [age,current,logL,logT,logR,h,he,carbon,oxygen,phase]=values.map((v,k)=>v/factors[k]);
    out.push({age,mass:current,logL,logT,logR,h,he,carbon,oxygen,phase});
  }
  starGrid.set(mass,out);
  return out;
}
function starGaia(){
  if(!starGrid.has('Gaia'))starGrid.set('Gaia',window.LIFE_TRACKS.stars.map(([source,temp,l])=>({
    source,temp,logT:Math.log10(temp),logL:l/10000
  })));
  return starGrid.get('Gaia');
}

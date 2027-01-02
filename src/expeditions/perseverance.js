'use strict';
// Positions in the NASA/JPL-Caltech GLB. The rover model is 2.70 m
// wide. The deployed arm reaches beyond the nominal body length.
const roverAxles=[[-1.0625,-1.095],[-1.1845,.09],[-1.0625,1.165],[1.0625,-1.095],[1.1845,.09],[1.0625,1.165]];
function perseverancePose(s,o){
  const angle=s.planet.heading,x=cos(angle),z=sin(angle);
  const sample=(u,v)=>walkFloor(s.mesh,o.x+x*u-z*v,o.z+z*u+x*v);
  const floors=roverAxles.map(([u,v])=>sample(u,v));
  const mean=floors.reduce((v,y)=>v+y)/6;
  const a=(floors[3]+floors[4]+floors[5]-floors[0]-floors[1]-floors[2])/6.619;
  const b=(floors[2]+floors[5]-floors[0]-floors[3])/4.52;
  const up=norm([-a*x+b*z,1,-a*z-b*x]);
  const right=norm([x,a,z]),aft=cross(right,up);
  return {center:[o.x,mean-.053*b,o.z],right,up,aft,adjustments:new Float32Array(7)};
}
function perseveranceMesh(s,m,t,detail=null){
  const {center,right,up,aft,adjustments}=t;
  // The camera housing stays behind the virtual lenses. For an exterior
  // inspection, substitute just the selected component at full resolution.
  const omit=s.instrument?.type==='mast'?1:detail?.bones[0]||0;
  let count=m.faces.length+(detail?.faces.length||0);
  if(omit)for(const id of m.faces)if(m.bones[id]===omit)count--;
  const out=new Float32Array(count*12);
  const low=new Float32Array(7).fill(Infinity);
  let k=0;
  for(const data of detail?[m,detail]:[m]){
    const {src,faces,groups,bones}=data;
    for(let f=0;f<faces.length;f++){
      const index=faces[f],i=index*12;
      if(omit&&data===m&&bones[index]===omit)continue;
      for(let a=0;a<3;a++){
        out[k+a]=center[a]+src[i]*right[a]+src[i+1]*up[a]+src[i+2]*aft[a];
        out[k+3+a]=src[i+3]*right[a]+src[i+4]*up[a]+src[i+5]*aft[a];
      }
      for(let j=6;j<12;j++)out[k+j]=src[i+j];
      const g=groups[index];
      if(g&&src[i+1]<.135)low[g]=min(low[g],out[k+1]-walkFloor(s.mesh,out[k],out[k+2]));
      k+=12;
    }
  }
  // Fit the six treads independently. Compliance is visual, without a
  // reconstruction of the exact rocker angles at each recorded stop.
  for(let g=1;g<=6;g++)adjustments[g]=Number.isFinite(low[g])?clamp(-low[g]-.005,-.24,.24):0;
  k=1;
  for(const data of detail?[m,detail]:[m]){
    const {faces,groups,bones}=data;
    for(let f=0;f<faces.length;f++){
      const i=faces[f];
      if(omit&&data===m&&bones[i]===omit)continue;
      out[k]+=adjustments[groups[i]];k+=12;
    }
  }
  return out;
}
function expeditionHardware(s){
  const first=roverHardware(s);
  if(!s.depot)return first;
  const tubes=depotHardware(s);
  if(!first.length)return tubes;
  if(!tubes.length)return first;
  const parts=new Float32Array(first.length+tubes.length);
  parts.set(first);parts.set(tubes,first.length);return parts;
}
function roverHardware(s){
  const o=s.spots[0];
  if(!o||hypot(s.x-o.x,s.z-o.z)>330||(s.flight?.height||0)>400)return new Float32Array();
  const t=perseverancePose(s,o),model=surfaceModels.get('perseverance');
  const detail=surfaceModels.get(s.instrument?.view.asset);
  if(model)return perseveranceMesh(s,model,t,detail);
  if(!s.planet.requested){
    s.planet.requested=true;
    loadSurfaceModel('perseverance').then(()=>{
      if(visit.walk!==s)return;
      s.mesh={...s.mesh};dirty=true;
    },()=>{s.planet.simple=true;dirty=true});
  }
  return perseveranceOutline(s,t,detail);
}

'use strict';
// The complete model is the original pre-flight shape. The last
// touchdown has a separate, schematic broken-rotor silhouette.
function damagedRotors(model){
  if(model.broken)return model.broken;
  const src=model.src.slice(),faces=[];
  for(let k=0;k<model.faces.length;k+=3){
    const i=model.faces[k];
    if(k>=model.hubs&&model.bones[i]===2&&src[12*i]>.006)continue;
    faces.push(i,model.faces[k+1],model.faces[k+2]);
  }
  for(let i=0;i<src.length;i+=12){
    if(!model.layers[i/12])continue;
    const r=hypot(src[i],src[i+2]);
    if(r>.388){
      const scale=(.388+(r-.388)*.054)/r;
      src[i]*=scale;src[i+2]*=scale;
    }
  }
  return model.broken={...model,src,faces:Uint16Array.from(faces)};
}
function rotorPosition(s){
  const r=s.sortie,q=r.sample;
  if(s.planet.origin===r.path.origin)return q;
  const point=surfacePosition(r.path.origin,q.x,q.z);
  const [x,z]=surfaceXZ(s.planet.origin,point);
  return {...q,x,z,yaw:q.yaw-expeditionTwist(s.planet.origin,point)};
}
function rotorPose(s,at=(x,z)=>walkFloor(s.mesh,x,z)){
  const r=s.sortie,{x,z,h,yaw}=rotorPosition(s);
  if(hypot(s.x-x,s.z-z)>330)return null;
  const {leg}=r.path,t=r.time;
  const before=rotorSample(r.path,t-.76),after=rotorSample(r.path,t+.76);
  const air=smooth(h/.51),a=cos(yaw),b=sin(yaw),floor=at(x,z);
  const foot=(u,v)=>at(x+a*u-b*v,z+b*u+a*v);
  const l=foot(-.32,-.32),m=foot(.32,-.32),n=foot(-.32,.32),p=foot(.32,.32);
  const u=(m+p-l-n)/1.28,v=(n+p-l-m)/1.28;
  const dx=(after.x-before.x)/1.52,dz=(after.z-before.z)/1.52;
  const up=norm([lerp(-a*u+b*v,dx*.012,air),1,lerp(-b*u-a*v,dz*.012,air)]);
  const rear=norm(cross([a,0,b],up)),right=cross(up,rear);
  const y=lerp((l+m+n+p)*.25-.001,floor,air)+h;
  const body=Float32Array.from([...right,...up,...rear]),spin=new Float32Array(18),offsets=new Float32Array(9);
  // Slow both shafts for inspection and limit the apparent rate on
  // fast playback. Phase changes are deterministic when scrubbing.
  const alpha=t*1.92;
  const broken=leg.number===72&&t>=leg.seconds;
  for(let j=0;j<2;j++){
    const ca=cos(alpha),sa=(j?-1:1)*sin(alpha);
    for(let i=0;i<3;i++){
      spin[9*j+i]=ca*right[i]+sa*rear[i];
      spin[9*j+3+i]=up[i];
      spin[9*j+6+i]=ca*rear[i]-sa*right[i];
    }
  }
  for(let k=0;k<9;k+=3)offsets.set([x,y,z],k);
  return {body,spin,offsets,model:broken?damagedRotors(r.model):r.model};
}
function rotorTriangles(s,pose=rotorPose(s)){
  if(!pose)return null;
  const {model,body,spin,offsets}=pose;
  const {src,bones,faces}=model;
  const r=s.sortie;
  const out=r.vertices?.length===faces.length*12?r.vertices:r.vertices=new Float32Array(faces.length*12);
  for(let k=0,j=0;k<faces.length;k++,j+=12){
    const i=faces[k],u=i*12,b=bones[i]-1,axes=b?spin:body,index=b?(b-1)*9:0;
    for(let m=0;m<3;m++){
      const v=index+m;
      out[j+m]=offsets[3*b+m]+src[u]*axes[v]+src[u+1]*axes[v+3]+src[u+2]*axes[v+6];
      out[j+m+3]=src[u+3]*axes[v]+src[u+4]*axes[v+3]+src[u+5]*axes[v+6];
    }
    for(let m=6;m<12;m++)out[j+m]=src[u+m];
  }
  return out;
}

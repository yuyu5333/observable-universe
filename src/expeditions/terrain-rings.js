'use strict';
// A separate snapped grid at each scale keeps a distant ridge stationary
// while a visitor takes a few steps. Heights are cached before stitching.
// Reusing already blended margins would move the terrain on a return trip.
function fieldMesh(ground,half,base,levels,ox,oz,old){
  const n=2*half+1,count=n*n;
  const reuse=old?.ground===ground&&old.rings[0].half===half;
  const prior=reuse?old.rings:null;
  const rings=[],verts=new Float32Array(count*levels*6);
  const quads=half*half*(4+3*(levels-1)),faces=new Uint32Array(quads*6);
  for(let k=0;k<levels;k++){
    const step=base*2**k,unit=8*step;
    rings.push({first:k*count,count,n,half,step,inner:k?half/2:0,extent:half*step,
      ox:round(ox/unit)*unit,oz:round(oz/unit)*unit});
  }
  let f=0;
  for(let k=levels-1;k>=0;k--){
    const r=rings[k],parent=rings[k+1],child=rings[k-1];
    const {first,step,inner}=r;
    const a=child?(child.ox-r.ox)/step:0,b=child?(child.oz-r.oz)/step:0;
    const priorRing=prior?.find(o=>o.step===step);
    if(priorRing&&priorRing.ox===r.ox&&priorRing.oz===r.oz){
      // The fine ring's outer edge only touches the unblended portion
      // of the parent. Its height is independent of the parent's center.
      r.samples=priorRing.samples;
      verts.set(old.verts.subarray(6*priorRing.first,6*(priorRing.first+count)),6*first);
    }else{
      fillFieldRing(ground,verts,r,parent,priorRing);
    }
    for(let j=-half;j<half;j++){
      const hole=j>=b-inner&&j<b+inner;
      for(let i=-half,v=first+(j+half)*n;i<half;i++,v++){
        if(hole&&i>=a-inner&&i<a+inner)continue;
        faces[f++]=v;faces[f++]=v+n;faces[f++]=v+1;
        faces[f++]=v+n;faces[f++]=v+n+1;faces[f++]=v+1;
      }
    }
  }
  return {ground,verts,faces,rings,base,ox,oz,layered:true};
}
function fillFieldRing(ground,verts,r,parent,prior){
  const {first,n,count,half,step,ox,oz}=r;
  const raw=r.samples=new Float32Array(count);
  const dx=prior?(ox-prior.ox)/step:n,dz=prior?(oz-prior.oz)/step:n;
  for(let j=0,m=0;j<n;j++)for(let i=0;i<n;i++,m++){
    const x=ox+(i-half)*step,z=oz+(j-half)*step;
    let y=raw[m]=prior&&i+dx>=0&&i+dx<n&&j+dz>=0&&j+dz<n?
      prior.samples[m+dx+dz*n]:ground.height(x,z,step);
    const edge=min(i,j,n-1-i,n-1-j);
    if(parent&&edge<8){
      // Match the same diagonal as walkFloor. Even edge vertices are
      // parent vertices and odd ones lie on a parent edge.
      const u=(x-parent.ox)/parent.step+half,v=(z-parent.oz)/parent.step+half;
      const a=floor(u),b=floor(v),k=(parent.first+b*n+a)*6+1;
      const q=verts[k];
      const coarse=q+(u-a)*(verts[k+6]-q)+(v-b)*(verts[k+6*n]-q);
      y=lerp(coarse,y,smooth(edge/8));
    }
    const t=(first+m)*6;
    verts[t]=x;verts[t+1]=y;verts[t+2]=z;
  }
  for(let j=0,m=first*6;j<n;j++)for(let i=0;i<n;i++,m+=6){
    const a=(verts[m+(i?-6:0)+1]-verts[m+(i<n-1?6:0)+1])/(step*(i&&i<n-1?2:1));
    const b=(verts[m+(j?-6*n:0)+1]-verts[m+(j<n-1?6*n:0)+1])/(step*(j&&j<n-1?2:1));
    const l=1/sqrt(a*a+1+b*b);
    verts[m+3]=a*l;verts[m+4]=l;verts[m+5]=b*l;
  }
}

'use strict';
// Local axes are east, up, south, in meters. Keep the original survey
// separate from the mesh so a field reading never includes model detail.
function readWalkGrid(site){
  if(site.walkGrid)return site.walkGrid;
  const file=window.LUNAR_NAC?.[site.id];
  if(!file)return null;
  const {n,x,z,step,dx,base}=file;
  let samples;
  try{samples=decodeMoonSamples(file,n)}catch{return null}
  return site.walkGrid={n,x,z,step,dx,base,samples};
}
function walkCell(samples,n,x,z){
  if(x<0||z<0||x>n-1||z>n-1)return NaN;
  const i=min(floor(x),n-2),j=min(floor(z),n-2),k=j*n+i;
  return lerp(lerp(samples[k],samples[k+1],x-i),lerp(samples[k+n],samples[k+n+1],x-i),z-j);
}
function walkHeight(field,x,z){
  return field.base+walkCell(field.samples,field.n,field.x+x/field.dx,field.z+z/field.step)*.01;
}
const walkMultiply=Math.imul;
function walkSeed(i,j){
  let h=walkMultiply(i,1597334677)^walkMultiply(j,3812015801);
  h=walkMultiply(h^(h>>>16),0x7feb352d);
  h=walkMultiply(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function walkNoise(x,z){
  const i=floor(x),j=floor(z),dx=smooth(x-i),dz=smooth(z-j);
  return lerp(lerp(walkSeed(i,j),walkSeed(i+1,j),dx),lerp(walkSeed(i,j+1),walkSeed(i+1,j+1),dx),dz)-.5;
}
function walkDimple(x,z){
  const i=floor(x/7),j=floor(z/7),r=.52+1.31*walkSeed(i,j+439);
  const u=x-7*i-2-3*walkSeed(i-117,j),v=z-7*j-2-3*walkSeed(i+739,j);
  const d=(u*u+v*v)/(r*r);
  if(d>2.5)return 0;
  return r*(.034*exp(-7*(d-.92)**2)-.132*(1-smooth(d)));
}
function walkGround(site,field,deferHorizon=false){
  const ref=field?walkHeight(field,0,0):0;
  const region=deferHorizon?site.relief:lunarHeights(site),scale=16/(1737400*RAD),east=scale/cos(site.lat*RAD);
  const rx=region?((site.lon+180)*16-.5-region.x+5760)%5760:0;
  const rz=region?(90-site.lat)*16-.5-region.y:0;
  const far=(x,z)=>region?walkCell(region.grid,512,rx+east*x,rz+scale*z)*.5:0;
  const zero=far(0,0),seed=lunarSites.indexOf(site)*1293+61;
  function height(x,z){
    const r2=x*x+z*z,m=max(abs(x),abs(z));
    let y=0;
    if(m>390||!field){
      const local=far(x,z)-zero;
      y=Number.isFinite(local)?local:0;
    }
    if(m<506&&field){
      const h=walkHeight(field,x,z)-ref;
      if(Number.isFinite(h))y=lerp(h,y,smooth((m-390)/116));
    }
    // Centimeter-scale relief and shallow pits are explicitly simulated.
    if(r2<220*220){
      const noise=.13*walkNoise(x*.48+seed,z*.48)+.058*walkNoise(x*1.62,z*1.62+seed)+walkDimple(x+seed,z+seed);
      y+=noise*smooth(r2/5)*(1-smooth((r2-10000)/38400));
    }
    return y-r2/(2*1737400);
  }
  return {site,field,ref,height};
}
// Concentric square grids preserve detail near the lander. Each odd vertex
// along an outside edge lies exactly on the next, coarser triangle edge.
function walkMesh(ground,width=0,base=.25,levels=14,ox=0,oz=0,prior=null){
  // Hold a 2 m grid at Apollo and a 4 m grid at the two far-side sites
  // through the walking radius. Spend fewer triangles on distant LOLA.
  const halfWidths=width?Array(levels).fill(width):
    [56,56,56,ground.field?.step===2?184:56,100,56,34,24,20,20,20,20,20,20,28];
  let points=0,quads=0;
  const rings=halfWidths.map((half,i)=>{
    const step=base*2**i,inner=i?halfWidths[i-1]/2:0;
    const n=2*half+1,count=n*n,first=points;
    points+=count;quads+=4*(half*half-inner*inner);
    return {first,n,count,half,step,inner,extent:half*step};
  });
  const extend=!width&&ground.field&&prior?.ground.field===ground.field&&prior.ground.site===ground.site&&
    prior.base===base&&prior.ox===ox&&prior.oz===oz&&prior.verts.length===points*6&&prior.faces.length===quads*6;
  const outer=extend?rings.find(r=>r.extent>390).first*6:0;
  const verts=extend?prior.verts:new Float32Array(points*6);
  const faces=extend?prior.faces:new Uint32Array(quads*6);
  // Reuse only identical sample positions. The previous outer edges
  // contain stitched heights, so always sample those rows again.
  const prev=prior?.ground===ground&&prior.base===base&&prior.verts.length===verts.length?prior:null;
  let f=0;
  for(const {first,n,count,half,step,inner} of rings){
    if(first*6<outer)continue;
    const dx=prev?(ox-prev.ox)/step:0,dz=prev?(oz-prev.oz)/step:0;
    const cached=prev&&Number.isInteger(dx)&&Number.isInteger(dz);
    for(let j=-half;j<=half;j++)for(let i=-half;i<=half;i++){
      const k=first+(j+half)*n+i+half,q=k*6,x=ox+i*step,z=oz+j*step;
      verts[q]=x;verts[q+2]=z;
      const edge=abs(i)===half||abs(j)===half;
      verts[q+1]=cached&&!edge&&abs(i+dx)<half&&abs(j+dz)<half?
        prev.verts[q+6*(dx+dz*n)+1]:ground.height(x,z,edge?step*2:step);
      if(extend||i===half||j===half||i>=-inner&&i<inner&&j>=-inner&&j<inner)continue;
      faces[f++]=k;faces[f++]=k+n;faces[f++]=k+1;
      faces[f++]=k+n;faces[f++]=k+n+1;faces[f++]=k+1;
    }
    for(let i=1;i<n-1;i+=2){
      for(const k of [first+i,first+count-n+i,first+n*i,first+n*i+n-1]){
        const s=(k-first)%n===i?6:n*6;
        verts[k*6+1]=(verts[k*6+1-s]+verts[k*6+1+s])*.5;
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=6*(first+j*n+i);
      const a=(verts[k+(i? -6:0)+1]-verts[k+(i<n-1?6:0)+1])/(step*(i&&i<n-1?2:1));
      const b=(verts[k+(j? -6*n:0)+1]-verts[k+(j<n-1?6*n:0)+1])/(step*(j&&j<n-1?2:1));
      const l=1/sqrt(a*a+1+b*b);
      verts[k+3]=a*l;verts[k+4]=l;verts[k+5]=b*l;
    }
  }
  return {verts,faces,rings,base,ox,oz,ground,outer};
}
// The local survey is already complete out to 390 m. When the 32°
// horizon arrives, only the outer rings and distant outcrops can move.
function walkExtendHorizon(s){
  const previous=s.mesh;
  s.ground=walkGround(s.site,s.ground.field);
  s.mesh=walkMesh(s.ground,0,.25,14,0,0,previous);
  s.hasHorizon=true;dirty=true;
  if(!s.mesh.outer)return;
  if(s.art?.mesh===previous){
    s.art.mesh=s.mesh;
    s.art.rocks=walkRocks(s);
    s.art.softwareLight=null;
  }
  const field=s.stones;
  if(field?.mesh===previous&&max(abs(field.cx+.5),abs(field.cz+.5))<=16.5){
    // The 5 × 5 tile window plus a margin for triangle interpolation.
    field.mesh=s.mesh;
  }
}
// Match the actual triangle under each boot, including at level boundaries.
function walkFloor(mesh,x,z){
  const {rings,verts}=mesh;
  let layer=0;
  if(mesh.layered){
    while(layer+1<rings.length){
      const r=rings[layer];
      if(abs(x-r.ox)<=r.extent&&abs(z-r.oz)<=r.extent)break;
      layer++;
    }
    x-=rings[layer].ox;z-=rings[layer].oz;
  }else{
    x-=mesh.ox;z-=mesh.oz;
    const m=max(abs(x),abs(z));
    while(layer+1<rings.length&&m>rings[layer].extent)layer++;
  }
  const {step,half,n,first}=rings[layer];
  const u=clamp(x/step+half,0,n-1),v=clamp(z/step+half,0,n-1);
  const i=min(n-2,floor(u)),j=min(n-2,floor(v)),k=6*(first+j*n+i)+1;
  const a=u-i,b=v-j;
  return a+b<=1?verts[k]*(1-a-b)+verts[k+6]*a+verts[k+6*n]*b:
    verts[k+6*(n+1)]*(a+b-1)+verts[k+6]*(1-b)+verts[k+6*n]*(1-a);
}

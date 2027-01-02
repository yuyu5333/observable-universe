// node catalog/mars/build-phobos.mjs <directory with JPL Horizons tables and the NAIF shape kernel>
// The output retains a 3D limb in IAU_PHOBOS coordinates. The sky and
// orientation are evaluated from the surface, not the center of Mars.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.argv[2];
const read=f=>readFileSync(join(root,f));
const hash=b=>createHash('sha256').update(b).digest('hex');
const {sin,cos,atan2,hypot,PI,abs,min,max,round,floor}=Math;
const rad=PI/180,tau=2*PI,second=rad/3600;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const scale=(a,k)=>a.map(v=>v*k);
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const unit=a=>scale(a,1/hypot(...a));
const neg=a=>scale(a,-1);
const eq=(ra,dec)=>[cos(ra)*cos(dec),sin(ra)*cos(dec),sin(dec)];
const local=(az,el)=>[sin(az)*cos(el),sin(el),-cos(az)*cos(el)];
function ephemeris(target){
  const src=read('observer-'+target+'-180.txt').toString();
  assert(src.includes(target===10?'Sun (10)':'Phobos (401)'));
  assert(src.includes('282.5540478,3217.27581,1074.44848'));
  const data=src.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/).slice(84,134);
  assert.equal(data.length,50);
  // The API response also contains request-time headers. Pin the rows
  // of numbers we actually use so a revised solution gets reviewed.
  const fingerprint=target===10?'edbb85a2fd134f5a3f02336a97e8cf629f1fd464d2716cc9b76b180d5f38d955':
    '8292c030f8ccd8aabd2a2ac601077f91908a63dc2de6b6a67f4eeeb0cda82a1d';
  assert.equal(hash(data.join('\n')),fingerprint);
  return data.map((row,t)=>{
    const cells=row.split(',');
    const time=new Date(Date.UTC(2022,3,2,10,54,24+t)).toISOString();
    assert.equal(cells[0].trim(),'2022-Apr-02 '+time.slice(11,23));
    const n=cells.map(Number);
    assert(n.slice(3,18).every(Number.isFinite));
    const d=k=>rad*n[k];
    return {az:d(5),el:d(6),size:n[7]*second/2,west:d(8),pa:d(10),
      range:n[12],normal:eq(d(14),d(15)),sight:eq(d(16),d(17)),sky:local(d(5),d(6))};
  });
}
function axes(m,s){
  // Build corresponding orthonormal frames from apparent Sun and moon
  // directions in ICRF and azimuth/elevation. The IAU pole fixes roll.
  const basis=(a,b)=>{
    const x=unit(cross(a,b));
    return [x,cross(a,x),a];
  };
  const eqFrame=basis(m.sight,s.sight),view=basis(m.sky,s.sky);
  const pole=unit([0,1,2].map(i=>eqFrame.reduce((v,a,j)=>v+dot(a,m.normal)*view[j][i],0)));
  const meridian=unit(add(neg(m.sky),pole,dot(m.sky,pole)));
  const east=cross(pole,meridian);
  // IAU_PHOBOS has west-positive longitudes in this Horizons table.
  const i=add(scale(meridian,cos(m.west)),east,sin(m.west));
  const j=cross(pole,i);
  return [i,j,pole];
}
const moon=ephemeris(401),star=ephemeris(10);
const steps=moon.map((m,k)=>{
  const s=star[k],matrix=axes(m,s);
  // Independently check Horizons north pole position angle in the sky.
  const pole=matrix[2],z=[0,sin(18.6717159*rad),-cos(18.6717159*rad)];
  const east=unit(cross(z,m.sky)),north=cross(m.sky,east);
  assert(abs(atan2(dot(pole,east),dot(pole,north))-m.pa)<.00011*rad);
  return {m,s,matrix,observer:matrix.map(a=>-dot(m.sky,a)*m.range)};
});
// This reader only accepts the pinned, single-segment, type-2 DSK.
// Its DAS little-endian double cluster starts at record 5. The first
// 24 doubles describe the segment and the next 10 its spatial bounds.
// The integer cluster starts at record 3227 (DLA header + type-2 sizes).
const kernel=read('phobos_2014_09_22.bds');
assert.equal(hash(kernel),'8f8fe4ea2dc97355d37279ee8136a974015a0d1b5f1199f43678ba5ad03fd2b6');
assert.equal(kernel.toString('ascii',0,7),'DAS/DSK');
const integer=i=>kernel.readInt32LE(3226*1024+i*4);
const real=i=>kernel.readDoubleLE(4096+i*8);
assert.deepEqual(Array.from({length:6},(_,i)=>real(i)),[401,401,2,2,10021,1]);
const count=integer(11),faces=integer(12);
assert.equal(count,137439);assert.equal(faces,274874);
const vertex=Array.from({length:count},(_,i)=>[0,1,2].map(j=>real(34+3*i+j)));
const plates=new Int32Array(faces*3);
for(let k=0;k<plates.length;k++){
  const n=integer(21+k)-1;
  assert(n>=0&&n<count);
  plates[k]=n;
}
const normal=new Float64Array(3*faces);
for(let k=0;k<plates.length;k+=3){
  const a=vertex[plates[k]],b=vertex[plates[k+1]],c=vertex[plates[k+2]];
  const n=unit(cross(add(b,a,-1),add(c,a,-1)));
  normal.set(n,k);
}
// Cancel shared edges of visible plates to find apparent limbs.
function edges(observer){
  const border=new Set();
  function edge(a,b){
    if(!border.delete(b*count+a))border.add(a*count+b);
  }
  for(let k=0;k<plates.length;k+=3){
    const v=vertex[plates[k]];
    const n=normal[k]*(observer[0]-v[0])+normal[k+1]*(observer[1]-v[1])+normal[k+2]*(observer[2]-v[2]);
    if(n<0)continue;
    edge(plates[k],plates[k+1]);edge(plates[k+1],plates[k+2]);edge(plates[k+2],plates[k]);
  }
  return [...border].map(pair=>[vertex[floor(pair/count)],vertex[pair%count]]);
}
function plane(q){
  const z=unit(q.observer),x=unit(cross([0,0,1],z)),y=cross(z,x);
  return v=>{
    const d=q.m.range-dot(z,v);
    return [dot(v,x)/d,dot(v,y)/d];
  };
}
// Keep the outermost intersection of every radial scan. Small pits
// can reveal more than one edge. Interpolate in 3D before quantizing.
const sectors=4096;
function contour(q,border){
  const project=plane(q),angle=tau/sectors;
  const out=new Array(sectors),peak=new Float64Array(sectors);
  for(const [a,b] of border){
    const u=project(a),v=project(b);
    const i=atan2(u[1],u[0])/angle;
    let span=atan2(v[1],v[0])/angle-i;
    span-=round(span/sectors)*sectors;
    const last=floor(max(i,i+span));
    for(let n=Math.ceil(min(i,i+span));n<=last;n++){
      const k=(n+sectors)%sectors,dx=cos(n*angle),dy=sin(n*angle);
      const g=dx*u[1]-dy*u[0],h=dx*v[1]-dy*v[0];
      const f=g/(g-h),r=dx*(u[0]+f*(v[0]-u[0]))+dy*(u[1]+f*(v[1]-u[1]));
      if(!(r>peak[k]))continue;
      const z=unit(q.observer),za=q.m.range-dot(z,a),zb=q.m.range-dot(z,b);
      const t=f*za/((1-f)*zb+f*za);
      peak[k]=r;out[k]=add(scale(a,1-t),b,t);
    }
  }
  assert(peak.every(t=>t>.00076&&t<.0026));
  return {out,peak};
}
const middle=steps[24];
const {out}=contour(middle,edges(middle.observer));
// Simplify only where the 3D ridge projects to a straight edge at
// both ends of the sequence and at closest approach.
function simplify(tolerance){
  const screens=[0,24,49].map(k=>out.map(plane(steps[k])));
  const points=[];
  function cut(a,b){
    let pivot=-1,error=tolerance*second;
    for(const p of screens){
      const [x,y]=p[a],[u,v]=p[b%sectors],dx=u-x,dy=v-y,d=hypot(dx,dy);
      for(let i=a+1;i<b;i++){
        const delta=abs((p[i][0]-x)*dy-(p[i][1]-y)*dx)/d;
        if(delta>error){error=delta;pivot=i}
      }
    }
    if(pivot<0)points.push(out[a].map(v=>round(v*1000)));
    else{cut(a,pivot);cut(pivot,b)}
  }
  cut(0,sectors/2);cut(sectors/2,sectors);
  return points;
}
function check(points){
  const vertices=points.map(p=>scale(p,.001));
  const border=vertices.map((a,i)=>[a,vertices[(i+1)%vertices.length]]);
  let worst=0,rms=0,n=0;
  for(const k of [0,12,24,36,49]){
    const q=steps[k],truth=contour(q,edges(q.observer)).peak;
    const model=contour(q,border).peak;
    for(let i=0;i<truth.length;i++){
      const err=abs(truth[i]-model[i])/second;
      rms+=err*err;worst=max(worst,err);n++;
    }
  }
  return {worst,rms:Math.sqrt(rms/n)};
}
// Store just three rows for quadratic interpolation. Reject a fit if it
// deviates from any one-second observation more than the checks below.
const measures=steps.map(({s,m,matrix})=>[s.az,s.el,s.size,m.range,...m.sky,...matrix.flat()]);
const knots=[0,24,49].map(k=>measures[k].map(x=>Number(x.toPrecision(12))));
function fit(t){
  const u=t-24,[a,b,c]=knots;
  return b.map((v,i)=>v+u*((25-u)*(v-a[i])/24+(u+24)*(c[i]-v)/25)/49);
}
const errors=measures[0].map((_,i)=>max(...measures.map((row,t)=>abs(row[i]-fit(t)[i])/(i===3?.001:second))));
assert(errors.slice(0,7).every((a,i)=>a<(i===3?.03:.003)));
assert(errors.slice(7).every(a=>a<.03));
const limb=simplify(.13);
const {worst,rms}=check(limb);
assert(worst<.15&&rms<.05);
console.log(limb.length+' limb vertices, maximum radial residual '+worst.toFixed(3)+' arcsec.');
let output="'use strict';\n// 2 April 2022, 10:54:24 to 10:55:13 UTC at Jezero. See build-phobos.mjs.\n";
output+='const phobosPath=[\n'+knots.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];\n';
output+='// IAU_PHOBOS, meters, from the Willner et al. (2014) DSK.\n';
output+='const phobosLimb=new Int16Array([\n';
for(let j=0;j<limb.length;j+=6)output+='  '+limb.slice(j,j+6).flat().join(',')+(j+6<limb.length?',':'')+'\n';
output+=']);\n';
writeFileSync(new URL('phobos.js',import.meta.url),output);

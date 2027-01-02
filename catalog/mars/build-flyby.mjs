// node catalog/mars/build-flyby.mjs <HRSC directory> [DSK directory]
// Map ray intersections with the Willner et al. (2014) plates to a
// half-degree radial grid. Samples start at 180° W and include the poles.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {phobosShape} from './phobos-shape.mjs';
import {packMoonRegion} from '../moon/pack.mjs';
import {fieldPNG} from '../field.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const {sin,cos,acos,asin,atan2,hypot,PI,abs,min,max,round,floor,ceil}=Math;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const r=hypot(...a);return a.map(t=>t/r)};
const {plates,vertex}=phobosShape(process.argv[3]||process.argv[2]);
const directions=vertex.map(unit);
const w=720,h=w/2+1,rad=2*PI/w;
const grid=Buffer.alloc(w*h*2);
const angles=Array.from({length:w},(_,i)=>[cos(i*rad-PI),sin(i*rad-PI)]);
let doubled=0;
for(let i=0;i<plates.length;i+=3){
  const a=vertex[plates[i]],b=vertex[plates[i+1]],c=vertex[plates[i+2]];
  const x=directions[plates[i]],y=directions[plates[i+1]],z=directions[plates[i+2]];
  const pole=unit(x.map((v,k)=>v+y[k]+z[k]));
  // A spherical cap bounds every point of the plate. Scan all
  // longitudes if the cap touches a pole, and wrap across 180°.
  const size=acos(min(dot(pole,x),dot(pole,y),dot(pole,z)))+1e-9;
  const lat=asin(pole[2]),lon=atan2(pole[1],pole[0]);
  const full=abs(lat)+size>=PI/2,span=asin(min(1,sin(size)/cos(lat)));
  const left=full?0:ceil((lon+PI-span)/rad),right=full?w-1:floor((lon+PI+span)/rad);
  const top=max(0,ceil((PI/2-lat-size)/rad)),bottom=min(h-1,floor((PI/2-lat+size)/rad));
  const ab=cross(a,b),bc=cross(b,c),ca=cross(c,a);
  const normal=ab.map((n,k)=>n+bc[k]+ca[k]),distance=dot(normal,a);
  assert(distance>0,'The surface must be single-valued along a radial ray');
  for(let j=top;j<=bottom;j++){
    const r=sin(j*rad),vz=cos(j*rad);
    for(let col=left;col<=right;col++){
      const l=(col+w)%w,[u,v]=angles[l],ray=[u*r,v*r,vz];
      if(dot(ab,ray)<-1e-10||dot(bc,ray)<-1e-10||dot(ca,ray)<-1e-10)continue;
      const k=2*(j*w+l),value=round(1000*distance/dot(normal,ray));
      assert(value>7900&&value<14000);
      const old=grid.readInt16LE(k);
      if(old){assert(abs(value-old)<=1);doubled++}
      grid.writeInt16LE(value,k);
    }
  }
}
for(let k=0;k<w*h;k++)assert(grid.readInt16LE(2*k)>0,'No plate at '+k);
function radius(i,j){return grid.readInt16LE(2*(min(h-1,j)*w+(i+w)%w))}
const errors=[];
function check(p){
  const d=hypot(...p),lat=asin(p[2]/d),lon=atan2(p[1],p[0]);
  const x=(lon+PI)/rad,y=(PI/2-lat)/rad,i=floor(x),j=floor(y);
  const mix=(a,b,t)=>a+(b-a)*t;
  const row=l=>mix(radius(i,l),radius(i+1,l),x-i);
  const estimated=mix(row(j),row(j+1),y-j);
  errors.push(abs(estimated-1000*d));
}
for(const p of vertex)check(p);
for(let i=0;i<plates.length;i+=3){
  const a=vertex[plates[i]],b=vertex[plates[i+1]],c=vertex[plates[i+2]];
  check(a.map((v,k)=>(v+b[k]+c[k])/3));
}
errors.sort((a,b)=>a-b);
const rms=Math.sqrt(errors.reduce((s,v)=>s+v*v,0)/errors.length);
console.log('Ray grid',w,h,doubled,'RMS / 99% / max in meters',rms,errors[floor(.99*errors.length)],errors.at(-1));
assert(rms<1.37&&errors[floor(.99*errors.length)]<5.1&&errors.at(-1)<84);

function publish(name,bytes){
  const file=name+'-'+sha(bytes).slice(0,12)+'.png';
  writeFileSync(new URL(file,import.meta.url),bytes);
  console.log(file,bytes.length,'bytes');
}
const src=readFileSync(join(process.argv[2],'hrsc_mos_nd5_equ_00n_000w.img'));
assert.equal(sha(src),'8811fc9b92cd8571bb6ee1c14c2a7548c3c5c7254c33b79b373948c147827a37');
const label=src.toString('ascii',0,2*5760);
assert.match(label,/\^IMAGE\s+= 4\b/);
assert.match(label,/COORDINATE_SYSTEM_NAME\s+= PLANETOCENTRIC/);
assert.match(label,/POSITIVE_LONGITUDE_DIRECTION\s+= WEST/);
assert.match(label,/CENTER_LONGITUDE\s+= 0.0/);
assert.match(label,/SAMPLE_PROJECTION_OFFSET\s+= 2879.5/);
assert.match(label,/LINE_PROJECTION_OFFSET\s+= 1439.5/);
// A cell in the global EQUIDISTANT mosaic spans 1/16 degree. The
// central meridian is zero and west longitude decreases to the right.
// Retain brightness, including illumination, as a separate quantity.
// Zero-valued source pixels are not used to infer reflectance.
const data=src.subarray(3*5760);
assert.equal(data.length,5760*2880);
const width=1440,height=720;
const rows=Buffer.alloc((width+1)*height);
let empty=0;
for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  let n=0,sum=0;
  for(let y=j*4;y<j*4+4;y++)for(let x=i*4;x<i*4+4;x++){
    const value=data[y*5760+x];
    if(value){n++;sum+=value}
  }
  if(n)rows[(width+1)*j+i+1]=round(sum/n);else empty++;
}
console.log('Cells without a positive source value',empty,'of',width*height);
publish('phobos-radius',packMoonRegion(grid,w,1024));
publish('phobos-hrsc',fieldPNG(width,height,rows,1,true));

// Run with a directory containing the three original PDS4 binary arrays.
// Their matching labels, channel order and projection are listed in README.md.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';
import {packMoonRegion} from '../moon/pack.mjs';

const root=process.argv[2];
assert(root,'Expected the directory of sol 13 Navcam products');
const sha=b=>createHash('sha256').update(b).digest('hex');
const w=4345,h=1226,n=w*h;
function source(key,rev,bands,stride,digest){
  const f='N_LRGB_0013_'+key+'_0030028_CYL_L_AUTOGENJ'+rev+'.IMG';
  const bytes=readFileSync(join(root,f));
  assert.equal(bytes.length,(2*w+n*bands)*stride);
  assert.equal(sha(bytes),digest);
  return bytes.subarray(2*w*stride);
}
const radiance=source('RZS','03',3,2,'9a4c82ef800f779e3d3125a642852461f7697e0ba1994a809b18a83af67d6427');
const contributor=source('IDX','03',1,2,'b15e47e03e48d4d0547f5021f2bc73f1e981404929b46c6601c030c2ca9e4051');
const xyz=source('XYZ','01',3,4,'33451fb95dd23a6b732221d0af84bfb18e87186ff756770653cb1ef35b4e44ab');
const directory=new URL('navcam/',import.meta.url);
mkdirSync(directory,{recursive:true});
function store(name,b,contents){
  const key='nav-'+name+'-'+sha(b).slice(0,12)+'.png';
  writeFileSync(new URL(key,directory),b);
  console.log(key,b.length,b.readUInt32BE(16),b.readUInt32BE(20),sha(contents));
}
// Only the first two source frames have stereo counterparts.
// A zero sample is missing. The same monotone exposure curve is
// applied to all three bands for display, never to the coordinates.
const tone=Float32Array.from({length:32768},(_,v)=>255*(1-Math.exp(-((v/1430)**1.24))));
const W=2816,H=1024;
const light=Buffer.alloc((W+1)*H);
const preview=Buffer.alloc((W/2+1)*H*3/4);
const stride=W/2+1;
const valid=new Uint8Array(n);
let joined=0;
for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){
  let cr=0,cb=0,count=0;
  const mean=[0,0,0,0],weights=[0,0,0,0];
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const k=(y+j)*w+x+i,id=contributor.readInt16BE(2*k);
    if(id!==1&&id!==2)continue;
    const r=tone[radiance.readInt16BE(2*k)];
    const g=tone[radiance.readInt16BE(2*(k+n))];
    const b=tone[radiance.readInt16BE(2*(k+2*n))];
    if(!r||!g||!b)continue;
    valid[k]=1;
    const lum=(r+2*g+b)/4;
    light[(y+j)*(W+1)+x+i+1]=Math.max(1,Math.round(lum));
    const u=(j>>1)*2+(i>>1);
    mean[u]+=lum;weights[u]++;
    cr+=r-g;cb+=b-g;count++;
  }
  for(let i=0;i<4;i++)if(weights[i]){
    preview[(y/2+(i>>1))*stride+x/2+(i%2)+1]=Math.max(1,Math.round(mean[i]/weights[i]));
  }
  const at=(H/2+y/4)*stride+x/4+1;
  if(count){
    const delta=a=>Math.min(255,Math.max(0,128+Math.round(a/count)));
    preview[at]=delta(cr);preview[at+W/4]=delta(cb);
  }
}
store('view',fieldPNG(W/2,3*H/4,preview,1,true),preview);
store('detail',fieldPNG(W,H,light,1,true),light);

// Store every third pixel in both directions at its original sample
// location. The three rows of coordinates are signed millimeters in
// the site frame. All zeroes mean no measurement, never flat ground.
const cols=928,rows=288,cells=cols*rows;
const samples=Buffer.alloc(6*cells);
let usable=0;
for(let k=0;k<n;k++){
  const x=xyz.readFloatBE(4*k),y=xyz.readFloatBE(4*(k+n)),z=xyz.readFloatBE(4*(k+2*n));
  if(!x&&!y&&!z)continue;
  const id=contributor.readInt16BE(2*k);
  assert(id===1||id===2);joined++;
  const i=k%w,j=Math.floor(k/w)-120;
  if(i%3||j%3||j<0||i>=cols*3||j>=rows*3||!valid[k])continue;
  const d=Math.hypot(x+1.05183,y-.264098,z+1.87699);
  if(!Number.isFinite(d)||d<1.8||d>16)continue;
  const a=(j/3)*cols+i/3;
  samples.writeInt16LE(Math.round(x*1000),2*a);
  samples.writeInt16LE(Math.round(y*1000),2*(a+cells));
  samples.writeInt16LE(Math.round(z*1000),2*(a+2*cells));
  usable++;
}
assert.equal(joined,1637281);
console.log(usable,'retained stereo samples');
store('points',packMoonRegion(samples,cols,1024),samples);

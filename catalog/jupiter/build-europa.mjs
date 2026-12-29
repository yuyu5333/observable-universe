// Reduce the single, pinned USGS Galileo E6 mosaic to a display grid.
// Keep the spatial sampling and reserve zero for missing observations.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';

const folder=process.argv[2];
if(!folder)throw Error('Provide the directory containing the E6 mosaic.');
const hash=buf=>createHash('sha256').update(buf).digest('hex');
const tif=readFileSync(join(folder,'E6ESCRATER01_GalileoSSI_Equi.tif'));
assert.equal(hash(tif),'0d05119e5f01e4874d4f46a058e9a8e3d607759fce91e3b58f9fb9c6d81426b9');
const u64=at=>Number(tif.readBigUInt64LE(at));
assert.equal(tif.readUInt32LE(0),0x002b4949);
const first=u64(8),tags=new Map();
for(let i=0;i<u64(first);i++){
  const p=first+8+20*i;
  tags.set(tif.readUInt16LE(p),u64(p+12));
}
const tag=id=>tags.get(id);
const doubles=(id,n)=>Array.from({length:n},(_,j)=>tif.readDoubleLE(tag(id)+8*j));
assert.deepEqual([256,257,258,259,277,317,322,323,339].map(tag),[1158,450,32,8,1,3,256,256,3]);
assert.deepEqual(doubles(33550,3),[242,242,0]);
assert.deepEqual(doubles(33922,6),[0,0,0,-2605372,-619036,0]);
assert.deepEqual(doubles(34736,8),[0,180,0,0,0,1560800,1560800,0]);

const w=tag(256),h=tag(257),n=tag(322),stride=w+1;
const image=Buffer.alloc(h*stride);
let seen=0;
for(let y=0,k=0;y<h;y+=n)for(let x=0;x<w;x+=n,k++){
  const start=u64(tag(324)+8*k),size=tif.readUInt32LE(tag(325)+4*k);
  const tile=inflateSync(tif.subarray(start,start+size));
  assert.equal(tile.length,4*n*n);
  const row=Buffer.alloc(4*n);
  for(let j=0;j<n&&y+j<h;j++){
    // TIFF floating-point predictor. Undo byte differencing on the
    // whole row, then interleave the four most-significant-first planes.
    let value=0;
    for(let c=0;c<4;c++)for(let i=0;i<n;i++){
      value=(value+tile[(4*j+c)*n+i])&255;
      row[4*i+c]=value;
    }
    for(let i=0;i<n&&x+i<w;i++){
      const sample=row.readFloatBE(4*i);
      if(sample===0)continue;
      assert(sample>0&&sample<1);
      const intensity=1+254*(sample-.06)/.36;
      image[(y+j)*stride+x+i+1]=Math.max(1,Math.min(255,Math.round(intensity)));
      seen++;
    }
  }
}
assert.equal(seen,445060);
const png=fieldPNG(w,h,image);
const file='galileo-e6-'+hash(png).slice(0,12)+'.png';
writeFileSync(new URL(file,import.meta.url),png);
console.log(file,png.length,'bytes,',seen,'valid pixels');

// SLDEM2015. Pack a small region around the Apollo 8 limb into a
// grayscale height field. The input rows are described in README.md.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Specify a folder with rise-5.rows, rise-9.rows and rise-13.rows.');
const hash=createHash('sha256');
const width=28*128,height=12*128,stride=width+1;
const grid=new Int16Array(width*height),data=Buffer.alloc(2*stride*height);
for(const lat of [5,9,13]){
  const bytes=readFileSync(join(dir,'rise-'+lat+'.rows'));
  hash.update(bytes);
  const row=120*256*4;
  assert.equal(bytes.length,1024*row);
  for(let y=0;y<512;y++)for(let x=0;x<width;x++){
    const i=2*y*row+4*(84*256+x*2);
    const sum=bytes.readFloatLE(i)+bytes.readFloatLE(i+4)+bytes.readFloatLE(i+row)+bytes.readFloatLE(i+row+4);
    const z=Math.round(250*sum);
    assert(z>=-5887&&z<=6077);
    const j=y+(lat-5)*128,k=j*width+x;
    const model=(x?grid[k-1]:0)+(j?grid[k-width]:0)-(x&&j?grid[k-width-1]:0);
    grid[k]=z;
    const d=z-model,t=j*stride+x+1;
    data[t]=d&255;data[t+height*stride]=(d>>8)&255;
  }
}
assert.equal(hash.digest('hex'),'e4bcb1c6bbbe6ecf1785d861b70dfc384119a31f77eb68d4c4dce89f99d5ede7');
const png=fieldPNG(width,height*2,data);
const digest=b=>createHash('sha256').update(b).digest('hex');
const out='earthrise-'+digest(png).slice(0,12)+'.png';
writeFileSync(new URL(out,import.meta.url),png);
console.log(out,width,height,png.length,digest(data));

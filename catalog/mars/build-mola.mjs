// Usage: node catalog/mars/build-mola.mjs path/to/mola-file-directory
// MEGT90N000EB.IMG is a geographic array of signed big-endian meters.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { fieldPNG } from '../field.mjs';

const digest=data=>createHash('sha256').update(data).digest('hex');
const raw=readFileSync(join(process.argv[2],'megt90n000eb.img'));
assert.equal(raw.length,5760*2880*2);
assert.equal(digest(raw),'d18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b');
const width=2880,height=1440,row=width+1;
const samples=Buffer.alloc(2*row*height);
let low=Infinity,high=-Infinity;
for(let y=0;y<height;y++){
  let previous=0;
  for(let x=0;x<width;x++){
    // Preserve the native 0–360° east convention and the northern row.
    const k=(2*y*5760+x*2)*2,south=k+2*5760;
    const cell=Math.round((raw.readInt16BE(k)+raw.readInt16BE(k+2)+
      raw.readInt16BE(south)+raw.readInt16BE(south+2))/4);
    low=Math.min(low,cell);high=Math.max(high,cell);
    const delta=cell-previous;
    const index=y*row+x+1;
    samples[index]=delta&255;
    samples[index+height*row]=(delta>>8)&255;
    previous=cell;
  }
}
assert.deepEqual([low,high],[-8135,21159]);
const bytes=fieldPNG(width,height*2,samples);
const name='mola-'+digest(bytes).slice(0,12)+'.png';
writeFileSync(new URL(name,import.meta.url),bytes);
console.log(name,bytes.length,'bytes',digest(samples),'grid SHA-256');

// A small, independently usable global relief for the flight planner.
// Source: the lossless LOLA regions produced by build-global.mjs.
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {packMoonSamples} from '../moon/pack.mjs';
import {globalField} from './read-global.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const src=globalField(),ratio=8,w=5760/ratio,h=2880/ratio;
const sums=new Int32Array(w*h);
for(let y=0;y<2880;y++)for(let x=0;x<5760;x++)
  sums[Math.floor(y/ratio)*w+Math.floor(x/ratio)]+=src[y*5760+x];
const raw=Buffer.alloc(2*w*h);
for(let i=0;i<sums.length;i++)raw.writeInt16LE(Math.round(sums[i]/(ratio*ratio*8)),2*i);
const data=packMoonSamples(raw,w).match(/.{1,120}/g).map(line=>"  '"+line+"'").join('+\n');
const source="// NASA / GSFC LOLA · 8 × 8 means, 4 m units. See README.md.\n"+
  'window.LUNAR_OVERVIEW={packing:1,data:\n'+data+'};\n';
writeFileSync(new URL('overview.js',import.meta.url),source);
console.log(w,h,sha(raw),Buffer.byteLength(source));

// Usage: node catalog/build-maps.mjs moon|eht path/to/originals
// Only remove optional metadata. Compressed scan data and orientation
// stay unchanged. See each catalog's README.md for provenance.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

const [folder,directory]=process.argv.slice(2);
if(!['moon','eht'].includes(folder)||!directory)throw Error('Choose moon or eht and provide the originals directory.');
const digest=data=>createHash('sha256').update(data).digest('hex');
const originals=folder==='moon'?[
  ['lroc','lroc_color_2k.jpg','f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170'],
  ['lola','ldem_3_8bit.jpg','6d93f887e7d8bedfe35ab89ba785e5e3ca12381bd092a5e6abe2c707dda8bb98']
]:[
  ['sgr-a','eso2208-eht-mwa.jpg','43bef2802a78a06ca7dc41089dff623d59da63640a9898c8807f483f9ea84879'],
  ['m87','eso1907a.jpg','c23f0006c68d2c35168c1db870be338dd850f6408e27ae9fcbbec286c08d3dc1']
];
for(const [label,source,sha] of originals){
  const file=readFileSync(join(directory,source));
  assert.equal(digest(file),sha,source+' was not the expected original');
  const parts=[file.subarray(0,2)];
  let i=2;
  while(file[i]===255&&file[i+1]!==218){
    const kind=file[i+1],end=i+file.readUInt16BE(i+2)+2;
    if(kind<=224||kind===238)parts.push(file.subarray(i,end));
    i=end;
  }
  assert.equal(file.readUInt16BE(i),0xffda);
  parts.push(file.subarray(i));
  const bytes=Buffer.concat(parts);
  const name=label+'-'+digest(bytes).slice(0,12)+'.jpg';
  const output=new URL(folder+'/',import.meta.url);
  mkdirSync(output,{recursive:true});
  writeFileSync(new URL(name,output),bytes);
  console.log(name,bytes.length,'bytes');
}

// Usage: node catalog/build-maps.mjs moon|earth|mercury|mars|eht path/to/originals
// Only remove optional metadata. Compressed scan data and orientation
// stay unchanged. See each catalog's README.md for provenance.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

const [folder,directory]=process.argv.slice(2);
if(!['moon','earth','mercury','mars','eht'].includes(folder)||!directory)throw Error('Choose moon, earth, mercury, mars or eht and provide the originals directory.');
const digest=data=>createHash('sha256').update(data).digest('hex');
const originals=folder==='moon'?[
  ['lroc','lroc_color_2k.jpg','f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170'],
  ['lola','ldem_3_8bit.jpg','6d93f887e7d8bedfe35ab89ba785e5e3ca12381bd092a5e6abe2c707dda8bb98']
]:folder==='earth'?[
  ['blue-marble','world.topo.200407.3x5400x2700.jpg','85a24885616097b5e06532b7d8e30fa5d749a782e70ea55971dd8539a0899206'],
  ['black-marble','BlackMarble_2016_01deg_gray.jpg','4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6']
]:folder==='mercury'?[
  ['mdis','mercury_messenger_mdis_basemap_bdr_mosaic_global_1024.jpg','f7a5b7b3e7a7e7b61c0e9267d87432a1c5f3f18282b55e264f14ef2f3bff8d31']
]:folder==='mars'?[
  ['viking','mars_viking_mdim21_clrmosaic_global_1024.jpg','33f5c66b0faa0d8ba716bc142822bd94b105bede80de1e152048e70614ba9847']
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

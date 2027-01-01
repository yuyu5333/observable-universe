// Extract unsigned half-meter LOLA samples from NASA SVS product 4720.
// Usage: node catalog/moon/build-relief.mjs path/to/ldem_16_uint.tif
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {packMoonSamples} from './pack.mjs';

const bytes=readFileSync(process.argv[2]);
assert.equal(createHash('sha256').update(bytes).digest('hex'),'45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62');
assert.equal(bytes.toString('ascii',0,2),'II');
assert.equal(bytes.readUInt16LE(2),42);
const ifd=bytes.readUInt32LE(4),tags=new Map();
for(let i=0;i<bytes.readUInt16LE(ifd);i++){
  const j=ifd+2+i*12;
  tags.set(bytes.readUInt16LE(j),{count:bytes.readUInt32LE(j+4),value:bytes.readUInt32LE(j+8)});
}
const w=5760,h=2880,n=512;
for(const [tag,value] of [[256,w],[257,h],[258,16],[259,1],[274,1],[277,1],[278,1]]){
  assert.equal(tags.get(tag).value,value);
}
assert.equal(tags.get(273).count,h);
assert.equal(tags.get(279).count,h);
const rows=Array.from({length:h},(_,i)=>{
  const start=bytes.readUInt32LE(tags.get(273).value+i*4);
  assert.equal(bytes.readUInt32LE(tags.get(279).value+i*4),2*w);
  assert(start>=8&&start+2*w<=ifd);
  return start;
});
for(const [id,lat,lon] of [
  ['apollo-11',.67416,23.47314],
  ['change-4',-45.4561,177.5885],
  ['change-6',-41.6385,-153.9852],
  ['blue-ghost',18.5623,61.8103]
]){
  const x=Math.floor((lon+180)*16)-n/2,y=Math.floor((90-lat)*16)-n/2;
  const region=Buffer.alloc(2*n*n);
  for(let j=0;j<n;j++){
    const row=rows[j+y];
    for(let i=0;i<n;i++){
      const value=bytes.readUInt16LE(row+2*((x+i+w)%w));
      region.writeUInt16LE(value,(j*n+i)*2);
    }
  }
  const data=packMoonSamples(region,n).match(/.{1,120}/g).map(line=>"  '"+line+"'").join('+\n');
  const file=id+'.js';
  const code="// NASA GSFC / LOLA · 512 × 512 cells · See catalog/moon/README.md\n"+
    "window.LOLA ||= {};\nwindow.LOLA['"+id+"']={x:"+x+",y:"+y+",packing:1,data:\n"+data+"};\n";
  writeFileSync(new URL(file,import.meta.url),code);
  console.log(file,region.length/2,'height samples');
}

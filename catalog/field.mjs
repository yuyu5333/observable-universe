// Lossless container for byte grids. Each row includes a zero filter
// marker. No palette, device profile, timestamps or text chunks.
import { deflateSync, crc32 } from 'node:zlib';
import { strict as assert } from 'node:assert';

function be(n){
  const b=Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(key,b){
  const contents=Buffer.concat([Buffer.from(key),b]);
  return Buffer.concat([be(b.length),contents,be(crc32(contents))]);
}
export function fieldPNG(width,height,samples){
  assert.equal(samples.length,(width+1)*height);
  for(let j=0;j<height;j++)assert.equal(samples[j*(width+1)],0);
  const header=Buffer.concat([be(width),be(height),Buffer.from([8,0,0,0,0])]);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(samples,{level:9})),chunk('IEND',Buffer.alloc(0))
  ]);
}

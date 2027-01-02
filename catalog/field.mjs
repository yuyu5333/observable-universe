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
export function fieldPNG(width,height,samples,channels=1,average=false){
  assert(channels===1||channels===4);
  const pitch=channels*width+1;
  assert.equal(samples.length,pitch*height);
  for(let j=0;j<height;j++)assert.equal(samples[j*pitch],0);
  // PNG filter 3 predicts a sample from its left and upper neighbors.
  // Use it for spatially correlated single-channel fields only.
  if(average){
    assert.equal(channels,1);
    const rows=Buffer.alloc(samples.length);
    for(let j=0;j<height;j++){
      const k=j*pitch;
      rows[k]=3;
      for(let i=k+1;i<k+pitch;i++){
        rows[i]=samples[i]-((samples[i-1]+(j?samples[i-pitch]:0))>>1);
      }
    }
    samples=rows;
  }
  const header=Buffer.concat([be(width),be(height),Buffer.from([8,channels===4?6:0,0,0,0])]);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(samples,{level:9})),chunk('IEND',Buffer.alloc(0))
  ]);
}

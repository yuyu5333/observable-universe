// Reversible row/column predictor and Rice codes in 64-sample blocks.
// The escape code bounds the cost of abrupt terrain or a new row.
import {strict as assert} from 'node:assert';
import {fieldPNG} from '../field.mjs';
export function packMoonSamples(raw,n){
  return codeMoonSamples(raw,n).toString('base64');
}
// Keep regions loadable from the static page, file URLs and the offline
// build. The grayscale container transports data bytes, not brightness.
export function packMoonRegion(raw,n,pitch=n,trailer=null){
  const encoded=codeMoonSamples(raw,n);
  const input=Buffer.alloc(encoded.length+4+(trailer?.length||0));
  input.writeUInt32LE(encoded.length);
  encoded.copy(input,4);
  if(trailer)trailer.copy(input,4+encoded.length);
  const h=Math.ceil(input.length/pitch);
  const rows=Buffer.alloc(h*(pitch+1));
  for(let j=0;j<h;j++)input.copy(rows,j*(pitch+1)+1,j*pitch,(j+1)*pitch);
  return fieldPNG(pitch,h,rows);
}
function codeMoonSamples(raw,n){
  const count=raw.length/2;
  assert.equal(count%n,0);
  const residual=new Uint16Array(count);
  for(let j=0,t=0;j<count/n;j++)for(let i=0;i<n;i++,t++){
    const at=k=>raw.readInt16LE(2*k);
    const delta=at(t)-(i?at(t-1):0)-(j?at(t-n):0)+(i&&j?at(t-n-1):0);
    const d=(delta<<16)>>16;
    residual[t]=(d<<1)^(d>>31);
  }
  const bytes=[];
  let bits=0,size=0;
  function put(value,k){
    bits|=value<<size;
    size+=k;
    while(size>=8){bytes.push(bits&255);size-=8;bits>>>=8}
  }
  for(let a=0;a<count;a+=64){
    const last=Math.min(a+64,count);
    let best=Infinity,k=0;
    for(let b=0;b<16;b++){
      let cost=0;
      for(let i=a;i<last;i++){
        const q=residual[i]>>b;
        cost+=q<16?q+1+b:32;
      }
      if(cost<best){best=cost;k=b}
    }
    put(k,4);
    for(let i=a;i<last;i++){
      const d=residual[i],q=d>>k;
      if(q>=16){put(0,16);put(d,16)}
      else{put(1<<q,q+1);put(d&((1<<k)-1),k)}
    }
  }
  if(size)bytes.push(bits);
  return Buffer.from(bytes);
}

// SLDEM2015 V2.0 PDS3 PC_REAL tiles. Keep the native 1/512° samples.
// Supply original FLOAT.IMG files or the byte ranges in README.md.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {openSync,readSync,closeSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {packMoonRegion} from '../moon/pack.mjs';
const raw=process.argv[2];
if(!raw)throw Error('Specify the input directory');
const digest=b=>createHash('sha256').update(b).digest('hex');
const width=23040,row=4*width;
function tile(name,range,first,lines,hash){
  const path=join(raw,'sldem2015_512_'+name+'_float.img');
  const n=lines*row;
  let values;
  if(existsSync(path)){
    const f=openSync(path,'r');
    values=Buffer.alloc(n);
    try{assert.equal(readSync(f,values,0,n,first*row),n)}
    finally{closeSync(f)}
  }else values=readFileSync(join(raw,range+'.rows'));
  assert.equal(values.length,n);assert.equal(digest(values),hash);
  return values;
}
function extract(id,data,left,n=1024){
  assert.equal(data.length,n*row);
  const grid=Buffer.alloc(n*n*2);
  let lo=Infinity,hi=-Infinity,variance=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const h=data.readFloatLE(j*row+4*(left+i))*1000;
    assert(Number.isFinite(h)&&Math.abs(h)<11500);
    const units=Math.round(h*2);
    grid.writeInt16LE(units,2*(j*n+i));
    lo=Math.min(lo,h);hi=Math.max(hi,h);variance+=(h-units*.5)**2;
  }
  const payload=packMoonRegion(grid,n,n);
  const file=id+'-'+digest(payload).slice(0,12)+'.png';
  writeFileSync(new URL(file,import.meta.url),payload);
  console.log(id,lo,hi,'RMS quantization (m)',Math.sqrt(variance)/n);
  console.log(file,payload.length,'bytes, rows',payload.readUInt32BE(20));
}
// Pixel centers run from just south of 1.25° N to just north of
// 0.75° S. The equator lies between the final north and first south rows.
extract('tranquility',Buffer.concat([
  tile('00n_30n_000_045','apollo-n',14720,640,'d5a9b208f28aa71690e0c87a2b22363650e24ac73c28da963a39c644acd5e7c4'),
  tile('30s_00s_000_045','apollo-s',0,384,'75eca3dd97541856818f89693605e8afe0dc80ff6114d5f784bb51520e2bc3a9')
]),22.625*512);

extract('von-karman',tile('60s_30s_135_180','ce4',7424,1024,
  'd82f2a33275806da0c4edc2fe06087f1660448d087895e0e992069365c8e048e'),41.625*512);
extract('crisium',tile('00n_30n_045_090','bg',5248,1024,
  '1c3a66d97bdf44430e8da2309f260426bf4c7ead1ad657749ca7922160552fb6'),16.125*512);
extract('apollo-basin',tile('60s_30s_180_225','ce6',5568,1024,
  'da66267304f227b28eccf06e469cf577385080dd81cef8ae35f2173ab2d563ef'),25*512);

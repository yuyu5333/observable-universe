// node catalog/mars/build-regions.mjs <directory with the MEG032 and MEG128 .img files>
// Read only the required rows. Elevations are signed big-endian meters.
import {openSync,readSync,closeSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {packMoonRegion} from '../moon/pack.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const regional=[
  ['jezero','megt44n000hb',9657,3079,512,384,-2571,
    '1154f62ba3ecf0505fa1498815131d3408b18f81004784f97a4e6b17d1646303'],
  ['olympus','megt44n180hb',5504,2956,768,640,20270,
    'dcaba2d9a6e3799a8cc277e7ae45a197f9e44a5f303fa2c219c84bce9036c26e'],
  ['marineris','megt00n270hb',3558,1502,768,512,-4299,
    '2f9c1d3f61ffd270a3bf949f301488bb4522e86de98e64172cc6e2b92fa9896e'],
  ['hellas','megt00n000hb',8704,5300,512,320,-6628,
    'fdf47de1a0fbd69f3160a475243c2e8a1d865bada296f951c38d860de1ba323d']
];
const surrounds=[
  ['jezero','megt90n000fb',2126,2001,704,576,-2568,
    '6caf81e022a886a1373c65c9e0b0d2edbbb16536bf3492afffd976a33841ee0e'],
  ['olympus','megt90n000fb',6784,2003,896,576,20283,
    '7d4770ddc9aee22a8286d127bc1788f62f2986fa09d67b73efa8935ac2301209'],
  ['marineris','megt90n000fb',9145,3031,960,576,-4348,
    '375ead853fe05273389843ce990acf863d18f90a5cef5114f4575a9d9f301ce0'],
  ['hellas','megt90n000fb',1872,3957,736,576,-6657,
    'cdc3d1c54494bf7b339380d9c74778dd9c4c6a31b18cabd5edc1e15e141b31ea']
];
for(const [id,file,x,y,w,h,center,hash] of [...regional,...surrounds]){
  const fd=openSync(join(process.argv[2],file+'.img'),'r'),pitch=11520*2;
  const rows=Buffer.alloc(h*pitch);
  for(let n=0;n<rows.length;){
    const r=readSync(fd,rows,n,rows.length-n,y*pitch+n);
    assert(r>0,'Incomplete MOLA image');
    n+=r;
  }
  closeSync(fd);
  assert.equal(sha(rows),hash);
  const samples=Buffer.alloc(w*h*2);
  for(let i=0;i<h;i++)rows.copy(samples,i*w*2,i*pitch+2*x,i*pitch+2*(x+w));
  samples.swap16();
  assert.equal(samples.readInt16LE(w*h+w),center);
  const out=packMoonRegion(samples,w,1024);
  const prefix=file==='megt90n000fb'?'flight/mola32-':'meg128-';
  const name=prefix+id+'-'+sha(out).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),out);
  console.log(JSON.stringify({id,width:w,height:h,rows:out.readUInt32BE(20),
    file:name,bytes:out.length,hash:sha(samples)}));
}

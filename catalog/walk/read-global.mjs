// Decode the checked-in regions with the viewer's pure numerical decoder.
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {strict as assert} from 'node:assert';
const sha=data=>createHash('sha256').update(data).digest('hex');
export function globalField(){
  const root=new URL('../../',import.meta.url);
  const html=readFileSync(new URL('index.html',root),'utf8');
  const unpack=runInNewContext(readFileSync(new URL('src/moon/moon-packing.js',root),'utf8')+'\nreadMoonRegion');
  const w=480,world=new Int16Array(5760*2880);
  const entries=[...html.matchAll(/id="moon-grid-(\d+)" data-map="(catalog\/walk\/regions\/lola-\d+-[a-f0-9]{12}\.png)"/g)];
  assert.equal(entries.length,72);
  entries.forEach(([,id,path],i)=>{
    assert.equal(+id,i);
    const file=readFileSync(new URL(path,root));
    assert(path.includes(sha(file).slice(0,12)));
    assert.equal(file.readUInt32BE(16),w);
    const h=file.readUInt32BE(20),rows=inflateSync(file.subarray(41,-16));
    assert.equal(rows.length,h*(w+1));
    const grid=unpack(rows.filter((_,k)=>k%(w+1)!==0),w,w,1);
    for(let j=0;j<w;j++)world.set(grid.subarray(j*w,j*w+w),
      (Math.floor(i/12)*w+j)*5760+i%12*w);
  });
  assert.equal(sha(world),'d49ad4d79daf9070164e6a28b9a771ce969a236f2f830cf3041d4b5518ae6a66');
  return world;
}

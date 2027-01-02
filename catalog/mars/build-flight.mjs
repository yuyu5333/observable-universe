// A numerical overview and exact, overlapping subsets of the existing
// 8 samples/degree MOLA grid for surface visits over slow connections.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {inflateSync} from 'node:zlib';
import {packMoonRegion} from '../moon/pack.mjs';

const sha=raw=>createHash('sha256').update(raw).digest('hex');
const file=readFileSync(new URL('mola-f5454df6801a.png',import.meta.url));
const raw=inflateSync(file.subarray(41,41+file.readUInt32BE(33)));
assert.equal(sha(raw),'a02bd80e8aef4a939af7afaadbac7d3afc70f9ff90581576255ca02829427b9b');
const w=2880,h=1440,heights=new Int16Array(w*h);
for(let y=0;y<h;y++){
  let level=0;
  for(let x=0;x<w;x++){
    const i=y*(w+1)+x+1;
    const slope=raw[i]|raw[i+h*(w+1)]<<8;
    level+=(slope<<16)>>16;
    assert(level>=-8135&&level<=21159);
    heights[y*w+x]=level;
  }
}
const dir=new URL('flight/',import.meta.url);
mkdirSync(dir,{recursive:true});
function write(id,width,height,get){
  const cells=Buffer.alloc(width*height*2);
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i++)cells.writeInt16LE(get(x,y),i*2);
  const data=packMoonRegion(cells,width,1024);
  const name=id+'-'+sha(data).slice(0,12)+'.png';
  writeFileSync(new URL(name,dir),data);
  console.log(JSON.stringify({id,name,bytes:data.length,rows:data.readUInt32BE(20),digest:sha(cells)}));
}
write('mola1-world',360,180,(x,y)=>{
  let sum=0;
  for(let i=0;i<8;i++)for(let j=0;j<8;j++)sum+=heights[(y*8+i)*w+x*8+j];
  return Math.round(sum/64);
});
// 12 cells of overlap on each edge let the viewer scroll into the
// next area without a discontinuity while that file is in flight.
for(let i=0;i<32;i++){
  const u=i%8*360-12,v=Math.floor(i/8)*360-12;
  write('mola8-'+i,384,384,(x,y)=>heights[Math.min(h-1,Math.max(0,v+y))*w+(w+x+u)%w]);
}
for(const north of [true,false]){
  const start=north?0:h-56;
  write('mola8-'+(north?'north':'south'),w+2,56,(x,y)=>heights[(start+y)*w+(x+w-1)%w]);
}

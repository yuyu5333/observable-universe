// Extract the USGS Mars 2020 TRN HiRISE terrain. No imagery or tags
// are carried into the site. Pass the original uncompressed GeoTIFF.
import {openSync,readSync,closeSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {packMoonRegion} from '../moon/pack.mjs';
import {sites} from './windows.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const fd=openSync(process.argv[2],'r');
function read(start,length){
  const data=Buffer.allocUnsafe(length);
  for(let n=0;n<length;){
    const bytes=readSync(fd,data,n,length-n,start+n);
    assert(bytes>0,'Incomplete GeoTIFF');
    n+=bytes;
  }
  return data;
}
const head=read(0,172609);
assert.equal(sha(head),'81f630ce3680d12bacf102e78f8ac3ab80c99fccb1493fde650a3680910d41b1');
const pitch=21400*4,first=8192,last=16384;
for(let j=first;j<last;j++){
  assert.equal(head.readUInt32LE(218+j*4),pitch);
  assert.equal(head.readUInt32LE(86170+j*4),head.length+j*pitch);
}
const source=read(head.length+first*pitch,(last-first)*pitch);
closeSync(fd);
assert.equal(sha(source),'fe9e1b1b96134e349205a787608d6c7d3a03c418823d2520ab34d43ca76b2cb1');
function extract(id,left,top,step,width,height){
  const cells=Buffer.alloc(width*height*2);
  let min=Infinity,max=-Infinity,missing=0;
  for(let j=0,p=0;j<height;j++)for(let i=0;i<width;i++,p+=2){
    const start=(top-first+j*step)*pitch+4*(left+i*step);
    let sum=0,count=0;
    for(let y=0;y<step;y++)for(let x=0;x<step;x++){
      const z=source.readFloatLE(start+y*pitch+x*4);
      if(z<-1e20)continue;
      assert(z>=-3000&&z<=-1000);
      sum+=z;count++;
    }
    // Five-centimeter storage increments around -2400 m. The storage
    // increment does not describe the vertical accuracy of the survey.
    if(count){
      const v=Math.round((sum/count+2400)*20);
      min=Math.min(v,min);max=Math.max(v,max);
      cells.writeInt16LE(v,p);
    }else{
      missing++;cells.writeInt16LE(-32768,p);
    }
  }
  if(step===1)assert.equal(missing,0);
  const out=packMoonRegion(cells,width,1024);
  const name='jezero-'+id+'-'+sha(out).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),out);
  console.log(JSON.stringify({id,left,top,step,width,height,rows:out.readUInt32BE(20),
    file:name,bytes:out.length,hash:sha(cells),min,max,missing}));
}
extract('basin',2048,8192,16,1152,512);
sites.forEach(([x,y],i)=>extract(i,x,y,1,1024,1024));

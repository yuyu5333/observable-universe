// Build one-meter illumination samples for the two Jezero traverses.
// Pass the original USGS orthoimage GeoTIFF or a directory of cropped
// row strips. The same hash protects the samples in both cases.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {openSync,readSync,readFileSync,statSync,closeSync,writeFileSync} from 'node:fs';
import {fieldPNG} from '../field.mjs';
import {sites} from './windows.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const source=process.argv[2],parts=statSync(source).isDirectory();
const fd=parts?null:openSync(source,'r');
function read(start,length){
  const data=Buffer.allocUnsafe(length);
  for(let n=0;n<length;){
    const bytes=readSync(fd,data,n,length-n,start+n);
    assert(bytes>0,'Truncated orthoimage');
    n+=bytes;
  }
  return data;
}
const header=parts?readFileSync(source+'/metadata.bin'):read(0,1032257);
assert.equal(sha(header),'3162ac35eb0cc1509bf7db5f5e801803b7f087a0f8ecb96bb044437cf13c7ded');
const left=5248,top=8960,width=10240,height=6144;
const swath=Buffer.alloc(width*height),row=4*width,check=createHash('sha256');
for(let j=0;j<height;j+=128){
  const r=4*(j+top),pitch=85600;
  for(let k=r;k<r+512;k++){
    assert.equal(header.readUInt32LE(372+4*k),pitch);
    assert.equal(Number(header.readBigUInt64LE(344180+8*k)),header.length+pitch*k);
  }
  const strip=parts?readFileSync(source+'/jezero-'+r+'.u8'):Buffer.allocUnsafe(row*512);
  if(!parts){
    const block=read(header.length+r*pitch,512*pitch);
    for(let i=0;i<512;i++)block.copy(strip,row*i,4*left+pitch*i,4*left+pitch*i+row);
  }
  assert.equal(strip.length,row*512);check.update(strip);
  for(let y=0;y<128;y++)for(let x=0;x<width;x++){
    let sum=0,n=0;
    for(let k=4*(row*y+x),b=k+4*row;k<b;k+=row)for(let i=k;i<k+4;i++){
      if(strip[i]){sum+=strip[i];n++}
    }
    if(n)swath[width*(j+y)+x]=Math.round(sum/n);
  }
}
if(!parts)closeSync(fd);
assert.equal(check.digest('hex'),'645c7794fc996d844b56b51b1c24c1ab99b32f69289bb8653c71bfd1e074089e');
function pack(id,x,z,w,h,step){
  const pixels=Buffer.alloc(w*h),pitch=w+1,rows=Buffer.alloc(pitch*h);
  let missing=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    let sum=0,n=0;
    const p=(z-top+step*j)*width+x-left+step*i;
    for(let k=p;k<p+step*width;k+=width)for(let a=k;a<k+step;a++){
      if(swath[a]){sum+=swath[a];n++}
    }
    if(!n)missing++;
    const value=n?Math.round(sum/n):0;
    pixels[j*w+i]=value;
    rows[j*pitch+1+i]=value;
  }
  assert.equal(missing,0);
  const out=fieldPNG(w,h,rows,1,true);
  const file='tone-'+id+'-'+sha(out).slice(0,12)+'.png';
  writeFileSync(new URL('./flight/'+file,import.meta.url),out);
  console.log(JSON.stringify({id,file,bytes:out.length,digest:sha(pixels),missing}));
}
pack('basin',left,top,1280,768,8);
sites.forEach(([x,z],i)=>pack(i,x,z,1024,1024,1));

// Radiance and cloud sample cache for a distant terrestrial disk.
// JPEG decoding is only required for regenerating this data file.
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';
const sharp=createRequire(import.meta.url)('sharp');
const dirname=new URL('../earth/',import.meta.url);
const sha=data=>createHash('sha256').update(data).digest('hex');
const input=(name,hash,ext='jpg')=>{
  const data=readFileSync(new URL(name+'-'+hash.slice(0,12)+'.'+ext,dirname));
  assert.equal(sha(data),hash);return data;
};
const w=180,h=90,pitch=w+1,plane=pitch*h;
const fields=Buffer.alloc(5*plane);
async function nasa(name,digest,step,channels,start){
  const {data,info}=await sharp(input(name,digest)).raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,w*step);assert.equal(info.height,h*step);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    for(let c=0;c<channels;c++){
      let sum=0;
      for(let y=j*step;y<(j+1)*step;y++)for(let x=i*step;x<(i+1)*step;x++)
        sum+=data[(y*info.width+x)*info.channels+c];
      fields[plane*(start+c)+j*pitch+i+1]=Math.round(sum/(step*step));
    }
  }
}
await nasa('blue-marble','85a24885616097b5e06532b7d8e30fa5d749a782e70ea55971dd8539a0899206',30,3,0);
await nasa('black-marble','5dead02d6f43b5b4dabfa4b798b3f21845bdf348586bef8689549e4b57e30d69',20,1,3);
const file=input('gfs','8cf3423c5cfbc4ec5aa6297156ae83a1f7208a4ed225b02165da6224ec2a9c99','png');
const cover=inflateSync(file.subarray(41,-16));
assert.equal(cover.length,1441*721);
// Cloud coverage is node-centered. Integrate half of the outer edges.
for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  let sum=0;
  for(let y=0;y<=8;y++)for(let x=0;x<=8;x++){
    const p=(j*8+y)*1441+(i*8+x)%1440+1;
    sum+=cover[p]*(y===0||y===8?.5:1)*(x===0||x===8?.5:1);
  }
  fields[4*plane+j*pitch+i+1]=Math.round(sum/64);
}
const body=fieldPNG(w,h*5,fields);
const name='earth-'+sha(body).slice(0,12)+'.png';
writeFileSync(new URL(name,import.meta.url),body);
console.log(name,body.length,sha(fields));

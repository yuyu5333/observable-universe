// Rebuild from the four OPAL Cycle 22, rotation B FITS mosaics.
// See README.md for archive URLs and the revised I/F calibration factors.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';

const folder=process.argv[2];
if(!folder)throw Error('Provide the directory with the four original FITS files.');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const inputs=[
  ['F631N',0.00535,'c8f79e06454c2a2980f9ff938b3981d59ff947d1ca8444f414a432bc469d97db'],
  ['F502N',0.00499,'28722d4f838a42b79b0f9861cabb1c6fef609869c55dfa00e103a2e7fca7911e'],
  ['F395N',0.00475,'ad2e01ae818a13deebace87f34c4bc04fb0aba33449a0ae502d9ebcbc3d38e4c'],
  ['FQ889N',0.00153,'00f0deadff17d93a1584adabf68371a28444c6a1c8c0b461ad8080e55cfd4f8e']
];

const width=1800,height=900,pitch=width*2+1;
const samples=Buffer.alloc(pitch*height*4);
const rgb=new Uint8ClampedArray(width*height*3);
for(const [channel,[name,factor,digest]] of inputs.entries()){
  const data=readFileSync(join(folder,'b'+name.match(/[0-9]+/)[0]+'.fits'));
  assert.equal(hash(data),digest,name+' original file');
  assert.equal(data.length,2880+4*3600*1800);
  const header=data.subarray(0,2880).toString('ascii').match(/.{80}/g);
  const get=key=>header.find(l=>l.slice(0,8).trim()===key)?.split('=')[1].split('/')[0].replaceAll("'","").trim();
  assert.equal(get('SIMPLE'),'T');assert.equal(get('BITPIX'),'-32');assert.equal(get('NAXIS'),'2');
  assert.equal(get('NAXIS1'),'3600');assert.equal(get('NAXIS2'),'1800');
  assert.equal(get('FILTER'),name);assert.equal(get('DATE-OBS').slice(0,10),'2015-01-19');
  assert(header.some(l=>l.trim()==='END'));
  const pixel=(x,y)=>data.readFloatBE(2880+4*(x+y*3600));
  // The first stored rows are in the north. Include only complete 2 × 2
  // bins within ±79.8 degrees. A row of zeros denotes missing coverage.
  let count=0;
  for(let j=51;j<849;j++){
    let prev=0;
    for(let i=0;i<width;i++){
      const x=i*2,y=j*2;
      const mean=(pixel(x,y)+pixel(x+1,y)+pixel(x,y+1)+pixel(x+1,y+1))*.25;
      const sample=Math.round(mean*factor*1000);
      assert(sample>0&&sample<2048,'Expected positive I/F in each measured cell');
      const delta=sample-prev,k=1+i+(channel*height+j)*pitch;
      samples[k]=delta&255;
      samples[k+width]=(delta>>8)&255;
      if(channel<3)rgb[(j*width+i)*3+channel]=255*(sample-[495,376,135][channel])*[.00236,.00198,.00180][channel];
      prev=sample;count++;
    }
  }
  assert.equal(count,1436400);
}
assert.equal(hash(samples),'529efed0e73e4e3ddf852270d4d653d8205e321e0c9bc64f117d8588354067e9');
const out=fieldPNG(width*2,height*4,samples);
const filename='opal-2015b-'+hash(out).slice(0,12)+'.png';
writeFileSync(new URL(filename,import.meta.url),out);
console.log(filename,out.length,'bytes');

// Render a tiny equatorial view for the flight picker. Its own light
// and orientation are illustrative. No second survey is needed at startup.
const n=112,stride=4*n+1,ratio=66854/71492;
const disk=Buffer.alloc(stride*n);
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=(2*i+1-n)/n,y=(n-2*j-1)/(n*ratio);
  const det=1-x*x-y*y;
  if(det<=0)continue;
  const z=Math.sqrt(det);
  const u=Math.floor(width*(1-119/360+Math.atan2(x,z)/(2*Math.PI)));
  const v=Math.floor(height*(.5-Math.atan2(y/ratio,Math.hypot(x,z))/Math.PI));
  const light=Math.max(0,-.58*x+.3*y+.757*z);
  const gain=.08+.97*Math.sqrt(light)*Math.pow(z,.115);
  const p=j*stride+1+i*4;
  const k=(v*width+u)*3;
  for(let c=0;c<3;c++)disk[p+c]=Math.min(255,Math.round(rgb[k+c]*gain));
  disk[p+3]=Math.min(255,Math.round(255*n*det/4));
}
const thumb=fieldPNG(n,n,disk,4);
const label='disk-'+hash(thumb).slice(0,12)+'.png';
writeFileSync(new URL(label,import.meta.url),thumb);
console.log(label,thumb.length,'bytes');

// Usage: node catalog/earth/build-dawn.mjs DIRECTORY
// Read the grayscale Black Marble 2016 GeoTIFFs. These are byte grids
// encoded in RGB. Only read the latitude band beneath the ISS replay.
import { readFileSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { fieldPNG } from '../field.mjs';

const digest=b=>createHash('sha256').update(b).digest('hex');
const pins={
  A1:'6a1681c761254063240b057bdcf798ff4f502a8a94f89d83b9418cc41871c55a',
  B1:'552db6766399fe5aabb22886095679ced26deb3c71f5112b710329e6ee00b77c',
  C1:'ad8275a71fdb1f7c406cb11a61cffed3794afddd06913d5a7ebff4d7059a9237',
  D1:'719db9af7dc1ecdea4081445beb43408f8a6e0c5fa229c2d1b3950d132686a86'
};

// Decode one horizontal strip. The TIFF LZW table switches code size
// one entry before the power of two. Dictionary words refer to earlier
// runs in the strip, including the one-byte overlap case.
function decoder(){
  const offset=new Uint32Array(4096),length=new Uint16Array(4096);
  const rgb=Buffer.alloc(21600*3);
  return strip=>{
    let next=258,bits=9,p=0,q=0,prev=0;
    while(q<rgb.length){
      const i=p>>3;
      const bytes=(strip[i]<<16)|(strip[i+1]<<8)|strip[i+2];
      const code=(bytes>>>(24-bits-(p&7)))&((1<<bits)-1);
      p+=bits;
      assert(p<=strip.length*8);
      if(code===257)break;
      if(code===256){bits=9;next=258;prev=q;continue}
      const begin=q;
      if(code<256)rgb[q++]=code;
      else{
        assert(code<=next);
        const n=code===next?q-prev+1:length[code];
        const start=code===next?prev:offset[code];
        for(let k=0;k<n;k++)rgb[q++]=rgb[start+k];
      }
      if(begin>prev){
        offset[next]=prev;length[next++]=begin-prev+1;
        if(next===(1<<bits)-1&&bits<12)bits++;
      }
      prev=begin;
    }
    assert.equal(q,rgb.length);
    return rgb;
  };
}
const h=1280,w=1920,stride=360*80;
const belt=Buffer.alloc(h*stride);
for(const [key,sha] of Object.entries(pins)){
  const bytes=readFileSync(join(process.argv[2],key+'.tif'));
  assert.equal(digest(bytes),sha,'unrecognized input '+key);
  const fields={};
  for(let p=10;p<10+12*bytes.readUInt16LE(8);p+=12){
    fields[bytes.readUInt16LE(p)]=bytes.readUInt32LE(p+8);
  }
  const west='ABCD'.indexOf(key[0])*90;
  assert.deepEqual([fields[256],fields[257],fields[259],fields[277],fields[278],fields[317]],[21600,21600,5,3,1,1]);
  assert.equal(bytes.readDoubleLE(fields[33922]+24),west-180);
  assert.equal(bytes.readDoubleLE(fields[33922]+32),90);
  assert.equal(bytes.readDoubleLE(fields[33550]),1/240);
  const decode=decoder(),sum=new Uint32Array(7200);
  for(let y=0;y<h;y++){
    sum.fill(0);
    for(let j=0;j<3;j++){
      const row=39*240+3*y+j;
      const p=bytes.readUInt32LE(fields[273]+4*row),n=bytes.readUInt32LE(fields[279]+4*row);
      const triplets=decode(bytes.subarray(p,p+n));
      for(let i=0;i<21600;i++){
        const value=triplets[3*i];
        sum[Math.floor(i/3)]+=value*value;
      }
    }
    // RMS preserves isolated light sources. Quantize in steps of 4.
    for(let i=0;i<7200;i++)belt[y*stride+west*80+i]=Math.min(255,Math.round(Math.sqrt(sum[i])/12)*4);
  }
}

const passes=[-105,-128,-152,-175,162,138,115,92,69,45,22,-1,-25,-48,-71,-94];
for(const [index,lon] of passes.entries()){
  const west=(lon+180-9)*80;
  const field=Buffer.alloc(h*(w+1));
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++)field[j*(w+1)+i+1]=belt[j*stride+(west+i+stride)%stride];
  }
  const encoded=fieldPNG(w,h,field);
  const name='dawn-'+index+'-'+digest(encoded).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),encoded);
  console.log('<img hidden alt="" id="dawn-'+index+'" data-map="catalog/earth/'+name+'" data-west="'+(lon-9)+'">');
}

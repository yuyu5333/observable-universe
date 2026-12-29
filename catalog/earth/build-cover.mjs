// Usage: node catalog/earth/build-cover.mjs path/to/gfs-files
// Read two specific NOAA GFS messages, not arbitrary GRIB2 files.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fieldPNG } from '../field.mjs';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

const digest=data=>createHash('sha256').update(data).digest('hex');
const width=1440,height=721;
function unpack(name,sha,code,level,binary,decimal,len,upper){
  const msg=readFileSync(join(process.argv[2],name+'.grb2'));
  assert.equal(digest(msg),sha);
  const sections={};
  for(let p=16;p<msg.length-4;p+=msg.readUInt32BE(p)){
    sections[msg[p+4]]=msg.subarray(p,p+msg.readUInt32BE(p));
  }
  const {3:grid,4:field,5:packing,6:bitmap,7:values}=sections;
  assert.deepEqual([grid.readUInt32BE(30),grid.readUInt32BE(34),grid[71]],[width,height,0]);
  assert.deepEqual([field[9],field[10],field[22]],[6,code,level]);
  assert.deepEqual([packing.readUInt16BE(9),packing[47],packing[48],bitmap[5]],[3,2,len,255]);
  assert.deepEqual([packing.readFloatBE(11),packing.readUInt16BE(15),packing.readUInt16BE(17)],[0,binary,decimal]);

  // Template 5.3. Restore second-order spatial differences after unpacking
  // the three byte-aligned descriptor arrays. This grid has no missing cells.
  const count=packing.readUInt32BE(31);
  const first=values.readUIntBE(5,len),second=values.readUIntBE(5+len,len);
  const low=values.readUIntBE(5+2*len,len);
  const sign=1<<(8*len-1),minimum=(low&sign?-1:1)*(low&(sign-1));
  let pos=(5+3*len)*8;
  function bits(n){
    let v=0;
    for(let i=0;i<n;i++,pos++)v=(v<<1)|((values[pos>>3]>>(7-(pos&7)))&1);
    return v;
  }
  function groups(n,offset=0,scale=1){
    const column=Uint32Array.from({length:count},()=>offset+scale*bits(n));
    pos=(pos+7)&~7;
    return column;
  }
  const refs=groups(packing[19]);
  const sizes=groups(packing[36],packing[35]);
  const lengths=groups(packing[46],packing.readUInt32BE(37),packing[41]);
  lengths[count-1]=packing.readUInt32BE(42);

  const samples=new Float64Array(width*height);
  let index=0,prev2=0,prev=0;
  for(let g=0;g<count;g++){
    for(let j=0;j<lengths[g];j++,index++){
      const diff=refs[g]+bits(sizes[g])+minimum;
      const value=index===0?first:index===1?second:diff+2*prev-prev2;
      assert(value>=0&&value<=upper,'invalid cloud value');
      samples[index]=value*2**binary/10**decimal;
      prev2=prev;prev=value;
    }
  }
  assert.equal(index,width*height);
  assert.equal(Math.ceil(pos/8),values.length);
  return samples;
}

const cover=unpack('tcdc','013d61bf20172d27bc98d8db5131c14fa291665f798334b79eff168d4288501b',1,10,0,1,2,1000);
const water=unpack('cwat','3d71e5a44d96832e3926cbea18163c7513019bfe281c87d5e434e8cc88acef3d',6,200,4,5,3,131071);
// A grayscale PNG is a lossless container for this quantized display
// field. Preserve the native grid with its 0° column and both poles.
// This response curve gives thin clouds lower opacity at equal coverage.
const samples=Buffer.alloc((width+1)*height);
for(let k=0;k<cover.length;k++){
  const fraction=cover[k]/100,w=water[k];
  const opacity=w>0?fraction*Math.sqrt(w/(w+.19*fraction)):0;
  samples[k+1+Math.floor(k/width)]=Math.round(255*opacity);
}
const encoded=fieldPNG(width,height,samples);
const name='gfs-'+digest(encoded).slice(0,12)+'.png';
writeFileSync(new URL(name,import.meta.url),encoded);
console.log(name,encoded.length,'bytes',digest(samples),'grid SHA-256');

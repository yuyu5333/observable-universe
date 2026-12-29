// Extract unresampled windows from the original USGS GeoTIFFs.
// Only these pinned, little-endian, uncompressed rasters are supported.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';

const source=process.argv[2],n=1024;
if(!source)throw Error('Provide the directory containing the three GeoTIFFs.');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sites=[
  ['europa','pwyll',-25.2,271.4,'a323f0c9ccb47d5af9902ea8297fe81f9a9708795645b80801f103c3f7c9a624'],
  ['ganymede','galileo-regio',45,127,'da47087e75bc530456d8206d5100ad3c687706353700b0cb44a8400957005a33'],
  ['callisto','valhalla',14.7,56,'e1f0bd2e0e05de605d067d6b5f5ededddaf31ca6c064562a1ca770f15a7dbaa3']
];
for(const [id,name,lat,west,digest] of sites){
  const tif=readFileSync(join(source,id+'.tif'));
  assert.equal(sha(tif),digest,'Original source for '+id);
  const u16=i=>tif.readUInt16LE(i),u32=i=>tif.readUInt32LE(i);
  assert.equal(u32(0),0x002a4949);
  const first=u32(4),fields=new Map();
  for(let j=0;j<u16(first);j++){
    const p=first+2+12*j;
    fields.set(u16(p),{n:u32(p+4),type:u16(p+2),value:u32(p+8)});
  }
  const val=tag=>fields.get(tag).value;
  const doubles=tag=>{
    const {n,type,value}=fields.get(tag);
    assert.equal(type,12);
    return Array.from({length:n},(_,i)=>tif.readDoubleLE(value+8*i));
  };
  const w=val(256),h=val(257),channels=val(277);
  assert([1,3].includes(channels));
  assert.equal(val(259),1);assert.equal(val(278),1);assert.equal(val(284),2);
  assert.equal(fields.get(273).n,channels*h);
  for(let c=0;c<channels;c++)assert.equal(channels===1?val(258):u16(val(258)+2*c),8);
  const [pitch,dy]=doubles(33550),[,,,x0,y0]=doubles(33922);
  const [,meridian,,,,radius]=doubles(34736);
  assert.equal(pitch,dy);assert.equal(meridian,180);
  // Standard parallel 0. The tie point refers to the outer corner of
  // pixel (0,0). Report the exact normalized footprint to the viewer.
  const q=radius/pitch,rad=Math.PI/180;
  const x=Math.round((360-west-meridian)*rad*q-x0/pitch)-n/2;
  const y=Math.round(y0/pitch-lat*rad*q)-n/2;
  assert(x>=0&&x+n<=w&&y>=0&&y+n<=h);
  const u=.5+(x+x0/pitch)/(2*Math.PI*q),v=.5+(y-y0/pitch)/(Math.PI*q);
  const span=n/(2*Math.PI*q);
  const stride=channels===1?1:4,rowSize=1+n*stride;
  const rows=Buffer.alloc(n*rowSize);
  for(let j=0;j<n;j++){
    const k=j*rowSize+1;
    for(let c=0;c<channels;c++){
      const row=y+j+c*h;
      assert.equal(u32(val(279)+4*row),w);
      const offset=u32(val(273)+4*row)+x;
      assert(offset+n<=tif.length);
      for(let i=0;i<n;i++)rows[k+i*stride+c]=tif[offset+i];
    }
    if(stride===4)for(let i=0;i<n;i++)rows[k+i*stride+3]=255;
  }
  const png=fieldPNG(n,n,rows,stride),file=name+'-'+sha(png).slice(0,12)+'.png';
  writeFileSync(new URL(file,import.meta.url),png);
  console.log(file,png.length,'bytes',x,y,[u,v,span].map(a=>Number(a.toFixed(10))));
}

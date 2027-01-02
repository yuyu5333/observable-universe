// Crop the PDS3 NAC stereo products without resampling. See README.md.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {packMoonSamples,packMoonRegion} from '../moon/pack.mjs';
const raw=process.argv[2];
assert(raw,'Pass the directory containing the original PDS IMG files.');
const rad=Math.PI/180;
const sources=[
  ['apollo-11',.67416,23.47314,'NAC_DTM_APOLLO11_E008N0234','cfdd25a32cabc3ef6306269a59b7d466c09fbd7b83f6b9dfdb7ee24df78eee44'],
  ['change-4',-45.4561,177.5885,'NAC_DTM_CHANGE4_E458S1775','b1ab56d958e706a647b7a13693273d02807582b5c9c2652c7199fe15d3a3b18d'],
  ['change-6',-41.6385,206.0148,'NAC_DTM_CHANGE6_E421S2060','a35750d95c98be637bd8378cf5b27135201c40ff6989b0c2c6f4cfc7f92d08fc'],
  ['blue-ghost',18.5623,61.8103,'NAC_DTM_CRISHORSE_E186N0618','8c27bc130d80d1f5948205fc22ac4ec4e32e0b6adfd32b615e0c1861372306ab']
];
const selected=process.argv[3];
if(selected)assert(sources.some(([id])=>id===selected),'Unknown landing site');
for(const [id,lat,lon,name,hash] of sources){
  if(selected&&selected!==id)continue;
  const file=readFileSync(join(raw,name+'.IMG'));
  assert.equal(createHash('sha256').update(file).digest('hex'),hash,name);
  const label=file.toString('ascii',0,6400);
  const get=k=>label.match(new RegExp('^\\s*'+k+'\\s*=\\s*([^\\s]+)','m'))?.[1];
  const num=k=>Number(get(k));
  const res=num('MAP_RESOLUTION'),width=num('LINE_SAMPLES'),rows=num('LINES');
  const step=Math.round(num('MAP_SCALE')),cos=Math.cos(num('CENTER_LATITUDE')*rad);
  assert.equal(get('PRODUCT_ID'),name);
  assert.equal(get('MAP_PROJECTION_TYPE'),'EQUIRECTANGULAR');
  assert.equal(get('POSITIVE_LONGITUDE_DIRECTION'),'EAST');
  assert.equal(get('SAMPLE_TYPE'),'PC_REAL');
  assert.equal(num('SAMPLE_BITS'),32);
  assert.equal(num('RECORD_BYTES'),width*4);
  assert.equal(num('\\^IMAGE'),2);
  assert.equal(file.length,4*width*(rows+1));
  assert(Math.abs(step*res-1737400*rad)<.0001);
  // Offsets address the CENTER of zero-based pixel (0,0). The standard
  // parallel scales longitude only. Latitude is relative to the equator.
  const x=num('SAMPLE_PROJECTION_OFFSET')+res*cos*(lon-num('CENTER_LONGITUDE'));
  const z=num('LINE_PROJECTION_OFFSET')-res*lat;
  const dx=step*Math.cos(lat*rad)/cos;
  const half=Math.ceil(512/step),n=2*half+1;
  const x0=Math.round(x)-half,z0=Math.round(z)-half;
  assert(x0>=0&&z0>=0&&x0+n<=width&&z0+n<=rows);
  const height=(i,j)=>file.readFloatLE(4*(width*(z0+j+1)+x0+i));
  const base=Math.round(height(half,half)),data=Buffer.alloc(n*n*2);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const meters=height(i,j);
    assert(Number.isFinite(meters)&&Math.abs(meters)<15000,'missing elevation');
    data.writeInt16LE(Math.round((meters-base)*100),2*(i+j*n));
  }
  const meta=JSON.stringify({n,step,dx,x:x-x0,z:z-z0,base});
  const parts=packMoonSamples(data,n).match(/.{1,120}/g).map(line=>"  '"+line+"'").join('+\n');
  const code="// NASA / GSFC / Arizona State University · "+name+" · See README.md\n"+
    "window.LUNAR_NAC ||= {};\nwindow.LUNAR_NAC['"+id+"']={..."+meta+",packing:1,data:\n"+parts+"};\n";
  writeFileSync(new URL(id+'.js',import.meta.url),code);
  console.log(id,meta,height(half,half));
  approach(id,file,width,rows,x,z,step,base);
}

// A wider landing approach. Keep the native NAC pixel centers, thinning
// Apollo by two to cover the ship's approach without shipping a full DTM.
// Apollo is near the east edge of the product, so shift that crop west.
function approach(id,file,width,rows,x,z,step,base){
  const n=768,skip=step===2?2:1,west=step===2?128:0;
  const left=Math.round(x)-skip*(n/2+west),top=Math.round(z)-skip*n/2;
  assert(left>=0&&top>=0&&left+n*skip<=width&&top+n*skip<=rows);
  const data=Buffer.alloc(n*n*2);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const v=file.readFloatLE(4*((1+top+j*skip)*width+left+i*skip));
    assert(Number.isFinite(v)&&Math.abs(v-base)<1800,'missing or invalid NAC height');
    data.writeInt16LE(Math.round((v-base)*16),2*(i+j*n));
  }
  const hash=b=>createHash('sha256').update(b).digest('hex');
  const png=packMoonRegion(data,n),name='nac-'+id+'-'+hash(png).slice(0,12)+'.png';
  writeFileSync(new URL('../lunar-places/'+name,import.meta.url),png);
  console.log(name,png.length,png.readUInt32BE(20),hash(data));
}

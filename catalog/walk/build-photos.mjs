// Reduce native PDS3 orthophoto samples to display luminance.
// Supply either the original IMG files or the two ranges in README.md.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,openSync,closeSync,readSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fieldPNG} from '../field.mjs';

const raw=process.argv[2];
assert(raw,'Pass the directory containing the PDS orthophotos.');
const page=new URL('../../index.html',import.meta.url);
let html=readFileSync(page,'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
const sources=[
  ['apollo-11',.67416,23.47314,'APOLLO11_M150361817_50CM','c5f65395e86e9929dde14cc28fa8ef60dfc08b7dc13d5f204f3d41ecf529257a'],
  ['change-4',-45.4561,177.5885,'CHANGE4_M1303619844_140CM','61252eda90d86842d07aaab056a300b088030fe13426cd3577de84f1d9df8a91'],
  ['change-6',-41.6385,206.0148,'CHANGE6_M1487691414_110CM','28a0998f1c9a6fbf6b000c0c512f65c35ac19af000d6ed974f65b455467caa18'],
  ['blue-ghost',18.5623,61.8103,'CRISHORSE_MOSAIC_110CM','687968d84058761a19efb8c5c69ff04ae8aba031921af1933fbc27c081facd4d']
];
const selected=process.argv[3];
if(selected)assert(sources.some(([id])=>id===selected),'Unknown landing site');
for(const [id,lat,lon,product,hash] of sources){
  if(selected&&selected!==id)continue;
  const name='NAC_DTM_'+product,img=join(raw,name+'.IMG');
  function readRange(offset,size,suffix){
    if(!existsSync(img))return readFileSync(join(raw,suffix));
    const file=openSync(img,'r'),data=Buffer.alloc(size);
    try{assert.equal(readSync(file,data,0,size,offset),size)}finally{closeSync(file)}
    return data;
  }
  const label=readRange(0,8192,product+'.label').toString('ascii');
  const get=k=>label.match(new RegExp('^\\s*'+k+'\\s*=\\s*([^\\s]+)','m'))?.[1];
  const num=k=>Number(get(k));
  const rad=Math.PI/180,cos=Math.cos(num('CENTER_LATITUDE')*rad);
  const res=num('MAP_RESOLUTION'),step=Math.round(num('MAP_SCALE')*100)/100;
  const signed=get('SAMPLE_TYPE')==='LSB_INTEGER';
  assert.equal(get('PRODUCT_ID'),name);
  assert.equal(get('MAP_PROJECTION_TYPE'),'EQUIRECTANGULAR');
  assert.equal(get('POSITIVE_LONGITUDE_DIRECTION'),'EAST');
  assert(signed||get('SAMPLE_TYPE')==='LSB_UNSIGNED_INTEGER');
  assert.equal(num('SAMPLE_BITS'),16);
  const row=num('RECORD_BYTES');
  assert.equal(row,num('LINE_SAMPLES')*2);
  assert.equal(num('\\^IMAGE'),2);
  const x=num('SAMPLE_PROJECTION_OFFSET')+res*cos*(lon-num('CENTER_LONGITUDE'));
  const z=num('LINE_PROJECTION_OFFSET')-res*lat;
  const half=Math.round(384/step),n=half*2+1;
  const x0=Math.round(x)-half,z0=Math.round(z)-half;
  assert(x0>=0&&z0>=0&&x0+n<=row/2&&z0+n<=num('LINES'));
  const first=(z0+1)*row,size=n*row,rows=readRange(first,size,name+'.rows');
  assert.equal(sha(rows),hash);
  const samples=new Uint16Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=row*j+2*(i+x0),value=signed?rows.readInt16LE(k):rows.readUInt16LE(k);
    assert(value>0&&value<65530,'missing observation');
    samples[j*n+i]=value;
  }
  const sorted=samples.slice().sort(),lo=sorted[Math.floor(.002*n*n)],hi=sorted[Math.floor(.998*n*n)];
  const grid=Buffer.alloc(n*(n+1));
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const level=Math.round(17+220*(samples[j*n+i]-lo)/(hi-lo));
    grid[j*(n+1)+i+1]=Math.max(0,Math.min(255,level));
  }
  const png=fieldPNG(n,n,grid),file=id+'-'+sha(png).slice(0,12)+'.png';
  writeFileSync(new URL(file,import.meta.url),png);
  const date=get('START_TIME').slice(0,10);
  const area=[x-x0,z-z0,step*Math.cos(lat*rad)/cos,step].map(v=>+v.toFixed(9)).join(',');
  const element='<img hidden alt="" id="walk-photo-'+id+'" data-map="catalog/walk/'+file+'" data-grid="'+area+'" data-day="'+date+'">';
  const match=new RegExp('<img hidden alt="" id="walk-photo-'+id+'"[^>]*>');
  assert(match.test(html));
  html=html.replace(match,element);
  console.log(file,n,levelRange(lo,hi),first+'-'+(first+size-1));
}
function levelRange(a,b){return 'DN '+a+' to '+b}
writeFileSync(page,html);

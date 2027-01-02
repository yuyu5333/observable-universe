// Exact opening meshes for Perseverance, Ingenuity, the Phobos transit
// and the ten sample positions. Build after the DEMs and tone fields.
// Record the reads made by the normal geographical sampler. This also
// retains all four neighbors along interpolation edges and blend zones.
import {readFileSync,writeFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {packMoonRegion} from '../moon/pack.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>readFileSync(new URL(file,import.meta.url));
const src=name=>read('../../src/'+name+'.js').toString('utf8');
const code=[
  src('core/engine').split('const sky =')[0],
  src('moon/moon-globe').split('function moonLeg')[0],
  read('traverse.js'),read('depot.js'),src('expeditions/three-forks').split('function depotPlan')[0],
  ...['moon/moon-packing','expeditions/coordinates','expeditions/survey','expeditions/mars-ground'].map(src)
].join('\n');
const files=['jezero-basin-0d97bf286f94','meg128-jezero-0057c9958cf5','jezero-0-630582f7ef37'];
const input=files.map(id=>{
  const file=read(id+'.png');
  assert(id.endsWith(sha(file).slice(0,12)));
  const raw=inflateSync(file.subarray(41,41+file.readUInt32BE(33)));
  const data=Buffer.alloc(file.readUInt32BE(20)*1024);
  for(let i=0;i<data.length/1024;i++){
    assert.equal(raw[1025*i],0);
    raw.copy(data,i*1024,1025*i+1,1025*(i+1));
  }
  return data;
});
function snapshot(){
  const layers=[jezeroBasin,marsWindows[0]];
  if(flight)layers.push(jezeroTiles[0]);
  const fields=layers.map((t,i)=>{
    const data=unpackPlanetHeight(input[i],t);
    const mask=new Uint8Array(data.length/8);
    const proxy=new Proxy(data,{get(a,k){mask[k>>3]|=1<<(k&7);return a[k]}});
    surfaceRegions.set(surfaceFile(t),proxy);
    // A sparse regular grid supports the passing view if a visitor
    // flies out faster than the wide maps can be transferred.
    const stride=i===1?4:8;
    for(let z=0;z<t.h;z+=stride)for(let x=0;x<t.w;x+=stride){
      const k=z*t.w+x;mask[k>>3]|=1<<(k&7);
    }
    return {data,mask};
  });
  // Dense central coverage protects the small inner rings and every
  // coordinate readout. Larger rings are snapped in eight-step units.
  const fix=jezeroRoute.stops.find(row=>row[0]===396);
  // The descent always ends at the same sol 13 frame. Include the
  // one-meter samples needed for an immediate landing in this packet.
  const sites=flight?[[18.44462715,77.45088572]]:id===4?[[fix[2],fix[1]]]:id===7?
    depotSamples.map((_,index)=>{const a=depotSite(index);return [a.lat,a.lon]}):
    [[18.44462715,77.45088572],[18.44486301,77.45101915]];
  for(const [lat,lon] of sites){
    const place=groundFrame(lat,lon,marsDatum),pixel=jezeroPixel(place);
    const t=jezeroWindow(pixel);
    if(t.id!==id||Math.abs(pixel.x-t.left-x-64)>37||Math.abs(pixel.z-t.top-y-64)>37)throw Error('Check arrival patch');
    const g=marsGround(place);
    const margin=flight?64:1024;
    for(let d=flight?1:8;d<=(flight?2048:16384);d*=2){
      const half=34+8*round(margin/(8*d));
      for(let j=-half;j<=half;j++)for(let i=-half;i<=half;i++)g.survey(i*d,j*d);
    }
  }
  return fields;
}
function build(id,x,y,hash,flight=false){
  const fields=runInNewContext(code+'\n('+snapshot.toString()+')()', {input,id,x,y,flight,marsMaps:{topography:{}}});
  const samples=[],masks=[];
  for(const {data,mask} of fields){
    masks.push(Buffer.from(mask));
    for(let i=0;i<data.length;i++)if(mask[i>>3]&1<<(i&7))samples.push(data[i]);
  }
  const raw=Buffer.alloc(samples.length*2);
  for(let i=0;i<samples.length;i++)raw.writeInt16LE(samples[i],i*2);
  // Preserve a small part of the co-registered brightness field at
  // exactly the same 1 m spacing as the eventual full window.
  const tile=read('flight/tone-'+id+'-'+hash+'.png');
  assert(sha(tile).startsWith(hash));
  const grid=inflateSync(tile.subarray(41,41+tile.readUInt32BE(33)));
  const values=Buffer.alloc(1024*1024),tone=Buffer.alloc(128*128);
  for(let j=0,p=0,k=0;j<1024;j++){
    assert.equal(grid[p++],3);
    for(let i=0;i<1024;i++,k++){
      const left=i?values[k-1]:0,up=j?values[k-1024]:0;
      values[k]=grid[p++]+((left+up)>>1);
    }
    if(j>=y&&j<y+128){
      const start=j*1024+x;
      values.copy(tone,(j-y)*128,start,start+128);
    }
  }
  const trailer=Buffer.alloc(4);
  trailer.writeUInt32LE(samples.length);
  const bytes=packMoonRegion(raw,samples.length,1024,Buffer.concat([trailer,...masks,tone]));
  const name='jezero-rings-'+(flight?'flight-':id?id+'-':'')+sha(bytes).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),bytes);
  console.log(name,bytes.length,bytes.readUInt32BE(20),sha(raw),samples.length);
}
build(0,432,416,'cf2efce06b4d',true);
build(0,432,416,'cf2efce06b4d');
build(4,128,32,'d9aadcb98d88');
build(7,768,896,'df9f603bb8fa');

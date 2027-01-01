// Read the DBF attribute table from the USGS Moon center points release.
// Run locally with the unzipped DBF path. No third-party packages needed.
import { readFileSync,writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

if(!process.argv[2])throw Error('Expected a Moon center points DBF. See README.md.');
const data=readFileSync(process.argv[2]);
const count=data.readUInt32LE(4),start=data.readUInt16LE(8),size=data.readUInt16LE(10);
assert(start>32&&start+count*size<=data.length&&data[start-1]===13);
const fields=new Map();
let offset=1;
for(let i=32;i<start-1;i+=32){
  const key=data.toString('ascii',i,i+11).split('\0')[0],len=data[i+16];
  fields.set(key,[offset,offset+len]);
  offset+=len;
}
assert.equal(offset,size);
const rows=[],names=new Set(),ids=new Set();
for(let i=0;i<count;i++){
  const pos=start+i*size;
  if(data[pos]===42)continue;
  assert.equal(data[pos],32);
  const read=key=>{
    const [a,b]=fields.get(key);
    return data.toString('utf8',pos+a,pos+b).trim();
  };
  if(read('approval')!=='Adopted by IAU')continue;
  const match=/^https?:\/\/planetarynames\.wr\.usgs\.gov\/Feature\/([1-9]\d*)$/.exec(read('link'));
  assert(match,'Expected a Gazetteer feature ID');
  const id=Number(match[1]),name=read('name').normalize('NFC'),code=read('code');
  assert(/^[\p{L}0-9 '().-]+$/u.test(name)&&/^[A-Z]{2}$/.test(code));
  assert(!names.has(name)&&!ids.has(id));
  names.add(name);ids.add(id);
  const lat=parseFloat(read('center_lat')),east=parseFloat(read('center_lon')),km=parseFloat(read('diameter'));
  assert(Math.abs(lat)<=90&&east>=0&&east<=360&&km>=0&&Number.isFinite(km));
  const lon=+(east>=180?east-360:east).toFixed(6);
  rows.push([id,name,code,+lat.toFixed(6),lon,km?+km.toFixed(3):null]);
}
rows.sort((a,b)=>a[0]-b[0]);
const source="// IAU / USGS Gazetteer of Planetary Nomenclature. See README.md.\n"+
  "window.LUNAR_PLACES=[\n"+rows.map(r=>JSON.stringify(r)).join(',\n')+"\n];\n";
writeFileSync(new URL('places.js',import.meta.url),source);
console.log(rows.length+' adopted lunar features.');

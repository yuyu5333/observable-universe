// Run with node test.mjs. Only built-in modules are needed.
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { createHash } from 'node:crypto';
import { inflateSync,gunzipSync,gzipSync } from 'node:zlib';
import { createContext, runInContext } from 'node:vm';
import { strict as assert } from 'node:assert';
import {sites} from './catalog/mars/windows.mjs';
import {makeSuitKit} from './catalog/models/suit-kit.mjs';
import './test/voyages.mjs';

{
  const kit=makeSuitKit();
  assert.equal(kit.walk.length,25);
  assert.equal(kit.v.length,kit.joint.length*12);
  assert(kit.v.every(Number.isFinite));
  assert(kit.faces.every(v=>v>=0&&v<kit.joint.length));
  for(const pose of [kit.bind,...kit.walk]){
    assert.equal(pose.length,13);
    assert(pose.every(axis=>axis.length===12&&axis.every(Number.isFinite)));
  }
  for(const [i,v] of kit.walk[0].flat().entries())assert(Math.abs(v-kit.walk[24].flat()[i])<1e-5);
  console.log('Blender equipment kit and 25-frame closed gait verified.');
}

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
// SHA-256 of the original, uncompressed PDS sample pairs. Changed
// transfer encodings must reproduce every cell, including signed values.
{
  const references={
    'walk/blue-ghost':'ced8087d8e5257e7b1982b8d98f5b543f9b1d34d685eb88732ef0e40d1b52566',
    'moon/blue-ghost':'eb79afab7d25385e045a94bcbfe0fefa334b305dda99ec916feb7d2be337bc72',
    'walk/apollo-11':'b8640d7811b8ab9473666faa1727ed7347eb8322894c6de70d282607d7b8e3af',
    'walk/change-4':'0cb44cbda3b2b91f81716ab7c382e07afcee0650b3b46c66b0ad717800fc993a',
    'walk/change-6':'f3406108c8d0d488ad5116474bddff7fca0d9e0e58263724c48bc5a01c13ec90',
    'moon/apollo-11':'d84058f55cb23d816c90b2c6e9c6bc0671193a886d5d8dde7e68c7bea9d55d69',
    'moon/change-4':'6c70938cb16722ed65349f8e3f87798b79265c5a1b1c4ccabf7d1bf2a1621fae',
    'moon/change-6':'cd9e193906f32654643e7ff3a51e72d1406997b9518913b3a3888ff56667f8ae'
  };
  const env=createContext({atob,window:{}});
  runInContext(read('src/moon/moon-packing.js'),env);
  for(const [path,expected] of Object.entries(references)){
    const file=read('catalog/'+path+'.js');
    const [type,id]=path.split('/');
    runInContext(file,env);
    const field=env.window[type==='moon'?'LOLA':'LUNAR_NAC'][id];
    const n=field.n||512;
    assert.equal(field.packing,1);
    const output=env.decodeMoonSamples(field,n);
    assert.equal(output.length,n*n);
    assert.equal(createHash('sha256').update(output).digest('hex'),expected);
    assert(field.data.length<2*n*n,'even base64 should be smaller than raw samples');
    assert.throws(()=>env.decodeMoonSamples({...field,data:field.data.slice(0,-12)},n));
  }
  console.log('Every landing terrain sample matches the original survey, with truncated data rejected.');
}
const html = read('index.html');
const elementIds=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
assert.equal(new Set(elementIds).size,elementIds.length,'HTML identifiers must be unique');
{
  const film=html.match(/id="phobos-frames" hidden alt="" data-map="(catalog\/mars\/mastcam-397-[a-f0-9]{12}\.png)"/);
  assert(film,'load the solar sequence only in Compare');
  const data=readFileSync(new URL(film[1],import.meta.url));
  assert.equal(data.readUInt32BE(16),128*16);
  assert.equal(data.readUInt32BE(20),128*10);
  assert.equal(data[24],8);assert.equal(data[25],0);
  assert.equal(createHash('sha256').update(data).digest('hex'),'6354fafa2fe5997f43663760ca19f7dbd71e15297dd317cf938d63a35326b8fe');
  assert.match(html,/max="49" step="0.01" value="0" id="phobos-time"/);
}
const {bundles,renderBundle}=await import(new URL('web/entries.mjs',import.meta.url));
const startup=Array.from(html.matchAll(/<(?:link rel="stylesheet" href|script defer src)="(web\/[\w.-]+)\?/g),m=>m[1]);
assert.deepEqual(startup,['web/atlas.css','web/sky.js','web/moon.js','web/missions.js','web/explore.js'],'load the five startup files once and in order');
assert.match(html,/<script data-terrain="web\/mars-flight\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/interstellar\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/landings\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/ingenuity\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/depot\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/navcam\.js\?v=[a-f0-9]+"><\/script>/);
assert.match(html,/<script data-terrain="web\/phobos\.js\?v=[a-f0-9]+"><\/script>/);
// Independently requested scripts can arrive before the terrain code.
runInContext(read('web/mars-flight.js'),createContext({}));
runInContext(read('web/lunar-flight.js'),createContext({}));
assert.match(html,/<script data-terrain="web\/lunar-flight\.js\?v=[a-f0-9]+"><\/script>/);
const hints=Array.from(html.matchAll(/<link rel="preload" as="script" href="(web\/[\w.-]+)\?/g),m=>m[1]);
assert.deepEqual(hints,startup.slice(1),'start only the core scripts early');
const entries=Object.values(bundles).flat();
assert.equal(new Set(entries).size,entries.length,'no duplicate modules');
for(const file of Object.keys(bundles)){
  assert.equal(read(file)===renderBundle(file,read),true,'Rebuild '+file+' with node build.mjs --stamp');
}
// The flight can open without waiting for the full catalog. The early
// coordinates include distances so nearby stars keep correct parallax.
{
  const source=read('catalog/stars/star-data.js');
  const data=runInContext(source+'\nwindow.STARS',createContext({window:{}}));
  const clip=read('web/interstellar.js').split('\n;\n/* src/')[0];
  assert(clip.includes('window.FLIGHT_STARS'),'First-frame star data missing');
  const early=runInContext(clip+'\nwindow.FLIGHT_STARS',createContext({window:{}}));
  const expected=data.filter((v,i)=>{
    const j=i-i%5;
    return data[j+3]<=4.75||data[j+2]<9;
  });
  assert.equal(early?.length,expected.length,'Bright and nearby stars for the opening view');
  assert.equal(JSON.stringify(early),JSON.stringify(expected),'HYG coordinates must be identical');
  assert(gzipSync(clip).length<22000,'Keep the optional flight preview small');
  assert.match(clip,/CC BY-SA 4\.0/);
  console.log('First-frame stellar positions, distances and magnitudes match HYG.');
}
// The hosted bundles pack finite differences but must recover every
// Horizons value and timestamp from the readable source tables.
for(const [path,table] of [
  ['catalog/jupiter/horizons.js','jovian2015'],
  ['catalog/lunar-sky/positions.js','window.LUNAR_SKY']
]){
  const file=Object.keys(bundles).find(key=>bundles[key].includes(path));
  const code=read(file).split('/* '+path+' */\n')[1].split('\n;\n/* ')[0];
  const unpack=src=>JSON.stringify(runInContext(src+'\n'+table,createContext({window:{}})));
  assert.equal(unpack(code),unpack(read(path)),path+' round trip');
  assert(gzipSync(code).length<gzipSync(read(path)).length/3,path+' should stay compact');
}
console.log('Packed Jupiter and lunar sky ephemerides match every original sample.');
// GitHub Pages resolves paths under the project name and matches the case
// of every component. A local filesystem can silently accept a mismatch.
{
  const paths=new Set(readdirSync(new URL('.',import.meta.url)));
  function collect(folder){
    for(const entry of readdirSync(new URL(folder+'/',import.meta.url),{withFileTypes:true})){
      const file=folder+'/'+entry.name;
      paths.add(file);
      if(entry.isDirectory())collect(file);
    }
  }
  for(const dir of ['catalog','src','web']){
    assert(paths.has(dir),'Missing directory '+dir);
    collect(dir);
  }
  function checkLink(from,href){
    if(/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href))return;
    const name=decodeURIComponent(href.split(/[?#]/)[0]);
    if(!name)return;
    const file=posix.join(posix.dirname(from),name).replace(/\/$/,'');
    assert(!posix.isAbsolute(name)&&paths.has(file),from+' -> '+name);
  }
  for(const [,href] of html.matchAll(/\s(?:src|href|data-survey|data-terrain|data-map|data-model)="([^"]+)"/g))
    checkLink('index.html',href);
  for(const file of entries)checkLink('index.html',file);
  for(const file of paths)if(/^src\/.+\.(css|js)$/.test(file))assert(entries.includes(file),'Unused module '+file);
  console.log('Web bundles match every source module and retain the original order.');
  for(const file of paths){
    if(file==='README.md'||file.startsWith('catalog/')&&file.endsWith('.md'))
      for(const [,href] of read(file).matchAll(/\]\(([^\s)]+)\)/g))checkLink(file,href);
  }
  console.log('Pages asset paths and relative documentation links passed.');
}
const moonOverview=html.match(/data-lunar-overview="([a-zA-Z0-9+/=]+)"/)?.[1];
assert(moonOverview,'the first Moon frame must be independent of either high-resolution request');
assert.equal(Buffer.from(moonOverview,'base64').length,256*128/2);
assert.equal(createHash('sha256').update(Buffer.from(moonOverview,'base64')).digest('hex'),
  '28368b2e921fd9cd9c6fbcc1e44d3651c65d8ad19e2ab3f8cd390fa6d3d420a9');
for(const [id,n,pitch] of [['apollo-11',1537,.5],['change-4',549,1.4],['change-6',699,1.1],['blue-ghost',699,1.1]]){
  const match=html.match(new RegExp('id="walk-photo-'+id+'" data-map="(catalog/walk/'+id+'-[a-f0-9]{12}\\.png)" data-grid="([^"]+)"'));
  assert(match,'LROC orthophoto for '+id);
  const bytes=readFileSync(new URL(match[1],import.meta.url));
  assert(match[1].includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  const [x,z,dx,dz]=match[2].split(',').map(Number);
  assert.equal(pitch,dz);
  assert(Math.abs(dx-dz)<.012&&Math.abs(n/2-.5-x)<.5&&Math.abs(n/2-.5-z)<.5);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[n,n,8,0]);
  const end=41+bytes.readUInt32BE(33);
  assert.equal(bytes.subarray(37,41).toString(),'IDAT');
  assert.equal(bytes.subarray(end+8,end+12).toString(),'IEND');
  assert.equal(bytes.length,end+16,'only raster data in the public PNG');
  const data=inflateSync(bytes.subarray(41,end));
  assert.equal(data.length,n*(n+1));
  assert(new Set(data).size>=75);
}
assert(html.includes('lang="en"'));
for(const [folder,name,width,height] of [
  ['earth','blue-marble',5400,2700],['earth','black-marble',3600,1800],
  ...['apollo-11','change-4','change-6','blue-ghost'].map(id=>['walk','preview-'+id,468,288]),
  ['mars','viking',1024,512],['mars','pia25738',2860,1608],['mercury','mdis',1024,512],
  ...['io','europa','ganymede','callisto'].map(id=>['jupiter',id,1024,512]),
  ...['io','europa','ganymede','callisto'].map(id=>['jupiter',id+'-globe',3072,1536]),
  ['moon','lroc',2048,1024],['moon','lola',1024,512],['eht','sgr-a',1280,1280],['eht','m87',1280,746]
]){
  const url=html.match(new RegExp('data-map="(catalog/'+folder+'/'+name+'-[0-9a-f]{12}\\.jpg)"'))?.[1];
  assert(url,name+' observation data source');
  const bytes = readFileSync(new URL(url,import.meta.url));
  assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  assert.equal(bytes.readUInt16BE(0),0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  let dimensions;
  for(let i=2;bytes[i]===255&&bytes[i+1]!==218;i+=bytes.readUInt16BE(i+2)+2){
    const k=bytes[i+1];
    assert(k<=224||k===238,'unexpected embedded metadata');
    if(k===192||k===194)dimensions=[bytes.readUInt16BE(i+7),bytes.readUInt16BE(i+5)];
  }
  assert.deepEqual(dimensions,[width,height]);
}
{
  const url=html.match(/data-map="(catalog\/earth\/gfs-[\da-f]{12}\.png)"/)?.[1];
  assert(url,'one lazy GFS cloud opacity grid');
  const bytes=readFileSync(new URL(url,import.meta.url));
  assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const sections=[];
  for(let p=8;p<bytes.length;p+=12+bytes.readUInt32BE(p))sections.push(bytes.toString('ascii',p+4,p+8));
  assert.deepEqual(sections,['IHDR','IDAT','IEND'],'numeric samples only');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[1440,721,8,0]);
  const field=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
  assert.equal(field.length,1441*721);
  assert.equal(createHash('sha256').update(field).digest('hex'),'ad29b4173ead50de89d65aabc95d6359563119ebf85fcb57d5f61304a9467bd9');
  for(let j=0;j<721;j++)assert.equal(field[j*1441],0,'rows are unfiltered');
  assert(field.subarray(1,1441).every(x=>x===Math.round(255*Math.sqrt(.57616/(.57616+.19)))),
    'north pole with full forecast cover and 0.57616 kg/m² of cloud water');
  const mean=field.reduce((a,b)=>a+b,0)/(1440*721*255);
  assert(mean>.18&&mean<.55,'partial cloud opacity');
}
function marsFieldRows(){
  const url=html.match(/data-map="(catalog\/mars\/mola-[\da-f]{12}\.png)"/)?.[1];
  assert(url,'load MOLA data on demand');
  const bytes=readFileSync(new URL(url,import.meta.url));
  assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const sections=[];
  for(let p=8;p<bytes.length;p+=12+bytes.readUInt32BE(p))sections.push(bytes.toString('ascii',p+4,p+8));
  assert.deepEqual(sections,['IHDR','IDAT','IEND']);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[2880,2880,8,0]);
  const field=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
  assert.equal(field.length,2881*2880);
  assert.equal(createHash('sha256').update(field).digest('hex'),'a02bd80e8aef4a939af7afaadbac7d3afc70f9ff90581576255ca02829427b9b');
  const data=new Uint8Array(2880*2880);
  for(let j=0;j<2880;j++){
    assert.equal(field[j*2881],0,'MOLA rows are unfiltered');
    data.set(field.subarray(j*2881+1,(j+1)*2881),j*2880);
  }
  return data;
}
{
  const url=html.match(/data-map="(catalog\/jupiter\/disk-[\da-f]{12}\.png)"/)?.[1];
  assert(url,'use a small preview without requesting the full survey');
  const bytes=readFileSync(new URL(url,import.meta.url));
  assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const types=[];
  for(let i=8;i<bytes.length;i+=bytes.readUInt32BE(i)+12)types.push(bytes.toString('ascii',i+4,i+8));
  assert.deepEqual(types,['IHDR','IDAT','IEND']);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[112,112,8,6]);
  const field=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
  assert.equal(field.length,449*112);assert(bytes.length<35000);
  for(let y=0;y<112;y++)assert.equal(field[449*y],0);
  assert.equal(field[4],0);
  assert.equal(field[449*56+56*4+4],255);
}
{
  // At three landmarks a local tile preserves the original map pixels.
  for(const [id,type] of [['pwyll',0],['galileo-regio',6],['valhalla',0]]){
    const url=html.match(new RegExp('data-map="(catalog/jupiter/'+id+'-[a-f0-9]{12}\\.png)"'))?.[1];
    assert(url,'native-grid tile for '+id);
    const bytes=readFileSync(new URL(url,import.meta.url));
    assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
    const chunks=[];
    for(let p=8;p<bytes.length;p+=bytes.readUInt32BE(p)+12)chunks.push(bytes.toString('ascii',p+4,p+8));
    assert.deepEqual(chunks,['IHDR','IDAT','IEND']);
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[1024,1024,8,type]);
    const pixels=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
    const stride=(type?4:1)*1024+1;
    assert.equal(pixels.length,stride*1024);
    for(let y=0;y<1024;y++)assert.equal(pixels[stride*y],0);
    if(type)for(let y=0;y<1024;y++)for(let x=4;x<stride;x+=4)assert.equal(pixels[stride*y+x],255);
  }
}
{
  const name=html.match(/data-map="(catalog\/jupiter\/galileo-e6-[a-f0-9]{12}\.png)"/)?.[1];
  assert(name,'preserve the controlled Galileo orbit 6 observation at Pwyll');
  const bytes=readFileSync(new URL(name,import.meta.url));
  assert(name.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  const codes=[];
  for(let i=8;i<bytes.length;i+=bytes.readUInt32BE(i)+12)codes.push(bytes.toString('ascii',i+4,i+8));
  assert.deepEqual(codes,['IHDR','IDAT','IEND']);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[1158,450,8,0]);
  const pixels=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
  assert.equal(pixels.length,1159*450);
  assert.equal(pixels.filter(Boolean).length,445060,'only covered pixels receive brightness');
  for(let y=0;y<450;y++)assert.equal(pixels[1159*y],0);
  assert(pixels[279*1159+478]>0);
}
function opalFieldRows(){
  const url=html.match(/data-map="(catalog\/jupiter\/opal-2015b-[\da-f]{12}\.png)"/)?.[1];
  assert(url,'load the calibrated OPAL maps on approach');
  const bytes=readFileSync(new URL(url,import.meta.url));
  assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const types=[];
  for(let i=8;i<bytes.length;i+=bytes.readUInt32BE(i)+12)types.push(bytes.toString('ascii',i+4,i+8));
  assert.deepEqual(types,['IHDR','IDAT','IEND']);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[3600,3600,8,0]);
  const field=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
  assert.equal(field.length,3601*3600);
  assert.equal(createHash('sha256').update(field).digest('hex'),'529efed0e73e4e3ddf852270d4d653d8205e321e0c9bc64f117d8588354067e9');
  const data=new Uint8Array(3600*3600);
  for(let y=0;y<3600;y++){
    assert.equal(field[3601*y],0);
    data.set(field.subarray(3601*y+1,3601*y+3601),3600*y);
  }
  return data;
}
for (const [, file, version] of html.matchAll(/(?:src|href|data-survey|data-terrain)="([\w/.-]+\.(?:css|js))(?:\?v=([\da-f]+))?"/g)) {
  const current = createHash('sha256').update(read(file)).digest('hex').slice(0,12);
  assert.equal(version, current, file+' changed. Run node build.mjs --stamp to update asset URLs.');
}
const servedScripts=Array.from(html.matchAll(/<script (?:defer )?(?:src|data-survey|data-terrain)="([^"]+)"/g),m=>m[1].split('?')[0]);
const scripts=servedScripts.flatMap(f=>bundles[f]||[f]);
{
  const source='catalog/lunar-places/places.js';
  assert(scripts.includes(source)&&html.includes('data-terrain="'+source),'the gazetteer loads on demand');
  const target={window:{}};
  runInContext(read(source),createContext(target));
  const rows=target.window.LUNAR_PLACES;
  assert.equal(rows.length,9089);
  const ids=new Set(),names=new Set();
  for(const [id,name,code,lat,lon,width,...rest] of rows){
    assert(Number.isSafeInteger(id)&&id>0&&!ids.has(id));
    assert(name&&!names.has(name)&&!/[<>&]/.test(name));
    assert(/^[A-Z]{2}$/.test(code)&&Math.abs(lat)<=90&&lon>=-180&&lon<180);
    assert((width===null||width>0&&width<4000)&&!rest.length);
    ids.add(id);names.add(name);
  }
  assert.equal(rows.filter(r=>!r[5]).length,4);
  assert.equal(rows.filter(r=>r[2]==='SF').length,7064);
  assert.equal(JSON.stringify(rows.find(r=>r[0]===6163)),JSON.stringify([6163,'Tycho','AA',-43.2958,-11.2153,85.294]));
  assert.equal(rows.find(r=>r[0]===6440)[1],'Von Kármán');
  assert.equal(rows.find(r=>r[0]===5450)[3],-89.67);
  console.log('Lunar gazetteer snapshot, signed coordinates and nullable dimensions passed.');
}
assert(scripts.includes('catalog/jupiter/horizons.js'),'ship the dated Jupiter ephemeris with the camera');
assert.equal(html.match(/<script data-survey="catalog\//g)?.length,7);
assert.equal(html.match(/<script data-terrain="catalog\/moon\//g)?.length,4,
  'the four numerical elevation crops load outside the initial survey set');
assert.equal(html.match(/<script [^>]*data-terrain="catalog\/saturn\//g)?.length,1,
  'load the Voyager profile outside the initial survey set');
assert(scripts.indexOf('src/core/controls.js')<scripts.indexOf('catalog/stars/star-data.js'));
assert(scripts.includes('src/core/scene.js') && scripts.indexOf('src/core/atlas.js') < scripts.indexOf('src/core/navigation.js'));
assert(scripts.indexOf('src/core/navigation.js') < scripts.indexOf('src/core/scene.js'));

// A second global function in a classic script silently replaces the first,
// even when the files live in different folders.
const functions=new Map();
for(const file of scripts.filter(name=>name.startsWith('src/'))){
  for(const [,name] of read(file).matchAll(/^(?:async )?function ([\w$]+)\(/gm)){
    assert(!functions.has(name),name+' declared in both '+functions.get(name)+' and '+file);
    functions.set(name,file);
  }
}

// Load the same classic scripts as the page, with an inert canvas for the
// renderer constructor. Do not replace or truncate any of the camera code.
const listeners = {}, elements = new Map();
const labelPen={
  lines:[],save(){},restore(){},setLineDash(){},beginPath(){this.path=[]},
  moveTo(x,y){this.path.push([x,y])},lineTo(x,y){this.path.push([x,y])},
  arc(){},fill(){},stroke(){if(this.path.length)this.lines.push(this.path);if(this.strokeStyle==='#73f7e07a')this.stationLine=this.path},
  measureText(text){return {width:7.5*text.length}}
};
function element() {
  return {
    style: {setProperty() {}}, classList: {toggle() {}, add() {}, remove() {}},
    getContext: () => null, append() {},
    getAttribute(k) {return this[k]??null}, setAttribute(k,v) {this[k]=String(v)}, removeAttribute(k) {delete this[k]},
    blur() {}, focus() {}, closest() {return null}, replaceChildren() {},
    addEventListener() {}, querySelector: element
  };
}
function moonElevationRows(){
  const paths=Array.from(html.matchAll(/id="moon-grid-(\d+)" data-map="(catalog\/walk\/regions\/lola-\d+-[a-f0-9]{12}\.png)" data-bytes="(\d+)"/g));
  assert.equal(paths.length,72,'thirty-degree windows cover the entire Moon');
  const rows=paths.map((tag,i)=>{
    assert.equal(+tag[1],i);
    const png=readFileSync(new URL(tag[2],import.meta.url));
    assert(tag[2].includes(createHash('sha256').update(png).digest('hex').slice(0,12)));
    assert.equal(+tag[3],png.length);
    assert(png.length<330000,'a single destination should start with a small request');
    const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
    assert.deepEqual([w,png[24],png[25]],[480,8,0]);
    const pixels=inflateSync(png.subarray(41,41+png.readUInt32BE(33)));
    assert.equal(pixels.length,h*(w+1));
    const data=new Uint8Array(h*w);
    for(let j=0;j<h;j++)data.set(pixels.subarray(j*(w+1)+1,j*(w+1)+1+w),j*w);
    return data;
  });
  return rows;
}
function riseFieldRows(id,w,h,digest){
  const png=html.match(new RegExp('id="rise-'+id+'" data-map="(catalog/lunar-sky/[a-z]+-[a-f0-9]{12}\\.png)"'));
  assert(png,'the Earthrise limb uses its regional '+id+' field');
  const src=readFileSync(new URL(png[1],import.meta.url));
  assert(png[1].includes(createHash('sha256').update(src).digest('hex').slice(0,12)));
  assert.deepEqual([src.readUInt32BE(16),src.readUInt32BE(20),src[24],src[25]],[w,h,8,0]);
  assert.equal(src.readUInt32BE(33)+57,src.length);
  const decoded=inflateSync(src.subarray(41,src.length-16));
  assert.equal(createHash('sha256').update(decoded).digest('hex'),digest);
  const vals=new Uint8Array(w*h);
  for(let j=0;j<h;j++)vals.set(decoded.subarray(j*(w+1)+1,(j+1)*(w+1)),j*w);
  return vals;
}
function insetBytes(id,w,h,digest,cap=false){
  const prefix=cap==='mars'?'field-':cap?'moon-cap-':'inset-';
  const folder=cap==='mars'?id.startsWith('mola')?'mars/flight':'mars':cap?'walk/regions':'lunar-places';
  const tag=html.match(new RegExp('id="'+prefix+id+'" data-map="(catalog/'+folder+'/'+id+'-[0-9a-f]{12}\\.png)" data-bytes="(\\d+)"'));
  assert(tag,'missing regional data for '+id);
  const src=readFileSync(new URL(tag[1],import.meta.url));
  assert.equal(src.length,+tag[2]);assert(src.length<1e6);
  assert(tag[1].includes(createHash('sha256').update(src).digest('hex').slice(0,12)));
  assert.deepEqual([src.readUInt32BE(16),src.readUInt32BE(20),src[24],src[25]],[w,h,8,0]);
  assert.equal(src.readUInt32BE(33)+57,src.length);
  const decoded=inflateSync(src.subarray(41,src.length-16)),data=new Uint8Array(w*h);
  for(let j=0;j<h;j++)data.set(decoded.subarray(j*(w+1)+1,(j+1)*(w+1)),j*w);
  return {data,w,h,check(raw){
    assert.equal(createHash('sha256').update(raw).digest('hex'),digest);
  }};
}
const toneCenter=new Uint8Array(128*128),tonePatches=new Map();
// The one-meter orthoimage crops and DTM share map corners and
// 64-meter overlaps. Decode the native PNG filter independently.
{
  const digests=[
    '2178369ee815568bd6c589f433859b1f2c2fe01be58bc7fdc3645f0baddfc65a',
    '54d857741379afb94b89f1cc1843ec250e2c920ffd626d476fb408e7f2460bd6',
    '803f602303f67936f42f8e4ad1d5ca911e2aa1213241e04d83f42ac079502e96',
    '0ab0262252c9c5553624fd3224e53e652a4bccd4c77ac520688a0f1b339bf2b5',
    'fb21029bde585751bfb59b27a5c1ae7445139f4e759a0acfa523320ddc4ca64f',
    '22b4f9320793a4d2262f913c1b6c0ed86499157c63da8f70e4a45334ca3e6c52',
    '0d0e4183364fb4d7bda52d703f024ceb5dc0fc7f51e261a834228639dec41069',
    'ab26e660a06ead00a3879c79f8cbec6224ad14c78671692e368da1f835ccd89d',
    'a34cb1bdaf4a89a1f8091e08165ad258b07d5ed3da44c7b07dfe2ff926eb1837',
    '883aac0ddd4a59bab9b9b3863ce1875ef26d095486ab03ed8e6f522a640b128d',
    'b4a8023304b7ffadd6c6496effa8160e8b27aedf63f53d72936fe92570b4f05e',
    'e8daed2c1f8518220615ec56e32147e21ff8642abadc2f6e4ff68a36fb8088f6',
    '3295422a5e707f1e954bc91c6472f59d5f3fae0fd3c7f7de57a85613ca0c9bad',
    '304cf6e391dd6df6ee0eecfd47818226dc069846ee2ee5bcc72ab9d3e95a0386',
    '9f4c3b75067c1bc8821079cb5c4bf6d3548f437adbbc05704c6d17caaf4f6c3f',
    'e67440226dd01bb9e80e610a642718a1bf5a573538b2b167c2d480b3ef679074',
    '3aa0588704eaad5e8e6035f37b007fb9a044ca4f0aa4e1ae0f81b7af47a03efb',
    '0360edf383d175118df8dc726d484472f900e9d467a71fed02a5cff70f78e8aa',
    '8558c5c84c157622be75a19dcece8fa2c9c41df11a59ee4e9d4efee39b75c6fe',
    'e95c54d8227f51d501e9c227f99c7531cc43e4ff7388df995faba3d07013e823'
  ];
  const raw=[];
  for(const [k,hash] of digests.entries()){
    const id=k?k-1:'basin',w=k?1024:1280,h=k?1024:768;
    const tag=html.match(new RegExp('id="tone-'+id+'" data-map="(catalog/mars/flight/tone-'+id+'-[0-9a-f]{12}\\.png)" data-bytes="(\\d+)"'));
    assert(tag);
    const png=readFileSync(new URL(tag[1],import.meta.url));
    assert.equal(png.length,+tag[2]);assert(png.length<750000);
    assert(tag[1].includes(createHash('sha256').update(png).digest('hex').slice(0,12)));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[24],png[25]],[w,h,8,0]);
    assert.equal(png.readUInt32BE(33)+57,png.length);
    const grid=inflateSync(png.subarray(41,png.length-16)),values=Buffer.alloc(w*h);
    for(let j=0,p=0,i=0;j<h;j++){
      assert.equal(grid[p++],3);
      for(let x=0;x<w;x++,i++){
        const left=x?values[i-1]:0,above=j?values[i-w]:0;
        values[i]=grid[p++]+Math.floor((left+above)/2);
      }
    }
    assert(!values.includes(0));
    assert.equal(createHash('sha256').update(values).digest('hex'),hash);
    if(k)raw.push(values);
  }
  assert.equal(raw.length,sites.length);
  for(let y=0;y<128;y++){
    const k=(416+y)*1024+432;
    toneCenter.set(raw[0].subarray(k,k+128),y*128);
  }
  for(const [id,x,z] of [[4,128,32],[7,768,896]]){
    const patch=new Uint8Array(128*128);
    for(let y=0;y<128;y++){
      const i=(z+y)*1024+x;
      patch.set(raw[id].subarray(i,i+128),y*128);
    }
    tonePatches.set(id,patch);
  }
  for(const [i,[x,z]] of sites.entries())for(const [j,[u,v]] of sites.entries()){
    const dx=u-x,dy=v-z;
    if(!(dx===960&&dy===0||dx===0&&dy===960))continue;
    for(let y=0;y<1024-dy;y++){
      const a=(dy+y)*1024+dx,b=y*1024;
      assert(raw[i].subarray(a,a+1024-dx).equals(raw[j].subarray(b,b+1024-dx)));
    }
  }
  console.log('HiRISE brightness fields, hashes and shared borders verified.');
}
const reliefFiles={
  'nac-apollo-11':insetBytes('nac-apollo-11',768,220,'5cd9b3900f062b5cfb05932aa3e75b3ba605841108da30abf2729eae8fb3618d'),
  'nac-change-4':insetBytes('nac-change-4',768,200,'54064cead35afb3708821ea9fb0e841cf97041c4bfb7c037f1136cbc955e60a4'),
  'nac-change-6':insetBytes('nac-change-6',768,200,'30fdf4ccdbb02c77d09562d830bed26bc6f4010ae98b21ba74e56ea762500863'),
  'nac-blue-ghost':insetBytes('nac-blue-ghost',768,184,'1db8bce253b9ac0fd0ce50f0799f02ec05095874391891a107a57dbb049f4269'),
  'tranquility':insetBytes('tranquility',1024,516,'34b694df457415ba0b23a34903fc023dd095f8cd6bcbf13c32b8fb954e389c7b'),
  'von-karman':insetBytes('von-karman',1024,475,'ee7634075643391ce319843a983ee2a13dbcfa8a74a41a67b9c386366cc7c5ff'),
  'crisium':insetBytes('crisium',1024,535,'b2096deec948b95a6a6660c3f9ee3c6d162d366b1d5575274b27b05c11737f0e'),
  'apollo-basin':insetBytes('apollo-basin',1024,501,'b7886bf572000866781138c89cdd45388ec402b9c8433dc300b5ef5d40c55e63'),
  'tycho':insetBytes('tycho',1536,656,'73944016078e136142164a9ed645200b43d8409e57902b1a928fa834f00bfbb4'),
  'copernicus':insetBytes('copernicus',1152,710,'937aee70f9754d8f1b715dd2d6508b44a4146c5a3c0b39f289e1fbfbf89ae271'),
  'south-pole':insetBytes('south-pole',1536,592,'06f7ed9dd70f46a393153a5120fff17f1d51fbed3b11d6a7d2cbb88280b313d8')
};
function modelFile(name,expected){
  const src=html.match(new RegExp('id="model-'+name+'" data-model="(catalog/models/'+name+'-[0-9a-f]{12}\\.glb\\.gz)"'));
  assert(src,'missing 3D model '+name);
  const file=readFileSync(new URL(src[1],import.meta.url));
  const digest=b=>createHash('sha256').update(b).digest('hex');
  assert(src[1].includes(digest(file).slice(0,12))&&file.length<750000);
  const bytes=gunzipSync(file);
  assert.equal(digest(bytes),expected);
  return Uint8Array.from(bytes);
}
const navFiles={},flybyFiles={};
for(const [id,w,h,key,digest] of [
  ['phobos-hrsc',1440,720,'82cb993e96b6','41241e98d00fb8d76b14ac586776508cfb78526bf214c7b195650d616ad4489c'],
  ['phobos-radius',1024,99,'018ea68e840c','d4ec65c699d291e583d73d67315489a98e8248530a0e15b93ea1b1c9b3f7011f'],
  ['view',1408,768,'fd2fadd0a09f','95ff3382072592bcbf074150546ee4009b35340087d341ca0eb618458bd4a9a4'],
  ['detail',2816,1024,'49ae5589bcf1','145c9e07677b5398f0a25a5b6c981ee226e708635a61e628e5840c72c54ef5fc'],
  ['points',1024,364,'8582187154f9','395e720f5ae619b884b33e48efe0c08d7c6874540bddfa216273be88601b05c3']
]){
  const flyby=id.startsWith('phobos-'),prefix=flyby?'field-':'nav-';
  const name='catalog/mars/'+(flyby?'':'navcam/nav-')+id+'-'+key+'.png',b=readFileSync(new URL(name,import.meta.url));
  assert(html.includes('id="'+prefix+id+'" data-map="'+name+'" data-bytes="'+b.length+'"'));
  assert(createHash('sha256').update(b).digest('hex').startsWith(key));
  assert.equal(b.length,b.readUInt32BE(33)+57);
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],[w,h]);
  const raw=inflateSync(b.subarray(41,b.length-16)),field=new Uint8Array(w*h);
  assert.equal(raw.length,(w+1)*h);
  for(let j=0,k=0;j<h;j++){
    const a=j*(w+1),type=raw[a];
    assert.equal(type,id==='points'||id==='phobos-radius'?0:3);
    raw[a]=0;
    for(let i=0;i<w;i++,k++){
      const p=(i?field[k-1]:0)+(j?field[k-w]:0);
      field[k]=raw[a+1+i]+(type?p>>1:0);
      if(type)raw[a+1+i]=field[k];
    }
  }
  const check=bytes=>assert.equal(createHash('sha256').update(bytes).digest('hex'),digest);
  if(id!=='points')check(raw);
  (flyby?flybyFiles:navFiles)[id]={field,check};
}
const surfaceFiles={
  'jezero-rings-4':insetBytes('jezero-rings-4',1024,254,'ddcafe825d39fcae3e951594c0eda7b7d6ded28990a55e9f058296a08d94b668','mars'),
  'jezero-rings-7':insetBytes('jezero-rings-7',1024,350,'1de9610c74e557d4302766945200861cb03a1fa0a0b27dba651766c081eefc52','mars'),
  'jezero-rings-flight':insetBytes('jezero-rings-flight',1024,385,'b90d3831790aa632e6e7af87ae29ba659d3cb0ec544c483bbaca27af409d4169','mars'),
  'jezero-rings':insetBytes('jezero-rings',1024,261,'697fda05b0f29b7540d35d4162cdaa414d418e712873bbf26072aea0f9a3b023','mars'),
  'mola32-jezero':insetBytes('mola32-jezero',1024,346,'cb5dced8816d23f29b10d8a933537bd53f5e950cb0fc11366b3dfbf2a30906a1','mars'),
  'mola32-olympus':insetBytes('mola32-olympus',1024,455,'408661f15adef511ff0dc67065299951cf5dbdf0c4f594a1c057c2d45d014d6b','mars'),
  'mola32-marineris':insetBytes('mola32-marineris',1024,520,'3b353377b69ddffde4868e8d75991688c97b8c2f3986b822eeee313d5095ba95','mars'),
  'mola32-hellas':insetBytes('mola32-hellas',1024,347,'d4ed69f58fe37df985b205eaf5366a462ece191c7d3b62cc5af8735490a4ce27','mars'),
  'mola1-world':insetBytes('mola1-world',1024,74,'6887e82e7c14bb0efe6cb0a807e0b37502d2e6424a96890087e8314ec059c41d','mars'),
  ...Object.fromEntries([108,105,100,104,104,105,107,105,160,153,131,134,128,134,147,149,160,163,161,158,156,142,158,165,130,129,135,129,127,126,136,133,98,98].map((rows,i)=>{
    const id='mola8-'+(i===32?'north':i===33?'south':i);
    return [id,insetBytes(id,1024,rows,null,'mars')];
  })),
  'meg128-jezero':insetBytes('meg128-jezero',1024,133,'e849c7c586296a22c5cd7f3b918e7c2b3a0d8e43111c8f4f64ff637d04b631e6','mars'),
  'meg128-olympus':insetBytes('meg128-olympus',1024,285,'a24a1ed9c71b08c52bc23e55af7f86458efbdd563d07154a10a552378ce0f671','mars'),
  'meg128-marineris':insetBytes('meg128-marineris',1024,269,'d91062690433f53fdefd9ce59b87c01d070c22b03c81bc541641e2c4dcff5c9e','mars'),
  'meg128-hellas':insetBytes('meg128-hellas',1024,81,'91b9ec8f9bd325ee2a09fa166eaf7bfaf4dc0474d9ce0b4a051182b9e0af571a','mars'),
  'jezero-basin':insetBytes('jezero-basin',1024,351,'f2aea02aabc1170296ecd2a8b5654cc5affc359465250dbd8cd630fface27c25','mars'),
  'jezero-0':insetBytes('jezero-0',1024,207,'87d429854c37577d01f96a38d365bae3c6d0d19ee69c0596e17d58584ea4a4de','mars'),
  'jezero-1':insetBytes('jezero-1',1024,207,'2dfb6132eea263e4ec6904c555ae2ec29393548b776c759d8c05892565b183d7','mars'),
  'jezero-2':insetBytes('jezero-2',1024,209,'d46cecf37f4ba547fa7d55e3d7e4afcfc45c73d1af75df37e38c1b4d38e2495b','mars'),
  'jezero-3':insetBytes('jezero-3',1024,205,'d1175d6ead593bb46dd55932b919f2fac7ee8d3e6d5d4eb87dbb5f8a01ff641a','mars'),
  'jezero-4':insetBytes('jezero-4',1024,206,'93ecb9747ffd30be79eea52224aaf9be407541b9bb77542365a223787b13f9a1','mars'),
  'jezero-5':insetBytes('jezero-5',1024,207,'59183b0481301047f01649cb6e7c3426c1d5861c80b2408ececa4c56bbdf2e6f','mars'),
  'jezero-6':insetBytes('jezero-6',1024,213,'1432014dc7b14d71423be176b442002e09c260cb5a7a8687a247ee56bb6cda62','mars'),
  'jezero-7':insetBytes('jezero-7',1024,215,'fe66541a100808497cfca82e59e6580d12d42f941939ce9b6ca791364e5c993d','mars'),
  'jezero-8':insetBytes('jezero-8',1024,213,'8f60316cdc5677ecc07ea689530d1eed951b10388737fae2a58531b32134fc2b','mars'),
  'jezero-9':insetBytes('jezero-9',1024,213,'0d519f5ebe1ad58d94d931d18d0a5d7fbf877c9be850edf958ec8229c54bb042','mars'),
  'jezero-10':insetBytes('jezero-10',1024,214,'2300ff5e4a17e838916890cbe096153ed3d19945d9af86db59004bafe115c6f8','mars'),
  'jezero-11':insetBytes('jezero-11',1024,215,'4f30150a242d83fdb0f0c9bd3d8cfbfde8081fc1ca797c52ebd2203cff65ab3e','mars'),
  'jezero-12':insetBytes('jezero-12',1024,224,'0996f16cab50d77be55e8ef41fa86a080f9070f5453567e57c1263737a7afe17','mars'),
  'jezero-13':insetBytes('jezero-13',1024,222,'f1a3e0a84d1e87b410f52acc733532e371022bff7f91032efeb6217f47e679a8','mars'),
  'jezero-14':insetBytes('jezero-14',1024,209,'560b9446e04880667567607d282170ce0bb9dc6d3d2369a7a4d440cfd8fa25f9','mars'),
  'jezero-15':insetBytes('jezero-15',1024,208,'372947fd180c7c58dd419760b7bae6960ca04b4a897567550fdd218df252a02e','mars'),
  'jezero-16':insetBytes('jezero-16',1024,235,'59f2662d9489211a8fb64671f0c0a3d8283ba281572460d37880ee5390e551d5','mars'),
  'jezero-17':insetBytes('jezero-17',1024,227,'0ce59a320a3b7b6c80727dfbc730aae8391292ad7e600d6c6f206875d0be709f','mars'),
  'jezero-18':insetBytes('jezero-18',1024,268,'93aae2a2bb89c7fc897493e969d9b11d05eeefb6c5a70d93bf0c15232e095ecb','mars'),
  // Regional numerical grids are loaded by surface destinations only.
};
const context = createContext({
  navFiles,surfaceFiles,toneCenter,tonePatches,reliefFiles,TextDecoder,
  modelFiles:{
    explorer:modelFile('explorer','345ed9202de5e6876fc40af3357be3ca2afaa9efa0e9caf40c99583f00360d8c'),
    turret:modelFile('turret','9b36579c3506062d045657d0cb1deba4ea5c52a0d91fe620d37172ea5ee61723'),
    wheel:modelFile('wheel','3b2a760e244aedbfc49cf454a9e4d6e47d1cb632cc6fdf5c0a8890e8166a36e9'),
    generator:modelFile('generator','cd1ef6b0748a0d3113e9958a0471c2f25f65859b81fbd1987835b64edb0d9dd3'),
    ingenuity:modelFile('ingenuity','ac68e2c3446e24c2f9ae33c457c29011b1cc238ec18c3291b3db703c46519aed'),
    perseverance:modelFile('perseverance','3d6797e99e6488fd2c0150e14f0039dd5972f21e6924f529a5a02d97d4b158ac'),
  },
  capFiles:{
    north:insetBytes('north',960,377,'7f3db3156a7263e691d17b14c0c39a921a746cf27795391ab2554f251f2c1b7f',true),
    south:insetBytes('south',960,358,'43e9c8d1316e748774a13168ac5d153c47df8d054767213743984b48ff316060',true)
  },
  fastRise:riseFieldRows('preview',896,1089,'ed574da62515eca275ec3625ca4832138825806fef4f221044ecaa78288fdd2a'),
  riseBytes:riseFieldRows('height',3584,3072,'c62d29faebdab4e4d32348517c3d3d88896d57b726b6b0a34c33c536648f8813'),
  wacBytes:riseFieldRows('albedo',2128,912,'3b85ddb4feb49518b3075013bda913bf9ca72efe6a6ab3476b030f71f31f9093'),
  orbitBytes:riseFieldRows('orbit',1152,2304,'66ddbf3d6ef21ecf369085867aadeb8a579ada4283087f5e9fd24fc212c753cd'),
  crisiumBytes:riseFieldRows('crisium',192,384,'29815fcdf118788f3e5f9554332f2e3f81f3f4ade36e1b673b7208f89a525274'),
  lolaTiles:moonElevationRows(),
  checkFullField(grid){
    assert.equal(createHash('sha256').update(grid).digest('hex'),
      'd49ad4d79daf9070164e6a28b9a771ce969a236f2f830cf3041d4b5518ae6a66',
      'all 16,588,800 samples equal the original TIFF minus 20,000');
  },
  farEarth:(()=>{
    const path=html.match(/id="lunar-earth" data-map="(catalog\/moon\/earth-[a-f0-9]{12}\.png)"/)[1];
    const encoded=readFileSync(new URL(path,import.meta.url));
    assert(encoded.length<45000);
    assert(path.includes(createHash('sha256').update(encoded).digest('hex').slice(0,12)));
    const bytes=inflateSync(encoded.subarray(41,-16));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),'0f32a1e3429da5f9f9651fe8bd94732883a5268ed51a3698e4193eb476405aa0');
    return Uint8Array.from(bytes.filter((_,i)=>i%181!==0));
  })(),
  flybyGrid:flybyFiles['phobos-radius'].field,flybyImage:flybyFiles['phobos-hrsc'].field,
  assert, atob, console, URLSearchParams, listeners, molaBytes:marsFieldRows(), opalBytes:opalFieldRows(),
  addEventListener(name, callback) {listeners[name] = callback},
  document: {
    querySelectorAll: () => [],
    querySelector(name) {
      if (!elements.has(name)) elements.set(name, element());
      if(name==='#scene')elements.get(name).getContext=()=>labelPen;
      return elements.get(name);
    },
    createElement: element, addEventListener() {}
  },
  matchMedia: () => ({matches: true,addEventListener(name,callback) {listeners.motion=callback}}),
  location: {hash: '',pathname:'/observable-universe/',search:'?test'},
  history: {replaceState(_state, _title, url) {
    const {pathname,search}=context.location;
    assert(url.startsWith('#')||url===pathname+search);
    context.location.hash = url.startsWith('#')?url:'';
  }},
  performance: {now: () => 0}, requestAnimationFrame() {}, setTimeout: fn => fn, clearTimeout() {}
});
runInContext('globalThis.window = globalThis', context);
const separate=process.argv.includes('--source');
const controls=separate?'src/core/controls.js':'web/explore.js';
for (const file of separate?scripts:servedScripts) {
  // Keep the event handlers and camera math live. No drawing or wall-clock
  // callbacks are needed to step through the controls deterministically.
  if (file === controls) runInContext('resize = render = prepareDisks = () => {}', context);
  runInContext(read(file), context, {filename: file});
  if(file===controls)await runInContext(`(async()=>{
    assert(typeof enterExpedition==='undefined','defer new planet surfaces');
    const first=q=>earlyLunarAsset(new URLSearchParams(q));
    assert.equal(first('visit=moon'),'lroc');
    for(const q of ['visit=moon&at=13,-14&descent=1','near=earth&body=moon&view=surface&at=-89,127','visit=moon&at=-14,109&start=ground']){
      const h=new URLSearchParams(q);
      assert.equal(earlyLunarAsset(h),'overview');
      assert.deepEqual(earlyLandingScripts(h),['lunar-flight']);
      h.set('layers','0111');assert(!earlyLandingScripts(h).length);
      assert.notEqual(earlyLunarAsset(h),'overview');
    }
    assert.equal(earlyLunarAsset(new URLSearchParams('visit=moon&at=2,6')),'lroc');
    assert.equal(earlyLunarAsset(new URLSearchParams('visit=moon&at=112,126&descent=1')),'lroc');
    assert.equal(first('visit=moon&view=surface'),'apollo-11');
    assert.equal(first('visit=yutu-2'),'change-4');
    assert.equal(first('near=earth&body=change-6&view=surface'),'change-6');
    assert.equal(first('visit=earthrise'),'rise-preview');
    for(const id of ['mars','jezero','proxima-b','lunar-atlas','__proto__','../blue-ghost','apollo-11.js']){
      assert(!first('visit='+id+'&view=surface'));
    }
    assert(!first('visit=apollo-11&view=surface&layers=0111'));
    const arrivals=[];
    const tag=$('script[data-terrain*="web/landings.js"]');
    tag.dataset={terrain:'web/landings.js'};
    document.head={appendChild(s){s.remove=()=>{};arrivals.push(s)}};
    const start=()=>startExpedition(new URLSearchParams('visit=jezero'));
    const pane=$('#walk-load');
    start();assert(visit.loadingWalk.planet&&!pane.hidden);
    endWalk(false,true);assert(!visit.loadingWalk&&pane.hidden);
    start();
    assert.equal(arrivals.length,1,'share concurrent requests for the same script');
    arrivals[0].onerror();
    await Promise.resolve();
    assert(!visit.loadingWalk&&pane.hidden&&$('#status').textContent.includes('retry'));
    start();assert.equal(arrivals.length,2,'allow retry after a failed load');
    endWalk(false,true);
    const old=$('#status').textContent='Cancelled';
    arrivals[1].onerror();
    await Promise.resolve();
    assert.equal($('#status').textContent,old,'ignore stale responses after returning to orbit');
    assert(!visit.walk&&!visit.loadingWalk&&pane.hidden);
    delete tag.dataset;delete document.head;
    console.log('Selective lunar preloads, on-demand planet loading, cancellation and retry passed.');
  })()`,context);
  if(file===controls)runInContext(`
    assert(atlasStarted&&level===2&&!surveys.loaded);
    assert(!earthMaps.day.requested&&!earthMaps.night.requested&&!earthMaps.cover.requested,
      'opening the Milky Way does not load Earth maps');
    assert(!mdisMap.requested,'Mercury also loads on demand');
    assert(!opalMap.requested,'the giant planet data must stay off the initial download');
    assert(!moonDetail.field&&!moonDetail.target,'no large Galilean mosaic at startup');
    assert(!getBuffer(1)&&!getBuffer(5));
    for(const id of ['sgr-a','m87-star','wormhole','earth','moon','change-4','sirius','alpha-centauri-c','proxima-d']){
      atlasStarted=false;
      location.hash='#visit='+id;launchLocalVisit();
      assert(atlasStarted&&!surveys.loaded&&visitHost()&&visit.body===id,'local destination before large surveys · '+id);
      location.hash='#v='+[level,state.yaw,state.pitch,state.zoom,...state.shift].join(',')+'&near='+focus.id+visitHash();
      atlasStarted=false;launchLocalVisit();
      assert(atlasStarted&&visit.body===id,'saved local camera before large surveys · '+id);
    }
    for(const link of ['#flight=sunrise','#course=m87-star','#course=sgr-a','#visit=galactic-center']){
      atlasStarted=false;location.hash=link;launchLocalVisit();
      assert(atlasStarted&&!surveys.loaded,'no survey wait for this route · '+link);
    }
    for(const link of ['#m31=7401','#v=3,0,0,1,0,0,0&near=lmc','#visit=unknown',
      '#visit=hyg-118720','#course=free','#course=2mass-j08015322p5044135']){
      atlasStarted=false;location.hash=link;
      launchLocalVisit();assert(!atlasStarted,'keep catalog-dependent deep links pending');
    }
    atlasStarted=true;location.hash='';restore();
    location.hash='#visit=hyg-118720';listeners.hashchange();
    assert(surveys.pending&&!focus,'queue a measured star while its survey loads');
    haltFlight();assert(!surveys.pending,'allow the pilot to cancel a pending catalog visit');
    location.hash='#visit=hyg-118720';listeners.hashchange();
    assert(surveys.pending);
  `,context);
  if(file==='catalog/stars/star-data.js')runInContext(`
    catalogArrived();
    assert(focus?.id==='hyg-118720'&&!surveys.loaded&&!surveys.pending,'open a queued star before other data');
    location.hash='#course=free';
    atlasStarted=false;launchLocalVisit();
    assert(atlasStarted&&pilot.free,'start piloting as soon as stars load');
    location.hash='#visit=2mass-j08015322p5044135';listeners.hashchange();
    assert(surveys.pending&&!focus);
    catalogArrived();assert(surveys.pending,'a different catalog cannot release the pending galaxy');
    haltFlight();location.hash='';restore();
    search.value='NGC 2500';listMatches();assert(!results.length);
  `,context);
  if(file==='catalog/galaxies/galaxy-data.js')runInContext(`
    catalogArrived();
    assert(results[0]?.id==='2mass-j08015322p5044135','refresh an early catalog query when records arrive');
    closeSearch();
    location.hash='#visit=2mass-j08015322p5044135';atlasStarted=false;launchLocalVisit();
    assert(atlasStarted&&focus?.name==='NGC 2500'&&!surveys.loaded);
    location.hash='';restore();
    startJourney();
    assert(!journey.active&&surveys.pending===startJourney);
    assert($('#survey-state').textContent.includes('queued'));
    haltFlight();
    assert(!surveys.pending,'manual takeover cancels a pending departure');
    assert(!$('#survey-state').textContent.includes('queued'));
    quickAndromeda();
    assert(!anim&&surveys.pending===quickAndromeda);
  `,context);
}
runInContext(`
  listeners.DOMContentLoaded();
  assert(surveys.loaded&&surveys.andromeda&&M31_COUNT&&m31.infrared);
  assert(anim.express&&!surveys.pending,'queued departure starts after the surveys load');
  stopMove();restore();
`,context);

{
  const area=Array.from(html.matchAll(/id="dawn-(\d+)" data-map="(catalog\/earth\/dawn-[-\da-f]+\.png)" data-west="(-?\d+)"/g));
  assert.equal(area.length,16,'one local night-light field for each sunrise');
  let compressed=0;
  for(const [i,[,id,url,west]] of area.entries()){
    assert.equal(Number(id),i);
    const tile=runInContext("$('#dawn-"+id+"')",context);
    assert(!tile.src,'initial atlas loads no cabin tiles');
    tile.dataset={map:url,west};
    const bytes=readFileSync(new URL(url,import.meta.url));
    compressed+=bytes.length;
    assert(url.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes[24],bytes[25]],[1920,1280,8,0]);
    const types=[];
    for(let p=8;p<bytes.length;p+=12+bytes.readUInt32BE(p))types.push(bytes.toString('ascii',p+4,p+8));
    assert.deepEqual(types,['IHDR','IDAT','IEND']);
    const data=inflateSync(bytes.subarray(41,41+bytes.readUInt32BE(33)));
    assert.equal(data.length,1921*1280);
    if(i===10){
      const readAt=(lat,lon)=>data[Math.floor((51-lat)*80)*1921+Math.floor((lon-13)*80)+1];
      assert(readAt(41.01,28.97)>130,'bright core of Istanbul in the European pass');
      assert(readAt(43.2,33.25)<12,'dark Black Sea');
    }
  }
  console.log('Cupola local light grids:',compressed,'bytes for all 16 passes');
}

// Use SGP4 and a physical line of sight, independent of the orbit
// overview's enlarged craft and screen-space projection.
function checkCupolaGeometry(){
  const iss=byId('iss');
  assert.equal(typeof cupolaPass,'function','the ISS should have a time-bounded sunrise pass');
  const pass=cupolaPass(orbitOpening);
  assert(abs(pass.rise-Date.parse('2026-12-29T23:29:49Z'))<2000,'first sunrise after the opening UTC, independently bracketed with Python SGP4');
  const rises=orbitPasses(iss).rises;
  assert.equal(rises.length,16);
  for(const time of rises){
    const seat=cupolaPass(time);
    const tile=cupolaRegion(seat.index);
    assert.equal(tile.id,'dawn-'+seat.index);
    for(const ms of [seat.begin,seat.rise,seat.end]){
      const {lat,lon}=orbitSample(iss,ms);
      const [x,y]=cupolaUV(tile,lon/360,.5-lat/180);
      assert(x>.14&&x<.78&&y>.16&&y<.84,'night field follows the ISS across the date line');
    }
    assert(seat.begin>=orbitStart&&seat.end<=orbitEnd);
    assert(seat.begin<seat.rise-15000&&seat.end>seat.rise+30000);
    assert(abs(seat.rise-time)<3000,'honor a sunrise selected outside the station');
    const sample=orbitSample(iss,seat.rise),sun=orbitFrame(seat.rise).sun;
    assert(dot(sample.xyz,sun)<0);
    assert(abs(hypot(...cross(sample.xyz,sun))-6371)<.02,'Sun center on tangent ray to within 20 metres');
    for(const [w,h] of [[320,660],[412,915],[844,390],[1280,720],[2560,1080]]){
      for(const ms of [seat.begin,seat.rise,seat.end]){
        const view=cupolaView(ms,seat,w,h);
        assert(view.light>=0&&view.light<=1);
        assert(abs(hypot(...view.sun)-1)<1e-6);
        assert(abs(dot(view.north,view.east))<1e-6);
        const ray=cupolaRay(view,view.sx,view.sy);
        assert(dot(ray,view.sun)>.999999,'the projected Sun and the view ray agree');
        assert(view.sx>w*.22&&view.sx<w*.78&&view.sy>h*.18&&view.sy<h*.72,'the solar crossing is in view');
        assert(ray[2]>.78&&ray[1]<-.15,'the eye looks out a side window toward the limb');
        if(ms===seat.rise)assert(abs(view.light-.5)<.01);
        if(ms===seat.begin)assert(!view.light&&view.alt<0,'dawn begins in Earth shadow');
        if(ms===seat.end)assert(view.light===1&&view.alt>0,'the solar disc clears the Earth');
      }
    }
  }
  const next=cupolaPass(orbitEnd);
  assert(abs(next.rise-rises[0])<3000,'wrap at the replay boundary');
  const early=cupolaView(pass.begin,pass,1100,708),late=cupolaView(pass.end,pass,1100,708);
  assert(dot(early.front,late.front)<.99998,'surface moves with the orbital ground track');
  for(const view of [early,late]){
    const local=cupolaAxes(view.sample,pass.bearing);
    assert(view.inertialX&&dot(view.inertialX,local([1,0,0]))>.999999,'stars use an inertial meridian');
    // In window coordinates +Z goes forward, so the basis is left-handed.
    assert(dot(cross(view.inertialX,view.north),local([0,0,-1]))>.999999);
  }
  assert(early.sy>late.sy+20,'sun rises relative to the observer');
  const down=cupolaView(pass.rise,{...pass,tilt:-PI/2},960,800);
  assert(cupolaRay(down,480,400)[1]<-.9999,'the central pane faces Earth');

  assert.equal(typeof cupolaSurface,'function','the window needs an independent Earth intersection for each perspective ray');
  const zero={w:1,h:1,data:new Uint8Array([0,0,0,255])};
  const dark=cupolaSurface(early,{day:zero,night:zero,cover:zero});
  const bright=cupolaSurface(late,{day:zero,night:zero,cover:zero});
  const nadir=dark(0,-1,0),space=dark(0,.4,.916515);
  assert(nadir[2]>nadir[0]&&nadir[2]>space[2],'night side and sky are distinct');
  const hidden=dark(...early.sun),visible=bright(...late.sun);
  assert(visible[0]>230&&visible[1]>210&&hidden[0]<130,'solar radiance appears only above the tangent');
  const lit=cupolaSurface(early,{day:zero,night:{w:1,h:1,data:new Uint8Array([240])},cover:zero});
  assert(lit(0,-1,0)[0]>nadir[0]+60,'read night lights at the ground intercept');
  const regional={...cupolaRegion(pass.index),w:1,h:1,data:new Uint8Array([240])};
  const ground=near=>cupolaSurface(early,{day:zero,night:zero,cover:zero,near})(0,-1,0)[0];
  assert(ground(regional)>nadir[0]+60,'use the more detailed field below the observer');
  assert.equal(ground({...regional,west:regional.west+90}),nadir[0],'ignore the field outside its actual footprint');
  const pausedKey=cupolaRasterKey(early,1,false);
  assert.equal(pausedKey,cupolaRasterKey(cupolaView(pass.begin,pass,1100,708),1,false));
  for(const other of [late,{...early,w:720},{...early,focal:early.focal*1.25},{...early,forward:down.forward}]){
    assert.notEqual(pausedKey,cupolaRasterKey(other,1,false),'the view updates when the camera or time changes');
  }
  assert.notEqual(pausedKey,cupolaRasterKey(early,.5,false),'restore sampling quality after releasing the camera');
  const onHorizon=h=>[0,-sin(early.dip-h),cos(early.dip-h)];
  const low=dark(...onHorizon(.002)),high=dark(...onHorizon(.021));
  assert(low[0]>low[2]&&high[2]>high[0],'thin warm and blue atmospheric bands above the limb');
  const lower=dark(...onHorizon(-.00001)),upper=dark(...onHorizon(.00001));
  assert(Math.max(...lower.map((n,i)=>abs(n-upper[i])))<8,'no dark dashed seam where a software pixel crosses the horizon');
  assert.equal(typeof paneHit,'function','perspective intersections with all seven Cupola windows');
  const windows=new Set();
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    const hit=paneHit([sin(a)*cos(.39),-sin(.39),cos(a)*cos(.39)],[0,0,0]);
    windows.add(hit.index);
    assert(abs(hit.x)<1e-6&&hit.y<0&&hit.y>-.55);
  }
  windows.add(paneHit([0,-1,0],[0,0,0]).index);
  assert.equal(windows.size,7);
  const rib=paneHit([.5,0,sqrt(.75)],[0,0,0]);
  assert(abs(rib.x)>.4,'look between panes to see the rib');
  const front=paneHit([0,-.4,.91],[.04,0,0]);
  assert(abs(front.x-.04)<1e-6,'a moving eye shifts the window surround');

  assert.equal(typeof cupolaFrame,'function','render a perspective cabin in the software fallback');
  const tex={w:1,h:1,data:new Uint8Array([80,150,175,255])};
  const glass={w:1,h:1,data:new Uint8Array(4)};
  const view={...early,w:32,h:24,focal:18};
  const colors=new Uint8ClampedArray(32*24*4);
  cupolaFrame(view,{day:zero,night:zero,cover:zero},[tex,glass],colors,32,24);
  const center=(12*32+16)*4;
  assert(colors[center+3]===255&&colors[center+2]>colors[center+1]&&colors[center]>20,
    'an opaque rib occludes the limb');
  cupolaFrame(view,{day:zero,night:zero,cover:zero},[glass,glass],colors,32,24);
  assert(colors[center]<90&&colors.some((x,i)=>i%4===0&&x>colors[center]+40),'Earth shines through the glazing');
  console.log('Cupola perspective and 16 ISS limb crossings passed.');
}
runInContext('('+checkCupolaGeometry.toString()+')()',context,{filename:'cupola-geometry.js'});

// A worker cannot see the main thread's math helpers. Run the real
// worker body in isolation and compare every component on a small grid.
const diskWorker=createContext({});
runInContext(runInContext('diskWorkerSource()',context),diskWorker);
const makeDisk=runInContext('diskMap',context);
for(const bar of ['milky',false,true]){
  let result;
  diskWorker.postMessage=data=>{result=data};
  diskWorker.onmessage({data:{bar,size:96}});
  assert.equal(result.bar,bar);
  assert.deepEqual(Buffer.from(result.bytes),Buffer.from(makeDisk(96,bar?345:712,bar)));
}

function checkAtlas() {
  'use strict';
  function close(actual, expected, message, tolerance = 1e-10) {
    assert(Number.isFinite(actual) && Number.isFinite(expected) &&
      Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    message + ': ' + actual + ' vs ' + expected);
  }
  function vector(actual, expected, message) {
    for (let i = 0; i < 3; i++) close(actual[i], expected[i], message);
  }
  function projection(actual, expected, label, tolerance) {
    for (const k of ['x', 'y', 'z', 'k']) close(actual[k], expected[k], label + ' ' + k, tolerance);
  }

  const stars = window.STARS, galaxies = window.GALAXIES;
  assert.equal(stars.length, 24577 * 5);
  assert.equal(galaxies.length, 43390 * 3);
  for (const [data, stride] of [[stars, 5], [galaxies, 3]]) {
    assert(data.every(Number.isFinite));
    for (let i = 0; i < data.length; i += stride) {
      assert(data[i] >= 0 && data[i] < 360 && abs(data[i + 1]) <= 90);
      assert(data[i + 2] > 0 && (i === 0 || data[i + 2] >= data[i + 2 - stride]));
    }
  }
  {
    const ids=window.HYG_SOURCES,targets=window.TWOMASS_SOURCES;
    assert.equal(ids?.length,stars.length/5,'HYG source keys follow the sorted view');
    assert.equal(targets?.length,galaxies.length/3,'2MASS source keys follow the sorted view');
    const starIds=new Set(),names=new Set();
    let defaults=0;
    for(const [i,record] of ids.entries()){
      const [id,hip,spectrum,proper,missing]=record.split('|');
      assert(/^\d+$/.test(id)&&/^\d*$/.test(hip)&&!/[<>&]/.test(spectrum+proper));
      if(missing){assert.equal(stars[i*5+4],.5);defaults++}
      starIds.add(id);
    }
    assert.equal(starIds.size,ids.length);assert.equal(defaults,935);
    assert.equal(ids[0],'70666|70890|M5Ve|Proxima Centauri');
    for(const [i,record] of targets.entries()){
      const [id,v,shape,ratio,logA,alias]=record.split('|');
      assert(/^\d{8}[-+]\d{7}$/.test(id)&&!/[^\dA-Za-z ?_./-]/.test(shape+alias));
      assert(!ratio||+ratio>0&&+ratio<=1);
      assert(+logA>0&&+logA<5);
      close(galaxies[i*3+2],round(+v/70*3.26156*10)/10,'same 2MRS distance and velocity');
      names.add(id);
    }
    assert.equal(names.size,targets.length);
    assert(targets[0].startsWith('08015322+5044135|')&&targets[0].endsWith('|NGC 2500'));
  }
  assert.equal(new Set(catalog.map(o => o.id)).size, catalog.length);
  {
    // Independent Vallado C++ SGP4 reference (python-sgp4 2.25, WGS-72)
    // and WGS-84 geodetic coordinates at a common instant. This catches a
    // swapped station, a local-time epoch or a flipped Earth longitude.
    const when=Date.parse('2026-12-29T18:00:00Z');
    for(const [id,norad,r,lat,lon,h,v] of [
      ['iss',25544,[4008.243409,-1619.643147,-5248.841522],-50.700766,-30.206995,434.598409,7.650405],
      ['tiangong',48274,[-3470.933951,3743.561434,-4449.000527],-41.251126,124.631445,402.767884,7.668618],
      ['hubble',20580,[700.559456,-5976.556821,3249.877745],28.522489,-91.51886,465.694434,7.639349],
      ['landsat-9',49260,[-1105.204496,-114.091211,-7001.213641],-81.035773,177.689373,731.552834,7.487935]
    ]){
      const o=byId(id);
      assert(o&&o.host==='earth'&&o.norad===norad,'searchable Earth orbiter · '+id);
      const p=orbitSample(o,when);
      assert(hypot(...add(p.teme,r,-1))<.002,'TEME kilometers · '+id);
      assert(abs(p.lat-lat)<.00003&&abs(p.lon-lon)<.00003,'subpoint degrees · '+id);
      assert(abs(p.height-h)<.002&&abs(p.speed-v)<.00001,'geodetic altitude and inertial speed · '+id);
      const later=orbitSample(o,when+60000);
      assert(hypot(...add(later.teme,p.teme,-1))>440,'one UTC minute moves '+id);
      const frame=orbitFrame(when);
      const point=surfaceNormal(frame,p);
      assert(dot(point,norm(p.xyz))>.99999,'map meridian aligned to the propagated position');
      const eye=camera(360,270,240,.3,-.1,3.2,O),center={x:360,y:270,size:170};
      assert.equal(typeof orbitGeometry,'function','project the orbital tracks into the Earth view');
      const wide=orbitGeometry(eye,center);
      assert(!wide.project(mul(eye.back,-6800)).visible,'hide a spacecraft behind the planet');
      assert(wide.project(mul(eye.back,6800)).visible,'keep a spacecraft above the near side');
      assert(wide.project(mul(eye.right,6800)).visible,'show a spacecraft beyond the limb');
      for(let i=0;i<=40;i++){
        const g=orbitGeometry(eye,center,p,i/40);
        const pos=g.project(p.xyz);
        assert(Number.isFinite(pos.x+pos.y+g.planet.size)&&g.planet.size>=170);
        assert(abs(dot(g.up,g.right))<1e-8&&dot(cross(g.right,g.up),g.back)>.99999);
        if(i===40){
          assert(pos.visible&&hypot(pos.x-360,pos.y-270)<.01,'track the actual position above the horizon');
          assert(pos.y<g.planet.y-g.planet.size);
          const n=orbitSurface(.2,.45,g.inverseDistance);
          const repro=g.project(mul(add(add(mul(g.right,n[0]),g.up,n[1]),g.back,n[2]),6371));
          assert(abs((repro.x-g.planet.x)/g.planet.size-.2)<.0001);
          assert(abs((repro.y-g.planet.y)/g.planet.size+.45)<.0001);
        }
      }
    }
  }
  assert.equal(stages.length, 7);
  assert.equal(objects.length, 48);
  assert.equal(bodies.length, 9);
  assert.equal(window.PPS_SATURN.length,14101*3,'one value plus two confidence limits every 5 km');
  assert.deepEqual(ringReading(80000),[.071,.0571,.0853]);
  assert.deepEqual(ringReading(105000),[99,3.4273,99]);
  assert.deepEqual(ringReading(133600),[-.0132,-.0243,-.0019]);
  assert.equal(ringReading(143000),null);
  assert.equal(ringZone(80000),'C ring');
  assert.equal(ringZone(105000),'B ring');
  assert.equal(ringZone(119000),'Cassini Division');
  assert.equal(ringZone(128000),'A ring');
  assert.equal(ringZone(133570),'Encke Gap');
  assert.equal(ringOpacity(99),1);
  assert.equal(ringOpacity(-.0132),0);
  assert.equal(ringText(99),'Opaque');
  assert.deepEqual(ringWindow(0),[72000,142500]);
  assert.deepEqual(ringWindow(72000),[72000,74000]);
  assert.deepEqual(ringWindow(142500),[140500,142500]);
  assert.deepEqual(ringWindow(133570),[132570,134570]);
  const detailBins=ringBins(133570,960);
  assert.equal(detailBins.length,960);
  close(detailBins[0].mean,ringOpacity(ringReading(132570)[0]),'first sample at the left edge');
  close(detailBins.at(-1).mean,ringOpacity(ringReading(134570)[0]),'last sample at the right edge');
  close(detailBins[480].mean,ringOpacity(ringReading(133570)[0]),'sample under the center line');
  assert(detailBins.every(b=>b.mean>=0&&b.mean<=b.peak+1e-8&&b.peak<=1));
  assert(ringBins(0,960).every(b=>b.mean>=0&&b.mean<=b.peak+1e-8&&b.peak<=1));
  const packed=ringTextureData();
  assert.equal(packed.w,4096);
  assert.equal(packed.h,1);
  const ringAt=r=>globeSample(packed,(r-72000)/70500,.5,0,4)/255;
  assert(ringAt(105000)>.75&&ringAt(119000)<.15);
  // Filter over the display pixel. The nonzero feature around 133,580 km
  // also contributes to the next few samples on either side.
  assert.equal(ringAt(133570).toFixed(5),'0.03297');
  assert(ringAt(133610)<.01&&ringAt(133580)>ringAt(133610)*5);
  let total=0,rendered=0;
  for(let j=0;j<=14100;j++)total+=ringOpacity(ringReading(72000+j*5)[0])*(j===0||j===14100?.5:1);
  for(let j=0;j<packed.w;j++)rendered+=packed.data[4*j]/255;
  assert(abs(total/14100-rendered/packed.w)<.0001,'filter without losing overall opacity');
  {
    const levels=ringPyramid(packed);
    assert.equal(levels.length,13);
    assert.equal(levels.at(-1).w,1);
    close(levels.at(-1).data[0],rendered*255/packed.w,'integrated ring attenuation');
    const values=new Float64Array(3);
    const channel=(km,width)=>{
      ringFilter(levels,km,width,values);
      return values[0];
    };
    close(channel(133570,0),ringAt(133570),'keep a resolved measurement');
    assert(channel(133600,.022)>channel(133600,0),'collect the neighboring material in a wide pixel');
    assert(channel(119000,.006)<.17,'keep the Cassini Division distinct');
    assert(channel(105000,.01)>.8,'a dense region of the B ring remains opaque');
    assert.equal(channel(72200+ringMax,.02),0,'no material outside the profile');
  }
  assert(ringAt(100000)>ringAt(80000),'the main rings derive from the observed profile');
  for(const id of ['oblique','edge','pole']){
    const pose=saturnPose(id);
    const c=camera(0,0,1,pose.yaw+1.38,pose.pitch+.43,3.2,O,-.12);
    const angle=dot(c.back,saturnFrame.north);
    if(id==='edge')close(angle,0,'edge-on Saturn');
    if(id==='pole')close(angle,1,'above the ring plane');
    if(id==='oblique')assert(angle>.24&&angle<.68&&dot(c.back,saturnFrame.sun)>.28);
    const view=globeView(c,saturnFrame,saturnFrame.sun);
    for(const [w,h] of [[320,568],[360,740],[375,760],[390,844],[430,932],[568,320],[667,375],[820,1180],[960,604],[1150,650],[1280,720],[1920,1080]]){
      for(const inspect of [false,true]){
        const frame=ringFrame(w,h,inspect);
        const size=fitRings(frame,view,1);
        const extent=axis=>size*max(1,sqrt(max(0,1-view.north[axis]**2))*ringMax/saturnRadius);
        assert(extent(0)<=(frame.right-frame.left)*.501,'horizontal fit · '+[w,h,id]);
        assert(extent(1)<=(frame.bottom-frame.top)*.501,'vertical fit · '+[w,h,id]);
        assert(size>19&&size<=min(w,h)/2,'usable ring size · '+[w,h,id]);
        close(fitRings(frame,view,1.8),size*1.8,'user magnification after framing');
      }
    }
    const at=(x,y)=>saturnRay(view,x,y);
    const sample=saturnSampler(view,{w:1,h:1,data:new Uint8Array([222,190,151,255])},packed);
    assert(at(0,0).hit);
    assert(!at(2.5,.01).hit&&!at(2.5,.01).ring);
    assert.equal(sample(2.5,0)[3],0);
    assert.equal(sample(0,0)[3],255);
    if(id==='edge'){
      assert.equal(at(1.6,0).ring,false);
      assert(!at(view.north[0]*.95,view.north[1]*.95).hit,'oblate gas giant');
    }
    if(id==='pole'){
      assert(at(1.8,0).ring);
      close(at(1.8,0).km,1.8*60268,'the ring radius uses the equatorial radius');
      assert(sample(1.8,0)[3]>128&&sample(1.8,0)[3]>sample(1.98,0)[3]);
    }
    if(id==='oblique'){
      const r=1.67,b=hypot(...view.north.slice(0,2)),a=r*view.north[2]/b;
      const far=at(a*view.north[0],a*view.north[1]);
      const near=at(-a*view.north[0],-a*view.north[1]);
      assert(far.hit&&near.hit&&!far.ring&&near.ring,'ring plane behind and in front of Saturn');
      close(near.km,r*60268,'inverse projection of a foreground ring');
    }
  }
  const moon=byId('moon');
  assert(moon&&moon.host==='earth','the Moon should be a searchable satellite of Earth');
  assert.equal(moon.metric,'384,400 km');
  for(let i=0;i<=32;i++){
    const a=lunarFrame(i/32),b=lunarFrame(i/32+1);
    close(hypot(...a.radial),1,'orbital radius');
    vector(a.radial,b.radial,'lunar return');
    close(dot(a.front,a.radial),-1,'the near side always faces Earth');
    vector(cross(a.east,a.north),a.front,'lunar map orientation');
  }
  const earthCamera=lunarPose(0);
  {
    const field={w:4,h:2,data:new Uint8Array([20,40,60,80,120,140,160,180])};
    const view={east:[1,0,0],north:[0,1,0],front:[0,0,1],sun:[0,0,1]};
    const raw=mercurySampler(view,'mdis',field);
    assert.deepEqual([...raw(0,0)],[100,100,100,255],'zero longitude matches the middle of the MDIS mosaic');
    assert(raw(.7,0)[0]>raw(-.7,0)[0],'longitude increases eastward');
    assert(raw(0,.7)[0]<raw(0,-.7)[0],'north at the top');
    assert.equal(raw(1.01,0)[3],0);
    const dark=mercurySampler({...view,sun:[0,0,-1]},'lit',field);
    assert(dark(0,0)[0]<20,'night side of the illuminated view');
    assert.equal(mercurySampler({...view,sun:[0,0,-1]},'mdis',field)(0,0)[0],100,'lighting is optional');
  }
  {
    const direction=solarPose(byId('sun'));
    assert(sunCells.repeatY,'the shader repeats both axes of the noise lattice');
    const lattice=solarLattice().data;
    for(let i=0;i<256;i+=7)for(let j=0;j<256;j+=7){
      assert.equal(lattice[4*(j*256+i)+1],lattice[4*(((j+17)%256)*256+(i+37)%256)],
        'adjacent volume slices agree at their shared plane');
    }
    const sampleAt=(yaw,roll)=>{
      const view=camera(0,0,1,1.38+direction.yaw+yaw,.43+direction.pitch,3.2,O,roll);
      const sample=sunSampler(globeView(view,sunFrame,view.back));
      return (x,y)=>[...sample(x,y)];
    };
    const first=sampleAt(0,0),back=sampleAt(PI,0),rolled=sampleAt(0,PI);
    let contrast=0,light=0,edge=0,n=0;
    for(let i=0;i<228;i++){
      const a=TAU*i/228,x=cos(a),y=sin(a);
      const here=first(.63*x,.63*y);
      assert.equal(here[3],255);
      assert.deepEqual(here,rolled(-.63*x,-.63*y),'features rotate with the photosphere');
      contrast+=abs(here[1]-back(.63*x,.63*y)[1]);
      light+=here[1];edge+=first(.98*x,.98*y)[1];n++;
    }
    assert(contrast/n>13,'two solar hemispheres have different features');
    assert(light/n>edge/n+23,'solar limb darkening');
    assert.equal(first(1.03,0)[3],0,'keep the surrounding corona visible');
  }
  const naturalView=camera(0,0,1,1.38+earthCamera.yaw,.43+earthCamera.pitch,3.2,O);
  vector(naturalView.back,lunarFrame(0).front,'initial lunar view faces the near side');
  const startLight=dot(naturalView.back,lunarFrame(0).sun);
  assert(startLight>.35&&startLight<.9,'the Moon should show both illuminated terrain and a terminator');
  for(const [id,lat,lon] of [['apollo-11',.67416,23.47314],['change-4',-45.4561,177.5885],['change-6',-41.6385,-153.9852],['blue-ghost',18.5623,61.8103]]){
    const site=byId(id);
    assert(site&&site.host==='moon','a searchable lunar site · '+id);
    const time=siteLightTime(site);
    const frame=lunarFrame(time),p=surfaceNormal(frame,site);
    close(hypot(...p),1,'point on the lunar globe');
    close(Math.asin(dot(p,frame.north))/RAD,lat,'lunar latitude');
    close(Math.atan2(dot(p,frame.east),dot(p,frame.front))/RAD,lon,'east-positive lunar longitude');
    const field=lunarHeights(site);
    assert(field&&field.grid.length===512*512);
    const height={'apollo-11':-1915,'change-4':-5931,'change-6':-5255,'blue-ghost':-3649.5}[id];
    close(field.meters,height,'nearest LOLA cell in meters relative to 1737.4 km');
    const x=Math.floor((lon+180)*16),y=Math.floor((90-lat)*16);
    assert.equal(field.x,x-256);assert.equal(field.y,y-256);
    const center=lunarGradient(field,(x+.5)/5760,(y+.5)/2880);
    close(center.east,field.grid[256*512+257]-field.grid[256*512+255],'adjacent east-west samples');
    if(id==='change-4'){
      const a=lunarGradient(field,0,(y+.5)/2880),b=lunarGradient(field,1,(y+.5)/2880);
      close(a.east,b.east,'relief wraps at the anti-meridian');
      close(a.north,b.north,'meridian continuity');
      assert.equal(a.weight,1);
    }
    assert.equal(lunarGradient(field,.22,.1).weight,0,'no extrapolation outside the site crop');
    assert(dot(p,frame.sun)>.4,'land on a lit region');
    assert((dot(p,frame.front)>0)===(['apollo-11','blue-ghost'].includes(id)),'near and far side');
    const pose=lunarPose(time,site);
    const c=camera(0,0,1,pose.yaw+1.38,pose.pitch+.43,3.2,O,-.12);
    vector(c.back,p,'center the landing site');
  }
  {
    const slopes=new Int16Array(1024*512*2);
    const last=2*(256*1024+1023),first=2*256*1024;
    slopes[last]=50;slopes[first]=10;slopes[last+1]=4;slopes[first+1]=-12;
    const left=lunarOverviewGradient(slopes,0,256.5/512,{});
    const right=lunarOverviewGradient(slopes,1,256.5/512,{});
    close(left.east,30,'smooth the preview lighting at the antimeridian');
    close(left.north,-4,'retain both slope components');
    close(left.east,right.east,'seam-free low-resolution terrain');
  }
  {
    const {samples,field}=opalDecoder()(opalBytes,1);
    assert.equal(samples.length,4*1800*900);
    assert(field.w===1800&&field.h===900&&field.data.length===samples.length);
    const value=(lon,lat)=>opalValues(samples,lon,lat);
    assert.deepEqual(value(127.5,-22.4),[813,526,236,167],'rotation B, storm vicinity in System III west longitude');
    assert.deepEqual(value(-232.5,-22.4),value(127.5,-22.4),'west longitudes wrap');
    assert.deepEqual(value(360,0),value(0,0));
    assert(value(127.5,22.4)[2]>600,'the northern hemisphere is not mirrored');
    for(const lat of [-90,-80,80,90])assert.equal(value(22,lat),null,'unmeasured polar cap');
    assert(value(0,79.79)&&value(0,-79.79),'last complete bins');
    assert.throws(()=>opalDecoder()(opalBytes.subarray(1),1),'reject a truncated observation');
    const unpack=opalDecoder();
    const size=3600*150;
    let result;
    for(let i=0;i<opalBytes.length;i+=size){
      assert(!result,'no partial measurement is visible');
      result=unpack(opalBytes.subarray(i,i+size),1);
    }
    assert.deepEqual(result.samples,samples);
    assert.deepEqual(result.field.data,field.data);
    for(const turn of [0,.04,.61,1]){
      const frame=jupiterFrame(turn);
      vector(cross(frame.east,frame.north),frame.front,'Jovian grid orientation');
      vector(frame.front,jupiterFrame(turn+1).front,'System III turn');
      const pose=jupiterPose('great-red-spot',turn);
      const c=camera(0,0,1,pose.yaw+1.38,pose.pitch+.43,3.2,O,-.12);
      const view=globeView(c,frame,frame.sun);
      const a=jupiterRay(view,0,0);
      close(a.west,127.5,'storm longitude');
      close(a.lat,-22.4,'planetographic, not geocentric');
      assert(!jupiterRay(view,1.02,0));
      const p=jupiterRay(view,.21,.37);
      const target=jupiterAim(p,frame);
      const ray=norm(add(add(mul(c.right,.21),c.up,.37),c.back,p.z));
      vector(target,ray,'inverse orthographic tap on the ellipsoid');
      assert.deepEqual(value(127.5,-22.4),value(a.west,-22.4));
      if(!turn){
        const rgb=jupiterSampler(view,'color',field,.002),gas=jupiterSampler(view,'methane',field,.002);
        const [r,g,b,alpha]=rgb(0,0);
        assert(r>g&&g>b&&alpha===255,'the storm has strong red contrast');
        const [v,v2,v3]=gas(0,0);
        assert(v===v2&&v===v3&&v>140,'bright methane-band storm');
        const compare=jupiterSampler({...view,probe:0},'compare',field,.002);
        assert.deepEqual([...compare(-.14,.01)],[...rgb(-.14,.01)]);
        assert.deepEqual([...compare(.14,.01)],[...gas(.14,.01)]);
        assert.equal(rgb(1.001,0)[3],0);
      }
    }
    const equator={east:[1,0,0],north:[0,1,0],front:[0,0,1],sun:[0,0,1]};
    assert(!jupiterRay(equator,0,.95),'the polar radius is smaller than the equatorial radius');
    assert(jupiterRay(equator,.95,0));
    close(jupiterRay(equator,.5,0).west,330,'west longitude decreases to the right');
    close(jupiterRay(equator,-.5,0).west,30,'positive west toward the left');
    assert(jupiterRay(equator,0,.93).lat>79.8,'northern unmeasured cap');
    const flat=jupiterSampler(equator,'color-flat',field,.002);
    for(const sign of [1,-1]){
      const y=sign*.93;
      const color=[...flat(0,y)];
      assert(color[0]>200&&color[0]>color[1]&&color[1]>color[2],'extend OPAL display colors across both poles');
      const polar={east:[1,0,0],front:[0,-sign,0],north:[0,0,sign],sun:[0,0,1]};
      const lit=jupiterSampler(polar,'color',field,.001);
      const dark=jupiterSampler({...polar,sun:[0,0,-1]},'color',field,.001);
      assert(lit(0,0)[0]>190&&dark(0,0)[0]<12,'polar pixels follow sunlight on both hemispheres');
      const methane=jupiterSampler(polar,'methane-flat',field,.001);
      const [r,g,b]=methane(.04,.03);
      assert(r===g&&g===b&&r>150,'no colored polar patch in the methane band');
      const a=sign===1?0:field.h-1;
      for(const x of [0,140,903,1799]){
        const k=(a*field.w+x)*4;
        assert.deepEqual([...samples.slice(k,k+4)],[0,0,0,0],'no extrapolation in the measurements');
        for(let i=0;i<4;i++)assert.equal(field.data[k+i],field.data[a*field.w*4+i],'longitude converges at the pole');
      }
      const ring=a+sign*5;
      for(let i=0;i<4;i++){
        const levels=Array.from({length:field.w},(_,x)=>field.data[4*(ring*field.w+x)+i]);
        assert(max(...levels)-min(...levels)<=4,'fade radial streaks within one degree of the pole');
      }
      for(const u of [0,.05,.5,.97]){
        const edge=.5-sign*79.8/180;
        for(let i=0;i<4;i++)assert(abs(globeSample(field,u,edge-1e-7,i,4)-globeSample(field,u,edge+1e-7,i,4))<.1);
      }
    }
    // A continuous value exactly halfway between two bytes may round in
    // either direction on opposite sides of the meridian.
    const left=[...flat(-1e-8,0)],right=[...flat(1e-8,0)];
    for(let c=0;c<4;c++){
      close(globeSample(field,-1e-11,.5,c,4),globeSample(field,1e-11,.5,c,4),'continuous samples at zero west',1e-7);
      assert(abs(left[c]-right[c])<=1,'no visible meridian');
    }
    for(let c=0;c<4;c++){
      let n=0,lo=Infinity,hi=-Infinity;
      for(let i=c;i<samples.length;i+=4){
        const q=samples[i];
        if(q){n++;lo=min(lo,q);hi=max(hi,q)}
      }
      assert.equal(n,1436400);
      assert.deepEqual([lo,hi],[[559,1555],[392,1039],[229,1868],[17,442]][c]);
    }
  }
  {
    const field=decodeMola(molaBytes,1);
    assert(field.length===2880*1440,'one height per eighth-degree cell');
    assert.equal(marsHeight(field,0,0),-1533);
    assert.equal(marsHeight(field,226,18.4),20245);
    assert.equal(marsHeight(field,300.8,-13.74),-4266);
    assert.equal(marsHeight(field,70,-42.66),-6711);
    assert.equal(marsHeight(field,-134,18.4),20245,'west longitudes wrap');
    let low=Infinity,high=-Infinity;
    for(const h of field){low=min(low,h);high=max(high,h)}
    assert.deepEqual([low,high],[-8135,21159],'global topographic range');
    assert.throws(()=>decodeMola(molaBytes.subarray(1),1),'reject truncated topography');
    const tex=marsSlopes(field);
    assert.equal(tex.length,4*field.length);
    for(let i=0;i<field.length;i+=659){
      assert.equal(tex[i*4+2]*128+tex[i*4+3]-8192,field[i],'no precision loss in packed heights');
    }
    for(const id of ['mars','olympus-mons','valles-marineris','hellas-planitia']){
      const site=marsSite(id)||marsOverview;
      const t=marsPhase(id),frame=marsFrame(t),pose=marsPose(t,id);
      const p=surfaceNormal(frame,site);
      const c=camera(0,0,1,pose.yaw+1.38,pose.pitch+.43,3.2,O,-.12);
      vector(c.back,p,'geographic center · '+id);
      vector(marsFrame(t+1).front,frame.front,'one Martian sol');
      vector(cross(frame.east,frame.north),frame.front,'orientation');
      assert(dot(frame.sun,p)>.35,'land in daylight · '+id);
      const geo=marsCoords(c.back,frame);
      close(geo.lon,site.lon,'Martian east longitude');
      close(geo.lat,site.lat,'planetocentric latitude');
      const view=globeView(c,frame,frame.sun);
      const probe=globeRay(c,.3,-.7);
      close(dot(c.right,probe),.3,'inverse longitude on the projected disk');
      close(dot(c.up,probe),-.7,'inverse latitude on the projected disk');
      assert.equal(globeRay(c,1,-.5),null);
      const sample=marsSampler(view,'height',{topography:{data:tex,w:2880,h:1440}});
      const rgb=sample(0,0);
      assert.equal(rgb[3],255);
      if(id==='olympus-mons')assert(rgb[0]>215&&rgb[1]>175,'summit plateau near the top of the color scale');
      if(id==='hellas-planitia')assert(rgb[0]<rgb[2]*.5,'basin in blue');
    }
  }
  const ePose=visitPose('earth');
  const eBack=camera(0,0,1,1.38+ePose.yaw,.43+ePose.pitch,3.2,O).back;
  assert(dot(eBack,lunarFrame(0).sun)>.25,'an illuminated Earth and Moon on arrival');
  {
    const first=earthFrame(0);
    vector(earthFrame(.25).front,first.east,'the Earth turns eastward');
    close(Math.acos(first.north[1])/RAD,23.4,'Earth obliquity');
    for(const d of [0,.1,.37,1,27.319,27.32,142.2]){
      const frame=earthFrame(d);
      vector(earthFrame(d+1).front,frame.front,'one model solar day');
      vector(cross(frame.east,frame.north),frame.front,'right-handed geographic axes');
      vector(frame.north,first.north,'fixed spin axis');
      const c=camera(0,0,1,d,.6,3.2,O,-.12);
      const local=earthView(c,d);
      for(const axis of ['east','front','north','sun']){
        const v=local[axis];
        vector(add(add(mul(c.right,v[0]),c.up,v[1]),c.back,v[2]),
          axis==='sun'?lunarFrame(0).sun:frame[axis],'shared camera and solar direction');
      }
    }
    for(const size of [76,158,260,511]){
      close(earthRadius(111,1,2*size),2*earthRadius(111,1,size),'the globe follows close-up magnification');
      assert(earthRadius(90,1,size)>.53*size&&earthRadius(180,1,size)<.66*size,'leave room for the Moon');
    }
    for(const [w,h,r,y] of [[320,568,85,290],[375,667,118,340],[390,844,157,412],[1280,720,252,328]]){
      const planet={x:w/2,y,size:.6*r};
      const satellite={x:w/2+.997*r,y:y+.09*r,size:.164*r};
      const label=companionLabel(satellite,planet,36,w,h);
      assert(label&&label.x>=8&&label.x+36<=w-(h<=740&&w<571?52:8),'a legible Moon label outside the toolbar');
      const dx=clamp(planet.x,label.x,label.x+36)-planet.x;
      const dy=clamp(planet.y,label.y-12,label.y+12)-planet.y;
      assert(hypot(dx,dy)>planet.size+3,'Moon label avoids the globe');
    }
    assert(!earthMaps.day.image&&!earthMaps.night.image&&!earthMaps.cover.image,'defer the terrestrial maps');
    const map={w:4,h:2,data:Uint8ClampedArray.from([0,16,32,48,64,80,96,112])};
    close(globeSample(map,.125,.25),0,'geographic cell centers');
    close(globeSample(map,.625,.75),96,'southern hemisphere');
    close(globeSample(map,1,.25),24,'interpolate across the meridian');
    close(globeSample(map,-.125,.25),48,'wrap to the west');
    close(globeSample(map,.875,1),112,'clamp at the south pole');
    const fill=x=>({w:1,h:1,data:Uint8ClampedArray.from(x)});
    const sample={day:fill([90,125,37,255]),night:fill([0]),cover:fill([0])};
    const view={east:[1,0,0],front:[0,0,1],north:[0,1,0],sun:[0,0,1]};
    const pixel=(layer='globe',x=0,y=0)=>Array.from(earthSampler(view,layer,sample)(x,y));
    const green=pixel();
    assert(green[1]>green[0]&&green[1]>green[2]&&green[3]===255,'green terrain under a high Sun');
    const surface=pixel('surface');
    sample.cover=fill([255]);
    assert(pixel()[2]>green[2]+50,'clouds are visible in sunlight');
    assert.deepEqual(pixel('surface'),surface,'the surface map omits model clouds');
    sample.cover=fill([0]);sample.night=fill([255]);
    assert.deepEqual(pixel(),green,'hide the lights under direct sunlight');
    const lights=pixel('lights');
    view.sun=[0,0,-1];
    assert.deepEqual(pixel('lights'),lights,'the lights map is independent of phase');
    assert.deepEqual(pixel('surface'),surface,'the surface map is independent of phase');
    assert(pixel()[0]>155&&pixel()[0]>pixel()[2],'show warm lamps on the night side');
    sample.night=fill([0]);
    assert(pixel()[0]<20,'unlit night surface');
    assert.equal(pixel('globe',1.15,0)[3],0,'transparent space outside the atmosphere');
    assert.equal(pixel('globe',.8,.6).every(Number.isFinite),true,'finite limb');
    view.inverseDistance=.94;view.sun=[0,0,1];
    const horizon=pixel('globe',.9999,0);
    assert(horizon[2]>180&&horizon[2]>horizon[1],'retain the thin blue limb at orbital height in Canvas');
    sample.day=fill([0,0,120,255]);
    const n=orbitSurface(.65,0,view.inverseDistance);
    const observer=norm(add([0,0,1],n,-view.inverseDistance));
    view.sun=add(mul(n,2*dot(observer,n)),observer,-1);
    const glare=pixel('globe',.65,0);
    assert(glare[0]>100&&glare[0]>pixel('globe',.25,0)[0]+85,'the ocean reflects sunlight toward the local eye');
    assert(earthCaption('surface').en.includes('Loading'));
    assert.equal(typeof orbitCloudTexture,'function','repeatable cloud detail for the simulated near view');
    const fine=orbitCloudTexture();
    assert.equal(fine.length,64**3);
    assert.deepEqual(fine,orbitCloudTexture(),'a saved view has stable cloud texture');
    assert(abs(fine.reduce((sum,v)=>sum+v,0)/fine.length-127.5)<1,'the modulation is centered');
    earthMaps.day.failed=true;
    assert(/unavailable/.test(earthCaption('surface').en),'never present a fallback drawing as measured terrain');
    earthMaps.day.failed=false;
  }
  for(const [id,period,a] of [['sirius',50.1284,19.783],['alpha-centauri',79.762,23.299]]){
    const host=byId(id);
    assert(catalog.some(o=>o.host===id&&o.name.endsWith(' B')),'searchable companion for '+id);
    const system=multipleStars[id];
    close(system.period,period,'binary period');
    close(system.a,a,'angular semimajor axis divided by parallax',.0002);
    const far=binaryPositions(system,0),near=binaryPositions(system,.5);
    close(hypot(...add(far.a,far.b,-1)),a*(1+system.e),'apastron',.0002);
    close(hypot(...add(near.a,near.b,-1)),a*(1-system.e),'periastron',.0002);
    for(let i=0;i<=42;i++){
      const t=i/42,p=binaryPositions(system,t),q=binaryPositions(system,t+1);
      vector(p.a,q.a,id+' returns after one period');
      vector(add(mul(p.a,system.massA),p.b,system.massB),O,id+' center of mass');
      close(p.anomaly-system.e*sin(p.anomaly),TAU*(t+.5),'Kepler equation');
    }
    assert(hypot(...add(near.b,binaryPositions(system,.505).b,-1))>
      hypot(...add(far.b,binaryPositions(system,.005).b,-1)),'orbital speed changes with separation');
    assert.equal(host.id,id);
  }
  assert(hypot(...multipleStars['alpha-centauri'].outer)>12000,'Proxima lies far beyond the pair');
  const hostC=byId('proxima');
  for(const [id,radius,period,mass] of [['proxima-d',.02881,5.12338,.260],['proxima-b',.04848,11.18465,1.055]]){
    const p=byId(id);
    assert(p&&p.host===hostC.id,'a Proxima planet from the adopted radial velocity fit · '+id);
    close(p.orbitAU,radius,'orbital radius from the circular fit');
    close(p.period,period,'fitted orbital period');
    close(p.minimum,mass,'minimum mass, not true mass');
    assert(!('au' in p),'planet distance is relative to Proxima, never the Sun');
    for(let i=0;i<30;i++){
      const position=proximaPosition(p,i);
      vector(position,proximaPosition(p,i+period),'orbital closure in days');
      vector(position,mul(proximaPosition(p,i+period*.5),-1),'opposite orbital phase');
      close(hypot(...position),radius,'circular solution');
    }
  }
  {
    assert.equal(jovian2015.length,411);
    assert(jovian2015.every(r=>r.length===17&&r.every(Number.isFinite)));
    const ids=['io','europa','ganymede','callisto'];
    assert.deepEqual(galileans.map(o=>o.id),ids);
    assert(galileans.every(o=>o.host===jupiter.id&&!o.map.requested));
    // Independent Horizons calls at the three down-leg light-time
    // corrected instants. The check vectors are in km, in the local
    // east/north/noon system, before display scaling.
    const expected=[
      [7588,351.090517,353.904862,[[46644.86,196.7,417559.76],[-70549.22,-4618.28,673245.89],[-1047680.91,205.24,-221642.84],[25649.42,3498.07,1872838.42]]],
      [7609,3.787946,6.599324,[[68361.05,203.1,414598.41],[-53466.63,-4532.27,674777.64],[-1050395.62,171.71,-208232.98],[36001.78,3459.93,1872615.43]]],
      [7630,16.485374,19.293786,[[89891.95,208.95,410513.47],[-36349.37,-4443.31,675872.25],[-1052938.79,138.15,-194789.18],[46353.05,3421.68,1872335.45]]]
    ];
    for(const [minute,observer,subsolar,vectors] of expected){
      const state=jovianState(minute);
      const {earth,frame,sun,moons}=state;
      const observerW=v=>(360-Math.atan2(dot(v,frame.east),dot(v,frame.front))/RAD)%360;
      assert(abs(observerW(earth)-observer)<.0001,'sub-observer longitude at '+minute);
      assert(abs(observerW(sun)-subsolar)<.0001,'subsolar longitude at '+minute);
      const right=norm(cross(frame.north,earth)),up=cross(earth,right);
      const x=v=>dot(v,right),y=v=>dot(v,up);
      for(let k=0;k<moons.length;k++){
        const m=moons[k];
        assert(hypot(...add(m.position,jovianVector(vectors[k]),-1))<8,'JPL position '+ids[k]+' at '+minute);
        close(dot(m.frame.front,norm(m.position)),-1,'the zero meridian faces Jupiter');
        vector(cross(m.frame.east,m.frame.north),m.frame.front,'right-handed sphere');
        close(dot(m.frame.east,m.frame.north),0);
      }
      const [io,europa,ganymede,callisto]=moons;
      assert(!ganymede.shadow&&dot(ganymede.position,earth)<0,'Ganymede is behind the plane');
      if(minute===7588){
        assert(europa.shadow&&io.shadow&&callisto.shadow);
        assert(x(europa.shadow)<x(callisto.shadow)&&x(callisto.shadow)<x(io.shadow),
          'Hubble at 06:28 UT shows Europa, Callisto and Io shadows from left to right');
        assert(x(europa.position)<-71492&&x(callisto.position)>-71492);
        assert(x(io.position)>0&&x(io.position)<71492);
        assert(y(callisto.position)>y(io.position));
        for(const m of [europa,callisto,io]){
          const surface=m.shadow;
          close(dot(surface,surface)+jupiterK*dot(surface,frame.north)**2,1,'shadow on ellipsoid',1e-8);
          const sunRay=norm(add(mul(sun,state.sunDistance),surface,-1));
          vector(norm(add(mul(m.position,1/71492),surface,-1)),sunRay,'shadow follows the Sun');
        }
      }
      if(minute===7630){
        assert(!io.shadow&&europa.shadow&&callisto.shadow);
        assert(x(europa.position)>-71492&&x(europa.position)<x(callisto.position));
        assert(y(europa.position)<y(callisto.position)&&x(io.position)>68000,
          'Hubble at 07:10 UT shows Europa below Callisto and Io at the eastern limb');
      }
    }
    for(let m=0;m<=jovianMinutes;m+=17){
      const state=jovianState(m);
      assert(state.sunDistance>11000&&state.sunDistance<11300);
      for(const {o,position} of state.moons)assert(abs(hypot(...position)/o.axis-1)<.024,o.name+' separation');
    }
    for(const [i,[id,x,y]] of [['pele',810,309],['pwyll',252,328],['galileo-regio',663,128],['valhalla',865,214]].entries()){
      const site=byId(id),o=galileans[i];
      assert.equal(site.host,o.id);
      const frame=jovianState(7588).moons[i].frame;
      const normal=surfaceNormal(frame,site);
      const p=moonMapUV(o,Math.atan2(dot(normal,frame.east),dot(normal,frame.front)),dot(normal,frame.north));
      assert(abs(p[0]*1024-x)<2&&abs(p[1]*512-y)<2,'place the USGS feature on the correct hemisphere · '+id);
    }
    // Uniform circular solar disk and a finite, partially covering moon.
    close(solarOcclusion(0,1,2),1);
    close(solarOcclusion(0,2,1),.25);
    close(solarOcclusion(3,2,1),0);
    close(solarOcclusion(1,1,1),2/3-sqrt(3)/(2*PI));
    const at=jovianState(7600),right=norm(cross(at.frame.north,at.earth));
    const cam={right,up:cross(at.earth,right),back:at.earth};
    const plain=globeView(cam,at.frame,at.sun),shadowed=transitView(cam,at);
    assert.equal(shadowed.occluders.length,3);
    const field=opalDecoder()(opalBytes,1).field;
    const lit=jupiterSampler(plain,'color',field,.001);
    const dark=jupiterSampler(shadowed,'color',field,.001);
    const without=jupiterSampler(shadowed,'color-flat',field,.001);
    const noEffect=jupiterSampler(plain,'color-flat',field,.001);
    for(const m of at.moons.filter(m=>m.shadow)){
      const x=dot(m.shadow,cam.right),y=dot(m.shadow,cam.up);
      const q=jupiterRay(shadowed,x,y);
      close(q.z,dot(m.shadow,cam.back),'shadow ray faces Earth',1e-6);
      const tint=transitLight(shadowed,x,y,q.z);
      assert(tint<.07&&tint>=.02,'full umbra · '+m.o.name);
      assert(dark(x,y)[0]<lit(x,y)[0]*.1);
      assert.deepEqual([...without(x,y)],[...noEffect(x,y)],'no eclipses in the observed layer');
    }
    close(transitLight(shadowed,0,0,1),1);
    {
      // Source masks must detect gaps even if JPEG filtering made them
      // non-black, including holes separated from the outermost row.
      for(const [id,hemispheres] of [['io',[]],['europa',[1]],['ganymede',[0,1]],['callisto',[0,1]]]){
        const w=1024,h=512,data=new Uint8ClampedArray(w*h*4).fill(143);
        for(let i=3;i<data.length;i+=4)data[i]=255;
        const field={w,h,data};
        const pixel=(x,y)=>[...data.subarray(4*(y*w+x),4*(y*w+x+1))];
        const dark=4*(83*w+129);
        data.fill(0,dark,dark+3);
        maskMoonGaps(field,id);
        assert.deepEqual(pixel(129,83),[0,0,0,255],'preserve measured dark terrain');
        assert.deepEqual(pixel(500,280),[143,143,143,255],'leave the equator untouched');
        for(const side of [0,1]){
          let missing=0;
          for(let d=0;d<85;d++)for(let x=0;x<w;x++){
            const i=4*((side?h-d-1:d)*w+x);
            if(!data[i+3])missing++;
          }
          assert.equal(missing>100,hemispheres.includes(side),id+' polar coverage '+side);
        }
        if(id==='europa'){
          assert.deepEqual(pixel(512,511),[143,143,143,0],'keep the missing flag behind a continuous surface');
          const south={north:[0,0,-1],east:[1,0,0],front:[0,1,0],sun:[0,0,1]};
          const sample=galileanSampler(south,'europa-flat',field,.001);
          assert.deepEqual([...sample(0,0)],[143,143,143,255],'no hatch in a missing region');
          const night=galileanSampler({...south,sun:[0,0,-1]},id,field,.001);
          assert(night(0,0)[0]<10,'light the entire moon');
        }
      }
    }
    for(const o of galileans){
      const field={w:2,h:2,data:new Uint8ClampedArray([110,120,140,255,140,150,165,255,134,99,150,255,114,115,189,255])};
      const sample=galileanSampler(plain,o.id,field,.004);
      assert(sample(0,0)[3]===255&&sample(1.01,0)[3]===0);
      const flat=galileanSampler(plain,o.id+'-flat',field,.004);
      assert(flat(.88,.1)[0]>sample(.88,.1)[0],'light falls off toward the limb');
      const half=galileanSampler({...plain,mosaic:.5},o.id,field,.004);
      assert(abs(half(.88,.1)[0]-(sample(.88,.1)[0]+flat(.88,.1)[0])*.5)<=1,
        'blend the map into the lit sphere without a flash');
    }
  }
  // Non-spinning compact object, in units G = c = M = 1.
  const critical=3*sqrt(3);
  const captured=traceLight(critical*.999),escape=traceLight(critical*1.001);
  assert(!captured.escaped&&escape.escaped,'the Schwarzschild critical impact parameter separates capture and escape');
  assert(escape.angle>TAU,'near-critical rays can wrap around the shadow');
  const distant=traceLight(1000);
  close((distant.angle-PI)*1000,4,'Schwarzschild weak deflection',.004);
  const plunge=traceLight(4);
  assert(!plunge.escaped&&plunge.angle>0&&plunge.angle<PI,'stop at the event horizon');
  const sampleRay=traceLight(8);
  assert(sampleRay.escaped);
  for(let i=1;i<sampleRay.u.length-2;i++){
    const u=sampleRay.u[i],rate=(sampleRay.u[i+1]-sampleRay.u[i-1])/(2*sampleRay.step);
    close(rate**2+u*u-2*u**3,1/64,'photon trajectory integral',.00001);
  }
  close(throatAngle(0),0,'a radial throat ray passes straight through');
  close((throatAngle(30)-PI)*30**2,PI/4,'far field of the Ellis model',.001);
  assert(throatAngle(.999)>TAU&&throatAngle(1.001)>TAU,'both sides approach a critical curve');
  const transfer=lensTable();
  assert.equal(transfer,lensTable(),'reuse the ray table');
  for(const b of [4.1,5.8,6.74,11.3,18.6,34.8]){
    const path=traceLight(b,PI/128);
    for(let j=0;j<min(380,path.u.length-2);j+=9){
      if(path.u[j]>.22)continue;
      close(transfer.inverseRadius(b,j*path.step),path.u[j],'interpolated radial trajectory',.00005);
    }
  }
  const initialSky=camera(0,0,1,0,0,3.2,O);
  const lens=makeLensSampler(initialSky,.21,0,0,false,false);
  const center=lens(0,0).slice(),left=lens(-10,0).slice(),right=lens(10,0).slice();
  assert(center[3]>.98&&center[0]<.06&&center[1]<.06,'a dark center in front of the sky');
  assert(left[1]>right[1]+.1,'the approaching side of the disk should look brighter');
  // Light at b = 8 intersects the far disk at about 8.8 GM/c².
  // Slightly closer in, the crossing falls in the empty inner cavity.
  assert(lens(0,8)[0]>.5&&lens(0,6.4)[0]<.16,'a bright arc above the central shadow');
  const animated=t=>makeLensSampler(initialSky,.41,.077,t,false,false);
  const first=animated(0),wrap=animated(1),beforeWrap=animated(1-1e-6),moving=animated(.082);
  let changingLight=0;
  for(let i=-21;i<=21;i++){
    const a=first(i,5).slice(),b=wrap(i,5),c=beforeWrap(i,5);
    a.forEach((v,k)=>{
      close(v,b[k],'disk loop closes exactly',1e-6);
      close(v,c[k],'disk animation stays smooth at the loop boundary',.002);
    });
    changingLight+=abs(a[1]-moving(i,5)[1]);
  }
  assert(changingLight>.72,'the gas moves inside a fixed shadow');
  const tunnel=makeLensSampler(initialSky,.2,0,0,true,false);
  assert(tunnel(0,0)[2]>.05,'an open hypothetical throat reveals the other sky');
  // Integrate dφ/dl through an Ellis throat independently of the renderer.
  // Use l = tan ψ to include the endpoint at infinity.
  for(const d of [3.35,.76,0,-.76,-3.35]){
    for(const impact of [.02,.39,.92,.989]){
      const theta=Math.asin(impact/sqrt(1+d*d));
      let angle=0;
      const dt=(PI/2+Math.atan(d))/1024;
      for(let i=0;i<1024;i++){
        const psi=(i+.5)*dt-PI/2;
        angle+=dt*impact/sqrt(1-(impact*cos(psi))**2);
      }
      close(ellisRay(d,theta),angle,'finite observer deflection through the throat',.00001);
      close(ellisRay(d,theta)+ellisRay(-d,theta),throatAngle(impact),'complementary paths',.00001);
    }
    for(const theta of [0,.19,.52,1.04,1.9,2.69,PI]){
      close(ellisRay(d,theta),ellisRay(-d,PI-theta),'reflection across the throat',1e-7);
    }
  }
  const opposite=makeLensSampler(initialSky,.2,0,0,true,true);
  for(const f of [0,.15,.39,.52,.77,.99,1]){
    const crossing=makeLensSampler(initialSky,.2,0,f,true,false);
    for(let i=-24;i<=24;i+=2){
      const rgb=crossing(i,1.21);
      assert(rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'finite light through the entire crossing');
      if(f===1)opposite(i,1.21).forEach((v,k)=>close(rgb[k],v,'matching destination sky',.00001));
    }
  }
  // Keep the two skies visually identifiable even when the throat fills
  // the view and its critical curve has passed beyond the screen.
  const portal=camera(0,0,1,1.38,.43,3.2,O,-.12);
  for(const flip of [true,false]){
    const emerging=makeLensSampler(portal,0,0,.43,true,flip,false);
    let contrast=0;
    for(let i=-8;i<=8;i++)for(let j=-4;j<=4;j++){
      const [red,,blue]=emerging(i*.7,j*.7);
      contrast+=flip?red-blue:blue-red;
    }
    assert(contrast/153>.045,'distinguish the destination by its warm or cool nebula');
  }
  for(const f of [lens,tunnel])for(let j=-17;j<=17;j++)for(let i=-25;i<=25;i++){
    assert(f(i,j).every(v=>Number.isFinite(v)&&v>=0&&v<=1),'finite normalized lens color');
  }
  assert(shells[0].ly < shells[1].ly);
  assert.equal(shells[1].ly, horizon);
  vector(sky(0, 0), [1, 0, 0], 'RA 0');
  vector(sky(90, 0), [0, 0, -1], 'RA 90');
  vector(sky(0, 90), [0, 1, 0], 'north celestial pole');
  for (const o of [...objects, ...bodies]) {
    assert(namesByScene[o.stage].includes(o.id));
    const p = worldPosition(o);
    vector(p, mul(position(o, o.stage), scales[o.stage]), o.id);
    if (o.stage === 0) {
      // Solar orbits use a square-root display radius anchored at Neptune.
      close(hypot(...p) / AU, sqrt(o.au * 30.05), o.id);
    } else {
      assert(o.ly > 0 && o.ly < horizon);
      close(hypot(...p) / o.ly, 1, o.id);
      vector(p, sky(o.ra, o.dec, o.ly), o.id);
    }
  }

  W = 1000; H = 600; CX = 500; CY = 300; R = 250;
  assert.equal(level,2,'unlinked visits open on the Milky Way');
  assert.equal(spinning,false,'reduced motion visits start still');
  close(fieldRadius(),scales[2],'galaxy framing');
  function at(t) {
    level = t;
    const c = getCam();
    close(c.span / fieldRadius(), 1, 'view radius');
    close(c.span * state.zoom / scaleAt(t), 1, 'zoom');
    return c;
  }
  for (let i = 0; i < 7; i++) {
    for (const id of namesByScene[i]) assert(byId(id), id);
    close(scaleAt(i) / scales[i], 1, 'bookmark ' + i);
    const c = at(i);
    vector(c.target, centers[i], 'bookmark center ' + i);
    const p = c.projectWorld(worldPosition(stages[i]));
    close(p.x, CX, 'center x'); close(p.y, CY, 'center y');
    if (i < 6) close(scaleAt(i + .5) / sqrt(scales[i] * scales[i + 1]), 1, 'log midpoint');
  }

  let previous = 0;
  for (let step = -8; step <= 200; step++) {
    const t = step / 32, s = scaleAt(t);
    assert(s > previous, 'moving out must increase the viewing radius');
    close(levelAt(s), t, 'fractional scale round trip');
    previous = s;
  }
  for (const s of [AU, .001, 1, 7300, 290000, 11000000, 45.2e9, horizon]) {
    close(scaleAt(levelAt(s)) / s, 1, 'physical radius round trip');
  }

  // At the widest stop the filaments should fill the frame. The angular
  // composition must not make a fixed galaxy grow as we fly away.
  for(const [width,height] of [[1280,720],[390,844],[844,390],[1920,1080],[768,1024]]){
    W=width;H=height;frameAtlas();
    const start=at(5),point=mul(start.right,1e8);
    let offset=Infinity;
    for(let j=0;j<=90;j++){
      const c=at(5+j/90);
      const dx=c.projectWorld(point).x-CX;
      assert(dx<offset&&dx>0,'a receding web landmark should move steadily inward');
      offset=dx;
    }
    const c=at(6);
    assert(c.projectWorld(mul(c.right,horizon)).x-CX>width*.397,
      'the horizon view must use the width of the sky on '+width+' × '+height);
    close(c.span,horizon,'wide framing preserves the radius');
    updateHud(6);
    assert($('#english').textContent.includes('SIMULATED'),'web provenance survives a narrow layout');
    flags.model=false;updateHud(6);
    assert(!$('#english').textContent.includes('SIMULATED'),'no web when simulations are off');
    flags.model=true;
  }
  W=1000;H=600;CX=500;CY=300;R=250;

  // A fixed point must not jump when the nearest bookmark changes. Probe
  // both sides of all integer stops and all half-stop selection boundaries.
  let plotted;
  const raster={w:2*CX,h:2*CY,ctx:{
    save(){},restore(){},fillRect(x,y,w,h){plotted=[x+w/2,y+h/2]}
  }};
  state = {yaw: .41, pitch: -.32, orbit: .56, shift: [.04, -.09, .02], zoom: 1.7};
  const reference = at(0);
  for (let n = 0; n <= 12; n++) {
    const t = n / 2, c = at(t);
    const center = add(targetAt(scaleAt(t)), state.shift, scaleAt(t));
    const probe = add(center, [.25, -.22, .09], c.span);
    vector(c.target, mul(center, 1 / c.span), 'shifted camera target');
    for (const axis of ['right', 'up', 'back']) vector(c[axis], reference[axis], 'camera ' + axis);
    const screen = c.projectWorld(probe);
    for (const dt of [-1e-8, 1e-8]) {
      projection(at(t + dt).projectWorld(probe), screen, 'continuity at ' + t, 1e-6);
    }
    for (const unit of [...scales, AU]) {
      const local = inUnits(c, unit);
      close(local.ratio * c.span / unit, 1, 'shader ratio');
      projection(local.project(mul(probe, 1 / unit)), screen, 'unit conversion at ' + t);
      plotted=null;
      ParticleRenderer.prototype.software.call(raster,[...mul(probe,1/unit),.4,.8,.7,1,2],local,1);
      assert(plotted,'point should be visible in Canvas mode');
      close(plotted[0],screen.x,'Canvas point x');
      close(plotted[1],screen.y,'Canvas point y');
    }
  }

  // Trace a projected point back through the Canvas renderer. It should
  // land on the same map texel under either disk orientation.
  for(const [center,radius,axis,normal] of [
    [galacticCenter,localRadii['scale-2'],norm(galacticCenter),galacticPole],
    [M31_CENTER,localRadii.andromeda,M31_MAJOR,M31_NORMAL]
  ]){
    const v=norm(cross(normal,axis)),u=cross(normal,v);
    for(let i=0;i<36;i++){
      const c=camera(CX,CY,R,TAU*i/36,.39*sin(i),3.2,mul(center,1/radius),-.12);
      c.span=radius;
      const {origin,dx,dy,base}=diskPlane(c,center,radius,axis,normal);
      const x=.61*cos(i),y=.54*sin(i);
      const p=c.project(add(add(c.target,u,x),v,y));
      const ray=add(add(base,dx,p.x),dy,p.y);
      vector(add(origin,ray,-origin[2]/ray[2]),[x,y,0],'Canvas disk intersection');
    }
  }
  const bands=new Uint8Array([255,0,0,0,0,255,0,0,0,0,0,0,255,255,0,0]);
  const w1=luminousDisk(bands,2,'infrared',1),w3=luminousDisk(bands,2,'infrared',3);
  assert(w1[2]>0&&w1[4]===0&&w3[0]===0&&w3[4]>0,'independent WISE channels in Canvas mode');

  // The web is normalized to the horizon. The outer solar buffer uses AU.
  const units = [...scales, AU];
  for (let i = 0; i < units.length; i++) {
    const label = stages[i]?.name ?? 'Outer Solar System';
    const data = getBuffer(i);
    assert.equal(data.length % 8, 0);
    assert(data.length > 0 && data.every(Number.isFinite), label + ' samples');
    assert.equal(getBuffer(i), data, label + ' cache');
    if (i === 3) assert(data.length > 7000 * 8, 'Local Group galaxies missing');
    const c = at(i === 7 ? levelAt(5000 * AU) : i);
    const local = inUnits(c, units[i]);
    let lastRadius = 0;
    for (let k = 0; k < data.length; k += 8) {
      assert(data[k + 6] >= 0 && data[k + 7] > 0, label + ' particle intensity/diameter');
      if (i === 6 || i === 7) {
        const r = hypot(data[k], data[k + 1], data[k + 2]);
        if (i === 6) assert(r < shells[0].ly/horizon, 'modeled galaxies belong inside last scattering');
        else assert(r >= 29.999 && r <= 100001 && r >= lastRadius * (1 - 2e-7), 'outer solar radius');
        lastRadius = r;
      }
      if (k % (8 * 127) === 0) {
        const p = [data[k], data[k + 1], data[k + 2]];
        projection(local.project(p), c.projectWorld(mul(p, units[i])), label + ' projection');
      }
    }
    if (i === 7) assert(lastRadius > 90000, 'outer Oort cloud missing');
    console.log(label, data.length / 8, 'render samples');
  }

  for(const layer of [starBackdrop(),detailedWeb()]){
    assert(layer.length>50000&&layer.length%8===0&&layer.every(Number.isFinite));
  }
  // In the illustrative web alone, make receding filaments less prominent.
  // Do not apply this rendering cue to real catalog rows at the same depth.
  const view=camera(CX,CY,R,0,0,3.2,O);
  function intensity(z,web){
    ParticleRenderer.prototype.software.call(raster,[0,0,z,.4,.8,.7,.45,2],{...view,web},1);
    return raster.ctx.globalAlpha;
  }
  close(intensity(.8,1),intensity(.8,0),'near filament light');
  assert(intensity(-.8,1)<.62*intensity(-.8,0),'distant filaments should recede');
  for(const id of ['ring','virgo','3c273','m13']){
    const model=getDeepField(byId(id));
    assert(model.length>80000*8 && model.length%8===0 && model.every(Number.isFinite),id);
    assert.equal(model,getDeepField(byId(id)));
    for(let k=0;k<model.length;k+=8)assert(hypot(model[k],model[k+1],model[k+2])<=1);
  }
  {
    const host=byId('m87'),data=getDeepField(host);
    assert(data&&data.length>80000*8&&data.every(Number.isFinite),'M87 has its own spheroid and a model jet');
    const axis=camera(0,0,1,1.38,.43,3.2,O,-.12);
    let halo=0,jet=0,opposite=0,deep=0;
    for(let i=0;i<data.length;i+=8){
      const p=data.subarray(i,i+3);
      assert(hypot(...p)<=1&&data[i+6]>=0);
      if(data[i+3]>data[i+5]){
        halo++;
        if(abs(dot(p,axis.back))>.2)deep++;
      }else if(data[i+5]>data[i+3]*2){
        const x=dot(p,axis.right);
        if(x>.12)jet++;
        if(x<-.12)opposite++;
      }
    }
    assert(halo>65000&&deep>.1*halo,'three-dimensional stellar distribution');
    assert(jet>1500&&jet>5*opposite,'one prominent blue jet');
  }
  assert.equal(getDeepField(byId('earth')),null);
  // Match every source within the distance cuts to a particle. A source
  // may also have a second luminous halo at the same position.
  for (const i of [1, 4, 5]) {
    const source = i === 1 ? stars : galaxies;
    const stride = i === 1 ? 5 : 3, unit = i === 1 ? 1 : 1e6;
    const data = getBuffer(i);
    let k = 0;
    for (let j = 0; j < source.length; j += stride) {
      const r = source[j + 2] * unit / scales[i];
      if (r > (i === 1 ? 2 : 1.95)) break;
      const expected = sky(source[j], source[j + 1], r);
      const matches = () => expected.every((v, axis) => abs(v - data[k + axis]) <= 1e-7);
      assert(matches(), 'survey ' + i + ' row ' + j / stride);
      k += 8;
      if (k < data.length && matches() && data[k + 7] >= 6) k += 8;
    }
    assert.equal(k, data.length, 'extra survey particles');
  }

  // First selected J2000 direction in each OGLE file. The simulated
  // spread must preserve the measured rays for all 47,669 entries.
  for(const [id,family,n,ra,dec] of [
    ['lmc','cep',4645,67.7405,-69.060388889],
    ['lmc','rr',34882,66.939375,-70.72],
    ['smc','cep',4754,5.269125,-73.770916667],
    ['smc','rr',3388,5.205666667,-72.052666667]
  ]){
    const o=byId(id),origin=mul(worldPosition(o),1/localRadii[id]);
    assert.equal(window.MAGELLANIC[id][family].length,n*2);
    const flat=cloudPoints(o,family,false),spread=cloudPoints(o,family,true);
    assert.equal(flat.length,n*8);
    assert.equal(spread.length,n*16);
    assert(flat.every(Number.isFinite)&&spread.every(Number.isFinite));
    const ray=norm(add(origin,flat.subarray(0,3)));
    assert(hypot(...add(ray,sky(ra,dec),-1))<.46/3600*RAD,'catalog sky position');
    for(let i=0;i<n;i++){
      const p=flat.subarray(i*8,i*8+3),q=spread.subarray(i*8,i*8+3);
      assert(hypot(...p)<1.000025);
      assert(abs(dot(norm(origin),p))<1e-7,'common plane');
      const a=norm(add(origin,p)),b=norm(add(origin,q));
      assert(hypot(...add(a,b,-1))<1.6e-8,'observed direction after depth scatter');
      for(let j=0;j<3;j++)assert.equal(q[j],spread[(n+i)*8+j],'attached halo');
    }
  }
  assert.equal(groupGap(galacticCenter,M31_CENTER),'2.5 M ly');
  console.log('OGLE positions, populations, planar projections and simulated depths passed.');

  // Press the real key handlers once per leg, then drive the same frame loop
  // without key repeats. Sample the same physical radii on the reverse leg.
  const eye = c => mul(c.eye, c.span);
  const key = (action, key, shiftKey = false) =>
    listeners[action]({key, shiftKey, target: canvas, preventDefault() {}});
  function resetFlight(t = 6) {
    haltFlight(); if(m31.active)m31Frame(false);
    state = baseState();
    level = goal = t;
    focus = selected = anim = null;
    last = 0;
  }
  function flyLeg(keyName, target, track = false) {
    const sign = keyName === 'w' ? -1 : 1;
    assert(sign * Math.log(target / radiusNow()) > 0);
    const seen = new Set([active()]), route = new Map();
    const samples = track ? Array.from({length: 11}, (_, j) => scaleAt((j + 1) / 2)) : [];
    if (sign < 0) samples.reverse();
    let frames = 0;
    key('keydown', keyName);
    for (const destination of [...samples, target]) {
      while (sign * Math.log(destination / radiusNow()) > 1e-11) {
        assert(++frames < 18000, 'flight never reached its destination');
        const before = getCam();
        const dt = min(1 / 60, abs(Math.log(destination / before.span)) / cruiseSpeed);
        tick(last + dt * 1000);
        const after = getCam();
        assert(sign * (after.span - before.span) > 0, 'flight stalled or reversed');
        close(rulerPosition(), levelAt(after.span), 'physical ruler');
        // A close-up can slow the guided approach. Only enforce the regular
        // cruise rate on the default route without a selected object.
        if (track) {
          close(after.span / before.span, exp(sign * dt * cruiseSpeed), 'uninterrupted ' + keyName);
          const displacement = add(eye(after), eye(before), -1);
          assert(sign * dot(displacement, before.back) > 0, 'guided eye moved in the wrong direction');
          vector(after.target, mul(targetAt(after.span), 1 / after.span), 'route center');
        }
        seen.add(active());
      }
      if (track) route.set(destination, eye(getCam()));
    }
    key('keyup', keyName);
    const end = getCam();
    tick(last + 50);
    vector(eye(getCam()), eye(end), 'release must stop the flight');
    close(radiusNow() / target, 1, 'flight destination');
    return {route, seen: [...seen]};
  }
  resetFlight();
  const inward = flyLeg('w', scales[0], true);
  assert.deepEqual(inward.seen, [6, 5, 4, 3, 2, 1, 0]);
  const outward = flyLeg('s', horizon, true);
  assert.deepEqual(outward.seen, [0, 1, 2, 3, 4, 5, 6]);
  for (const [radius, position] of inward.route) {
    if (outward.route.has(radius)) vector(position, outward.route.get(radius), 'reverse flight path');
  }
  vector(eye(getCam()), mul(getCam().back, 3.2 * horizon), 'return to overview');
  for (let i = 1; i < 6; i++) {
    for (const sign of [-1, 1]) {
      resetFlight(i);
      assert(advanceFlight(sign * .13));
      close(radiusNow() / scales[i], exp(sign * .13), 'no snapping at bookmark ' + i);
      assert(advanceFlight(-sign * .13));
      close(radiusNow() / scales[i], 1, 'reverse at bookmark ' + i);
    }
  }
  resetFlight();
  assert(advanceFlight(-100));
  close(radiusNow() / INNER_LIMIT, 1, 'inner limit');
  assert.equal(advanceFlight(-.1), false);
  assert(advanceFlight(100));
  close(radiusNow() / OUTER_LIMIT, 1, 'outer limit');
  assert.equal(advanceFlight(.1), false);

  // Off-axis drifts larger than the previous 5-unit cap survive frame
  // updates and the legacy URL reader, then fade smoothly over a full trip.
  resetFlight();
  state.shift = [11.4, -9.2, .38];
  state.yaw = -.54;
  const beforePan = getCam();
  dirty = true;
  tick(20); save(); saveTimer();
  resetFlight(); restore();
  vector(getCam().target, beforePan.target, 'unclipped pan in saved view');
  assert(advanceFlight(-.001));
  assert(hypot(...state.shift) > 10, 'pan was cleared on first flight step');
  flyLeg('w', scales[0]);
  assert(hypot(...state.shift) < 1e-8, 'pan stranded the camera outside the Solar System');

  // A legacy deep link uses separate level and zoom values. A new search
  // starts at 1.15x. Both must relinquish focus in either travel direction.
  resetFlight();
  location.hash = '#v=3,0,0,5,0.55394,0.4947,-0.10452&layers=1111&id=andromeda&near=andromeda';
  restore();
  assert.equal(focus, byId('andromeda'));
  close(radiusNow() / scales[3], .2, 'legacy close-up');
  const nearEye = eye(getCam());
  beginFlight();
  assert(advanceFlight(1e-6));
  assert(hypot(...add(eye(getCam()), nearEye, -1)) < radiusNow() * 1e-4, 'legacy view jumped');
  flyLeg('s', horizon);
  assert.equal(focus, null);
  for (const [id, near] of [['andromeda', false], ['andromeda', true], ['triangulum',true], ['lmc',true], ['smc',true], ['virgo', true], ['earth', true]]) {
    resetFlight();
    const o = byId(id);
    approach(o, near);
    tick(50);
    if(near&&o===M31){
      assert(m31.active);
      close(radiusNow(),M31_DISK,'disk framing');
      vector(m31Camera().aim,O,'disk center');
    }else{
      close(state.zoom, near ? closeZoom(o) : 1.15, id + ' framing');
      vector(mul(getCam().target, radiusNow()), worldPosition(o), id + ' search position');
    }
    const startRadius = radiusNow();
    zoom(1.4);
    close(radiusNow() / startRadius, exp(1.4), id + ' wheel crossing');
    flyLeg('s', horizon);
    assert.equal(focus, null);
    assert.equal(selected, null);
  }
  for (const near of [false, true]) {
    resetFlight();
    approach(byId('andromeda'), near); tick(50);
    flyLeg('w', 460);
    assert(m31.active,'M31 must retain the selected galaxy during inward transit');
    assert.equal(m31.source,M31_ANCHOR);
    const sys=m31Sys();
    flyLeg('w',sys.span);
    vector(m31Camera().aim,m31Point(M31_ANCHOR),'host stayed in M31');
    assert(hypot(...state.shift)<1e-8,'host did not reach center');
    flyLeg('s',scales[3]);
    assert(!m31.active,'outbound flight returns to Local Group');
  }

  // Survey selection, identifiers and the actual observed sightlines.
  assert.equal(M31_W,120708);
  assert.equal(M31_COUNT-M31_W,76600);
  assert.equal(m31Name(M31_ANCHOR),'LGGS J004633.50+421109.4');
  assert.equal(window.m31WideInfo(M31_ANCHOR).membership,1);
  close(M31_WIDE[M31_ANCHOR*4+2],19.332,'LGGS V');
  close(M31_WIDE[M31_ANCHOR*4+3],2.074,'LGGS B-V');
  assert.equal(m31Search('phat#22')[0].source,M31_W+21);
  close(M31_HST[21*4+2],18.802,'PHAT F475W');
  close(M31_HST[21*4+3],18.855,'PHAT F814W');
  assert(m31RowUrl(M31_ANCHOR).includes('J004633.50%2B421109.4'));
  assert(m31RowUrl(M31_W+21).includes('11.6448128193%20%2B42.1951209731'));
  assert.equal(M31_FLUX.data.length,1024*1024);
  assert.equal(M31_FLUX.unit,'MJy/sr');
  assert(M31_FLUX.data.every(Number.isFinite));
  assert(M31_FLUX.data[512*1024+512]>80);
  for(const key of ['width','height','ra','dec','degPerPixel','x0','y0','projection','frame','unit','fwhmArcsec']){
    assert.equal(M31_DUST[key],M31_FLUX[key],'WISE alignment '+key);
  }
  assert.equal(M31_DUST.microns,12);
  assert.equal(M31_DUST.data.length,M31_FLUX.data.length);
  assert(M31_DUST.data.every(Number.isFinite));
  assert(M31_DUST.data[512*1024+512]>10);
  assert.notEqual(M31_DUST.data[512*1024+512],M31_FLUX.data[512*1024+512]);
  for(let i=0;i<M31_COUNT;i+=83){
    const a=catalogOf(i),j=rowOf(i),ray=sky(a[j],a[j+1]);
    for(const thick of [false,true]){
      const point=m31Point(i,thick);
      vector(norm(add(M31_CENTER,point)),ray,'observed direction');
      if(!thick)close(dot(point,M31_NORMAL),0,'inferred plane',1e-8);
    }
  }
  resetFlight();
  location.hash='#m31=7401';restore();
  assert(m31.active);
  close(fieldRadius(),M31_DISK,'start on disk');
  const initialEye=m31Camera().eye;
  for(const band of [1,3]){
    $('#band-w'+band).onclick();
    vector(m31Camera().eye,initialEye,'band changes preserve the camera');
    location.hash='#'+m31Hash();restore();
    assert.equal(m31.band,band);
    assert.equal(m31.source,M31_ANCHOR);
  }
  $('#inward').onclick();
  for(let frame=0;cruise&&frame<2000;frame++)tick(last+16.667);
  assert.equal(cruise,0);
  close(fieldRadius(),64*AU,'automatic arrival');
  assert.equal(m31.band,0,'no infrared overlay in the planetary system');
  assert.equal(m31Sys().worlds.length,6);
  assert(m31PickerVisible(),'offer every world at the system view');
  m31BodyPicker();
  const picker=$('#m31-worlds');
  assert(!picker.hidden&&picker.choices.length===7,'a host and six individually selectable worlds');
  assert.equal(picker.choices[0].title,'Visit host star');
  assert(picker.choices[5].title.includes('Ringed giant'));
  for(const index of [M31_ANCHOR,12,38,9422,M31_W+21,M31_COUNT-2]){
    const sys=m31System(index);
    for(const w of sys.worlds){
      const pose=m31Landing(w),cam=camera(0,0,1,1.38+pose.yaw,.43+pose.pitch,3.2,O,-.12);
      assert(dot(norm(mul(w.pos,-1)),cam.back)>.14,'arrive with a lit hemisphere on '+w.type);
      if(w.type==='ringed')assert(abs(dot(w.axes.pole,cam.back))>.15,'a readable view of the rings');
    }
  }
  for(const w of m31Sys().worlds)close(hypot(...w.pos),w.a,'model orbit',1e-8);
  const ringed=m31Sys().worlds.find(w=>w.type==='ringed');
  m31Go(m31Sys().span*.012,m31.source,ringed.k);tick(last+10);
  const planetCam=m31Camera();
  const planet=planetCam.project(add(planetCam.star,ringed.pos,1/planetCam.span));
  close(planet.x,CX,'planet lock x');close(planet.y,CY,'planet lock y');
  const planetCenter=add(planetCam.star,ringed.pos,1/planetCam.span);
  const toStar=norm(mul(ringed.pos,-1));
  let projectedPole;
  for(const [yaw,pitch,roll] of [[0,0,0],[PI,.62,0],[.3,.05,1.1],[4.5,-1,-.45]]){
    const eye={...camera(0,0,1,yaw,pitch,3.2,planetCenter,roll),span:planetCam.span,star:planetCam.star};
    const {light:[x,y,z],tilt,opening}=m31Lighting(eye,ringed);
    const right=add(mul(eye.right,cos(tilt)),eye.up,-sin(tilt));
    const up=add(mul(eye.up,cos(tilt)),eye.right,sin(tilt));
    vector(add(add(mul(right,x),up,-y),eye.back,z),toStar,'sunlight follows the modeled host');
    const pole=add(mul(up,sqrt(1-opening**2)),eye.back,opening);
    if(projectedPole)vector(pole,projectedPole,'ring normal fixed in space');
    projectedPole=pole;
  }
  const planetHash=m31Hash();
  location.hash='#'+planetHash;restore();
  assert.equal(m31World().k,ringed.k);assert.equal(m31Hash(),planetHash);
  listeners.motion({matches:false});
  const anchor=m31.source;
  const beforeSwitch=eye(m31Camera());
  picker.choices[1].onclick();
  assert(m31.motion.follow?.planet===0,'back away from the previous planet first');
  assert.equal(m31World().k,ringed.k);
  vector(eye(m31Camera()),beforeSwitch,'no jump at the start of a switch');
  tick(m31.motion.start+m31.motion.ms+1);
  close(fieldRadius(),m31Sys().span,'identify both worlds on the way across');
  assert(m31.motion&&m31World().k===0);
  tick(m31.motion.start+m31.motion.ms+1);
  close(fieldRadius(),m31Limit(),'planet landing');
  assert.equal(m31World().type,'lava');
  const landingCamera=m31Camera();
  vector(landingCamera.target,add(landingCamera.star,m31World().pos,1/landingCamera.span),'center the selected world');
  assert(m31Lighting(landingCamera,m31World()).light[2]>.14);
  const arrived=m31Hash();location.hash='#'+arrived;restore();
  assert.equal(m31Hash(),arrived,'preserve the illuminated view');
  visitM31Body(-1);
  tick(m31.motion.start+m31.motion.ms+1);
  tick(m31.motion.start+m31.motion.ms+1);
  assert(!m31World()&&m31.source===anchor,'revisit the source from a planet');
  close(fieldRadius(),m31Sys().span*.037,'star close-up');
  listeners.motion({matches:true});
  visitM31Body(ringed.k);tick(last+10);
  assert.equal(m31World().k,ringed.k,'reduced motion switches directly');
  $('#model').onchange({target:{checked:false}});
  assert(!m31PickerVisible(),'never present simulated worlds with the model off');
  m31BodyPicker();
  assert(picker.hidden);
  assert.equal(m31World(),null);
  assert.equal(m31.planet,-1);
  $('#model').onchange({target:{checked:true}});
  m31Go(460);tick(last+10);
  assert(!m31PickerVisible(),'leave the planets behind on the way back to the star field');
  const before=m31Camera(),nextSource=M31_W+21;
  const picked=m31CatalogObject(nextSource);
  const skyBefore=before.fromDisk(m31Point(nextSource));
  selectObject(picked);
  assert.equal(m31.source,nextSource);
  projection(m31Camera().fromDisk(m31Point(nextSource)),skyBefore,'selection keeps the eye still',1e-8);
  $('#inward').onclick();
  for(let frame=0;cruise&&frame<2000;frame++)tick(last+16.667);
  assert.equal(m31.source,nextSource);
  close(fieldRadius(),m31Sys().span,'new system arrival');
  m31BodyPicker();
  assert.equal(picker.source,m31.source,'rebuild the body list for a different catalog source');
  assert.equal(picker.choices.length,m31Sys().worlds.length+1);
  close(m31Camera().project(m31Camera().star).x,CX,'new target centered');
  m31Go(460,M31_ANCHOR);
  assert.equal(m31.source,nextSource,'depart from the current source');
  tick(last+10);tick(last+10);
  assert.equal(m31.source,M31_ANCHOR,'switch sources outside the field');
  close(fieldRadius(),460,'return to the other field');
  $('#route-group').onclick();tick(last+10);tick(last+10);
  assert(!m31.active);close(fieldRadius(),scales[3],'back to Local Group');
  resetFlight();
  location.hash='#m31=9999999,-20,7,Infinity';restore();
  assert.equal(m31.source,M31_ANCHOR);assert.equal(m31.planet,-1);
  close(fieldRadius(),M31_DISK,'malformed view');
  console.log('Andromeda catalog, travel, selection, simulation and URL checks passed.');

  // The projected disk holds its tilt and position angle for a full orbit.
  // The Sun should trace one continuous circuit, even near a celestial pole.
  resetFlight(2);
  location.hash='';restore();
  const home=getCam();
  const inclination=dot(home.back,galacticPole);
  assert(abs(inclination)>.55&&abs(inclination)<.85);
  const steps=3600;
  const angleOfSun=c=>{
    const p=c.projectWorld(O);
    return Math.atan2(p.y-CY,p.x-CX);
  };
  let angle=angleOfSun(home),rotation=0;
  for(let i=0;i<steps;i++){
    orbitMilkyWay(TAU/(steps*.058));
    const c=getCam();
    close(dot(c.back,galacticPole),inclination,'fixed inclination');
    close(dot(c.right,galacticPole),dot(home.right,galacticPole),'stable major axis');
    close(dot(c.up,galacticPole),dot(home.up,galacticPole),'stable minor axis');
    const next=angleOfSun(c);
    const delta=Math.atan2(sin(next-angle),cos(next-angle));
    assert(abs(delta)<.003,'no sudden roll');
    rotation+=delta;angle=next;
    vector(c.target,centers[2],'centered galaxy');
    if(i===550)assert(hypot(...add(home.eye,c.eye,-1))>1,'camera actually moves');
  }
  vector(getCam().eye,home.eye,'closed orbit');
  close(abs(rotation),TAU,'one visible revolution');
  const viewport=[W,H,CX,CY,R];
  for(const size of [[1280,720],[1920,1080],[390,844],[320,568],[320,700],[375,667],
      [430,932],[768,1024],[568,320],[667,375],[844,390],[1024,720],[580,570],
      [770,560],[970,548],[1051,680],[1070,896],[1080,1920],[1366,768],[1200,630]]){
    [W,H]=size;frameAtlas();
    const a=compact()?77:W<=1050?83:89,b=compact()?92:W<=1050?99:106;
    let previous;
    for(let i=0;i<480;i++){
      state.orbit=shortAngle(TAU*i/480);
      const p=getCam().projectWorld(O),l=openingLabelLayout(p,a,b);
      const {x,y,coreX,coreY}=l;
      assert(x>a/2+3&&x<W-a/2-3&&y>63&&y<H-100,'solar label in frame');
      assert(abs(p.x-coreX)>=b/2+7||abs(p.y-coreY)>=18,'core label clears Sun');
      assert(abs(p.x-x)>=a/2+6||abs(p.y-y)>=16,'solar label clears Sun');
      assert(abs(x-coreX)>=(a+b)/2||abs(y-coreY)>=25,'separate opening labels');
      const low=H<=540,flat=W<=1050||H<=650;
      const right=low?196:mobile()?W-10:flat?min(790,W-10):clamp(W*.03,24,60)+256;
      const bottom=low?(H<=360?195:204):mobile()?178:clamp(H*.034,19,42)+65+(flat?48:259);
      assert(x-a/2>=right||y>=bottom+14,'the solar label clears the flight cards at '+size);
      assert(coreX-b/2>=right||coreY>=bottom+14,'the core label clears the flight cards at '+size);
      if(previous){
        assert(hypot(x-previous.x,y-previous.y)<8,'solar label follows orbit');
        assert(hypot(coreX-previous.coreX,coreY-previous.coreY)<8,'no core label jump');
      }
      previous=l;
    }
  }
  [W,H,CX,CY,R]=viewport;
  restore();
  close(groupScale(scales[2]),1,'unscaled Milky Way');
  close(groupScale(M31_OUT),1,'unscaled Andromeda handoff');
  close(localRadii.triangulum/localRadii['scale-2'],.5,'relative Triangulum radius');
  assert(localRadii.andromeda>localRadii['scale-2']);
  assert(localRadii.triangulum>localRadii.lmc&&localRadii.lmc>localRadii.smc);
  assert(groupScale(scales[3])>1);
  for(const id of ['triangulum','lmc','smc']){
    const framing=scales[3]/closeZoom(byId(id));
    assert(framing>=localRadii[id]&&framing<=localRadii[id]*1.5,id+' close view');
  }
  // Both large spirals and M33 must remain distinct at the group hold
  // regardless of when the user departs the changing Milky Way view.
  for(let k=0;k<24;k++){
    state.orbit=shortAngle(TAU*k/24);
    startJourney();journeyPose(journey.group.t);
    const c=getCam();
    const [a,b,d]=[galacticCenter,M31_CENTER,worldPosition(byId('triangulum'))].map(c.projectWorld);
    for(const p of [a,b,d])assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'galaxy in frame');
    assert(hypot(a.x-b.x,a.y-b.y)>R,'primary galaxies separated');
    assert(hypot(b.x-d.x,b.y-d.y)>.28*R,'Triangulum clear of M31');
    paintJourney(0);endJourney();
    go(0);tick(anim.start+anim.ms+1);
    assert(abs(getCam().back[1])>.55,'Solar System bookmark stays readable');
    restore();
  }
  state.yaw+=.21;
  const steered=getCam().back;
  go(0);tick(anim.start+anim.ms+1);
  vector(getCam().back,steered,'respect a hand-picked camera angle');
  restore();
  orbitMilkyWay(43);
  const paused=getCam();
  setSpin(false);saveTimer();restore();
  for(const key of ['back','right','up']){
    assert(hypot(...add(getCam()[key],paused[key],-1))<.00001,'paused '+key+' in shared URL');
  }
  assert(!spinning&&!homeMotion);
  location.hash='';
  listeners.motion({matches:false});restore();
  assert(homeMotion&&spinning,'a normal root visit starts the orbit');
  tick(34);tick(68);save();saveTimer();
  assert.equal(location.hash,'','automatic motion leaves the landing URL clean');
  assert(hypot(...add(home.eye,getCam().eye,-1))>.001);
  listeners.motion({matches:true});
  assert(!homeMotion&&!spinning,'reduced motion interrupts a running orbit');
  listeners.motion({matches:false});
  resetFlight(3);
  for(const id of ['lmc','smc']){
    const cloud=byId(id),before=getCam();
    approach(cloud,true);
    const leg=anim;
    tick(leg.start);
    vector(eye(getCam()),eye(before),'start the local approach in place');
    let passedGroup=false;
    for(let i=1;i<=55;i++){
      tick(leg.start+leg.ms*(i/55));
      if(i===45){
        $('#type-rr').onclick();
        assert.equal(anim,leg,'filter cannot interrupt approach');
      }
      const c=getCam(),p=c.projectWorld(worldPosition(cloud));
      if(c.span>localRadii[id]*4.5&&c.span<200000){
        updateHud(active());
        assert.equal($('#current').textContent,'Local Group','keep the right heading on approach');
        assert($('#variables').hidden);
        passedGroup=true;
      }
      if(c.span<localRadii[id]*4.5&&i>27){
        assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'visible cloud during arrival');
      }
    }
    assert(passedGroup);
    assert.equal(focus,cloud);
    vector(mul(getCam().target,fieldRadius()),worldPosition(cloud),'cloud centered');
    close(dot(getCam().back,norm(worldPosition(cloud))),-1,'view from Earth');
    save();saveTimer();assert(location.hash.endsWith('&type=rr'));
    variableType='all';restore();
    assert.equal(variableType,'rr');
    assert(abs(fieldRadius()/localRadii[id]-1.18)<.00001,'reopen a cloud at its saved zoom');
    const ogle=window.MAGELLANIC;
    window.MAGELLANIC=null;
    updateHud(active());
    assert.equal($('#english').textContent,'OGLE UNAVAILABLE');
    assert($('#variables').hidden&&!$('#back').hidden);
    window.MAGELLANIC=ogle;
    updateHud(active());
    assert(!$('#variables').hidden&&$('#english').textContent.includes('OGLE ·'));
    $('#type-all').onclick();assert(!variableHash());
  }
  go(3);
  const departure=anim;
  for(let i=0;i<=50;i++){
    tick(departure.start+departure.ms*(i/50));
    const p=getCam().projectWorld(worldPosition(byId('smc')));
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'keep SMC visible during return');
  }
  assert(!focus&&level===3);
  location.hash='';
  listeners.motion({matches:false});restore();
  $('#m31-open').onclick();
  const express=anim;
  assert(express.express&&!homeMotion);
  tick(express.start+express.group.t*express.ms);
  close(fieldRadius(),scales[3],'both galaxies framed on the shortcut');
  for(const center of [M31_CENTER,galacticCenter]){
    const p=getCam().projectWorld(center);
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'both galaxies in view');
  }
  tick(express.start+express.ms);
  assert(m31.active);
  close(fieldRadius(),M31_DISK,'express disk arrival');
  $('#route-group').onclick();
  tick(m31.motion.start+m31.motion.ms+1);
  const outbound=anim;
  for(let i=1;i<=40;i++){
    tick(outbound.start+outbound.ms*i/40);
    const p=getCam().projectWorld(M31_CENTER);
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'no overshoot on return to the Local Group');
  }
  assert(!m31.active&&level===3);
  // The brand returns to the moving landing view. Ordinary bookmarks
  // keep the user's perspective and stay put on arrival.
  for(const homeButton of [false,true]){
    location.hash='#m31=7401';restore();
    const heading=getCam().back;
    if(homeButton)$('.brand').onclick();else go(2);
    tick(m31.motion.start+m31.motion.ms+1);
    const trip=anim;
    for(let i=0;i<=100;i++){
      tick(trip.start+trip.ms*i/100+.01);
      const c=getCam();
      assert([M31_CENTER,galacticCenter].map(c.projectWorld).some(p=>
        p.z>0&&hypot(p.x-CX,p.y-CY)<1.1*R),'keep a galaxy visible on the way home');
    }
    assert.equal(level,2);
    assert.equal(spinning,homeButton);
    if(homeButton){
      assert(atOpeningPose()&&homeMotion&&!location.hash);
      const angle=state.orbit;
      tick(last+50);assert.notEqual(state.orbit,angle);
    }else vector(heading,getCam().back,'keep bookmark orientation');
  }
  key('keydown','7');tick(anim.start+anim.ms+1);
  assert(level===6&&!spinning,'the horizon is still accessible');
  $('.brand').onclick();tick(anim.start+anim.ms*.5);
  zoom(-.1);tick(last+45);
  assert(!anim&&!spinning&&!homeMotion,'manual flight supersedes a return');
  location.hash='#v=6,0,0,1,0,0,0&layers=1101';restore();
  $('.brand').onclick();tick(anim.start+anim.ms+1);saveTimer();
  assert(homeMotion&&!flags.grid&&location.hash.endsWith('&layers=1101'),
    'home preserves a custom layer selection');
  flags.grid=true;
  resetFlight(2);
  location.hash='';restore();
  $('#tour').onclick();
  assert(touring&&!spinning&&!homeMotion,'the original tour takes control');
  stopTour();stopMove();
  listeners.motion({matches:true});
  location.hash='#v=6,0,0,1,0,0,0&layers=1111';restore();
  assert(!spinning&&!homeMotion&&level===6,'shared views stay at their destination');
  $('.brand').onclick();tick(last+1);
  assert(atOpeningPose()&&!spinning&&!homeMotion&&!location.hash,'still home with reduced motion');

  // Sample both coordinate frames in physical units and retrace the same
  // camera path in reverse, including the star and the selected planet.
  function journeyEye(){
    const c=getCam();
    return m31.active?add(add(M31_CENTER,c.aim),eye(c)):eye(c);
  }
  for(const start of [0,1,2,3,6]){
    resetFlight(start);flags.model=true;
    state={yaw:.15,pitch:-.12,orbit:start===2?2.93:0,zoom:1,shift:[.12,.07,-.03]};
    const initial=journeyEye(),look=getCam().back;
    $('#earth-flight').onclick();
    assert(journey.active&&journey.paused&&journey.route==='earth','start a separate Earth flight');
    vector(journeyEye(),initial,'keep position at Earth flight departure');
    vector(getCam().back,look,'keep orientation at Earth flight departure');
    assert(journey.stops.some(s=>s.key==='solar')&&journey.stops.some(s=>s.key==='earth'));
    if(start===2){
      assert(journey.duration>=28&&journey.duration<=43);
      assert(journey.stops.some(s=>s.key==='nearby'&&s.kind==='obs'));
      assert(journey.stops.some(s=>s.key==='oort'&&s.kind==='sim'));
      paintJourney(journey.earth.t);
      assert($('#journey-kicker').textContent.includes('Loading'),'report a pending Earth mosaic');
      earthMaps.day.failed=true;
      updateJourneyCaption();
      assert($('#journey-kicker').textContent.includes('unavailable'),'report a missing Earth mosaic while paused');
      assert(!$('#journey-note').textContent.includes('2016'),'do not claim a map that cannot be shown');
      earthMaps.day.failed=false;
      for(const map of Object.values(earthMaps))map.image={};
      earthMaps.cover.failed=true;
      updateJourneyCaption();
      assert($('#journey-note').textContent.includes('cloud grid is unavailable'));
      earthMaps.cover.failed=false;updateJourneyCaption();
      assert($('#journey-note').textContent.includes('2016'),'recover the satellite credit after loading');
      for(const map of Object.values(earthMaps))delete map.image;
      paintJourney(journey.landing.t);
      lunarMaps.lrocFailed=true;updateJourneyCaption();
      assert(!$('#journey-kicker').textContent.includes('LRO'),'do not label an empty disk as lunar data');
      assert($('#journey-note').textContent.includes('unavailable'));
      lunarMaps.lrocFailed=false;
      paintJourney(0);
      const size=[W,H];
      for(const [w,h] of [[320,568],[375,667],[390,844],[430,930],[600,860],[768,1024],[1280,720],[667,375]]){
        W=w;H=h;
        for(let t=journey.earth.t;t<journey.moon.t;t+=.1){
          journeyPose(t);frameAtlas();
          const {e,m,near}=earthMoonGeometry(getCam(),{size:.56*R});
          assert(m.x-m.size>6&&m.x+m.size<w-6,'Moon fits during the approach at '+w+' × '+h);
          if(near<.1)assert(e.x-e.size>6&&e.x+e.size<w-6,'Earth in frame before the transfer');
        }
      }
      [W,H]=size;frameAtlas();
    }
    const path=[];
    for(let k=0;k<=1800;k++){
      const t=k*journey.duration/1800;
      const r=journeyPose(t),p=journeyEye(),v=getCam().back;
      close(r,fieldRadius(),'journey radius matches the local ruler');
      assert(!m31.active);
      if(k){
        const prev=path[k-1];
        assert(r<=prev.r*(1+1e-7),'fly inward without reversing the physical lens');
        assert(hypot(...add(p,prev.p,-1))/max(r,prev.r)<1.5,'continuous physical travel at '+t);
        assert(dot(v,prev.v)>.995,'continuous direction at '+t);
        assert(abs(visit.mag-prev.mag)<.045&&abs(visit.leg-prev.leg)<.04,'continuous close approach at '+t);
      }
      path.push({r,p,v,t,mag:visit.mag,leg:visit.leg,phase:visit.time,body:visit.body});
    }
    assert(focus===earth&&visit.body==='apollo-11'&&visit.leg===2&&visit.mag>1);
    const frame=lunarFrame(visit.time);
    const normal=surfaceNormal(frame,lunarSites[0]);
    vector(getCam().back,normal,'arrive centered on the landing site');
    assert(dot(normal,frame.sun)>.45,'landing site in daylight');
    for(let j=path.length-1;j>=0;j-=27){
      const q=path[j];
      journeyPose(q.t);
      vector(journeyEye(),q.p,'reverse seeking restores position');
      vector(getCam().back,q.v,'reverse seeking restores direction');
      assert.equal(visit.body,q.body);
      close(visit.mag,q.mag,'reverse magnification');close(visit.time,q.phase,'reverse local time');
      close(visit.leg,q.leg,'reverse transfer');
    }
    paintJourney(0);seekChapter(1);assert(journey.time>0);
    const mid=path.find(q=>q.leg>.56);
    // Selecting a chapter explicitly invalidates the canvas. Continuous
    // playback must also render between chapters after entering the Sun's frame.
    {
      const oldRender=render;
      let draws=0;
      render=()=>{draws++;dirty=false};
      paintJourney(journey.earth.t);pauseJourney(false);
      dirty=false;
      for(let i=0;i<6;i++)tick(last+33);
      assert.equal(draws,6,'keep rendering while the camera approaches the Moon');
      render=oldRender;pauseJourney(true);
    }
    paintJourney(mid.t);
    const before=visitHash();
    $('#journey-exit').onclick();
    assert(!journey.active&&visitHost()===earth);
    vector(journeyEye(),mid.p,'transfer takeover keeps the eye');
    close(visit.leg,mid.leg,'takeover leaves the Moon where it was');
    location.hash='#visit='+mid.body+before;restore();
    close(visit.leg,mid.leg,'reopen a partial Earth–Moon approach',1e-7);
  }
  resetFlight(2);flags.model=false;
  $('#earth-flight').onclick();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&visit.body==='earth'&&earthLayer()==='surface');
  assert(!journey.stops.some(s=>s.key==='oort'||s.key==='apollo-11'),'honor the simulated structures switch');
  resetFlight(2);flags.model=true;
  $('#earth-flight').onclick();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&visit.body==='apollo-11'&&visitHost()===earth);
  assert(!$('#lunar-sites').hidden&&$('#current').textContent==='Apollo 11');
  // The Jupiter flight shares the inbound path and takes over the
  // rotating planet, orbit clock and surface without changing scale.
  for(const [start,model] of [[2,true],[2,false],[6,true],[0,true]]){
    resetFlight(start);flags.model=model;
    state={yaw:.78,pitch:-.18,orbit:start===2?2.1:0,zoom:1,shift:[.11,.04,-.02]};
    const initial=journeyEye(),back=getCam().back;
    journeyLength(fieldRadius());
    $('#jupiter-flight').onclick();
    assert(journey.active&&journey.route==='jupiter'&&journey.paused);
    assert.equal($('#jupiter-length').textContent,journey.duration+'s');
    if(start===2&&model)assert.equal(journey.duration,65);
    vector(journeyEye(),initial,'keep the eye at launch');
    vector(getCam().back,back,'keep the launch direction');
    const chapter=id=>journey.stops.find(s=>s.key===id);
    assert(chapter('jupiter')&&chapter('great-red-spot')&&chapter('galilean-moons'));
    assert.equal(!!chapter('triple-transit'),model,'skip the modeled eclipse when models are disabled');
    const storm=chapter('great-red-spot'),moons=chapter('galilean-moons');
    paintJourney(storm.t);
    assert.equal(visitHost(),jupiter);assert.equal(visit.body,redSpot.id);
    assert(visit.mag>1.8&&visit.map==='compare');
    vector(getCam().back,jupiterAim(redSpot,jupiterFrame(visit.time)),'center the Hubble storm');
    assert($('#journey-kicker').textContent.includes('Loading'));
    opalMap.failed=true;updateJourneyCaption();
    assert($('#journey-kicker').textContent.includes('unavailable'),'no false survey credit');
    delete opalMap.failed;
    opalMap.field={};updateJourneyCaption();
    assert($('#journey-kicker').textContent.includes('OPAL'));
    const split=visit.split;paintJourney(storm.t+storm.hold*.5);
    assert(visit.split<split-30,'wipe across the methane map');
    paintJourney(moons.t);assert.equal(visit.jove.layout[1],1);
    const minute=visit.jove.minute;
    paintJourney(moons.t+moons.hold);
    assert(visit.jove.minute>minute+2*1440,'watch more than one orbit of Io');
    if(model){
      const event=chapter('triple-transit');
      paintJourney(event.t);
      assert.equal(visit.jove.minute,7588);
      vector(getCam().back,jovianState(7588).earth,'Hubble comparison direction');
      assert.equal(visit.jove.layout[2],1);
      assert($('#journey-radius').textContent.includes('06:28 UT'));
      assert($('#journey-kicker').textContent.includes('Simulated'));
      if(start===2){
        const previous=[W,H,CX,CY,R];
        for(const dims of [[320,568],[360,640],[390,844],[430,932],[600,780],[667,870]]){
          [W,H]=dims;frameAtlas();
          const end=H-(H<=610?184:232),top=mobile()?119:76;
          close(CY,(end+top)/2,'center the transit in the open area at '+dims);
          assert(R*.78>=min(W*.36,(end-top)*.42),'use the available height at '+dims);
          const c=getCam(),epoch=jovianState(7588);
          const g=galileanGeometry(c,{x:CX,y:CY,size:R*.78},epoch,visit.jove.layout);
          const captions=transitCaptions(c,epoch,g);
          assert.equal(captions.filter(l=>l.shadow).length,3,'show the three shadows in portrait at '+dims);
          const europa=g.bodies[2].p;
          assert(europa.x-europa.size>4&&g.planet.x+g.planet.size<W-4,'include Europa before ingress at '+dims);
          assert(captions.some(l=>!l.shadow&&l.o===galileans[1]),'follow Europa across the entire event at '+dims);
          for(const l of captions)assert(l.y>top&&l.y+12<end,'keep mobile labels above the narrative');
        }
        [W,H,CX,CY,R]=previous;
      }
      paintJourney(event.t+event.hold);
      assert.equal(visit.jove.minute,7630);
      assert($('#journey-radius').textContent.includes('07:10 UT'));
    }
    const route=[];
    for(let i=0;i<=3000;i++){
      const t=i*journey.duration/3000,r=journeyPose(t),p=journeyEye(),v=getCam().back;
      const {layout,minute,flat}=visit.jove;
      const item={t,p,r,v,mag:visit.mag,body:visit.body,phase:visit.time,map:visit.map,split:visit.split,layout,minute,flat};
      close(r,fieldRadius(),'journey and camera use the same ruler');
      close(layout.reduce((a,b)=>a+b,0),1,'continuous framing weights');
      if(i){
        const prev=route[i-1];
        assert(hypot(...add(p,prev.p,-1))/max(r,prev.r)<1.45,'a continuous Jupiter approach at '+t);
        assert(dot(v,prev.v)>.995,'smooth camera at '+t);
        assert(abs(item.mag-prev.mag)<.055,'smooth magnification at '+t);
        assert(layout.every((w,j)=>abs(w-prev.layout[j])<.045),'consistent framing at '+t);
        assert(minute>=prev.minute&&minute-prev.minute<45,'forward ephemeris at '+t);
      }
      route.push(item);
    }
    assert.equal(visit.body,'pwyll');
    assert(visit.jove.flat&&visit.mag>2);
    const europa=galileans[1];
    vector(getCam().back,surfaceNormal(jovianState(visit.jove.minute).moons[1].frame,europa.site),'center on Pwyll');
    assert(chapter('galileo-e6')&&visit.mag===4.25,'keep the regional view if E6 is missing');
    pwyllPass.field={};
    europa.map.field={};opalMap.field={};
    const finish=chapter('galileo-e6');
    paintJourney(finish.t+1);
    assert.equal(visit.mag,4.25,'late loading must not cause a sudden camera jump');
    assert(!$('#journey-radius').textContent.includes('242 m'),'credit only an observation on screen');
    for(let i=0;i<=100;i++){
      const t=finish.t-3+i*.03;
      const prior=visit.mag;
      paintJourney(t);
      vector(getCam().back,surfaceNormal(jovianState(visit.jove.minute).moons[1].frame,europa.site),'target stays fixed');
      assert(visit.mag>=prior-1e-6&&visit.mag/prior<1.05,'smooth logarithmic approach to the crater floor');
    }
    close(visit.mag,pwyllPass.zoom);
    assert($('#journey-kicker').textContent.includes('Galileo'));
    assert($('#journey-radius').textContent.includes('242 m'));
    delete pwyllPass.field;delete europa.map.field;
    for(let i=route.length-1;i>=0;i-=37){
      const prev=route[i];
      journeyPose(prev.t);
      vector(journeyEye(),prev.p,'position after reverse seek');
      vector(getCam().back,prev.v,'direction after reverse seek');
      assert.deepEqual(visit.jove.layout,prev.layout);
      assert.equal(visit.jove.minute,prev.minute);assert.equal(visit.jove.flat,prev.flat);
      assert.equal(visit.body,prev.body);assert.equal(visit.split,prev.split);
      assert.equal(visit.map,prev.map);assert.equal(visit.time,prev.phase);assert.equal(visit.mag,prev.mag);
    }
    paintJourney(chapter('pwyll').t);
    assert($('#journey-kicker').textContent.includes('Loading'));
    europa.map.field={};updateJourneyCaption();
    assert($('#journey-kicker').textContent.includes('USGS'));
    delete europa.map.field;delete opalMap.field;
    if(start===0){
      paintJourney(moons.t-1.3);
      const before=journeyEye(),v=getCam().back,weights=visit.jove.layout;
      $('#journey-exit').onclick();
      vector(journeyEye(),before,'camera stays on takeover');vector(getCam().back,v,'look stays on takeover');
      assert.deepEqual(visit.jove.layout,weights);
      const link=visitHash();
      assert(link.includes('&jview='));
      location.hash='#visit='+visit.body+link;restore();
      weights.forEach((w,i)=>close(visit.jove.layout[i],w,'reopen a partial tour',1e-6));
    }else{
      paintJourney(0);seekChapter(1);assert(journey.time>0);
      toggleJourney();advanceJourney(journey.duration);
      assert(!journey.active&&visitHost()===jupiter&&visit.body==='pwyll');
      assert.equal($('#current').textContent,'Pwyll');
    }
  }
  resetFlight(2);flags.model=true;
  console.log('Jupiter flight, time-lapse, shadow transit and Europa arrival checks passed.');
  for(const route of ['earth','andromeda','jupiter']){
    location.hash='#flight='+route;
    listeners.hashchange();
    assert(journey.active&&journey.route===route&&journey.paused,'reduced motion flight link · '+route);
    close(fieldRadius(),scales[2],'flight link departs from the Milky Way');
    endJourney();
  }
  location.hash='#flight=unknown';listeners.hashchange();
  assert(!journey.active&&atOpeningPose(),'ignore an unknown route');
  listeners.motion({matches:false});
  const beforeSolarSize=[W,H];
  W=1280;H=720;frameAtlas();
  for(const item of [...bodies,moon]){
    resetFlight(2);
    launchSolar(item);
    assert(anim?.solarRoute,'direct route to '+item.id);
    tick(anim.start+anim.ms);
    assert.equal(visitHost(),item===moon?earth:item);
    assert.equal(visit.body,item.id);
    updateHud(0);
    assert.equal($('#current').textContent,item.name);
    assert(!$('#solar-dock').hidden,'keep the planet picker available');
    location.hash='#visit='+item.id;restore();updateHud(0);
    assert.equal(visit.body,item.id);
    assert.equal(visitHost(),item===moon?earth:item);
    const start=journeyEye();
    const next=item.id==='saturn'?mars:saturn;
    launchSolar(next);
    tick(anim.start);
    vector(journeyEye(),start,'first transfer frame at '+item.id);
    tick(anim.start+anim.ms+1);
    close(fieldRadius(),scales[0],'pass through the orbital overview between planets');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal(visitHost(),next);
    assert.equal($('#saturn-panel').hidden,next!==saturn);
    const beforeExit=getCam().span;
    go(2);tick(anim.start);
    close(getCam().span,beforeExit,'no jump in camera radius on departure');
    assert.equal(visitHost(),next,'keep the close view on the first frame of a distant return');
    tick(anim.start+anim.ms*.54);
    assert(!focus,'release the planet after the orbit view');
    tick(anim.start+anim.ms+1);updateHud(active());
    assert($('#solar-dock').hidden);
  }
  {
    location.hash='#visit=great-red-spot&map=compare&split=61';restore();updateHud(0);
    assert.equal(visitHost(),jupiter,'rotate the Jovian globe to the storm');
    assert.equal(visit.body,redSpot.id);assert.equal(visit.map,'compare');
    assert.equal(visit.split,61);assert(visit.mag>2&&visit.inspect);
    assert(!$('#opal-maps').hidden&&$('#saturn-panel').hidden);
    assert($('#opal-readings').hidden,'do not invent samples while loading the maps');
    assert.equal($('#current').textContent,redSpot.name);
    assert.match($('#english').textContent,/LOADING/);
    const loaded=opalDecoder()(opalBytes,1);
    Object.assign(opalMap,loaded);updateHud(0);
    assert(!$('#opal-readings').hidden&&!$('#opal-divider').hidden);
    assert.match($('#opal-position').textContent,/22.4° S.*127.5° W/);
    const initial=[631,502,395,889].map(n=>$('#opal-'+n).textContent);
    assert.deepEqual(initial,['0.813','0.526','0.236','0.167']);
    const view=jupiterProbe(getCam());
    close(view.west,redSpot.west,'aim at the storm');close(view.lat,redSpot.lat);
    location.hash='#visit=great-red-spot&phase=0.5';restore();updateHud(0);
    assert(!opalLighting(),'open the underlying mosaic if the bookmarked storm faces away from the Sun');
    assert.equal($('#opal-light')['aria-pressed'],'false');
    assert(!$('#english').textContent.includes('SIMULATED'));
    $('#opal-light').onclick();updateHud(0);
    assert(opalLighting()&&visitHash().includes('&shade=1'),'retain an explicit choice to see the night side');
    $('#opal-light').onclick();updateHud(0);
    assert(!opalLighting()&&!visitHash().includes('&shade=1'));
    assert.equal($('#opal-889').textContent,'0.167','a display change cannot change measured values');
    location.hash='#visit=jupiter&phase=0.5';restore();updateHud(0);
    openVisit(redSpot.id);
    assert(!opalLighting(),'handle the unlit side during interactive navigation too');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal($('#opal-889').textContent,'0.167');
    for(const [w,h] of [[320,568],[360,640],[390,844],[568,320],[667,375],[768,1024]]){
      W=w;H=h;frameAtlas();
      const bound=h<=540?55:w<=570?h<=740?254:297:180;
      const line=opalLine({x:CX,y:CY,size:R*.78},[0,1,0]);
      assert(opalHandleY(line,CY)>bound+11,'keep the wipe handle on the exposed disk at '+w+'×'+h);
      assert(opalHandleY(line,CY)<CY-14,'keep the handle clear of the central reading');
      const small=opalLine({x:CX,y:CY,size:R*.78/visit.mag},[0,1,0]);
      assert(small.top>bound,'expose the whole central chord of the globe at '+w+'×'+h);
    }
    W=1280;H=720;frameAtlas();
    location.hash='#visit=great-red-spot&map=compare&split=61';restore();updateHud(0);
    $('#opal-range').oninput({target:{value:'27'}});updateHud(0);
    assert.equal(visit.split,27);assert.equal($('#opal-range').value,27);
    $('#opal-methane').onclick();updateHud(0);
    assert(visit.map==='methane'&&$('#opal-divider').hidden);
    assert(visitHash().includes('&map=methane')&&visitHash().includes('&split=27'));
    $('#opal-probe').onclick();updateHud(0);
    assert($('#opal-readings').hidden&&visitHash().includes('&probe=0'));
    const oldMag=visit.mag;
    location.hash='#visit=great-red-spot'+visitHash();restore();updateHud(0);
    assert.equal(visit.mag,oldMag);assert(!visit.inspect&&visit.split===27);
    $('#opal-compare').onclick();updateHud(0);
    openVisit('jupiter');
    assert(anim);tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal(visit.mag,1);assert.equal(visit.body,jupiter.id);
    assert.equal(visit.map,'compare');assert.equal(visit.split,27);
    openVisit(redSpot.id);
    const motion=anim;
    tick(motion.start+motion.ms*.2);
    $('#opal-color').onclick();
    assert.equal(anim,motion,'switching filters keeps the storm approach active');
    tick(motion.start+motion.ms+1);updateHud(0);
    assert(visit.inspect&&visit.map==='color');
    vector(getCam().back,jupiterAim(redSpot,jupiterFrame(visit.time)),'arrival at storm');
    assert.equal($('#opal-889').textContent,'0.167');
    $('#orbit-play').onclick();advanceVisit(30);updateHud(0);
    assert.equal(visit.laps,1);close(visit.time,.25);
    assert.equal(visit.body,'jupiter','let the clouds rotate past the probe');
    $('#opal-methane').onclick();
    assert(!visit.playing);
    flags.model=false;updateHud(0);
    assert($('#orbit-play').hidden&&!$('#opal-maps').hidden&&visit.map==='methane');
    assert(!$('#english').textContent.includes('SIMULATED'));
    flags.model=true;
    location.hash='#visit=jupiter&map=bad&split=-4&probe=1';restore();updateHud(0);
    assert.equal(visit.map,'color');assert.equal(visit.split,50);
    assert(visit.inspect&&visitHash().includes('&probe=1'));
    for(const lat of [-86,86]){
      Object.assign(state,globePose(jupiterAim({west:86,lat},jupiterFrame(visit.time))));
      updateHud(0);
      assert.equal($('#opal-units').textContent,'No coverage');
      assert($('#opal-bands').hidden,'no simulated I/F readings');
      assert.match($('#opal-caption').textContent,/inferred/i);
      assert.match($('#english').textContent,/INFERRED/);
    }
    Object.assign(state,jupiterPose('jupiter',0));updateHud(0);
    assert(!$('#opal-bands').hidden&&!$('#english').textContent.includes('INFERRED'));
    opalMap.failed=true;delete opalMap.samples;delete opalMap.field;updateHud(0);
    assert($('#opal-readings').hidden&&$('#opal-layers').hidden);
    assert($('#english').textContent.includes('UNAVAILABLE'));
    delete opalMap.failed;
    resetFlight(2);selectObject(redSpot,true);
    assert(anim?.solarRoute,'storm approach must pass the solar orbits');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal(visitHost(),jupiter);assert.equal(visit.body,redSpot.id);
    vector(getCam().back,jupiterAim(redSpot,jupiterFrame(visit.time)),'storm express arrival');
    go(0);tick(anim.start+anim.ms+1);updateHud(0);
    assert(!focus&&$('#opal-maps').hidden);
  }
  {
    {
      // A click on the clock during a zoom should not strand the camera
      // in the middle of two incompatible frames.
      location.hash='#visit=pwyll';restore();
      const picks=$('#visit-destinations'),old=picks.append;
      let storm;
      picks.append=option=>{if(option.title===redSpot.name)storm=option};
      updateHud(0);picks.append=old;
      assert(storm&&!storm.disabled,'a surface deep link can load the Hubble map on demand');
      for(const action of ['seek','play','preset']){
        location.hash='#visit=pwyll';restore();updateHud(0);
        openVisit('triple-transit');
        const motion=anim;
        tick(motion.start+motion.ms*.23);updateHud(0);
        if(action==='seek')$('#orbit-phase').oninput({target:{value:'2500'}});
        else if(action==='play')$('#orbit-play').onclick();
        else $('#transit-late').onclick();
        assert.equal(anim,motion,'the clock preserves the camera transfer on '+action);
        tick(motion.start+motion.ms+1);updateHud(0);
        assert.deepEqual(visit.jove.layout,jovianLayout('triple-transit'));
        assert.equal(visit.mag,jovianZoom('triple-transit'));
        if(action==='seek')assert.equal(visit.jove.minute,7582.5);
        if(action==='preset')assert.equal(visit.jove.minute,7630);
        if(action==='play')assert(visit.playing&&visit.jove.minute>7600);
        vector(getCam().back,jovianState(visit.jove.minute).earth,'follow Earth after '+action);
        openVisit(galileanSystem.id);
        const outward=anim;
        tick(outward.start+outward.ms*.56);updateHud(0);
        $('#orbit-phase').oninput({target:{value:'5000'}});
        assert.equal(anim,outward);
        tick(outward.start+outward.ms+1);updateHud(0);
        assert.equal(visit.jove.minute,12240);
        assert.equal(visit.jove.layout[1],1);
      }
      resetFlight(2);selectObject(tripleTransit,true);
      const arrival=anim;
      tick(arrival.start+arrival.ms-480);updateHud(0);
      assert(inTransit()&&visitHost());
      $('#transit-early').onclick();
      assert.equal(anim,arrival,'selecting a moment must not halt a solar approach');
      tick(arrival.start+arrival.ms+1);updateHud(0);
      assert.equal(visit.jove.minute,7588);
      close(detailPower(),closeZoom(jupiter),'complete the full approach');
      vector(getCam().back,jovianState(7588).earth,'arrive on the requested epoch');
      state.yaw+=.46;
      const free=getCam().back;
      $('#orbit-phase').oninput({target:{value:'9200'}});
      vector(getCam().back,free,'do not rotate a user-directed camera while scrubbing');
      $('#transit-peak').onclick();
      vector(getCam().back,jovianState(7600).earth,'preset restores the Earth direction');
      resetFlight(0);resetVisit();
      state.zoom=1.15;selected=jupiter;
      state.shift=mul(add(worldPosition(selected),targetAt(scales[0]),-1),1/scales[0]);
      beginFlight();
      assert(focus===jupiter&&visit.jove&&visit.body===jupiter.id,'manual approach to a selected Jupiter');
      assert.equal(visit.map,'color');
      advanceFlight(-Math.log(22));
      updateHud(0);
      assert.equal(visitHost(),jupiter);
      assert(!$('#opal-maps').hidden);
    }
    location.hash='#visit=triple-transit';restore();updateHud(0);
    assert.equal(visitHost(),jupiter);
    assert.equal(visit.body,tripleTransit.id);
    assert.equal(visit.jove.minute,7600);
    assert.deepEqual(visit.jove.layout,[0,0,1,0,0,0,0]);
    assert(!$('#transit-panel').hidden&&$('#opal-maps').hidden&&$('#moon-picks').hidden);
    assert.equal($('#orbit-clock').textContent,'06:40 UT');
    assert.equal($('#current').textContent,'Triple transit');
    {
      // Positions, captions and touch targets must agree in both
      // orientations, even when two shadows are separated by a few pixels.
      const original=[W,H,CX,CY,R],oldField=opalMap.field;
      opalMap.field={};
      for(const dims of [[320,568],[390,844],[568,320],[667,375],[768,1024],[1280,720],[1536,864]]){
        [W,H]=dims;frameAtlas();
        const c=getCam(),epoch=jovianState(7600);
        const g=galileanGeometry(c,{x:CX,y:CY,size:R*.78},epoch,visit.jove.layout);
        const labels=transitCaptions(c,epoch,g);
        const places=labels.filter(l=>l.shadow);
        assert.deepEqual(places.map(l=>l.o.id),['europa','callisto','io'],'all three named shadows at '+dims);
        assert(labels.some(l=>!l.shadow&&l.o.id==='io'),'mark the moon at '+dims);
        assert(labels.some(l=>!l.shadow&&l.o.id==='callisto'),'label the left limb at '+dims);
        assert(labels.some(l=>!l.shadow&&l.o.id==='europa'),'mark Europa against space');
        for(const [i,l] of labels.entries()){
          assert(l.x-l.w/2>=0&&l.x+l.w/2<=W&&l.y>0&&l.y<H,'label stays on screen');
          if(l.shadow)assert(l.lines.join(' ').endsWith(' shadow'),'distinguish a shadow from its moon');
          for(const m of labels.slice(i+1))assert(abs(l.x-m.x)>=(l.w+m.w)/2-.01||abs(l.y-m.y)>22,
            'separate the labels at '+dims);
        }
        const prev=hot;
        hot=[...g.bodies,...transitTargets(labels)];
        for(const l of labels){
          assert.equal(pick(l.x,l.y),l.o,'the label opens its moon');
          assert.equal(pick(l.p.x,l.p.y),l.o,'the projection opens its moon');
        }
        hot=prev;
        flags.model=false;
        assert(!transitCaptions(c,epoch,g).some(l=>l.shadow));
        flags.model=true;
      }
      for(const dims of [[320,568],[360,740],[390,844],[430,932],[580,900],[768,1024],[1024,1366],[1280,720]]){
        [W,H]=dims;
        for(let t=transitStart;t<=transitEnd;t+=2){
          setJovianMinute(t,true);frameAtlas();
          const c=getCam(),epoch=jovianState(t);
          const g=galileanGeometry(c,{x:CX,y:CY,size:R*.78},epoch,visit.jove.layout);
          const labels=transitCaptions(c,epoch,g);
          const margin=mobile()?H<=740?49:4:78;
          for(const i of [1,2,4]){
            const {p,o}=g.bodies[i];
            assert(p.x-p.size>4&&p.x+p.size<W-margin,'leave space for '+o.name+' at '+dims+' minute '+t);
            assert(labels.some(l=>l.o===o&&!l.shadow),'label '+o.name+' at '+dims+' minute '+t);
          }
        }
        const r=R;
        visit.mag*=1.5;frameAtlas();
        close(R,r*1.5,'manual zoom remains available');
        visit.mag=jovianZoom(tripleTransit.id);
      }
      setJovianMinute(7600,true);
      [W,H,CX,CY,R]=original;
      opalMap.field=oldField;
    }
    vector(getCam().back,jovianState(7600).earth,'default geocentric direction');
    const before=getCam().back;
    $('#transit-early').onclick();updateHud(0);
    assert.equal(visit.jove.minute,7588);assert(visitHash().includes('&minute=7588'));
    assert.equal($('#orbit-clock').textContent,'06:28 UT');
    vector(getCam().back,jovianState(7588).earth,'clock change tracks Earth');
    $('#transit-late').onclick();updateHud(0);
    assert.equal(visit.jove.minute,7630);
    $('#orbit-play').onclick();advanceVisit(2);updateHud(0);
    assert(visit.jove.minute>7630&&visit.playing);
    $('#orbit-phase').oninput({target:{value:'10000'}});
    assert(!visit.playing&&visit.jove.minute===7650);
    $('#orbit-play').onclick();advanceVisit(1);
    assert(visit.playing&&visit.jove.minute>7560&&visit.jove.minute<7565,'replay the event after its end');
    advanceVisit(100);assert(!visit.playing&&visit.jove.minute===7650,'no unexplained time jump');
    $('#transit-peak').onclick();updateHud(0);
    vector(getCam().back,before,'reset the Earth view');
    openVisit(galileanSystem.id);
    tick(anim.start+anim.ms*.4);updateHud(0);
    assert(visit.jove.layout[1]>0&&visit.jove.layout[2]>0,'gradual retreat from the cloud deck');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert(!$('#moon-picks').hidden&&$('#transit-panel').hidden);
    assert.equal(visit.jove.minute,7600);
    assert.equal(visitDestination(),galileans[0]);
    $('#actual-sizes').onclick();updateHud(0);
    assert(visit.jove.actual&&visitHash().includes('&sizes=true'));
    const epoch=jovianState(7600),cam=getCam(),p={x:CX,y:CY,size:180};
    const geometry=galileanGeometry(cam,p,epoch,visit.jove.layout);
    for(const m of geometry.bodies.slice(1))close(m.p.size/geometry.planet.size,m.o.radius/71492,'true radius ratio');
    const sysWide=jovianLayout(galileanSystem.id);
    const startDisk=jovianLayout('jupiter');
    for(const o of galileans){
      const target=jovianLayout(o.id);
      assert.deepEqual(jovianMix(startDisk,target,0),startDisk);
      assert.deepEqual(jovianMix(startDisk,target,.5),sysWide);
      assert.deepEqual(jovianMix(startDisk,target,1),target);
      for(const from of [sysWide,startDisk,jovianLayout(tripleTransit.id)]){
        let prev;
        for(let k=0;k<=240;k++){
          const mix=jovianMix(from,target,k/240);
          const g=galileanGeometry(cam,p,epoch,mix);
          const q=g.bodies[o.index+1].p;
          if(prev){
            assert(hypot(q.x-prev.x,q.y-prev.y)<145,'continuous moon position');
            assert(abs(q.size-prev.size)<12,'continuous local magnification');
          }
          prev=q;
        }
        close(prev.x,CX);close(prev.y,CY);
      }
    }
    openVisit('io');
    tick(anim.start+anim.ms*.38);stopMove();
    const partial=visit.jove.layout,saved=visitHash();
    assert(saved.includes('&jview='));
    location.hash='#visit=io'+saved;restore();updateHud(0);
    assert(visit.jove.layout.every((n,i)=>abs(n-partial[i])<1e-6),'manual takeover preserves a partial transfer');
    openVisit(galileanSystem.id);
    tick(anim.start+anim.ms+1);updateHud(0);
    const paths=galileanPaths(7600);
    for(const [i,line] of paths.entries()){
      assert(line.length>=84);
      assert(line.every(v=>abs(hypot(...v)*jovianRadius/galileans[i].axis-1)<.025));
    }
    $('#orbit-phase').oninput({target:{value:'5000'}});updateHud(0);
    assert.equal(visit.jove.minute,12240);
    assert.equal($('#orbit-clock').textContent,'12:00 UT');
    assert.equal($('#track-title').textContent,'27 Jan');
    for(const o of galileans){
      openVisit(o.id);
      const motion=anim;tick(motion.start+motion.ms*.5);
      assert(visit.jove.layout[1]>0,'pass through the shared orbit view');
      tick(motion.start+motion.ms+1);updateHud(0);
      assert.equal(visit.jove.minute,12240);assert.equal(visit.body,o.id);
      assert.equal(visit.jove.layout[3+o.index],1);
      assert.equal($('#current').textContent,o.name);
      assert(!$('#moon-surface').hidden&&$('#orbit-track').hidden);
      assert.equal(visitDestination(),o.site);
      openVisit(o.site.id);tick(anim.start+anim.ms+1);updateHud(0);
      assert.equal(visit.body,o.site.id);
      assert(visit.mag>1.3);
      const m=jovianState(12240).moons[o.index];
      vector(getCam().back,surfaceNormal(m.frame,o.site),'point at the named site');
      const share=visitHash();
      assert(share.includes('&minute=12240')&&share.includes('&sizes=true'));
      location.hash='#visit='+o.site.id+share;restore();updateHud(0);
      vector(getCam().back,surfaceNormal(m.frame,o.site),'restore the satellite orientation');
      assert(visit.jove.actual);
    }
    openVisit('triple-transit');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal(visit.jove.minute,7600,'return to the event from outside its timeline');
    flags.model=false;updateHud(0);
    assert($('#orbit-play').hidden&&$('#transit-note').textContent.includes('off'));
    flags.model=true;
    for(const id of ['galilean-moons','triple-transit',...galileans.flatMap(o=>[o.id,o.site.id])]){
      resetFlight(2);selectObject(byId(id),true);
      assert(anim?.solarRoute,'orbit approach to '+id);
      tick(anim.start+anim.ms+1);updateHud(0);
      assert.equal(visitHost(),jupiter);assert.equal(visit.body,id);
      assert.equal($('#current').textContent,byId(id).name);
      go(2);tick(anim.start+anim.ms+1);updateHud(2);
      assert(!focus&&$('#moon-picks').hidden&&$('#transit-panel').hidden);
    }
    for(const [o,label] of [[tripleTransit,'Event'],[galileanSystem,'Coverage'],[redSpot,'2015 map position'],
      ...galileans.flatMap(o=>[[o,'Semimajor axis'],[o.site,'Feature center']])]){
      showDetail(o);
      assert(detail.innerHTML.includes(label+'<b>'+o.metric+'</b>'),'appropriate units for '+o.id);
      dismiss();
    }
    const ioImage=$('#globe-io'),europaImage=$('#globe-europa');
    ioImage.dataset={map:'io'};europaImage.dataset={map:'europa'};
    requestMoonDetail(galileans[0]);const first=ioImage.onerror;
    assert(moonDetail.target===galileans[0]&&ioImage.src==='io');
    requestMoonDetail(galileans[1]);first();
    assert(!moonDetail.failed&&moonDetail.target===galileans[1],'discard a stale surface request');
    europaImage.onerror();
    const small={w:1024,h:512,data:null},large={w:3072,h:1536,data:null};
    galileans[1].map.field=small;
    assert.equal(satelliteField(galileans[1]),small,'the survey overview survives a detail failure');
    moonDetail.field=large;
    assert.equal(satelliteField(galileans[1]),large,'use the native mosaic reduction when available');
    assert(!satelliteField(galileans[0]),'never display the previous moon on a new body');
    delete ioImage.dataset;delete europaImage.dataset;delete galileans[1].map.field;
    Object.assign(moonDetail,{target:null,failed:false,field:null});
    {
      const saved=[W,H,CX,CY,R];
      W=1280;H=720;
      for(const o of galileans){
        location.hash='#visit='+o.site.id;restore();frameAtlas();updateHud(0);
        const tile=o.tile;
        if(o.id==='io'){
          assert(!tile&&$('#moon-close').hidden,'retain the global mosaic at Pele');
          continue;
        }
        const [u,v]=moonMapUV(o,o.site.lon*RAD,sin(o.site.lat*RAD));
        const [left,top,span]=tile.uv;
        assert(!tile.requested,'defer the local grid until an approach');
        assert(abs((u-left)/span-.5)<.001&&abs((v-top)/(2*span)-.5)<.001,
          'the official feature center is inside its native map tile');
        const plain={w:2,h:2,data:new Uint8Array(16).fill(180)};
        o.map.field=plain;
        tile.field={w:2,h:2,data:new Uint8Array(16).fill(75)};
        const {frame}=jovianState(visit.jove.minute).moons[o.index];
        const view=globeView(getCam(),frame,frame.sun);
        const flat=o.id+'-flat';
        const base=galileanSampler(view,flat,plain,.001);
        const enhanced=galileanSampler({...view,tile},flat,plain,.001);
        assert.equal(base(0,0)[0],180);
        assert.equal(enhanced(0,0)[0],75,'native image goes at its own coordinates');
        assert.equal(enhanced(-.71,.34)[0],180,'outside the tile the global map remains');
        assert.equal(tileMix(.1,.5),1);assert.equal(tileMix(.5,1),0);
        assert(tileMix(.05,.5)>0&&tileMix(.05,.5)<1,'feather the edge');
        const original={yaw:state.yaw,pitch:state.pitch,orbit:state.orbit};
        plain.data.forEach((_,i)=>{if(i%4===3)plain.data[i]=0});
        Object.assign(state,globePose(surfaceNormal(frame,{lat:-88,lon:50})));
        updateHud(0);
        assert.match($('#moon-caption').textContent,/inferred/i);
        assert.match($('#english').textContent,/INFERRED/);
        Object.assign(state,original);plain.data.fill(180);
        updateHud(0);assert(!$('#moon-close').hidden);
        assert(!$('#moon-caption').textContent.includes('Inferred'));
        const hostSpan=fieldRadius(),old=visit.mag;
        $('#moon-close').onclick();
        const a=anim;
        tick(a.start+a.ms*.5);
        assert(visit.mag>old&&visit.mag<tile.zoom,'continuous final approach');
        tick(a.start+a.ms+1);frameAtlas();updateHud(0);
        close(visit.mag,tile.zoom,'landmark magnification');
        assert($('#moon-caption').textContent.includes('grid'));
        vector(getCam().back,surfaceNormal(frame,o.site),'close-up of '+o.site.name);
        const yaw=state.yaw;
        state.yaw=yaw+.045;updateHud(0);
        assert($('#moon-caption').textContent.includes('grid'),'credit the measured grid while panning within it');
        state.yaw=yaw+1;updateHud(0);
        assert(!$('#moon-caption').textContent.includes('grid'),'outside the original grid report the global mosaic');
        state.yaw=yaw;
        const p={x:CX,y:CY,size:R*.765};
        const extent=moonExtent(p);
        assert(extent<.56&&p.size*extent>=max(W-CX,H-CY),'draw the exposed field at screen resolution');
        const scale=surfaceScale(o,p.size);
        close(2*Math.asin(scale.width/(2*p.size))*o.radius,scale.km,'scale bar angular distance');
        const link=visitHash();
        location.hash='#visit='+o.site.id+link;restore();frameAtlas();
        close(visit.mag,tile.zoom,'restore the local field');
        magnifyVisit(-4);frameAtlas();
        assert.equal(visit.mag,o.id==='europa'?72:22,'limit surface zoom for each moon');
        close(fieldRadius(),hostSpan,'preserve the physical ruler');
        releaseLandmark();
        assert.equal(visit.body,o.id);assert(visitHash().includes('&mag='));
        $('#moon-close').onclick();tick(anim.start+anim.ms+1);updateHud(0);
        close(visit.mag,old,'step back to the landmark context');
        assert.equal(visit.body,o.site.id);
        delete tile.field;tile.failed=true;updateHud(0);
        assert($('#moon-close').hidden,'retain the global map when the tile is missing');
        delete tile.failed;delete o.map.field;
      }
      [W,H,CX,CY,R]=saved;
    }
    {
      const europa=galileans[1];
      const mask={w:40,h:40,data:new Uint8ClampedArray(40*40*4).fill(190)};
      for(let i=0;i<40;i++)mask.data[4*(i*40+2)]=0;
      maskGalileoFrame(mask);
      const coverage=(x,y)=>mask.data[4*(y*40+x)+3];
      assert(!coverage(2,21)&&coverage(3,21)>0&&coverage(3,21)<coverage(8,21));
      assert.equal(coverage(22,21),255);
      assert(coverage(21,38)<coverage(21,34),'feather the far edge');
      assert.equal(mask.data[4*(21*40+22)],190,'leave the measurement unchanged');
      const size=5,buf=new Uint8ClampedArray(size*size*4).fill(165);
      for(let i=3;i<buf.length;i+=4)buf[i]=255;
      const field={w:size,h:size,data:buf};
      const region={...field,data:buf.map((v,i)=>i%4===3?v:35)};
      const [u,v]=moonMapUV(europa,europa.site.lon*RAD,sin(europa.site.lat*RAD));
      const [x,y,width,height]=pwyllPass.uv;
      close((u-x)*1158/width,477.419647,'E6 column at the gazetteer coordinates',1e-6);
      close((v-y)*450/height,278.676421,'E6 row at the gazetteer coordinates',1e-6);
      europa.map.field=region;
      pwyllPass.field=field;
      location.hash='#visit=pwyll';restore();frameAtlas();updateHud(0);
      assert($('#moon-pass').hidden,'reserve the E6 comparison for close views');
      $('#moon-close').onclick();tick(anim.start+anim.ms+1);frameAtlas();updateHud(0);
      close(visit.mag,pwyllPass.zoom);
      assert(!$('#moon-pass').hidden&&$('#moon-caption').textContent.includes('242 m'));
      const out=visitHash();
      assert(out.includes('&mag=60'));
      location.hash='#visit=pwyll&mag=16.5';restore();frameAtlas();updateHud(0);
      assert.equal($('#moon-close').textContent,'Close-up','the original visit can continue to the E6 frame');
      $('#moon-close').onclick();tick(anim.start+anim.ms+1);frameAtlas();updateHud(0);
      assert.equal($('#moon-close').textContent,'Step back');
      const {frame}=jovianState(visit.jove.minute).moons[1];
      const view={...globeView(getCam(),frame,frame.sun),pass:1};
      const sample=galileanSampler(view,'europa-flat',region,.0001);
      assert.equal(sample(0,0)[0],165,'use orbit 6 at Pwyll');
      assert.equal(sample(.2,0)[0],35,'preserve the global grid outside the observation');
      field.data.fill(0);
      assert.equal(sample(0,0)[0],35,'leave unobserved E6 pixels transparent');
      for(let i=0;i<buf.length;i++)buf[i]=i%4===3?255:165;
      $('#moon-pass').onclick();updateHud(0);
      assert(!$('#moon-caption').textContent.includes('242 m'),'return to the underlying map at the same zoom');
      assert(visitHash().includes('&pass=0'));
      location.hash='#visit=pwyll'+visitHash();restore();frameAtlas();updateHud(0);
      close(visit.mag,pwyllPass.zoom);
      assert(!visit.jove.pass);
      $('#moon-pass').onclick();updateHud(0);
      assert(!visitHash().includes('&pass=0'));
      magnifyVisit(-4);assert.equal(visit.mag,72);
      delete pwyllPass.field;delete europa.map.field;
    }
    // Leave a very close view before turning across the system. When a
    // different date is required, keep the departing landscape in place.
    {
      const previous=[W,H,CX,CY,R];W=1280;H=720;
      for(const target of ['galilean-moons','triple-transit','jupiter','io','europa','great-red-spot']){
        location.hash='#visit=pwyll&mag=60&minute=12240';restore();frameAtlas();
        const initial=jovianState(12240).moons[1].frame;
        openVisit(target);const move=anim;
        let eye=getCam().back;
        for(let k=0;k<=160;k++){
          tick(move.start+move.ms*k/160);frameAtlas();
          const c=getCam(),epoch=jovianState(visit.jove.minute);
          const g=galileanGeometry(c,{x:CX,y:CY,size:R*.78},epoch,visit.jove.layout);
          const size=g.bodies[2].p.size;
          const pan=Math.acos(clamp(dot(eye,c.back),-1,1))*size;
          assert(pan<23,'avoid panning the crater off screen before zooming out · '+target+' · '+pan);
          eye=c.back;
          if(k===80&&visit.jove.layout[1]===1)close(visit.mag,1,'see the orbital view when changing moons');
          if(k===0&&target==='triple-transit'){
            vector(displayMoonFrame(epoch.moons[1]).front,initial.front,'no sudden turn on a date change');
            assert.equal(visit.jove.minute,7600,'the destination clock uses the requested event');
          }
        }
        close(visit.mag,jovianZoom(target),'restore destination zoom');
        assert(!visitHash().includes('depart='),'clear the departure epoch on arrival');
      }
      [W,H,CX,CY,R]=previous;
    }
    for(const target of ['galilean-moons','triple-transit','jupiter','io','europa']){
      location.hash='#visit=pwyll&mag=16.5';restore();updateHud(0);
      openVisit(target);
      const move=anim;
      assert.equal(mosaicWeight(visit.jove),1,'keep the same light at departure');
      tick(move.start+move.ms*.145);stopMove();
      const mag=visit.mag,amount=mosaicWeight(visit.jove),link=visitHash();
      assert(mag>3.25&&mag<16.5&&amount>.8&&amount<1,'ease out of the unlit close-up');
      location.hash='#visit='+target+link;restore();updateHud(0);
      close(visit.mag,mag,'restore high zoom during a manual takeover',1e-6);
      close(mosaicWeight(visit.jove),amount,'restore the partially lit terrain',1e-6);
      openVisit('europa');
      tick(anim.start+anim.ms+1);updateHud(0);
      assert.equal(mosaicWeight(visit.jove),0);
      assert(!visitHash().includes('&mosaic='),'a settled view needs no blend value');
    }
    location.hash='#visit=pwyll';restore();openVisit('europa');
    tick(anim.start+anim.ms*.35);
    $('#surface-light').onclick();
    assert.equal(mosaicWeight(visit.jove),1,'a user lighting choice cancels the blend');
    tick(anim.start+anim.ms+1);
    assert.equal(mosaicWeight(visit.jove),1);
    location.hash='#visit=triple-transit';restore();
    jupiterRaster.failed=true;updateHud(0);
    assert($('#english').textContent.includes('UNAVAILABLE'),'report a failed transit map');
    delete jupiterRaster.failed;
    location.hash='#visit=io&minute=NaN&jview=8,0,0,0,1,0,0&mosaic=6';restore();
    assert.equal(visit.jove.minute,7600);
    assert.equal(mosaicWeight(visit.jove),0);
    assert.deepEqual(visit.jove.layout,[0,0,0,1,0,0,0]);
  }
  location.hash='#visit=saturn&ring=119000';restore();updateHud(0);
  assert.equal(visitDestination()?.id,'rings','Saturn leads directly to the selected part of the rings');
  assert.equal(typeof $('#ring-dive').onclick,'function');
  search.value='ring flight';listMatches();
  assert.equal(results[0]?.id,'rings');
  closeSearch();
  assert.equal(visit.ring,119000);
  assert(visitHash().includes('&ring=119000'));
  assert($('#ring-feature').textContent.includes('Cassini'));
  $('#ring-range').oninput({target:{value:'105000'}});updateHud(0);
  assert.equal(visit.ring,105000);
  assert($('#ring-depth').textContent.includes('Opaque'));
  assert(!$('#ring-depth').textContent.includes('99'));
  $('#pick-encke').onclick();updateHud(0);
  $('#ring-zoom').onclick();updateHud(0);
  assert.equal(+$('#ring-range').min,132570);
  assert.equal(+$('#ring-range').max,134570);
  $('#ring-range').oninput({target:{value:'133600'}});updateHud(0);
  assert.equal(visit.ring,133600);
  assert.equal(+$('#ring-range').min,132570,'keep the interval still while dragging');
  assert.equal($('#ring-depth').textContent,'τ -0.0132','retain the signed measurement');
  assert(visitHash().includes('&bandkm=133570'));
  location.hash='#visit=saturn'+visitHash();restore();updateHud(0);
  assert.equal(+$('#ring-range').min,132570,'restore the visible interval');
  assert.equal(visit.ring,133600);
  $('#pick-gap').onclick();updateHud(0);
  assert.equal(+$('#ring-range').min,118000);
  $('#ring-zoom').onclick();updateHud(0);
  assert.equal(+$('#ring-range').max,142500);
  assert.equal(visit.ring,119000);
  assert(!visitHash().includes('&bandkm='));
  assert.equal($('#ring-blocked').textContent,'6.5% blocked');
  flags.model=false;updateHud(0);
  assert(!$('#ring-values').hidden&&$('#ring-angles').hidden,'read the profile independently of the lighting model');
  assert(!visitDestination(),'no modeled flight when only measurements are enabled');
  const priorProfile=window.PPS_SATURN;
  window.PPS_SATURN=null;ringMaps.failed=ringMaps.requested=true;updateHud(0);
  assert($('#ring-values').hidden&&!$('#ring-status').hidden&&$('#ring-status').textContent.includes('unavailable'),
    'explain a missing ring profile in observations-only mode');
  window.PPS_SATURN=priorProfile;ringMaps.failed=false;flags.model=true;updateHud(0);
  assert(!$('#ring-values').hidden&&$('#ring-status').hidden,'recover the selected sample');
  search.value='';listMatches();updateHud(0);
  assert(!$('#solar-picker').hidden&&$('#solar-dock').hidden,'one set of solar destinations during search');
  closeSearch();updateHud(0);
  assert(!$('#solar-dock').hidden,'restore the dock after search');
  W=320;H=568;frameAtlas();updateHud(active());
  search.value='';listMatches();
  assert(!$('#solar-picker').hidden&&$('#solar-dock').hidden);
  for(const picker of [$('#solar-picker'),$('#solar-dock')]){
    assert.equal(picker.items.length,12,'Sun, eight planets, Moon and both space stations');
    for(const o of [...bodies,moon,orbiter('iss'),orbiter('tiangong')])
      assert(picker.items.some(item=>item.title==='Visit '+o.name),'a direct Solar System shortcut to '+o.name);
  }
  closeSearch();
  [W,H]=beforeSolarSize;frameAtlas();
  location.hash='#visit=earth&ring=119000';restore();updateHud(0);
  assert.equal(visit.ring,0);
  assert(!visitHash().includes('&ring='));
  for(const id of ['mars','olympus-mons','valles-marineris','hellas-planitia']){
    resetFlight(2);
    selectObject(byId(id),true);
    assert(anim?.solarRoute,'fly through the planetary system · '+id);
    const {start,ms,solarRoute}=anim;
    tick(start+solarRoute.solar.t);
    close(fieldRadius(),scales[0],'pass the planetary orbits on the way to Mars');
    tick(start+ms+1);updateHud(0);
    assert.equal(visitHost(),mars);assert.equal(visit.body,id);
    assert(!$('#mars-maps').hidden&&$('#earth-layers').hidden);
    assert.equal($('#current').textContent,byId(id).name);
    vector(mul(getCam().target,fieldRadius()),worldPosition(mars),'Mars arrival');
    const site=marsSite(id)||marsOverview;
    vector(getCam().back,surfaceNormal(marsFrame(visit.time),site),'Mars express arrival');
    if(id!=='mars')assert(visit.mag>1.4,'a closer view of a surface feature');
    $('#mars-height').onclick();updateHud(0);
    assert.equal(marsLayer(),'height');
    const saved=visitHash();
    assert(saved.includes('&map=height')&&!saved.includes('clock=orbit'));
    location.hash='#visit='+id+saved;restore();updateHud(0);
    assert.equal(marsLayer(),'height');
    vector(getCam().back,surfaceNormal(marsFrame(visit.time),site),'share a feature and layer');
    $('#mars-relief').onclick();updateHud(0);
    assert.equal(marsLayer(),'relief');
    flags.model=false;updateHud(0);
    assert.equal(marsLayer(),'height','MOLA remains accessible without simulated light');
    assert($('#mars-relief').hidden);
    $('#mars-viking').onclick();assert.equal(marsLayer(),'viking');
    flags.model=true;
    go(0);tick(anim.start+anim.ms+1);updateHud(0);
    assert(!focus&&$('#mars-maps').hidden);
  }
  // A layer is a display choice. It must not cancel a pending turn and
  // leave the altimeter under a different feature's name.
  location.hash='#visit=olympus-mons&map=height';restore();updateHud(0);
  for(const [id,layer] of [['valles-marineris','relief'],['olympus-mons','viking'],['hellas-planitia','height']]){
    openVisit(id);
    const turn=anim;
    tick(turn.start+turn.ms*.16);
    $('#mars-'+layer).onclick();
    assert(anim===turn,'keep the camera moving while switching to '+layer);
    tick(turn.start+turn.ms+1);updateHud(0);
    assert.equal(visit.body,id);
    assert.equal(marsLayer(),layer);
    vector(getCam().back,surfaceNormal(marsFrame(visit.time),marsSite(id)),'finish the selected turn on '+layer);
  }
  for(const id of ['earth','moon','change-4']){
    resetFlight(2);
    state={...baseState(),...openingPose,orbit:1.9};
    const origin=journeyEye(),direction=getCam().back;
    if(id==='earth')$('#earth-open').onclick();
    else selectObject(byId(id),true);
    assert(anim?.solarRoute&&!journey.active,'a direct approach uses the same solar route · '+id);
    const {start,ms,solarRoute}=anim;
    tick(start);vector(journeyEye(),origin,'preserve position at express departure');
    vector(getCam().back,direction,'preserve direction at express departure');
    tick(start+solarRoute.solar.t);
    close(fieldRadius(),scales[0],'pass the planetary orbits');
    tick(start+ms+1);
    assert(!anim&&visitHost()===earth&&visit.body===id);
    vector(mul(getCam().target,fieldRadius()),worldPosition(earth),'direct visit target');
    assert.equal(visit.leg,lunarLeg(id));
    if(id!=='earth')vector(getCam().back,surfaceNormal(lunarFrame(visit.time),siteById(id)),'express lunar arrival');
  }
  resetFlight(2);selectObject(earth,true);
  tick(anim.start+anim.ms*.5);
  const manual=journeyEye();
  beginFlight();tick(last+100);
  assert(!anim&&!journey.active);
  vector(journeyEye(),manual,'take control in a direct Earth approach');
  listeners.motion({matches:true});
  console.log('Earth flight, day and night maps, lunar approach and reverse seek checks passed.');
  {
    for(const [q,id] of [['satellites','satellites'],['Satellite','satellites'],['Low Earth orbit','satellites'],
      ['Space station','satellites'],['ISS','iss'],['International Space Station','iss'],
      ['Tianhe','tiangong'],['48274','tiangong'],['HST','hubble'],['Landsat 9','landsat-9'],
      ['\u56fd\u9645\u7a7a\u95f4\u7ad9','iss'],['\u5929\u5bab\u7a7a\u95f4\u7ad9','tiangong'],
      ['\u54c8\u52c3\u7a7a\u95f4\u671b\u8fdc\u955c','hubble'],['\u4eba\u9020\u536b\u661f','satellites']]){
      resetFlight(2);search.value=q;listMatches();
      assert.equal(results[0]?.id,id,'search for '+q);
      selectObject(results[0],true);
      tick(last+1);updateHud(0);
      assert(visitHost()===earth&&visit.body===id,'reduced motion opens the requested spacecraft directly · '+id);
      assert(!visit.playing&&!$('#orbit-fleet').hidden&&!$('#orbit-track').hidden);
    }
    search.value='\u536b\u661f';listMatches();
    assert(results[0]===orbitGroup&&orbiters.every(o=>results.includes(o)),'search for all satellites');
    listeners.motion({matches:false});
    resetFlight(2);selectObject(byId('tiangong'),true);
    assert(anim?.solarRoute,'spacecraft flight passes the planetary system');
    tick(anim.start+anim.ms+1);
    assert(visitHost()===earth&&anim,'approach continues inward from Earth');
    tick(anim.start+anim.ms+1);updateHud(0);
    assert(visit.body==='tiangong'&&visit.playing,'arrive in a moving chase view');
    search.value='';listMatches();
    assert.equal($('#solar-picker').choice,orbiter('tiangong'),'highlight the followed station among the solar destinations');
    assert.deepEqual(results.slice(0,4),orbiters,'suggest spacecraft at the top of Explore in orbit');
    assert(visit.playing,'browsing destinations keeps the orbit running');
    closeSearch();
    $('#model').onchange({target:{checked:false}});updateHud(0);
    assert(visit.playing&&$('#orbit-dawn').hidden,'keep the derived marker moving when hiding the model');
    $('#model').onchange({target:{checked:true}});updateHud(0);
    assert(visit.playing&&!$('#orbit-dawn').hidden);
    const start=visit.leo.ms;
    advanceVisit(2);
    assert.equal(visit.leo.ms,start+2000*visit.leo.rate,'speed scales elapsed seconds');
    const plus=$('#plus');
    plus.setPointerCapture=()=>{};
    plus.onpointerdown({button:0,pointerId:331});
    plus.onpointerup({type:'pointerup',pointerId:331});
    assert(visit.playing&&pendingZoom<0,'zoom does not pause a spacecraft while it moves');
    $('#spin').onclick();
    assert(visit.playing&&spinning,'turn the hull independently of orbital time');
    $('#spin').onclick();
    assert(visit.playing&&!spinning,'stop turning without stopping time');
    $('#inward').onclick();
    assert(visit.playing&&cruise===-1,'keep orbital time during a hands-free close-up');
    $('#inward').onclick();
    assert(visit.playing&&!cruise);
    $('#orbit-play').onclick();
    const paused=visit.leo.ms;
    $('#spin').onclick();$('#spin').onclick();
    assert(!visit.playing,'inspecting a frozen orbit leaves the selected instant intact');
    openVisit('iss');tick(anim.start+anim.ms+1);updateHud(0);
    assert(!visit.playing&&visit.leo.ms===paused,'a paused clock stays put between spacecraft');
    $('#orbit-phase').oninput({target:{value:'2500'}});updateHud(0);
    assert.equal(visit.leo.ms,Date.parse('2026-12-29T18:00:00Z'));
    assert($('#orbit-clock').textContent.includes('18:00:00'),'UTC scrubber');
    assert($('#metric').innerHTML.includes('435 km'),'changing altitude on the HUD');
    $('#orbit-speed').onclick();
    const rate=visit.leo.rate;
    assert.notEqual(rate,180,'change speed independently of the local camera');
    const saved=visitHash();
    location.hash='#visit=iss'+saved;restore();updateHud(0);
    assert.equal(visit.leo.rate,rate);
    assert.equal(visit.leo.ms,Date.parse('2026-12-29T18:00:00Z'));
    assert(!visit.playing&&visit.body==='iss','restore a dated view at rest');
    assert(!$('#orbit-fleet').hidden);
    assert.equal(typeof orbitTrail,'function','map the preceding orbit of each spacecraft');
    for(const o of orbiters){
      const ms=visit.leo.ms;
      for(const t of [ms,ms+2500,ms-5000,ms+43200000]){
        const trail=orbitTrail(o,t);
        assert(trail.length>=150,'resolve the limb crossing');
        assert(hypot(...add(trail.at(-1),orbitSample(o,t).xyz,-1))<.01,'trail meets the marker after a seek');
        const start=orbitSample(o,t-o.data.period*1000);
        assert(hypot(...add(trail[0],start.xyz,-1))<.01,'one orbit without an invented closing segment');
      }
    }
    location.hash='#visit=satellites&play=0';restore();updateHud(0);frameAtlas();
    const overlay=orbitLayout(getCam());
    assert.equal(overlay.bodies.length,4,'all four are above the apparent limb on arrival');
    assert.equal(typeof $('#orbit-map-toggle').onclick,'function','optional ground track map');
    assert($('#orbit-map').hidden,'start with the full view of Earth');
    $('#orbit-map-toggle').onclick();updateHud(0);
    assert(!$('#orbit-map').hidden&&visitHash().includes('&track=1'));
    assert.equal(typeof orbitMapFrame,'function','reserve space for the map when following a spacecraft');
    const original=[W,H];
    for(const [w,h] of [[320,568],[375,667],[390,844],[428,926],[568,320],[667,375],[844,390],
      [608,720],[720,960],[768,1024],[917,1056],[960,575],[1080,720],[1280,720],[1440,900]]){
      W=w;H=h;frameAtlas();
      const {box}=orbitMapFrame(w,h);
      const dx=max(0,box.l-CX,CX-box.r),dy=max(0,box.t-CY,CY-box.b);
      assert(hypot(dx,dy)>.96*R,'the ground map clears the hull at '+w+' × '+h);
      assert(R>=41&&box.l>=0&&box.r<w&&box.t>=0&&box.b<h-(h<=540?114:140),'use the visible region at '+w+' × '+h);
    }
    [W,H]=original;frameAtlas();
    const time=visit.leo.ms;
    for(const o of orbiters){
      // At these times the shortest camera turn changes sign while the
      // spacecraft is still moving. Keep following the initially chosen arc.
      for(const [rate,hm] of [[180,['14:00','16:12','15:30','14:24']],
        [600,['12:24','14:36','12:18','14:18']]]){
        const t=Date.parse('2026-12-29T'+hm[orbiters.indexOf(o)]+':00Z');
        const cam=getCam(),center={x:640,y:330,size:186};
        const az=orbitPasses(o).az,bearing=az-(az>0?.49:-.49);
        for(const reverse of [false,true]){
          const transport={};
          let previous;
          for(let step=0;step<=116;step++){
            const p=orbitSample(o,t+1000*rate*step/60);
            const fraction=smooth(step/116);
            const g=orbitGeometry(cam,center,p,reverse?1-fraction:fraction,bearing,transport);
            if(previous)for(const axis of ['right','up','back'])
              assert(dot(previous[axis],g[axis])>cos(12*RAD),'smooth moving camera · '+[o.id,rate,reverse,step]);
            previous=g;
          }
        }
      }
      const paths=groundTrack(o,time);
      const end=paths.at(-1).at(-1),p=orbitSample(o,time);
      close(end.x,.5+p.lon/360,'correct ground longitude');
      close(end.y,.5-p.lat/180,'north at the top');
      assert(paths.length>1,'split a revolution at the date line');
      for(const part of paths){
        for(let i=1;i<part.length;i++){
          const {x,y}=part[i];
          assert(x>=0&&x<=1&&y>=0&&y<=1,'point is inside the world map');
          assert(abs(x-part[i-1].x)<.1,'no connector across the date line');
        }
      }
      const old=orbitSample(o,time-1000*o.data.period);
      close(paths[0][0].x,.5+old.lon/360,'the previous ground point uses its own sidereal time');
    }
    const sunFrame=orbitFrame(time);
    for(const u of [0,.17,.51,.99]){
      const n=surfaceNormal(sunFrame,{lon:u*360-180,lat:terminatorLatitude(sunFrame,u)/RAD});
      assert(abs(dot(n,sunFrame.sun))<1e-6,'the map terminator agrees with the globe');
    }
    location.hash='#visit=tiangong'+visitHash();restore();updateHud(0);
    assert(!$('#orbit-map').hidden&&visit.body==='tiangong','restore a selected vehicle with the map open');
    openVisit('satellites');tick(anim.start+anim.ms+1);updateHud(0);
    assert(!$('#orbit-map').hidden&&visit.leo.ms===time,'keep map and UTC on the return to orbit');
    $('#orbit-map-toggle').onclick();updateHud(0);
    assert($('#orbit-map').hidden&&!visitHash().includes('&track='));
    assert.equal(typeof craftMesh,'function','an inspectable 3D model for every orbital destination');
    // Look for disconnected hardware in projection, allowing a few
    // subpixel struts to disappear at this low raster resolution.
    function detachedPixels(mesh,o,index){
      const n=384,rgba=new Uint8ClampedArray(n*n*4),z=new Float32Array(n*n);
      const basis=craftBasis(o,TAU*index/8,sin(2.6*index)*.48);
      rasterCraft(mesh,basis,norm([-.3,.4,1]),1,n,rgba,z);
      const queue=new Int32Array(n*n),steps=[1,n,n-1,n+1,-1,-n,-n+1,-n-1];
      let total=0,largest=0;
      for(let i=3;i<rgba.length;i+=4)if(rgba[i]){
        let tail=0;
        rgba[i]=0;queue[tail++]=i;
        for(let head=0;head<tail;head++)for(const d of steps){
          const j=queue[head]+4*d;
          if(rgba[j]){rgba[j]=0;queue[tail++]=j}
        }
        total+=tail;largest=max(largest,tail);
      }
      return total-largest;
    }
    for(const o of orbiters){
      const mesh=craftMesh(o);
      for(const index of [0,1,2,5,6])assert(detachedPixels(mesh,o,index)<60,
        o.id+' · no visibly detached panels or lids from angle '+index);
      assert(mesh.vertices.length>0&&mesh.vertices.length%36===0);
      assert(mesh.pivot?.every(Number.isFinite)&&hypot(...mesh.pivot)<1,'a point inside the spacecraft for close inspection');
      if(o.id==='iss'){
        // Count one outward normal per inclined pane and the nadir disk.
        const normals=new Set();
        for(let i=0;i<mesh.vertices.length;i+=12)if(mesh.vertices[i+11]===6&&mesh.vertices[i+5]<-.5)
          normals.add(mesh.vertices.slice(i+3,i+6).join(','));
        assert.equal(normals.size,7,'the Cupola has a nadir and six side windows');
      }
      for(const yaw of [0,.8,PI,4.1]){
        const angle=craftBasis(o,yaw,.3),p=mesh.pivot;
        const {x,y}=craftOffset(mesh,angle,3.25);
        const scale=.97/(1-.19*dot(angle.back,p));
        close(scale*dot(p,angle.right)+x,0,'keep the payload in frame when zooming');
        close(-scale*dot(p,angle.up)+y,0,'rotate close to the instrument');
        const wide=craftOffset(mesh,angle,1);
        assert(hypot(wide.x,wide.y)<1e-6,'the whole span is centered on arrival');
      }
      const spans=[0,0,0],cells=[false,false];
      for(let j=0;j<mesh.vertices.length;j+=12){
        const v=mesh.vertices.subarray(j,j+12);
        assert(v.every(Number.isFinite));
        assert(hypot(...v.slice(0,3))<=1.00001,'fit every appendage inside the inspection radius');
        assert(abs(hypot(...v.slice(3,6))-1)<.0001,'unit shading normal on '+o.id);
        for(let i=0;i<3;i++)spans[i]=max(spans[i],abs(v[i]));
        if(v[11]===3||v[11]===4)cells[Number(v[0]>0)]=true;
      }
      assert(spans.every(x=>x>.05),'model has physical depth on '+o.id);
      assert(cells[0]||cells[1],'includes solar cells on '+o.id);
      if(o.id!=='landsat-9')assert(cells.every(Boolean),'paired solar groups');
      const front=craftBasis(o,0,0),turn=craftBasis(o,PI/2,0);
      assert(dot(front.back,turn.back)<.7,'drag rotates the hull in 3D');
      assert(abs(dot(front.up,front.right))<1e-6);
      assert.equal(typeof rasterCraft,'function','render even when WebGL is disabled');
      const pixels=new Uint8ClampedArray(200*200*4),depth=new Float32Array(200*200);
      const light=norm([-.28,.44,1]);
      rasterCraft(mesh,front,light,1,200,pixels,depth);
      const count=pixels.filter((v,j)=>j%4===3&&v>0).length;
      assert(count>1200&&count<30000,'recognizable silhouette on a small screen · '+o.id);
      const day=pixels.slice(),sum=pixels.reduce((a,x)=>a+x,0);
      rasterCraft(mesh,front,light,0,200,pixels,depth);
      assert(pixels.reduce((a,x)=>a+x,0)<sum,'shade the body inside the shadow');
      rasterCraft(mesh,turn,light,1,200,pixels,depth);
      assert(pixels.filter((x,i)=>x!==day[i]).length>4000,'inspection changes the image');
    }
    assert.equal(craftSunlight([6800,0,0],[1,0,0]),1,'station on the day side');
    assert.equal(craftSunlight([-6800,0,0],[1,0,0]),0,'Earth blocks the Sun');
    assert.equal(craftSunlight([-500,6700,0],[1,0,0]),1,'direct sunlight above the limb');
    assert(overlay.bodies.every(b=>b.p.x>0&&b.p.x<W&&b.p.y>0&&b.p.y<H));
    const spot=overlay.bodies.find(b=>b.o.id==='tiangong').p;
    const dims=[W,H];
    for(const [w,h] of [[600,920],[720,960],[768,1024],[820,1180],[1024,820],[920,730]]){
      W=w;H=h;frameAtlas();
      const disk=orbitLayout(getCam()).g.planet;
      assert(disk.x+disk.size*1.12<w-65,'tracks clear the zoom controls on '+w+' × '+h);
    }
    [W,H]=dims;frameAtlas();
    // 10 s brackets computed in the independent SGP4 run for a cylindrical
    // Earth shadow, using a low-precision solar vector and a 6,371 km Earth.
    for(const [id,utc] of [['iss','23:29:50'],['tiangong','00:08:30'],['hubble','23:44:40'],['landsat-9','23:45:10']]){
      location.hash='#visit='+id+'&play=0';restore();updateHud(0);
      const end=Date.parse('2026-12-'+(utc.startsWith('00')?'30':'29')+'T'+utc+'Z');
      assert.equal(typeof $('#orbit-dawn').onclick,'function','seek orbital sunrise');
      $('#orbit-dawn').onclick();updateHud(0);
      assert(!visit.playing&&abs(visit.leo.ms-end)<12000,'rise in the correct 10 s interval on '+id);
      const layout=orbitLayout(getCam());
      const sun=orbitSunPoint(layout.g,layout.view);
      const {x,y,size}=layout.g.planet;
      assert(sun&&abs(hypot(sun.x-x,sun.y-y)/size-1)<.05,'Sun on apparent limb');
      assert(sun.x>0&&sun.x<W&&sun.y>0&&sun.y<H,'rise within the frame');
      for(const [w,h] of [[390,844],[414,900],[768,1024],[1280,720]]){
        W=w;H=h;frameAtlas();
        const {g,view}=orbitLayout(getCam()),glint=orbitSunPoint(g,view);
        assert(glint.x>22&&glint.x<w-22,'keep the sunrise clear of the viewport edge on '+w+' · '+id);
      }
      const dawn=visit.leo.ms;
      visit.ground=true;
      for(const [w,h] of [[1024,768],[1280,720],[844,390],[320,568]]){
        W=w;H=h;frameAtlas();
        const box=orbitMapFrame(w,h).box;
        for(const ms of orbitPasses(byId(id)).rises){
          visit.leo.ms=ms;
          const {g,view}=orbitLayout(getCam()),{x,y}=orbitSunPoint(g,view);
          const pad=min(18,.16*R);
          assert(x>box.r+pad||x<box.l-pad||y>box.b+pad||y<box.t-pad,
            'map clears the sunrise on '+w+' × '+h+' · '+id);
        }
      }
      visit.ground=false;visit.leo.ms=dawn;
      [W,H]=dims;frameAtlas();
      const light=ms=>craftSunlight(orbitSample(byId(id),ms).xyz,orbitFrame(ms).sun);
      assert(light(end-60e3)===0&&light(end+60e3)===1,'crossing goes from shade to sunlight');
    }
    hot=overlay.bodies;
    assert.equal(pick(spot.x,spot.y).id,'tiangong','spacecraft targets survive Earth hit testing');
    location.hash='#visit=satellites&play=0';restore();updateHud(0);
    showHover(byId('iss'));
    assert(!$('#tooltip').hidden,'show the target name and period in the wide view');
    location.hash='#visit=iss'+saved;restore();updateHud(0);
    showHover(byId('iss'));
    assert($('#tooltip').hidden,'do not cover a followed model with a duplicate label');
    showHover(null);
    $('#outward').onclick();tick(anim.start+anim.ms+1);
    assert(visit.body==='satellites'&&!cruise,'Fly out returns to the spacecraft constellation');
    openVisit('iss');tick(anim.start+anim.ms+1);
    openVisit('satellites');tick(anim.start+anim.ms+1);updateHud(0);
    assert.equal(visit.leo.ms,Date.parse('2026-12-29T18:00:00Z'),'pull out on the same orbit');
    $('#orbit-phase').oninput({target:{value:'9999'}});
    $('#orbit-play').onclick();advanceVisit(15);
    assert(!visit.playing&&visit.leo.ms===Date.parse('2026-12-30T12:00:00Z'),'stop at the replay boundary');
    $('#orbit-play').onclick();advanceVisit(1);
    assert(visit.playing&&visit.leo.ms===Date.parse('2026-12-29T12:00:00Z')+1000*rate);
    openVisit('earth');tick(anim.start+anim.ms+1);updateHud(0);
    assert($('#orbit-fleet').hidden&&!$('#earth-layers').hidden&&!visit.playing);
    assert.equal($('#orbit-phase')['aria-label'],'Solar day','restore the original Earth clock');
    search.value='';listMatches();
    assert.deepEqual(results.slice(0,2),[moon,orbitGroup],'suggest both natural and artificial satellites on Earth');
    closeSearch();
    const view=earthView(getCam(),earthDays());
    openVisit('satellites');tick(anim.start);frameAtlas();
    const depart=orbitLayout(getCam());
    vector(depart.view.front,view.front,'zero meridian stays put at Earth departure');
    vector(depart.view.sun,view.sun,'the day boundary does not jump at departure');
    assert(depart.wide<.001,'fade in the orbits as the Moon leaves');
    tick(anim.start+anim.ms+1);updateHud(0);
    const clockBefore=visit.leo.ms;
    openVisit('iss');last=anim.start;tick(anim.start+anim.ms*.35);
    assert(visit.leo.ms>clockBefore,'time keeps running during a moving approach');
    tick(anim.start+anim.ms+1);
    openVisit('earth');
    assert(visit.body==='satellites'&&anim.nextVisit==='earth','retreat through the moving tracks before Earth');
    tick(anim.start+anim.ms+1);
    tick(anim.start+anim.ms+1);frameAtlas();
    assert(visit.body==='earth'&&!visit.leo);
    vector(earthView(getCam(),earthDays()).front,view.front,'return to the same model day');
    location.hash='#visit=earth';restore();frameAtlas();updateHud(0);
    const planet={x:CX,y:CY,size:.60*R};
    assert.equal(typeof earthISS,'function','an ISS marker belongs to the normal Earth globe');
    const station=earthISS(getCam(),planet);
    assert(station?.o===orbiter('iss')&&station.ms===orbitStart,'the model solar day previews the start of the replay');
    assert(station.p.visible&&station.p.x>CX+.94*planet.size&&station.p.y>CY+.24*planet.size,
      'the initial ISS is just beyond the lower right limb on the default Earth');
    setEarthTime(1/1440);
    const nextMinute=earthISS(getCam(),planet);
    assert.equal(nextMinute.ms,orbitStart+60000);
    assert(hypot(nextMinute.p.x-station.p.x,nextMinute.p.y-station.p.y)>planet.size*.04,'scrub the ISS with the day');
    const places=new Set(),[bodyPainter,lunarPainter]=[window.drawBody,window.drawMoon];
    window.drawBody=window.drawMoon=()=>{};
    placeTags(0,getCam(),null,places);
    window.drawBody=bodyPainter;window.drawMoon=lunarPainter;
    assert(places.has('iss')&&places.has('moon'),'ISS and Moon both visible on Earth');
    assert.equal(pick(nextMinute.p.x,nextMinute.p.y)?.id,'iss','pick the station itself over Earth');
    visit.map='surface';assert(!earthISS(getCam(),planet),'leave the measured surface map clear');
    visit.map='globe';visit.orbitClock=true;assert(!earthISS(getCam(),planet),'do not mix the ISS into the lunar month');
    visit.orbitClock=false;
    tagNode(orbiter('iss')).onclick();
    assert(visit.body==='satellites'&&anim.nextVisit==='iss','approach the ISS from the ordinary globe');
    assert.equal(visit.leo.ms,nextMinute.ms,'transfer the same instant into the full Earth orbit view');
    tick(anim.start);frameAtlas();
    const handoff=orbitLayout(getCam()).bodies.find(b=>b.o.id==='iss');
    assert(handoff&&hypot(handoff.p.x-nextMinute.p.x,handoff.p.y-nextMinute.p.y)<.01,
      'the ISS stays attached to its geographic position through the camera handoff');
    tick(anim.start+anim.ms+1);tick(anim.start+anim.ms+1);updateHud(0);
    assert(visit.body==='iss'&&visit.playing,'finish the direct station approach in motion');
    location.hash='#visit=tiangong&utc=2011-01-01&rate=NaN';restore();updateHud(0);
    assert(visit.leo.ms>Date.parse('2026-12-29T12:00:00Z')&&visit.leo.rate===180);
    listeners.motion({matches:true});
  }
  for(const start of [0,2,3,6]){
    resetFlight(start);
    state={yaw:6.41,pitch:-.19,orbit:start===2?-2.85:0,zoom:1.03,shift:[.13,-.12,.06]};
    const before=journeyEye(),back=getCam().back;
    startJourney();
    assert(journey.active&&journey.paused,'reduced motion starts in step mode');
    vector(journeyEye(),before,'no jump at departure');
    vector(getCam().back,back,'no rotation at departure');
    const samples=[];
    for(let i=0;i<=1100;i++){
      const t=journey.duration*i/1100;
      const r=journeyPose(t),pos=journeyEye(),view=getCam().back;
      assert(r>0&&pos.every(Number.isFinite));
      close(fieldRadius()/r,1,'sample radius');
      if(i){
        const prev=samples[i-1];
        const step=hypot(...add(pos,prev.pos,-1))/max(prev.r,r);
        assert(step<1.6,'bounded physical step at '+t+' s: '+step);
        assert(dot(view,prev.view)>.995,'bounded angular step');
      }
      samples.push({pos,view,r,t});
    }
    assert(m31.active&&m31World().type==='ringed');
    close(fieldRadius(),m31Limit(),'planet arrival');
    for(const sample of samples.reverse()){
      journeyPose(sample.t);
      vector(journeyEye(),sample.pos,'reversible camera');
      vector(getCam().back,sample.view,'reversible orientation');
    }
    paintJourney(0);
    seekChapter(1);assert(journey.time>0);
    const paused=journey.time;advanceJourney(.08);
    close(journey.time,paused,'paused playhead');
    seekChapter(-1);close(journey.time,0,'previous chapter');
    paintJourney(journey.disk.t);
    assert(m31.active&&m31.source===M31_ANCHOR);
    close(fieldRadius(),M31_DISK,'guided disk');
    toggleJourney();advanceJourney(.08);assert(journey.time>journey.disk.t);
    suspendFlight();assert(journey.paused);
    const heldPos=journeyEye();
    key('keydown','Escape');
    assert(!journey.active&&m31.active);
    vector(journeyEye(),heldPos,'take over in place');
  }
  resetFlight(2);flags.model=false;
  startJourney();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&!flags.model&&m31.active&&!m31World());
  assert.equal(journey.chapter.key,'source','no simulated stop when models are off');
  close(fieldRadius(),7,'catalog source arrival');
  resetFlight(2);flags.model=true;
  startJourney();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&m31World().type==='ringed');
  const landing=m31Hash();
  location.hash='#'+landing;restore();
  assert.equal(m31Hash(),landing,'guided landing deep link');
  {
    location.hash='#visit=earth';restore();updateHud(active());
    assert(!$('#earth-layers').hidden&&!$('#earth-rate').hidden);
    assert.equal($('#orbit-phase')['aria-label'],'Solar day');
    assert.equal($('#orbit-play')['aria-label'],'Play day');
    assert.equal(earthLayer(),'globe');
    const scrubEarth=n=>$('#orbit-phase').oninput({target:{value:String(n)}});
    scrubEarth(5000);updateHud(active());
    close(earthDays(),.5,'Earth time is in days');
    assert.equal($('#orbit-clock').textContent,'12.0 h');
    $('#earth-lights').onclick();updateHud(active());
    assert.equal(earthLayer(),'lights');
    assert.equal($('#earth-lights')['aria-pressed'],'true');
    location.hash='#visit=earth'+visitHash();restore();updateHud(active());
    close(earthDays(),.5,'share the time of day',.000002);
    assert.equal(earthLayer(),'lights','share the night map');
    scrubEarth(10000);updateHud(active());
    assert.equal($('#orbit-phase').value,10000,'the end of the day remains selectable');
    $('#earth-rate').onclick();updateHud(active());
    assert.equal($('#orbit-phase')['aria-label'],'Orbital phase');
    scrubEarth(9999);visit.playing=true;
    const start=earthDays();
    advanceVisit(.2);
    close(earthDays()-start,moon.period*.2/24,'continuous rotation through lunar orbit wrap');
    $('#earth-rate').onclick();updateHud(active());
    const resumed=earthDays();
    visit.playing=true;advanceVisit(6);
    close(earthDays()-resumed,.2,'one Earth day in thirty seconds');
    const before=earthDays();
    openVisit('moon');tick(last+30);updateHud(active());
    assert($('#earth-layers').hidden&&$('#earth-rate').hidden);
    openVisit('earth');tick(last+30);updateHud(active());
    close(earthDays(),before,'return from Moon preserves subsolar longitude');
    assert.equal(earthLayer(),'lights','keep the chosen layer across a lunar visit');
    $('#earth-globe').onclick();flags.model=false;updateHud(active());
    assert.equal(earthLayer(),'surface','observations remain accessible without simulated layers');
    assert($('#earth-globe').hidden&&$('#orbit-track').hidden);
    flags.model=true;updateHud(active());
    assert.equal(earthLayer(),'globe');
    location.hash='#visit=earth&map=unknown&lap=-2&clock=unknown';restore();
    assert.equal(earthLayer(),'globe');assert.equal(earthDays(),0);
    assert(!visit.orbitClock);
  }
  location.hash='#visit=moon';restore();
  assert(!m31.active&&focus===byId('earth')&&visit.body==='moon','Moon deep link');
  updateHud(active());
  assert.equal($('#current').textContent,'Moon');
  assert($('#english').textContent.includes('SIMULATED'),'mark the illustrative lighting');
  assert.equal($('#english')['data-evidence'],'true','keep the evidence label on short screens');
  for(const id of ['apollo-11','change-4','change-6','blue-ghost']){
    location.hash='#visit='+id;restore();updateHud(active());
    assert(visitHost()===earth&&visit.body===id&&$('#current').textContent===byId(id).name);
    assert(!$('#lunar-sites').hidden,'the site picker is visible on the Moon');
    const ray=()=>surfaceNormal(lunarFrame(visit.time),byId(id));
    vector(getCam().back,ray(),'a lunar site link points at the chosen location');
    // Exercise the actual pixel and marker paths together after a texture
    // has arrived. Geometry-only checks miss errors in the overlay.
    {
      const saved={...lunarMaps},oldRadius=R;
      const marker=[],oldArc=pen.arc;
      R=84;
      const n=lunarTextureSize(48);
      Object.assign(lunarMaps,{requested:true,canvas:{width:n},ctx:{putImageData(){}},
        color:new Uint8Array(2048*1024*4).fill(190),image:{data:new Uint8Array(n*n*4)}});
      pen.drawImage=()=>{};
      pen.arc=(x,y,r)=>marker.push([x,y,r]);
      drawMoon(getCam(),{x:67,y:82,size:48},lunarFrame(visit.time));
      assert.equal(lunarMaps.image.data[4*(n*n/2+n/2)+3],255,'opaque lunar surface');
      assert.equal(marker.length,3,'outline and center point · '+id);
      vector(marker[2],[67,82,1.8],'actual landing marker is centered');
      pen.arc=oldArc;delete pen.drawImage;R=oldRadius;
      for(const key of Object.keys(lunarMaps))delete lunarMaps[key];
      Object.assign(lunarMaps,saved);
    }
    visit.playing=true;advanceVisit(3);
    vector(getCam().back,ray(),'site tracking follows the rotating Moon');
    $('#orbit-phase').oninput({target:{value:'0'}});
    close(visit.time,0,'allow midnight-side views');
    assert(visitHash().includes('phase=0'),'retain an explicit zero phase instead of default daylight');
    location.hash='#visit='+id+visitHash();restore();
    vector(getCam().back,ray(),'restore the lunar surface direction');
    close(visit.time,0,'reload the requested phase');
  }
  location.hash='#visit=moon';restore();updateHud(active());
  visit.playing=true;advanceVisit(1);
  assert(visit.time>0,'orbit control moves the Moon');
  const snapshot=visitHash();
  const t=visit.time;
  location.hash='#visit=moon'+snapshot;restore();
  close(visit.time,t,'lunar share URL',1e-6);
  assert(!visit.playing,'a saved phase opens paused');
  for(const id of ['moon','change-4','proxima-b','alpha-centauri-ab','sirius-b','sgr-a','m87-star']){
    location.hash='#visit='+id;restore();frameAtlas();
    const host=focus,span=fieldRadius(),original=R;
    assert(flyDistance(-.51));frameAtlas();
    assert(visitHost()===host&&R>original*1.5,'move toward the chosen body · '+id);
    close(fieldRadius(),span,'local magnification never changes the physical ruler');
    const enlarged=R;
    location.hash='#visit='+id+visitHash();restore();frameAtlas();
    close(R,enlarged,'restore magnification',.00001);
    assert(flyDistance(-12));frameAtlas();
    assert(!flyDistance(-.1)&&R<original*4,'bound the detail zoom');
    flyDistance(Math.log(visit.mag));frameAtlas();
    close(R,original,'retrace the local approach',1e-5);
    assert(flyDistance(.21));
    assert(fieldRadius()>span,'zoom out again to rejoin atlas navigation');
  }
  location.hash='#visit=moon&mag=Infinity';restore();assert.equal(visit.mag,1);
  {
    // Motion uses an interactive sample count. The settled frame must
    // redraw even when no other camera or hover state changes.
    location.hash='#visit=change-4&mag=3.25';restore();
    pointers.set(714,{x:100,y:100});dirty=false;
    canvas.onpointerup({pointerId:714,type:'pointerup'});
    assert(dirty,'restore full surface detail after a drag');
    held.add('arrowleft');dirty=false;
    listeners.keyup({key:'ArrowLeft',shiftKey:false});
    assert(dirty,'restore full rendering on key release');
    displayFlight(-1);dirty=false;
    assert(!flyDistance(-.1)&&dirty&&!cruise,'redraw when the camera reaches maximum magnification');
    const full=lunarTextureSize(645);
    assert(full>=1290,'a settled zoom retains the grid detail');
    displayFlight(-1);
    assert(lunarTextureSize(525)===lunarTextureSize(645)&&lunarTextureSize(645)<=616,
      'avoid repeated high-resolution rendering during continuous zoom');
    haltFlight();pendingZoom=-.1;
    assert(lunarTextureSize(645)<full,'wheel zoom also uses interactive resolution');
    pendingZoom=0;
    $('#orbit-phase').onpointerdown();
    assert(lunarTextureSize(645)<full,'prioritize input when scrubbing');
    dirty=false;$('#orbit-phase').onpointerup();
    assert(dirty&&lunarTextureSize(645)===full,'a released time slider restores full resolution');
  }
  for(const [id,to] of [['earth','moon'],['sirius','sirius-b'],['alpha-centauri','alpha-centauri-c'],
    ['alpha-centauri-c','proxima'],['proxima','proxima-b']]){
    location.hash='#visit='+id;restore();updateHud(active());
    assert.equal($('#inward')['aria-label'],'Approach '+byId(to).name,'distinguish a flight from a sky label');
    $('#inward').onclick();tick(last+10);
    assert.equal(visit.body,to,'use the next local destination from '+id);
    assert(!cruise&&visitHost(),'finish on the selected local subject');
  }
  location.hash='#visit=moon';restore();frameAtlas();
  const phaseInput=$('#orbit-phase');
  phaseInput.value='10000';
  phaseInput.oninput({target:phaseInput});
  assert.equal(visit.time,1,'the right edge of the slider is one full orbit');
  location.hash='#visit=moon'+visitHash();restore();
  assert.equal(visit.time,1,'share the far end of the slider');
  const arrow={key:'ArrowLeft',target:phaseInput,preventDefault(){assert.fail('leave slider keys to the input')}};
  listeners.keydown(arrow);
  listeners.keydown({...arrow,target:$('#ring-range')});
  assert(!held.size,'moving a local phase slider does not steer the camera');
  visit.time=t;
  selectObject(moon);
  assert(!detail.hidden&&detail.innerHTML.includes('384,400 km'),'lunar distance in the detail panel');
  dismiss();
  $('#back').onclick();tick(last+40);
  assert(!focus&&abs(getCam().back[1])>.46,'show distinct solar orbits on return from the Moon');
  openVisit('earth');tick(last+30);
  assert.equal(visit.body,'earth');
  selectObject(earth);
  assert(!detail.hidden&&detail.innerHTML.includes('Moon'),'companion action on Earth');
  go(0);tick(last+30);
  assert(!focus&&!visitHost(),'back to Solar System');
  {
    const oldSize=[W,H],draw=window.drawBody;
    let disk;
    window.drawBody=(pen,id,x,y,radius)=>{if(id===focus?.id)disk=radius};
    for(const [w,h] of [[1280,720],[390,844],[360,640],[320,568],[667,375]]){
      W=w;H=h;
      for(const item of bodies.filter(illustratedBody)){
        const radii=[1,1.7,3.25].map(mag=>{
          location.hash='#visit='+item.id+'&mag='+mag;restore();frameAtlas();
          disk=null;placeTags(0,getCam(),null,new Set());
          assert(disk>0,'render '+item.id+' at '+mag);
          return disk;
        });
        close(radii[1]/radii[0],1.7,'displayed close-up zoom · '+item.id);
        close(radii[2]/radii[0],3.25,'maximum close-up zoom · '+item.id);
      }
      go(0);tick(last+30);frameAtlas();
      const visible=new Set();
      pen.lines=[];
      placeTags(0,getCam(),null,visible);
      assert(visible.has('earth')&&visible.has('moon'),'Earth and Moon both get targets at '+w+' × '+h+' · '+[...visible]);
      assert(visible.has('solar-iss'),'find the ISS next to Earth without opening search at '+w+' × '+h);
      const issLink=labelNodes.get('solar-iss');
      const left=parseFloat(issLink.style.left),top=parseFloat(issLink.style.top);
      assert(left>0&&left+52<w&&top>50&&top<h-90,'ISS fits inside the sky');
      assert(!underFlightCards(left,top),'ISS clears the flight cards');
      for(const id of visible){
        if(id==='solar-iss')continue;
        const label=labelNodes.get(id),x=parseFloat(label.style.left),y=parseFloat(label.style.top);
        const width=pen.measureText(label.textContent).width;
        assert(abs(y-top)>24||x+width+2<=left||x>=left+54,'ISS clears '+id);
        if(id==='earth')assert(hypot(x-left,y-top)<100,'keep the ISS and its host together');
      }
      const point=hot.find(o=>o.o===moon)?.p;
      assert(point&&pick(point.x,point.y)===moon,'pick the Moon independently');
      for(const id of ['earth','moon']){
        const tag=tagNode(byId(id)),left=parseFloat(tag.style.left),y=parseFloat(tag.style.top);
        const right=left+pen.measureText(tag.textContent).width;
        for(const line of pen.lines)for(let i=1;i<line.length;i++){
          const [ax,ay]=line[i-1],[bx,by]=line[i];
          for(let j=0;j<=20;j++){
            const px=lerp(ax,bx,j/20),py=lerp(ay,by,j/20);
            assert(px<left-1||px>right+1||abs(py-y)>7,'keep leaders clear of '+id+' at '+w);
          }
        }
      }
      if(w===1280)assert(bodies.every(o=>visible.has(o.id)),'preserve Sun and planet labels');
      const bearing=state.yaw;
      for(const angle of [80,90,120,180,225,260,320]){
        state.yaw=angle*RAD;
        const rotated=new Set();
        pen.stationLine=null;
        placeTags(0,getCam(),null,rotated);
        assert(rotated.has('solar-iss'),'retain the ISS among crowded labels at '+angle+'° · '+w);
        if(pen.stationLine){
          const [[ax,ay],[bx,by]]=pen.stationLine;
          for(let j=0;j<=30;j++){
            const x=lerp(ax,bx,j/30),y=lerp(ay,by,j/30);
            for(const {o,p} of hot)if(o!==earth)assert(hypot(x-p.x,y-p.y)>p.size,
              'ISS leader avoids '+o.name+' at '+angle+'° · '+w);
            for(const id of rotated)if(id!=='solar-iss'){
              const label=labelNodes.get(id),left=parseFloat(label.style.left);
              assert(abs(y-parseFloat(label.style.top))>8||x<left||x>left+pen.measureText(label.textContent).width,
                'ISS leader clears the '+id+' label');
            }
          }
        }
      }
      state.yaw=bearing;
      flags.names=false;
      const withoutNames=new Set();
      placeTags(0,getCam(),null,withoutNames);
      assert(!withoutNames.has('solar-iss'),'hide the ISS shortcut with the labels');
      flags.names=true;
      issLink.onclick();tick(last+30);updateHud(0);
      assert(visitHost()===earth&&visit.body==='iss','the Solar System ISS tag opens the station');
      go(0);tick(last+30);
    }
    [W,H]=oldSize;frameAtlas();window.drawBody=draw;
    updateHud(active());
    assert(!$('#inward')['aria-label']&&$('#inward').title.includes('Sun'),'clear local flight instructions on exit');
  }
  location.hash='#visit=missing';restore();
  assert(!focus&&level===2,'unknown visits fall back to the atlas');
  location.hash='#v=6,0,0,1,0,0,0&layers=1111';restore();updateHud(active());
  assert.equal($('#english')['data-evidence'],'true','retain simulated web disclosure on short screens');
  assert.equal($('#english').textContent,'SIMULATED WEB');
  for(const id of ['sirius','sirius-b','alpha-centauri','alpha-centauri-a','alpha-centauri-b','alpha-centauri-c']){
    location.hash='#visit='+id;restore();updateHud(active());
    assert.equal(visit.body,id);
    assert($('#english').textContent.includes('SIMULATED'),'multiple star provenance');
    assert.equal($('#english')['data-evidence'],'true','keep simulation notices visible in landscape');
    const host=visitHost();
    assert(host&&host.id===(id.startsWith('sirius')?'sirius':'alpha-centauri'));
    assert($('#current').textContent.length>3);
    vector(mul(getCam().target,fieldRadius()),worldPosition(host),'approach the measured stellar host');
    for(const [width,height] of [[1280,720],[390,844],[320,568],[844,390]]){
      W=width;H=height;frameAtlas();
      const {stars}=binaryLayout(getCam(),host);
      const picked=stars.find(star=>star.o.id===id);
      if(picked){
        close(picked.p.x,CX,'lock to '+id,1e-6);
        close(picked.p.y,CY,'lock to '+id,1e-6);
        assert(picked.p.size>.37*R,'inspect the individual components');
      }else{
        assert.equal(stars.length,id==='sirius'?2:3);
        for(const [i,{p}] of stars.entries()){
          assert(p.x>p.size&&p.x<W-p.size&&abs(p.y-CY)<R-p.size,'keep '+id+' in frame');
          for(const {p:q} of stars.slice(0,i)){
            assert(hypot(p.x-q.x,p.y-q.y)>q.size+p.size+4,'separate stars in '+id);
          }
        }
        for(let n=0;n<200;n++){
          visit.time=n/200;
          const [{p:a},{p:b}]=binaryLayout(getCam(),host).stars;
          assert(hypot(a.x-b.x,a.y-b.y)>a.size+b.size+2,
            'magnified star markers must remain distinct in the default orbital view of '+id);
        }
        visit.time=0;
      }
    }
    flags.model=false;updateHud(active());
    assert(!visitHost()&&$('#visit').hidden,'hide the orbit illustration with models off');
    flags.model=true;go(1);tick(last+10);
    assert(!focus&&!visitHost()&&level===1);
  }
  location.hash='#visit=alpha-centauri-ab';restore();updateHud(active());
  assert(visitHost()===byId('alpha-centauri')&&$('#current').textContent==='Alpha Centauri AB');
  assert(!$('#orbit-note').textContent.includes('gap'),'inner pair does not use the shortened outer gap');
  const ab=binaryLayout(getCam(),focus);
  assert.equal(ab.stars.filter(x=>x.opacity>.01).length,2,'inner pair only');
  const separation=({stars:[{p:a},{p:b}]})=>hypot(a.x-b.x,a.y-b.y);
  location.hash='#visit=alpha-centauri';restore();updateHud(active());
  assert(separation(ab)>1.22*separation(binaryLayout(getCam(),focus)),'magnify the AB orbit');
  for(const id of ['proxima','proxima-b','proxima-d']){
    location.hash='#visit='+id;restore();updateHud(active());
    assert(visitHost()===hostC&&visit.body===id);
    assert($('#english').textContent.includes('SIMULATED')&&$('#orbit-note').textContent.includes('RV'),
      'identify the observation method and surface illustration');
    vector(mul(getCam().target,fieldRadius()),worldPosition(hostC),'anchor at Proxima');
    for(const [w,h] of [[1440,900],[390,844],[320,568],[360,620],[844,390],[667,375],[568,320],[480,360],[419,362]]){
      W=w;H=h;frameAtlas();
      const {bodies}=proximaLayout(getCam());
      if(id==='proxima'){
        assert.equal(bodies.length,3);
        for(const {p} of bodies)assert(p.x>p.size&&p.x<W-p.size&&abs(p.y-CY)<R-p.size);
        for(let j=0;j<80;j++){
          visit.time=j/80;
          const points=proximaLayout(getCam()).bodies;
          const labels=systemLabelBoxes(points,o=>o===hostC?'Proxima':'Proxima '+o.letter);
          for(const {p} of points){
            if(w<=570&&h>540)assert(p.y-p.size>(h<=740?200:220)&&p.y+p.size<h-184,
              'keep moving stars and planets clear of the narrow controls at '+w+' × '+h);
            for(const label of labels){
              const dx=max(0,abs(label.x-p.x)-.5*label.width),dy=max(0,abs(label.y-p.y)-12);
              assert(hypot(dx,dy)>p.size,'a moving label never covers a planet');
            }
          }
        }
        visit.time=0;
      }else{
        const planet=bodies.find(({o})=>o.id===id);
        close(planet.p.x,CX,'planet at center',1e-6);
        close(planet.p.y,CY,'planet at center',1e-6);
        assert(planet.p.size>.49*R);
        if(h<=540)assert(planet.p.x-planet.p.size>=226&&planet.p.x+planet.p.size<=w-54,
          'a settled planet stays between the time and zoom controls at '+w);
        assert(planet.light.light[2]>.3,'land on a lit face');
      }
    }
    visit.time=.99999;visit.playing=true;
    const start=proximaPosition(byId('proxima-d'),proximaDays());
    advanceVisit(.001);
    assert(hypot(...add(start,proximaPosition(byId('proxima-d'),proximaDays()),-1))<.00005,
      'the inner orbit remains continuous when planet b completes a revolution');
    const days=proximaDays();
    location.hash='#visit='+id+visitHash();restore();close(proximaDays(),days,'share both phases',1e-5);
    assert(!visit.playing);
  }
  openVisit('alpha-centauri');tick(last+50);tick(last+50);
  assert.equal(visit.body,'alpha-centauri','return from a planet through Proxima to the triple');
  openVisit('alpha-centauri-c');tick(last+50);openVisit('proxima');tick(last+50);
  assert(visitHost()===hostC&&visit.body==='proxima','approach the real planetary system from component C');
  listeners.motion({matches:false});
  openVisit('proxima-b');tick(anim.start+anim.ms+1);
  openVisit('proxima-d');
  anim.start=-anim.ms*.5;
  const mid=proximaLayout(getCam());
  assert(mid.near<.01&&mid.bodies.every(body=>body.opacity>.95),'pull back to the entire system when switching worlds');
  tick(anim.start+anim.ms+1);
  assert.equal(visit.body,'proxima-d');
  listeners.motion({matches:true});
  selectObject(byId('proxima-b'));
  assert(detail.innerHTML.includes('Proxima')&&!detail.innerHTML.includes('solar distance'));
  go(1);tick(last+50);
  for(const [id,host] of [['sgr-a','galactic-center'],['m87-star','m87']]){
    assert(byId(id)&&byId(id).kind==='Black hole','a separate entry for '+id);
    location.hash='#visit='+id;restore();updateHud(active());
    assert.equal(visitHost().id,host);
    assert.equal($('#current').textContent,byId(id).name);
    assert($('#english').textContent.includes('SIMULATED'));
    vector(mul(getCam().target,fieldRadius()),worldPosition(byId(host)),'lensing anchor');
    const end=state.zoom;
    let lastGain=0;
    for(let j=0;j<=80;j++){
      state.zoom=lerp(1.45,end,j/80);
      const gain=lensVisibility(gravity[visitHost()?.id]);
      assert(gain>=lastGain&&gain-lastGain<.09,'blend from the host galaxy into the black hole continuously');
      lastGain=gain;
    }
    state.zoom=end;
    close(lastGain,1,'show the complete lens on arrival');
    displayFlight(1);setObservation(true);updateHud(active());
    assert(!cruise,'freeze the camera when comparing a static radio image');
    assert(visitHash().includes('&eht=1')&&$('#english').textContent.includes('EHT'),'observed image mode');
    location.hash='#visit='+id+visitHash();restore();assert(visit.observation);
    setObservation(false);assert(!visit.observation);
    location.hash='#visit='+id+'&layers=0111';restore();updateHud(active());
    assert(visit.observation&&$('#english').textContent.includes('EHT'),'show the observation when models are off');
    for(const [w,h] of [[1280,720],[1440,1040],[850,910],[390,844],[320,568],[667,375],[568,320],[480,360]]){
      const box=observationBox(byId(id),w,h,false);
      assert(box.left>=8&&box.left+box.width<=w-8,'EHT links stay on screen');
      assert(box.top>=(h<=540?55:w<=570?195:72),'clear the header');
      assert(box.height>90&&box.top+box.height<=h-(h<=540?120:180),'reserve the complete credit line above the ruler');
      if(h<=540)assert(box.left>=204||box.top>=141,'no overlap with the compact controls');
      else if(w>570)assert(box.left>=330||box.top>=174,'no overlap with the image selector');
    }
  }
  closeSearch();
  const explore=$('#explore');
  assert.equal(typeof explore.onclick,'function','a visible shortcut opens the existing finder');
  let focused=0;
  const oldFocus=search.focus;
  search.focus=()=>{focused++;search.onfocus()};
  explore.onclick({detail:1});
  assert.equal(focused,0,'pointer browsing must not summon a touch keyboard');
  assert(!matches.hidden&&search['aria-expanded']==='true'&&explore['aria-expanded']==='true');
  assert.deepEqual(results.slice(0,5).map(o=>o.id),['moon','sgr-a','wormhole','sirius','alpha-centauri']);
  explore.onclick({detail:1});
  assert(matches.hidden&&explore['aria-expanded']==='false'&&search['aria-expanded']==='false');
  explore.onclick({detail:0});
  assert(focused===1&&!matches.hidden,'keyboard users can immediately navigate suggestions');
  search.onkeydown({key:'Escape'});
  assert(matches.hidden);
  search.focus=oldFocus;
  search.value='';listMatches();
  for(const id of ['moon','sirius','alpha-centauri','sgr-a','m87-star','wormhole','andromeda','scale-6','triple-transit','great-red-spot']){
    assert(results.includes(byId(id)),'discover a destination without knowing its name · '+id);
  }
  for(const [query,id] of [['Sagittarius A*','sgr-a'],['M87','m87'],['M87*','m87-star'],
    ['Sgr A*','sgr-a'],['Moon','moon'],['Sirius B','sirius-b'],['Alpha Centauri C','alpha-centauri-c'],
    ['Io','io'],['eclipse','triple-transit'],['GRS','great-red-spot'],['Jupiter moons','galilean-moons'],
    ['binary','sirius'],['triple','alpha-centauri'],['wormhole','wormhole'],['Proxima Centauri b','proxima-b'],
    ['Proxima d','proxima-d'],['Alpha Centauri AB','alpha-centauri-ab'],['Apollo 11','apollo-11'],
    ["Chang'e 4",'change-4'],['Chang’e 6','change-6']]){
    search.value=query;listMatches();
    assert(explore.hidden&&!$('#clear').hidden);
    assert.equal(results[0]?.id,id,'lead with the best match for '+query);
  }
  closeSearch();
  assert(!explore.hidden&&$('#clear').hidden);
  const theory=byId('wormhole');
  assert(theory&&theory.kind==='Hypothesis'&&!('ra' in theory||'ly' in theory),'no invented wormhole coordinates');
  assert(!namesByScene.flat().includes(theory.id));
  location.hash='#visit=wormhole';restore();updateHud(active());
  assert(visitHost()===theory&&$('#english').textContent.includes('HYPOTHETICAL'));
  assert(!$('#metric').innerHTML.includes('ly'),'no invented wormhole distance');
  const atMouth=fieldRadius();
  flyDistance(-1.4);
  assert(visit.time>0&&visit.time<1&&visitHost()===theory,'fly into the theoretical model');
  close(fieldRadius(),atMouth,'traversal does not move the physical atlas');
  const half=visit.time;
  location.hash='#visit=wormhole'+visitHash();restore();
  close(visit.time,half,'share an intermediate view',1e-6);
  flyDistance(1);
  assert(visit.time<half,'reverse motion in a crossing');
  flyDistance(-80);
  assert(visit.time===0&&visit.otherSky&&visitHost()===theory,'arrive on the other side');
  location.hash='#visit=wormhole'+visitHash();restore();
  assert(visit.otherSky,'restore the other side');
  flyDistance(-80);
  assert(!visit.otherSky&&visitHost()===theory,'return through the same throat');
  $('#back').onclick();tick(last+10);
  assert(!visitHost()&&level===2&&!focus,'leave the theory and return to the atlas');
  location.hash='#visit=wormhole&layers=0111';restore();assert(!visitHost());
  resetFlight(2);startJourney();zoom(-.1);
  assert(!journey.active&&fieldRadius()<scales[2],'wheel input takes over');
  console.log('Milky Way orbit, guided flight, pause, takeover and reverse seek checks passed.');

  // A straight translation must be collinear with the actual viewing ray,
  // even after rotating, panning and switching out of a zoomed-in view.
  resetFlight(3);
  state = {yaw: 1.33, pitch: -.72, shift: [12, -.48, 2.4], zoom: 1.15};
  for (const delta of [-.11, .07, -.36, .42]) {
    const a = getCam();
    assert(advanceStraight(delta));
    const b = getCam();
    const displacement = mul(add(eye(b), eye(a), -1), 1 / a.span);
    close(dot(displacement, a.back), a.dist * Math.expm1(delta), 'ray displacement');
    close(dot(displacement, a.right), 0, 'lateral drift');
    close(dot(displacement, a.up), 0, 'vertical drift');
    vector(b.back, a.back, 'orientation during straight flight');
  }

  {
    listeners.motion({matches:false});
    location.hash='';applyLink();updateHud(active());
    assert.equal(typeof $('#sunrise-flight').onclick,'function','a visible sunrise route on the home screen');
    assert.equal($('#sunrise-length').textContent,'42s','flight duration includes the transfer');
    $('#sunrise-flight').onclick();
    assert(anim?.enterCupola&&anim.nextVisit==='iss','play departs through the Solar System');
    assert.equal($('#iss-inbound').hidden,false,'offer flight controls during the trip to Earth');
    tick(anim.start+anim.ms*.32);
    const sky=journeyEye(),plan=anim.enterCupola;
    key('keydown',' ');key('keyup',' ');
    assert(anim?.enterCupola===plan&&!spinning&&!visitInMotion(),'pause the transfer with Space');
    tick(last+9500);
    vector(journeyEye(),sky,'stay on the same frame even past the arrival time');
    assert.equal($('#transfer-pause')['aria-label'],'Resume flight to ISS');
    $('#transfer-pause').onclick();
    tick(anim.start+anim.ms+1);
    assert(anim?.enterCupola===plan&&visit.body==='iss','resume onto the station approach');
    tick(anim.start+anim.ms*.41);
    const scale=visitBlend('iss');
    assert(scale>0&&scale<1,'halfway to the ISS');
    listeners.blur();tick(last+20000);
    assert(!visitInMotion()&&!visit.cupola,'hold the flight when switching tabs');
    close(visitBlend('iss'),scale,'hold the station framing');
    $('#transfer-skip').onclick();
    assert(visit.cupola===plan.seat&&!visit.playing&&visit.leo.ms===plan.ms,'skip preserves a pause and the selected pass');
    assert($('#iss-inbound').hidden&&!anim,'release transfer controls in orbit');
    location.hash='';applyLink();$('#sunrise-flight').onclick();
    $('#transfer-skip').onclick();
    assert(visit.cupola?.hatch&&visit.playing,'skip during flight starts the exterior approach');
    location.hash='';applyLink();$('#sunrise-flight').onclick();
    $('#transfer-exit').onclick();
    assert(!anim&&!visit.cupola&&$('#iss-inbound').hidden,'exit restores ordinary atlas controls');
    const viewport=[W,H];
    for(const [w,h] of [[320,568],[390,844],[568,320],[820,580],[1280,720]]){
      W=w;H=h;
      location.hash='';applyLink();frameAtlas();
      const launch=[CX,CY,R];
      $('#sunrise-flight').onclick();frameAtlas();
      vector([CX,CY,R],launch,'no framing jump when the cards hide');
      tick(anim.start+anim.ms+1);frameAtlas();
      const wide=orbitLayout(getCam());
      assert(wide.g.planet.size>min(w,h)*.265,'the Earth transfer can use the space freed by the menus');
      close(wide.g.planet.x,w/2,'transfer is centered without the orbit controls');
      const before=[CX,CY,R];
      tick(anim.start+anim.ms+1);frameAtlas();
      assert(visit.cupola?.hatch);
      vector([CX,CY,R],before,'consistent station framing into the replay');
      const shot=orbitLayout(getCam()).bodies.find(b=>b.o.id==='iss');
      assert(shot&&shot.p.x>R*.9&&shot.p.x<w-R*.9&&shot.p.y<h*.55,'room for the station wings and the caption');
    }
    [W,H]=viewport;frameAtlas();
    location.hash='';applyLink();$('#sunrise-flight').onclick();
    stopMove();assert(!visit.cupola,'taking control cancels the upcoming boarding');
    assert($('#iss-inbound').hidden);
    location.hash='';applyLink();
    $('#sunrise-open').onclick();
    assert(visit.cupola&&!visit.cupola.hatch&&visit.playing&&!homeMotion&&!anim,'thumbnail opens in the cabin');
    location.hash='#visit=earth&layers=0111';applyLink();updateHud(active());
    assert($('#sunrise-card').hidden,'the illustrated sequence respects layer visibility');
    location.hash='';applyLink();updateHud(active());
    assert(!$('#sunrise-card').hidden);
    listeners.motion({matches:true});
  }
  {
    location.hash='#visit=cupola';
    restore();
    assert(visit.cupola&&visitHost()===earth&&visit.body==='iss','direct Cupola link opens inside the ISS');
    assert(!visit.playing,'honor reduced motion');
    const seat=visit.cupola;
    assert.equal(visit.leo.ms,seat.begin);
    assert.equal(visit.cupola.index,10,'the preview opens on the European pass');
    assert.equal(dawnGrid.id,'dawn-10');
    const oldLight=dawnGrid.pending;
    assert.equal(oldLight.src,$('#dawn-10').dataset.map);
    assert.equal(typeof cupolaHud,'function','show the station clock and the replay status inside the cabin');
    cupolaHud(cupolaView(visit.leo.ms,seat,W,H));
    assert($('#cupola-clock').textContent.includes(new Date(seat.begin).toISOString().slice(11,19)));
    assert.equal($('#cupola-time').value,0);
    $('#cupola-play').onclick();
    assert(visit.playing);
    advanceVisit(2);
    assert.equal(visit.leo.ms,seat.begin+6000,'the sunrise uses a cinematic clock independent of the orbital fast-forward rate');
    $('#cupola-time').oninput({target:{value:28000}});
    assert(!visit.playing&&seat.rise===visit.leo.ms,'scrub to the tangent point');
    cupolaHud(cupolaView(visit.leo.ms,seat,W,H));
    assert.equal($('#cupola-time').value,28000);
    assert.equal($('#cupola-sun span').textContent,'Sunrise');
    $('#cupola-down').onclick();
    assert(!seat.pan&&seat.tilt===-PI/2,'skip the camera pan for reduced motion');
    $('#cupola-aim').onclick();
    assert(!seat.pan&&seat.tilt===-.39);
    key('keydown','ArrowRight');key('keyup','ArrowRight');
    assert(visit.cupola.yaw>0,'look right from inside the cabin');
    const view=visitHash();
    location.hash='#visit=iss'+view;
    restore();
    assert(visit.cupola&&!visit.playing&&visit.leo.ms===seat.rise,'share the exact paused moment');
    close(visit.cupola.yaw,seat.yaw,'share the viewing direction',1e-5);
    $('#cupola-next').onclick();
    if(oldLight.onload)oldLight.onload();
    assert(!dawnGrid.image&&dawnGrid.id==='dawn-11','a stale tile must never appear over the next region');
    Object.assign(dawnGrid.pending,{naturalWidth:1920,naturalHeight:1280});
    dawnGrid.pending.onload();
    assert(dawnGrid.image&&dawnGrid.west===-10,'use the new geographic footprint');
    assert(visit.leo.ms>seat.rise+5000000&&!visit.playing,'step to the next pass in reduced motion');
    $('#cupola-play').onclick();advanceVisit(200);
    assert(!visit.playing&&visit.leo.ms===visit.cupola.end,'stay at daylight when the replay ends');
    $('#cupola-play').onclick();
    assert(visit.playing&&visit.leo.ms===visit.cupola.begin,'replay starts back in darkness');
    key('keydown','Escape');
    assert(!visit.cupola&&!visit.playing&&visit.body==='iss','exit to the paused chase camera');
    location.hash='#visit=iss&track=1&rate=30&play=0';restore();updateHud(0);
    assert(!$('#orbit-cupola').hidden);
    $('#orbit-dawn').onclick();
    const selectedRise=visit.leo.ms;
    $('#orbit-cupola').onclick();
    assert(visit.cupola&&abs(visit.cupola.rise-selectedRise)<3000,'the exterior sunrise shortcut and the window use the same pass');
    assert.equal(visit.leo.ms,selectedRise,'do not rewind a sunrise selected outside');
    $('#cupola-exit').onclick();
    const approaching=visit.leo.ms-=14000;
    $('#orbit-cupola').onclick();
    assert.equal(visit.leo.ms,approaching,'hold a moment already inside the window interval');
    $('#cupola-time').oninput({target:{value:48000}});
    const time=visit.leo.ms;
    $('#cupola-exit').onclick();
    assert(!visit.cupola&&visit.ground&&visit.leo.ms===time&&visit.leo.rate===30,'leave at the same instant with the orbital controls preserved');
    for(const url of ['#visit=cupola&layers=0111','#visit=tiangong&view=cupola','#visit=earth&view=cupola']){
      location.hash=url;restore();updateHud(0);
      assert(!visit.cupola&&$('#orbit-cupola').hidden,'no fictitious window on another craft or with simulated structures disabled');
    }
    listeners.motion({matches:false});
    location.hash='';restore();search.value='sunrise';listMatches();
    assert.equal(results[0]?.id,'cupola','search finds the station sunrise');
    selectObject(results[0],true);
    assert(anim?.solarRoute,'approach from the wider atlas through the Solar System');
    const approachStart=seat.begin-15000;
    for(let n=0;n<6&&anim;n++){
      if(visit.leo){
        assert.equal(visit.leo.ms,approachStart,'choose the replay orbit before showing Earth');
        assert(!visit.playing,'no time-lapse during the transfer to ISS');
      }
      tick(anim.start+anim.ms+1);
    }
    assert(visit.cupola?.hatch&&visit.playing,'approach the window before sunrise');
    assert.equal(visit.leo.ms,approachStart,'no clock jump from the last exterior frame');
    advanceVisit(5);
    assert.equal(visit.leo.ms,visit.cupola.hatch,'arrive in the cabin on the same timeline');
    advanceVisit(1.2);
    listeners.blur();
    assert(visit.cupola&&!visit.playing,'do not miss the sunrise in another tab');
    const liveSeat=visit.cupola,pausedTime=visit.leo.ms;
    assert.equal(liveSeat.rise,seat.rise,'search and the direct preview use the same pass when no orbit was selected');
    $('#cupola-down').onclick();
    advanceVisit(.35);
    assert(liveSeat.tilt<-.39&&liveSeat.tilt>-PI/2&&visitInMotion(),'turn toward the round pane even with the replay paused');
    advanceVisit(2);
    assert(!liveSeat.pan&&liveSeat.tilt===-PI/2&&visit.leo.ms===pausedTime);
    $('#cupola-aim').onclick();
    advanceVisit(.28);
    key('keydown','ArrowUp');key('keyup','ArrowUp');
    const manual=liveSeat.tilt;
    advanceVisit(2);
    assert(!liveSeat.pan&&manual===liveSeat.tilt&&manual<-.39,'manual control takes over mid-pan');
    location.hash='#visit=tiangong&utc=2026-12-30T04:08:18Z&rate=30';applyLink();
    setRate(2);save();saveTimer();applyLink();
    assert(visit.leo.rate===30&&pilot.rate===2,'camera speed and replay rate survive the same URL');
    const archived=visit.leo.ms;
    watchSunrise();
    for(let n=0;n<5&&anim;n++)tick(anim.start+anim.ms+1);
    assert(visit.cupola&&visit.leo.ms===archived,'an active pass stays at its selected instant');
    location.hash='#visit=moon';applyLink();
    assert(!visit.cupola&&visit.body==='moon','follow other deep links out of the Cupola');
    listeners.motion({matches:true});
    console.log('Cupola controls, time, links and travel checks passed.');
  }
  // A selected sky object should remain the destination across scale
  // changes. The default solar path is still tested above with no target.
  for(const name of ['vega','orion','whirlpool','triangulum','lmc']){
    const target=byId(name);
    resetFlight(target.stage);resetVisit();
    selectObject(target);
    const before=eye(getCam());
    zoom(-.001);
    assert(focus===target&&!selected,'a zoom follows the clicked sky label · '+name);
    assert(hypot(...add(eye(getCam()),before,-1))<fieldRadius()*.04,'no snap to a new target');
    for(let k=0;k<380&&flyDistance(-.045);k++){}
    assert.equal(focus,target,'stay on the selected object · '+name);
    const reached=getCam();
    close(reached.span,scales[target.stage]/closeZoom(target),'arrive at the model boundary',1e-5);
    vector(mul(reached.target,reached.span),worldPosition(target),'arrive on the selected center',2e-5);
    assert(!flyDistance(-1),'a further step cannot silently divert to the Sun');
    assert(flyDistance(.1),'can leave the endpoint');
  }
  for(const [id,child] of [['galactic-center','sgr-a'],['m87','m87-star']]){
    const parent=byId(id),hole=byId(child),point=worldPosition(parent);
    location.hash='#visit='+id;restore();frameAtlas();updateHud(active());
    const wide=getCam();
    assert(focus===parent&&!visitHost(),'direct link frames the galaxy before its nucleus');
    assert.equal(visitDestination(),hole);
    assert.equal($('#inward')['aria-label'],'Approach '+hole.name);
    const checkCenter=()=>vector(mul(getCam().target,fieldRadius()),point,'the host stays at the center',2e-5);
    checkCenter();
    const pose=[state.yaw,state.pitch,state.orbit];
    $('#inward').onclick();
    assert.equal(cruise,-1,'a nucleus approach can be paused');
    for(let i=0;i<24;i++)tick(last+16);
    assert(fieldRadius()<wide.span&&focus===parent&&visitHost()===parent&&visit.body===child);
    checkCenter();
    const angle=lensVisibility(hole);
    assert(angle>0&&angle<1,'the inner field resolves continuously');
    $('#inward').onclick();
    assert(!cruise);
    const mid=fieldRadius();
    tick(last+200);close(fieldRadius(),mid,'pause holds course');
    save();saveTimer();restore();frameAtlas();updateHud(active());
    assert.equal(visit.body,child,'midflight URL preserves the target');
    close(fieldRadius()/mid,1,'midflight radius',.0001);
    close(lensVisibility(hole),angle,'midflight lens',.0001);
    $('#inward').onclick();
    for(let i=0;i<500&&cruise;i++)tick(last+16);
    assert(!cruise&&visit.body===child&&focus===parent&&visit.mag===1,'automatic approach holds a framed view');
    close(lensVisibility(hole),1,'complete lens');
    const near=fieldRadius();
    assert(near<wide.span*.2);
    vector(pose,[state.yaw,state.pitch,state.orbit],'no forced camera reset',1e-4);
    updateHud(active());
    assert.equal($('#outward')['aria-label'],'Return to '+parent.name);
    $('#outward').onclick();
    for(let i=0;i<500&&cruise;i++)tick(last+16);
    assert(!cruise&&focus===parent&&!visitHost(),'stop back at the host');
    close(fieldRadius()/wide.span,1,'host framing after return',1e-5);
    checkCenter();
    location.hash='#visit='+id;restore();
    zoom(-.57);
    assert(visit.body===child&&visitHost()===parent,'wheel enters the nucleus too');
    zoom(.57);
    close(fieldRadius()/wide.span,1,'reverse with the wheel',1e-5);
    assert(!visitHost()&&visitDestination()===hole);
    key('keydown','w');
    for(let i=0;i<200;i++)tick(last+16);
    key('keyup','w');
    assert(visit.body===child&&visit.mag>1&&focus===parent,'held W continues inward on the same object');
    checkCenter();
    location.hash='#visit='+child;restore();
    close(fieldRadius()/near,1,'the direct link and piloted arrival agree',1e-5);
    location.hash='#visit='+id+'&layers=0111';restore();
    zoom(-.75);
    assert(visit.observation,'observations-only mode still reaches the EHT result');
    zoom(-10);checkCenter();assert(focus===parent&&visit.observation);
    location.hash='';restore();
  }
  // Local zoom buttons name the next waypoint in both directions.
  for(const road of [
    ['apollo-11','moon','earth'],['olympus-mons','mars'],['great-red-spot','jupiter'],
    ['triple-transit','jupiter'],['sirius-b','sirius'],
    ['alpha-centauri-a','alpha-centauri-ab','alpha-centauri'],
    ['proxima-b','proxima','alpha-centauri-c','alpha-centauri'],
    ['iss','satellites','earth'],['tiangong','satellites','earth'],
    ...galileans.map(o=>[o.site.id,o.id,'galilean-moons','jupiter'])
  ]){
    location.hash='#visit='+road[0];restore();
    for(const next of road.slice(1)){
      updateHud(active());
      assert.equal($('#outward')['aria-label'],'Return to '+byId(next).name,'return flight from '+visit.body);
      $('#outward').onclick();tick(last+10);
      assert.equal(visit.body,next,'arrive at parent without overshooting');
      assert(!cruise&&visitHost());
    }
  }
  location.hash='#visit=iss';restore();updateHud(active());
  assert.equal(visitDestination(),cupolaEntry,'the replay can continue through the window');
  $('#inward').onclick();
  assert(visit.cupola&&visit.body==='iss');
  stepOutside();
  visit.leo.requesting=true;
  assert(!visitDestination(),'keep the dated replay separate from current estimates');
  for(const [id,body] of [['galactic-center','sgr-a'],['m87','m87-star']]){
    location.hash='#visit='+id;restore();
    const numbers=[level,state.yaw,state.pitch,state.zoom,...state.shift].join(',');
    location.hash='#v='+numbers+'&near='+id+'&body='+body+'&eht=1';restore();
    assert(visitHost()===byId(id)&&visit.observation,'restore EHT links made at the previous framing');
    close(lensVisibility(byId(body)),1,'old URLs open on the same full image');
  }
  location.hash='';restore();
  console.log('Targeted approach, nucleus flight, pause, resume and reverse passed.');
  {
    // Pilot controls alter camera speed, never model or spacecraft time.
    resetFlight(1);resetVisit();updateHud(1);
    key('keydown','g');assert(!$('#pilot').hidden,'flight instruments can be opened from the keyboard');
    $('#rate-2').onclick();assert.equal(pilot.rate,2);
    const start=fieldRadius();key('keydown','w');tick(last+28);key('keyup','w');
    close(Math.log(start/fieldRadius()),cruiseSpeed*2*(.023+.028),'speed scales held input');
    zoom(.32);
    close(Math.log(start/fieldRadius()),cruiseSpeed*2*(.023+.028)-.32,'wheel remains spatially precise');
    key('keydown','[');assert.equal(pilot.rate,1);key('keydown','[');
    assert.equal(pilot.rate,.5);
    $('#pilot-free').onclick();
    assert(pilot.free&&!focus&&!anim,'manual takeover waits for thrust');
    const initial=getCam();
    key('keydown','arrowright');tick(last+65);key('keyup','arrowright');
    vector(eye(getCam()),eye(initial),'a pilot turns in place');
    assert(dot(getCam().back,initial.back)<.999);
    $('#inward').onclick();const current=getCam();tick(last+60);
    const diff=mul(add(eye(getCam()),eye(current),-1),1/current.span);
    close(dot(diff,current.back),3.2*Math.expm1(-.06*.5*cruiseSpeed),'manual cruise follows the ray');
    close(dot(diff,current.right),0,'no sideways course correction');
    canvas.setPointerCapture=()=>{};
    canvas.onpointerdown({pointerId:918,button:0,clientX:415,clientY:280});
    const from=getCam();canvas.onpointermove({pointerId:918,clientX:510,clientY:325});
    vector(eye(from),eye(getCam()),'dragging in flight only changes heading');
    canvas.onpointerup({pointerId:918,type:'pointerup',clientX:510,clientY:325});
    assert(cruise===-1,'steer under continuous thrust');
    key('keydown',' ');assert(!cruise&&!spinning,'pause flight without starting an orbit');
    assert.equal($('#inward')['aria-pressed'],'false','the manual thrust switch releases on pause');
    const heldHere=getCam();
    save();saveTimer();applyLink();
    assert(pilot.free&&!cruise&&pilot.rate===.5,'reopen a shared manual view at rest');
    for(let i=0;i<3;i++)close(eye(getCam())[i],eye(heldHere)[i],'preserve the viewpoint',2e-7);
    $('#outward').onclick();tick(last+44);listeners.blur();
    assert(!cruise&&pilot.free,'losing focus releases thrust, not the heading');
    key('keydown','escape');assert(!pilot.free&&!cruise&&$('#pilot').hidden,'return to guided controls');
    location.hash='#course=free';applyLink();
    assert(pilot.free&&!cruise&&level===1,'free flight starts among nearby stars');
    selectObject(byId('vega'));assert(!pilot.free);
    $('#inward').onclick();
    assert.equal(courseStop?.target,byId('vega'));
    assert.equal(cruise,-1);
    for(let i=0;i<500&&cruise;i++)tick(last+20);
    assert(!cruise&&focus===byId('vega')&&visit.mag===1);
    close(detailPower(),closeZoom(focus),'stop before leaving the star');
    updateHud(active());
    assert.equal($('#inward')['aria-label'],'Inspect Vega','no dead fly-in button at an endpoint');
    $('#inward').onclick();assert(selected===focus&&!detail.hidden);
    listeners.motion({matches:false});
    location.hash='#course=m87-star';applyLink();
    assert(cruise===-1&&courseStop?.target===byId('m87-star'));
    for(let i=0;i<500&&cruise;i++)tick(last+20);
    assert(visitHost()===byId('m87')&&visit.body==='m87-star'&&!cruise);
    listeners.motion({matches:true});
    location.hash='#course=sgr-a';applyLink();
    assert(!cruise&&focus===byId('galactic-center')&&!visitHost(),'reduced motion waits for the pilot');
    location.hash='#visit=iss';applyLink();updateHud(0);
    assert(!pilot.free&&$('#pilot-free').disabled,'local clock and 3D atlas controls stay separate');
    location.hash='';applyLink();
  }
  {
    resetFlight(6);resetVisit();setSteering(true);
    const limit=3.2*OUTER_LIMIT;
    state.shift=mul(getCam().right,.6);
    const before=getCam();
    $('#outward').onclick();
    for(let n=0;n<90&&cruise;n++)tick(last+45);
    const end=eye(getCam());
    assert(!cruise&&pilot.free,'stop thrust at the outer camera limit');
    close(hypot(...end)/limit,1,'bounded camera');
    close(dot(mul(add(end,eye(before),-1),1/limit),before.right),0,'no lateral slide along the boundary');
    assert(!advanceStraight(.5),'no movement beyond the limit');
    key('keydown','d');tick(last+40);key('keyup','d');
    close(hypot(...eye(getCam()))/limit,1,'lateral controls share the same envelope');
    assert(advanceStraight(-.06)&&hypot(...eye(getCam()))<limit,'reverse thrust works immediately');
    resetPilot();
    location.hash='#visit=earth';applyLink();
    const picked=byId('hyg-118720');
    selectObject(picked);updateHud(0);
    assert(!$('#inward').title.includes('Moon'),'a new selection overrides the next local waypoint');
    $('#inward').onclick();tick(last+1);
    assert(focus===picked&&!visitHost()&&!anim&&!cruise,'transfer from a closer view to the selected source');
    close(fieldRadius(),approachLimit(picked),'recover from inside the arrival radius');
    selectObject(byId('vega'));updateHud(active());
    assert.notEqual($('#inward')['aria-label'],'Inspect '+picked.name);
    $('#inward').onclick();tick(last+1);
    assert(focus===byId('vega')&&!cruise,'the previously reached target cannot intercept a new selection');
    location.hash='#course=2mass-j08015322p5044135';listeners.motion({matches:false});applyLink();
    let previous=Infinity,frames=0,marked=0;
    while(cruise&&frames++<600){
      tick(last+17);
      const aim=courseSight(getCam());
      if(aim){
        assert(Number.isFinite(aim.x+aim.y)&&aim.range<=previous,'a decreasing slant range in the approach');
        previous=aim.range;marked++;
      }
    }
    assert(marked>=35&&!courseSight(getCam()),'mark the unresolved source without covering the finished galaxy');
    assert(!cruise&&frames<600&&focus?.name==='NGC 2500','limit the time spent approaching an unresolved source');
    close(fieldRadius(),approachLimit(focus),'still arrive at the K20 frame');
    listeners.motion({matches:true});location.hash='';applyLink();
  }
  console.log('Flight controls, steering, variable speed and hands-free arrivals passed.');
  {
    const prior=hot;
    location.hash='#course=free';applyLink();frameAtlas();closeSearch();closeOptions();
    hot=[];surveyLayer=null;updateSight();
    assert(!pilot.sight&&$('#pilot-lock').hidden,'empty sky is never a target');
    const sun=byId('sun'),p={x:CX,y:CY,size:3};
    hot=[{o:sun,p}];updateSight();
    assert(pilot.sight===sun&&!$('#pilot-lock').hidden,'centered landmark appears on the flight bar');
    assert.equal($('#pilot-lock')['aria-label'],'Select Sun');
    pilotPanel(true);updateSight();
    assert($('#pilot-lock').hidden&&!pilot.sight,'do not lock targets through the controls');
    pilotPanel(false);flags.names=false;updateSight();
    assert(!pilot.sight,'respect hidden labels');
    flags.names=true;updateSight();
    $('#inward').onclick();key('keydown','Enter');
    assert(!cruise&&!pilot.free&&selected===sun&&!detail.hidden,'select a landmark without leaving the keyboard');
    assert(!pilot.sight&&$('#pilot-lock').hidden,'clear the previous aim');
    location.hash='#course=free';applyLink();frameAtlas();
    hot=[];
    const buffer=getBuffer(1),layer=inUnits(getCam(),scales[1]);
    setSurveyLayer(1,layer,buffer,1);
    const row=1307,at=surveyLayer.rows[row];
    const point=layer.project(buffer.slice(at,at+3));
    surveyLayer.rows=surveyLayer.rows.slice(0,row+1);
    surveyLayer.c={...layer,cx:layer.cx+CX-point.x+6,cy:layer.cy+CY-point.y};
    const under=surveyPick(CX,CY,8);
    assert(under?.survey==='HYG','measured point in the reticle');
    updateSight();
    assert(pilot.sight===under);
    $('#pilot-lock').onclick();
    assert(!pilot.free&&selected===under&&detail.innerHTML.includes('J2000'),'tap the target to see catalog measurements');
    hot=prior;surveyLayer=null;
    location.hash='';applyLink();
  }
  {
    const savedHot=hot;
    sourceKeys.clear();
    for(const [index,levelNo] of [[1,1],[5,4],[5,5]]){
      resetFlight(levelNo);resetVisit();frameAtlas();
      const c=getCam(),buffer=getBuffer(index),unit=scales[index];
      const data=index===1?stars:galaxies,stride=index===1?5:3;
      const layer=inUnits(c,unit),n=data.length/stride;
      surveyLayer=null;hot=[];
      setSurveyLayer(index,layer,buffer,1);
      let count=0;
      for(let i=400;i<n&&count<24;i+=29){
        const j=i*stride,d=data[j+2]*(index===1?1:1e6);
        if(d>=unit*1.74)break;
        const p=c.projectWorld(sky(data[j],data[j+1],d));
        if(p.z<1||p.z>7||p.x<36||p.x>W-40||p.y<80||p.y>H-100)continue;
        const o=pick(p.x,p.y);
        assert(o?.survey,'only rendered source positions are interactive');
        const point=c.projectWorld(worldPosition(o));
        assert(hypot(point.x-p.x,point.y-p.y)<.001,'use the renderer projection for picking');
        assert.equal(byId(o.id),o);
        hot=[{o:earth,p}];
        assert.equal(pick(p.x,p.y),earth,'named landmark wins');
        hot=[];
        count++;
      }
      assert.equal(count,24);
      assert.equal(pick(NaN,CY),null,'a missing pointer coordinate cannot select a distant source');
      const probe=surveyLayer.rows.subarray(0,1);
      surveyLayer.rows=probe;
      const pt=layer.project(buffer.slice(probe[0],probe[0]+3));
      if(!mobile())assert.equal(surveyPick(pt.x+4.4,pt.y),null,'do not snap faint stars to nearby background');
      setSurveyLayer(index,layer,buffer,0);
      assert.equal(pick(CX,CY),null,'no invisible survey hits');
    }
    hot=savedHot;surveyLayer=null;
    assert.equal(sourceKeys.size,0,'point picking does not need the text index');
    assert.equal(searchSources('HIP 70890')[0].id,'hyg-70666');
    assert.equal(searchSources('2MASS J14032090-4122397')[0].name,'NGC 5408');
    assert.equal(sourceKeys.size,0,'identifier lookup avoids indexing the entire sky');
    for(const [query,wanted] of [['HIP 70890','hyg-70666'],['HYG 118720','hyg-118720'],
      ['NGC 2500','2mass-j08015322p5044135'],['2MASS J14032090-4122397','2mass-j14032090m4122397']]){
      search.value=query;listMatches();
      const source=results.find(o=>o.id===wanted);
      assert(source,'resolve a catalog identity · '+query);
      assert(!catalog.includes(source),'keep the general search lightweight');
      location.hash='#visit='+wanted;restore();updateHud(active());
      assert.equal(focus,source,'direct link');
      close(detailPower(),closeZoom(source),'source framing');
      vector(mul(getCam().target,fieldRadius()),worldPosition(source),'source center');
      assert($('#english').textContent.includes(source.survey));
      save();saveTimer();restore();
      close(detailPower(),closeZoom(source),'restore precise scale');
      vector(mul(getCam().target,fieldRadius()),worldPosition(source),'restored center');
      assert.equal(focus,source);
      selectObject(source);
      assert(detail.innerHTML.includes('J2000')&&detail.innerHTML.includes('Simulated'));
      dismiss();
    }
    assert.equal(byId('hyg-70666').spectrum,'M5Ve');
    assert.equal(byId('2mass-j08015322p5044135').morph,'Spiral');
    assert.equal(byId('2mass-j14032090m4122397').morph,'Unclassified');
    for(const bad of ['hyg-0','hyg-9000000','hyg-1<script>','2mass-j14032090p4122397','2mass-jQ','__proto__']){
      assert(!byId(bad),'unknown source '+bad);
    }
    location.hash='';applyLink();
  }
  {
    const spiral=byId('2mass-j08015322p5044135'),other=byId('2mass-j14032090m4122397');
    const spheroid=sourceObject(5,window.TWOMASS_SOURCES.findIndex(s=>s.includes('|-5|')));
    assert(diskModel(spiral)&&!diskModel(other)&&!diskModel(spheroid),
      'use spiral arms only for a spiral classification');
    for(const o of [spiral,other,spheroid]){
      location.hash='#visit='+o.id;restore();
      const axes=sourceAxes(o);
      const c=getCam();
      vector(c.back,norm(mul(worldPosition(o),-1)),'source reference viewing direction');
      close(abs(dot(c.back,axes.normal)),o.ratio,'catalog axial ratio in reference view');
      close(dot(axes.normal,axes.major),0,'disk axis in model plane');
      close(o.extent/fieldRadius(),1/1.22,'K20 field');
      if(!diskModel(o)){
        const points=getDeepField(o);
        assert(points&&points.length>60000*8&&points.every(Number.isFinite),'no untyped spiral or empty fallback');
      }
      const full=getCam();
      $('#back').onclick();tick(last+17);
      assert(!focus);close(fieldRadius(),scales[o.stage],'return to the survey');
      selectObject(o);$('#inward').onclick();
      for(let i=0;i<1100&&cruise;i++)tick(last+24);
      assert(!cruise&&focus===o,'cruise ends at the survey target');
      close(fieldRadius(),full.span,'manual and direct frames agree');
      const p=getCam().projectWorld(worldPosition(o));
      close(p.x,CX,'catalog source in frame',1e-7);close(p.y,CY,'catalog source in frame',1e-7);
    }
    const star=byId('hyg-118720');
    assert(star.bv>1,'the star has its own measured color');
    const placeholder=sourceObject(1,window.HYG_SOURCES.findIndex(s=>s.endsWith('|1')));
    assert.equal(placeholder.bv,null,'do not present default color as a measurement');
    assert(sourceDetails(placeholder).includes('Unavailable'));
    location.hash='';applyLink();
  }
  console.log('Catalog identities, measured point selection and precise returns passed.');
  {
    listeners.motion({matches:false});
    location.hash='#flight=sunrise';applyLink();frameAtlas();
    const s=visit.cupola;
    assert(s?.hatch&&visit.body==='iss'&&visit.playing,'start outside on an explicit station approach');
    assert.equal(s.hatch-s.begin,15000);
    assert.equal(s.rise-s.hatch,28000,'leave a full dawn after the approach');
    const model=craftMesh(orbiter('iss'));
    const front=boardingPose(model,0),final=boardingPose(model,1);
    const launch=orbitPose(),pose=craftBasis(orbiter('iss'),state.yaw-launch.yaw,state.pitch-launch.pitch);
    vector(front.back,pose.back,'same view as the chase camera');
    vector(front.origin,O,'no translation on entry');
    vector(final.back,[0,0,-1],'the nadir side faces the camera');
    vector(final.origin,model.cupola,'the optical axis meets the glass disk');
    // Match a reflected ray on the outside to the view down through
    // the actual window before the optical axis pitches up to sunrise.
    for(const [w,h] of [[1280,720],[390,844],[844,390],[2560,1080]]){
      const ms=s.hatch-720,station=boardingPose(model,.952,w,h);
      const radius=max(w,h)*.54,inside=cupolaView(ms,s,w,h);
      close(station.distance*model.metersPerUnit,.60+inside.eye[1],'both window rims occupy the same angle');
      for(const [x,y] of [[0,0],[.08,.1],[.26,-.09],[-.19,.22]]){
        const reflected=mirrorRay(station,[0,0,1],x,y);
        vector(cupolaRay(inside,w/2+x*radius,h/2-y*radius),reflected,'one ground ray across the cut');
      }
      const incoming=cupolaView(s.hatch,s,w,h),outgoing=cupolaView(s.hatch+8000,s,w,h);
      vector(incoming.forward,[0,-1,0],'arrive looking at the same night lights');
      close(outgoing.forward[1],sin(-.39),'finish facing the sunrise well before first light');
      let prev=incoming.forward;
      for(let n=1;n<=80;n++){
        const f=cupolaView(s.hatch+n*100,s,w,h).forward;
        assert(f[1]>=prev[1]&&dot(prev,f)>.999,'smooth lift from the round window to the limb');
        prev=f;
      }
    }
    // Inspect through the real exterior geometry. Substitute saturated
    // red for reflected light so only unobstructed glass contributes.
    for(const t of [.7,.75,.775,.8]){
      const dim=396,rgba=new Uint8ClampedArray(4*dim*dim);
      const testView={...boardingPose(model,t,1280,720),reflection:()=>[512,0,0]};
      rasterCraft(model,testView,[0,0,1],0,dim,rgba,new Float32Array(dim*dim));
      const glassAt=(x,y)=>rgba[4*(y*dim+x)]===255&&rgba[4*(y*dim+x)+2]<90;
      const center=dim/2;
      assert(glassAt(center,center),'the open center shutter clears the optical axis');
      let r=0;
      while(r<center&&glassAt(center+r,center))r++;
      const range=testView.distance*model.metersPerUnit;
      const pixelsPerMeter=center*testView.focal/range;
      assert(abs(2*r/pixelsPerMeter-.8)<.035,'80 cm clear aperture of the circular pane');
      // Side centers sit about 0.5 m behind the circular glass. Their
      // projected radius contracts relative to the bezel on approach.
      const sideRadius=center*testView.focal*.941/(range+.501);
      for(let j=0;j<6;j++){
        const a=(j+.5)*PI/3;
        const px=round(center+cos(a)*sideRadius);
        const py=round(center+sin(a)*sideRadius);
        assert(glassAt(px,py),'shutters clear side pane '+j);
      }
      assert(model.vertices.length/36<25000,'bound the cost of the full exterior on software renderers');
    }
    let previous=front;
    for(let n=1;n<=120;n++){
      const frame=boardingPose(model,n/120);
      close(dot(frame.back,frame.right),0,'orthogonal camera');
      vector(cross(frame.back,frame.right),frame.up,'right-handed basis');
      assert(dot(previous.back,frame.back)>.99,'smooth boarding turn');
      assert(frame.distance<=previous.distance+1e-10&&frame.distance>0);
      assert(frame.focal/frame.distance>=previous.focal/previous.distance-1e-9,'continuous magnification');
      previous=frame;
    }
    const n=176,rgba=new Uint8ClampedArray(4*n*n);
    rasterCraft(model,final,[0,0,1],.3,n,rgba,new Float32Array(n*n));
    const center=4*((n/2)*n+n/2);
    assert(rgba[center+3]===255&&rgba[center+2]>rgba[center],'look into the actual nadir window in software');
    const sky=cupolaView(s.hatch-3000,s,1280,720);
    const incident=mirrorRay(final,[0,0,1],0,0);
    vector(incident,[0,-1,0],'nadir glass reflects the ground below the ISS');
    const side=mirrorRay(final,[0,0,1],.25,.17);
    assert(side[0]>0&&side[2]>0&&side[1]<0,'the reflection changes with the sightline');
    close(hypot(...side),1,'reflected light direction');
    const lamp=(level)=>{
      const tile={w:4,h:4,west:sky.sample.lon-12,data:new Uint8Array(16).fill(level)};
      const probe={...final,reflection:cupolaSurface(sky,{near:tile})};
      rasterCraft(model,probe,[0,0,1],0,n,rgba,new Float32Array(n*n));
      return rgba.slice(center,center+3);
    };
    const lit=lamp(216),dark=lamp(0);
    assert(lit[0]>dark[0]+30&&lit[0]-dark[0]>lit[2]-dark[2],'warm light from the ground reflected in glass');
    advanceVisit(1.6);assert(visit.leo.ms<s.hatch&&visit.leo.ms>s.begin);
    cupolaToggle();const stopped=visit.leo.ms;
    save();saveTimer();applyLink();
    assert.equal(visit.leo.ms,stopped);assert.equal(visit.cupola.hatch,s.hatch);
    advanceVisit(2);assert.equal(visit.leo.ms,stopped,'a paused approach URL restores its pose');
    $('#cupola-board').onclick();
    assert.equal(visit.leo.ms,s.hatch,'skip straight to the first inside frame');
    close(cupolaView(s.hatch,visit.cupola,W,H).forward[1],sin(-.39),'skip includes the automatic turn');
    cupolaSeek(0);cupolaSeek(s.hatch+3000-s.begin);
    const mid=cupolaView(visit.leo.ms,visit.cupola,W,H);
    assert(mid.forward[1]<sin(-.39)&&mid.forward[1]>-1);
    save();saveTimer();applyLink();
    vector(cupolaView(visit.leo.ms,visit.cupola,W,H).forward,mid.forward,'saved mid-turn pose');
    cupolaZoom(-.04);
    vector(cupolaView(visit.leo.ms,visit.cupola,W,H).forward,mid.forward,'manual zoom takes over in place');
    save();saveTimer();applyLink();
    const fixed=cupolaView(visit.leo.ms,visit.cupola,W,H);
    assert(dot(mid.forward,fixed.forward)>.99999999,'restore an interrupted automatic turn');
    vector(cupolaView(visit.leo.ms+6000,visit.cupola,W,H).forward,fixed.forward,'manual takeover persists');
    cupolaSeek(0);advanceVisit(1);
    assert.equal(visit.leo.ms,s.begin,'scrub back to the exterior');
    centerCupola(true);assert.equal(visit.leo.ms,s.hatch);
    advanceVisit(2);assert.equal(visit.cupola.tilt,-PI/2);
    $('#cupola-exit').onclick();
    assert(!visit.cupola&&visit.leo.ms===s.hatch&&!visit.playing);
    location.hash='#visit=cupola';applyLink();
    assert(!visit.cupola.hatch&&visit.leo.ms===s.hatch,'direct link still starts inside');
    listeners.motion({matches:true});
    location.hash='#flight=sunrise';applyLink();
    assert(!visit.playing&&visit.cupola.hatch,'honor reduced motion in the exterior flight');
    location.hash='';applyLink();
  }
  console.log('Exterior approach, nadir alignment, replay and handoff checks passed.');
  {
    for(const [id,pitch,origin,east,south,basin] of [
      ['apollo-11',2,-1927.34,70,-8,-1932.16],
      ['change-4',5,-5928.18,-15,35,-5930.91],
      ['change-6',4,-5252.70,56,-84,-5256.75],
      ['blue-ghost',4,-3649.85,168,68,-3659.30]
    ]){
      const site=siteById(id);
      assert(window.LUNAR_NAC?.[id],'Ship the LROC stereo crop for '+id);
      const field=readWalkGrid(site);
      assert(field.step===pitch&&field.n*pitch>=1024);
      assert.equal(field.samples.length,field.n*field.n);
      const half=(field.n-1)/2;
      assert(abs(field.x-half)<=.5&&abs(field.z-half)<=.5);
      const cell=(x,z)=>walkHeight(field,(half-field.x+x/pitch)*field.dx,(half-field.z+z/pitch)*pitch);
      assert(abs(cell(0,0)-origin)<.012,'central LROC cell for '+id);
      assert(abs(cell(east,south)-basin)<.012,'east and south axes for '+id);
      assert(!Number.isFinite(walkHeight(field,5000,0)),'do not extrapolate a measured height');
      const ground=walkGround(site,field);
      close(ground.height(0,0),0,'lander origin');
      for(const [x,z] of [[0,20],[-78,42],[232,120],[326,300],[-500,-400],[1000,1200],[3000,-5000],[160000,20000]]){
        assert(Number.isFinite(ground.height(x,z)),'joined lunar terrain at '+id);
      }
      assert(ground.height(160000,0)<-2000,'the Moon curves away below the local horizon');
    }
    console.log('LROC walk grids, metric projection and lunar curvature passed.');
  }
  {
    for(const site of lunarSites){
      const ground=walkGround(site,readWalkGrid(site));
      const mesh=walkMesh(ground);
      const s=walkModel(ground,mesh);
      assert((s.earth[1]>0)===['apollo-11','blue-ghost'].includes(site.id),'Earth visibility at '+site.name);
      for(const d of [14,28,56,112,224,448,896]){
        for(const sign of [-1,1])for(const i of [3,22,31]){
          const k=d*sign,t=i*d/56;
          close(walkFloor(mesh,k,t),walkFloor(mesh,k+sign*1e-7,t),'east edge of terrain',.0001);
          close(walkFloor(mesh,t,k),walkFloor(mesh,t,k+sign*1e-7),'south edge of terrain',.0001);
        }
      }
      const {x,z}=s,c=walkCamera(s,1280,720);
      close(c.eye[1],walkFloor(mesh,x,z)+1.66,'eye follows terrain');
      assert(dot(c.forward,norm(add([0,1.8,0],c.eye,-1)))>.89,'face landing hardware');
      const bearing=s.yaw;
      for(let i=0;i<60;i++)walkStep(s,1/60,0,1);
      assert(hypot(x-s.x,z-s.z)>1.2&&s.prints.length>=2);
      assert((s.x-x)*sin(bearing)-(s.z-z)*cos(bearing)>1.2,'first person forward');
      assert(walkJump(s));assert(!walkJump(s),'no double jump');
      for(let i=0;i<50;i++)walkStep(s,.02,0,0);
      close(s.air,1.78-1.62/2,'one second of lunar gravity',.00001);
      for(let i=0;i<100;i++)walkStep(s,.02,0,0);
      assert(s.air===0&&s.vy===0);
      s.x=0;s.z=12;s.yaw=0;
      for(let i=0;i<100;i++)walkStep(s,.09,0,1,true);
      assert(s.z>1.1,'collision with spacecraft');
      s.x=0;s.z=-300;
      for(let i=0;i<200;i++)walkStep(s,.09,0,1,true);
      assert(hypot(s.x,s.z)<=walkLimit+.001&&s.edge,'stay inside the survey');
      assert(s.prints.length<=150);
    }
    console.log('Lunar footing, Earth direction, mobility and collisions passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=change-4';applyLink();updateHud(active());
    assert(!$('#walk-enter').hidden,'land at the selected lunar marker');
    const hostPose=[state.yaw,state.pitch,visit.time];
    $('#walk-enter').onclick();
    const s=visit.walk;
    assert(s&&s.site===siteById('change-4')&&!s.drop&&!pilot.free&&!anim);
    key('keydown','w');for(let i=0;i<20;i++)tick(last+50);key('keyup','w');
    assert(s.distance>1.5&&s.distance<1.8);
    vector([state.yaw,state.pitch,visit.time],hostPose,'walk without moving the planet camera');
    const where=[s.x,s.z,s.tilt,s.yaw];
    key('keydown',' ');key('keyup',' ');tick(last+90);
    assert(s.air>0&&!spinning&&!visit.playing);
    listeners.blur();assert(!s.keys.size);
    for(let i=0;i<30;i++)tick(last+90);
    save();saveTimer();
    assert(location.hash.includes('view=surface')&&location.hash.includes('walk='));
    applyLink();
    assert(visit.walk&&!visit.walk.drop);
    for(const [i,k] of ['x','z','tilt','yaw'].entries())close(visit.walk[k],where[i],'surface bookmark '+k,.001);
    key('keydown','Escape');assert(!visit.walk&&visit.body==='change-4');
    assert($('#walk').hidden);
    location.hash='#visit=apollo-11&view=surface&walk=NaN,99,4,0';applyLink();
    assert(visit.walk&&Number.isFinite(visit.walk.x));
    $('#walk-earth').onclick();assert(visit.walk.tilt>1&&visit.walk.zoom>2);
    key('keydown','r');assert(visit.walk.zoom===1);
    location.hash='#visit=moonwalk&layers=0111';applyLink();assert(!visit.walk,'respect the model toggle');
    location.hash='#visit=change-6&view=surface';applyLink();
    assert(visit.walk?.site===siteById('change-6'));
    location.hash='#visit=earth';applyLink();assert(!visit.walk&&$('#walk').hidden);
    listeners.motion({matches:false});
    location.hash='';applyLink();selectObject(walkEntry,true);
    for(let i=0;i<6&&anim;i++)tick(anim.start+anim.ms+1);
    assert(visit.walk?.drop>0&&visit.body==='apollo-11','approach from home via the Moon');
    $('#walk-skip').onclick();assert(!visit.walk.drop);
    $('#walk-orbit').onclick();assert(visit.walk.lifting);
    for(let i=0;i<70;i++)tick(last+85);
    assert(!visit.walk&&visit.body==='apollo-11','lift to the same site');
    location.hash='#visit=moon';applyLink();$('#walk-enter').onclick();stopMove();tick(last+5000);
    assert(!visit.walk,'manual takeover cancels landing');
    location.hash='';applyLink();listeners.motion({matches:true});
    console.log('Lunar walk entry, navigation, URL restoration and ascent passed.');
  }
  {
    for(const site of lunarSites){
      const region=walkGround(site,readWalkGrid(site));
      const s=walkModel(region,walkMesh(region));
      const seededGeometry=[
        [2191867703,362128211],[4234066474,411372723],[2018103310,1851962870],[3883709366,881304547]
      ];
      function stoneSignature(vertices){
        const values=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.length);
        let h=0x811c9dc5;
        for(const v of values)h=Math.imul(h^v,16777619);
        return h>>>0;
      }
      const parts=walkHardware(s),rock=walkRocks(s),local=walkRockField(s);
      assert.deepEqual([stoneSignature(rock),stoneSignature(local)],seededGeometry[s.index],'same rocks, faces and materials at each site');
      const packed=walkStoneBuffer(1);
      for(let j=0;j<5;j++)walkStone(s,packed,rng(90+j),2+j,7,.18,true);
      assert.equal(packed.finish().length,5*5*9*12,'polar tiles may grow beyond the initial estimate');
      assert(rock.buffer.byteLength<=rock.byteLength*1.28);
      assert(local.byteLength>1000000&&local.buffer.byteLength===local.byteLength);
      assert(parts.length%36===0&&rock.length%36===0&&parts.length>25000);
      let top=0,near=0,cells=0;
      const goal=s.spots[1];
      for(let i=0;i<parts.length;i+=12){
        const x=parts[i],y=parts[i+1],z=parts[i+2];
        assert(Number.isFinite(x+y+z)&&hypot(x,z)<19&&y>=walkFloor(s.mesh,x,z)-.5,'well-formed lander');
        top=max(top,y);
        if(hypot(x-goal.x,z-goal.z)<.75)near++;
        if(parts[i+11]===3)cells++;
        close(hypot(parts[i+3],parts[i+4],parts[i+5]),1,'unit hardware normals',.0001);
      }
      assert(top>[5.8,2.8,3.6,1.92][s.index]&&near>60,'equipment visible at the indicated location');
      if(s.index)assert(cells>40,'solar wings');
      assert(rock.length>1000&&rock.every(Number.isFinite));
      if(s.index===1)assert(walkTracks(s).length>400,'rover tracks');
      walkPrint(s);assert(walkTracks(s).length>90,'boot tread geometry');
    }
    console.log('Lander assemblies, surface instruments, stones and tracks passed.');
  }
  {
    const a=walkGrain(),b=walkGrain();
    assert(a.length===256*256*4&&a.every((v,i)=>v===b[i]),'stable regolith when the viewer moves');
    const region=walkGround(lunarSites[1],readWalkGrid(lunarSites[1]));
    const s=walkModel(region,walkMesh(region));
    const first=walkCamera(s,640,360);
    const frame=walkShadows(s);
    close(dot(frame.up,frame.side),0,'orthogonal shadow map');
    close(dot(frame.up,s.sun),0,'sun on depth axis');
    const pixel=walkRaster(s,first,240,135);
    let lit=0,sky=0,gold=0;
    for(let i=0;i<pixel.length;i+=4){
      if(!pixel[i+3])sky++;
      else if(pixel[i]>80)lit++;
      if(pixel[i]>100&&pixel[i]>pixel[i+2]*1.5)gold++;
    }
    assert(sky>3200&&lit>2400&&gold>16,'software horizon, sunlit ground and lander');
    s.yaw+=PI*.5;
    const second=walkRaster(s,walkCamera(s,640,360),240,135);
    assert(second.some((v,i)=>v!==pixel[i]),'turn in the 3D world');
    // Reject a face only if every vertex is beyond the same edge.
    const fixture={verts:new Float32Array([[-3,0,1],[0,0,1],[3,0,1],[0,-3,1],[0,3,1],[0,0,.01]].flatMap(v=>v.concat([0,1,0])))};
    const masks=walkClipMasks(fixture,{eye:[0,0,0],right:[1,0,0],up:[0,1,0],forward:[0,0,1]},2,2,1);
    assert.equal(masks[1],0);
    assert(masks[0]&&masks[2]&&masks[3]&&masks[4]&&masks[5]);
    assert(!(masks[0]&masks[2])&&!(masks[3]&masks[4]));
    const ordinary=walkClipMasks;
    walkClipMasks=()=>null;
    const unculled=walkRaster(s,walkCamera(s,640,360),240,135);
    walkClipMasks=ordinary;
    assert.deepEqual(unculled,second,'software visibility rejection leaves every visible pixel unchanged');
    const shadow=Float32Array.of(-1,3,3,-1);
    close(walkShadowCover(shadow,2,.25,.25,.5),.375,'filter depth comparisons at a caster edge');
    assert.equal(walkShadowCover(shadow,2,.25,.25,4),0,'higher surfaces are not darkened');
    assert.equal(walkShadowCover(shadow,2,-2,.25,-10),0);
    const ctx={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})};
    const cache=walkRasterTarget(s,ctx,240,135),cam=walkCamera(s,640,360);
    const out=walkRaster(s,cam,240,135,false,cache);
    assert.equal(out,cache.frame.data);
    assert.deepEqual(out,second,'software output matches a fresh frame');
    assert.equal(walkRasterTarget(s,ctx,240,135),cache);
    out.fill(0);cache.depth.fill(Infinity);cache.solar.fill(Infinity);
    assert.deepEqual(walkRaster(s,cam,240,135,false,cache),second,'clear all three buffers on reuse');
    assert.notEqual(walkRasterTarget(s,ctx,135,240),cache);
    console.log('Lunar materials, shadow frame and 3D software view passed.');
  }
  {
    const lunarView=(id)=>{
      location.hash='#visit='+id+'&view=surface';applyLink();return visit.walk;
    };
    const s=lunarView('apollo-11');
    const before=[s.yaw,s.tilt,s.zoom];
    $('#walk-earth').onclick();
    assert(s.earthFocus&&s.tilt>1,'aim at Earth');
    $('#walk-earth').onclick();
    vector([s.yaw,s.tilt,s.zoom],before,'return to the previous ground framing');
    for(const name of ['apollo-11','change-4','change-6','blue-ghost']){
      const w=lunarView(name);
      for(const [width,height] of [[320,568],[390,844],[1280,720],[812,375]]){
        const c=walkCamera(w,width,height);
        const craft=walkHardware(w);
        let left=width,right=0,feet=0,head=height;
        for(let i=0;i<craft.length;i+=12){
          if(w.index===0&&hypot(craft[i],craft[i+2])>8)continue;
          const p=c.project(craft.subarray(i,i+3));
          left=min(left,p.x);right=max(right,p.x);head=min(head,p.y);feet=max(feet,p.y);
        }
        assert(left>3&&right<width-3&&head>height*.086&&feet<height*.83,'fit the craft in the visor · '+name+' '+width+'×'+height+' '+[left,right,head,feet]);
      }
      const dots=walkMapLayout(w,600,366);
      for(let i=0;i<dots.length;i++)for(const p of dots.slice(0,i)){
        const q=dots[i];
        assert(hypot(p.u-q.u,p.v-q.v)>=34,'separate the numbered pins from each other and the hiker');
      }
      assert(walkSuit(w).length>1000);
    }
    location.hash='';applyLink();
    console.log('Visor composition, map spacing, suit silhouette and Earth return passed.');
  }
  {
    const glass=$('#walk-glass'),capture=glass.setPointerCapture;
    glass.setPointerCapture=()=>{};
    const drag=(s,type,dx,dy)=>{
      const p={pointerType:type,pointerId:211,button:0,clientX:243,clientY:196};
      const old=walkCamera(s,W,H),heading=s.yaw,tilt=s.tilt;
      glass.onpointerdown(p);
      p.clientX+=dx;p.clientY+=dy;
      glass.onpointermove(p);
      const next=walkCamera(s,W,H);
      if(dx)assert(dot(next.forward,old.right)*dx>0,'turn towards the moving pointer');
      if(dy)assert(dot(next.forward,old.up)*dy<0,'look up when swiping up');
      glass.onpointerup({...p,type:'pointerup'});
      assert(!s.touches.size&&!s.info,'a look gesture is not a tap');
      return [shortAngle(s.yaw-heading),s.tilt-tilt];
    };
    const test=(s,type)=>{
      const initial=[s.yaw,s.tilt],pos=[s.x,s.z,s.rover?.heading];
      const first=drag(s,type,61,0);
      drag(s,type,-61,0);drag(s,type,0,-32);drag(s,type,0,32);
      close(shortAngle(s.yaw-initial[0]),0,'horizontal look round trip');
      close(s.tilt,initial[1],'vertical look round trip');
      assert.deepEqual([s.x,s.z,s.rover?.heading],pos,'looking does not move or steer the rover');
      const zoom=s.zoom;s.zoom*=2;
      const second=drag(s,type,61,0);
      close(first[0],2*second[0],'zoom scales camera response');
      drag(s,type,-61,0);s.zoom=zoom;
    };
    location.hash='#visit=yutu-2&start=ground';applyLink();
    const s=visit.walk;
    test(s,'touch');test(s,'mouse');
    const a={pointerId:1,button:0,clientX:210,clientY:180},b={...a,pointerId:2,clientX:310};
    const view=[s.yaw,s.tilt],zoom=s.zoom;
    glass.onpointerdown(a);glass.onpointerdown(b);
    glass.onpointermove({...b,clientX:350});
    glass.onpointerup({...b,type:'pointerup'});glass.onpointerup({...a,type:'pointerup'});
    assert.deepEqual([s.yaw,s.tilt],view,'a pinch only changes zoom');
    assert(s.zoom>zoom);
    $('#walk-drive').onclick();
    assert(s.driving);test(s,'touch');test(s,'mouse');
    $('#walk-drive').onclick();
    moonStart(s);
    assert(s.flight);test(s,'touch');
    glass.setPointerCapture=capture;
    location.hash='';applyLink();
    console.log('First-person drag direction, zoom, pinch, rover steering and free flight passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=yutu-2';applyLink();
    const s=visit.walk;
    assert(s&&s.site.id==='change-4'&&s.rover&&s.target===1,'the rover search opens its own landing site');
    const r=s.rover,at=[s.x,s.z,s.distance],head=r.heading,original=[r.x,r.z];
    $('#walk-drive').onclick();
    assert(s.driving&&s.zoom===1&&!s.drop&&!walkJump(s));
    const view=walkCamera(s,1280,720);
    assert(hypot(view.eye[0]-r.x,view.eye[2]-r.z)<1&&view.eye[1]-walkFloor(s.mesh,r.x,r.z)<1.65);
    key('keydown','w');
    for(let i=0;i<22;i++)tick(last+80);
    key('keydown','d');
    for(let i=0;i<9;i++)tick(last+80);
    key('keyup','d');key('keyup','w');
    for(let i=0;i<8;i++)tick(last+80);
    assert(r.range>2&&r.heading!==head&&r.track.length>10&&r.speed===0);
    vector([s.x,s.z,s.distance],at,'remote driving leaves boots behind');
    assert(hypot(r.x-original[0],r.z-original[1])>2);
    const wheels=roverPose(s);
    for(const w of wheels.feet)close(w[1]-walkFloor(s.mesh,w[0],w[2]),.182,'wheel center on local terrain');
    assert(wheels.feet.length===6);
    const parked=[r.x,r.z,r.heading];
    save();saveTimer();assert(location.hash.includes('rover='));
    applyLink();
    const b=visit.walk;
    assert(b.driving&&b.site.id==='change-4');
    for(const [i,k] of ['x','z','heading'].entries())close(b.rover[k],parked[i],'rover bookmark',.0001);
    key('keydown','Escape');
    assert(!b.driving&&visit.walk===b&&b.target===1,'leave the controls at the same place on foot');
    vector([b.x,b.z,b.distance],at,'the parked rover persists independently of the observer');
    $('#walk-drive').onclick();key('keydown','w');tick(last+80);listeners.blur();
    assert(!b.keys.size&&!b.rover.speed);
    location.hash='#visit=apollo-11&view=surface&rover=7,12,0,1';applyLink();
    assert(!visit.walk.driving&&!visit.walk.rover);
    location.hash='';applyLink();
    console.log('Yutu 2 camera, six-wheel contact, steering and parking passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=yutu-2&start=ground';applyLink();
    const s=visit.walk,r=s.rover;
    assert(!s.driving&&!s.follow&&hypot(s.x-r.x,s.z-r.z)<4,'named rover opens close enough to inspect');
    function inFrame(s,w,h){
      const c=walkCamera(s,w,h),parts=walkVehicle(s);
      for(let i=0;i<parts.length;i+=12){
        const q=c.project([parts[i],parts[i+1],parts[i+2]]);
        assert(q.depth>.05&&q.x>w*.035&&q.x<w*.965&&q.y>h*.045&&q.y<h*.955,'keep the entire rover visible at '+w+' × '+h);
      }
    }
    for(const [w,h] of [[320,568],[390,844],[844,390],[1280,720]])inFrame(s,w,h);
    $('#walk-drive').onclick();
    assert(s.driving&&!s.follow);
    const feet=[s.x,s.z,s.air],mast=walkCamera(s,390,844);
    vector(mast.eye,roverPose(s).camera,'the mast stays the default');
    s.yaw=shortAngle(s.yaw+.36);s.tilt=-.19;s.zoom=1.6;
    $('#walk-follow').onclick();
    assert(s.driving&&s.follow&&s.zoom===1);
    for(const [w,h] of [[320,568],[390,844],[844,390],[1280,720]])inFrame(s,w,h);
    const angle=shortAngle(s.yaw-r.heading);
    for(let i=0;i<35;i++)driveRover(s,.04,.55,1,false);
    close(shortAngle(s.yaw-r.heading),angle,'keep the viewer’s relative bearing as the rover turns',1e-6);
    vector([s.x,s.z,s.air],feet,'the observer stays on the ground');
    const parked=[r.x,r.z,r.heading,r.range];
    key('keydown','b');key('keyup','b');
    assert(!s.follow&&s.driving);
    close(shortAngle(s.yaw-r.heading),.36,'remember mast pan');
    close(s.tilt,-.19,'remember mast elevation');assert.equal(s.zoom,1.6);
    assert.deepEqual([r.x,r.z,r.heading,r.range],parked,'camera swaps never move the rover');
    $('#walk-follow').onclick();
    for(let i=0;i<32;i++){
      s.yaw=i*TAU/32;s.tilt=.13;
      const cam=walkCamera(s,390,844),[x,y,z]=cam.eye;
      assert(y-walkFloor(s.mesh,x,z)>.13,'camera above the ground');
      const center=cam.project(yutuAimPoint(s));
      close(center.x,195,'centered follow bearing',.01);
      close(center.y,422,'centered follow altitude',.01);
    }
    walkAction(s);
    close(shortAngle(s.yaw-r.heading),0,'reset behind the vehicle');
    const h=walkHash();
    assert(h.includes('&camera=follow'));
    location.hash='#visit=change-4'+h;applyLink();
    assert(visit.walk.driving&&visit.walk.follow);
    key('keydown','Escape');key('keyup','Escape');
    assert(!visit.walk.driving&&!visit.walk.follow);
    location.hash='#visit=yutu-2&camera=follow';applyLink();
    assert(visit.walk.driving&&visit.walk.follow);
    location.hash='#visit=change-6&view=surface&camera=follow';applyLink();
    assert(!visit.walk.driving&&!visit.walk.follow&&!visit.walk.portrait);
    location.hash='';applyLink();
    console.log('Yutu 2 approach, mast and follow cameras, terrain clearance and saved poses passed.');
  }
  {
    const site=lunarSites[1],g=walkGround(site,readWalkGrid(site));
    const s=walkModel(g,walkMesh(g));
    s.driving=true;s.bootView={...s.spawn};
    const observer=walkSuit(s);
    assert(observer.length%36===0&&observer.every(Number.isFinite));
    assert(observer.some((v,i)=>i%12===11&&v===9),'the external explorer has a reflective visor');
    const original=walkVehicle(s),model=s.rover.model;
    assert.equal(model.wheels.length,6);
    assert(model.mast>0&&model.mast<original.length&&model.mast%36===0);
    let left=0,right=0,thermal=0;
    for(let i=0;i<model.src.length;i+=12){
      const [x,y,z,nx,ny,nz,u,v,r,g,b,m]=model.src.subarray(i,i+12);
      assert(hypot(x,z)<1.66,'both wings fit inside the rover collision envelope');
      close(hypot(nx,ny,nz),1,'rover unit normal',.0001);
      assert.notEqual(m,2,'the moving body uses local material coordinates');
      if(m===12){thermal++;assert(u>=0&&u<=1&&v>=0&&v<=1)}
      if(m===3){
        if(x<0)left++;else right++;
        assert(y>.67&&ny>.89,'solar cells face up and lie above the support arms');
      }
    }
    assert(left===right&&right>=12&&thermal>80);
    assert(original.length<360000,'keep rover geometry affordable on mobile');
    for(const {wheel,start,end} of model.wheels){
      assert(start<end&&end<=model.mast);
      for(let i=start;i<end;i+=12){
        const v=model.src;
        const reach=hypot(v[i+1]-wheel[1],v[i+2]-wheel[2]);
        assert(reach<=.183,'ribs stay within the rolling radius');
      }
    }
    const rig=yutuModel(s.rover),vehicle=rig.src.slice(),bones=rig.bones.slice();
    assert.equal(rig,model);
    assert.equal(bones.length,vehicle.length/12);
    assert.deepEqual([...new Set(bones)].sort((a,b)=>a-b),Array.from({length:13},(_,i)=>i+1));
    const parkedPose=roverPose(s);
    const parked=walkVehicle(s).slice();
    driveRover(s,.08,-1,1,false);
    const driven=walkVehicle(s);
    for(let i=0;i<driven.length;i+=12){
      for(let j=i+6;j<i+12;j++)assert.equal(driven[j],parked[j],'texture and finish travel with the body');
    }
    assert.equal(yutuModel(s.rover),rig,'one immutable rover rig for every frame of a drive');
    assert.deepEqual(rig.src,vehicle);assert.deepEqual(rig.bones,bones);
    for(const state of [s,{...s,rover:{...s.rover,x:24.78,z:25,heading:-1.33}}]){
      const patch=yutuFootprint(state),vehicle=state.rover;
      for(const [x,,z] of roverPose(state).feet){
        assert(yutuContact(patch,x,z)<.14,'shadow closes at each wheel even after steering');
        assert(yutuContact(patch,x+.302*cos(vehicle.heading),z+.302*sin(vehicle.heading))>.95,'narrow contact at the tread');
      }
      assert.equal(yutuContact(patch,vehicle.x+2,vehicle.z),1);
      assert.equal(yutuContact(yutuFootprint({...state,wild:true}),vehicle.x,vehicle.z),1);
    }
    const activePose=roverPose(s);
    assert(hypot(...add(activePose.origin,parkedPose.origin,-1))>0);
    for(const [i,part] of rig.wheels.entries()){
      for(let j=part.link;j<part.end;j+=12){
        const bone=bones[j/12];
        if(bone===1)continue;
        assert.equal(bone,(j>=part.start?2:8)+i);
        const at=[driven[j],driven[j+1],driven[j+2]];
        const next=add(at,activePose.feet[i],-1);
        const v=vehicle.subarray(j,j+3);
        const local=add(v,part.wheel,-1);
        close(hypot(...local),hypot(...next),'wheel or suspension clearance',.0001);
      }
    }
    assert.equal(driven.length,parked.length);
    assert(driven.every(Number.isFinite)&&driven.some((q,i)=>q!==parked[i]));
    assert.equal(walkSuit(s),observer,'the operator is stationary while the vehicle moves');
    for(let i=0;i<64;i++)driveRover(s,.08,.25,1,true);
    assert(walkTracks(s).every(Number.isFinite));
    const stopped=roverPose(s),r=s.rover;
    assert(Math.abs(dot(stopped.X,stopped.Y))<1e-8&&Math.abs(dot(stopped.Y,stopped.Z))<1e-8);
    assert(hypot(r.x-s.x,r.z-s.z)>=1.66-1e-7);
    close(walkStops[site.id][1].x,2.65,'each simulation has its own vehicle');
    console.log('Dynamic rover chassis, stationary observer and track geometry passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=apollo-11&view=surface&walk=-6.23,14.96,0.41,-0.39,1,0,1';applyLink();
    const s=visit.walk;
    const boots=[s.x,s.z,s.yaw,s.tilt,s.zoom];
    key('keydown','e');
    assert(!$('#walk-laser').hidden&&s.echo&&s.echo.kind==='record');
    $('#walk-pulse').onclick();
    assert(s.echo.running&&s.echo.elapsed===0);
    const start=s.echo.start;
    tick(start+1210);
    assert(s.echo.running&&s.echo.stage==='out');
    tick(start+1300);
    assert(s.echo.running&&s.echo.stage==='back');
    tick(start+2496);
    assert(!s.echo.running&&s.echo.stage==='done');
    close(s.echo.elapsed,2.49596311,'historic timing');
    assert($('#walk-duration').textContent.includes('2.49596311'));
    $('#walk-mean').onclick();
    $('#walk-pulse').onclick();
    tick(s.echo.start+2600);
    close(s.echo.elapsed*299792.458/2,384400,'mean distance example',.000001);
    for(const [w,h] of [[1280,720],[390,844],[568,320]]){
      const c=walkCamera(s,w,h),o=s.spots[1];
      const q=c.project([o.x,walkFloor(s.mesh,o.x,o.z)+o.h,o.z]);
      assert(q.depth>0&&q.x<w-20&&q.x>20&&q.y<h-20&&q.y>20);
      assert(w>h?q.x>Math.min(.5*w,368):q.y<h*.43);
    }
    $('#walk-pulse').onclick();key('keydown','Escape');
    assert(!s.echo&&!s.info);
    vector([s.x,s.z,s.yaw,s.tilt,s.zoom],boots,'ranging preserves the eye and the walk');
    location.hash='#visit=change-6&view=surface&walk=-2.4,10.65,0,-0.02,1,0,1';applyLink();
    key('keydown','e');assert(!visit.walk.echo&&$('#walk-laser').hidden);
    location.hash='';applyLink();
    console.log('Measured lunar laser echo, calculated example and instrument framing passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=change-4&view=surface';applyLink();
    const s=visit.walk;
    key('keydown','m');
    $('#walk-wide').onclick();
    const chart=walkMapFrame(s,600,366,true);
    assert(chart.extent>=walkLimit);
    assert(!walkSurveyPoint(s,420,0),'outside the walk radius');
    assert(walkSurveyPoint(s,-3,-16));
    const pin=s.waypoint;
    assert(pin&&pin.h===0&&Number.isFinite(pin.elevation));
    close(pin.elevation,walkHeight(s.ground.field,-3,-16),'pin reads survey, not simulated soil');
    const saved=[s.x,s.z];
    $('#walk-mark-go').onclick();
    assert(s.route&&!s.info&&s.target===3&&s.route.points.length>1,'route avoids lander');
    for(let i=0;i<320&&s.route;i++){
      tick(last+80);
      for(const o of s.obstacles)assert(hypot(o.x-s.x,o.z-s.z)>=o.r-.0001,'clearance');
    }
    assert(!s.route&&hypot(s.x-pin.x,s.z-pin.z)<2.5,'reach the marked survey point');
    assert(hypot(s.x-saved[0],s.z-saved[1])>25);
    save();saveTimer();assert(location.hash.includes('&pin='));
    applyLink();
    const b=visit.walk;
    assert.equal(b.target,3);close(b.waypoint.x,pin.x,'pinned photograph');
    key('keydown','m');assert(walkSurveyPoint(b,42,-51));
    $('#walk-mark-go').onclick();tick(last+80);assert(b.route);
    key('keydown','d');assert(!b.route&&b.keys.has('d'),'manual input takes over');
    key('keyup','d');key('keydown','m');
    $('#walk-mark-clear').onclick();assert(!b.waypoint&&b.target!==3);
    location.hash='#visit=apollo-11&view=surface&walk=5,12.7,0,0,1,0,3&pin=500,0';applyLink();
    assert(!visit.walk.waypoint&&visit.walk.target<3,'ignore pins beyond the site');
    location.hash='';applyLink();
    console.log('Survey waypoints, obstacle avoidance, steering takeover and pin links passed.');
  }
  {
    const site=lunarSites[1],raw=window.LOLA[site.id];
    delete site.relief;delete window.LOLA[site.id];
    site.requested=true;
    location.hash='#visit=change-4&view=surface';applyLink();
    const s=visit.walk,mesh=s.mesh;
    assert(!s.hasHorizon);
    const before=[s.x,s.z,walkFloor(mesh,s.x,s.z)];
    window.LOLA[site.id]=raw;
    tick(last+30);
    assert(s.hasHorizon&&s.mesh!==mesh,'decode late LOLA data even after leaving the orbital view');
    vector(before,[s.x,s.z,walkFloor(s.mesh,s.x,s.z)],'late horizon never moves the observer');
    const loaded=s.mesh;tick(last+30);assert.equal(s.mesh,loaded);
    location.hash='';applyLink();
    console.log('Delayed orbital terrain joins the walk without moving the visitor.');
  }
  {
    location.hash='#visit=change-6&view=surface&walk=-2.4,10.65,0.164,-0.025,1,0,0';applyLink();
    const s=visit.walk,home=[s.x,s.z,s.yaw,s.tilt,s.zoom];
    key('keydown','v');
    assert(s.portrait&&!s.driving&&!walkJump(s),'mini rover camera, not a second drivable rover');
    const p=s.spots[1],parts=walkGeometry(s).parts;
    for(const [w,h] of [[1280,720],[390,844],[568,320],[320,667]]){
      const c=walkCamera(s,w,h);
      assert(hypot(c.eye[0]-p.x,c.eye[2]-p.z)<.5&&c.eye[1]-walkFloor(s.mesh,p.x,p.z)<.5);
      for(let i=0;i<parts.length;i+=12){
        const q=c.project([parts[i],parts[i+1],parts[i+2]]);
        assert(q.depth>0&&q.x>=0&&q.x<w&&q.y>0&&q.y<h,'lander fits the mini rover camera');
      }
      const size=walkPhotoSize(w,h);
      assert(size.w*size.h<=4100000&&Math.abs(size.w/size.h-w/h)<.002);
    }
    key('keydown','w');tick(last+75);key('keyup','w');
    vector([s.x,s.z,s.distance],[home[0],home[1],0],'camera cannot move the visitor');
    save();saveTimer();assert(location.hash.includes('camera=rover'));
    key('keydown','escape');
    assert(!s.portrait&&!s.info);
    for(const [k,n] of ['x','z','yaw','tilt','zoom'].entries())close(s[n],home[k],'restored boots');
    location.hash='#visit=apollo-11&view=surface&camera=rover';applyLink();
    assert(!visit.walk.portrait);
    location.hash='';applyLink();
    console.log('Far-side mobile camera, photo resolution and view restoration passed.');
  }
  {
    const footprints=[
      [[3.02,0],[0,3.08],[-3.04,0]],
      [[.56,2.86],[-.54,3.32],[3.38,.28],[-2.8,-.36]],
      [[2.75,2.33],[2.64,2.8],[4,.31],[-3.6,-.28]],
      [[0,0],[1.1,-1.1],[-1.1,-1.1],[1.1,1.1],[-1.1,1.1]]
    ];
    for(const site of lunarSites){
      const g=walkGround(site,readWalkGrid(site)),s=walkModel(g,walkMesh(g));
      for(const [x,z] of footprints[s.index])assert(!walkClear(s,x,z),site.id+' exposed equipment');
      for(let j=0;j<16;j++){
        const q={x:sin(j*PI/8)*12,z:cos(j*PI/8)*12};
        const path=walkPath(s,q);
        assert(path&&path.at(-1)===q,'route around equipment');
        for(let k=0;k<path.length;k++)assert(walkLine(s,k?path[k-1]:s,path[k]));
      }
      for(let i=0;i<7;i++)for(let j=0;j<7;j++){
        s.x=(i-3)*1.027;s.z=(j-3)*1.137;walkBound(s);
        assert(walkClear(s,s.x,s.z),'a restored position must be outside all hardware');
      }
    }
    console.log('Clear paths around ladder, ramps, solar panels and sampling arm passed.');
  }
  {
    const picker=$('#walk-picker');
    picker.showModal=()=>picker.open=true;picker.close=()=>picker.open=false;
    const query=document.querySelectorAll;
    const previews=[{complete:true,naturalWidth:536},{complete:false},{complete:true,naturalWidth:0}];
    for(const [i,img] of previews.entries()){
      img.dataset={map:'preview-'+i};
      img.removeAttribute=key=>{delete img[key]};
    }
    document.querySelectorAll=k=>k==='#walk-sites img'?previews:query(k);
    $('#walk-pick').onclick();picker.close();picker.onclose();
    assert(previews[0].src&&!previews[1].src&&!previews[2].src);
    $('#walk-pick').onclick();picker.onclose();
    assert(previews.every(img=>img.src===img.dataset.map),'retry if the picker reopens');
    picker.close();document.querySelectorAll=query;
    listeners.motion({matches:true});
    for(const site of lunarSites){
      $('#walk-pick').onclick();
      assert(picker.open,'home page landing picker');
      $('#land-'+site.id).onclick();
      assert(!picker.open&&visit.walk?.site===site&&!visit.walk.drop);
      const s=visit.walk,zoomBefore=state.zoom;
      zoom(-.24);close(state.zoom,zoomBefore,'wheel stays local');
      assert(!pendingZoom&&s===visit.walk);
      key('keydown','escape');
      location.hash='';applyLink();
    }
    listeners.motion({matches:false});
    $('#walk-pick').onclick();$('#walk-fly').onclick();$('#land-change-4').onclick();
    assert(anim?.land==='change-4');
    for(let i=0;i<30&&!visit.walk;i++)tick(last+2000);
    assert(visit.walk?.site===lunarSites[1]&&visit.walk.drop>0,'flight and approach connect');
    location.hash='';applyLink();listeners.motion({matches:true});
    console.log('Landing chooser, direct visits, transfer and wheel isolation passed.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk,goal=s.spots[1],cta=$('#walk-ranging');
    assert(!cta.hidden&&typeof cta.onclick==='function','a laser experiment is visible on arrival at Eagle');
    cta.onclick();
    tick(last+70);
    assert(s.route&&!s.info&&s.target===1);
    key('keydown','Escape');
    assert(!s.route&&!s.info&&s===visit.walk,'an experiment walk can be cancelled');
    cta.onclick();
    for(let i=0;i<145&&s.route;i++)tick(last+70);
    assert(!s.route&&s.echo&&s.info==='object','reach the instrument and open the timer');
    assert(s.x<goal.x&&s.z>goal.z&&hypot(goal.x-s.x,goal.z-s.z)<2.65,'see the face of the reflector');
    key('keydown','Escape');
    assert(!s.info&&!s.echo);
    cta.onclick();
    assert(s.echo&&!s.route,'reopen the nearby experiment without walking');
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    assert(cta.hidden,'the Apollo experiment stays on the near side');
    location.hash='';applyLink();
    console.log('Discoverable lunar ranging, guided approach and cancellation passed.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    const s=visit.walk;
    assert(!walkCamera(s,1280,720).gear,'normal sight lines remain clear');
    s.tilt=-1.52;
    const c=walkCamera(s,1280,720);
    assert(c.gear,'looking down reveals the suit');
    const pair=walkPose(s),v=walkBoots(s);
    assert(v.length%36===0&&v.length>18000&&v.every(Number.isFinite));
    assert.equal(walkBoots(s),v,'still pose reuses geometry');
    for(const {foot} of pair){
      const x=s.x+foot[0]*cos(s.yaw)-foot[2]*sin(s.yaw);
      const z=s.z+foot[0]*sin(s.yaw)+foot[2]*cos(s.yaw);
      close(walkFloor(s.mesh,s.x,s.z)+foot[1]-.115,walkFloor(s.mesh,x,z),'a boot rests on its own grade',.0001);
      for(const [w,h] of [[390,844],[1280,720]]){
        const p=walkCamera(s,w,h).project([x,walkFloor(s.mesh,x,z)+.1,z]);
        assert(p.depth>0&&p.x>.12*w&&p.x<.88*w&&p.y>.4*h&&p.y<h*.88,'feet remain in view');
      }
    }
    for(let i=0;i<12;i++)walkStep(s,1/60,0,1);
    const moved=walkPose(s);
    assert(moved[0].foot[2]*moved[1].foot[2]<0,'opposite steps');
    assert.notEqual(walkBoots(s),v);
    walkJump(s);for(let i=0;i<59;i++)walkStep(s,1/60,0,0);
    assert(walkPose(s).every(p=>p.foot[1]>.2),'draw feet up in a jump');
    toggleRover(s);s.tilt=-1.51;assert(!walkCamera(s,1280,720).gear);
    location.hash='';applyLink();
    console.log('First-person boots, ground contact, stride, tuck and camera separation passed.');
  }
  {
    const ground=walkGround(lunarSites[1],readWalkGrid(lunarSites[1]));
    const s=walkModel(ground,walkMesh(ground));
    const survey=walkHeight(s.ground.field,90,-256);
    assert.equal(typeof walkRockField,'function','walkable terrain includes detail beyond the landing area');
    s.x=90;s.z=-256;
    const base=walkRockField(s);
    assert.equal(walkRockField(s),base,'a stationary view reuses the patch');
    let local=0;
    for(let k=0;k<base.length;k+=12){
      const d=hypot(base[k]-s.x,base[k+2]-s.z);
      if(d<12)local++;
      assert(d<96&&base[k+11]===7,'bounded local stone geometry');
    }
    assert(local>300&&base.length<1250000&&base.every(Number.isFinite));
    const adjacent=s.stones.tiles.get('4,-13');
    s.x=101;walkRockField(s);
    assert(adjacent&&s.stones.tiles.get('4,-13')===adjacent,'overlapping tiles keep their geometry');
    s.x=-280;s.z=172;walkRockField(s);
    assert.equal(s.stones.tiles.size,25,'bounded cache');
    s.x=90;s.z=-256;
    const revisit=walkRockField(s);
    assert(revisit.length===base.length&&revisit.every((n,i)=>n===base[i]),'stones remain fixed after eviction');
    close(walkHeight(s.ground.field,90,-256),survey,'procedural detail leaves measured height alone');
    s.driving=true;s.rover.x=320;s.rover.z=0;
    assert(walkRockField(s)!==revisit&&s.stones.tiles.has('16,0'),'the active rover has its own ground detail');
    console.log('Stable local rock detail throughout the walking and driving area passed.');
  }
  {
    assert.equal(typeof walkSoftwareMesh,'function','software uses the same floor as the visitor');
    for(const [i,x,z] of [[0,-272,-168],[1,296,-24],[2,-72,-312]]){
      const site=lunarSites[i],ground=walkGround(site,readWalkGrid(site));
      const s=walkModel(ground,walkMesh(ground));
      for(const [u,v] of [[x,z],[x+.43,z-1.9],[3.913,6.42],[39.6,7],[96.21,5.6]]){
        s.x=u;s.z=v;
        const proxy=walkSoftwareMesh(s);
        assert.equal(proxy,walkSoftwareMesh(s),'cache the local software mesh');
        assert(proxy.faces.length<200000,'stay within the software triangle budget');
        for(const [a,b] of [[0,0],[.2,-.6],[-.8,.49],[1.96,-1.44]]){
          close(walkFloor(proxy,u+a,v+b),walkFloor(s.mesh,u+a,v+b),'visually and physically consistent ground',.00002);
        }
      }
      if(s.rover){
        s.driving=true;s.rover.x=x;s.rover.z=z;
        close(walkFloor(walkSoftwareMesh(s),x,z),walkFloor(s.mesh,x,z),'rover camera clearance',.00002);
      }
    }
    console.log('Software grade underfoot, crater clearance and rollover to the rover passed.');
  }
  {
    for(const site of lunarSites){
      const f=readWalkGrid(site),ground=walkGround(site,f),mesh=walkMesh(ground);
      const pitch=f.step===2?2:4;
      for(const sign of [-1,1])for(let j=4;j<=356;j+=pitch){
        const x=sign*j,z=sign*3*pitch;
        close(walkFloor(mesh,x,z),ground.height(x,z),'retain survey spacing away from the lander at '+site.id,.00005);
        close(walkFloor(mesh,z,x),ground.height(z,x),'retain survey spacing along both axes',.00005);
      }
      for(const {extent,step} of mesh.rings.slice(0,-1)){
        const k=step*3;
        close(walkFloor(mesh,k,extent),walkFloor(mesh,k,extent+1e-7),'stitch the next ring',.0001);
        close(walkFloor(mesh,-extent,k),walkFloor(mesh,-extent-1e-7,k),'stitch western edge',.0001);
      }
      assert(mesh.faces.length%6===0&&mesh.faces.every(i=>i<mesh.verts.length/6));
    }
    console.log('Survey sampling across the full walkable radius and seamless horizon rings passed.');
  }
  {
    listeners.motion({matches:true});
    location.hash='#visit=change-4&view=surface';applyLink();
    const s=visit.walk;
    s.yaw+=PI;
    $('#walk-pin').onclick();
    assert(!s.info&&abs(shortAngle(s.yaw-Math.atan2(-s.x,s.z)))<.01,'off-screen badge turns toward the lander');
    $('#walk-pin').onclick();assert.equal(s.info,'object','inspect only when the marker is in sight');
    key('keydown','Escape');
    s.zoom=7;s.tilt=.96;
    $('#walk-pin').onclick();
    assert(!s.info&&s.zoom===1,'restore the object after looking away through magnification');
    location.hash='';applyLink();
    console.log('Off-screen labels reacquire landmarks before inspection passed.');
  }
  {
    assert.equal(typeof moonFrame,'function','a shared lunar surface reference frame');
    const sites=lunarSites.map(site=>moonFrame(site.lat,site.lon));
    const [a,b,c]=sites;
    for(const [p,q,distance] of [[a,b,3934420.91],[a,c,4214080.02],[b,c,631954.70]]){
      const route=moonLeg(p,q);
      close(route.length,distance,'great-circle distance',.02);
      const half=moonAlong(route,.5);
      close(moonLeg(p,half).length,distance*.5,'halfway',.02);
      close(moonLeg(q,half).length,distance*.5,'reverse direction',.02);
      const [x,z]=moonLocal(p,q);
      vector(moonFrom(p,x,z).n,q.n,'exp and log map agree');
    }
    for(const [lat,lon] of [[0,179.9998],[89.9997,-176],[-89.9994,24],[0,-180]]){
      let p=moonFrame(lat,lon);
      const a=moonFrom(p,240,-60);
      const [x,z]=moonLocal(p,a);
      close(x,240,'east across a seam',.001);close(z,-60,'north across a seam',.001);
      const inner=moonFrom(p,-.73,.58);
      close(moonLeg(p,inner).length,hypot(.73,.58),'meter-scale step',.00005);
      close(dot(a.e,a.n),0,'local tangent after crossing');
    }
    console.log('Lunar great-circle navigation, coordinate seams and local meters passed.');
  }
  {
    assert.equal(typeof readMoonTile,'function','decode native half-meter heights');
    assert(!moonField.grid,'leave global data out of local walks');
    assert.throws(()=>readLolaRegion(lolaTiles[0].subarray(1),1),'truncated global data');
    const tiles=lolaTiles.map(data=>readLolaRegion(data,1));
    const grid=mergeMoonTiles(tiles);
    checkFullField(grid);
    assert.equal(grid.length,5760*2880);
    for(const site of lunarSites){
      const region=lunarHeights(site);
      for(let j=0;j<512;j+=17)for(let i=0;i<512;i+=19){
        assert.equal(grid[(region.y+j)*5760+(region.x+i+5760)%5760],region.grid[512*j+i]);
      }
    }
    moonField.grid=grid;
    for(const y of [-90,-60.2,0,37.77,90]){
      close(moonElevation(y,180),moonElevation(y,-180),'global longitude seam',1e-6);
      if(abs(y)===90)close(moonElevation(y,0),moonElevation(y,160),'single pole',1e-6);
    }
    console.log('Global LOLA tiles match all four local fields, both poles and the date line.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    assert(s.world,'world state on foot');
    s.x=359.98;s.z=0;s.yaw=PI/2;
    walkStep(s,.08,0,1);
    assert(s.x>360&&s.world.outside&&!s.edge,'pass through the old 360 m circle');
    const start=s.world.point;
    close(moonLeg(moonSite(0),start).length,s.x,'meters from the lander',.01);
    moonTakeoff(s);
    for(let j=0;j<80;j++)moonFly(s,.05);
    assert(s.flight.height>10&&s.flight.height<50);
    key('keydown','w');moonPower(s,4);
    for(let j=0;j<160;j++)moonFly(s,.05);
    key('keyup','w');
    assert(s.flight.height>500&&moonLeg(s.world.point,start).length>10000,'accelerate away from a site');
    moonLand(s);
    const here=s.world.point;
    for(let j=0;j<300&&s.flight;j++)moonFly(s,.05);
    assert(!s.flight&&s.wild&&s.world.outside);
    close(moonLeg(here,s.world.point).length,0,'descend where stopped',.05);
    walkStep(s,.1,0,1);
    close(moonLeg(here,s.world.point).length,.167,'walk after arbitrary landing',.002);
    for(const i of [1,2,0]){
      moonDirect(s,i);
      let n=0,d=s.flight.leg.length,maxHeight=0;
      while(s.flight&&n++<940){
        const before=s.world.point,old=d;
        moonFly(s,.05);
        if(s.flight){
          d=moonLeg(s.world.point,s.flight.leg.q).length;
          assert(d<=old+.05,'guided trip always advances');
          maxHeight=max(maxHeight,s.flight.height);
        }
        assert(moonLeg(s.world.point,before).length<35000,'no surface teleport');
      }
      assert(n>60&&n<940&&s.index===i&&!s.wild&&visit.body===lunarSites[i].id,'land at the selected site');
      close(s.x,s.spawn.x,'landing east',.1);close(s.z,s.spawn.z,'landing south',.1);
      assert(maxHeight>20000&&s.mesh&&s.ground.site===s.site);
      assert(!s.world.outside&&s.spots.length===3);
    }
    location.hash='';applyLink();
    console.log('Unbounded footsteps, lunar lift, speed, landing and round trips passed.');
  }
  {
    assert.equal(typeof moonFlightGrid,'function','a curved surface under the flight camera');
    const shell=moonFlightGrid();
    assert(shell.vertices.length%3===0&&shell.indices.every(k=>k<shell.vertices.length/3));
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    const s=visit.walk;moonTakeoff(s);
    s.flight.height=130;s.tilt=-1.5;
    let c=walkCamera(s,480,270);
    close(c.eye[1]-walkFloor(s.mesh,s.x,s.z),131.66,'lift the camera',.01);
    assert(!c.gear,'no boots in front of the external flight lens');
    s.flight.height=180000;s.tilt=-.49;
    c=walkCamera(s,480,270);
    const rgba=moonAirPixels(s,c,240,135);
    let sky=0,ground=0;
    for(let k=0;k<rgba.length;k+=4)if(rgba[k+3])ground++;else sky++;
    assert(ground>8500&&sky>5800,'a curved horizon divides sky and ground');
    s.tilt=-1.5;
    assert(moonAirPixels(s,walkCamera(s,90,60),90,60).every((v,i)=>i%4!==3||v===255));
    location.hash='';applyLink();
    console.log('Flight mesh, camera altitude and curved lunar horizon passed.');
  }
  {
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    let s=visit.walk;
    const press=k=>{key('keydown',k);key('keyup',k)};
    press('n');assert.equal(s.info,'moon','open the global map');
    assert.equal(s.world.selected,1);
    assert(!$('#moon-planner').hidden);
    $('#moon-go-to').onclick();
    assert.equal(s.flight.mode,'route');
    assert.equal(s.info,'');
    for(let i=0;i<110;i++)advanceWalk(s,.05);
    const stop=s.world.point;
    press(' ');assert(s.flight.paused);
    advanceWalk(s,.05);assert.equal(s.world.point,stop);
    press(' ');press('w');
    assert.equal(s.flight.mode,'free');
    assert(!s.flight.speed&&!s.flight.leg,'interrupt a guided flight without drifting');
    const h=s.flight.height;
    press('+');assert.equal(s.flight.step,1);
    press('=');press('-');assert.equal(s.flight.step,1);
    key('keydown','e');for(let i=0;i<25;i++)advanceWalk(s,.01);key('keyup','e');
    assert(s.flight.height>h*1.3,'can climb even at 100 fps');
    const height=s.flight.height,yaw=s.yaw;
    const path='#visit='+s.site.id+walkHash();
    assert(path.includes('&glide='),'share the current position over the Moon');
    location.hash=path;applyLink();s=visit.walk;
    assert(s.flight&&s.flight.mode==='free'&&!s.flight.cruise,'reopen in a safe hover');
    close(moonLeg(stop,s.world.point).length,0,'restore location',.06);
    close(s.flight.height,height,'restore altitude',.05);
    close(s.yaw,yaw,'restore heading',.0001);
    press('g');assert.equal(s.flight.mode,'down');
    press('escape');assert.equal(s.flight.mode,'free');
    press('g');for(let i=0;i<140;i++)advanceWalk(s,.08);
    assert(s.wild&&!s.flight,'walk anywhere');
    const grounded='#visit='+s.site.id+walkHash();
    location.hash=grounded;applyLink();s=visit.walk;
    assert(s.wild&&!s.flight);
    close(moonLeg(stop,s.world.point).length,0,'restore footsteps',.08);
    press('e');press('v');press('r');assert(!s.info&&!walkRemote(s));
    close(moonLeg(stop,s.world.point).length,0,'never jump to a stale site',.08);
    press('m');assert.equal(s.info,'moon');press('escape');
    press('g');assert(s.flight,'launch away from the landers');
    press('n');$('#moon-site-2').onclick();$('#moon-go-to').onclick();
    assert.equal(s.flight.site,2);
    $('#moon-rate').onclick();assert.equal(s.flight.rate,2);
    for(let i=0;i<175;i++)advanceWalk(s,.08);
    assert(!s.flight&&s.index===2&&!$('#walk-drive').hidden);
    press('v');assert(s.portrait,'the destination rover is usable');press('v');
    location.hash='';applyLink();
    console.log('Moon map, manual takeover, control rates, URL restore and remote landings passed.');
  }
  {
    assert.equal(typeof moonStars,'function','project catalog directions on the lunar sky');
    const field=moonStars();
    assert(field.length>3400&&field.length<11000);
    const pole=moonEquatorial(269.9949,66.5392);
    close(pole[1],1,'mean pole at the epoch',1e-7);
    let opposite=0;
    for(const row of field){
      const [x,y,z]=row.direction;
      close(hypot(x,y,z),1,'unit sky vector');
      if(z<-.5)opposite++;
    }
    assert(opposite>600,'both hemispheres of stars are available above the limb');
    const atSite=moonPickPoint(...moonChartUV(lunarSites[2]),518);
    assert.equal(atSite,2,'far-side survey west of the date line');
    const pin=moonPickPoint(.5,.5,400);
    close(pin.lat,0,'equator');close(pin.lon,90,'map center');
    const now=moonFrame(34.11,-140.66),[x,y]=moonChartUV(now);
    close(moonLeg(now,moonPickPoint(x,y,451)).length,0,'map click round trip',.0001);
    console.log('Moon map projection, both sky hemispheres and the lunar pole passed.');
  }
  {
    assert.equal(typeof moonAdvance,'function','one heading for flight and walking');
    for(const [p,q] of [[moonSite(0),moonSite(1)],[moonSite(1),moonSite(2)],
      [moonFrame(89,0),moonFrame(89,180)],[moonFrame(-87.9,-11),moonFrame(-87.9,169)]]){
      const route=moonLeg(p,q);
      let here=p,yaw=route.bearing;
      for(let i=1;i<=4039;i++){
        const next=moonAdvance(here,yaw,0,route.length/4039);
        here=next.point;yaw=next.yaw;
        if(!(i%550))close(moonLeg(here,moonAlong(route,i/4039)).length,0,'long traverse follows a great circle',.04);
      }
      close(moonLeg(here,q).length,0,'great-circle arrival',.04);
    }
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    moonPlace(s,moonFrom(moonSite(1),-6720,-2000));
    const target=moonDestination(1);
    s.world.selected=1;moonFace(s);
    const before=moonLeg(s.world.point,target);
    walkStep(s,.07,0,1);
    close(before.length-moonLeg(s.world.point,target).length,.07*1.67,'walk along the selected course',.0001);
    moonTakeoff(s);moonPower(s,6);
    s.flight.cruise=true;
    for(let i=0;i<260;i++)moonFly(s,.05);
    close(moonLeg(s.world.point,target).length,0,'directed cruise stops at target',.1);
    assert.equal(s.flight.speed,0);
    moonLand(s);
    for(let i=0;i<120&&s.flight;i++)moonFly(s,.08);
    assert(!s.flight&&s.index===1&&!s.wild,'manual flight arrives on foot');
    close(hypot(s.x-s.spawn.x,s.z-s.spawn.z),0,'walk to the lander from the landing pad',.1);
    location.hash='';applyLink();
    console.log('Great-circle navigation on foot, polar crossings and targeted cruise passed.');
  }
  {
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    const s=visit.walk;
    moonTakeoff(s);
    for(let j=0;j<110;j++)advanceWalk(s,.018);
    const lens=walkCamera(s,1280,720);
    const vehicle=lens.project([0,walkFloor(s.mesh,0,0)+1.42,0]);
    assert(vehicle.depth>0&&vehicle.y>200&&vehicle.y<510,'keep the launch site in frame during takeoff');
    moonBrake(s);
    const angle=s.tilt;
    key('keydown','arrowup');advanceWalk(s,.09);key('keyup','arrowup');
    for(let j=0;j<20;j++)advanceWalk(s,.05);
    assert(s.tilt>angle+.07,'manual camera takes precedence');
    s.world.selected=0;moonFace(s);assert(s.world.nav);
    const shared='#visit='+s.site.id+walkHash();
    location.hash=shared;applyLink();
    const r=visit.walk;
    assert(r.flight&&r.world.nav&&r.world.selected===0,'resume course in hover');
    $('#moon-clear').onclick();assert(!r.world.nav,'cancel navigation without leaving the Moon');
    location.hash='';applyLink();
    console.log('Launch framing, manual look and waypoint links passed.');
  }
  {
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    moonTakeoff(s);s.flight.height=21;
    assert.equal(moonSource(s),'LROC','low flight uses stereo terrain');
    s.flight.height=260;assert.equal(moonSource(s),'LROC + LOLA');
    s.flight.height=s.flight.riseTo=moonCeiling;
    assert.equal(moonSource(s),'LOLA');
    moonDirect(s,1);
    for(let i=0;i<110&&s.flight;i++){
      advanceWalk(s,.085);
      if(s.flight)assert(s.flight.height<=moonCeiling,'every intermediate link is restorable');
    }
    location.hash='';applyLink();
    console.log('Altitude-dependent terrain credits and maximum-height rerouting passed.');
  }
  {
    // Recover the radius rendered at one ground point using two different
    // tangent origins. Only a change of coordinate frame separates them.
    for(const p of [moonFrame(0,13.118),moonFrame(43.3,-38.13),
      moonFrame(-49.92,128.121),moonFrame(87.11,-8),moonFrame(-70,179.945)]){
      const a=moonFrom(p,-3650,-820),b=moonFrom(p,3800,1110);
      function radial(f){
        const g=moonTerrain(f),[x,z]=moonLocal(f,p);
        return (g.height(x,z)+g.ref+moonRadius)/cos(hypot(x,z)/moonRadius)-moonRadius;
      }
      close(radial(a),radial(b),'same global fine relief across a frame change',.00002);
      const neighbors=[];
      for(const f of [a,b]){
        const [x,z]=moonLocal(f,p),x0=floor(x/20),z0=floor(z/20);
        const stones=new Set();
        for(let i=x0-1;i<=x0+1;i++)for(let j=z0-1;j<=z0+1;j++){
          moonStones(f,i,j,(u,v,size,seed)=>{
            if(moonLeg(p,moonFrom(f,u,v)).length<18)stones.add(seed);
          });
        }
        neighbors.push(stones);
      }
      assert(neighbors[0].size>55,'local stones away from all three surveys');
      assert.deepEqual(neighbors[0],neighbors[1],'global stone identities survive a rebase');
    }
    console.log('Continuous relief and reproducible stones in adjacent tangent frames passed.');
  }
  {
    const f=moonFrame(-17.65,63.92),world=moonTerrain(f);
    let calls=0;
    const g={height(...q){calls++;return world.height(...q)}};
    const initial=walkMesh(g,24,.5,14,0,0),all=calls;
    calls=0;
    const moved=walkMesh(g,24,.5,14,16,0,initial);
    assert(calls<all*.72,'reuse common height samples when a tile moves');
    const cold=walkMesh(g,24,.5,14,16,0);
    assert(moved.verts.every((v,k)=>v===cold.verts[k]),'movement preserves every visible vertex and normal');
    close(walkFloor(moved,16,0),world.height(16,0),'finest height stays intact',.0001);
    for(const {extent,step} of moved.rings.slice(0,-1))for(const sign of [-1,1]){
      for(const i of [0,1,5,12,19,23]){
        const x=extent*sign,z=step*i;
        close(walkFloor(moved,16+x,z),walkFloor(moved,16+x+1e-7*sign,z),'global east edge',.0001);
        close(walkFloor(moved,16+z,x),walkFloor(moved,16+z,x+1e-7*sign),'global south edge',.0001);
      }
    }
    console.log('Incremental flight terrain matches a fresh mesh exactly.');
  }
  {
    location.hash='#visit=change-6&view=surface&start=ground';applyLink();
    const s=visit.walk;
    moonDirect(s,0);for(let i=0;i<100;i++)advanceWalk(s,.07);
    assert(moonInMotion(s),'allocate a moving frame during takeoff');
    moonPause(s);dirty=false;const t=s.flight.time;advanceWalk(s,.06);
    assert(!dirty&&!moonInMotion(s)&&s.flight.time===t,'a paused flight is a single sharp frame');
    moonBrake(s);assert(!moonInMotion(s),'hover gets a sharp frame');
    moonLand(s);assert(moonInMotion(s));
    location.hash='';applyLink();
    console.log('One high-resolution software frame on pause and hover passed.');
  }
  {
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    s.world.selected=1;moonFace(s);moonTakeoff(s);moonPower(s,7);s.flight.cruise=true;
    for(let i=0;i<180;i++)advanceWalk(s,.05);
    const horizon=-Math.acos(moonRadius/(moonRadius+s.flight.height));
    assert(s.tilt<horizon-.06&&s.tilt>horizon-.38,'retain foreground terrain during high-speed cruise');
    key('keydown','arrowup');advanceWalk(s,.08);key('keyup','arrowup');
    const chosen=s.tilt;
    for(let i=0;i<42;i++)advanceWalk(s,.05);
    close(s.tilt,chosen,'do not override manual pitch');
    for(let i=0;i<160&&s.flight.cruise;i++)advanceWalk(s,.05);
    assert(!s.flight.cruise&&!s.flight.speed);
    moonLand(s);
    for(let i=0;i<160&&s.flight;i++)advanceWalk(s,.05);
    assert(!s.flight&&s.index===1,'full-speed manual arrival');
    close(s.yaw,s.spawn.yaw,'show the selected lander after touchdown',.0002);
    close(s.tilt,s.spawn.tilt,'restore a natural eye level',.0002);
    location.hash='';applyLink();
    console.log('Horizon framing, manual camera priority and touchdown orientation passed.');
  }
  {
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    for(const destination of [1,2,0]){
      const launch=s.index;
      moonDirect(s,destination);
      const samples=[0,0];
      while(s.flight){
        const f=s.flight;
        const arriving=f.time>f.seconds/2;
        if(f.height>=2&&f.height<=64){
          const target=arriving?destination:launch;
          assert(s.index===target&&!s.wild,'ground frame loaded before the final approach');
          const center=[0,walkFloor(s.mesh,0,0)+(target?1.42:3.4),0];
          for(const [width,height] of [[1280,720],[390,844]]){
            const pt=walkCamera(s,width,height).project(center);
            assert(pt.depth>0&&pt.x>width*.16&&pt.x<width*.84&&pt.y>height*.17&&pt.y<height*.74,
              'keep the lander visible through low altitude departure and arrival');
          }
          samples[+arriving]++;
        }
        advanceWalk(s,.04);
      }
      assert(samples.every(n=>n>=9),'allow time to see each landing site');
      close(s.yaw,s.spawn.yaw,'approach heading',.0001);
      close(s.tilt,s.spawn.tilt,'approach pitch',.0001);
    }
    location.hash='';applyLink();
    console.log('Guided departures and arrivals frame all three sites in both orientations.');
  }
  {
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    const s=visit.walk;
    moonFace(s);
    assert.equal(s.world.selected,1);assert(s.world.nav);
    walkPanel(s,'moon');
    $('#moon-site-2').onclick();
    assert.equal($('#moon-plan b').textContent,lunarSites[2].name);
    walkPanel(s,'');
    assert(s.world.nav&&s.world.selected===1,'cancel a preview without losing the current heading');
    walkPanel(s,'moon');
    const chart=$('#moon-chart');
    const nudge=(key,shiftKey=false)=>chart.onkeydown({key,shiftKey,preventDefault(){},stopPropagation(){}});
    moonSelect(s,moonFrame(89,179));
    nudge('ArrowRight');nudge('ArrowUp');
    assert.equal(s.mapChoice.lat,90);assert.equal(s.mapChoice.lon,-178);
    nudge('ArrowDown',true);
    assert.equal(s.mapChoice.lat,89.9375,'fine movement matches a terrain cell');
    $('#moon-face').onclick();
    assert.equal(s.world.selected.lat,89.9375);assert(s.world.nav&&!s.info);
    walkPanel(s,'moon');nudge('ArrowLeft');nudge('Enter');
    assert(s.flight.mode==='route'&&!s.info&&s.world.selected.lon===179);
    walkPanel(s,'moon');$('#moon-site-0').onclick();walkPanel(s,'');
    moonBrake(s);
    assert(s.world.nav&&s.world.selected.lon===179,'take over the original course after browsing other sites');
    location.hash='';applyLink();
    for(const q of ['Moon map','Lunar flight']){
      search.value=q;listMatches();assert.equal(results[0]?.id,'moonwalk');
    }
    search.value='';closeSearch();
    console.log('Keyboard pins, map preview cancellation and Moonwalk search passed.');
  }
  {
    const files=['catalog/stars/star-data.js','catalog/m31-wide/m31-wide.js','catalog/galaxies/galaxy-data.js'];
    const seen=[],head=document.head,q=document.querySelectorAll;
    document.head={append(tag){seen.push(tag.src)}};
    document.querySelectorAll=name=>name==='script[data-survey]'?files.map(survey=>({dataset:{survey}})):q(name);
    location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
    listeners.DOMContentLoaded();
    assert.deepEqual(seen,[files[0]],'keep galaxy catalogs out of the lunar surface launch');
    endWalk();assert.deepEqual(seen,files,'complete the atlas on exit');
    assert(!surveys.deferred);
    seen.length=0;
    location.hash='#visit=moon';applyLink();listeners.DOMContentLoaded();
    assert.deepEqual(seen,[files[0]]);
    search.value='M31';listMatches();
    assert.deepEqual(seen,files,'search can resume the missing catalogs');
    search.value='';closeSearch();
    resumeAtlasSurveys();assert.deepEqual(seen,files);
    document.head=head;document.querySelectorAll=q;
    location.hash='';applyLink();
    console.log('Lunar visits defer unrelated catalogs and restore them exactly once.');
  }
  {
    const all=window.STARS;
    const loaded=moonStars().map(s=>[s.direction,s.tint,s.gain,s.index]);
    delete window.STARS;
    assert.equal(window.LUNAR_STARS.length,6922*5);
    assert.deepEqual(moonStars().map(s=>[s.direction,s.tint,s.gain,s.index]),loaded,
      'the lightweight lunar sky draws exactly the same stars');
    window.STARS=all;
    console.log('Mobile sky and full HYG directions, catalog indices, colors and gains agree.');
  }
  {
    const ref=earthrisePose(306),pre=earthrisePose(204),late=earthrisePose(336);
    close(ref.point.lon,113.8,'Apollo 8 longitude anchor',1e-7);
    close(ref.point.lat,-11.2,'Apollo 8 latitude anchor',1e-7);
    assert(pre.clearance < -pre.earthRadius,'Earth starts completely behind the lunar limb');
    assert(ref.clearance/RAD>3.1&&ref.clearance/RAD<3.6,'color frame above the horizon');
    assert(ref.clearance<late.clearance&&ref.point.lon>late.point.lon);
    close(ref.earthRadius/RAD,.966,'apparent Earth radius from lunar orbit',.01);
    let last=pre;
    for(let t=205;t<=336;t++){
      const pose=earthrisePose(t);
      assert(pose.clearance>last.clearance,'rise continuously on the retrograde arc');
      close(moonLeg(last.point,pose.point).length,1534,'one second of ground track',7);
      last=pose;
    }
    const wrap=lunarEphemeris('as8',135);
    assert(abs(wrap.earthLon)<1,'short interpolation across Greenwich');
    const blue=blueGhostSite();
    close(blue.lat,18.5623,'LROC landing latitude',1e-8);
    const contacts=eclipseContacts(blue);
    assert(contacts.every((t,i)=>!i||t>contacts[i-1]));
    const utc=contacts.map(t=>2+t/3600);
    assert(utc[0]>4.95&&utc[0]<5.1&&utc[1]>6.2&&utc[1]<6.45);
    assert(utc[2]>7.3&&utc[2]<7.6&&utc[3]>8.42&&utc[3]<8.7&&utc[4]>9.8&&utc[4]<10.05);
    for(const [t,k] of [[contacts[0]-1,0],[contacts[1]+1,1],[contacts[2],1],[contacts[3]-1,1],[contacts[4]+1,0]])
      close(eclipsePose(t,blue).coverage,k,'local eclipse contacts',1e-7);
    close(skyOccultation(0,2,1),.25,'annular area',1e-8);
    close(skyOccultation(0,1,1),1,'equal disks',1e-8);
    const elsewhere=eclipseContacts(moonSite(0));
    assert(abs(elsewhere[3]-contacts[3])>300,'local parallax changes the contact times');
    console.log('Apollo 8 limb geometry, angular sizes and lunar eclipse contacts passed.');
  }
  {
    assert.throws(()=>decodeRiseHeight(riseBytes.subarray(2),1));
    const img=decodeRiseHeight(riseBytes,1);
    assert.equal(img.length,3584*1536);
    const sector=riseSectorGrid();
    assert(sector.indices instanceof Uint32Array);
    assert(sector.indices.every(i=>i>=0&&i<sector.vertices.length/3));
    const anchor=earthrisePose(306),leg=moonLeg(anchor.point,moonAt(anchor.sample.earth));
    const limb=moonAdvance(anchor.point,leg.bearing,0,anchor.dip*moonRadius).point;
    assert(limb.lon>93&&limb.lon<94&&limb.lat>-11&&limb.lat<-10);
    riseAssets.height=img;
    riseAssets.albedo=wacBytes;
    assert.equal(riseReflectance(-8,20),null);
    assert.equal(riseReflectance(-17,100),null);
    for(const x of [127,455,456,1079,2042]){
      const lon=84+(x+.5)/76,lat=-5-308.5/76;
      close(riseReflectance(lat,lon),wacBytes[x+2128*308]/2550,'WAC registered on pixel centers',1e-10);
    }
    assert(wacBytes.every(p=>p>0&&p<255),'the reflectance strip has no clipped samples');
    let rms=0,count=0;
    for(let j=7;j<16;j++)for(let i=86;i<=109;i++){
      const z=riseElevation(-j,i);
      assert(isFinite(z)&&z<6077&&z>-5887);
      rms+=(z-moonElevation(-j,i))**2;count++;
    }
    assert(sqrt(rms/count)<350,'the regional ground agrees with the global elevation datum');
    assert.equal(riseElevation(1,45),moonElevation(1,45),'outside the region, retain global relief');
    console.log('SLDEM2015 strip, dense viewing sector and global map registration passed.');
  }
  {
    listeners.motion({matches:false});
    const press=k=>{key('keydown',k);key('keyup',k)};
    location.hash='#visit=earthrise';applyLink();
    let s=visit.walk;
    assert(s?.reel?.rise&&s.reel.playing&&s.flight,'start an orbiting observer at the Apollo 8 replay');
    const before=s.world.point;
    advanceWalk(s,.08);
    assert(moonLeg(before,s.world.point).length>100);
    press(' ');assert(!s.reel.playing);
    const held=s.reel.t;advanceWalk(s,.2);
    assert.equal(s.reel.t,held,'pause the ephemeris');
    seekSky(s,306);
    for(const [w,h] of [[1440,900],[320,568],[568,320]]){
      const c=walkCamera(s,w,h),p=c.project(add(c.eye,s.earth));
      assert(p.depth>0&&p.y>h*.12&&p.y<h*.56&&abs(p.x-w*.5)<w*.05,'framed Earth at color exposure');
    }
    save();saveTimer();
    assert(location.hash.startsWith('#visit=earthrise'));
    applyLink();s=visit.walk;
    assert(!s.reel.playing);close(s.reel.t,306,'a shared frame stays paused',.001);
    const a=s.world.point,dir=s.earth;
    leaveSkyCamera(s);
    assert(!s.reel&&s.flight?.mode==='free');
    close(moonLeg(a,s.world.point).length,0,'take over without warping',.01);
    close(dot(dir,s.earth),1,'retain observed sky on takeover',1e-8);
    location.hash='#visit=lunar-eclipse';applyLink();
    s=visit.walk;
    assert(s.reel&&!s.flight&&!s.wild&&s.site.id==='blue-ghost');
    close(moonLeg(s.world.point,blueGhostSite()).length,0,'camera at the recorded site',.02);
    const t=s.reel.stops[2];
    seekSky(s,t);assert.equal(s.skyPose.coverage,1);
    $('#sky-other').onclick();
    assert(s.reel.remote&&s.reel.t===t);
    $('#sky-other').onclick();assert(!s.reel.remote);
    leaveSkyCamera(s);
    assert(!s.reel&&!s.world.outside&&!s.flight&&walkClear(s,s.x,s.z));
    close(moonLeg(s.world.point,blueGhostSite()).length,hypot(s.spawn.x,s.spawn.z),'step clear of the lander at the eclipse site',.02);
    press('g');assert(s.flight,'lift from the historical location');
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    const prior=visit.walk;
    press('n');$('#moon-rise').onclick();assert(visit.walk.reel);
    press('escape');
    assert.equal(visit.walk,prior,'recover the same landing site session');
    listeners.motion({matches:true});
    location.hash='#visit=earthrise';applyLink();
    assert(!visit.walk.reel.playing&&visit.walk.reel.t===306,'reduced motion gets the color frame');
    location.hash='';applyLink();
    console.log('Sky replay, paused deep links, observer switching and local return passed.');
  }
  {
    location.hash='#visit=earthrise&t=237';applyLink();
    const s=visit.walk,w=480,h=270;
    const sample=()=>{
      const c=walkCamera(s,w,h),pixels=moonAirPixels(s,c,w,h);
      const top=new Int16Array(w);
      for(let x=0;x<w;x++){
        let y=0;
        while(y<h&&!pixels[(x+y*w)*4+3])y++;
        top[x]=y;
        while(y<h){assert.equal(pixels[(x+y*w)*4+3],255,'no cracks below the skyline');y++}
      }
      const d=c.project(add(c.eye,s.earth)),r=c.focal*Math.tan(s.skyPose.earthRadius)/d.depth;
      const center=top[w/2];
      const asymmetry=max(...top.map((v,x)=>abs(v-top[w-1-x])));
      return {visible:(center-d.y)/r,asymmetry};
    };
    const middle=sample();
    assert(abs(middle.visible)<.45,'the real ridge cuts across Earth during the replay');
    assert(middle.asymmetry>=2,'software terrain follows the regional crater rims');
    seekSky(s,204);assert(sample().visible< -1);
    seekSky(s,306);assert(sample().visible>1);
    location.hash='';applyLink();
    console.log('Same mountain occlusion and clear Earth on the software path passed.');
  }
  {
    const stops=eclipseContacts(blueGhostSite());
    const sunlight=eclipseExposure(eclipsePose(stops[0]-1));
    const sliver=eclipseExposure(eclipsePose(stops[1]-40));
    const shadow=eclipseExposure(eclipsePose(stops[2]));
    const returning=eclipseExposure(eclipsePose(stops[3]+40));
    assert.deepEqual(sunlight.ground,[1,1,1]);
    assert(sunlight.photosphere>0&&sliver.photosphere>0&&returning.photosphere>0);
    assert(sliver.diamond>.85&&returning.diamond>.85);
    assert.equal(shadow.diamond,0);assert.equal(shadow.photosphere,0);
    assert(shadow.ground[0]>.22&&shadow.ground[1]<.23&&shadow.ground[0]>shadow.ground[1]*2.3);
    assert.deepEqual(eclipseExposure().ground,[1,1,1]);
    assert.equal(eclipseExposure(earthrisePose(306)).diamond,0);
    const pose=eclipsePose(stops[2]);
    assert(refractedIntensity(pose,1)>refractedIntensity(pose,-1),'the brighter arc faces the Sun');
    assert(refractedIntensity(pose,-1)>.05);
    console.log('Photosphere, atmospheric arc and surface exposure across eclipse contacts passed.');
  }
  {
    const phases=earthEclipseTimes();
    // UTC minutes from NASA's March 2025 observing guide, rounded.
    [7020,11340,15960,17940,19860,24420,28800].forEach((t,i)=>
      close(phases[i],t,'geometric umbra or penumbra near published epoch',300));
    for(const t of [9000,13000,15600,17000,20500,22900,27300]){
      const plane=eclipsePlane(lunarEphemeris('eclipse',t));
      assert.equal(eclipsePick(plane,.91,.72),null);
      assert.equal(eclipseMarker(plane,moonSite(1)),null,'far side is hidden');
      for(const p of [blueGhostSite(),moonSite(0),moonFrame(-35,-40),moonFrame(5,-71),moonFrame(84,2)]){
        const mark=eclipseMarker(plane,p);
        assert(mark);
        const back=eclipsePick(plane,mark.u,mark.v);
        close(moonLeg(back,p).length,0,'pin stays registered on curved lunar surface',.01);
        const [x,y,z]=eclipseSurface(plane,mark.u,mark.v);
        const gap=eclipseGap(plane,x,y,z);
        const eclipse=eclipsePose(t,p,0);
        const ratio=eclipse.separation/eclipse.earthRadius;
        close(gap,ratio,'site parallax at each pixel',.0005);
        const covered=skyOccultation(gap,plane.sunRadius*(1-z*plane.scale),1);
        close(covered,eclipse.coverage,'a pin and a pixel see the same eclipse',.002);
      }
    }
    const n=earthShadowLookup(.292),mid=3*round(.4*1024);
    assert(n[mid]>n[mid+1]&&n[mid+1]>n[mid+2],'the geometric umbra looks coppery');
    assert(n[3*1400+2]>238,'outside the penumbra keep neutral sunlight');
    console.log('Terrestrial eclipse, contact epochs, visible hemisphere and topocentric shadow positions passed.');
  }
  {
    location.hash='#visit=lunar-eclipse&t=17000&compare=1';applyLink();
    let s=visit.walk;
    assert(s.reel.remote);
    const begin=s.reel.stops[1],place=eclipseDisplay(s,W,H);
    const q=eclipsePick(eclipsePlane(s.skyPose.sample),-.62,-.19);
    skyTap(s,place.x-place.r*.62,place.y+place.r*.19);
    assert(s.reel.remote&&!s.reel.playing&&s.reel.custom);
    close(moonLeg(q,s.world.point).length,0,'place the observer exactly at the chosen pixel',.001);
    assert(abs(begin-s.reel.stops[1])>700,'contact times change with the observer');
    assert.equal(s.reel.t,17000);
    save();saveTimer();
    assert(location.hash.includes('observer='));
    applyLink();s=visit.walk;
    close(moonLeg(q,s.world.point).length,0,'share the observer with the live eclipse',1);
    assert(s.reel.remote);
    skyCompare(s);assert(!s.reel.remote);
    close(s.skyPose.coverage,eclipsePose(17000,q,moonElevation(q.lat,q.lon)).coverage,'local sky at new position',.00001);
    $('#sky-origin').onclick();
    assert(!s.reel.custom);
    close(moonLeg(blueGhostSite(),s.world.point).length,0,'return to the lander coordinates',.001);
    location.hash='#visit=lunar-eclipse&t=17000&observer=-45,178';applyLink();
    assert(!visit.walk.reel.custom,'ignore a hidden observer');
    location.hash='';applyLink();
    console.log('Select, share and reset an eclipse observer from the terrestrial disk passed.');
  }
  {
    location.hash='#visit=lunar-eclipse&t=15000';applyLink();
    const s=visit.walk;
    for(const [w,h] of [[320,568],[568,320],[667,375],[844,390],[900,500],[1024,768],[1280,720],[1920,1080]]){
      for(const t of [s.reel.first,s.reel.stops[0],s.reel.stops[2],s.reel.stops[4],s.reel.end]){
        seekSky(s,t);
        const c=walkCamera(s,w,h);
        for(const [v,a] of [[s.earth,s.skyPose.earthRadius],[s.sun,s.skyPose.sunRadius]]){
          const p=c.project(add(c.eye,v)),r=c.focal*Math.tan(a)/p.depth;
          assert(p.x-r>2&&p.x+r<w-2,'tracked disk fits the screen width');
          assert(p.y-r>2&&p.y+r<h-(h<=450&&w>h?99:158),'keep the Sun and Earth clear of the replay controls');
        }
      }
    }
    s.reel.lock=false;s.tilt=.3;s.yaw=2;
    const free=walkCamera(s,568,320);
    close(Math.asin(free.forward[1]),.3,'a manual pan takes priority over framing',1e-6);
    location.hash='';applyLink();
    console.log('Eclipse disks clear of the controls in wide, portrait and landscape views passed.');
  }
  {
    assert.equal(skyPhotoDetails({}),null);
    const a=skyPhotoDetails({reel:{rise:true,t:306}});
    assert.equal(a.title,'Earthrise');
    assert(a.place.includes('Apollo 8')&&a.stamp.includes('1968'));
    assert(a.file.endsWith('.png')&&!/[ /:]/.test(a.file));
    const b=skyPhotoDetails({reel:{t:17940,remote:true}});
    const c=skyPhotoDetails({reel:{t:17940,remote:false,point:blueGhostSite()}});
    assert.equal(b.title,'Lunar eclipse');assert.equal(c.title,'Solar eclipse');
    assert.equal(b.place,'From Earth');assert.equal(c.place,'Mare Crisium');
    assert.equal(b.stamp,c.stamp);
    assert(c.stamp.includes('06:59')&&c.stamp.includes('UTC'));
    assert.notEqual(b.file,c.file);
    console.log('Photo captions and local filenames preserve date and point of view.');
  }
  {
    const full=moonField.grid;
    for(const [name,bytes,size,west,north] of [['orbit',orbitBytes,1152,80,21],['crisium',crisiumBytes,192,56,25]]){
      const g=readMoonTile(bytes,1,size);
      for(let j=0;j<size;j++){
        const source=((90-north)*16+j)*5760+(west+180)*16;
        assert.deepEqual(g.subarray(j*size,(j+1)*size),full.subarray(source,source+size));
      }
      riseAssets[name]=g;
    }
    const regions=[[-10.674,96.4],[-12,86.56],[-15,119],[18.5623,61.8103],[21,58.38]];
    const levels=regions.map(p=>moonElevation(...p));
    moonField.grid=null;
    regions.forEach((p,i)=>close(skyElevation(...p),levels[i],'identical angular registration',1e-7));
    location.hash='#visit=lunar-eclipse&t=17889';applyLink();
    let s=visit.walk;
    assert(!s.reel.waiting&&s.mesh&&s.mesh.verts.every(Number.isFinite));
    assert(!moonField.loading,'a replay on the surface does not request the entire Moon');
    const surface=s.mesh.verts.slice();
    location.hash='#visit=earthrise&t=306';applyLink();
    s=visit.walk;
    assert(!s.reel.waiting&&s.flight&&isFinite(s.flight.height));
    assert(!moonField.loading,'no globe download for a fixed orbit');
    const camera=walkCamera(s,420,240),a=moonAirPixels(s,camera,420,240);
    moonField.grid=full;
    assert.deepEqual(a,moonAirPixels(s,camera,420,240),'bit-identical orbit foreground');
    location.hash='#visit=lunar-eclipse&t=17889';applyLink();
    assert.deepEqual(visit.walk.mesh.verts,surface,'no local terrain changes between the replay and a warm start');
    location.hash='';applyLink();
    console.log('Exact LOLA windows, cold replay launch and identical local terrain passed.');
  }
  {
    location.hash='#visit=earthrise&t=237';applyLink();
    const s=visit.walk;
    const at=()=>moonAirPixels(s,walkCamera(s,432,243),432,243);
    const cold=at();
    leaveSkyCamera(s);
    assert.equal(riseDetail(s),1);
    const land=at();
    assert(cold.every((p,i)=>p===land[i]),'taking control keeps the exact camera and high-resolution ridge');
    const center=s.world.point;
    for(const [d,z] of [[0,53000],[43000,83000],[140000,211000]]){
      moonPlace(s,moonFrom(center,-d,0));
      s.flight.height=s.flight.riseTo=z;
      restoreSkyLight(s,s.world.point);
      const image=at();
      assert(image.some(v=>v>0)||s.tilt>-.4);
      assert(isFinite(s.skyPose.separation));
    }
    s.flight.height=4000;assert.equal(riseDetail(s),0,'blend to the global mesh before landing');
    s.flight.height=110000;
    moonPlace(s,moonSite(1));
    assert.equal(riseDetail(s),0,'do not apply an orbital strip on the opposite hemisphere');
    location.hash='';applyLink();
    console.log('Earthrise transition into independent flight preserves camera and relief.');
  }
  {
    const files=['catalog/stars/star-data.js','catalog/m31-wide/m31-wide.js','catalog/galaxies/galaxy-data.js'];
    const seen=[],head=document.head,q=document.querySelectorAll;
    document.head={append(tag){seen.push(tag.src)}};
    document.querySelectorAll=name=>name==='script[data-survey]'?files.map(survey=>({dataset:{survey}})):q(name);
    location.hash='#visit=lunar-eclipse&t=18000';applyLink();
    listeners.DOMContentLoaded();
    assert.deepEqual(seen,[files[0]],'direct sky replays request stellar directions but no galaxy surveys');
    endWalk();assert.deepEqual(seen,files,'resume the full atlas on return to orbit');
    assert(!surveys.deferred);
    seen.length=0;
    location.hash='#visit=earthrise&t=238';applyLink();
    listeners.DOMContentLoaded();assert.deepEqual(seen,[files[0]]);
    location.hash='#visit=hyg-118720';listeners.hashchange();
    assert.deepEqual(seen,files,'a non-replay link always wakes the surveys');
    assert(!surveys.deferred);
    document.head=head;document.querySelectorAll=q;
    location.hash='';applyLink();
    console.log('Lazy galaxy surveys on replay deep links and one-time atlas resume passed.');
  }
  {
    for(const [event,end,step] of [['as8',540,30],['eclipse',32400,360]]){
      for(let t=0;t<=end;t+=step){
        const sample=lunarEphemeris(event,t),cel=eventSky(sample);
        close(dot(cel.east,cel.north),0,'east and north orthogonal',1e-9);
        close(dot(cross(cel.east,cel.north),cel.meridian),1,'ICRF rotation is right-handed',1e-8);
        const earth=icrfToLunar(cel,moonFrame(sample.dec,sample.ra).n);
        assert(Math.acos(clamp(dot(earth,norm(sample.earth)),-1,1))<.02*RAD,'Earth reference from the pole and astrometric RA');
        const sun=icrfToLunar(cel,cel.solar);
        assert(Math.acos(clamp(dot(sun,norm(sample.sun)),-1,1))<.03*RAD,'independent solar direction in the lunar frame');
        assert.equal(cel.planets.length,7);
        for(const entry of cel.planets){
          const dir=icrfToLunar(cel,entry.vector);
          close(dot(lunarToICRF(cel,dir),entry.vector),1,'celestial coordinates round-trip',1e-8);
          assert(isFinite(entry.magnitude)&&entry.range>2e7&&entry.diameter>0);
        }
      }
    }
    const at=eclipsePose(19600),sky=eventSky(at.sample);
    const Venus=sky.planets.find(p=>p.id==='venus');
    assert(Venus.magnitude< -4&&Venus.diameter>50);
    const v=planetDirection(at,sky,Venus);
    assert(v[1]>0,'Venus is above the Blue Ghost horizon during totality');
    console.log('JPL pole, Sun, Earth and seven planetary directions in the historical sky passed.');
  }
  {
    location.hash='#visit=lunar-eclipse&t=19600';applyLink();
    const s=visit.walk;
    $('#sky-lens').onclick();assert.equal(s.zoom,1);
    for(const [w,h] of [[1280,720],[568,320],[390,844]]){
      const c=walkCamera(s,w,h);
      const planets=skyPlanetPositions(s,c);
      for(const id of ['venus','mercury','saturn']){
        const p=planets.find(row=>row.id===id);
        assert(p&&p.y>=h*.07&&p.y<h*.79&&p.x>15&&p.x<w-15,'Moon-view planets clear of the time strip · '+id);
      }
      assert(!planets.some(row=>row.id==='mars'),'exclude the far half of the sky');
    }
    const atTotality=skyExposure(s);
    seekSky(s,s.reel.first);
    assert(atTotality>.88&&skyExposure(s)<.1,'faint stars emerge with totality');
    $('#sky-stars').onclick();assert(!s.reel.names);
    save();saveTimer();applyLink();
    assert(!visit.walk.reel.names,'remember a clean unlabelled sky');
    location.hash='';applyLink();
    console.log('Wide lunar eclipse sky, brightness change and visible planet labels passed.');
  }
  {
    for(const t of [10854,13630,15484,18145,20800,22630,24902,28910]){
      const p=eclipsePose(t);
      const path=orbitalEclipse(p);
      for(const frame of [moonFrame(-35,-40),moonFrame(-12,58),moonFrame(23,29),moonFrame(-40,20),blueGhostSite()]){
        const local=eclipseExposure(eclipsePose(t,frame,0)).ground;
        const i=orbitalLightIndex(path,...frame.n);
        for(let c=0;c<3;c++)close(path.lut[i+c]/255,local[c],'flight shadow follows the same solar coverage as the surface',.024);
      }
    }
    assert.equal(orbitalEclipse(),null);
    assert.equal(orbitalEclipse(earthrisePose(306)),null);
    const path=orbitalEclipse(eclipsePose(13943));
    assert(path.lut[orbitalLightIndex(path,...moonFrame(-20,-31).n)+1]<45);
    assert(path.lut[orbitalLightIndex(path,...moonFrame(26,56).n)+1]>100);
    console.log('Orbital shadow gradients agree with the eclipse from the ground.');
  }
  {
    location.hash='#visit=lunar-eclipse&t=15110';applyLink();
    const s=visit.walk;
    leaveSkyCamera(s);assert(!s.reel&&s.epoch&&!s.epoch.playing);
    const start=s.epoch.t,point=s.world.point;
    $('#epoch-play').onclick();
    key('keydown','w');
    for(let i=0;i<19;i++)advanceWalk(s,.06);
    key('keyup','w');
    assert(s.epoch.t>start+200&&moonLeg(point,s.world.point).length>.9,'walk and run the historical clock together');
    assert(s.skyPose.coverage>.995);
    const hold=s.epoch.t;
    walkPanel(s,'notes');advanceWalk(s,.1);assert.equal(s.epoch.t,hold);
    walkPanel(s,'');
    $('#epoch-slider').value=19600;
    $('#epoch-slider').oninput();assert(!s.epoch.playing&&s.epoch.t===19600);
    assert.equal(s.skyPose.coverage,1);
    moonLift(s);assert(s.flight);
    key('keydown','k');key('keyup','k');
    for(let i=0;i<24;i++)advanceWalk(s,.08);
    assert(s.epoch.t>19600&&s.flight.height>17);
    const time=s.epoch.t;
    $('#epoch-watch').onclick();
    assert(visit.walk?.reel&&visit.walk!==s);
    close(visit.walk.reel.t,time,'return to the current eclipse moment',.01);
    key('keydown','escape');key('keyup','escape');
    assert.equal(visit.walk,s,'recover the same flight after watching the eclipse');
    assert(!s.epoch.playing);
    const point2=s.world.point;
    const actual=s.earth;
    $('#epoch-day').onclick();
    assert.equal(s.epoch,null);assert.equal(s.skyPose,null);
    assert(dot(actual,s.earth)<.99999);
    const model=s.earth;
    moonSky(s,point2);close(dot(s.earth,model),1,'ordinary Earth direction restored immediately',1e-8);
    location.hash='';applyLink();
    console.log('Eclipse time control remains independent of walking, liftoff and full replay.');
  }
  {
    location.hash='#visit=lunar-eclipse&t=19600';applyLink();
    const s=visit.walk;
    const image=()=>walkCamera(s,W,H).project(add(walkCamera(s,W,H).eye,s.earth));
    const before=image();
    leaveSkyCamera(s);
    assert.equal(s.zoom,1,'Explore here returns to a wide view');
    if(!still)close(image().y,before.y,'smooth pullback starts on the replay frame',.01);
    for(let i=0;i<20;i++)advanceWalk(s,.06);
    const after=image();
    assert(!s.look&&after.y>0&&after.y<H*.42&&s.tilt<.24,'a visible horizon below the eclipse on foot');
    assert(!$('#walk-sky-note').textContent.includes('omits libration'));
    location.hash='#visit=lunar-eclipse&t=18750';applyLink();
    const next=visit.walk;
    leaveSkyCamera(next);key('keydown','w');
    assert(!next.look&&next.zoom===1&&next.tilt<.24,'manual walking can interrupt the pullback');
    key('keyup','w');
    console.log('Eclipse to first-person surface camera handoff passed.');
  }
  {
    location.hash='#visit=blue-ghost&view=surface&start=ground';applyLink();
    const s=visit.walk;
    assert.equal(s.site,siteById('blue-ghost'));
    assert(!s.wild&&s.ground.field.step===4&&!walkHasRover(s));
    const g=s.ground.field;
    close(walkHeight(g,0,0),-3650,'survey elevation near the lander',.75);
    const press=k=>{key('keydown',k);key('keyup',k)};
    const vessel=walkHardware(s);
    const vertices=[];
    for(let i=0;i<vessel.length;i+=12)vertices.push(vessel.subarray(i,i+3));
    assert(max(...vertices.map(p=>hypot(p[0],p[2])))<=1.76);
    const tip=max(...vertices.map(p=>p[1]));
    assert(tip>1.91&&tip<2.1);
    const start=[s.x,s.z];
    press('v');
    assert(!walkRemote(s)&&s.epoch?.name==='eclipse'&&s.epoch.open);
    for(let i=0;i<14;i++)advanceWalk(s,.09);
    assert.deepEqual([s.x,s.z],start,'watch in place');
    for(const [w,h] of [[1280,720],[390,844],[844,390],[1024,768],[320,568]]){
      const c=walkCamera(s,w,h),ring=c.project(add(c.eye,s.earth));
      const border=min(w,h)*.06;
      assert(ring.y>border&&ring.y<h*.45,'eclipse above the lander');
      for(const v of vertices){
        const q=c.project(v);
        assert(q.depth>0&&q.x>.025*w&&q.x<w*.975&&q.y<h*.86,'frame the entire lander with the eclipse at '+w+' × '+h);
      }
    }
    press('v');assert(visit.walk.reel?.custom,'the sky replay uses this spot');
    press('escape');assert.equal(visit.walk,s);
    returnToDaylight(s);
    assert(!s.epoch&&!s.skyPose);
    press('n');$('#moon-site-0').onclick();$('#moon-go-to').onclick();
    for(let i=0;i<560&&s.flight;i++)advanceWalk(s,.085);
    assert.equal(s.site.id,'apollo-11');
    press('n');$('#moon-site-3').onclick();$('#moon-go-to').onclick();
    for(let i=0;i<560&&s.flight;i++)advanceWalk(s,.085);
    assert.equal(s.site.id,'blue-ghost');
    assert(!s.flight&&walkClear(s,s.x,s.z));
    console.log('Blue Ghost hardware, in-place eclipse and seamless route to Apollo 11 passed.');
  }
  {
    for(const site of ['','&observer=1,42','&observer=-33,-48']){
      location.hash='#visit=lunar-eclipse&t=19600'+site;applyLink();
      const s=visit.walk;
      for(const z of [31.5,38]){
        walkMagnify(s,z);
        for(const t of [s.reel.stops[1]-40,s.reel.stops[3]+40]){
          seekSky(s,t);
          for(const [w,h] of [[320,568],[568,320],[844,390],[900,500],[1280,720]]){
            const c=walkCamera(s,w,h),d=c.project(add(c.eye,s.earth)),sun=c.project(add(c.eye,s.sun));
            const r=c.focal*Math.tan(s.skyPose.earthRadius)/d.depth;
            const a=Math.atan2(sun.y-d.y,sun.x-d.x);
            const x=d.x+r*cos(a),y=d.y+r*sin(a);
            assert(x>w*.07&&x<w*.93&&y>h*.105&&y<h-(h<=450&&w>h?103:165),'keep the diamond clear of controls at '+z+'x on '+w+'×'+h);
          }
        }
      }
    }
    console.log('A close-up tracks the glowing limb on both sides of totality.');
  }
  {
    assert.equal(indexMoonNames().length,9089);
    const first=q=>findMoonPlaces(q,5)[0];
    assert.equal(first('von karman').name,'Von Kármán');
    assert.equal(first('Von Kármán').id,6440);
    assert.equal(first('tycho').id,6163);
    assert.equal(first('Tycho A').id,13551);
    assert.equal(first('Sea of Tranquility').id,3691);
    assert.equal(first('Schrodinger').id,5381);
    assert.equal(first('USGS 5450').name,'Shackleton');
    assert.equal(first('Copernicus crater').id,1296);
    assert.equal(first('Statio Shiv Shakti').km,null);
    assert.equal(findMoonPlaces('sdluxy',8).length,0);
    assert.equal(findMoonPlaces('a',5).length,5);
    assert(!findMoonPlaces('#',5).length);
    assert(indexMoonNames().every(d=>d.kind&&d.id>0));
    const tycho=moonNamedPoint(first('Tycho'));
    assert.equal(moonPinTitle(tycho),'Tycho');
    assert.equal(moonPinTitle(0),'Apollo 11');
    assert.equal(moonPinTitle(moonFrame(0,1)),'Map pin');
    const mock={world:{nav:true,selected:tycho}},other={world:{}};
    moonReadCourse(other,moonCourseLink(mock).split('=')[1]);
    assert.equal(other.world.selected.feature.id,6163);
    moonReadCourse(other,'-23,5,6163');
    assert(!other.world.selected.feature,'a feature ID cannot label an unrelated position');
    console.log('IAU name matching, aliases, feature IDs and flight bookmarks passed.');
  }
  {
    const a=moonNamedPoint(moonPlaceById(6163));
    for(const p of [a,moonFrame(-89.67,129.78),moonFrame(90,180),moonFrame(-90,-179),moonFrame(.5,-179.98)]){
      for(const z of [2,8,64]){
        let m=moonChartView(p,z);
        for(const [u,v] of [[0,0],[.07,.33],[.5,.5],[.9,.95],[.33,.46]]){
          const b=moonChartPoint(m,u,v),[x,y]=moonChartProject(m,b);
          close(x,u,'east-west coordinate',1e-9);
          close(y,v,'north-south coordinate',1e-9);
          close(moonLeg(p,b).length,m.width*hypot(u-.5,(v-.5)*.5),'radial distance',1e-6);
          const changed=moonZoomChart(m,a,z*2,u,v);
          close(moonLeg(b,moonChartPoint(changed,u,v)).length,0,'wheel zoom fixes the ground under the cursor',1e-5);
        }
        const moved=moonShiftChart(m,.04,-.062);
        close(moonLeg(m.point,moonChartPoint(moved,.46,.624)).length,0,'sphere drag transports chart orientation',1e-5);
      }
    }
    const map=moonChartView(a,24),cv={createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h),width:w,height:h})};
    // Pixel shading can skip repeated inverse projections. Sampled
    // coordinates stay within a small fraction of a terrain grid cell.
    for(const p of [a,moonFrame(-89.99,174.3),moonFrame(90,179.99),moonFrame(-53,-179.95),moonFrame(0,0)]){
      for(const z of [2,4,8,16,32,64]){
        for(const width of [320,960]){
          const view=moonChartView(p,z,.438);
          const step=view.width/(width*moonRadius);
          const lon=new Float64Array(width),lat=new Float64Array(width);
          for(const j of [0,1,14,width/4-1,width/4,width/2-1]){
            moonChartRow(view.basis,step,(j+.5-width/4)*step,lon,lat);
            for(let i=0;i<width;i+=7){
              const q=moonChartPoint(view,(i+.5)/width,(j+.5)*2/width);
              const m=moonLeg(q,moonFrame(lat[i],lon[i])).length;
              assert(m<.05,'chart coordinates within 5 cm at '+p.lat+' degrees, zoom '+z+' · '+m);
            }
          }
        }
      }
    }
    const bmp=moonDetailImage(cv,map,64,32);
    assert.equal(bmp.data.length,64*32*4);
    assert(new Set(bmp.data).size>42&&bmp.data.every((v,i)=>i%4!==3||v===255));
    const section=moonSection(a);
    assert(section.span>85000&&section.span<180000);
    close(section.samples[section.samples.length>>1],moonElevation(a.lat,a.lon),'profile centered on chosen position',.001);
    assert(Math.max(...section.samples)-Math.min(...section.samples)>3000);
    assert(!moonZoomChart(map,a,1),'global reset to the original wide view');
    console.log('Local azimuthal chart, pole and seam gestures and LOLA elevation profile passed.');
  }
  {
    location.hash='';applyLink();
    search.value='Copernicus';listMatches();
    assert.equal(results[0].id,'hyg-43464','keep the existing named star first');
    assert.equal(results[1].id,'lunar-1296','also show the crater');
    search.value='Copernicus crater';listMatches();
    assert.equal(results[0].id,'lunar-1296');
    selectObject(results[0],true);
    let s=visit.walk;
    assert(s&&!s.drop&&s.info==='moon'&&s.mapChoice.feature.id===1296);
    assert(s.chart.zoom>=16&&!s.world.nav);
    assert.equal($('#moon-plan b').textContent,'Copernicus');
    assert.equal($('#moon-reference').href,'https://planetarynames.wr.usgs.gov/Feature/1296');
    const old=s.world.selected;
    const field=$('#moon-lookup');
    field.value='shackleton';field.oninput();
    assert.equal(s.world.selected,old);
    field.onkeydown({key:'Enter',stopPropagation(){},preventDefault(){}});
    assert.equal(s.mapChoice.feature.id,5450);
    assert.equal(moonLeg(s.chart.point,s.mapChoice).length,0);
    assert(walkHash().includes('&atlas=5450'));
    $('#moon-global').onclick();assert(!s.chart);
    $('#moon-plus').onclick();assert.equal(s.chart.zoom,2);
    $('#moon-minus').onclick();assert(!s.chart);
    walkPanel(s,'');assert.equal(s.world.selected,old);
    assert(!walkHash().includes('&atlas='));
    location.hash='#visit=lunar-atlas&place=6163';applyLink();
    s=visit.walk;
    assert(s&&!s.drop&&s.info==='moon'&&s.mapChoice.feature.id===6163);
    $('#moon-go-to').onclick();
    assert.equal(s.flight.mode,'route');
    assert.equal(s.world.selected.feature.name,'Tycho');
    moonFlightReadout(s);
    assert($('#moon-stage').textContent.includes('Tycho'));
    moonFly(s,30);
    assert(!s.flight&&s.world.outside);
    close(moonLeg(s.world.point,s.world.selected).length,0,'landing at named crater',.001);
    assert.equal($('#walk-site b').textContent,'Tycho');
    location.hash='#visit=lunar-atlas&place=bad';applyLink();
    assert(visit.walk?.info==='moon'&&!visit.walk.mapChoice.feature,'unknown name falls back to a map');
    location.hash='';applyLink();
    console.log('Lunar atlas discovery, keyboard search, map links and Tycho landing passed.');
  }
  {
    for(const id of [6163,1296,5450,6440,3685,16328]){
      location.hash='#visit=lunar-atlas&place='+id;applyLink();
      const s=visit.walk,goal=s.mapChoice;
      $('#moon-survey').onclick();
      const f=s.flight;
      assert.equal(f.mode,'route');
      assert(f.sweep&&!s.info&&f.sweep.height>4500);
      moonFly(s,f.seconds-.001);
      const a=s.world.point,up=f.height,y=s.yaw,t=s.tilt;
      moonFly(s,.005);
      assert.equal(f.mode,'survey');
      close(moonLeg(a,s.world.point).length,0,'no jump into the circling camera',.005);
      close(f.height,up,'no jump in altitude',.005);
      close(shortAngle(y-s.yaw),0,'no jump in heading',.0005);
      close(s.tilt,t,'no jump in pitch',.0005);
      const b=s.world.point;
      moonPause(s);moonFly(s,10);
      assert.equal(s.world.point,b);
      moonPause(s);
      for(let i=1;i<=36;i++){
        moonFly(s,f.seconds/36);
        const leg=moonLeg(s.world.point,goal);
        close(leg.length,f.sweep.range,'hold range over the sphere',.0001);
        close(shortAngle(leg.bearing-s.yaw),0,'point camera at terrain',1e-8);
        assert(f.height>0&&s.tilt<0&&s.tilt>-1.5);
      }
      close(moonLeg(b,s.world.point).length,0,'one turn',.01);
      moonFly(s,3);
      assert(walkHash().includes('&place='+id+'&sweep='));
      moonLift(s);
      assert(f.mode==='route'&&!f.sweep);
      moonFly(s,30);
      assert(!s.flight);
      close(moonLeg(s.world.point,goal).length,0,'land at selected feature',.01);
      assert(walkHash().includes('&place='+id));
    }
    location.hash='#visit=lunar-atlas&place=1296&survey=1';applyLink();
    let s=visit.walk;
    assert(!s.info&&s.flight.mode==='survey'&&s.world.selected.feature.id===1296);
    s.flight.paused=false;moonFly(s,23);
    const p=s.world.point;
    location.hash='#visit=apollo-11'+walkHash();applyLink();s=visit.walk;
    assert(s.flight.mode==='survey'&&s.flight.paused);
    close(moonLeg(s.world.point,p).length,0,'reopen exact sweep',.03);
    key('keydown','w');key('keyup','w');
    assert(s.flight.mode==='free'&&s.world.nav&&!s.flight.sweep);
    location.hash='';applyLink();
    console.log('Circular terrain surveys, smooth entry, polar navigation, bookmarks and landing passed.');
  }
  {
    const samples=readLunarEarth(farEarth,1);
    assert.equal(samples.day.data.length,180*90*4);
    assert.deepEqual(samples.night.data,Uint8Array.from(farEarth.slice(3*180*90,4*180*90)));
    assert.throws(()=>readLunarEarth(farEarth.subarray(1),1));
    const layers=loadEarthMaps;
    const mainImage=earthMaps.day.image;
    const before=$('#lunar-earth').dataset;
    let full=0;
    loadEarthMaps=()=>full++;
    earthMaps.day.image=null;
    const disk=$('#lunar-earth');
    disk.dataset={map:'earth-from-moon.png'};
    walkEarth({zoom:1},12);
    assert.equal(full,0,'a tiny Earth never needs full planet maps');
    assert.equal(disk.src,disk.dataset.map);
    walkEarth({zoom:1},12);
    assert.equal(full,0);
    walkEarth({zoom:6},100);
    assert(full,'magnification requests the original Earth layers');
    disk.dataset=before;earthMaps.day.image=mainImage;loadEarthMaps=layers;
    console.log('Small lunar Earth defers full planet maps until magnified.');
  }
  {
    const keep={...riseAssets};
    const small=decodeRisePreview(fastRise,1);
    assert.throws(()=>decodeRisePreview(fastRise.slice(1),1));
    for(const [key,w,h] of [['orbit',288,288],['height',896,384],['albedo',532,228]]){
      assert.equal(small[key].length,w*h);
      for(let j=0;j<h;j+=5)for(let i=0;i<w;i+=3){
        let t=0;
        for(let y=0;y<4;y++)for(let x=0;x<4;x++)t+=keep[key][(4*j+y)*4*w+4*i+x];
        assert.equal(small[key][j*w+i],key==='albedo'?round(t/16):round(t/32)*2||0);
      }
    }
    const whole=moonField.grid;
    Object.assign(riseAssets,{height:null,orbit:null,albedo:null,preview:small});
    moonField.grid=null;
    location.hash='#visit=earthrise&t=237';applyLink();
    const s=visit.walk;
    assert(!s.reel.waiting&&s.skyPose&&s.flight);
    for(const t of [204,228,237,272,306,336]){
      seekSky(s,t);
      const p=s.world.point,z=skyElevation(p.lat,p.lon);
      close(s.flight.height+z+1.66,riseAltitude,'stable orbital radius before full detail',1e-6);
      const c=walkCamera(s,390,844),rgba=riseStripPixels(s,c,140,303);
      assert(rgba.some(v=>v>130));
      assert(Number.isFinite(riseElevation(-12,99)));
      assert(riseReflectance(-12,98)>0);
    }
    Object.assign(riseAssets,keep);moonField.grid=whole;
    delete riseAssets.preview;
    location.hash='';applyLink();
    console.log('Earthrise compact fields, replay camera radius and software terrain passed.');
  }
  {
    const original=document.createElement;
    const w=3584,h=301,canvas={},input={naturalWidth:w,naturalHeight:h};
    let calls=0,first=0;
    document.createElement=tag=>{
      assert.equal(tag,'canvas');
      canvas.getContext=()=>({
        drawImage(img,sx,sy,sw,sh,dx,dy,dw,dh){
          assert.equal(img,input);
          assert.deepEqual([sx,sy,sw,dx,dy,dw,dh],[0,first,w,0,0,w,sh]);
          assert(canvas.width*canvas.height*4<=524288);
          calls++;
        },
        getImageData(x,y,width,n){
          assert.equal(width,w);
          const data=new Uint8ClampedArray(w*n*4);
          for(let i=0;i<w*n;i++)data[i*4]=(first*w+i)%241;
          first+=n;
          return {data};
        }
      });
      return canvas;
    };
    const bytes=moonImageChannel(input);
    assert.equal(bytes.length,w*h);
    assert(calls>1&&first===h&&canvas.width*canvas.height===1);
    for(let k=0;k<bytes.length;k+=103)assert.equal(bytes[k],k%241);
    document.createElement=original;
    console.log('Regional field decoding uses bounded canvas strips and keeps every sample.');
  }
  {
    for(const site of lunarSites){
      const field=readWalkGrid(site),loaded=lunarHeights(site);
      assert(field&&loaded);
      site.relief=null;
      const ground=walkGround(site,field,true);
      const s=walkModel(ground,walkMesh(ground));
      const atmosphere=walkGeometry(s),parts=atmosphere.parts,local=walkRockField(s);
      const original=s.mesh,first=original.verts.slice(0,800);
      site.relief=loaded;
      walkExtendHorizon(s);
      assert(s.hasHorizon&&s.mesh!==original);
      assert.equal(original.faces,s.mesh.faces);
      assert.equal(original.verts,s.mesh.verts);
      assert(s.mesh.outer>0&&s.mesh.outer<s.mesh.verts.length);
      assert.deepEqual(s.mesh.verts.subarray(0,800),first);
      const exact=walkMesh(walkGround(site,field));
      assert.deepEqual(s.mesh.verts,exact.verts,'partial horizon equals a complete terrain rebuild');
      assert.deepEqual(s.mesh.faces,exact.faces);
      const updated=walkGeometry(s);
      assert.equal(updated.parts,parts,'keep the existing lander');
      assert.deepEqual(updated.rocks,walkRocks({...s,mesh:exact}),'far outcrops follow the new heights');
      assert.equal(walkRockField(s),local,'central stone field remains resident');
      assert.deepEqual(local,walkRockField({...s,stones:null,mesh:exact}));
    }
    console.log('Late LOLA horizons retain near-field geometry and match full rebuilds.');
  }
  {
    location.hash='#visit=yutu-2&camera=follow';applyLink();
    const s=visit.walk,r=s.rover;
    const start=[r.x,r.z,r.range];
    for(let i=0;i<25;i++)driveRover(s,.04,1,0,false);
    vector([r.x,r.z,r.range],start,'rotation in place');
    assert(r.track.length>20,'turns leave arcs even when the center stands still');
    const rings=r.track.map(t=>hypot(t.x-r.x,t.z-r.z));
    assert(rings.some(d=>abs(d-.62)<.001)&&rings.some(d=>abs(d-hypot(.62,.604))<.001));
    assert(r.spin[1]<0&&r.spin[4]>0,'opposite sides roll in opposite directions');
    close(r.spin[1],-.62*1.28/.182,'left center angular travel',1e-6);
    close(r.spin[4],-r.spin[1],'right center angular travel');
    assert.equal(r.steer[1],0);assert.equal(r.steer[4],0);
    close(r.steer[0],-r.steer[2],'front and rear oppose one another');
    assert(r.steer[0]*r.steer[3]<0,'inner and outer corners pivot in opposite directions');
    const pts=walkTracks(s),spec=yutuTransforms(s);
    assert.equal(spec.spin.length,12*9);
    assert.equal(spec.spin.byteLength+spec.body.byteLength+spec.offsets.byteLength,624);
    for(let i=0;i<12;i++){
      const col=j=>spec.spin.subarray(9*i+3*j,9*i+3*j+3);
      for(let j=0;j<3;j++)close(hypot(...col(j)),1,'unit wheel basis',.00001);
      const normal=cross(col(0),col(1));
      for(let k=0;k<3;k++)close(normal[k],col(2)[k],'orthogonal joints',.00001);
    }
    const stillPose=spec.spin.slice(),printCount=r.track.length;
    for(let i=0;i<10;i++)driveRover(s,.04,0,0,false);
    assert.deepEqual(yutuTransforms(s).spin,stillPose);
    assert.equal(walkTracks(s),pts,'reuse tracks while parked');
    assert.equal(r.track.length,printCount);
    for(let i=0;i<10;i++)driveRover(s,.04,0,1,false);
    assert(r.steer.every(a=>abs(a)<1e-6));
    const a=r.spin.slice(),distance=r.range;
    for(let i=0;i<8;i++)driveRover(s,.04,0,1,false);
    for(let j=0;j<6;j++)close((r.spin[j]-a[j])*.182,r.range-distance,'no tread slip on a straight',1e-5);
    for(let i=0;i<10;i++)driveRover(s,.04,0,-1,false);
    const b=r.spin.slice();
    driveRover(s,.04,0,-1,false);
    assert(r.spin.every((angle,i)=>angle<b[i]),'backing up reverses every wheel');
    const before=r.spin.slice();
    for(let i=0;i<20;i++)driveRover(s,.04,.42,-1,false);
    assert(before[1]-r.spin[1]>before[4]-r.spin[4],'the outer wheel covers the longer arc');
    for(let i=0;i<780;i++)driveRover(s,.04,.65,1,true);
    assert(r.track.length<=1800&&r.track.every(p=>isFinite(p.x+p.z+p.heading)));
    assert(walkTracks(s).every(Number.isFinite));
    location.hash='';applyLink();
    console.log('Independent Yutu 2 steering, reverse, pivots, tread arcs and parking passed.');
  }
  {
    location.hash='#visit=yutu-2&camera=follow';applyLink();
    const s=visit.walk,r=s.rover,staticMarks=walkTracks(s);
    assert(!yutuTreads(s),'no wheel buffer before driving');
    let sent=0,writes=0,cache,cursor=0;
    for(let j=0;j<680;j++){
      driveRover(s,.025,.7,1,false);
      const batch=yutuTreads(s);
      if(!batch)continue;
      const {data,count}=batch;
      if(!cache||cache.length!==batch.buffer.length){
        cache=new Float32Array(batch.buffer.length);cursor=0;
      }
      yutuRanges(cursor,count,(a,b)=>{
        const next=data.subarray(a*144,b*144);
        sent+=next.byteLength;cache.set(next,a*144);writes++;
      });
      cursor=count;
      assert.equal(walkTracks(s),staticMarks,'boots and approach marks stay resident during a drive');
      assert.equal(data.length,144*r.track.length);
      if(!(j%97))assert.deepEqual(cache.subarray(0,data.length),data);
    }
    assert(cursor>1800&&writes>200&&sent<6e6,'send new tread impressions, including across the ring seam');
    const tape=yutuTreads(s);
    assert.deepEqual(cache.subarray(0,tape.data.length),tape.data);
    const full=yutuTreads({...s,rover:{...r,treads:null}}).data;
    assert.deepEqual(full,tape.data,'incremental marks match a full rebuild');
    assert.equal(full.length,1800*144);
    assert.equal(yutuTreads(s).data,tape.data);
    walkPrint(s);
    assert.notEqual(walkTracks(s),staticMarks);
    assert.equal(yutuTreads(s).data,tape.data);
    location.hash='';applyLink();
    console.log('Incremental tire imprints, independent boot prints and buffer wrap passed.');
  }
  {
    const types=[['tycho',6163,-2977],['copernicus',1296,-3516],['south-pole',5450,1282]];
    for(const [id,index,mid] of types){
      const center=moonNamedPoint(moonPlaceById(index)),a=moonInsetAt(center);
      assert.equal(a.id,id);
      const f=reliefFiles[id],raw=readMoonRegion(f.data,a.w,a.h,1);
      f.check(raw);
      assert.equal(raw[a.w*a.h/2+a.w/2],mid);
      const photo=decodeInsetReflectance(a,f.data);
      if(a.pole)assert(!photo);
      else{
        assert.equal(photo.length,a.band*171);
        assert.equal(photo.reduce((x,y)=>x+y),id==='tycho'?4123591:2265065,'preserve WAC samples at the crop offset');
        assert.equal(photo[a.band*85+floor(a.band/2)],id==='tycho'?118:100);
        assert.throws(()=>decodeInsetReflectance(a,f.data.subarray(0,-1800)),'reject missing reflectance bytes');
      }
      const layer={def:a,grid:decodeMoonInset(a,f.data),enabled:true};
      assert.throws(()=>decodeMoonInset(a,f.data.slice(0,418)),'reject incomplete high resolution terrain');
      let count=0,error=0;
      const point=(x,y)=>{
        if(!a.pole)return [a.north-(y+.5)/256,a.west+(x+.5)/256];
        const u=(x+.5-a.w/2)*80,v=(a.h/2-y-.5)*80;
        return [2*Math.atan(hypot(u,v)/(2*moonRadius))/RAD-90,Math.atan2(u,v)/RAD];
      };
      for(let j=80;j<a.h-80;j+=47)for(let i=80;i<a.w-80;i+=47){
        const [lat,lon]=point(i,j),m=raw[i+j*a.w];
        close(moonInsetHeight(layer,lat,lon,0),m,'registration at the sample center',.0001);
        error+=abs(moonWorldElevation(lat,lon)-m);count++;
      }
      assert(error/count<115,'regional relief lines up with the lower resolution map');
      for(const x of [-.5,a.w-.5]){
        const [lat,lon]=point(x,311);
        close(moonInsetHeight(layer,lat,lon,726),726,'a smooth boundary onto the underlying relief',.00001);
      }
      if(a.pole){
        const h=moonInsetHeight(layer,-90,0,0);
        for(const lon of [-180,-146,-39,106,179,180])close(moonInsetHeight(layer,-90,lon,0),h,'one physical south pole',.000001);
        close(moonInsetHeight(layer,-89.51,-180,0),moonInsetHeight(layer,-89.51,180,0),'both sides of the date line',.000001);
      }
    }
    assert(!moonInsetAt(moonFrame(0,0))&&!moonInsetAt(moonFrame(89.8,0)));
    console.log('Tycho, Copernicus and south pole data integrity, georeferencing and edge blending passed.');
  }
  {
    const create=document.createElement,extract=moonImageChannel;
    const issued=[];
    document.createElement=tag=>{
      const img=create(tag);
      if(tag==='img')issued.push(img);
      return img;
    };
    for(const d of moonInsets)$('#inset-'+d.id).dataset={map:d.id,bytes:990176};
    moonImageChannel=img=>reliefFiles[img.src].data;
    const arrive=img=>{
      const f=reliefFiles[img.src];img.naturalWidth=f.w;img.naturalHeight=f.h;img.onload();
    };
    location.hash='#visit=lunar-atlas&place=6163&sweep=-2.34,1';applyLink();
    const s=visit.walk,q=s.flight.sweep.center;
    const base=moonElevation(q.lat,q.lon),before=s.flight.height;
    assert.equal(issued.length,0,'circling on the standard map never requests the HD file');
    const control=$('#moon-hd');
    control.onclick();
    assert.equal(issued.at(-1).src,'tycho');assert(s.inset.pending);
    const oldAngle=s.flight.sweep.angle;
    issued.at(-1).onerror();
    assert(s.inset.failed&&!s.inset.grid&&!s.inset.pending);
    assert.equal(moonElevation(q.lat,q.lon),base,'a failed download leaves the flight intact');
    control.onclick();arrive(issued.at(-1));
    assert.equal(issued.length,2);
    assert(s.inset.grid&&moonActiveInset(s));
    const high=moonElevation(q.lat,q.lon);
    assert(abs(high-base)>1);
    assert.notEqual(s.flight.height,before);
    assert.equal(s.flight.sweep.angle,oldAngle);
    assert(s.flight.paused);
    assert(walkHash().includes('hd=tycho'));
    control.onclick();
    assert.equal(moonElevation(q.lat,q.lon),base);
    close(s.flight.height,before,'comparison at the original camera');
    control.onclick();
    assert.equal(issued.length,2,'reuse the selected area');
    assert.equal(moonElevation(q.lat,q.lon),high);
    assert(moonSection(q).samples.length>=361,'sample the high resolution section at chart resolution');
    const link='#visit=change-4'+walkHash();
    location.hash=link;applyLink();
    assert.equal(issued.at(-1).src,'tycho');
    const late=issued.at(-1);
    location.hash='#visit=lunar-atlas&place=5450&survey=1&hd=1';applyLink();
    assert.equal(issued.at(-1).src,'south-pole');
    const polar=visit.walk;
    arrive(late);
    assert(!moonActiveInset(polar),'a stale region cannot replace a new visit');
    arrive(issued.at(-1));assert.equal(moonActiveInset(polar).def.id,'south-pole');
    location.hash='#visit=lunar-atlas&place=1296';applyLink();
    const map=visit.walk;
    assert.equal(map.info,'moon');
    $('#moon-map-hd').onclick();assert.equal(issued.at(-1).src,'copernicus');
    arrive(issued.at(-1));assert.equal(map.inset.def.id,'copernicus');
    assert.equal($('#moon-map-hd')['aria-pressed'],'true');
    assert.match($('#moon-data').textContent,/SLDEM2015.*Simulated/);
    const ctx={createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}}};
    const region=map.chart;
    const fine=moonDetailImage(ctx,region,416,208);
    assert.equal(fine,moonDetailImage(ctx,region,416,208));
    $('#moon-map-hd').onclick();
    assert.match($('#moon-data').textContent,/LOLA/);
    const soft=moonDetailImage(ctx,region,416,208);
    assert.notEqual(soft,fine);
    const contrast=data=>{
      let sum=0;
      for(let j=78;j<130;j++)for(let i=155;i<261;i++){
        const k=4*(j*416+i);sum+=abs(data[k]-data[k+4]);
      }
      return sum;
    };
    assert(contrast(fine.data)>contrast(soft.data)*1.15,'show native local slopes in the map');
    $('#moon-map-hd').onclick();
    assert.deepEqual(moonDetailImage(ctx,region,416,208).data,fine.data);
    assert.equal($('#moon-map-hd')['aria-pressed'],'true');
    const amount=issued.length;
    location.hash='#visit=apollo-11&view=surface&hd=1';applyLink();
    assert.equal(issued.length,amount);assert(!visit.walk.inset);
    location.hash='';applyLink();
    document.createElement=create;moonImageChannel=extract;
    console.log('Optional HD flyovers, comparison, retries, atlas controls and visit isolation passed.');
  }
  {
    // A 1 km ridge on a 160 m grid at the pole shadows the ground on
    // only one side. The line of sight has a grade of 1/2.
    const n=64,layer={def:{pole:true,w:n,h:n},grid:new Int16Array(n*n)};
    for(let j=0;j<n;j++)layer.grid.fill(2000,j*n+32,j*n+34);
    const first=moonInsetShade(layer,norm([1,-.5,0]));
    const get=(x,y)=>first.mask[y*first.w+x];
    assert(first.w===32&&first.h===32&&first.mask.length===1024);
    assert(get(17,8)>240&&get(15,8)<12&&get(5,8)<12&&get(2,8)>240);
    const rev=first.revision;
    assert.equal(moonInsetShade(layer,norm([1,-.5,1e-6])).revision,rev,'a fixed sun reuses the shadow field');
    const second=moonInsetShade(layer,norm([-1,-.5,0]));
    assert.equal(second.mask,first.mask,'reuse the work buffer at another Sun angle');
    assert(second.revision>rev);
    assert(get(15,25)>240&&get(17,25)<12&&get(30,25)>240);
    const noon=moonInsetShade(layer,[0,-1,0]);
    assert(noon.mask.every(a=>a===255),'overhead Sun');
    const night=moonInsetShade(layer,[0,1,0]);
    assert(night.mask.every(a=>a===0),'Sun below the local horizon');
    const diag=moonInsetShade(layer,norm([1,-.44,.75]));
    assert(diag.mask.every(Number.isFinite)&&diag.mask.some(a=>a>80));
    console.log('Relief horizon direction, curvature, shadow length and caching passed.');
  }
  {
    for(const id of ['tycho','south-pole']){
      const def=moonInsets.find(a=>a.id===id),bytes=reliefFiles[id].data;
      const layer={def,grid:decodeMoonInset(def,bytes),band:decodeInsetReflectance(def,bytes),enabled:true};
      const pos=def.pole?moonFrame(-89.67,129.78):moonFrame(-43.2958,-11.2153);
      const dir=norm([.5,-.065,.95]),shade=moonInsetShade(layer,dir);
      const p=[0,0];
      function read(t){
        const out=moonInsetPixel(layer,shade,dir,t.lat,t.lon,...t.n,p);
        assert(out===1&&Number.isFinite(p[0])&&Number.isFinite(p[1]),'finite contact sample');
        return p[0];
      }
      const v=read(pos);
      assert(v>=0&&v<300);
      if(def.pole)close(read(moonFrame(-90,123)),read(moonFrame(-90,-57)),'matching pole shade',.00001);
      assert.equal(moonInsetPixel(layer,shade,dir,35,87,...moonFrame(35,87).n,p),0);
    }
    console.log('Software slope, regional shadow and pole continuity passed.');
  }
  {
    let names=0,landing=0;
    const build=walkGround,gazetteer=needMoonNames;
    walkGround=(...args)=>{landing++;return build(...args)};
    needMoonNames=(...args)=>{names++;return gazetteer(...args)};
    for(const id of [6163,1296,5450]){
      location.hash='#visit=lunar-atlas&place='+id+'&sweep=0.12,2';
      applyLink();
      const s=visit.walk;
      assert(s.wild&&!s.mesh&&!s.ground.field&&s.flight.paused&&s.flight.mode==='survey');
      const d=s.flight.sweep.center.feature,reference=moonPlaceById(id);
      for(const k of ['name','id','code','lat','lon','kind','km'])assert.equal(d[k],reference[k]);
      assert.equal(landing,0,'the starter camera does not construct a distant landing site');
      assert.equal(names,0,'launch a featured flyover without fetching the entire gazetteer');
      assert.equal(s.flight.rate,2);
      $('#moon-lift').onclick();
      assert.equal(s.flight.mode,'route');
      moonFly(s,30);
      assert(!s.flight&&s.mesh&&s.world.outside);
      assert(moonLeg(s.world.point,moonNamedPoint(d)).length<1);
      if(id===5450){
        moonDirect(s,0);moonFly(s,32);
        assert(s.index===0&&!s.wild&&!s.flight&&s.ground.field&&s.mesh);
      }
    }
    walkGround=build;needMoonNames=gazetteer;
    location.hash='#visit=lunar-atlas&place=nonsense&survey=1';applyLink();
    assert(visit.walk.info==='moon'&&!visit.walk.flight,'bad destination returns to the planner');
    location.hash='';applyLink();
    console.log('Direct flyovers start in space and build a site only when needed.');
  }
  {
    for(const id of [5450,1296]){
      const start='#visit=lunar-atlas&place='+id+'&sweep=-2.34,1';
      location.hash=start;applyLink();
      let s=visit.walk;
      const center=s.flight.sweep.center,sun=moonGlobalSun(s);
      const same=(a,b)=>a.forEach((v,i)=>close(v,b[i],'fixed sunlight through takeover and descent',1e-7));
      moonBrake(s);s.keys.add('w');
      for(let i=0;i<5;i++)moonFly(s,.1);
      s.keys.clear();
      same(moonGlobalSun(s),sun);
      const link='#visit=apollo-11'+walkHash();
      location.hash=link;applyLink();s=visit.walk;
      same(moonGlobalSun(s),sun);
      if(id===5450)for(const point of [moonFrame(-89.99,20),moonFrame(-90,0),moonFrame(-89.99,-160)]){
        moonPlace(s,point);
        same(moonGlobalSun(s),sun);
      }
      moonLand(s);moonFly(s,10);
      assert(!s.flight);
      same(moonGlobalSun(s),sun);
      walkClock(s);
      assert(dot(sun,moonGlobalSun(s))<.999,'lighting controls remain available');
      location.hash=start;applyLink();s=visit.walk;
      moonLift(s);
      for(let i=0;i<30&&s.flight;i++){
        moonFly(s,.52);same(moonGlobalSun(s),sun);
      }
      assert(!s.flight&&moonLeg(s.world.point,center).length<1);
      moonDirect(s,0);
      moonFly(s,.06);
      same(moonGlobalSun(s),sun);
      moonFly(s,30);
      assert(!s.flight&&!s.world.outside&&s.index===0);
      const arrive=moonGlobalSun(s);
      location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
      // Small differences between the site center and the spawn.
      assert(dot(arrive,moonGlobalSun(visit.walk))>.9999999);
    }
    location.hash='';applyLink();
    console.log('Stable lunar illumination on manual takeover, polar crossings, bookmarks and landings passed.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=yutu-2&start=ground';applyLink();
    const s=visit.walk;
    const model=suitModel(),v=model.src;
    assert.strictEqual(model,suitModel(),'one shared tailored suit');
    assert(v.length%12===0&&model.bones.length===v.length/12);
    assert(model.faces.length%3===0&&model.lower%3===0&&model.lower<model.faces.length);
    assert(v.byteLength+model.faces.byteLength+model.bones.byteLength+model.groups.byteLength<2300000,'keep the visitor cache within the handheld budget');
    assert.equal(new Set(model.bones).size,13,'independent upper and lower limbs');
    assert(v.every(Number.isFinite));
    const materials=new Set();
    for(let k=0;k<v.length;k+=12){
      close(hypot(v[k+3],v[k+4],v[k+5]),1,'tailored normals',.0002);
      materials.add(v[k+11]);
    }
    for(const id of [9,14,15,16,17,18])assert(materials.has(id),'suit material '+id);
    assert(model.faces.every(i=>i<v.length/12));
    for(let i=0;i<model.lower;i++)assert.notEqual(v[12*model.faces[i]+11],9,'the visitor never sees the inside of a visor');
    let vertices=0;
    for(let t=0;t<12;t++){
      s.air=t<10?0:.64;s.yaw=t*.734;s.pace=1.64;s.distance=.48*t;
      s.forward=cos(t*.51);s.strafe=sin(t*.51);
      const pose=suitTransforms(s),pair=walkPose(s);
      assert(pose.spin.every(Number.isFinite)&&pose.offsets.every(Number.isFinite));
      assert.equal(suitTransforms(s),pose,'same joints drive color and shadow passes');
      for(const {hip,knee,foot,shoulder,elbow,glove} of pair){
        for(const [a,b,len] of [[hip,knee,.414],[knee,foot,.39],[shoulder,elbow,.287],[elbow,glove,.264]]){
          const d=hypot(...add(a,b,-1));
          assert(abs(d-len)<.046,'joint outside a natural reach · '+d+' vs '+len);
        }
        assert(knee[2]<max(foot[2],hip[2]),'forward knee bend');
      }
      if(t===5){
        const kit=walkBoots(s);
        assert.equal(kit.length,model.lower*12);
        assert.equal(walkBoots(s),kit);
        assert(kit.every(Number.isFinite));
        vertices=kit.length;
      }
    }
    assert(vertices>0);
    location.hash='';applyLink();
    console.log('Tailored suit, shared visitor rig, first-person clipping, arm and leg motion passed.');
  }
  {
    assert.equal(suitCubeFaces.length,6);
    for(const [right,up,forward] of suitCubeFaces){
      for(const a of [right,up,forward])close(hypot(...a),1,'visor basis length');
      close(dot(right,up),0,'visor basis is orthogonal');
      close(dot(cross(right,up),forward),-1,'cube orientation');
    }
    const rays=[[1,.3,-.24],[-1,-.16,.4],[.14,1,-.31],[.33,-1,-.29],[-.27,.32,1],[.19,.11,-1]];
    for(let i=0;i<6;i++){
      const [a,b,c]=suitCubeFaces[i],r=rays[i];
      const [x,y,z]=r,uv=[[-z,-y],[z,-y],[x,z],[x,-z],[x,-y],[-x,-y]][i];
      close(dot(r,a),uv[0],'visor horizontal sample');
      close(dot(r,b),uv[1],'visor vertical sample');
      close(dot(r,c),1,'visor face center');
    }
    console.log('Visor environment map uses all six cube directions with consistent orientation.');
  }
  {
    location.hash='#visit=yutu-2&camera=mast';applyLink();
    const s=visit.walk,rover=walkVehicle(s),land=walkGeometry(s).parts;
    const m=suitMirrorSoftware(s,land,rover);
    const texture=m.field;
    assert(texture.some(v=>v>90),'sunlit hardware reaches the visor');
    assert(texture.some(v=>v>0&&v<72),'dark insulation and wheel geometry register');
    const r=s.rover,p=suitTransforms(s).offsets;
    const q=add(roverPose(s).origin,[0,.66,0]);
    const ray=add(q,[p[0],p[1]+1.64,p[2]],-1);
    assert(suitMirrorRead(m,...ray)>0,'rover body seen in the correct direction');
    assert.equal(suitMirrorRead(m,0,1,0),0,'sky is transparent in the hardware probe');
    const hash=m.key;
    s.yaw+=.65;
    assert.equal(suitMirrorSoftware(s,land,rover).key,hash,'moving only the lens does not update the probe');
    r.x+=.41;r.revision++;
    const next=suitMirrorSoftware(s,land,walkVehicle(s));
    assert.notEqual(next.key,hash);
    assert.equal(next.field,texture,'software reflection storage reused');
    location.hash='';applyLink();
    console.log('Software visor reflects the actual lander and moving rover and reuses its cube.');
  }
  {
    const {src:v,bones}=suitModel();
    for(const side of [-1,1]){
      const ids=[];
      for(let k=0;k<bones.length;k++)if(bones[k]===(side===1?8:2)&&v[k*12+11]===18)ids.push(k*12);
      assert(ids.length>40,'an embroidered patch follows each curved sleeve');
      for(const i of ids){
        const r=hypot(v[i],v[i+2]),height=v[i+1];
        assert(side*v[i]>0&&height>-.238&&height<-.114,'patch stays on its own sleeve below the stripe');
        assert(r<.116&&r>.086);
        assert((v[i+3]*v[i]+v[i+5]*v[i+2])/r>.75,'badge faces out of the cloth');
      }
    }
    console.log('Sleeve patches follow the shape of the pressure garment.');
  }
  {
    listeners.motion({matches:false});
    for(const site of lunarSites){
      location.hash='#visit='+site.id+'&view=surface&start=ground&camera=suit';applyLink();
      const s=visit.walk;
      assert(s.exterior&&!walkRemote(s)&&!s.flight&&!s.drop,'suit view starts on foot');
      const [x,z,face]=[s.x,s.z,suitYaw(s)];
      for(const [w,h] of [[1280,720],[390,844],[844,390],[320,568]]){
        const c=walkCamera(s,w,h),bottom=walkFloor(s.mesh,x,z);
        const head=c.project([x,bottom+1.92,z]),shoe=c.project([x,bottom,z]);
        assert(head.y>h*.09&&shoe.y<h*.91&&shoe.y-head.y>h*.49,'the complete suit fits at '+site.id+' '+w);
        close(head.x,w*.5,'centered over the visitor',.01);
        assert(dot([sin(face),0,-cos(face)],add(c.eye,[x,bottom,z],-1))>1.4,'face the observer before moving');
      }
      const glass=$('#walk-glass'),p={pointerId:17,button:0,clientX:200,clientY:101},start=s.yaw;
      glass.setPointerCapture??=()=>{};
      glass.onpointerdown(p);glass.onpointermove({...p,clientX:317,clientY:107});glass.onpointerup({...p,type:'pointerup'});
      assert(shortAngle(s.yaw-start)>0,'drag right to orbit right');
      assert.deepEqual([s.x,s.z,suitYaw(s)],[x,z,face],'orbit never turns the visitor in place');
      for(let i=0;i<24;i++){
        s.yaw=i*PI/12;s.tilt=.22;
        const [u,v,w]=walkCamera(s,390,844).eye;
        assert(v-walkFloor(s.mesh,u,w)>.09,'an orbit clears the terrain');
      }
      s.yaw=start;s.tilt=-.19;s.zoom=1.63;
      const hash=walkHash();
      assert(hash.includes('&camera=suit'));
      location.hash='#visit='+site.id+hash;applyLink();
      const r=visit.walk;
      assert(r.exterior);
      close(shortAngle(suitYaw(r)-face),0,'suit heading survives a deep link',.00002);
      close(r.zoom,1.63,'exterior zoom survives a deep link');
      key('keydown','s');for(let j=0;j<15;j++)advanceWalk(r,.04);key('keyup','s');
      assert(r.distance>.8&&r.prints.length>0,'walk toward the viewer');
      close(shortAngle(r.yaw+PI-r.exterior.face),0,'suit turns into the walk',.03);
      assert(walkJump(r));
      advanceWalk(r,.09);assert(r.air>0);
      key('keydown','b');key('keyup','b');
      assert(!r.exterior&&!walkRemote(r)&&r.air>0,'helmets and exterior follow the same jump');
      assert.equal(r.zoom,1,'return to the original lens');
    }
    location.hash='#visit=yutu-2&start=ground';applyLink();
    const s=visit.walk;
    s.zoom=2.18;s.tilt=-.41;
    $('#walk-suit').onclick();assert(s.exterior);
    $('#walk-suit').onclick();assert(!s.exterior);
    close(s.tilt,-.41,'restore helmet pitch');close(s.zoom,2.18,'restore helmet focal length');
    $('#walk-suit').onclick();$('#walk-drive').onclick();
    assert(!s.exterior&&s.driving);
    key('keydown','b');key('keyup','b');assert(s.follow);
    toggleRover(s);$('#walk-suit').onclick();assert(s.exterior);
    moonTakeoff(s);assert(s.flight&&!s.exterior,'take off in first person');
    location.hash='';applyLink();
    console.log('On-foot suit view, camera clearance, walking, gestures, helmet, drive and flight transitions passed.');
  }
  {
    location.hash='#visit=yutu-2&camera=suit';applyLink();
    const s=visit.walk,model=suitModel();
    const check=(s)=>{
      const c=walkCamera(s,1280,720);
      const v=suitVertices(s),flat=walkExplorer(s);
      assert.equal(v.length,model.src.length);
      assert.strictEqual(v,suitVertices(s));
      for(let i=0;i<model.faces.length;i+=113){
        const a=model.faces[i]*12;
        for(let k=0;k<12;k++)close(v[a+k],flat[i*12+k],'same pose on the two CPU paths',.00001);
      }
      const u=suitFrustum(s,c);
      assert(u.visible&&u.clear,'a full-length view does not need near clipping');
    };
    check(s);
    for(let i=0;i<4;i++){
      s.air=.24*i;s.yaw+=1.12;s.distance+=.7;s.pace=1.08;
      check(s);
    }
    const c=walkCamera(s,1280,720);
    c.forward=mul(c.forward,-1);
    assert(!suitFrustum(s,c).visible,'avoid shading a visitor behind the observer');
    location.hash='';applyLink();
    console.log('Indexed visitor projection and clipping fallback use the same boot, suit and visor coordinates.');
  }
  {
    location.hash='#visit=yutu-2&camera=mast';applyLink();
    const s=visit.walk;
    const batches=[walkGeometry(s).rocks,walkRockField(s)];
    for(const data of batches){
      const groups=stoneBounds.get(data);
      assert(groups?.length&&groups.length%5===0);
      let k=0;
      for(let i=0;i<groups.length;i+=5){
        const end=groups[i]*12;
        assert(end>k&&end%36===0);
        for(;k<end;k+=12){
          const u=data[k]-groups[i+1],v=data[k+1]-groups[i+2],w=data[k+2]-groups[i+3];
          const h=v-data[k+6],r=groups[i+4];
          assert(u*u+max(v*v,h*h)+w*w<=r*r,'the entire sinking rock stays inside its visibility bounds');
        }
      }
      assert.equal(k,data.length);
    }
    for(let j=0;j<4;j++){
      s.yaw=j*1.57+.29;s.tilt=-.16*j;
      const c=walkCamera(s,580,326);
      const culled=walkRaster(s,c,240,135);
      const groups=batches.map(data=>stoneBounds.get(data));
      for(const data of batches)stoneBounds.delete(data);
      const all=walkRaster(s,c,240,135);
      assert.deepEqual(culled,all,'offscreen rocks have no effect on foreground or shadows');
      batches.forEach((data,i)=>stoneBounds.set(data,groups[i]));
    }
    location.hash='';applyLink();
    console.log('Conservative rock bounds preserve software pixels and shadows at every bearing.');
  }
  {
    const initial=visitorPatterns,request=window.requestIdleCallback;
    const tasks=[];
    window.requestIdleCallback=fn=>tasks.push(fn);
    visitorPatterns=undefined;
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    const s=visit.walk;
    warmSuit(s);warmSuit(s);
    assert.equal(tasks.length,1,'only one pending piece of the suit');
    tasks.shift()({timeRemaining:()=>15});
    assert(!visitorPatterns&&tasks.length===1,'split the garment across idle slots');
    const ready=suitModel();
    assert.deepEqual(ready.src,initial.src,'early demand finishes exactly the same model');
    tasks.shift()({timeRemaining:()=>10});
    assert.equal(ready,visitorPatterns);
    visitorPatterns=undefined;
    warmSuit(s);location.hash='';applyLink();
    tasks.shift()({timeRemaining:()=>10});
    assert.equal(tasks.length,0,'leaving the surface cancels pending work');
    window.requestIdleCallback=request;visitorPatterns=initial;
    console.log('Idle suit preparation is incremental, cancelable and safe under immediate use.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=yutu-2&camera=suit';applyLink();
    const s=visit.walk;
    s.yaw=s.exterior.face=PI;
    const marks=[];
    for(let j=0;j<102;j++){
      walkStep(s,1/60,0,1,false);
      const pose=suitTransforms(s),feet=walkPose(s);
      if(j>24){
        const d=feet[0],f=d.foot;
        const wx=s.x-f[0],wz=s.z-f[2],h=f[1]-.115+walkFloor(s.mesh,s.x,s.z)-walkFloor(s.mesh,wx,wz);
        if(h<.001)marks.push([j,wx,wz]);
        assert(h>-.001,'the shoe never sinks while swinging');
        assert(pose.spin.every(Number.isFinite));
      }
    }
    assert(marks.length>17,'the boots spend part of the gait in contact');
    for(let i=1;i<marks.length;i++){
      const [j,x,z]=marks[i],[k,u,v]=marks[i-1];
      if(j===k+1)assert(hypot(u-x,v-z)<.004,'planted boots stay planted');
    }
    const before=suitTransforms(s).offsets[1];
    for(let j=0;j<25;j++)advanceWalk(s,1/60);
    const after=suitTransforms(s).offsets[1];
    assert(abs(before-after)>.001,'weight shifts vertically through a step');
    close(after,walkFloor(s.mesh,s.x,s.z),'relax the suit after walking',.00002);
    assert.equal(s.pace,0);
    location.hash='';applyLink();
    console.log('The exterior walk keeps a planted foot still, then releases the knee and settles at rest.');
  }
  {
    location.hash='#visit=change-4&view=surface&walk=12.23,4.54,-.682,-.152,1,0,1&camera=suit&pose=2.036,-.25,1';applyLink();
    const s=visit.walk;s.air=.98;
    const skin=suitVertices(s);
    for(const pitch of [.23,0,-.15,-.32,-.6,-1.31]){
      s.tilt=pitch;
      const c=walkCamera(s,1280,720);
      let top=720,bottom=0;
      for(let k=0;k<skin.length;k+=12){
        const p=c.project(skin.subarray(k,k+3));
        top=min(top,p.y);bottom=max(bottom,p.y);
      }
      assert(top>37&&bottom<684,'antenna, helmet and boots all fit at the apex of a jump');
    }
    location.hash='';applyLink();
  }
  {
    const rows=jezeroRoute.stops;
    assert.equal(rows.length,267,'one final position per recorded sol through 1000');
    assert.equal(jezeroRoute.legs.length,271,'keep NASA track gaps');
    assert.deepEqual(rows[0].slice(0,3),[13,77.45088572,18.44462715]);
    assert.equal(rows.at(-1)[0],1000);
    close(rows.at(-1)[5],22888.77,'reported distance in meters',.01);
    for(let i=0;i<rows.length;i++){
      const [sol,lon,lat,z,heading,distance]=rows[i];
      assert(rows[i].every(Number.isFinite));
      assert(lon>77&&lon<78&&lat>18&&lat<19&&z< -2000&&z> -2900&&abs(heading)<=360);
      if(i)assert(sol>rows[i-1][0]&&distance>=rows[i-1][5]);
    }
    for(const [sol,...vertices] of jezeroRoute.legs){
      assert(sol>13&&sol<=1000&&vertices.length>=4&&vertices.length%2===0);
      assert(vertices.every(v=>Number.isInteger(v)&&abs(v)<120000));
    }
    console.log('Jezero recorded stops, track separation, coordinates and cumulative distance passed.');
  }
  {
    const p=groundFrame(18.44462715,77.45088572,marsDatum);
    assert.equal(p.radius,3396190);
    for(const [x,z] of [[3.58,6.294],[0,0],[-6317,-2891],[2315,45071],[114,3400]]){
      const q=surfacePosition(p,x,z),[u,v]=surfaceXZ(p,q);
      close(x,u,'ground east coordinate round trip',.00001);close(z,v,'ground south coordinate round trip',.00001);
    }
    for(const [lat,lon] of [[89.997,357.612],[-89.995,12],[5.74,359.999],[0,34]]){
      const a=groundFrame(lat,lon,marsDatum),b=surfacePosition(a,799.35,-2291);
      const [x,z]=surfaceXZ(a,b);
      close(x,799.35,'east including over the pole',.0001);close(z,-2291,'south including over the pole',.0001);
    }
    const j=jezeroPixel(p);
    close(j.x,13511.824,'HiRISE east sample position',1e-7);
    close(j.z,13318.305,'HiRISE north sample position',1e-7);
    assert.equal(marsWindow(p)?.id,'jezero');
    for(const [i,k] of ['olympus','marineris','hellas'].entries())assert.equal(marsWindow(marsSites[i]).id,k);
    assert.equal(marsWindow({lat:-31,lon:40}),null);
    console.log('Metric surface positions, east longitude, polar crossings and Mars map registration passed.');
  }
  {
    const controls=[{lat:18.44462715,lon:77.45088572},...marsSites];
    for(let i=0;i<4;i++){
      const tile=marsWindow(controls[i]);
      const key='meg128-'+tile.id,raw=surfaceFiles[key];
      const data=unpackPlanetHeight(raw.data,tile);
      raw.check(data);
      assert.equal(data.length,tile.w*tile.h);
      assert.equal(data[(tile.h/2)*tile.w+tile.w/2],[-2571,20270,-4299,-6628][i]);
      const center=readSurfaceGrid(data,tile.w,tile.h,tile.w*.5,tile.h*.5);
      assert(center> -9000&&center<22000);
      close(readSurfaceGrid(data,tile.w,tile.h,2.5,3.5),data[3*tile.w+2],'center of regional grid cell');
      assert.throws(()=>unpackPlanetHeight(raw.data.subarray(0,99),tile));
    }
    const sample=new Int16Array([9,2,3,-32768]);
    assert.equal(readSurfaceGrid(sample,2,2,1,1),null,'do not blend through missing cells');
    assert.equal(readSurfaceGrid(sample,2,2,-1,0),null,'stay within the mapped footprint');
    console.log('MOLA 128-pixel regional grids, orientation and missing-sample handling passed.');
  }
  {
    const fields=new Map();
    for(const t of [jezeroBasin,...jezeroTiles]){
      const id=surfaceFile(t),input=surfaceFiles[id];
      const field=unpackPlanetHeight(input.data,t);
      input.check(field);fields.set(id,field);
      assert(t.step===16||!field.includes(-32768));
      keepSurfaceTile(t,field);
    }
    assert.equal(surfaceRegions.size,4,'one regional grid with at most three local details');
    let maxOffset=0;
    const seen=new Set();
    for(const [sol,lon,lat,height] of jezeroRoute.stops){
      const pixel=jezeroPixel({lon,lat}),tile=jezeroWindow(pixel);
      assert(tile,'every stop has one-meter coverage, including sol '+sol);
      seen.add(tile.id);
      const area=jezeroSample(tile,fields.get(surfaceFile(tile)),pixel.x,pixel.z);
      assert(abs(area-height)<1,'published waypoint vs terrain for sol '+sol);
      maxOffset=max(maxOffset,abs(area-height));
      const wide=jezeroSample(jezeroBasin,fields.get('jezero-basin'),pixel.x,pixel.z);
      assert(abs(area-wide)<10,'regional elevation at sol '+sol);
    }
    assert.equal(seen.size,14);
    const q=jezeroPixel({lat:18.44462715,lon:77.45088572});
    assert.equal(jezeroWindow(q).id,0,'first grid has an explicit zero index');
    assert.equal(jezeroWindow({x:50,z:2048}),null);
    assert.equal(jezeroSample(jezeroBasin,fields.get('jezero-basin'),0,0),null);
    surfaceRegions.clear();
    console.log('All 267 rover stops checked against the survey and all nineteen one-meter grids verified.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const g=marsGround(p);
    const survey=g.survey(0,0);
    assert.equal(survey.spacing,1);
    assert(abs(survey.elevation+2569.91)<.25);
    assert(abs(g.height(0,0,.25))<.06);
    assert.equal(g.survey(-2700,-340).spacing,16);
    assert.equal(g.survey(-26000,-3400).spacing,463);
    assert.equal(g.survey(-260000,-340).spacing,0,'beyond the last loaded numerical grid');
    for(const site of marsSites){
      const top=marsGround(groundFrame(site.lat,site.lon,marsDatum));
      const {elevation,spacing}=top.survey(0,0);
      assert.equal(spacing,463);
      assert(Number.isFinite(elevation)&&abs(top.height(0,0,.25))<2);
      for(const x of [7.35,-128,9419,13380,70123,202342])assert(Number.isFinite(top.height(x,x*.71,12)));
    }
    const r=jezeroRoute.stops.find(([sol,lon,lat])=>jezeroWindow(jezeroPixel({lat,lon})).id===1);
    const [u,v]=surfaceXZ(p,{lat:r[2],lon:r[1]});
    prime(jezeroTiles[1]);
    const h=marsGround(p);
    close(h.survey(u,v).elevation,r[3],'adjacent frame reads same survey',.00015);
    const boundary=jezeroTiles[1].top+32;
    let lastHeight;
    for(let z=boundary-26;z<boundary+26;z+=.25){
      const q=groundFrame((1106618-z)/jezeroMeter,p.lon,marsDatum);
      const height=h.survey(...surfaceXZ(p,q)).elevation;
      if(lastHeight!=null)assert(abs(height-lastHeight)<.22,'no step at shared cell boundary');
      lastHeight=height;
    }
    surfaceRegions.clear();
    console.log('Jezero high and medium resolution, MOLA, neighboring grids and smooth survey boundaries passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const h=new URLSearchParams({visit:'jezero',start:'ground'});
    const d=marsLanding(h,'mars');
    assert.equal(d.sol,13);assert.equal(d.site.id,'jezero');
    assert.equal(d.home.lon,77.45088572);
    const pick=marsLanding(new URLSearchParams('visit=jezero&sol=99999'),'mars');
    assert.equal(pick.sol,1000);
    const fallback=marsLanding(new URLSearchParams('at=90.04,NaN&walk=3,NaN,1,2,3,3,1'),'olympus-mons');
    assert.equal(fallback.site.id,'olympus-mons');
    const x=marsLanding(new URLSearchParams('at=-.92,-80'),'mars');
    assert.equal(x.site.id,'mars');assert.equal(x.home.lon,280);
    const s=expeditionModel(d,h);
    assert(s.mesh.verts.every(Number.isFinite));
    assert.equal(s.index,4);assert.equal(s.drop,0);
    assert.equal(s.spots.length,1);
    assert.equal(s.planet.sol,13);
    assert.equal(s.planet.gravity,3.71);
    assert.equal(s.ground.survey(s.x,s.z).spacing,1);
    const c=walkCamera(s,1280,720),mark=c.project([0,1,0]);
    assert(mark.depth>3&&mark.depth<9&&abs(mark.x-640)<180&&abs(mark.y-360)<125);
    walkJump(s);for(let i=0;i<36;i++)walkStep(s,1/60,0,0);
    assert(s.air>.4&&s.air<.9,'lower jump under Martian gravity');
    for(let i=0;i<90;i++)walkStep(s,1/60,0,0);assert.equal(s.air,0);
    surfaceRegions.clear();
    console.log('Mars landing selection, first-person rover framing and local gravity passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const start='#visit=jezero&sol=13&start=ground';
    location.hash=start;applyLink();
    let s=visit.walk;
    assert.equal(s?.planet?.id,'mars');
    assert.equal(s.planet.sol,13);
    assert.equal(visitHost(),mars);
    assert.equal($('#walk').hidden,false);
    assert.equal($('#walk-load').hidden,true);
    const down=k=>walkKey({target:canvas,preventDefault(){}},k);
    down('b');assert(s.exterior);
    for(let i=0;i<80;i++)walkStep(s,1/45,1,0);
    assert(s.distance>2.9);
    const heading=s.yaw,a=expeditionPoint(s),hash=walkHash();
    assert(hash.includes('camera=suit')&&hash.includes('sol=13'));
    location.hash='#visit=mars'+hash;applyLink();
    s=visit.walk;
    assert(s.exterior&&hypot(...surfaceXZ(a,expeditionPoint(s)))<.002,'return to same Mars suit view');
    close(s.yaw,heading,'restored Mars angle',.00001);
    down('b');down('g');
    for(let i=0;i<170;i++)advanceWalk(s,1/60);
    assert(s.flight?.height>=18);
    down('w');down('+');
    for(let i=0;i<180;i++)advanceWalk(s,1/60);
    assert(hypot(...surfaceXZ(a,expeditionPoint(s)))>90,'free flight covers real ground');
    assert.equal(s.flight.step,1);
    s.keys.clear();
    const orbit=walkHash(),origin=expeditionPoint(s);
    location.hash='#visit=mars'+orbit;applyLink();
    s=visit.walk;
    assert(s.flight&&hypot(...surfaceXZ(origin,expeditionPoint(s)))<.003,'flight bookmark');
    down('g');for(let i=0;i<250;i++)advanceWalk(s,1/60);
    assert.equal(s.flight,null);assert.equal(s.air,0);
    assert.equal(visit.walk,s);
    down('m');assert.equal(s.info,'field');
    down('escape');assert.equal(s.info,'');
    down('h');assert.equal(s.info,'help');
    down('escape');
    location.hash='#visit=olympus-mons&view=surface&start=ground';applyLink();
    s=visit.walk;
    assert.equal(s.site.id,'olympus-mons');
    assert.equal(s.spots.length,0);
    endWalk();assert.equal(visit.walk,null);
    location.hash='#visit=change-4&view=surface&start=ground';applyLink();
    assert(visit.walk&&!visit.walk.planet);
    assert.equal($('#expedition-panel').hidden,true);
    endWalk();surfaceRegions.clear();
    console.log('Mars walk, suit view, flight, map, sharing and return to the Moon passed.');
  }
  {
    const raw=modelFiles.perseverance;
    const result=readSurfaceModel(raw,'perseverance');
    assert.equal(result.src.length,38697*12);
    assert.equal(result.faces.length,42923*3);
    assert(result.src.every(Number.isFinite));
    assert(result.faces.every(i=>i<result.src.length/12));
    assert.equal(new Set(result.groups).size,7);
    assert.throws(()=>readSurfaceModel(raw,'wrong-model'));
    assert.throws(()=>readSurfaceModel(raw.subarray(0,raw.length-1),'perseverance'));
    const bad=raw.slice();
    const i=new DataView(bad.buffer).getUint32(12,true)+28;
    bad[i+20]=255;
    assert.throws(()=>readSurfaceModel(bad,'perseverance'));
    const index=raw.slice();
    index[i+38697*24]=index[i+38697*24+1]=255;
    assert.throws(()=>readSurfaceModel(index,'perseverance'));
    console.log('Blender mesh, six moving contact groups, binary bounds and invalid packages passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const h=new URLSearchParams('visit=jezero&start=ground');
    const s=expeditionModel(marsLanding(h,'mars'),h);
    const model=readSurfaceModel(modelFiles.perseverance,'perseverance');
    const layout=perseverancePose(s,s.spots[0]),parts=perseveranceMesh(s,model,layout);
    assert.equal(parts.length,model.faces.length*12);
    const gap=Array(7).fill(Infinity);
    for(let k=0;k<model.faces.length;k++){
      const g=model.groups[model.faces[k]],i=k*12;
      if(g)gap[g]=min(gap[g],parts[i+1]-walkFloor(s.mesh,parts[i],parts[i+2]));
    }
    for(let i=1;i<=6;i++)assert(abs(gap[i])<.024,'wheel '+i+' contacts the local surface');
    assert(parts.every(Number.isFinite));
    assert.equal(layout.adjustments.length,7);
    surfaceRegions.clear();
    console.log('Perseverance suspension fit and every wheel contact verified at Jezero.');
  }
  {
    const local=readSurfaceModel(modelFiles.explorer,'explorer');
    const bytes=local.src.byteLength+local.faces.byteLength+local.bones.byteLength;
    assert.equal(new Set(local.bones).size,13);
    assert(bytes<2300000&&local.lower>2000&&local.lower<local.faces.length);
    const materials=new Set();
    for(let i=0;i<local.src.length;i+=12){
      close(hypot(...local.src.slice(i+3,i+6)),1,'unit garment normal',.001);
      materials.add(local.src[i+11]);
    }
    for(const id of [9,14,15,16,17,18])assert(materials.has(id),'garment finish '+id);
    for(let i=0;i<local.lower;i++)assert.notEqual(local.src[12*local.faces[i]+11],9,'hide helmet in first person');
    location.hash='#visit=yutu-2&start=ground';applyLink();
    const s=visit.walk,prior=suitModel();
    suitStart(s);const old=suitVertices(s);
    wearSuit(s,local);
    assert.equal(suitModel(),local);
    assert.notEqual(suitVertices(s),old);
    assert.equal(suitVertices(s).length,local.src.length);
    for(let i=0;i<13;i++){
      s.exterior.beat=TAU*i/12;s.exterior.strength=1;
      const v=suitVertices(s),base=walkFloor(s.mesh,s.x,s.z);
      let low=Infinity,high=-Infinity;
      for(let j=1;j<v.length;j+=12){low=min(low,v[j]);high=max(high,v[j])}
      assert(high-base>1.85&&high-base<1.96&&abs(low-base)<.13,'walk in a fitted garment');
      assert.equal(walkBoots(s).length,12*local.lower);
    }
    assert.equal(suitProjectIndexed(s,walkCamera(s,W,H),s.sun,W,H,H*.895).length,9*local.bones.length);
    wearSuit(s,prior);endWalk();
    console.log('Blender suit, all 13 articulated parts, lens exclusion, stride and live model swap passed.');
  }
  {
    const down=k=>walkKey({target:canvas,preventDefault(){}},k);
    location.hash='#visit=proxima-landing&start=ground';applyLink();
    let s=visit.walk;
    assert.equal(s?.planet?.id,'proxima-b','surface must open on planet b');
    assert.equal(visitHost(),proxima);
    assert.equal(visit.body,'proxima-b');
    assert.equal(s.ground.survey(0,0).elevation,null,'no measured height');
    assert.equal(s.index,5);assert(!s.spots.length);
    assert(proximaRadius()/RAD>.88&&proximaRadius()/RAD<.90,'physical angular radius');
    const star=alienStarlight(expeditionPoint(s));
    close(dot(star,star),1,'unit light vector');
    assert(star[1]>.04&&star[1]<.21,'star near horizon');
    close(alienStarlight(groundFrame(0,0,bWorldRadius))[1],1,'noon at 0,0');
    close(alienStarlight(groundFrame(0,180,bWorldRadius))[1],-1,'anti-stellar point');
    const checked=s.ground.height(21674,-1350,.25);
    const dest=surfacePosition(s.planet.origin,21674,-1350);
    const land=alienGround(dest);
    close(checked+s.ground.ref+bWorldRadius*(1-cos(hypot(21674,1350)/bWorldRadius)),land.ref,'same physical landscape after a rebase',.000001);
    down('l');assert(s.planet.flare,'opt-in flare');
    for(let i=0;i<180;i++)advanceWalk(s,1/60);
    assert(s.planet.burst>.5,'gradual peak');
    down('l');assert(!s.planet.flare&&!s.planet.burst,'cancel');
    down('b');assert(s.exterior);
    for(let i=0;i<65;i++)walkStep(s,.036,.22,1);
    const pos=expeditionPoint(s),yaw=s.yaw;
    location.hash='#visit=proxima-b'+walkHash();applyLink();
    s=visit.walk;
    assert(s.exterior&&hypot(...surfaceXZ(pos,expeditionPoint(s)))<.005);
    close(s.yaw,yaw,'restore angle',.00001);
    down('g');assert(s.flight&&!s.exterior);
    s.flight.step=4;s.flight.cruise=true;
    for(let i=0;i<72;i++)advanceWalk(s,1/60);
    assert(hypot(...surfaceXZ(pos,expeditionPoint(s)))>5900);
    down('g');for(let i=0;i<240;i++)advanceWalk(s,1/60);
    assert(!s.flight);
    endWalk();assert.equal(visit.body,'proxima-b');
    location.hash='#visit=proxima-b&view=surface&start=ground&at=-63,155';applyLink();
    s=visit.walk;
    assert(s?.planet?.beacon[1]<0&&s.sun[1]>.001);
    assert(s.mesh.verts.every(Number.isFinite));
    endWalk();
    location.hash='#visit=alpha-centauri-c&view=surface';applyLink();
    assert(!visit.walk,'stars cannot be landed on');
    console.log('Simulated Proxima b surface checks passed.');
  }
  function primeJezeroFixtures(){
    for(const t of [marsWindows[0],jezeroBasin,jezeroTiles[0]]){
      keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    }
  }
  {
    primeJezeroFixtures();
    location.hash='#visit=jezero&sol=13&start=ground&camera=suit';applyLink();
    const s=visit.walk,o=s.spots[0];
    for(const [w,h] of [[1280,720],[390,844],[840,390]]){
      const cam=walkCamera(s,w,h);
      const target=cam.project([o.x,walkFloor(s.mesh,o.x,o.z)+1,o.z]);
      const player=cam.project([s.x,walkFloor(s.mesh,s.x,s.z)+.95,s.z]);
      assert(player.x>.15*w&&player.x<.49*w,'frame the visitor on the left');
      assert(target.x>.54*w&&target.x<.84*w&&target.x-player.x>.21*w,'see rover beside visitor');
      assert(abs(target.y-h*.5)<h*.35&&abs(player.y-h*.5)<h*.25);
    }
    endWalk();
    surfaceRegions.clear();
    console.log('Jezero portrait composition checks passed.');
  }
  {
    location.hash='#visit=proxima-landing&start=ground&camera=suit';applyLink();
    const s=visit.walk,t=suitTransforms(s),ridge=suitHorizon(s,t);
    assert(ridge instanceof Uint8Array&&ridge.length===384);
    assert(Math.max(...ridge)>145&&Math.min(...ridge)<142,'terrain silhouette in the visor');
    assert.equal(ridge,suitHorizon(s,t),'reuse the horizon when only the camera moves');
    const at=neighborStars();
    assert(at[0].mag>.34&&at[0].mag<.47,'apparent visual brightness of the Sun near Proxima');
    close(dot(neighborBearing(neighborSolarFrame),[0,1,0]),1,'direction of the Sun');
    const supply=window.STARS,early=window.FLIGHT_STARS;
    window.STARS=window.FLIGHT_STARS=undefined;
    neighborRows=null;
    assert.equal(neighborStars().length,1,'Only the Sun before either catalog loads');
    window.FLIGHT_STARS=early;
    if(early){
      const subset=neighborStars();
      assert(subset.length>1100&&subset.length<=early.length/5,'Use the bright flight sky without a second Proxima');
      const row=flightCatalog({});
      assert.equal(row.rows.length,early.length/5,'One solar replacement for the foreground star');
      close(row.mag,early[3],'Foreground magnitude matches the HYG row');
      assert.equal(subset[0].mag,at[0].mag);
    }
    window.STARS=supply;
    if(supply)assert(neighborStars().length>6000,'bright stars recomputed from HYG');
    endWalk();
    console.log('Horizon reflection and sky translated to Proxima passed.');
  }
  {
    const picker=$('#walk-picker');
    picker.showModal=()=>picker.open=true;picker.close=()=>picker.open=false;
    listeners.motion({matches:false});
    primeJezeroFixtures();
    $('#walk-pick').onclick();$('#walk-now').onclick();
    $('#land-jezero').onclick();
    assert.equal(visit.walk.planet.id,'mars');
    assert(!picker.open&&!visit.walk.drop);
    endWalk();
    $('#walk-pick').onclick();$('#walk-fly').onclick();
    $('#land-proxima-b').onclick();
    assert.equal(visit.walk.planet.id,'proxima-b');
    assert(!picker.open&&visit.walk.flight?.show==='descent');
    expeditionLift(visit.walk);assert(!visit.walk.flight);endWalk();
    visitHud();assert(!$('#planet-landing').hidden&&$('#planet-pin').hidden);
    $('#planet-land').onclick();assert.equal(visit.walk.planet.id,'proxima-b');
    endWalk();location.hash='';applyLink();listeners.motion({matches:true});
    surfaceRegions.clear();
    console.log('Landing picker reaches Mars and Proxima b with both arrival modes.');
  }
  {
    const palette=(uri,season)=>{
      location.hash=uri;applyLink();
      const s=visit.walk,c=walkCamera(s,384,216);
      const buf=walkRaster(s,c,384,216);
      let count=0,r=0,g=0,b=0;
      for(let i=140*384*4;i<buf.length;i+=4){
        if(!buf[i+3])continue;
        r+=buf[i];g+=buf[i+1];b+=buf[i+2];count++;
      }
      assert(count>20000,'visible foreground');
      if(season==='red')assert(r>g*1.22&&g>b*1.1,'software Mars has ocher terrain');
      if(season==='ice')assert(b>r*1.37&&b>g*1.07,'software polar night has blue ice');
      if(season==='twilight')assert(r>g*1.14&&b>g*.78,'software twilight has reflected color');
      expeditionAir(s,4400);expeditionMesh(s,true);
      const floor=walkSoftwareMesh(s);
      assert.equal(floor.base,s.mesh.base,'software flight uses the current surface resolution');
      endWalk();
    };
    primeJezeroFixtures();
    palette('#visit=jezero&start=ground','red');
    surfaceRegions.clear();
    palette('#visit=proxima-landing&start=ground','twilight');
    palette('#visit=proxima-landing&zone=night&start=ground','ice');
    console.log('Software Mars, Proxima daylight and ice colors passed.');
  }
  {
    const pole=groundFrame(89.997,14.6,bWorldRadius);
    const h=new URLSearchParams({at:'89.997,14.6',start:'ground'});
    const s=expeditionModel(alienLanding(h),h);
    s.yaw=0;
    expeditionAir(s,204,4);
    const expected=surfacePosition(pole,0,-6000);
    for(let i=0;i<20;i++){
      expeditionAdvance(s,0,300);expeditionFollow(s);
      if(i===1){
        assert(expeditionPoint(s).lat>89.99&&abs(abs(s.yaw)-PI)<.0001,'turned south after crossing the pole');
        const d=moonGroundVector(s,[sin(s.yaw),0,-cos(s.yaw)]);
        close(d[2],-1,'same heading in local view',.0001);
      }
    }
    assert(hypot(...surfaceXZ(expected,expeditionPoint(s)))<.003,'travel a great circle across the pole');
    close(abs(s.yaw),PI,'heading survives rebase',1e-5);
    const where=expeditionPoint(s);
    const roundtrip=new URLSearchParams(walkPlanetLink(s));
    function walkPlanetLink(s){return expeditionHash(s,a=>a.map(v=>+v.toFixed(5)).join(','))}
    const other=expeditionModel(alienLanding(roundtrip),roundtrip);
    assert(hypot(...surfaceXZ(where,expeditionPoint(other)))<.005);
    close(shortAngle(s.yaw-other.yaw),0,'heading after link',.0001);
    console.log('Planetary flight, polar heading, rebase and altitude links passed.');
  }
  {
    const compare=decodeMola(molaBytes,1);
    const grid=t=>unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t);
    const overview=grid(marsPreview);
    surfaceFiles['mola1-world'].check(overview);
    let interior=0;
    for(const tile of marsSwaths){
      const part=grid(tile);
      for(let y=0;y<tile.h;y++)for(let x=0;x<tile.w;x++){
        const u=(x+tile.col+molaWidth)%molaWidth,v=clamp(y+tile.row,0,molaHeight-1);
        if(part[x+y*tile.w]!==compare[u+v*molaWidth])assert.fail('surface window mismatch');
        if(!tile.cap&&x>=12&&x<372&&y>=12&&y<372)interior++;
      }
    }
    assert.equal(interior,molaWidth*molaHeight);
    let i=0;
    for(let y=0;y<180;y++)for(let x=0;x<360;x++){
      let total=0;
      for(let r=0;r<8;r++)for(let c=0;c<8;c++)total+=compare[(8*y+r)*molaWidth+x*8+c];
      assert.equal(round(total/64)+0,overview[i++]);
    }
    const full=marsMaps.topography.heights;
    marsMaps.topography.heights=null;
    keepSurfaceTile(marsPreview,overview);
    for(const lat of [90,89.942,84.251,83.99,45.008,44.991,.01,-.003,-44.99,-45.03,-84,-89.98,-90]){
      for(const lon of [0,44.99999,45,91,179.99999,-.004,359.99999]){
        const p=groundFrame(lat,lon,marsDatum),t=marsSwath(p);
        if(!surfaceRegions.has(t.id))keepSurfaceTile(t,grid(t));
        const g=marsGround(p);
        const h=g.survey(0,0);
        assert.equal(h.spacing,7409);
        close(h.elevation,marsGlobal(compare,(lon+360)%360,lat),'seam or polar window',.0000001);
      }
    }
    assert(surfaceRegions.size<=5,'bound the in-flight cache');
    surfaceRegions.clear();
    marsMaps.topography.heights=full;
    console.log('All Mars regional and polar samples match the global MOLA grid, including overlaps.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0],marsPreview])prime(t);
    const start='#visit=jezero&start=ground';
    location.hash=start;applyLink();
    let s=visit.walk;
    assert.equal(marsLocation(s).title,'Jezero · Sol 13');
    assert.equal(expeditionPhoto(s).place,'Sol 13');
    const enter=k=>walkKey({target:canvas,preventDefault(){}},k);
    enter('m');assert.equal($('#jezero-log').hidden,false);
    $('#mars-chart').onclick();
    assert.equal($('#field-world').hidden,false);assert.equal($('#jezero-log').hidden,true);
    assert($('#field-here span').textContent.includes('km'));
    const key=(key,shiftKey=false)=>$('#field-grid').onkeydown({key,shiftKey,preventDefault(){}});
    key('ArrowUp',true);
    assert($('#field-here b').textContent.includes('28.4'));
    key('ArrowDown',true);key('ArrowDown');
    assert($('#field-here b').textContent.includes('17.4'));
    $('#mars-log').onclick();assert.equal($('#jezero-log').hidden,false);
    enter('escape');
    s.x=51000;
    assert.equal(marsLocation(s).title,'Mars');
    assert(!expeditionPhoto(s).place.includes('Sol'));
    for(const site of marsSites){
      [s.x,s.z]=surfaceXZ(s.planet.origin,site);
      assert.equal(marsLocation(s).title,site.name);
    }
    assert.equal(mapPoint(0,0,marsDatum).lat,90);
    assert.equal(mapPoint(.5,1,marsDatum).lat,-90);
    assert.equal(mapPoint(1,.5,marsDatum).lon,180);
    assert.equal(mapPoint(0,.5,marsDatum).lon,180);
    for(const site of [...marsSites,...bZones]){
      const [u,v]=mapPosition(site,1,1),back=mapPoint(u,v,marsDatum);
      assert(abs(site.lat-back.lat)<1e-8&&abs(site.lon-back.lon)<1e-8);
    }
    location.hash='#visit=olympus-mons&view=surface&start=ground';applyLink();
    s=visit.walk;
    enter('n');assert.equal($('#field-world').hidden,false);
    assert($('#field-land').textContent.includes('Olympus'));
    enter('escape');enter('g');enter('r');
    assert(!visit.walk.flight,'R returns to the original landing point during flight');
    endWalk();surfaceRegions.clear();
    console.log('World charts, current location, return and keyboard navigation passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const start='#visit=jezero&start=ground';
    location.hash=start;applyLink();
    let s=visit.walk;
    const key=k=>walkKey({target:canvas,preventDefault(){}},k);
    const x=s.x,z=s.z;
    const face=[s.yaw,s.tilt,s.zoom];
    key('v');
    assert.equal(s.instrument?.type,'mast');
    assert(walkRemote(s));
    const a=walkCamera(s,1280,720);
    const traveler=[s.x,walkFloor(s.mesh,s.x,s.z)+1,s.z];
    const left=a.project(traveler);
    assert(left.depth>3&&abs(left.x-640)<80&&abs(left.y-360)<40);
    assert(!a.gear&&walkCenter(s)===s.spots[0]);
    key(' ');
    const b=walkCamera(s,1280,720);
    const right=b.project(traveler);
    const parallax=add(b.eye,a.eye,-1);
    close(dot(parallax,b.right),.242,'known stereo separation',1e-6);
    close(hypot(...parallax),.242,'parallel optical axes',1e-6);
    close(left.x-right.x,.242*b.focal/right.depth,'projected separation',1e-6);
    assert.equal(a.focal,b.focal);
    key('w');key('d');for(let i=0;i<18;i++)advanceWalk(s,1/60);s.keys.clear();
    assert.equal(s.x,x);assert.equal(s.z,z);
    assert(s.tilt>-.1);
    const angle=s.yaw,hash=walkHash();
    assert(hash.includes('camera=mast')&&hash.includes('eye=right'));
    location.hash='#visit=mars'+hash;applyLink();
    s=visit.walk;
    assert.equal(s.instrument?.type,'mast');
    assert.equal(s.instrument?.eye,1);
    close(s.yaw,angle,'shared mast direction',.00001);
    key('escape');
    assert(!s.instrument&&!walkRemote(s));
    assert(abs(s.yaw-face[0])<.00001&&abs(s.tilt-face[1])<.00001&&s.zoom===1);
    for(const id of ['arm','wheels','power','mast']){
      location.hash=start+'&camera='+id;applyLink();s=visit.walk;
      assert.equal(s.instrument?.type,id);
      const view=walkCamera(s,390,844);
      assert(view.eye.every(Number.isFinite)&&view.eye[1]>walkFloor(s.mesh,view.eye[0],view.eye[2]));
      assert(suitTransforms(s).offsets.every(Number.isFinite));
      key('g');assert(!s.instrument&&s.flight);
    }
    endWalk();surfaceRegions.clear();
    console.log('Mars stereo separation, astronaut framing, inspection views and shared lens passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [marsWindows[0],jezeroBasin,jezeroTiles[0]])prime(t);
    const h=new URLSearchParams('visit=jezero&start=ground');
    const s=expeditionModel(marsLanding(h,'mars'),h);
    const m=readSurfaceModel(modelFiles.perseverance,'perseverance');
    const base=perseveranceMesh(s,m,perseverancePose(s,s.spots[0]));
    for(const [i,name] of ['mast','turret','wheel','generator'].entries()){
      const view=inspectionViews[i],cut=i+1;
      const part=i?readSurfaceModel(modelFiles[name],name):null;
      const normal=m.faces.filter(v=>m.bones[v]===cut).length;
      assert(normal>0,'nonempty patch in the base model');
      if(part){
        assert(part.bones.every(id=>id===cut));
        assert(part.faces.length>normal*2);
      }
      const pose=perseverancePose(s,s.spots[0]);
      s.instrument={view,type:view.id};
      const parts=perseveranceMesh(s,m,pose,part);
      assert.equal(parts.length,base.length-12*normal+12*(part?.faces.length||0));
      assert(parts.every(Number.isFinite));
      assert(pose.adjustments.every(d=>abs(d)<.24));
      if(i){
        const small=perseveranceMesh(s,m,pose);
        assert.equal(small.length,base.length,'missing insert retains the full base');
      }
    }
    surfaceRegions.clear();
    console.log('High-resolution arm, wheel and generator fit in place. No duplicate surfaces.');
  }
  {
    const initial=still;
    listeners.motion({matches:false});
    location.hash='#visit=proxima-landing&start=ground&camera=suit';applyLink();
    const s=visit.walk;
    const key=k=>walkKey({target:canvas,preventDefault(){}},k);
    const arm=()=>walkPose(s)[1];
    const rest=arm().glove;
    key('j');
    let peak=0,crossings=0,last=arm().glove,previous=0;
    for(let i=0;i<198;i++){
      advanceWalk(s,1/60);
      const {shoulder,elbow,glove}=arm();
      close(hypot(...add(shoulder,elbow,-1)),.287,'arm has fixed upper length',1e-5);
      close(hypot(...add(elbow,glove,-1)),.264,'fixed forearm',1e-5);
      assert(hypot(...add(last,glove,-1))<.06,'no single-frame hand pop');
      assert(glove[0]>.28,'hand clears visor');
      if(i>55&&i<164){
        const sign=Math.sign(glove[0]-.514);
        if(i>60&&previous&&sign!==previous)crossings++;
        previous=sign;
      }
      peak=max(peak,glove[1]);last=glove;
      const pose=suitTransforms(s);
      assert(pose.spin.every(Number.isFinite));
    }
    assert(peak>1.6&&crossings>=3,'hand waves twice, then holds a photo pose');
    assert(walkHash().includes('wave=hold'));
    const photo=suitTransforms(s);
    advanceWalk(s,1/60);
    assert.equal(photo,suitTransforms(s),'steady pose reuses the rig');
    key('j');for(let i=0;i<60;i++)advanceWalk(s,1/60);
    assert(!s.greeting);
    close(hypot(...add(arm().glove,rest,-1)),0,'return to resting posture');
    location.hash='#visit=proxima-landing&start=ground&camera=suit&wave=hold';applyLink();
    assert(walkPose(visit.walk)[1].glove[1]>1.56);
    key('b');assert(!visit.walk.greeting);
    listeners.motion({matches:true});
    key('b');key('j');
    const stillPose=suitTransforms(visit.walk);
    assert(stillPose.open===1,'reduced motion goes straight to the raised hand');
    for(let i=0;i<48;i++)advanceWalk(visit.walk,1/60);
    assert.equal(suitTransforms(visit.walk),stillPose);
    key('j');assert(!visit.walk.greeting);
    endWalk();listeners.motion({matches:initial});
    console.log('Right-hand wave, fixed bone lengths, photo hold and return to rest passed.');
  }
  {
    const h=new URLSearchParams('visit=proxima-landing&start=ground');
    const s=expeditionModel(alienLanding(h),h);
    const high=s.mesh;
    let count=0;
    const height=s.ground.height;
    s.ground.height=(...a)=>{count++;return height(...a)};
    s.x=4.14;expeditionMesh(s);
    assert(count<7200,'a footstep only samples newly exposed terrain');
    for(let i=0;i<129;i++){
      const a=i*.7151,d=100+.0538*i*i;
      const x=d*sin(a),z=d*cos(a);
      assert.equal(walkFloor(s.mesh,x,z),walkFloor(high,x,z),'distant terrain stays fixed');
    }
    for(const [x,z] of [[-12.8,-75.6],[128,321],[-2033.9,370.8]]){
      s.x=x;s.z=z;expeditionMesh(s);
      const {rings,verts,faces}=s.mesh;
      for(let i=0;i<rings.length-1;i++){
        const fine=rings[i],coarse=rings[i+1];
        const holeX=(fine.ox-coarse.ox)/coarse.step,holeZ=(fine.oz-coarse.oz)/coarse.step;
        assert(Number.isInteger(holeX)&&Number.isInteger(holeZ));
        assert(max(abs(holeX),abs(holeZ))+coarse.inner<coarse.half);
        for(let j=0;j<fine.n;j++){
          const id=fine.first;
          for(const v of [id+j,id+fine.count-fine.n+j,id+j*fine.n,id+(j+1)*fine.n-1]){
            const k=v*6;
            const u=(verts[k]-coarse.ox)/coarse.step+coarse.half;
            const w=(verts[k+2]-coarse.oz)/coarse.step+coarse.half;
            const point=(a,b)=>verts[(coarse.first+a+coarse.n*b)*6+1];
            const edge=.5*(point(floor(u),floor(w))+point(Math.ceil(u),Math.ceil(w)));
            assert(abs(edge-verts[k+1])<.001,'every ring joins its parent');
          }
        }
      }
      assert(faces.every(v=>6*v<verts.length));
      assert(verts.every(Number.isFinite));
      assert(abs(walkFloor(s.mesh,s.x,s.z)-height(s.x,s.z,.25))<.13);
    }
    console.log('Independent terrain rings, exact seams, sample reuse and stable distant features passed.');
  }
  {
    const collect=(p,center,pitch,radius)=>{
      const seen=new Map();
      fieldScatters(p,center,pitch,radius,28,(x,z,seed)=>{
        assert(!seen.has(seed),'unique stone in this field');
        seen.set(seed,surfacePosition(p,x,z));
      });
      return seen;
    };
    for(const [lat,lon,r] of [[18.44,77.45,marsDatum],[89.99992,0,marsDatum],[-89.9997,176,bWorldRadius],[0,359.99997,bWorldRadius]]){
      const center=groundFrame(lat,lon,r);
      const away=surfacePosition(center,2071.5,-3273.27);
      const back=surfacePosition(center,-671.8,1431.203);
      for(const [pitch,reach] of [[2.97,41],[18,319]]){
        const a=collect(away,center,pitch,reach),b=collect(back,center,pitch,reach);
        const expected=PI*reach*reach/pitch**2;
        assert(a.size>.9*expected&&a.size<1.1*expected,'consistent surface density');
        assert.equal(a.size,b.size);
        for(const [seed,point] of a){
          assert(b.has(seed)&&hypot(...surfaceXZ(point,b.get(seed)))<.0001,'persistent rocks across changes of origin');
          assert(hypot(...surfaceXZ(center,point))<reach+.001);
        }
      }
    }
    const h=new URLSearchParams('visit=proxima-landing&start=ground');
    const s=expeditionModel(alienLanding(h),h);
    const first=walkRockField(s);assert(first.length>0&&first===walkRockField(s));
    s.x=2720;s.z=-1301;expeditionMesh(s);
    const far=walkRocks(s),bounds=stoneBounds.get(far);
    assert(bounds.length>1900&&bounds[1]>2300,'outcrops follow a long walk');
    expeditionAir(s,7800);expeditionMesh(s,true);
    assert.equal(walkRocks(s).length,0);assert.equal(walkRockField(s).length,0);
    console.log('Geographic outcrops and gravel remain anchored at both poles and across longitude zero.');
  }
  {
    const load=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0],marsPreview])load(t);
    const key=k=>walkKey({target:canvas,preventDefault(){}},k);
    const site=groundFrame(marsSites[0].lat,marsSites[0].lon,marsDatum);
    const old=still;listeners.motion({matches:false});
    location.hash='#visit=jezero&fly=olympus-mons';applyLink();
    let s=visit.walk,f=s.flight;
    assert(f?.mode==='route'&&f.seconds>10);
    assert(f.length>7000000&&f.length<11000000);
    const p0=expeditionPoint(s);
    for(let i=0;i<30;i++)advanceWalk(s,.05);
    key(' ');
    assert(f.paused);
    const elapsed=f.time;
    advanceWalk(s,.1);assert.equal(f.time,elapsed);
    key('+');assert.equal(f.rate,2);key(' ');assert(!f.paused);
    let apex=0,previous=0,seen=0;
    while(s.flight&&seen++<800){
      advanceWalk(s,.05);
      const p=expeditionPoint(s);
      const distance=moonLeg(p0,p).angle*marsDatum;
      assert(distance+.001>=previous,'monotone travel over the sphere');
      previous=distance;
      if(s.flight){
        assert(Number.isFinite(s.yaw+s.tilt+f.height+f.speed));
        apex=max(apex,f.height);
      }
      if(seen===15){
        walkPanel(s,'moon');
        const frozen=f.time;advanceWalk(s,.08);
        assert.equal(f.time,frozen,'the field map holds the trip');
        walkPanel(s,'');
      }
    }
    assert.equal(s.flight,null);
    assert(apex>640000&&hypot(...surfaceXZ(site,expeditionPoint(s)))<.002);
    assert.equal(marsLocation(s).title,'Olympus Mons');
    assert.equal(s.spots.length,0);
    assert(s.ground.survey(s.x,s.z).spacing===463);
    startPlanetTrip(s,marsPins(s)[0]);
    for(let i=0;i<202&&s.flight;i++)advanceWalk(s,.06);
    const saved=walkHash(),altitude=s.flight.height,p=expeditionPoint(s);
    assert(altitude>350000&&saved.includes('&agl='));
    key('escape');assert.equal(s.flight.mode,'free');assert.equal(s.flight.height,altitude);
    assert(hypot(...surfaceXZ(p,expeditionPoint(s)))<.001);
    key('w');const from=expeditionPoint(s);advanceWalk(s,.08);
    assert(hypot(...surfaceXZ(from,expeditionPoint(s)))>0);
    endWalk();
    location.hash='#visit=proxima-landing&zone=night&fly=twilight';applyLink();
    s=visit.walk;
    assert(s.planet.altitude<0&&s.flight);
    f=s.flight;
    let rise=0;
    for(let i=0;i<550&&s.flight;i++){
      advanceWalk(s,.075);
      if(s.planet.altitude>0&&!rise)rise=f.time;
    }
    assert(rise>0&&rise<f.seconds);
    assert.equal(s.flight,null);
    assert(hypot(...surfaceXZ(expeditionPoint(s),bZones[0]))<.001);
    assert(s.planet.altitude>0);
    startPlanetTrip(s,bZones[2]);advanceWalk(s,.1);
    key('d');assert.equal(s.flight.mode,'free');
    endWalk();listeners.motion({matches:old});surfaceRegions.clear();
    console.log('Great-circle trips, flight controls, automatic approach and the terminator crossing passed.');
  }
  {

    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    prime(marsPreview);
    // At 1/4 radius the horizon dip is acos(4/5). A downward ray
    // must hit the observer's own coordinates, even over a pole.
    for(const link of ['#visit=proxima-landing&zone=night','#visit=jezero','#visit=proxima-landing&at=90,20']){
      location.hash=link+'&start=ground';applyLink();
      const s=visit.walk,q=expeditionPoint(s);
      expeditionAir(s,min(1000000,q.radius/4)-1.66);
      const sky=passFrame(s),d=sky.dip;
      const vx=new Float64Array(4);
      assert(!passHit(sky,sqrt(1-(d-.001)**2),.001-d,0,vx));
      assert(passHit(sky,sqrt(1-(d+.001)**2),-d-.001,0,vx));
      assert(vx[3]>.001&&vx[3]<.12);
      assert(passHit(sky,0,-1,0,vx));
      for(let j=0;j<3;j++)close(vx[j],q.n[j],'nadir');
      close(vx[3],1,'incidence');
      if(q.radius===marsDatum)close(sky.dip,.6,'Mars horizon');
      if(s.planet.id==='proxima-b')close(dot(sky.sun,q.n),sin(s.planet.altitude),'fixed substellar point');
      s.tilt=-.62;
      const img=orbitPixels(s,walkCamera(s,161,97),161,97);
      assert.equal(img.length,161*97*4);
      const alpha=(i,j)=>img[(i+j*161)*4+3];
      assert(alpha(80,0)<32&&alpha(80,96)===255);
      const values=new Set();
      for(let k=0;k<img.length;k+=4)if(img[k+3]===255)values.add(img[k+2]);
      assert(values.size>=16,'shaded ground and atmosphere');
      endWalk();
    }
    surfaceRegions.clear();
    console.log('Mars and Proxima b grazing rays, nadir, polar views and software shading passed.');
  }
  {
    const tiles=[marsSwaths[0],marsSwaths[31],marsSwaths[32],...marsDistricts,...marsWindows];
    for(const tile of tiles){
      const ppd=tile.ppd||128;
      const field=unpackPlanetHeight(surfaceFiles[surfaceFile(tile)].data,tile);
      const data=flightDetail(tile,field);
      assert.equal(data,flightDetail(tile,field),'derived texture reused');
      for(let j=9;j<tile.h-8;j+=17)for(let i=9;i<tile.w-8;i+=19){
        const k=j*tile.w+i;
        const u=((tile.ppd?tile.col/ppd:tile.west)+(i+.5)/ppd)/360;
        const v=((tile.ppd?tile.row/ppd:90-tile.north)+(j+.5)/ppd)/180;
        if(v<0||v>1)continue;
        const xy=new Float64Array(2);
        assert(localPassUV(data,u>0?u-1:u+1,v,xy)>0);
        close(xy[0]*tile.w,i+.5,'longitude');
        close(xy[1]*tile.h,j+.5,'latitude');
        const val=round(128*globeSample(data,xy[0],xy[1],2,4)+globeSample(data,xy[0],xy[1],3,4)-8192);
        assert.equal(val,field[k]);
        if(abs(field[k+1]-field[k-1])>20)assert((field[k+1]-field[k-1])*(data.data[k*4]-128)>=0);
        if(abs(field[k+tile.w]-field[k-tile.w])>20)assert((field[k+tile.w]-field[k-tile.w])*(128-data.data[k*4+1])>=0);
      }
    }
    console.log('Flight detail textures retain MOLA heights, slope signs and georegistration.');
  }
  {
    const meters=[-2568,20283,-4348,-6657];
    for(const [i,area] of marsDistricts.entries()){
      const data=unpackPlanetHeight(surfaceFiles[area.id].data,area);
      surfaceFiles[area.id].check(new Uint8Array(data.buffer));
      keepSurfaceTile(area,data);
      const point=(x,y)=>groundFrame(90-(area.row+y+.5)/32,(area.col+x+.5)/32,marsDatum);
      const center=point(area.w/2,area.h/2);
      assert.equal(marsDistrict(center),area);
      assert.equal(marsWindow(center),marsWindows[i]);
      const ground=marsGround(center);
      const sample=ground.survey(0,0);
      assert.equal(sample.spacing,1852);
      close(sample.elevation,meters[i],'MEG032 center');
      for(let y=18;y<area.h-18;y+=41)for(let x=19;x<area.w-19;x+=61){
        const q=point(x,y);
        close(ground.survey(...surfaceXZ(center,q)).elevation,data[y*area.w+x],'MEG032 cell',.000001);
      }
      assert.equal(marsDistrict(point(-1,-1)),null);
      assert(!marsRegionList(center).files.includes(area),'local landings do not wait for flight data');
      assert(marsRegionList(center,1800).files.includes(area));
      const small=marsWindows[i];
      keepSurfaceTile(small,unpackPlanetHeight(surfaceFiles[surfaceFile(small)].data,small));
      assert.equal(marsGround(center).survey(0,0).spacing,463,'fine terrain wins');
      surfaceRegions.clear();
    }
    console.log('The four MEG032 surroundings and their regional overlaps passed.');
  }
  {
    const load=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [marsWindows[1],marsDistricts[1],marsSwath({lat:6.88,lon:237.61}),marsPreview])load(t);
    const motion=still;listeners.motion({matches:false});
    for(const [id,end] of [['olympus-flight',olympusFloor],['proxima-dawn',bZones[0]]]){
      const red=id==='olympus-flight';
      location.hash='#visit='+id;applyLink();
      let s=visit.walk,f=s?.flight;
      assert(f?.show&&f.mode==='route'&&!f.paused,'guided flight from '+id);
      const from=expeditionPoint(s);
      const at=f.seconds*.39;
      const scrub=$('#pass-timeline');
      moonFlightReadout(s);
      assert(!scrub.hidden);
      scrub.value=at;scrub.oninput();
      assert(f.paused);
      close(f.time,at,'scrub');
      const hash=walkHash(),alt=f.height,q=expeditionPoint(s),heading=s.yaw;
      assert(hash.includes('&pass='+id));
      location.hash='#visit='+(red?'mars':'proxima-b')+hash;
      applyLink();s=visit.walk;f=s.flight;
      assert(f?.show&&f.paused);
      close(f.height,alt,'same playback altitude',.0001);
      close(s.yaw,heading,'restored heading',.0002);
      assert(hypot(...surfaceXZ(q,expeditionPoint(s)))<3);
      seekPlanetTrip(s,0);
      assert(hypot(...surfaceXZ(from,expeditionPoint(s)))<.002);
      let last=0,rise=0,previous=s.tilt,wrap=s.yaw,down=f.height;
      for(let j=0;j<=300;j++){
        seekPlanetTrip(s,j*f.seconds/300);
        assert(f.progress>=last&&f.progress<=1,'smooth forward travel');
        if(red)assert(f.height<=down+.0001,'steady descent');
        assert(abs(previous-s.tilt)<.077&&abs(shortAngle(s.yaw-wrap))<.052,'no snap on the approach');
        last=f.progress;previous=s.tilt;wrap=s.yaw;down=f.height;
        if(!red){
          const d=s.planet.altitude+passDepression(s);
          if(abs(d)<proximaRadius()){
            rise+=f.seconds/300;
            const c=walkCamera(s,1280,720),sun=c.project(add(c.eye,s.planet.beacon));
            assert(sun.depth>.78&&sun.x>256&&sun.x<1024&&sun.y>132&&sun.y<516);
          }
        }
      }
      if(red){
        const terrain=s.ground.survey(s.x,s.z);
        assert.equal(terrain.spacing,463);
        close(terrain.elevation,18159,'observed caldera floor sample');
      }else assert(rise>1.15&&rise<5,'dawn is visible for long enough to watch');
      assert(f.paused&&f.height<.01);
      moonPause(s);advanceWalk(s,.09);
      assert.equal(s.flight,null);assert(hypot(...surfaceXZ(expeditionPoint(s),end))<.002);
      endWalk();
    }
    listeners.motion({matches:true});
    location.hash='#visit=proxima-dawn';applyLink();
    assert(visit.walk.flight.paused);
    endWalk();listeners.motion({matches:motion});surfaceRegions.clear();
    console.log('Mars arrival and Proxima dawn framing, smooth touchdown, scrubbing and time links passed.');
  }
  {
    const near=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,...marsDistricts,jezeroBasin,jezeroTiles[0],marsPreview])near(t);
    const anchor=(frame,p)=>{
      const [x,z]=surfaceXZ(frame,p),d=Math.hypot(x,z)/frame.radius;
      const w=fieldAxes(frame),t=1-d*d/6,y=-.5*frame.radius*d*d*(1-d*d/12);
      const v=w.fine.map((a,i)=>a+t*(frame.e[i]*x+frame.s[i]*z)+frame.n[i]*y);
      return v.map(a=>a-4096*round(a/4096));
    };
    const micro=(f,p)=>{
      const g=marsGround(f),[x,z]=surfaceXZ(f,p);
      return g.height(x,z,.25)-g.height(x,z,4);
    };
    for(const [lat,lon] of [[18.54,226.54],[0,.00001],[89.99998,1.33],[-89.9981,131.3],[18.4446,77.45]]){
      const p=groundFrame(lat,lon,marsDatum);
      const tilted=surfacePosition(p,-4095,1012),q=surfacePosition(p,2,-.9);
      close(micro(p,q),micro(tilted,q),'rock grain stays put across an origin change',.000001);
      const a=anchor(p,q),b=anchor(tilted,q);
      assert(hypot(...a.map((x,j)=>x-b[j]))<.00001,'stable surface texture');
    }
    surfaceRegions.clear();
    console.log('Sub-grid surface detail stays anchored after a four-kilometer rebase.');
  }
  {
    const legs=ingenuityFlights;
    assert.equal(legs.length,72);
    assert.equal(legs[0].seconds,39.1);
    assert.equal(legs[11].sol,174);assert.equal(legs[11].seconds,169.5);
    assert.equal(legs[12].sol,193);assert.equal(legs[12].seconds,160.5);
    assert.equal(legs.at(-1).sol,1036);assert.equal(legs.at(-1).date,'2024-01-18');
    assert.equal(max(...legs.map(v=>v.peak)),24);
    let count=0;
    for(const [i,leg] of legs.entries()){
      assert.equal(leg.number,i+1);
      if(i)assert.deepEqual(leg.start,legs[i-1].end);
      assert(leg.seconds>0&&leg.peak>0&&leg.stop[0]<=leg.sol);
      const course=sortiePath(leg);
      let lon=leg.start[0],lat=leg.start[1];
      assert.equal(leg.track.length%2,0);
      for(let k=0;k<leg.track.length;k+=2){
        lon+=leg.track[k]*1e-7;
        lat+=leg.track[k+1]*1e-7;
        count++;
        assert(jezeroWindow(jezeroPixel({lon,lat})),'one-meter coverage over every recorded flight');
      }
      assert(hypot(lat-leg.end[1],lon-leg.end[0])*jezeroMeter<.006);
      const depart=rotorSample(course,0),arrival=rotorSample(course,leg.seconds);
      const end=surfaceXZ(course.origin,{lat:leg.end[1],lon:leg.end[0]});
      assert(hypot(depart.x,depart.z)<1e-6&&!depart.h);
      assert(hypot(arrival.x-end[0],arrival.z-end[1])<.002&&!arrival.h);
      assert(course.tiles.length>=1&&course.tiles.length<=3);
      let peak=0,prev=depart;
      for(let k=1;k<=200;k++){
        const a=rotorSample(course,k*leg.seconds/200);
        peak=max(peak,a.h);
        assert(a.h>=0&&a.h<=leg.peak);
        assert(Number.isFinite(a.x+a.z+a.yaw));
        assert(hypot(a.x-prev.x,a.z-prev.z)<.1+leg.seconds/200*14,'unstable path on flight '+leg.number);
        prev=a;
      }
      assert.equal(peak,leg.peak);
    }
    assert.equal(count,60602);
    const first=sortiePath(legs[0]);
    assert.equal(rotorSample(first,20).h,3);
    console.log('All 72 flights, 60,602 geographic samples, 19 terrain windows and replay endpoints passed.');
  }
  {
    const m=readSurfaceModel(modelFiles.ingenuity,'ingenuity');
    assert.equal(m.hubs,21240);assert.equal(m.faces.length,9060*3);
    assert.equal(m.src.length,7883*12);
    assert.equal(new Set(m.bones).size,3);
    const ends=damagedRotors(m);
    assert(ends.faces.length<m.faces.length&&ends.faces.length>m.hubs);
    for(const [k,i] of m.faces.entries()){
      assert.equal(+!!m.layers[i],+(k>=m.hubs));
      const j=12*i;
      assert(hypot(m.src[j],m.src[j+2])<.614);
      if(m.layers[i])assert(hypot(ends.src[j],ends.src[j+2])<.417);
    }
    assert.throws(()=>readSurfaceModel(modelFiles.perseverance,'ingenuity'));
    const r={sample:{x:.23,z:1.06,h:2,yaw:.46},path:sortiePath(ingenuityFlights[0]),time:1.55,model:m};
    const s={sortie:r,mesh:{},planet:{origin:r.path.origin}};
    const f=(x,z)=>.13*x-.09*z;
    const t=rotorPose(s,f);
    assert.equal(t.body.length,9);
    for(let k=0;k<3;k++){
      assert(abs(hypot(...t.body.slice(k*3,k*3+3))-1)<1e-5);
      assert.equal(t.offsets[k],t.offsets[k+3]);
    }
    assert(abs(t.offsets[1]-f(.23,1.06)-2)<.02);
    const v=rotorTriangles(s,t);
    assert.equal(v.length,m.faces.length*12);
    assert(v.every(Number.isFinite));
    r.sample={x:.23,z:1.06,h:0,yaw:0};
    const ground=rotorPose(s,f);
    const feet=Array(5).fill(Infinity);
    const dst=rotorTriangles(s,ground);
    for(let k=0;k<m.faces.length;k++){
      const g=m.groups[m.faces[k]],y=dst[k*12+1]-f(dst[k*12],dst[k*12+2]);
      if(g)feet[g]=min(feet[g],y);
    }
    assert(feet.slice(1).every(y=>abs(y)<.012));
    console.log('NASA Ingenuity mesh, counter-rotating hubs, four ground contacts and damaged blades passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const shape=readSurfaceModel(modelFiles.ingenuity,'ingenuity');
    surfaceModels.set('ingenuity',shape);
    const enter=(n,t=8,extra='')=>{
      for(const tile of sortiePath(ingenuityFlights[n-1]).tiles)prime(tile);
      location.hash='#visit=ingenuity&sortie='+n+'&t='+t+extra;applyLink();
      const s=visit.walk;
      assert.equal(visitHost(),mars);
      assert.equal(visit.body,'mars');
      assert.equal(s.sortie.path.leg.number,n);
      assert.equal(s.flight.mode,'rotor');assert(s.sortie.paused);
      return s;
    };
    let s=enter(1,11);
    const tap=k=>walkKey({target:canvas,preventDefault(){}},k);
    const p0=expeditionPoint(s);
    const c=walkCamera(s,1280,720);
    assert.equal(s.planet.sol,52,'first flight shows the camera station from sol 52');
    const r=rotorPose(s);
    const mid=c.project(add(r.offsets.slice(0,3),[0,.294,0]));
    assert(abs(mid.x-640)<1&&abs(mid.y-360)<1);
    const separation=hypot(...surfaceXZ(s.planet.marker,s.planet.home));
    assert(separation>63&&separation<64);
    tap('2');assert.equal(s.sortie.view,'nav');
    assert(walkCamera(s,390,844).forward[1]<-.995);
    tap(' ');advanceWalk(s,.1);assert(s.sortie.time>11);
    tap('k');assert(s.sortie.paused);
    const nav=walkHash();
    location.hash='#visit=mars'+nav;applyLink();
    s=visit.walk;assert(s.sortie.paused&&s.sortie.view==='nav');
    close(s.sortie.time,11.1,'restored flight time',.0001);
    tap('3');assert(!s.flight&&s.sortie.view==='ground');
    const h=expeditionPoint(s);
    assert(hypot(...surfaceXZ(p0,h))>2.9);
    tap('b');assert(s.exterior);
    tap('j');assert(s.greeting);
    const field=walkHash();
    location.hash='#visit=mars'+field;applyLink();
    s=visit.walk;
    assert(!s.flight&&s.exterior&&s.sortie);
    assert(hypot(...surfaceXZ(h,expeditionPoint(s)))<.001);
    tap('y');assert(s.flight&&s.sortie.view==='follow'&&!s.exterior);
    seekSortie(s,500);assert.equal(s.sortie.time,39.1);
    tap(' ');assert(!s.sortie.paused&&s.sortie.time===0);
    advanceWalk(s,.1);tap('g');assert(!s.flight&&s.sortie);
    tap('g');assert(!s.sortie&&s.flight.mode==='free');
    s=enter(72,32.2);assert.equal(rotorPose(s).model,damagedRotors(shape));
    assert.equal(sortiePhase(s.sortie),'Hard landing');
    seekSortie(s,25);assert.equal(rotorPose(s).model,shape);
    s=enter(69,69);
    const q=expeditionPoint(s);
    seekSortie(s,0);
    assert(hypot(...surfaceXZ(q,expeditionPoint(s)))>240);
    seekSortie(s,ingenuityFlights[68].seconds-.02);
    tap(' ');advanceWalk(s,.1);
    assert(s.sortie.paused&&sortiePhase(s.sortie)==='Touchdown');
    location.hash='';applyLink();
    assert(!visit.walk&&$('#air-console').hidden&&$('#walk-rotor').hidden);
    surfaceModels.delete('ingenuity');
    surfaceRegions.clear();
    console.log('Ingenuity camera changes, time control, field links, walking, damage and replay handoff passed.');
  }
  {
    const o=groundFrame(18.437,77.462,marsDatum);
    const [u,v,sec,bend]=jezeroProjection(o);
    for(let i=-4000;i<=4000;i+=1000)for(let j=-4000;j<=4000;j+=1000){
      const a=jezeroPixel(surfacePosition(o,i,j));
      assert(hypot(a.x-u-i*sec*(1-j*bend),a.z-v-j-.5*i*i*bend)<.012,'orbital tones track the spherical terrain');
    }
    const point=(x,z)=>({lon:(x+4577366)/jezeroMeter,lat:(1106618-z)/jezeroMeter});
    assert.equal(jezeroToneCell(point(13400,13100),10)?.id,0);
    assert.equal(jezeroToneCell(point(13400,13100),850)?.id,'basin');
    assert.equal(jezeroToneCell(point(13400,13100),20000),null);
    assert.equal(jezeroToneCell(point(16000,12300),5),null);
    assert.equal(jezeroToneCell({lat:18.65,lon:226.25},.7),null);
    console.log('Jezero surface and orbital image agree within 12 mm of projection error in the local frame.');
  }
  {

    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const craft=readSurfaceModel(modelFiles.ingenuity,'ingenuity');
    surfaceModels.set('ingenuity',craft);
    for(const [n,t] of [[1,0],[1,11],[72,32.2]]){
      const path=sortiePath(ingenuityFlights[n-1]);
      for(const cell of path.tiles)prime(cell);
      location.hash='#visit=ingenuity&sortie='+n+'&t='+t+'&rotor=ground&camera=suit&wave=hold';
      applyLink();const s=visit.walk;
      assert(!s.flight&&s.exterior&&s.greeting,'ground link frames the suit and aircraft together');
      assert(expeditionPhoto(s).place.includes('Flight '+n));
      const r=rotorPose(s);
      for(const [w,h] of [[1280,720],[390,844],[320,560]]){
        const c=walkCamera(s,w,h),foot=[s.x,walkFloor(s.mesh,s.x,s.z),s.z];
        const actor=c.project(add(foot,[0,.94,0])),ship=c.project(add(r.offsets.slice(0,3),[0,.29,0]));
        assert(hypot(actor.x-ship.x,actor.y-ship.y)>.22*min(w,h));
        for(const q of [c.project(foot),c.project(add(foot,[0,1.95,0])),ship]){
          assert(q.x>.108*w&&q.x<.895*w&&q.y>.07*h&&q.y<.922*h,'fit both subjects into the camera');
        }
      }
      const view=walkHash();
      location.hash='#visit=mars'+view;applyLink();
      const back=visit.walk;
      assert(back.exterior&&back.sortie.paused&&back.greeting);
      assert(hypot(back.x-s.x,back.z-s.z)<.001&&abs(shortAngle(back.yaw-s.yaw))<.001);
      suitEnd(back);
      const right=walkCamera(back,390,844).project(add(r.offsets.slice(0,3),[0,.29,0]));
      assert(abs(right.x-195)<9,'returning to the helmet keeps the helicopter in front');
    }
    location.hash='';applyLink();
    surfaceModels.delete('ingenuity');surfaceRegions.clear();
    console.log('Ingenuity suit portraits, small screens, wave and camera restoration passed.');
  }
  {
    const book=rotorIndex(896,480);
    let count=0;
    for(const points of book.lines)for(let j=0;j<points.length;j+=2){
      assert(points[j]>=35&&points[j]<=850&&points[j+1]>=25&&points[j+1]<455,'all paths fit the inset');
      count++;
    }
    assert.equal(count,60602);
    const touches=book.lines[24],i=floor(touches.length/4)*2;
    assert.equal(pickRotorFlight(book,touches[i],touches[i+1]),25);
    for(const n of [1,25,61,72]){
      const model=sortiePath(ingenuityFlights[n-1]);
      const layout=rotorInset(model,896,480);
      assert(model.raw.every(v=>{const [x,y]=layout.pos(...v);return x>42&&y>29&&x<854&&y<451}));
      const graph=sortieGraph(model,896,480);
      for(const frac of [0,.13,.5,.91,1]){
        const t=model.leg.seconds*frac;
        const [x,y]=graph.point(t);
        close(graph.time(x),t,'touching the altitude profile restores model time');
        assert(y>27&&y<430);
      }
    }
    console.log('All 60,602 map samples, track layouts and flight profile seeking passed.');
  }
  {

    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const craft=readSurfaceModel(modelFiles.ingenuity,'ingenuity');
    surfaceModels.set('ingenuity',craft);
    for(const at of [0,11]){
      location.hash='#visit=ingenuity&sortie=1&t='+at+'&rotor=ground&camera=suit&wave=hold';
      applyLink();const s=visit.walk;
      for(const [w,h] of [[1280,720],[768,1024],[390,844],[667,375]]){
        let lo=1,hi=0,left=1,right=0,trim=1;
        for(let i=0;i<=400;i++){
          const t=39.1*i/400;
          seekSortie(s,t);
          const r=rotorPose(s);
          const c=walkCamera(s,w,h),foot=[s.x,walkFloor(s.mesh,s.x,s.z),s.z];
          const body=c.project(foot),cap=c.project(add(foot,[0,1.966,0]));
          trim=min(trim,(body.y-cap.y)/h);
          lo=min(lo,cap.y/h);hi=max(hi,body.y/h);
          for(let j=0;j<16;j++){
            const a=j*PI/8;
            const q=c.project(add(r.offsets.slice(0,3),[.613*sin(a),.502,.613*cos(a)]));
            lo=min(lo,q.y/h);hi=max(hi,q.y/h);
            left=min(left,q.x/w);right=max(right,q.x/w);
          }
        }
        assert(lo>.15&&hi<.93&&left>.07&&right<.93&&trim>.24,'all rotor angles and both boots fit throughout liftoff and touchdown');
      }
    }
    location.hash='';applyLink();
    surfaceModels.delete('ingenuity');surfaceRegions.clear();
    console.log('Ingenuity and crew stay in shot throughout the first flight on four displays.');
  }
  {
    const shapes=[suitModel(),readSurfaceModel(modelFiles.explorer,'explorer')];
    for(let id=1;id<=5;id++){
      const closed=suitFingerFrames(id,1,0),open=suitFingerFrames(id,1,1);
      assert(closed.length===open.length&&open.length>=14);
      for(let k=1;k<open.length;k++){
        const len=a=>hypot(...add(a[k].p,a[k-1].p,-1));
        close(len(closed),len(open),'finger links preserve length');
      }
      const tip=a=>a.at(-1).p;
      if(id===5)assert(tip(open)[0]>.109&&tip(closed)[0]<.073,'thumb spreads outward');
      else assert(tip(open)[1]<tip(closed)[1]-.02,'fingertips extend');
    }
    for(const model of shapes){
      const original=model.src.slice(),opened=glovePatch(model,1);
      assert(opened.data.length<12*1536&&opened.data.length>12*580);
      const tips=Array.from({length:5},()=>[]);
      for(let j=0;j<opened.data.length;j+=12){
        const b=(opened.start+j)/12,digit=model.groups[b];
        if(!digit)continue;
        assert.equal(model.bones[b],10);
        const p=opened.data;
        close(hypot(...p.subarray(j+3,j+6)),1,'normal follows phalanx',.001);
        if(p[j+7]>.999)tips[digit-1].push(...p.slice(j,j+3));
      }
      assert(tips.every(row=>row.length));
      for(let i=1;i<=3;i++)assert(tips[i][0]-tips[i-1][0]>.032);
      assert(glovePatch(model,1)===opened);
      const after=glovePatch(model,0);
      assert(original.every((x,i)=>x===model.src[i]));
      assert(after.data.every((x,i)=>x===original[after.start+i]));
    }
    console.log('Articulated fingers, thumb spread and lossless return to rest passed on both suit meshes.');
  }
  {
    const tap=k=>walkKey({target:canvas,preventDefault(){}},k);
    location.hash='#visit=proxima-landing&zone=night&start=ground';applyLink();
    let s=visit.walk;
    const camera=()=>walkCamera(s,960,640);
    assert(!helmetBeam(s,camera()));
    s.tilt=-.372;
    tap('p');
    const a=helmetBeam(s,camera());
    close(hypot(...a.ray),1,'unit lamp');
    assert(dot(a.ray,camera().forward)>.96&&a.ray[1]<-.35,'beam tracks eye');
    s.yaw+=PI/2;
    const b=helmetBeam(s,camera());
    assert(dot(a.ray,b.ray)<.38);
    const lit=walkHash();
    assert(lit.includes('&lamp=1'));
    location.hash='#visit=proxima-b'+lit;applyLink();s=visit.walk;
    assert(s.lamp&&!s.flight);
    tap('b');
    const c=helmetBeam(s,camera());
    s.yaw+=1.05;
    const d=helmetBeam(s,camera());
    assert(dot(c.ray,d.ray)>.999,'orbiting the camera keeps the emitter on the helmet');
    tap('g');assert(!helmetBeam(s,camera()));
    location.hash='#visit=apollo-11&view=surface&start=ground&lamp=1';applyLink();
    s=visit.walk;s.tilt=-.47;
    assert(s.lamp&&walkHash().includes('&lamp=1'));
    const h=walkRaster(s,camera(),128,86);
    tap('p');assert(!s.lamp&&!walkHash().includes('&lamp=1'));
    const off=walkRaster(s,camera(),128,86);
    const count=h.reduce((n,x,i)=>n+(i%4!==3&&x>off[i]+12),0);
    assert(count>750,'software path also casts light on nearby surfaces');
    for(let j=3;j<h.length;j+=4)assert.equal(h[j],off[j],'sky stays clear');
    location.hash='';applyLink();
    console.log('Helmet light, suit aim, software pixels and shared links passed.');
  }
  {
    const tiles=query=>earlyMarsTiles(new URLSearchParams(query)).join(',');
    for(const id of ['jezero','perseverance','ingenuity']){
      assert.equal(tiles('visit='+id),id==='ingenuity'?'jezero-0,jezero-rings':'jezero-rings-flight');
      assert.equal(tiles('visit='+id+'&layers=0111'),'');
    }
    for(const id of ['proxima-landing','mars','__proto__','olympus-flight','yutu-2','../jezero']){
      assert.equal(tiles('visit='+id),'');
    }
    assert.equal(tiles('visit=jezero&sol=997'),'jezero-basin,meg128-jezero');
    assert.equal(tiles('visit=ingenuity&sortie=72'),'jezero-basin,meg128-jezero');
    for(const suffix of ['site=hellas','pass=olympus-flight','walk=44','id=1','at=3,130','origin=1,12']){
      assert.equal(tiles('visit=jezero&'+suffix),'');
    }
    for(const sol of [null,'','0','7','13','abc','Infinity'])assert(!laterStop(new URLSearchParams('sol='+sol)));
    assert(laterStop(new URLSearchParams('sol=14')));
    const base=jezeroRoute.stops[0];
    assert(Math.abs(marsSol13[4]-base[4])<=.0005);
    assert(marsSol13.every((v,k)=>k===4||base[k]===v),'embedded stop is the same surveyed record');
    console.log('Early landing hints are scoped to the right Jezero surveys.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const h=new URLSearchParams('visit=jezero&start=ground');
    const s=expeditionModel(marsLanding(h,'mars'),h);
    const pose=perseverancePose(s,s.spots[0]);
    const detail=readSurfaceModel(modelFiles.perseverance,'perseverance');
    const shaped=perseveranceOutline(s,pose);
    const meshes=[perseveranceMesh(s,detail,pose),shaped];
    assert(shaped.length%36===0&&shaped.byteLength<1800000&&shaped.every(Number.isFinite));
    const local=v=>{
      const points=[];
      for(let i=0;i<v.length;i+=12){
        const p=add([v[i],v[i+1],v[i+2]],pose.center,-1);
        points.push([dot(p,pose.right),dot(p,pose.up),dot(p,pose.aft)]);
      }
      return points;
    };
    const [actual,simple]=meshes.map(local);
    for(const k of [0,1,2])for(const sign of [1,-1]){
      const extreme=v=>v.reduce((a,p)=>max(a,p[k]*sign),-Infinity);
      assert(abs(extreme(actual)-extreme(simple))<.045,'arrival and NASA envelope '+k+' '+sign+' '+[extreme(actual),extreme(simple)]);
    }
    for(const [x,z] of roverAxles){
      const wheel=simple.filter(p=>abs(p[0]-x)<.18&&abs(p[2]-z)<.266&&p[1]<.538);
      assert(wheel.length&&wheel.some(p=>p[1]<.078));
      const annulus=wheel.filter(p=>(p[0]-x)*Math.sign(x)>.158&&hypot(p[1]-.263,p[2]-z)<.164);
      assert(!annulus.some(p=>hypot(p[1]-.263,p[2]-z)<.02),'open outer rim');
    }
    for(const [k,name] of ['turret','wheel','generator'].entries()){
      const part=readSurfaceModel(modelFiles[name],name);
      const scene=perseveranceOutline(s,pose,part);
      assert(scene.length>part.faces.length*12&&scene.length<part.faces.length*12+shaped.length,'omit matching schematic surface');
      const exact=perseveranceMesh(s,part,pose);
      const insert=scene.subarray(scene.length-exact.length);
      assert(insert.every((v,i)=>v===exact[i]),'independent '+name+' insert under partial network failure');
    }
    s.instrument={type:'mast'};
    const headless=local(perseveranceOutline(s,pose));
    assert(!headless.some(([x,y,z])=>x>.25&&y>1.879&&z<-.48),'avoid occluding a virtual mast camera');
    surfaceRegions.clear();
    console.log('Arrival rover clearance, six open wheels and surveyed model extents passed.');
  }
  {
    const file=surfaceFiles['jezero-rings'];
    const rings=decodeApproach(file.data);
    const count=177799;
    file.check(readMoonRegion(file.data,count,1,1));
    assert.throws(()=>decodeApproach(file.data.subarray(0,file.data.length/2)));
    const broken=file.data.slice();broken[4+new DataView(broken.buffer).getUint32(0,true)+4]^=1;
    assert.throws(()=>decodeApproach(broken),'reject changed coverage');
    const whole=[jezeroBasin,marsWindows[0]].map(t=>unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const [i,grid] of [rings.basin,rings.coarse].entries()){
      for(let j=0;j<grid.length;j++)if(grid[j]!==-32767)assert.equal(grid[j],whole[i][j]);
    }
    surfaceRegions.clear();
    keepSurfaceTile(jezeroTiles[0],unpackPlanetHeight(surfaceFiles['jezero-0'].data,jezeroTiles[0]));
    const coordinates=[marsLanding(new URLSearchParams('visit=jezero'),'mars').origin,sortiePlan(new URLSearchParams('sortie=1')).path.origin];
    for(const p of coordinates){
      const first=marsGround(p,rings);
      assert(first.approach&&!first.basin);
      keepSurfaceTile(jezeroBasin,whole[0]);keepSurfaceTile(marsWindows[0],whole[1]);
      const full=marsGround(p);
      for(const [x,z,base] of [[0,6,.25],[44,-104,.25],[736,-272,1],[-212,988,4],[0,0,32]]){
        const half=base>.25?28:34,levels=max(10,14-floor(Math.log2(base*4)*.74));
        const unit=16*base,a=round(x/unit)*unit,b=round(z/unit)*unit;
        const mesh=g=>fieldMesh(g,half,base,levels,a,b,null);
        const m=mesh(first),n=mesh(full);
        assert(m.verts.every((v,i)=>v===n.verts[i]),'identical heights and normals '+[p.lat,x,z,base]);
        assert.deepEqual(first.survey(x,z),full.survey(x,z));
      }
      surfaceRegions.delete(surfaceFile(jezeroBasin));surfaceRegions.delete(surfaceFile(marsWindows[0]));
    }
    surfaceRegions.clear();
    console.log('Jezero arrival masks, exact samples, surface normals and first flight passed.');
  }
  {
    const {patch}=decodeApproach(surfaceFiles['jezero-rings'].data);
    assert.equal(patch.data.length,128*128);
    assert.deepEqual([patch.cell.left,patch.cell.top],[13456,13248]);
    assert(patch.data.every((v,i)=>v===toneCenter[i]),'no resampling of initial brightness values');
    assert.equal(toneWeight(patch,900),1);
    const f={born:400};
    listeners.motion({matches:false});
    close(toneWeight(f,400),0,'start at the previous shade');
    close(toneWeight(f,690),.5,'ease into the registered field');
    close(toneWeight(f,1600),1,'arrive at full measured brightness');
    listeners.motion({matches:true});
    close(toneWeight(f,401),1,'skip the blend when motion is reduced');
    listeners.motion({matches:false});
    console.log('Arrival brightness preserves the full orthoimage and respects motion settings.');
  }
  {
    const plan=query=>earlyLandingScripts(new URLSearchParams(query)).join(',');
    for(const id of ['proxima-b','mars','moon','earthrise','__proto__','../proxima','ingenuity.js'])assert(!plan('visit='+id));
    assert(!plan('visit=proxima-dawn&layers=0111'));
    assert(!plan('visit=proxima-b&view=surface&id=alternate'));
    for(const id of ['proxima-landing','proxima-dawn','olympus-flight','proxima-b&view=surface','mars&view=surface']){
      assert.equal(plan('visit='+id),'landings');
    }
    assert.equal(plan('visit=ingenuity&sortie=16'),'landings,ingenuity');
    assert.equal(plan('near=mars&view=surface&sortie=1'),'landings,ingenuity');
    assert.equal(plan('near=proxima&body=proxima-b&view=surface'),'landings');
    console.log('Planet module hints match direct surface links and skip orbital views.');
  }
  {
    assert.equal(depotSamples.map(o=>o.serial).join(), '261,184,173,233,284,266,259,272,202,188');
    assert.equal(depotSamples.map(o=>o.az).join(), '325,144,117,221,82,173,146,233,46,206');
    assert.equal(depotSamples.map(o=>o.sol).join(),'653,655,661,666,668,672,675,680,682,690');
    assert.equal(depotSamples.filter(o=>o.kind==='Igneous').length,4);
    assert.equal(depotSamples.filter(o=>o.kind==='Sedimentary').length,3);
    assert.equal(depotSamples[2].kind,'Regolith');
    assert.equal(depotSamples[3].kind,'Atmosphere');
    assert.equal(depotSamples[9].kind,'Witness');
    const sols=[652,654,658,663,667,670,674,678,681,686];
    for(const [i,o] of depotSamples.entries()){
      const [,lon,lat]=jezeroRoute.stops.find(r=>r[0]===sols[i]);
      const ground=groundFrame(o.lat,o.lon,marsDatum);
      const delta=hypot(...surfaceXZ(ground,{lat,lon}));
      assert(delta>.64&&delta<.94,'estimate the tube separately from the rover fix');
      assert.equal(jezeroWindow(jezeroPixel(ground)).id,7);
      const nearest=min(...depotSamples.filter(t=>t!==o).map(t=>hypot(...surfaceXZ(ground,t))));
      assert(nearest>5.5&&nearest<20.1);
    }
    const arrival=depotPlan(new URLSearchParams('visit=three-forks&tube=10&logged=800&walk=1,2,3'));
    assert.equal(arrival.params.get('sol'),'693');assert(!arrival.restore);
    assert.equal(arrival.place.depot,9);assert.equal(arrival.logged,800);
    for(const bad of ['0','-5','3.14','11','Infinity','__proto__','?sol=7']){
      const plan=depotPlan(new URLSearchParams({visit:'three-forks',tube:bad,logged:-33}));
      assert.equal(plan.index,0);assert.equal(plan.logged,0);
    }
    console.log('Three Forks sample records, dates, azimuths and geolocation checks passed.');
  }
  function depotFixture(){
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [marsWindows[0],jezeroBasin,jezeroTiles[0],jezeroTiles[7]])prime(t);
    const enter=(n=1,extra='')=>{
      location.hash='#visit=three-forks&tube='+n+extra;applyLink();
      const s=visit.walk;
      assert(s?.depot&&s.planet.sol===693);
      assert.equal(s.spots[0].name,'Perseverance');
      return s;
    };
    const tap=k=>walkKey({target:canvas,preventDefault(){}},k);
    const image=$('#tube-plate');
    image.dataset={map:'WATSON.jpg'};
    image.getAttribute=k=>image[k];
    return {enter,tap};
  }
  {
    const {enter,tap}=depotFixture();
    let s=enter();
    for(let i=0;i<10;i++){
      const o=depotTarget(s),r=depotDistance(s,o);
      assert(r<2.2&&r>1.4);
      assert.equal(o.index,i);
      const before=[s.x,s.z,s.yaw,s.tilt];
      tap('e');
      assert.equal(s.info,'sample');
      for(let j=0;j<18;j++)advanceWalk(s,.05);
      assert.equal(s.depot.lens.progress,1);
      const camera=walkCamera(s,1280,720);
      const p=tubeProjection(s,camera,o);
      assert(p.x>300&&p.x<500&&p.y>200&&p.y<460);
      assert.equal(s.depot.logged,(1<<(i+1))-1);
      assert.deepEqual([s.x,s.z,s.yaw,s.tilt],before);
      if(i===9)break;
      continueDepot(s);
      assert(s.depot.lens?.leaving);
      assert(!walkHash().includes('&inspect=1'));
      for(let j=0;j<420&&(s.depot.lens||s.depot.walking||s.look);j++)advanceWalk(s,.05);
    }
    assert.equal(nextTube(s.depot),-1);
    assert(s.distance>84&&s.distance<86);
    assert.equal(s.depot.logged,1023);
    const hash=walkHash(),q=expeditionPoint(s);
    assert(hash.includes('&tube=10&logged=1023&inspect=1'));
    location.hash='#visit=mars'+hash;applyLink();s=visit.walk;
    assert(s.depot.index===9&&s.depot.logged===1023&&s.info==='sample');
    assert(hypot(...surfaceXZ(q,expeditionPoint(s)))<.002);
    tap('escape');assert.equal(s.info,'');
    tap('e');assert.equal(tubeCount(s.depot),10,'reviewing a tube does not add it twice');
    continueDepot(s);assert.equal(s.info,'samples');
    tap('escape');assert.equal(s.info,'');
    assert.equal(earlyLandingScripts(new URLSearchParams('visit=three-forks')).join(),'landings,depot');
    assert.equal(earlyMarsTiles(new URLSearchParams('visit=three-forks')).join(),'jezero-7,jezero-rings-7');
    console.log('All ten Three Forks stops, inspection on foot, tube log and return links passed.');
    location.hash='';applyLink();surfaceRegions.clear();
  }
  {
    const {enter,tap}=depotFixture();
    for(const [w,h] of [[1280,720],[768,1024],[770,1120],[390,844],[320,568],[667,375],[844,390]]){
      let sep=1,lo=1,hi=0,left=1,right=0,minH=1,top=1,foot=0;
      const s=enter(1,'&camera=suit');
      for(let i=0;i<10;i++){
        const o=depotTarget(s),r=depotDistance(s,o);
        let c=walkCamera(s,w,h);
        const p=tubeProjection(s,c,o);
        const a=[s.x,walkFloor(s.mesh,s.x,s.z),s.z];
        const boot=c.project(a),cap=c.project(add(a,[0,1.974,0]));
        sep=min(sep,(p.x-boot.x)/(boot.y-cap.y));top=min(top,cap.y/h);foot=max(foot,boot.y/h);
        minH=min(minH,(boot.y-cap.y)/h);
        tap('e');
        advanceWalk(s,1);
        c=walkCamera(s,w,h);
        const {axis,center}=tubeFrame(s,o);
        for(const end of [-.093,.093]){
          const b=c.project(add(center,axis,end));
          lo=min(lo,b.y/h);hi=max(hi,b.y/h);
          left=min(left,b.x/w);right=max(right,b.x/w);
        }
        if(i===9)break;
        continueDepot(s);
        for(let j=0;j<420&&(s.depot.lens||s.depot.walking||s.look);j++)advanceWalk(s,.05);
      }
      const side=w>760||w>h*1.28;
      assert(sep>.36,'the backpack clears the tube at every stop');
      assert(top>(h<=480?.265:.135)&&foot<.77&&minH>.28);
      assert(left>.07&&right<(side?.63:.91)&&lo>.175&&hi<(side?.66:.456));
    }
    console.log('Third-person sample visibility and inspection framing passed at seven screen sizes.');
    location.hash='';applyLink();surfaceRegions.clear();
  }
  {
    const {enter,tap}=depotFixture();
    const s=enter(4,'&camera=suit');
    const t=depotTarget(s);
    const len=tubeFrame(s,t);
    assert.equal(t.record.name,'Roubion');
    const part=craftKit();
    drawTube(s,part,t,true);
    assert(part.vtx.every(Number.isFinite)&&part.vtx.length%36===0);
    let low=Infinity,high=-Infinity,contact=Infinity;
    for(let i=0;i<part.vtx.length;i+=12){
      const p=part.vtx.slice(i,i+3);
      const along=dot(add(p,len.center,-1),len.axis);
      low=min(low,along);high=max(high,along);
      contact=min(contact,p[1]-walkFloor(s.mesh,p[0],p[2]));
    }
    close(high-low,.186,'combined tube and glove length',.00002);
    assert(abs(contact)<.002,'housing rests on the rendered terrain');
    const exterior=s.exterior,before=[s.x,s.z,s.yaw,s.tilt];
    const camera=walkCamera(s,1280,720);
    const pick=tubeProjection(s,camera,t);
    assert(tubeTap(s,camera,pick.x,pick.y));
    assert.equal(s.info,'sample');advanceWalk(s,1);
    assert(walkShadows(s).close);
    assert(!helmetLampAllowed(s));
    tap('arrowright');tap('+');tap('l');
    assert.equal(s.light,1);assert(s.depot.lens.zoom>1);
    const closeup=walkCamera(s,1280,720);
    assert(closeup.eye[1]-walkFloor(s.mesh,closeup.eye[0],closeup.eye[2])>.072);
    const frame=walkRaster(s,closeup,144,90);
    assert(frame.filter((v,i)=>i%4===3&&v===255).length>8600);
    tap('escape');assert(!s.info&&s.exterior===exterior&&!walkShadows(s).close);
    assert.deepEqual([s.x,s.z,s.yaw,s.tilt],before);
    tap(']');tap('e');assert(s.depot.walking);
    tap('a');advanceWalk(s,.04);assert(!s.depot.walking);
    releaseWalk(s);tap('e');tap('escape');assert(!s.depot.walking&&visit.walk===s);
    tap('g');assert(s.flight?.mode==='free'&&!s.info);
    const link=walkHash();
    location.hash='#visit=mars'+link;applyLink();assert(visit.walk.depot&&visit.walk.flight);
    location.hash='';applyLink();surfaceRegions.clear();
    assert($('#tube-view').hidden&&$('#depot-guide').hidden&&$('#walk-depot').hidden);
    console.log('Sample length, floor contact, flight, manual takeover and software lens passed.');
  }
  {
    depotFixture();
    location.hash='#visit=jezero&start=ground';applyLink();
    const s=visit.walk;
    startPlanetTrip(s,depotSite(0));
    const f=s.flight;
    assert(f.length>2300&&f.length<2700&&f.target.model.sol===693);
    for(let j=0;s.flight&&j<390;j++)advanceWalk(s,.05);
    assert(visit.walk===s&&!s.flight&&s.depot&&s.planet.sol===693);
    close(depotDistance(s,depotTarget(s)),2.08,'continuous flight arrives by tube 1',.0001);
    assert(s.planet.marker&&hypot(s.spots[0].x,s.spots[0].z)>86);
    const here=expeditionPoint(s);
    const planet=s.planet;
    const point=surfacePosition(planet.origin,-4412,240);
    [s.x,s.z]=surfaceXZ(planet.origin,point);expeditionFollow(s);
    [s.x,s.z]=surfaceXZ(planet.origin,here);expeditionFollow(s);
    close(depotDistance(s,depotTarget(s)),2.08,'tube coordinates remain fixed across a rebase',.0001);
    const row=jezeroRoute.stops[0];
    startPlanetTrip(s,{sol:row[0],lon:row[1],lat:row[2],name:'Perseverance'});
    const landing=s.flight;
    finishPlanetTrip(s,landing);
    assert.equal(s.planet.sol,13);assert(!s.depot);
    location.hash='';applyLink();surfaceRegions.clear();
    console.log('Flight from the first Perseverance stop, depot rebase and return to the rover passed.');
  }
  {
    const {enter}=depotFixture();
    const s=enter(1,'&camera=suit');
    // Begin on the far side of a sample to put it directly in the way.
    for(const a of s.depot.points)for(const b of s.depot.points){
      if(a===b)continue;
      const r=hypot(a.x-b.x,a.z-b.z),before=s.distance;
      s.x=a.x-1.64*(b.x-a.x)/r;s.z=a.z-1.64*(b.z-a.z)/r;
      s.yaw=shortAngle(Math.atan2(b.x-a.x,a.z-b.z)+groundTwist(s));
      selectTube(s,b.index);approachTube(s);
      for(let t=0;t<440&&(s.depot.walking||s.look);t++){
        advanceWalk(s,.05);
        for(const p of s.depot.points)assert(depotDistance(s,p)>.86,'guided boots clear the hardware');
      }
      assert(!s.depot.walking&&depotDistance(s,b)<1.73);
      assert(s.distance-before<r+1,'the route takes a small detour');
    }
    location.hash='';applyLink();surfaceRegions.clear();
    console.log('All 90 paths between the ten tubes keep a clear margin.');
  }
  {
    const {enter,tap}=depotFixture();
    for(const [w,h] of [[1280,720],[390,844],[667,375]]){
      const s=enter(1,'&camera=suit');
      for(let i=0;i<10;i++){
        const o=depotTarget(s);
        const from=walkCamera(s,w,h);
        tap('e');
        for(let j=0;j<=40;j++){
          s.depot.lens.progress=j/40;
          const c=walkCamera(s,w,h),p=tubeProjection(s,c,o);
          const gap=c.eye[1]-walkFloor(s.mesh,c.eye[0],c.eye[2]);
          const above=max(0,c.eye[1]-walkFloor(s.mesh,s.x,s.z)-1.95);
          assert(gap>.15&&hypot(above,c.eye[0]-s.x,c.eye[2]-s.z)>.56);
          assert(p.depth>.12&&p.x>w*.22&&p.x<w*.76&&p.y>h*.29&&p.y<h*.61);
        }
        if(i===9)break;
        continueDepot(s);
        assert(s.depot.lens.leaving&&!s.depot.walking);
        for(let j=0;j<18&&s.depot.lens;j++)advanceWalk(s,.05);
        assert(!s.depot.lens&&s.depot.walking);
        const restored=walkCamera(s,w,h);
        assert(hypot(...add(restored.eye,from.eye,-1))<1e-6);
        for(let j=0;j<460&&(s.depot.walking||s.look||s.depot.lens);j++)advanceWalk(s,.05);
      }
    }
    const s=enter(1,'&inspect=1');
    continueDepot(s);advanceWalk(s,.28);
    assert(s.depot.lens.progress>0&&s.depot.lens.progress<1);
    tap('escape');advanceWalk(s,1);
    assert(!s.info&&!s.depot.lens&&!s.depot.walking&&!s.distance);
    tap('e');advanceWalk(s,1);tap('e');advanceWalk(s,1);
    assert(!s.info&&!s.depot.lens&&!s.depot.walking);
    console.log('Tube camera continuity, body clearance and cancelled departures passed.');
    location.hash='';applyLink();surfaceRegions.clear();
  }
  {
    const {enter,tap}=depotFixture();
    const s=enter(1,'&camera=suit&lamp=1');
    const hold=seconds=>{for(let j=0;j<Math.round(seconds*50);j++)advanceWalk(s,.02)};
    hold(.78);
    const camera=()=>walkCamera(s,1280,720);
    const ground=walkFloor(s.mesh,s.x,s.z);
    const rig=suitTransforms(s),beam=helmetBeam(s,camera()),legs=walkPose(s);
    assert(rig.body[4]<.97&&rig.body[4]>.91,'inclined toward the sample');
    for(const {hip,knee,foot,shoulder,elbow,glove,side} of legs){
      close(hypot(...add(knee,hip,-1)),.414,'upper leg');
      close(hypot(...add(knee,foot,-1)),.39,'lower leg');
      close(hypot(...add(elbow,shoulder,-1)),.287,'upper arm');
      close(hypot(...add(elbow,glove,-1)),.264,'forearm');
      const k=side>0?7:1;
      const p=add(suitMount(rig,1.331,-.008),rig.body,.245*side);
      assert(hypot(...add(p,rig.offsets.slice(3*k,3*k+3),-1))<.000005);
    }
    const visor=suitMount(rig,1.643,-.035);
    assert(visor[1]-ground<1.57&&visor[1]-ground>1.42);
    assert(beam.ray[1]<-.61&&hypot(...add(visor,beam.at,-1))<.3);
    const stillFeet=legs.map(p=>p.foot);
    tap('j');hold(.86);
    const flat=suitTransforms(s);
    assert(flat.body[4]>.9999);
    assert.deepEqual(stillFeet,walkPose(s).map(p=>p.foot));
    tap('j');hold(1.52);
    assert(suitTransforms(s).body[4]<.97);
    tap(']');tap('e');hold(.85);
    assert(suitTransforms(s).body[4]>.9999);
    location.hash='';applyLink();surfaceRegions.clear();
    console.log('The astronaut looks down at a nearby sample with fixed boots and aligned joints, visor and light.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [marsWindows[0],jezeroBasin,jezeroTiles[4]])prime(t);
    const enter=(extra='')=>{
      location.hash='#visit=phobos-transit'+extra;applyLink();
      const s=visit.walk;
      assert(s?.transit&&s.info==='transit','Mars transit opened');
      assert.equal(s.planet.sol,396,'use the stop before the sol 397 drive');
      assert.equal(s.spots[0].name,'Perseverance');
      return s;
    };
    const tap=k=>walkKey({target:canvas,preventDefault(){}},k);
    const s=enter('&t=24');
    assert(!s.transit.playing);
    const a=s.transit.frame;
    close(a.az/RAD,117.866275031,'JPL solar azimuth');
    close(a.el/RAD,37.611731756,'JPL solar elevation');
    close(a.range,6898.0805679,'JPL Phobos range');
    assert(a.covered>.222&&a.covered<.224);
    assert.equal(phobosLimb.length,816);
    assert(hypot(...add(a.sun,s.sun,-1))<1e-9);
    const link=walkHash();
    assert(link.includes('&transit=phobos')&&link.includes('&t=24'));
    tap(' ');advanceWalk(s,.5);
    assert(s.transit.time>24);
    tap(' ');const when=s.transit.time;advanceWalk(s,.4);
    assert.equal(s.transit.time,when);
    tap('escape');advanceWalk(s,2);
    assert(!s.transit&&!s.info&&s.planet.sol===396);
    tap('g');assert(s.flight?.mode==='free');
    location.hash='#visit=mars'+link;applyLink();
    assert(!visit.walk.transit.playing&&visit.walk.transit.time===24);
    location.hash='';applyLink();surfaceRegions.clear();
    console.log('Phobos transit, sol 397 morning site, playback, landing and bookmark passed.');
  }
  {
    const box=(...p)=>phobosArea(Float64Array.from(p));
    close(box(-2,-2,2,-2,2,2,-2,2),1,'whole Sun inside polygon');
    close(box(0,-2,2,-2,2,2,0,2),.5,'half the Sun');
    close(box(2,2,2,-2,0,-2,0,2),.5,'opposite winding');
    close(box(-.4,-.4,.4,-.4,.4,.4,-.4,.4),.64/PI,'polygon inside disk');
    close(box(-2,-3,-2,3,-1,3,-1,-3),0,'one tangent');
    close(box(2,-2,3,-2,3,2,2,2),0,'no overlap');
    assert.equal(mastcamTimes.length,160);
    assert.equal(mastcamTimes[159],46887);
    assert.equal(mastcamOffset,1880);
    assert.equal(mastcamIndex(0),0);
    assert.equal(mastcamIndex(24),75);
    assert.equal(mastcamIndex(phobosDuration),159);
    assert(phobosDuration>=(mastcamTimes.at(-1)+mastcamOffset)/1000);
    for(let i=0;i<160;i++){
      const when=(mastcamTimes[i]+mastcamOffset)/1000;
      assert.equal(mastcamIndex(when),i);
      const q={transit:{time:when,mode:'compare'}};
      stepMastcam(q,1);assert.equal(mastcamIndex(q.transit.time),min(159,i+1));
      q.transit.time=when;stepMastcam(q,-1);
      assert.equal(mastcamIndex(q.transit.time),max(i-1,0));
    }
    assert(phobosFrame(5.99).covered<1e-9&&phobosFrame(6.02).covered>1e-6);
    assert(phobosFrame(41.3).covered>1e-6&&phobosFrame(41.4).covered<1e-9);
    const sites=[marsWindows[0],jezeroBasin,jezeroTiles[4]];
    for(const t of sites)keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    const home='#visit=phobos-transit';
    const open=link=>{location.hash=link;applyLink();return visit.walk};
    const s=open(home+'&t=0'),q=s.transit;
    assert.equal(q.time,0);
    const taps=k=>walkKey({target:canvas,preventDefault(){}},k);
    for(let k=0;k<=phobosDuration*4;k++){
      setPhobosTime(s,k/4);
      for(const [w,h] of [[320,568],[390,844],[667,375],[1280,720],[820,1180]]){
        const c=walkCamera(s,w,h);
        const p=c.project(add(c.eye,q.frame.sun)),r=q.frame.radius*c.focal/p.depth;
        const layout=phobosLayout(w,h);
        assert(p.depth>0&&p.x>r&&p.x+r<w,'Sun inside horizontal field of view');
        assert(p.y-r>layout.top&&p.y+r<layout.top+layout.height,'Sun clears playback controls');
      }
    }
    seekPhobos(s,24);
    const ray=s.sun,cam=walkCamera(s,1280,720);
    returnFromPhobos(s);advanceWalk(s,0);
    close(walkCamera(s,1280,720).focal,cam.focal,'same lens as the exit starts');
    advanceWalk(s,1.4);
    assert(q.zoom===0&&q.aim>0&&q.aim<1);
    advanceWalk(s,.2);
    assert(s.sunWatch===q&&!s.transit&&s.sun===ray,'keep the event sky on foot');
    assert.equal(marsLocation(s).sol,397);
    taps('k');advanceWalk(s,.15);taps('k');close(q.time,24.15,'watch on foot');
    s.yaw=.4;s.tilt=-.032;s.zoom=1.31;
    const saved=walkHash();
    const before=walkCamera(s,W,H);
    taps('t');advanceWalk(s,0);
    const pick=walkCamera(s,W,H);
    close(pick.focal,before.focal,'lens continuity on retarget');
    assert(hypot(...add(before.forward,pick.forward,-1))<1e-9);
    advanceWalk(s,2);assert.equal(q.zoom,1);
    taps('escape');advanceWalk(s,2);
    const after=walkCamera(s,W,H);
    assert(hypot(...add(before.forward,after.forward,-1))<1e-9,'recover viewing direction');
    close(before.focal,after.focal,'recover focal length');
    taps('l');assert(!s.sunWatch&&s.light===1,'restore normal lighting');
    const a=open('#visit=mars'+saved);
    assert(a.sunWatch&&a.sunWatch.time===24.15&&!a.sunWatch.playing);
    close(a.yaw,.4,'recover observer heading');close(a.zoom,1.31,'recover observer lens');
    taps('g');assert(!a.sunWatch&&a.flight,'no local solar event while flying');
    const c=open(home+'&t=24&scope=walk&walk=91,0,0,0,1,0,0');
    assert(hypot(c.x,c.z)<7,'reject distant sky observer');
    c.x=75.5;advanceWalk(c,.01);
    assert(!c.sunWatch,'leave the site');
    const end=open(home+'&t=99&scope=compare&play=1');
    assert.equal(end.transit.time,phobosDuration);
    assert(!end.transit.playing);
    open('');surfaceRegions.clear();
    console.log('Phobos disk coverage, framing, 160 Mastcam-Z timestamps and walking continuity passed.');
  }
  {
    location.hash='#visit=proxima-landing&zone=night&start=ground&camera=suit';applyLink();
    const s=visit.walk,p=s.planet;
    assert(p.altitude<-proximaRadius());
    assert.equal(p.daylight,0,'a fully hidden star cannot cast a ground shadow');
    const bDiskAboveHorizon=alt=>diskAboveHorizon(alt,proximaRadius());
    assert.equal(bDiskAboveHorizon(0),.5);
    const r=proximaRadius();
    for(let i=0;i<20;i++){
      const a=i*.08*r;
      assert(abs(bDiskAboveHorizon(a)+bDiskAboveHorizon(-a)-1)<1e-10);
      assert(bDiskAboveHorizon(a)<=bDiskAboveHorizon(a+.001));
    }
    assert.equal(bDiskAboveHorizon(r),1);
    const pose=suitTransforms(s),boots=suitFootContact(pose);
    assert.equal(boots,suitFootContact(pose),'reuse resting pose');
    for(const boot of boots){
      const [x,z,dx,dz]=boot;
      assert(suitBootShade(boot,x,z)<.46,'shade under planted sole');
      assert(suitBootShade(boot,x-.13*dz,z+.13*dx)<suitBootShade(boot,x+.13*dx,z+.13*dz),'shape follows the tread');
      assert.equal(suitBootShade(boot,x+1,z+1),1);
    }
    s.air=.53;
    for(const boot of suitFootContact(suitTransforms(s)))assert.equal(suitBootShade(boot,boot[0],boot[1]),1,'no contact high off the ground');
    location.hash='#visit=proxima-landing&zone=day&start=ground';applyLink();
    assert.equal(visit.walk.planet.daylight,1);
  }
  {
    const old=[W,H,still];still=false;
    for(const [w,h,lat,lon,phase] of [[1280,720,0,0,0],[390,844,43,-.012,.39],[320,568,-81,155,.69],[1280,720,90,246,.8],[964,672,-90,359,.91]]){
      W=w;H=h;
      location.hash='#visit=proxima-b&phase='+phase;applyLink();
      Object.assign(state,globePose(surfaceNormal(bOrbitFrame(),{lat,lon})));
      frameAtlas();visitHud();
      const c=getCam(),frame=bOrbitFrame(),p=proximaLayout(c).bodies.at(-1).p;
      const site=bOrbitPoint(c.back);
      assert.equal(visitDestination(),pointDescent);
      assert.equal(bOrbitNormal(c,1,.08),null,'sky cannot become a landing site');
      $('#inward').onclick();const s=visit.walk,f=s.flight;
      assert.equal(f.show,'descent');
      const lens=walkCamera(s,W,H),q=passFrame(s);
      for(const [u,v] of [[0,0],[-.88,.16],[.61,-.34],[.0001,.0002],[-.02,.94]]){
        const target=bOrbitPoint(bOrbitNormal(c,u,v),frame);
        const expected=moonFrame(target.lat,target.lon).n;
        const d=norm(add(add(orbitAxis(lens),lens.right,(p.x+u*p.size-W*.5)/lens.focal),lens.up,(H*.5-p.y+v*p.size)/lens.focal));
        const out=[];
        assert(passHit(q,...d,out));
        assert(hypot(...add(expected,out,-1))<1e-9,'match crosshair and off-axis rays at orbital handoff');
      }
      const off=f.offY,zoom=s.zoom;
      s.touches=new Map([[1,{x:0,y:0}],[2,{x:0,y:100}]]);
      walkMagnify(s,zoom*.97);
      assert.equal(f.mode,'free','pinch immediately takes control');
      assert.equal(s.touches.size,2,'continue pinch across takeover');
      assert(abs(s.zoom-.97*zoom)<1e-9);
      assert.equal(f.offY,off,'no one-frame jump');
      advanceWalk(s,.1);assert(abs(f.offY)<abs(off)&&abs(f.offY)>0);
      advanceWalk(s,.4);assert.equal(f.offY,0);
      location.hash='#visit=proxima-b&phase='+phase+walkHash();applyLink();
      const restored=visit.walk;
      assert(abs(restored.zoom-s.zoom)<1e-5&&abs(restored.tilt-s.tilt)<1e-5,'keep orbital focal length and nadir in shared links');
      assert.equal(restored.flight.mode,'free');
      assert(abs(restored.flight.height-f.height)<.00001);
      expeditionLand(restored);advanceWalk(restored,7);
      assert(!restored.flight);assert(abs(restored.zoom-clamp(s.zoom,1,7))<1e-5);
      const landed=expeditionPoint(restored);
      assert(hypot(...add(landed.n,moonFrame(site.lat,site.lon).n,-1))<1e-9);
      liftWalk();assert(restored.flight.approach.up);
      advanceWalk(restored,8);assert(!visit.walk);
      assert(hypot(...add(getCam().back,c.back,-1))<1e-9,'ascent returns to the same point');
    }
    [W,H,still]=old;frameAtlas();
  }
  {
    const at='38.78365,84.65351';
    location.hash='#visit=proxima-landing&start=ground&at='+at;applyLink();
    const s=visit.walk,q=expeditionPoint(s);
    assert(abs(q.lat-38.78365)<1e-8&&abs(q.lon-84.65351)<1e-8,'camera framing must not move the visitor');
    const c=walkCamera(s,W,H);
    for(const offset of [-.18,0,.18])for(let d=1;d<100;d*=1.16){
      const [x,y,z]=add(c.eye,norm(add(c.forward,c.right,offset)),d);
      assert(y>walkFloor(s.mesh,x,z),'do not face into the cliff on arrival');
    }
    suitStart(s);
    const orbit=walkCamera(s,W,H);
    for(const [x,z] of suitFootContact(suitTransforms(s))){
      const sole=[x,walkFloor(s.mesh,x,z)+.031,z],screen=orbit.project(sole);
      assert(screen.depth>0&&screen.y>0&&screen.y<H,'feet in view');
      for(let j=1;j<=22;j++){
        const [u,v,w]=add(sole,add(orbit.eye,sole,-1),j/22);
        assert(v>=walkFloor(s.mesh,u,w),'ridge in front of a boot');
      }
    }
    const pose=suitTransforms(s);
    for(const model of [suitModel(),readSurfaceModel(modelFiles.explorer,'explorer')]){
      for(const foot of [6,12]){
        const key=(foot-1)*9,at=3*foot;
        let low=Infinity;
        for(let j=0;j<model.bones.length;j++){
          if(model.bones[j]!==foot+1||model.src[j*12+1]>-.114)continue;
          const [x,y,z]=model.src.slice(j*12,j*12+3);
          const [u,v,w]=[0,1,2].map(i=>pose.offsets[at+i]+x*pose.spin[key+i]+y*pose.spin[key+i+3]+z*pose.spin[key+i+6]);
          low=min(low,v-walkFloor(s.mesh,u,w));
        }
        assert(low>-.018&&low<.018,'tread sits on sloping terrain, clearance '+low);
      }
    }
    for(const grade of [-1.25,-.84,-.31,.29,.52,.87,1.15]){
      const floor=(x,z)=>x*.23+grade*z;
      const stance=suitBootFit(floor,0,0,1,0,0);
      const step=suitBootFit(floor,0,0,1,0,.103);
      assert(step.foot[1]-stance.foot[1]>.08,'stepping uphill still lifts the boot');
    }
    suitEnd(s);
    const wanted=s.yaw;
    s.yaw=1.23;s.tilt=-.77;
    location.hash='#visit=proxima-b'+walkHash();applyLink();
    assert(abs(visit.walk.yaw-1.23)<.00001&&abs(visit.walk.tilt+.77)<.00001,'respect saved camera');
    const next=tripDestination(visit.walk,q);
    assert(abs(shortAngle(next.yaw-wanted))<.00001,'arrive facing the same direction from a map flight');
  }
  {
    location.hash='#visit=proxima-landing&start=ground&at=29.6878,85.21577';applyLink();
    const s=visit.walk;
    assert.equal(s.planet.daylight,1);
    assert.equal(bRidgeLight(s),0,'a distant ridge blocks the low star above the valley');
    const h=s.planet.horizon;
    assert.equal(bRidgeLight(s),0);assert.equal(h,s.planet.horizon);
    location.hash='#visit=proxima-landing&zone=twilight&start=ground';applyLink();
    assert.equal(bRidgeLight(visit.walk),1,'the open basin catches direct light');
  }
  {
    location.hash='#visit=proxima-b&view=surface&descent=1&t=0&entry=1.42,0.79,0.104,-0.143';applyLink();
    const s=visit.walk,c=walkCamera(s,216,144);
    const shifted={...c,offX:19,offY:-16};
    const a=orbitPixels(s,shifted,216,144),b=orbitPixels(s,{...c,offX:0,offY:0},216,144);
    let peak=0;
    for(let y=1;y<127;y++)for(let x=20;x<215;x++)for(let k=0;k<4;k++){
      const i=4*(y*216+x)+k;
      peak=max(peak,abs(a[i]-b[i+4*(16*216-19)]));
    }
    assert(peak<2,'a shifted software camera must translate the same globe');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const [oldW,oldH,oldStill]=[W,H,still];still=false;
    for(const [w,h,site] of [[1280,720,'olympus-mons'],[320,568,'valles-marineris'],[820,840,'hellas-planitia']]){
      W=w;H=h;
      location.hash='#visit='+site;applyLink();frameAtlas();visitHud();
      const c=getCam(),frame=marsFrame(visit.time),at=marsProbe(c),pos=c.projectWorld(worldPosition(mars));
      const size=R*.768;
      assert.equal(visitDestination(),pointDescent,'offer a descent at the Mars altimeter');
      $('#inward').onclick();
      const s=visit.walk,f=s.flight,cam=walkCamera(s,w,h);
      assert(f.show==='descent'&&!f.approach.up);assert.equal(s.light,3);
      const basis=passFrame(s);
      assert(abs(f.height-3.2*marsDatum+1.66)<.001);
      for(const [x,y] of [[0,0],[-.93,.22],[.59,-.71],[.48,.08],[0,-.994]]){
        const expected=marsCoords(globeRay(c,x,y),frame);
        const d=norm(add(add(orbitAxis(cam),cam.right,(pos.x+x*size-W*.5)/cam.focal),cam.up,(H*.5-pos.y+y*size)/cam.focal));
        const out=[];
        assert(passHit(basis,...d,out));
        const n=moonFrame(expected.lat,expected.lon).n;
        assert(hypot(...add(out,n,-1).slice(0,3))<1e-7,'match Viking + MOLA projection across the disk');
      }
      assert(abs(dot(basis.sun,basis.q.n)-dot(frame.sun,c.back))<1e-7,'match the lighting at the crosshair');
      advanceWalk(s,7.41);moonPause(s);const mid=walkHash();
      assert(mid.includes('descent=1')&&mid.includes('play=0'));
      location.hash='#visit='+site+'&phase='+visit.time+mid;applyLink();
      const u=visit.walk,v=u.flight;
      assert(v.paused&&abs(v.height-f.height)<.001&&abs(u.zoom-s.zoom)<.0001);
      assert.equal(u.light,3);moonPause(u);advanceWalk(u,12);
      const q=expeditionPoint(u);
      assert(!u.flight&&abs(q.lat-at.lat)<1e-6&&abs(q.lon-at.lon)<1e-6);
      assert(u.ground.survey(u.x,u.z).spacing>0,'retain measured MOLA relief');
      assert(abs(dot(marsAxis.sun,c.back)-u.sun[1])<1e-7);
      liftWalk();assert(u.flight.approach.up);
      advanceWalk(u,8);assert(!visit.walk);
      assert(dot(getCam().back,c.back)>1-1e-8,'return to the Mars crosshair');
    }
    [W,H,still]=[oldW,oldH,oldStill];frameAtlas();
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const here='#visit=jezero&light=globe&start=ground&phase=0&camera=suit';
    location.hash=here;applyLink();
    const s=visit.walk;
    assert.equal(s.light,3);assert.equal(marsLightLabel(s),'Night side');
    assert(s.solar.night>.999&&s.solar.daylight===0);
    assert(s.solar.ray[1]<0&&s.sun[1]>.03,'preserve true ray and a finite shadow projection');
    const off=s.solar;
    const test=passFrame(s),v=test.sun;
    const eclipse=walkHash();
    assert([...s.sun,...off.ray,...off.exposure].every(Number.isFinite));
    for(const expected of [0,1,2,3]){
      walkClock(s);assert.equal(s.light,expected);
      assert.equal(!!s.solar,expected===3);
    }
    assert(abs(dot(s.solar.ray,off.ray)-1)<1e-10);
    location.hash='#visit=mars&phase=0'+eclipse;applyLink();
    const u=visit.walk;
    assert(u.solar?.night>.999&&u.exterior);
    suitEnd(u);expeditionAir(u,1300000,6);
    for(let i=0;i<12;i++){
      expeditionAdvance(u,124367,792033);expeditionFollow(u);
      const q=passFrame(u);
      assert(hypot(...add(q.sun,v,-1))<1e-6,'the solar direction stays fixed in world coordinates during a long flight');
      assert(u.solar.daylight>=0&&u.solar.daylight<=1);
    }
    location.hash='#visit=olympus-mons';applyLink();frameAtlas();visitHud();
    $('#inward').onclick();const r=visit.walk;
    walkClock(r);assert.equal(r.light,0);
    assert(walkHash().includes('light=morning'));
    seekPlanetTrip(r,0);moonBrake(r);
    assert.equal(r.flight.ortho,1);advanceWalk(r,.36);assert.equal(r.flight.ortho,0);
    assert(!r.flight.chart);
    location.hash='';applyLink();
    console.log('Mars and Proxima b descents, shared views, landings, globe lighting and orbital returns passed.');
  }
  {
    const prime=t=>keepSurfaceTile(t,unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const t of [...marsWindows,jezeroBasin,jezeroTiles[0]])prime(t);
    const p=groundFrame(18.44462715,77.45088572,marsDatum);

    const old=[W,H,still],picker=$('#walk-picker');
    picker.showModal=()=>picker.open=true;picker.close=()=>picker.open=false;
    W=1280;H=720;still=false;
    $('#walk-pick').onclick();$('#walk-fly').onclick();$('#land-jezero').onclick();
    const s=visit.walk,f=s.flight;
    assert.equal(f?.show,'descent','Fly in starts above Mars');
    assert(f.height>1e7&&s.solar?.daylight===1&&f.approach.lock);
    assert.equal(f.chart,0,'the guided flight opens with orbital lighting');
    assert(Math.abs(walkCamera(s,W,H).forward[1]+1)<1e-7);
    const start=expeditionPoint(s);
    let last=Infinity,closest=Infinity,hash;
    for(const at of [0,5,9,10.25,11.5,12.7,13.15,14,15,16,17.6,19,20.2]){
      seekPlanetTrip(s,at);
      const pos=expeditionPoint(s),distance=moonLeg(start,pos).angle*marsDatum;
      assert(f.height<=last+.000001);last=f.height;
      if(at===11.5)assert(distance>200,'approach across actual surveyed ground');
      if(at>=13.15){
        const o=s.spots[0],r=hypot(o.x-s.x,o.z-s.z);
        assert(r<=closest+.001&&r>5.9,'close on Perseverance without reaching the vehicle');closest=r;
        for(const [w,h] of [[1280,720],[320,568],[568,320]]){
          const c=walkCamera(s,w,h);
          for(const v of [-1.8,1.8])for(const height of [0,2.1]){
            const p=c.project([o.x+v,walkFloor(s.mesh,o.x,o.z)+height,o.z]);
            assert(p.depth>0&&p.x>w*.05&&p.x<w*.95&&p.y>h*.19&&p.y<h*.77,'keep the rover in frame throughout the approach');
          }
        }
      }
      if(at===14)hash=walkHash();
    }
    assert(abs(closest-5.92)<.01);
    const goal=expeditionPoint(s);
    location.hash='#visit=mars&phase='+visit.time+hash;applyLink();
    const linked=visit.walk;
    assert(linked.flight.paused&&linked.flight.approach.lock);
    seekPlanetTrip(s,14);
    assert(moonLeg(expeditionPoint(s),expeditionPoint(linked)).angle*marsDatum<.01,'restore at the same point on the approach');
    assert(abs(s.yaw-linked.yaw)<.00001&&abs(s.tilt-linked.tilt)<.00001);
    moonPause(linked);advanceWalk(linked,9);
    assert(!linked.flight&&moonLeg(goal,expeditionPoint(linked)).angle*marsDatum<.02);
    assert.equal(linked.planet.sol,13);
    assert.equal(linked.light,3);
    endWalk();
    $('#walk-pick').onclick();$('#walk-fly').onclick();$('#land-proxima-b').onclick();
    assert.equal(visit.walk.flight.show,'descent');assert(visit.walk.flight.height>2e7);
    finishDescent(visit.walk);assert(!visit.walk.flight);
    endWalk();$('#walk-now').onclick();[W,H,still]=old;
  }
  {
    const cold=query=>earlyMarsTiles(new URLSearchParams(query)).join(',');
    for(const q of ['visit=phobos-transit','visit=mars&transit=phobos','near=mars&transit=phobos&walk=2,3,0,0,1,0,0']){
      assert.equal(cold(q),'jezero-4,jezero-rings-4');
      assert.equal(cold(q+'&layers=0111'),'');
    }
    assert.equal(cold('visit=three-forks&tube=10'),'jezero-7,jezero-rings-7');
    assert.equal(cold('visit=three-forks&at=18,77&walk=0,0,0,0,1,0,0'),'');
  }
  {
    const pair=[jezeroBasin,marsWindows[0]],whole=pair.map(t=>unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t));
    for(const id of [4,7]){
      const key='jezero-rings-'+id,file=surfaceFiles[key],rings=decodeApproach(file.data,key),tile=jezeroTiles[id];
      file.check(readMoonRegion(file.data,approachWindows[key].samples,1,1));
      assert.throws(()=>decodeApproach(file.data,'jezero-rings-'+(id===4?7:4)),'reject another site');
      assert.throws(()=>decodeApproach(file.data.subarray(0,file.data.length-1400),key),'reject short tone patch');
      for(const [i,grid] of [rings.basin,rings.coarse].entries()){
        for(let j=0;j<grid.length;j++)if(grid[j]!==-32767)assert.equal(grid[j],whole[i][j]);
      }
      assert(rings.patch.data.every((v,i)=>v===tonePatches.get(id)[i]),'full field agrees with every 1 m brightness sample');
      const points=id===4?[marsLanding(new URLSearchParams('sol=396'),'mars').origin]:
        depotSamples.map((_,i)=>{const q=depotSite(i);return groundFrame(q.lat,q.lon,marsDatum)});
      surfaceRegions.clear();
      keepSurfaceTile(tile,unpackPlanetHeight(surfaceFiles[surfaceFile(tile)].data,tile));
      for(const p of points){
        const a=jezeroPixel(p),{left,top}=rings.patch.cell;
        assert(abs(a.x-left-64)<38&&abs(a.z-top-64)<38);
        const local=marsGround(p,rings);
        pair.forEach((t,i)=>keepSurfaceTile(t,whole[i]));
        const global=marsGround(p);
        assert(local.approach&&!global.approach);
        for(const [x,z] of [[0,0],[44,-28],[-68,4]]){
          const mesh=g=>fieldMesh(g,34,.25,14,x,z,null);
          const v=mesh(local).verts,w=mesh(global).verts;
          assert(v.every((n,k)=>n===w[k]),'same ground and normals around each observing position');
          assert.deepEqual(local.survey(x,z),global.survey(x,z));
        }
        if(id===7)for(const q of depotSamples){
          const [x,z]=surfaceXZ(p,q);
          assert.deepEqual(local.survey(x,z),global.survey(x,z),'tube height from any arrival');
        }
        pair.forEach(t=>surfaceRegions.delete(surfaceFile(t)));
      }
    }
    surfaceRegions.clear();
    console.log('Full and compact grids agree at the transit site and all ten sample tubes.');
  }
  {
    listeners.motion({matches:false});
    for(const outside of [false,true]){
      location.hash='#visit=change-4&view=surface&start=ground&walk=16,19,0,-1.49,1,0,0'+(outside?'&camera=suit&pose=0,0,1':'');applyLink();
      const s=visit.walk;
      let steps=0;
      function checkSole(print,boot){
        assert(hypot(print.x-boot[0],print.z-boot[1])<1e-5,'print centered on actual sole');
        assert(hypot(boot[2],boot[3])>.91,'stamp the supporting boot only');
        assert(abs(shortAngle(print.yaw-Math.atan2(boot[3],boot[2])))<1e-4,'tread follows the boot angle');
      }
      for(let i=0;i<182;i++){
        const sign=s.foot,n=s.prints.length;
        walkStep(s,1/(i%4===0?30:60),0,1,i>=61&&i<119);
        if(s.prints.length>n){
          steps++;checkSole(s.prints.at(-1),suitFootContact(suitTransforms(s))[sign===1?1:0]);
        }
      }
      assert(steps>=9&&steps<=13,'steps continue smoothly through changes of speed');
      const n=s.prints.length;
      assert(walkJump(s));for(let i=0;i<100;i++)walkStep(s,1/60,0,0);
      assert(s.air>0&&s.prints.length===n,'no impressions while airborne');
      for(let i=0;i<60;i++)walkStep(s,1/60,0,0);
      assert(!s.air&&s.prints.length===n+2,'land with two feet');
      const pair=suitFootContact(suitTransforms(s));
      checkSole(s.prints.at(-2),pair[0]);checkSole(s.prints.at(-1),pair[1]);
      endWalk();
    }
    console.log('Both cameras stamp the planted sole. Jumps leave a matched pair at touchdown.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=change-4&view=surface&start=ground&walk=16,19,0,-1.49,1,0,0&camera=suit&pose=0,0,1';applyLink();
    const s=visit.walk;
    assert(!s.dust,'no particle allocation before contact');
    walkJump(s);
    for(let i=0;i<150&&(s.air||s.vy);i++){
      assert(!s.dust,'no spurts in midair');
      walkStep(s,1/60,0,0);
    }
    assert(s.dust?.count>100&&s.dust.count<=grainLimit,'soft landing spray');
    const a=s.dust.points.slice(),n=s.dust.count;
    for(const gravity of [1.62,3.71,9.81]){
      s.dust.points.set(a);s.dust.count=n;
      const planet=s.planet;
      if(gravity>2)s.planet={gravity,origin:s.world?.origin};
      const dt=.01;settleDust(s,dt);
      const v=s.dust.points;
      assert.equal(n,s.dust.count);
      for(let i=0;i<n*12;i+=12){
        assert(abs(v[i]-a[i]-dt*a[i+3])<.00001,'horizontal velocity');
        assert(abs(v[i+1]-a[i+1]-dt*(a[i+4]-.5*dt*gravity))<.00001,'height under local gravity');
        assert(abs(v[i+4]-a[i+4]+dt*gravity)<.00001,'vertical velocity');
      }
      for(let j=0;j<220&&s.dust.count;j++){
        settleDust(s,.02);
        for(let i=0;i<s.dust.count*12;i+=12)assert(v[i+1]>=walkFloor(s.mesh,v[i],v[i+2])-.0001,'no visible grains under the ground');
      }
      assert(!s.dust.count,'all grains settle');s.planet=planet;
    }
    for(let i=0;i<240;i++){
      walkStep(s,.022,0,1,true);settleDust(s,.022);
      assert(s.dust.count<=grainLimit);
    }
    assert(s.dust.count>5);
    const points=s.dust.points;assert(points.every(Number.isFinite));
    listeners.motion({matches:true});settleDust(s,.01);
    assert(!s.dust.count,'respect reduced motion');
    for(let i=0;i<64;i++)walkStep(s,1/60,1,0);
    assert(!s.dust.count);
    endWalk();listeners.motion({matches:false});
    console.log('Bounded grains follow local gravity, collide with terrain and respect reduced motion.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=change-4&view=surface&walk=12.23,4.54,-0.682,-0.152,1,0,1&camera=suit&pose=2.036,-0.25,1&rover=12.12,-.965,2.539,0';
    applyLink();
    const s=visit.walk;
    const before=suitTransforms(s),boots=suitFootContact(before),y=before.visor[1];
    walkJump(s);for(let i=0;i<150&&(s.air||s.vy);i++)advanceWalk(s,1/60);
    let depth=0,peak=0,last=y;
    for(let i=1;i<=45;i++){
      advanceWalk(s,1/60);const pose=suitTransforms(s),anchor=pose.visor[1];
      assert(abs(last-anchor)<.042,'weight follows through without stepping the visor down');
      if(y-anchor>depth){depth=y-anchor;peak=i}
      last=anchor;
      const contact=suitFootContact(pose);
      for(let j=0;j<2;j++)assert(hypot(boots[j][0]-contact[j][0],boots[j][1]-contact[j][1])<.0001,'keep both boots fixed as the knees bend');
    }
    assert(depth>.098&&depth<.19&&peak>=6&&peak<=11,'a brief knee bend absorbs the landing');
    assert(abs(y-last)<.00001&&!s.touchdown,'settle back to standing without extra frames');
    walkJump(s);for(let i=0;i<145&&(s.air||s.vy);i++)advanceWalk(s,1/60);
    advanceWalk(s,.07);assert(s.touchdown?.bend>0);
    listeners.motion({matches:true});advanceWalk(s,.04);
    assert(!s.touchdown&&abs(suitTransforms(s).visor[1]-y)<.0001);
    listeners.motion({matches:false});endWalk();
    console.log('Landing response flexes the knees with a fixed contact pair and no residual motion.');
  }
  {
    const pts=new Float32Array([0,0,-1,0,.3,0,.044,.75,1,.75,.62,-2]);
    const s={dust:{count:1,points:pts},exterior:{}},cam={eye:[0,0,0],right:[1,0,0],up:[0,1,0],forward:[0,0,-1]};
    const color=new Uint8ClampedArray(4096),z=new Float32Array(1024).fill(2);
    const raster=()=>dustPixels(s,cam,color,z,32,32,115,()=>.72);
    raster();assert(color.every(k=>k===0),'the near leg blocks the dust');
    z.fill(.32);raster();
    assert(color.some(k=>k>32),'lit dust stands out above the surface');
    const center=(16+16*32)*4;
    assert(color[center]>color[center+1]&&color[center+1]>color[center+2],'use local soil color');
    pts[2]=.1;color.fill(0);raster();
    assert(!color.some(k=>k),'no scattering behind the camera');
  }
  {
    const tiles=query=>earlyMarsTiles(new URLSearchParams('visit=jezero&descent=1'+query)).join();
    for(const q of ['','&phase=0.448','&t=0','&t=3.5&play=0']){
      assert.equal(tiles(q),'jezero-rings-flight,mola1-world','start the flight with orbital relief and the landing patch');
    }
    for(const q of ['&t=12','&reverse=1','&camera=mast','&tube=3','&sortie=1','&agl=2,0','&sol=320','&layers=0111','&m31=1','&walk=0,0,0,0,1,0,0']){
      assert(!tiles(q).includes('mola1-world'),'keep ground pages and restored views isolated from orbital hints');
    }
    assert.equal(earlyMarsTiles(new URLSearchParams('visit=jezero')).join(),'jezero-rings-flight');
  }
  {
    const key='jezero-rings-flight',file=surfaceFiles[key];
    const grids=[jezeroBasin,marsWindows[0],jezeroTiles[0]];
    const ring=decodeApproach(file.data,key);
    const full=t=>unpackPlanetHeight(surfaceFiles[surfaceFile(t)].data,t);
    const values=grids.map(full);
    file.check(readMoonRegion(file.data,238040,1,1));
    assert.throws(()=>decodeApproach(file.data.subarray(0,198000),key));
    assert.throws(()=>decodeApproach(file.data,'jezero-rings'));
    for(const [i,data] of [ring.basin,ring.coarse,ring.fine].entries()){
      assert.equal(data.length,values[i].length);
      for(let j=0;j<data.length;j++)if(data[j]!==-32767)assert.equal(data[j],values[i][j]);
    }
    assert(ring.patch.data.every((v,i)=>v===toneCenter[i]));
    surfaceRegions.clear();
    const url=new URLSearchParams('visit=jezero&descent=1&phase=.448');
    const p=marsLanding(url,'jezero');
    const clean=marsGround(p.home,ring);
    keepSurfaceTile(marsPreview,full(marsPreview));
    const view=expeditionModel(p,url,ring);
    assert.equal(view.ground.survey(view.x,view.z).spacing,1);
    assert(!surfaceRegions.has('jezero-0'),'a flight subset never masquerades as a full tile');
    const old=visit.walk;visit.walk=view;
    startDescent(view,url);
    finishDescent(view);
    assert(!view.flight&&view.ground.approach,'the landing can finish while the regional download is pending');
    assert.equal(view.planet.origin,view.planet.home,'keep the original reference frame through touchdown');
    assert.equal(view.ground.survey(view.x,view.z).spacing,1);
    visit.walk=old;
    for(const [i,t] of grids.entries())keepSurfaceTile(t,values[i]);
    const complete=marsGround(p.home,ring);
    assert(!complete.approach);
    for(const [x,z] of [[view.mesh.ox,view.mesh.oz],[0,0],[24,-28],[-56,52]]){
      const mesh=g=>fieldMesh(g,34,.25,14,x,z,null);
      const a=mesh(view.ground),b=mesh(complete);
      assert(a.verts.every((n,i)=>n===b.verts[i]),'no horizon jump or changed surface normal on instant touchdown at '+[x,z]);
      assert.deepEqual(clean.survey(x,z),complete.survey(x,z));
    }
    surfaceRegions.clear();
    console.log('Jezero instant touchdown, sparse one-meter coverage and orbital context passed.');
  }
  {
    const tiles=q=>earlyMarsTiles(new URLSearchParams('visit='+q)).join();
    for(const id of ['jezero','perseverance','jezero&start=ground','jezero&camera=mast','jezero&camera=suit&wave=hold'])
      assert.equal(tiles(id),'jezero-rings-flight','open the original one-meter surface without fetching an entire square kilometer');
    assert.equal(tiles('jezero&sortie=1'),'jezero-0,jezero-rings');
    assert.equal(tiles('jezero&descent=1&t=12'),'jezero-0,jezero-rings');
    assert.equal(tiles('jezero&sol=42'),'jezero-basin,meg128-jezero');
  }
  {
    const grid=navDecode(navFiles.points.field);
    navFiles.points.check(grid);
    assert.equal(grid.length,928*288*3);
    assert.throws(()=>navDecode(navFiles.points.field.subarray(0,1200)));
    const a=navPoint(grid,123896),b=navPoint(grid,124081);
    assert.deepEqual(a,[1.028,.094,4.339]);
    assert.deepEqual(b,[-1.427,.08,3.989]);
    assert.equal(navPoint(grid,0),null);
    for(const id of [-1,1.23,9100000,Infinity,NaN])assert.equal(navPoint(grid,id),null);
    assert(Math.abs(navGap(a,b)-Math.hypot(2.455,.014,.350))<.000001);
    assert(Math.abs(navGap(navOrigin,a)-3.817)<.001);
    let count=0;
    for(let k=0;k<navCells;k++){
      const p=navPoint(grid,k);
      if(!p)continue;
      const d=navGap(navOrigin,p);
      assert(d>=1.799&&d<16.001);
      count++;
    }
    assert.equal(count,167429);
    const wide=navColors(navFiles.view.field),full=navColors(navFiles.view.field,navFiles.detail.field);
    assert.equal(wide.data.length,1408*512*4);
    assert.equal(full.data.length,2816*1024*4);
    assert.equal(full.data[3],0,'unobserved stays transparent');
    const at=(519*2816+1416)*4;
    assert(full.data[at]>full.data[at+1]&&full.data[at+1]>full.data[at+2]&&full.data[at+3]===255);
    for(const [w,h] of [[1280,720],[320,568],[844,390]]){
      const cam=navFrame(navOrigin,184*RAD,-28*RAD,1,w,h);
      const pt=navProject(cam,navPhotoRay(1635,519),true);
      assert(pt.depth>0&&Math.abs(pt.x-w/2)<6&&Math.abs(pt.y-h/2)<3);
      const uv=navRayCell(navPixelRay(cam,pt.x,pt.y));
      assert(Math.abs(uv[0]-1635)<.00001&&Math.abs(uv[1]-519)<.00001);
      assert.equal(navPick(grid,uv),123969);
    }
    assert.equal(navPick(grid,[-100,40]),null);
    assert.equal(navPick(grid,[520,18]),null);
    console.log('Navcam archive, source masks, stereo ranges, ray projection and point picking passed.');
  }
  {
    const grid=navDecode(navFiles.points.field);
    const cloud=navCloud(grid);
    const n=navSetup(new URLSearchParams('navcam=photo&pins=123896,124081'),1280,720);
    n.grid=grid;n.cloud=cloud;
    assert.equal(n.mode,'photo');
    assert.equal(navMeasure(n),'2.48 m');
    const photo=navLens(n,1280,720);
    const bearing=navRayCell(navPixelRay(photo,640,360));
    assert(bearing[0]>1100&&bearing[0]<2250&&bearing[1]>300);
    navChange(n,'stereo',true);
    const cam=navLens(n,1280,720);
    assert(navGap(cam.eye,navOrigin)>1&&cam.tilt<-.5);
    const center=navProject(cam,n.orbit.target);
    assert(Math.abs(center.x-640)<1e-4&&Math.abs(center.y-360)<1e-4);
    for(const id of [123896,124081]){
      const ink=navMark(n,cam,id);
      const point=navCloudHit(cam,cloud,ink.x,ink.y);
      assert(point!==null&&navGap(navPoint(grid,point),navPoint(grid,id))<.08);
    }
    const share=navShare(n),restored=navSetup(new URLSearchParams(share),1280,720);
    restored.grid=grid;restored.cloud=cloud;navRestore(restored);
    assert.equal(restored.mode,'stereo');assert.equal(navMeasure(restored),navMeasure(n));
    assert(navGap(navLens(restored,1280,720).eye,cam.eye)<.005);
    const colors=navColors(navFiles.view.field);
    for(const [lens,points] of [[photo,null],[cam,cloud]]){
      const view=navSoftware(lens,colors,points,260,150);
      assert.equal(view.length,260*150*4);
      assert(view.filter((v,i)=>i%4===0&&v>60).length>2800,'a visible photo and cloud without WebGL');
    }
    navChange(n,'compare',true);assert.equal(n.mode,'compare');
    const again=navLens(n,1280,720);
    assert.deepEqual(again.eye,photo.eye);assert.deepEqual(again.forward,photo.forward);
    const broken=navSetup(new URLSearchParams('navcam=oops&pins=__proto__,89739&aim=0,NaN,Infinity&split=-90'),320,568);
    assert.equal(broken.mode,'photo');assert.equal(broken.pins.length,0);
    assert(navLens(broken,320,568).forward.every(Number.isFinite));
    assert(broken.split>0&&broken.split<1);
    console.log('Stereo cloud, two-point ruler, shared lens, safe inputs and software view passed.');
  }
  {
    const n=navSetup(new URLSearchParams('navcam=photo&pins=0,0'),1280,720);
    n.grid=navDecode(navFiles.points.field);
    n.cloud=navCloud(n.grid);navRestore(n);
    assert.equal(n.pins.length,0);
    const cam=navLens(n,1280,720);
    const pick=id=>{
      const p=navMark(n,cam,id);
      return navSelect(n,cam,p.x,p.y);
    };
    pick(123896);assert.deepEqual(n.pins,[123896]);
    pick(123896);assert.deepEqual(n.pins,[123896]);
    pick(124081);assert.deepEqual(n.pins,[123896,124081]);
    assert.equal(navMeasure(n),'2.48 m');
    navChange(n,'compare');n.split=.09;
    assert.equal(navLookup(n,cam,640,360),null);
    pick(123896);assert.deepEqual(n.pins,[123896,124081]);
    navChange(n,'stereo',false);
    navAdvance(n,.4);assert(n.transition.time>.3);
    navAdvance(n,.6);assert.equal(n.transition,null);
    const angle=n.orbit.yaw,z=n.orbit.distance;
    navPan(n,18,0,1280,720);
    assert(shortAngle(n.orbit.yaw-angle)>0);
    navZoom(n,1.35,1280,720);assert(n.orbit.distance<z);
    navChange(n,'photo');navPan(n,48,0,1280,720);
    assert(n.yaw>cam.yaw);
    navExample(n,390,844);
    assert.equal(n.pins.length,2);
    assert(navMeasure(n));
    for(const [w,h] of [[390,844],[320,568],[844,390],[1280,720]]){
      navExample(n,w,h);
      const c=navLens(n,w,h);
      for(const id of n.pins){
        const m=navMark(n,c,id);
        assert(m.x>w*.06&&m.x<w*.94&&m.y>h*.22&&m.y<h*.78,'the example fits '+w+' x '+h);
        assert.equal(navLookup(n,c,m.x,m.y),id);
      }
    }
    console.log('Navcam crosshair, share, split, orbit and small-screen example passed.');
  }
  {
    for(const path of ['visit=navcam','visit=jezero&navcam=photo',
        'near=mars&body=mars&view=surface&at=18.44462715,77.45088572&sol=13&walk=0.01941,5.91997,-0.00328,-0.119,1,0,0&navcam=stereo']){
      assert.equal(earlyLandingScripts(new URLSearchParams(path)).join(),'landings,navcam');
      assert.equal(earlyMarsTiles(new URLSearchParams(path)).join(),'jezero-rings-flight');
    }
    for(const path of ['visit=moon','visit=jezero','visit=phobos-transit','visit=proxima-landing&navcam=photo','near=mars&view=surface&pass=olympus-flight']){
      assert(!earlyLandingScripts(new URLSearchParams(path)).includes('navcam'));
    }
    for(const suffix of ['&at=19,78','&sol=128&at=18,77','&origin=19,78&walk=0,0,1,1,1,1,1']){
      assert.equal(earlyMarsTiles(new URLSearchParams('visit=navcam'+suffix)).join(),'');
    }
    console.log('Direct Navcam and shared measurements select the local site. Other sites stay cold.');
  }
  {
    const grid=navDecode(navFiles.points.field);
    const tint=navElevation(grid);
    assert.equal(tint.length,navCells*4);
    let count=0;
    for(let k=0;k<navCells;k++){
      const p=navPoint(grid,k);
      if(p)count++;
      assert.equal(tint[4*k+3],p?255:0);
    }
    assert.equal(count,167429,'zero elevation is a valid observation');
    assert(tint[155274*4]<tint[143265*4],'the second rock is higher in the site frame');
    const n=navSetup(new URLSearchParams('navcam=photo&height=1'),720,480);
    n.grid=grid;navExample(n,720,480);
    assert.equal(navMeasure(n),'0.59 m');assert.equal(navRise(n),'+5 cm');
    assert(navShare(n).includes('&height=1'));
    assert.equal(navSetup(new URLSearchParams(navShare(n)),720,480).height,true);
    const c=navLens(n,720,480),colors=navColors(navFiles.view.field);
    const alt=navSoftware(c,colors,null,180,120,tint);
    const flat=navSoftware(c,colors,null,180,120);
    assert(alt.some((a,i)=>abs(a-flat[i])>60));
    navChange(n,'compare',true);n.split=.37;
    const cross=navAimX(n,720);
    assert(cross<n.split*720&&cross>0);
    assert.equal(navLookup(n,c,371,241),null);
    navChange(n,'stereo',true);
    const lens=navLens(n,720,480);
    const cloud=navCloud(grid);
    const colored=navSoftware(lens,colors,cloud,180,120,tint);
    const dots=navSoftware(lens,colors,cloud,180,120);
    assert(colored.some((a,i)=>abs(a-dots[i])>60));
    const back=navSetup(new URLSearchParams('height=bogus&navcam=stereo&pins=0,0&cloud=0,3,13,0,-1.2,3'),720,480);
    back.grid=grid;navRestore(back);assert(!back.height);
    assert(back.orbit.target[2]!==13,'off-survey shared orbit is ignored');
    console.log('Navcam height colors, coverage mask, signed rise and relief fallback passed.');
  }
  {
    const grid=navDecode(navFiles.points.field);
    for(const [w,h] of [[390,844],[1280,720],[568,320]]){
      const n=navSetup(new URLSearchParams('navcam=stereo&aim=240,6,5'),w,h);
      n.grid=grid;navRestore(n,w,h);
      const target=n.orbit.target;
      assert(navSurveyNear(grid,target),'an aim at the sky still orbits a stereo point');
      assert.equal(target[1],Math.round(target[1]*1000)/1000);
      const valid=[];
      for(let k=200;k<navCells;k+=511)if(navPoint(n.grid,k))valid.push(k);
      for(let i=0;i<valid.length;i+=17){
        const a=valid[i],b=valid[valid.length-i-1];
        if(a===b)continue;
        n.pins=[a,b];navOrbit(n,true,w,h);
        const c=navLens(n,w,h);
        for(const id of n.pins){
          const p=navMark(n,c,id);
          assert(p.depth>.08&&p.x>w*.075&&p.x<w*.925&&p.y>h*.17&&p.y<h*.83,
            'the orbit fits both measured points at '+w+' x '+h);
        }
      }
    }
    console.log('Stereo orbit frames the selected pair and avoids blank sky passed.');
  }
  {
    const n=navSetup(new URLSearchParams(),W,H);
    n.grid=navDecode(navFiles.points.field);
    const a=navLens(n,W,H);navDemonstrate(n,false);
    const b=navLens(n,W,H);
    close(a.focal,b.focal,'the example starts on the visible photo',.00001);
    navAdvance(n,.42);
    const m=navLens(n,W,H);
    assert(m.focal>a.focal&&m.focal<max(W*.565,H*.836)*2.42);
    const stop=m.yaw;
    navPan(n,0,10,W,H);assert(!n.demo);
    close(n.yaw,stop,'a real drag takes over at the current bearing',.00001);
    navDemonstrate(n,false);navAdvance(n,1.3);
    assert(!n.demo);assert.equal(navMeasure(n),'0.59 m');
    assert(Math.abs(n.yaw/RAD-133)<1e-6);
    navDemonstrate(n,true);assert(!n.demo);
    console.log('Example zoom, direct interruption and reduced motion passed.');
  }
  {
    const n=navSetup(new URLSearchParams(),W,H);
    n.grid=navDecode(navFiles.points.field);
    navExample(n,W,H);navChange(n,'stereo',true);
    const a=navLens(n,W,H);
    navSpin(n,true);navAdvance(n,.25);
    assert(navGap(a.eye,navLens(n,W,H).eye)>.06);
    assert.equal(navMeasure(n),'0.59 m');
    navPan(n,6,0,W,H);
    const frozen=navLens(n,W,H);navAdvance(n,.5);
    assert(!n.spinning);assert.deepEqual(navLens(n,W,H),frozen);
    navSpin(n,true);navZoom(n,1.2,W,H);
    assert(!n.spinning);
    navSpin(n,true);navChange(n,'photo');
    assert(!n.spinning);navSpin(n,true);assert(!n.spinning);
    console.log('Measured orbit, manual interruption, fixed pair and return to the photo passed.');
  }
  {
    for(const [w,h] of [[320,568],[390,844],[1280,720],[568,320]]){
      const n=navSetup(new URLSearchParams(),w,h);
      n.grid=navDecode(navFiles.points.field);navExample(n,w,h);
      navChange(n,'stereo',true);navOrbit(n,true,w,h);
      let shown=0;
      for(let i=0;i<96;i++){
        n.orbit.yaw=TAU*i/96;
        const c=navLens(n,w,h),p=n.pins.map(k=>navMark(n,c,k));
        const label=navLabel(p[0],p[1],w,h,true);
        if(!label)continue;
        shown++;
        for(const a of p){
          assert(abs(a.x-label.x)>52||abs(a.y-label.y)>26);
          assert(abs(a.x-label.x)>52||abs(a.y-26-label.y)>26);
        }
      }
      assert(shown>=90,'the ruler remains visible around the surveyed pair');
    }
    console.log('Small-screen marker clearance over a full 3D orbit passed.');
  }
  {
    location.hash='';restore();frameAtlas();
    const stops=interstellarStops();
    const at=t=>interstellarCamera(t,stops);
    const first=at(9.5);
    const finish=at(40.5),loc=bZones[0],q=moonFrame(loc.lat,loc.lon);
    const home=worldPosition(proxima);
    const angle=(u,v)=>hypot(...add(u,v,-1));
    close(stops.at(-1).t+stops.at(-1).hold,58,'Interstellar flight duration');
    close(angle(first.back,neighborSolarFrame.n),0,'Heading out of the Milky Way');
    close(angle(first.back,rotateSky(mul(norm(home),-1))),0,'Identical catalog orientation');
    close(first.focal,R*sqrt(3.2*3.2-1),'Leave the atlas on its existing lens');
    close(first.cy,CY,'Leave the atlas on the same projection center');
    close(finish.planetRange/bMetric.radius,bEyeDistance,'Approach reaches entry altitude');
    close(angle(finish.back,q.n),0,'Landing site stays centered in orbit');
    close(angle(finish.right,q.e),0,'Orbital east agrees with descent');
    close(angle(finish.up,mul(q.s,-1)),0,'Orbital north agrees with descent');
    for(const t of [12.8,15.5,20.6,27,32.5,39.2,40.5]){
      const left=at(t-1e-7),right=at(t+1e-7);
      assert(angle(left.eye,right.eye)<left.starRange*1e-5,'Continuous camera position at '+t);
      assert(angle(left.back,right.back)<1e-5,'Continuous heading at '+t);
      assert(abs(left.focal-right.focal)<.002,'Continuous lens at '+t);
    }
    let minimum=Infinity,sun=Infinity;
    for(let i=950;i<=4050;i++){
      const c=at(i*.01);
      minimum=min(minimum,c.starRange/bMetric.star);
      sun=min(sun,hypot(...add(mul(c.eye,AU),neighborSolarFrame.n,-proxima.ly)));
      assert(c.planetRange>=bMetric.radius*(bEyeDistance-1e-7),'Remain above entry');
      assert(abs(dot(c.right,c.up))+abs(dot(c.back,c.right))+abs(dot(c.back,c.up))<1e-9,'Orthonormal flyby camera');
    }
    assert(minimum>2&&minimum<4,'Skim the dwarf without penetrating the photosphere');
    assert(sun>.01&&sun<.13,'Pass the Sun without crossing it');
    assert(neighborStars()[0].mag<1&&neighborStars()[0].mag>0,'Solar magnitude at Proxima');
    console.log('Interstellar flyby, atlas lens and landing continuity verified.');
  }
  {
    location.hash='#flight=proxima&t=26';applyLink();frameAtlas();
    assert(journey.active&&journey.paused&&journey.route==='proxima'&&!visit.walk);
    assert.equal(journey.time,26);
    for(const t of [15,30,39.2,40.5,47,56.2,57.5,49,8,56.5]){
      paintJourney(t);
      const s=visit.walk;
      assert.equal(!!s,t>=40.5,'Walk state follows the flight clock');
      if(!s)continue;
      const f=s.flight;
      assert.equal(s.planet.id,'proxima-b');
      close(f.time,min(t-40.5,f.seconds),'Shared entry clock');
      if(t===40.5){
        const c=walkCamera(s,W,H),flight=interstellarCamera(t,journey.stops,journey.legs);
        close(c.focal,flight.focal,'Shared focal length');
        close(c.h/2+c.offY,flight.cy,'Shared center');
        close(c.w/2+c.offX,flight.cx,'Shared center');
        close(f.height+1.66,(bEyeDistance-1)*bWorldRadius,'No altitude jump');
      }
    }
    endJourney();
    assert(visit.walk&&!visit.walk.flight&&!journey.active,'Finish on foot');
    endWalk();
    location.hash='#flight=proxima&t=48';applyLink();
    const s=visit.walk,h=s.flight.height;
    assert(h>5000&&h<200000);
    endJourney();assert(s.flight.mode==='free'&&!journey.active);
    close(s.flight.height,h,'Take control without losing altitude');
    endWalk();
    location.hash='#flight=proxima&t=10';applyLink();
    endJourney();
    assert(!visit.walk&&!focus&&!journey.active,'Early exit stays in atlas');
    location.hash='';restore();frameAtlas();
    console.log('Proxima flight scrubbing, landing and transfer verified.');
  }
  {
    const q=groundFrame(-10.79949,279.38812,bWorldRadius);
    const s={planet:{id:'proxima-b',origin:q},x:0,z:0,flight:{}};
    for(const r of [4.2,8,28,52,124,225]){
      s.flight.height=(r-1)*bWorldRadius-1.66;
      const p=passFrame(s);
      assert(p.width>0&&p.width*r*r<.08,'Bound the atmospheric width at '+r+' radii');
      const f=48*sqrt(r*r-1);
      const lens={w:154,h:154,forward:[0,-1,0],right:[1,0,0],up:[0,0,-1],focal:f};
      const pixels=orbitPixels(s,lens,154,154);
      for(let x=0;x<154;x++){
        for(const i of [x,154*153+x,x*154,x*154+153])assert.equal(pixels[i*4+3],0,'Transparent orbital crop edge');
      }
      assert.equal(pixels[(154*77+77)*4+3],255);
    }
    console.log('Proxima atmospheric rim remains bounded across the system.');
  }
  {
    location.hash='#flight=proxima&t=38.8';applyLink();
    const c=interstellarCamera(journey.time,journey.stops,journey.legs);
    endJourney();
    const s=visit.walk;
    assert(s?.flight?.mode==='free','Take orbit controls before the automatic descent starts');
    const v=walkCamera(s,W,H),q=expeditionPoint(s);
    close((s.flight.height+bWorldRadius+1.66)/149597870700,c.planetRange,'Keep orbital range');
    close(dot(q.n,c.back),1,'Same hemisphere at takeover');
    close(dot(q.e,c.right),1,'Same roll at takeover');
    close(v.focal,c.focal,'Same orbital lens at takeover');
    close(v.offY+H/2,c.cy,'Same center at takeover');
    endWalk();
    location.hash='';restore();frameAtlas();
    const map=passTexture();
    for(const y of [-.1,.291,.9,1.3])for(const x of [.58,1.004]){
      close(passTexel(map,x,y,0),passTexel(map,x-3,y+2,0),'Both weather axes wrap in software',1e-7);
    }
    console.log('Early orbital takeover and periodic weather sampling verified.');
  }
  {
    for(const [lat,lon] of [[4.33563,297.25876],[67.17633,137.67303],[-62.23,26.01],[88.1,359.999],[-89.994,180.03],[0,75]]){
      location.hash='#flight=proxima&t=39.2&at='+[lat,lon];applyLink();frameAtlas();
      const q=moonFrame(lat,lon),cameraAt=t=>interstellarCamera(t,journey.stops,journey.legs);
      const orbit=cameraAt(39.2);
      close(dot(orbit.back,q.n),1,'Chosen landing site is centered');
      close(dot(orbit.right,q.e),1,'The selected longitude fixes orbital east');
      for(let i=0;i<12;i++){
        const current=cameraAt(34.3+i*.42);
        const p=flightLandingHit(current,current.cx,current.cy);
        close(dot(moonFrame(p.lat,p.lon).n,current.back),1,'Projected disk and selection agree');
      }
      paintJourney(40.5);
      const s=visit.walk;
      close(dot(expeditionPoint(s).n,q.n),1,'Selected coordinates survive renderer handoff');
      paintJourney(57);endJourney();
      assert(!s.flight&&visit.walk===s);
      close(dot(expeditionPoint(s).n,q.n),1,'Stay at the chosen site after touchdown');
      endWalk();
    }
    location.hash='#flight=proxima&t=37.5&zone=night';applyLink();
    assert.equal(journey.legs.zone.id,'night');
    openFlightChart();
    advanceJourney(1);
    assert(journey.chart&&journey.paused);
    aimFlightChart(bZones[1]);advanceJourney(1);
    close(journey.chart.point.lon,bZones[1].lon,'Preset camera longitude');
    closeFlightChart(false);advanceJourney(1);
    assert.equal(journey.legs.zone.id,'night');
    assert.equal(journey.time,37.5);
    assert(!journey.chart&&journey.paused);
    openFlightChart();advanceJourney(1);
    aimFlightChart(bZones[1]);closeFlightChart(true);advanceJourney(1);
    assert.equal(journey.legs.zone.id,'day','Confirm the requested site while still rotating');
    assert(!journey.chart&&!journey.paused);
    paintJourney(47);
    close(expeditionPoint(visit.walk).lat,bZones[1].lat,'Day-side approach latitude');
    paintJourney(14);paintJourney(41);
    close(expeditionPoint(visit.walk).lat,bZones[1].lat,'Preserve the destination across backward seeks');
    endJourney();endWalk();
    location.hash='#flight=proxima&choose=1&at=95,-1';applyLink();
    assert(journey.chart&&journey.legs.zone===bZones[0],'Invalid coordinates fall back to Twilight ridge');
    location.hash='#visit=earth';applyLink();
    assert(!journey.active&&!journey.chart&&!visit.walk&&$('#flight-chart').hidden);
    location.hash='';restore();frameAtlas();
    console.log('Projected landing selection, confirmation, cancellation, seeking and polar sites passed.');
  }
  {
    const plan=s=>earlyLandingScripts(new URLSearchParams(s)).join(',');
    for(const s of ['flight=mars','flight=mars&t=38','flight=mars&play=0']){
      assert.equal(plan(s),'landings,mars-flight');
    }
    for(const s of ['flight=mars&layers=0111','flight=mars&id=3','flight=mars&visit=moon','flight=mars&v=3']){
      assert(!plan(s).includes('mars-flight'));
    }
    for(const s of ['flight=proxima','flight=proxima&choose=1','flight=proxima&t=48&at=-1,70']){
      assert.equal(plan(s),'landings,interstellar','Prioritize only the interstellar camera and ground');
    }
    for(const s of ['flight=proxima&layers=0111','flight=proxima&id=3','flight=proxima&visit=moon','flight=proxima&v=3','flight=jupiter','flight=none']){
      assert(!plan(s).includes('interstellar'));
    }
    location.hash='#flight=proxima&choose=1';
    atlasStarted=false;launchLocalVisit();
    assert(atlasStarted&&journey.chart,'Start before the M31 survey');
    let runs=0;
    const saved=surveys.deferred;
    surveys.deferred=()=>runs++;
    closeFlightChart(false);advanceJourney(1);
    paintJourney(42);
    assert(visit.walk);
    paintJourney(16);
    assert.equal(runs,0,'Hold optional catalogs through descent and reverse');
    endJourney();
    assert.equal(runs,1,'Release the catalog queue on exit');
    surveys.deferred=saved;
    location.hash='';restore();frameAtlas();
    console.log('Prioritized interstellar loading and survey release passed.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#visit=proxima-landing&zone=night&start=ground';applyLink();
    const s=visit.walk,p=s.planet;
    assert(auroraStrength(s)>.96,'Visible above the Polar ice horizon');
    const initial=p.lights.time;
    advanceLights(s,.15);
    assert(p.lights.time>initial,'Night sky moves');
    walkClock(s);
    assert(p.lights.paused&&!p.flare,'Light control pauses the imagined sky on the dark side');
    const stopped=p.lights.time;
    advanceLights(s,.15);
    assert.equal(p.lights.time,stopped);
    const link=walkHash();
    assert(link.includes('aurora='),'Preserve a paused aurora in a shared link');
    endWalk();location.hash='#visit=proxima-landing&zone=night&start=ground'+link;applyLink();
    const latest=visit.walk;
    assert(latest.planet.lights.paused);
    close(latest.planet.lights.time,stopped,'Restore matching motion phase',.001);
    walkClock(latest);
    advanceLights(latest,.15);
    assert(latest.planet.lights.time>stopped);
    latest.info='photo';
    const snapshot=latest.planet.lights.time;
    advanceLights(latest,.2);
    assert.equal(latest.planet.lights.time,snapshot,'Do not drift while framing a still');
    latest.info='';
    expeditionAir(latest,fieldOrbit);
    assert.equal(auroraStrength(latest),0,'No sky sheet above the orbital globe');
    endWalk();listeners.motion({matches:true});
    location.hash='#visit=proxima-landing&zone=night&start=ground';applyLink();
    const reduced=visit.walk;
    advanceLights(reduced,.2);
    assert.equal(reduced.planet.lights.time,0,'Respect reduced motion');
    endWalk();listeners.motion({matches:false});
    location.hash='#visit=proxima-landing&zone=day&start=ground';applyLink();
    assert.equal(auroraStrength(visit.walk),0);
    walkClock(visit.walk);
    assert(visit.walk.planet.flare,'The dayside control still plays the stellar flare');
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Aurora motion, hold, shared phase, photo freeze and flare selection passed.');
  }
  {
    listeners.motion({matches:false});
    location.hash='#flight=proxima&zone=night&t=53';applyLink();
    const phase=()=>visit.walk.planet.lights.time;
    const first=phase();
    paintJourney(55);
    assert(phase()>first,'Aurora follows the approach timeline');
    paintJourney(13);paintJourney(53);
    close(phase(),first,'Scrub back to a reproducible aurora');
    paintJourney(56.8);
    const closeup=phase();
    paintJourney(58);
    assert(phase()>closeup,'The final camera hold still has a moving sky');
    const touchdown=phase();
    endJourney();
    close(phase(),touchdown,'Manual control keeps the sky phase');
    advanceLights(visit.walk,.2);
    assert(phase()>touchdown,'Sky keeps moving on foot');
    endWalk();
    location.hash='#visit=proxima-landing&zone=night&descent=1&aurora=7.25&t=12';applyLink();
    const s=visit.walk;
    assert(s.planet.lights.paused&&phase()===7.25);
    assert(walkHash().includes('aurora=7.25'),'Preserve a held frame during a shared approach');
    walkClock(s);
    flyDescent(s,12.5,0);
    close(phase(),7.75,'Unfreeze at the same point in the route');
    endWalk();location.hash='';restore();frameAtlas();
    for(const [lon,expected] of [[79,'Day side'],[81,'Twilight'],[101,'Night side']]){
      const q=groundFrame(0,lon,bWorldRadius);
      assert.equal(flightClimate(q),expected);
      assert.equal(bSide(q).split(' · ')[0],expected);
    }
    console.log('Polar landing, approach scrubbing, daylight labels and takeover verified.');
  }
  {
    const shape=decodePhobosRadius(flybyGrid);
    assert.equal(shape.length,720*361);
    for(const n of shape)assert(n>=7990&&n<=13932);
    for(let k=0;k<720;k++){
      assert.equal(shape[k],shape[0]);
      assert.equal(shape[720*360+k],shape[720*360]);
    }
    const terrain=(lat,lon)=>phobosDistance(shape,lon*RAD,lat*RAD);
    close(terrain(1,-49),terrain(1,311),'West longitude on the leading hemisphere');
    close(terrain(-18.5,-180),terrain(-18.5,180),'Antimeridian');
    assert(terrain(1,-49)<terrain(20,-50),'Stickney floor lies below the rim');
    assert.throws(()=>decodePhobosRadius(flybyGrid.subarray(0,18400)));
    assert.throws(()=>decodePhobosRadius(new Uint8Array(flybyGrid.length)));
    const map=phobosContrast(flybyImage);
    assert.equal(map.length,1440*720);
    for(let i=0;i<map.length;i++)if(!flybyImage[i])assert.equal(map[i],128);
    console.log('Phobos radii, mask, poles and Stickney orientation passed.');
  }
  {
    const key='jezero-rings-flight';
    const patch=decodeApproach(surfaceFiles[key].data,key);
    phobosSurvey.radii=decodePhobosRadius(flybyGrid);
    const trial=t=>startJourney('mars',new URLSearchParams({flight:'mars',t}),patch);
    trial(0);frameAtlas();
    assert(journey.active&&journey.paused&&journey.duration===67);
    close(getCam().span,scales[2],'Depart from the Milky Way');
    paintJourney(22.399);frameAtlas();
    assert(!visit.walk&&focus===mars);
    const p=getCam(),disk=p.projectWorld(worldPosition(mars));
    paintJourney(22.4);
    const s=visit.walk;
    const start=walkCamera(s,W,H),air=passFrame(s);
    close(start.focal/sqrt(air.k),R*.768,'No apparent jump in Mars radius');
    close(W/2+start.offX,disk.x,'Same x');
    close(H/2+start.offY,disk.y,'Same y');
    const solar=marsFrame(visit.time);
    for(const a of ['right','up','forward']){
      const ray=a==='forward'?mul(p.back,-1):p[a];
      const expected=[dot(ray,solar.east),dot(ray,solar.north),dot(ray,solar.front)];
      const v=start[a],q=air.q,actual=add(add(mul(q.e,v[0]),q.n,v[1]),q.s,v[2]);
      close(dot(actual,expected),1,'Body frame at orbital entry '+a,1e-8);
    }
    let last=null,closest=Infinity;
    for(let m=224;m<=455;m++){
      const t=m/10;paintJourney(t);
      const c=walkCamera(s,W,H);
      if(t===45.5)assert(!s.flight.encounter);
      else{
        const enc=s.flight.encounter;
        closest=min(closest,enc.range);
        assert(enc.range>14&&s.flight.height>=5.3e6,'Stay clear of both surfaces');
        for(const axis of ['forward','up','right'])close(dot(c[axis],c[axis]),1,'Unit camera vector');
        close(dot(c.forward,c.up),0,'Perpendicular camera vectors',1e-8);
        if(t>=28&&t<=37.5){
          const pose=phobosProjection(s,c);
          close(pose.depth,enc.range,'Keep Phobos on the optical axis',1e-6);
        }
      }
      if(last){
        assert(dot(c.forward,last.forward)>.96,'Bound camera rotation at '+t);
        assert(abs(c.focal/last.focal-1)<.045,'No lens cut at '+t);
      }
      last=c;
    }
    assert(closest>26&&closest<40);
    paintJourney(60.3);
    const q=expeditionPoint(s);
    paintJourney(3);assert(!visit.walk);
    paintJourney(60.3);
    close(moonLeg(q,expeditionPoint(visit.walk)).angle,0,'Reproducible rover approach',1e-8);
    paintJourney(67);endJourney();
    assert(visit.walk&&!visit.walk.flight&&visit.walk.planet.sol===13);
    assert(canEnterNavcam(visit.walk),'Rover reachable on foot');
    endWalk();trial(32);
    const height=visit.walk.flight.height;
    const point=expeditionPoint(visit.walk);
    endJourney();
    const free=visit.walk;
    assert.equal(free.flight.mode,'free');
    close(free.flight.height,height,'Manual flyby height');
    close(moonLeg(point,expeditionPoint(free)).angle,0,'Manual flyby ground track',1e-8);
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Milky Way, Mars, Phobos, Jezero and free flight continuity verified.');
  }
  {
    const key='jezero-rings-flight';
    const patch=decodeApproach(surfaceFiles[key].data,key);
    phobosSurvey.radii=decodePhobosRadius(flybyGrid);
    phobosSurvey.brightness=flybyImage;
    phobosSurvey.contrast=phobosContrast(flybyImage);
    startJourney('mars',new URLSearchParams({flight:'mars',t:37.65}),patch);
    const s=visit.walk,c=walkCamera(s,W,H);
    c.satellite=phobosProjection(s,c);
    const w=320,h=round(w*H/W),n=w*h;
    const draw=()=>{
      const p=new Uint8ClampedArray(n*4);
      drawSoftwarePhobos(p,c,w,h);
      return p;
    };
    const a=draw();
    let count=0;
    for(let i=0;i<n;i++)if(a[4*i+3]){
      count++;
      const x=i%w,y=floor(i/w);
      assert(x>0&&y>0&&x<w-1&&y<h-1);
    }
    // Normalize to the angular size of the 11.1 km reference sphere.
    // The parent atlas may still be at a portrait or landscape size.
    const ratio=count/(PI*c.satellite.px**2*w*h/(W*H));
    assert(abs(ratio-1.111)<.01,'Projected silhouette area ratio '+ratio);
    assert.equal(a[(floor(c.satellite.y*h/H)*w+floor(c.satellite.x*w/W))*4+3],255);
    c.satellite.photo=true;
    const b=draw();
    let changed=0;
    for(let i=0;i<n;i++){
      assert.equal(a[4*i+3],b[4*i+3]);
      if(abs(a[4*i]-b[4*i])>9)changed++;
    }
    assert(changed>count*.49,'Image mode is independent of simulated light');
    endJourney();endWalk();location.hash='';restore();frameAtlas();
    console.log('Software Phobos limb and HRSC map mode verified.');
  }
  {
    const key='jezero-rings-flight',patch=decodeApproach(surfaceFiles[key].data,key);
    const visitMars=(t,more='')=>startJourney('mars',new URLSearchParams('flight=mars&t='+t+more),patch);
    visitMars(30.5);
    const s=visit.walk,phase=journey.time;
    const original=walkCamera(s,W,H);
    openPhobosStudy();advanceJourney(1);
    assert(journey.study&&journey.paused);
    for(const [lat,lon] of [[1,-49],[45,179.9],[-89,-181],[0,0],[0,-180],[78,11]]){
      aimPhobos(lat,lon);advanceJourney(1);
      const c=walkCamera(s,W,H),m=phobosProjection(s,c);
      const center=pickPhobos(c,m,m.x,m.y);
      assert(center);
      close(center.lat,lat,'Latitude at crosshair',.00001);
      close(shortAngle((center.lon-lon)*RAD),0,'Longitude at crosshair',.00001);
      close(center.radius,phobosDistance(phobosSurvey.radii,lon*RAD,lat*RAD),'Terrain radius',.00001);
      assert(!pickPhobos(c,m,m.x-2*c.focal,m.y),'Missed rays return no false intersection');
      const side=pickPhobos(c,m,m.x+.065*c.focal,m.y+.03*c.focal);
      const p=side.body,d=add(p,m.eye,-1),a=c.focal/-dot(d,m.back);
      close(dot(d,m.right)*a,.065*c.focal,'Ray round trip x',1e-6);
      close(-dot(d,m.up)*a,.03*c.focal,'Ray round trip y',1e-6);
    }
    aimPhobos(1,-49);advanceJourney(1);
    setPhobosMode('hrsc');zoomPhobos(2);
    advanceJourney(2);
    const hash=phobosStudyHash(journey.study);
    assert(hash.includes('hrsc'));
    assert(phobosProjection(s,walkCamera(s,W,H)).photo);
    closePhobosStudy();advanceJourney(1);
    assert(!journey.study&&journey.paused&&journey.time===phase);
    close(dot(original.forward,walkCamera(s,W,H).forward),1,'Restore original direction');
    endJourney();endWalk();
    visitMars(phase,hash);
    assert(journey.study&&journey.study.mode==='hrsc'&&journey.study.zoom===2,'Restore Phobos camera and image layer');
    setPhobosMode('radius');
    assert(phobosProjection(visit.walk,walkCamera(visit.walk,W,H)).radial);
    endJourney();assert(!journey.study&&$('#phobos-study').hidden);
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Phobos inspection, 3D picking, layers, zoom and exact return passed.');
  }
  {
    const patch=decodeApproach(surfaceFiles['jezero-rings-flight'].data,'jezero-rings-flight');
    const flightAt=t=>{
      startJourney('mars',new URLSearchParams({flight:'mars',t}),patch);
      endJourney();
      return visit.walk;
    };
    const s=flightAt(37.65);
    assert(s.flight.step<=3,'Fine control near Phobos');
    const saved=new URLSearchParams(walkHash().slice(1));
    assert.equal(saved.get('phobos'),'orbit','Free flight bookmarks retain Phobos');
    const original=phobosProjection(s,walkCamera(s,W,H));
    const p=marsLanding(saved,'mars'),copy=expeditionModel(p,saved);
    assert(copy.planet.satellite);
    const projected=phobosProjection(copy,walkCamera(copy,W,H));
    close(original.distance,projected.distance,'Same range after reloading a free flight',1e-6);
    assert(abs(original.depth-projected.depth)<1e-4);
    const h=s.flight.height;
    s.keys.add('e');expeditionFly(s,.05);s.keys.clear();
    assert(s.flight.height>h&&s.flight.height-h<890,'Limited vertical movement near Phobos');
    endWalk();
    const line=flightAt(22.4),f=line.flight;
    const shell=phobosCourse.orbit*1000-marsDatum-1.66;
    f.height=f.riseTo=shell+45500;
    line.keys.add('q');
    for(let i=0;i<300;i++)expeditionFly(line,1/20);
    assert(f.height-shell>=17999&&f.height-shell<18100,'Stop outside Phobos even on a direct approach');
    line.keys.clear();line.keys.add('e');
    for(let i=0;i<14;i++)expeditionFly(line,1/20);
    assert(f.height-shell>18500,'Able to leave the clearance limit');
    line.keys.clear();endWalk();
    const landed=flightAt(67);
    assert(!walkHash().includes('phobos='),'A walk at Jezero has no flyby payload');
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Manual Phobos navigation, clearance and orbital bookmarks verified.');
  }
  {
    const params=visitParams('#visit=phobos');
    assert(earlyLandingFlight(params)&&params.get('phobos')==='1'&&params.get('flight')==='mars');
    assert.equal(params.get('t'),'37.65');
    assert.equal(visitParams('#visit=phobos-transit').get('visit'),'phobos-transit');
    assert.equal(visitParams('#visit=phobos&v=1').get('flight'),null);
    const patch=decodeApproach(surfaceFiles['jezero-rings-flight'].data,'jezero-rings-flight');
    startJourney('mars',params,patch);closePhobosStudy();advanceJourney(1);endJourney();
    const s=visit.walk,c=walkCamera(s,W,H);
    // Keep horizontal field of view independent of the preceding viewport.
    c.focal=c.w*.25;
    const ahead=c.forward,across=c.right;
    const a=1.16;
    c.forward=add(mul(ahead,cos(a)),across,sin(a));
    c.right=add(mul(across,cos(a)),ahead,-sin(a));
    const m=phobosProjection(s,c);
    assert(m&&m.depth<14.5,'Keep a visible limb when Phobos moves off center');
    c.focal=c.w*.86;
    assert(!phobosProjection(s,c),'The same limb is out of frame with a narrow lens');
    c.forward=mul(ahead,-1);c.right=mul(across,-1);
    assert(!phobosProjection(s,c));
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Phobos shortcut and off-axis visibility passed.');
  }
  {
    const site=moonSite(0),a=moonInsetAt(site);
    assert(a&&a.id==='tranquility'&&a.ppd===512);
    const sample=reliefFiles.tranquility,data=decodeMoonInset(a,sample.data);
    sample.check(data);
    assert.equal(data[294*1024+434],-3864);
    const layer={def:a,grid:data,enabled:true};
    const point=(x,y)=>[a.north-(y+.5)/a.ppd,a.west+(x+.5)/a.ppd];
    const epsilon=1e-6;
    for(const y of [182,294,400,639,640,714,840]){
      for(const x of [160,332,434,512,700,793]){
        const p=point(x,y);
        close(moonInsetHeight(layer,...p,0),.5*data[y*1024+x],'Moon laser and stereo height at sample center',epsilon);
      }
    }
    const seam=moonInsetHeight(layer,0,a.west+(512.5/512),0);
    close(seam,(-3614-3609)/4,'A single continuous equator',epsilon);
    close(moonInsetPlane(a).dy,moonRadius*RAD/256,'Two-cell spacing',epsilon);
    const p=[0,0],u=norm([.66,.12,.8]);
    const q=moonInsetPixel(layer,moonInsetShade(layer,u),u,site.lat,site.lon,...site.n,p);
    assert(q===1&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
    assert.equal(moonInsetHeight(layer,a.north,a.west,72),72);
    console.log('Tranquility 512 samples per degree, equator, lighting and units verified.');
  }
  {
    const h=new URLSearchParams('flight=moon&t=0');
    assert(earlyLandingFlight(h),'A Moon journey has its own link');
    assert.deepEqual(earlyLandingScripts(h),['lunar-flight']);
    assert.equal(earlyLunarAsset(h),'apollo-11');
    const launch=(site='apollo-11',t=0)=>startJourney('moon',new URLSearchParams({flight:'moon',site,t}));
    const closeView=(a,b,message)=>close(a,b,message,1e-6);
    launch();
    assert(journey.active&&journey.paused&&journey.duration===62);
    frameAtlas();
    close(getCam().span,scales[2],'Depart the Milky Way');
    paintJourney(36.499);
    frameAtlas();
    const far=getCam(),globe=earthMoonGeometry(far,{size:1});
    assert(!visit.walk&&visit.body==='apollo-11');
    paintJourney(36.5);
    const s=visit.walk,c=walkCamera(s,W,H),a=moonOrbitCamera(s,c);
    const r=1+a.lunarHeight/moonRadius;
    closeView(a.focal/sqrt(r*r-1),globe.m.size,'Keep apparent Moon radius');
    closeView(W/2+a.offX,globe.m.x,'Keep Moon center X');
    closeView(H/2+a.offY,globe.m.y,'Keep Moon center Y');
    const q=s.world.point;
    for(const k of ['right','up','forward']){
      const v=k==='forward'?mul(far.back,-1):far[k];
      const expected=[dot(v,globe.frame.east),dot(v,globe.frame.north),dot(v,globe.frame.front)];
      const w=c[k],actual=add(add(mul(q.e,w[0]),q.n,w[1]),q.s,w[2]);
      closeView(dot(expected,actual),1,'Moon axes at the switch '+k);
    }
    paintJourney(59.7);
    const m=walkCamera(s,W,H);
    paintJourney(5);assert(!visit.walk);
    paintJourney(59.7);
    const alt=walkCamera(visit.walk,W,H);
    closeView(dot(m.forward,alt.forward),1,'Seeking to the surface is deterministic');
    closeView(m.eye[1],alt.eye[1],'Same height after scrub');
    paintJourney(62);endJourney();
    assert(visit.walk&&!visit.walk.flight&&!visit.walk.drop&&!visit.walk.wild);
    assert.equal(visit.walk.site.id,'apollo-11');
    assert(visit.walk.mesh&&visit.walk.spots.length>1,'At the landing hardware');
    endWalk();location.hash='';restore();frameAtlas();
    console.log('Continuous Moon flight from the Milky Way to the surface passed.');
  }
  {
    for(const site of lunarSites){
      const s={site,index:lunarSites.indexOf(site),world:{point:moonFrame(site.lat,site.lon)},flight:{height:580}};
      const file=reliefFiles['nac-'+site.id];
      const samples=readMoonRegion(file.data,768,768,1);
      file.check(samples);
      s.nac=nacFootprint(site,samples);
      const f=readWalkGrid(site),a=s.nac,r=nacView(s);
      let error=0;
      for(let j=-72;j<=72;j+=3)for(let i=-72;i<=72;i+=3){
        const x=(round(a.x)+i-a.x)*a.dx,z=(round(a.z)+j-a.z)*a.step;
        const y=walkHeight(f,x,z);
        const h=a.base+walkCell(a.samples,a.n,a.x+x/a.dx,a.z+z/a.step)*a.unit;
        error=max(error,abs(y-h));
      }
      assert(error<=.03626,site.id+' wider stereo data aligned with the walking grid');
      assert(abs(nacBase(r,18)-walkHeight(f,0,0))<.44);
      assert.equal(nacWeight(r,0,200),0);
      assert.equal(nacWeight(r,720,-2),0);
      const out=[0,0];
      assert(nacPixel(r,r.a.frame.n,0,0,out)===1&&Number.isFinite(out[0]));
      s.flight.height=20000;assert.equal(nacView(s),null);
      s.flight.height=1220;s.world.point=moonFrame(0,0);assert.equal(nacView(s),null);
    }
    console.log('Four extended NAC landing grids match the local survey samples.');
  }
  {
    for(const site of lunarSites){
      startJourney('moon',new URLSearchParams({flight:'moon',site:site.id,t:54.1}));
      const s=visit.walk;
      for(const t of [54.1,54.8,55.2,56.5,57,57.9,58.4,59,60.6]){
        paintJourney(t);
        const {center}=walkShadows(s);
        assert(hypot(center[0],center[2])<28,site.id+' keeps the lander in the shadow map at '+t);
      }
      paintJourney(62);endJourney();endWalk();location.hash='';restore();frameAtlas();
    }
    console.log('Shadows cover the landing hardware on all four approaches.');
  }
  {
    const restoreMotion=still;still=false;
    for(const site of lunarSites){
      for(const time of [36.5,38,46,54,58,60.65]){
        startJourney('moon',new URLSearchParams({flight:'moon',site:site.id,t:time}));
        const s=visit.walk,c=walkCamera(s,W,H),eye=moonOrbitCamera(s,c);
        const point=s.world.point,alt=s.flight.height;
        endJourney();
        assert.equal(s.site.id,site.id);
        if(time<60.65){
          assert(!journey.active&&s.flight.mode==='free'&&!s.flight.paused);
          const a=moonOrbitCamera(s,walkCamera(s,W,H));
          close(dot(eye.forward,a.forward),1,'Unchanged line of sight on takeover',1e-5);
          close(a.focal,eye.focal,'No zoom jump at takeover',1e-5);
          for(let i=0;i<58;i++)moonFly(s,1/60);
          assert(!s.flight.moonAlign&&!s.flight.lunarLens);
          assert(abs(s.flight.offX)+abs(s.flight.offY)<.0001);
          close(s.flight.height,alt,'Altitude lock',1e-6);
          assert(moonLeg(point,s.world.point).length<.002);
          assert(s.zoom>=.24&&s.zoom<=7,'Restorable camera zoom '+s.zoom+' at '+site.id);
        }else assert(!s.flight&&!s.wild&&s.site===site&&walkClear(s,s.x,s.z));
        endWalk();location.hash='';restore();frameAtlas();
      }
    }
    still=restoreMotion;
    console.log('Manual control through orbital entry, descent and touchdown at all four sites passed.');
  }
  {
    for(const [i,site] of lunarSites.entries()){
      const p=moonSite(i),a=moonInsetAt(p);
      assert(a&&a.site===site.id&&a.ppd===512,'HD map inferred from site coordinates');
      const file=reliefFiles[a.id];
      const grid=decodeMoonInset(a,file.data);file.check(grid);
      const q=new Float64Array(2),layer={enabled:true,def:a,grid};
      const mid=moonInsetHeight(layer,p.lat,p.lon,0);
      const delta=mid-walkHeight(readWalkGrid(site),0,0);
      console.log(site.id,'regional minus local (m)',delta.toFixed(1));
      assert(abs(delta)<5);
      assert.equal(moonInsetPixel(layer,moonInsetShade(layer,p.n),p.n,p.lat,p.lon,...p.n,q),1);
      assert(q[0]>0&&q[0]<=255&&Number.isFinite(q[1]));
    }
    console.log('Four native SLDEM2015 landing crops line up with the local NAC data.');
  }
  {
    const old=[W,H,still];still=false;
    for(const [w,h,r] of [[1280,720,2],[390,844,4],[1600,320,1],[844,390,0]]){
      W=w;H=h;level=goal=r;state=baseState();frameAtlas();
      startJourney('earth');
      assert($('#journey-land').hidden);
      const path={...journey};
      const start=path.moon.t;
      const snapshots=[];
      for(const t of [start,start+1.97,path.landing.t+.25]){
        paintJourney(t);frameAtlas();assert(!$('#journey-land').hidden);
        const c=getCam(),m=earthMoonGeometry(c,{size:1}).m;
        snapshots.push([c,m,lunarTransferTime(journey)]);
      }
      endJourney();
      startJourney('moon',new URLSearchParams({t:0}));
      for(const [before,m,t] of snapshots){
        paintJourney(t);frameAtlas();
        const c=getCam(),disk=earthMoonGeometry(c,{size:1}).m;
        for(const k of ['right','back','up'])close(dot(c[k],before[k]),1,'Continue from the Earth route',1e-6);
        for(const k of ['x','y','size'])close(disk[k],m[k],'Same lunar disk '+k,1e-6);
      }
      paintJourney(moonEntryTime);
      const s=visit.walk;
      endJourney();
      for(let i=0;i<65;i++)moonFly(s,1/60);
      assert(s.zoom>=.24&&s.zoom<=7);
      const zoom=s.zoom;
      location.hash='#visit=apollo-11'+walkHash();
      endWalk();restore();frameAtlas();
      assert(visit.walk?.flight);
      close(visit.walk.zoom,zoom,'Orbital zoom after sharing a free glide',.00005);
      endWalk();location.hash='';restore();frameAtlas();
    }
    [W,H,still]=old;frameAtlas();
    console.log('Earth route, landing continuation and free-flight links at four viewports passed.');
  }
  {
    const old=[W,H,still];W=320;H=568;still=false;
    const site=lunarSites[3],a=moonInsetAt(site);
    startJourney('moon',new URLSearchParams({flight:'moon',site:site.id,t:43.25}));
    const s=visit.walk,w=224,h=398;
    s.inset={def:a,enabled:true,grid:decodeMoonInset(a,reliefFiles[a.id].data)};
    function difference(time){
      paintJourney(time);
      const c=walkCamera(s,w,h);
      s.inset.enabled=true;
      const high=moonAirPixels(s,c,w,h);
      s.inset.enabled=false;
      const low=moonAirPixels(s,c,w,h);
      let count=0,delta=0;
      for(let k=0;k<high.length;k+=4)if(high[k+3]&&high[k]!==low[k]){
        count++;delta+=high[k]-low[k];
      }
      return {count,shift:abs(delta)/max(1,count)};
    }
    assert.equal(difference(43.25).count,0,'No dark block at 224 km');
    const near=difference(48.5);
    assert(near.count>1500&&near.shift<4,'Visible fine relief shares the base map exposure');
    paintJourney(54.85);
    const img=walkRaster(s,walkCamera(s,w,h),w,h);
    let steps=0,noise=0;
    for(let j=160;j<=225;j++)for(let i=8;i<216;i++){
      const k=4*(i+j*w);noise+=abs(img[k+4]-img[k]);steps++;
    }
    assert(noise/steps>1&&noise/steps<13,'Subpixel grain is filtered in flight');
    paintJourney(62);endJourney();endWalk();location.hash='';restore();[W,H,still]=old;frameAtlas();
    console.log('Software landing patch boundaries, relief and subpixel soil filtering passed.');
  }
  {
    const saved=[W,H,still];still=false;
    for(const [index,site] of lunarSites.entries()){
      [W,H]=index%2?[390,844]:[1280,720];
      startJourney('moon',new URLSearchParams({flight:'moon',site:site.id,t:62}));endJourney();
      const s=visit.walk;
      s.x+=18.4;s.z+=12.8;s.yaw+=.32;s.tilt=.12;s.zoom=1.4;
      moonFollow(s);walkSun(s,1);
      const c=walkCamera(s,W,H),sun=s.sun.slice();
      liftWalk();
      assert(s.lifting&&s.flight?.mode==='ascent','Return through lunar orbit');
      const a=walkCamera(s,W,H);
      close(a.focal,c.focal,'Launch zoom');
      close(dot(a.forward,c.forward),1,'Launch direction');
      close(dot(s.sun,sun),1,'Launch lighting',1e-5);
      assert(hypot(...add(a.eye,c.eye,-1))<.001,'Start at the current walking position');
      let before=0;
      for(let j=0;j<48;j++){
        advanceWalk(s,.1);
        assert(s.flight.height>=before,'Ascent height increases');
        before=s.flight.height;
      }
      assert(before>1000&&before<200000,'Pass through the middle altitudes');
      moonPause(s);advanceWalk(s,.1);
      assert.equal(before,s.flight.height);
      moonPause(s);
      if(index%2){
        moonBrake(s);
        assert.equal(s.flight.mode,'free');
        assert(!s.lifting);
        for(let k=0;k<30;k++)advanceWalk(s,.05);
        close(s.flight.height,before,'Hold altitude after leaving the ascent');
        assert(walkHash().includes('&glide='));
        endWalk();
      }else{
        for(let k=0;k<88&&visit.walk;k++)advanceWalk(s,.1);
        assert(!visit.walk&&visit.body===site.id);
        frameAtlas();const m=earthMoonGeometry(getCam(),{size:1}).m,view=s.flight.moonChart;
        assert(view&&view.opacity===1,'The last frame matches the orbital map');
        for(const k of ['x','y','size'])close(m[k],view.disk[k],'Same final framing');
      }
      location.hash='';restore();frameAtlas();
    }
    [W,H,still]=saved;
    console.log('Full lunar return, daylight, manual takeover and orbital framing passed.');
  }
  {
    startJourney('moon',new URLSearchParams({flight:'moon',site:'apollo-11',t:62}));endJourney();
    const s=visit.walk,destination=siteById('change-4'),index=lunarSites.indexOf(destination);
    const old=s.nac,asset=$('#inset-'+moonInsetAt(destination).id),previous=asset.dataset;
    asset.dataset={map:destination.id};
    s.inset={automatic:true,enabled:true,def:moonInsetAt(s.site),nac:old};
    moonPlace(s,moonSite(index));
    assert.equal(s.site.id,destination.id);
    liftWalk();
    assert.equal(s.nac.frame.lon,destination.lon);
    assert.equal(s.inset.def.site,destination.id,'Use the new site on the way up');
    assert(s.inset.automatic);
    const manual=s.inset={automatic:false,enabled:false,def:moonInsetAt(lunarSites[0])};
    autoLandingDetail(s);
    assert(s.inset===manual&&!manual.enabled,'Keep explicit terrain choices');
    asset.dataset=previous;
    endWalk();location.hash='';restore();frameAtlas();
  }
  {
    const saved=[W,H,still];still=false;
    for(const [w,h,phase,mag] of [[1280,720,0,1],[390,844,.353,1.6],[320,568,.92,2.9],[844,390,.616,1.08]]){
      location.hash='#visit=moon&phase='+phase+'&mag='+mag;restore();
      W=w;H=h;frameAtlas();updateHud(active());
      assert(typeof centerMoon==='function','Pick a point on the Moon from the orbital view');
      const c=getCam(),{m,frame}=earthMoonGeometry(c,{size:1});
      assert(!centerMoon(m.x+m.size*1.01,m.y),'Do not aim outside the limb');
      for(const [u,v] of [[.1,.57],[-.86,-.3],[.3,-.94],[0,0]]){
        const gaze=getCam(),q=globeRay(gaze,u,v);
        const before=visit.time;
        setVisitPlaying(true);
        assert(centerMoon(m.x+u*m.size,m.y-v*m.size));
        assert(!visit.playing&&anim);
        state=anim.s;stopMove();
        const target=moonAim(getCam());
        close(dot(surfaceNormal(frame,target),q),1,'Centered lunar coordinates',1e-11);
        close(visit.time,before,'Selecting freezes the Moon clock');
        close(visit.mag,mag,'Preserve the requested magnification');
      }
    }
    for(const [lat,lon] of [[-89.99,-179.97],[90,20],[0,0],[12.5,179.9999]]){
      location.hash='#visit=moon&at='+lat+','+lon+'&phase=0.725';restore();frameAtlas();
      close(dot(moonAim().n,moonFrame(lat,lon).n),1,'Direct lunar coordinates',1e-11);
    }
    for(const raw of ['91,30','15,-200','6,NaN','0,','0,1,2','foo']){
      location.hash='#visit=moon&at='+raw+'&descent=1';restore();frameAtlas();
      assert(!visit.loadingWalk&&!visit.walk&&visit.body==='moon','Invalid target stays in orbit');
    }
    location.hash='#visit=moon&layers=0111';restore();frameAtlas();updateHud(active());
    assert(!centerMoon(CX,CY)&&$('#lunar-drop').hidden);
    location.hash='#visit=change-4';restore();frameAtlas();updateHud(active());
    assert(!centerMoon(CX,CY)&&$('#lunar-drop').hidden&&!$('#walk-enter').hidden);
    location.hash='';restore();[W,H,still]=saved;frameAtlas();
    console.log('Lunar surface picking, frozen orbital phase and coordinate links passed.');
  }
  {
    const saved=[W,H,still];still=false;
    let trial=0;
    const sites=[[12.07,-179.91],[-43.31,-11.36],[-89.95,26.2],[90,-89],[0,36.7],[-.1,0],[.683,23.469]];
    for(const [lat,lon] of sites){
      [W,H]=trial++%2?[390,844]:[1280,720];
      const p=moonFrame(lat,lon),phase=.37;
      location.hash='#visit=moon&at='+lat+','+lon+'&phase='+phase+'&mag=1.19';restore();frameAtlas();
      const start=earthMoonGeometry(getCam(),{size:1});
      assert(typeof startMoonDrop==='function','Start a lunar descent at the crosshair');
      startMoonDrop(p);
      const s=visit.walk;
      assert(s&&s.flight?.mode==='descent'&&s.flight.moonChart?.opacity===1);
      for(const k of ['x','y','size'])close(s.flight.moonChart.disk[k],start.m[k],'Transition from the same Moon disk');
      let h=Infinity;
      for(let step=0;step<200&&s.flight;step++){
        const f=s.flight;
        assert(f.height<=h&&f.height>=0&&isFinite(s.zoom)&&isFinite(s.tilt)&&isFinite(s.yaw));
        h=f.height;
        if(step===51){
          moonPause(s);advanceWalk(s,.09);assert.equal(f.height,h);
          moonPause(s);
        }
        advanceWalk(s,.1);
      }
      assert(!s.flight&&visit.walk===s&&s.visited,'On foot after descent');
      assert(moonLeg(s.world.point,p).length<.02,'Land within two centimeters of the selected coordinate in the model');
      const light=dot(surfaceNormal(start.frame,p),start.frame.sun);
      close(s.sun[1],light,'Keep the orbital phase on foot',1e-6);
      assert(hypot(...s.sun)>.9999&&s.mesh,'Ground and sunlight ready');
      if(s.wild)assert(s.world.outside&&!s.obstacles.length&&!s.rover,'No equipment beyond mission sites');
      const c=walkCamera(s,W,H);
      liftWalk();
      assert(s.lifting&&s.flight?.mode==='ascent','Launch away from a named site');
      const a=walkCamera(s,W,H);
      close(dot(a.forward,c.forward),1,'Current direction at liftoff',1e-6);
      assert(hypot(...add(a.eye,c.eye,-1))<.01,'Same camera at liftoff');
      for(let j=0;j<130&&visit.walk;j++)advanceWalk(s,.1);
      assert(!visit.walk&&visit.body==='moon');
      close(dot(moonAim().n,p.n),1,'Return over the visitor',1e-9);
      close(visit.time,phase,'Return with orbital phase');
    }
    location.hash='';restore();[W,H,still]=saved;frameAtlas();
    console.log('Arbitrary lunar descent, rim lighting, landing and ascent passed.');
  }
  {
    const saved=still;still=false;
    location.hash='#visit=moon&at=-43.31,-11.36&descent=1&phase=0.14&t=8.125';
    restore();frameAtlas();
    const first=visit.walk;
    assert(first?.flight?.lunarPass&&first.flight.paused,'A timed coordinate link starts paused');
    const original=first.world.point,h=first.flight.height;
    assert(h>30&&h<200000);
    save();saveTimer();const url=location.hash;
    assert(url.includes('descent=1')&&url.includes('t=8.125'),'Copy the approach');
    restore();frameAtlas();
    let s=visit.walk;
    assert(s&&s!==first&&s.flight.paused);
    close(s.flight.height,h,'Timed approach altitude');
    assert(moonLeg(original,s.world.point).length<.02);
    moonBrake(s);
    assert(s.flight.mode==='free'&&!s.flight.lunarPass&&!s.lifting);
    for(let i=0;i<30;i++)advanceWalk(s,.05);
    close(s.flight.height,h,'Maintain altitude after takeover');
    assert(s.world.nav&&moonLeg(s.world.selected,moonFrame(-43.31,-11.36)).length<.02);
    save();saveTimer();
    assert(location.hash.includes('&glide=')&&!location.hash.includes('&descent=1'));
    restore();frameAtlas();s=visit.walk;
    assert(s.flight&&s.flight.mode==='free'&&s.atlasLanding);
    assert(moonLeg(original,s.world.point).length<.02);
    close(s.flight.height,h,'Saved hover altitude',.00002);
    location.hash=url;restore();frameAtlas();s=visit.walk;
    moonLift(s);assert(!s.flight&&s.wild&&s.mesh,'Immediate touchdown on the selected ground');
    s.lamp=!s.lamp;const lamp=s.lamp;
    const landed=s.world.point;
    walkClock(s);suitStart(s);
    save();saveTimer();restore();frameAtlas();
    const second=visit.walk;
    assert(second?.atlasLanding&&second.wild&&!second.flight&&second.exterior&&second.lamp===lamp,'Recover surface pose and helmet light');
    assert(!second.orbitSun&&second.light===s.light&&moonLeg(landed,second.world.point).length<.02);
    location.hash='#visit=moon&at=17.7,16.3&descent=1';still=true;restore();frameAtlas();
    assert(visit.walk&&!visit.walk.flight,'Reduced motion goes straight to the surface');
    location.hash='#visit=moon&at=52.5,25&descent=1&layers=0111';restore();frameAtlas();
    assert(!visit.walk&&!visit.loadingWalk,'Respect the simulation switch');
    location.hash='';restore();still=saved;frameAtlas();
    console.log('Lunar descent bookmarks, manual control, surface camera and reduced motion passed.');
  }
  {
    const saved=[W,H,still];still=false;
    for(const [w,h] of [[320,568],[360,640],[375,667],[414,741],[390,844],[430,932],[580,611],[740,650],[768,1024],[960,720],[1280,720]]){
      W=w;H=h;location.hash='#visit=moon';restore();frameAtlas();
      const {m}=earthMoonGeometry(getCam(),{size:1});
      const phone=w<=570;
      const top=phone?(h<=740?255:311):clamp(.034*h,19,42)+259;
      const left=phone?w:clamp(.03*w,18,60)+(w<700?290:336);
      const bottom=h-(phone?(h<=740?185:225):170);
      const corner=hypot(max(0,m.x-left),max(0,m.y-top));
      assert(corner>m.size+3&&m.y+m.size<bottom&&m.x+m.size<w-65,'Clear the landing controls at '+w+' × '+h);
    }
    [W,H]=[1280,720];
    for(const d of moonFeatured){
      const def=moonInsetAt(d),asset=$('#inset-'+def.id),savedLayer=asset.dataset;
      asset.dataset={map:def.id};
      location.hash='#visit=moon&at='+d.lat+','+d.lon+'&descent=1&t=6';restore();frameAtlas();
      const s=visit.walk;
      assert(s?.inset?.automatic&&s.inset.def===def,'Load only the local relief for '+d.name);
      moonLift(s);moonCaption(s);
      assert.equal($('#walk-site b').textContent,d.name,'Name the landing region at '+d.name);
      asset.dataset=savedLayer;
    }
    location.hash='';restore();[W,H,still]=saved;frameAtlas();
    console.log('Lunar controls clear the globe and selected crater relief is local.');
  }
  {
    location.hash='#visit=moon';restore();frameAtlas();
    const s={point:moonAim()};
    visit.loadingWalk=s;$('#walk-load').hidden=false;
    walkKey({target:canvas},'escape');
    assert(!visit.loadingWalk&&!visit.walk&&$('#walk-load').hidden&&visit.body==='moon');
    console.log('Escape cancels a pending lunar descent.');
  }
  {
    // The regional grid arrives while we are still using the orbital renderer.
    const saved=still;still=false;
    location.hash='#visit=moon&at=9.0320766,-19.62487522&descent=1&t=4';
    restore();frameAtlas();
    const s=visit.walk,def=moonInsetAt(s.flight.lunarPass.ground.point);
    assert(moonAirspace(s)&&s.wild&&def.id==='copernicus');
    // Revisit an existing walking patch after lifting above the handoff.
    s.flight.time=12;advanceLunarPass(s,0);
    assert(s.mesh&&!moonAirspace(s));
    s.flight.time=4;advanceLunarPass(s,0);
    assert(moonAirspace(s));
    s.inset={def,enabled:true,grid:decodeMoonInset(def,reliefFiles[def.id].data)};
    moonInsetRefresh(s,true);
    s.flight.time=11.44;
    advanceLunarPass(s,0);
    assert(!moonAirspace(s)&&s.mesh);
    const {ox,oz,rings}=s.mesh;
    const errors=[];
    for(const {extent:r} of rings.slice(0,-1)){
      for(const side of [-1,1])for(const k of [-.5,0,.5]){
        const at=d=>walkFloor(s.mesh,ox+k*r,oz+side*(r+d));
        errors.push(abs(at(0)-at(1e-6)));
      }
    }
    assert(max(...errors)<.0001,'Adjacent terrain grids must meet after the in-flight update, gap '+max(...errors)+' m');
    close(s.ground.ref,moonElevation(s.world.origin.lat,s.world.origin.lon),'Use one elevation reference on re-entry');
    location.hash='';restore();still=saved;frameAtlas();
    console.log('High-resolution terrain received in orbit stays continuous on descent.');
  }
  {
    const saved=still;still=false;
    for(const id of [1,2]){
      const site=lunarSites[id],point=moonFrom(moonSite(id),21,-13);
      location.hash='#visit=moon&at='+point.lat+','+point.lon+'&descent=1&start=ground';
      restore();frameAtlas();
      const s=visit.walk;
      assert(!s.wild&&s.index===id&&!s.flight&&s.atlasLanding);
      assert(walkSurveyPoint(s,34,17));
      toggleRover(s);
      if(id===1){driveRover(s,.3,.1,1,false);s.follow=true}
      assert(walkRemote(s));
      save();saveTimer();restore();frameAtlas();
      const q=visit.walk;
      assert(q&&!q.wild&&q.atlasLanding&&walkRemote(q),'Keep the local rover on a coordinate landing');
      assert(q.waypoint?.x===34&&q.waypoint.z===17,'Restore the local waypoint');
      if(id===1){
        assert(q.driving&&q.follow);
        close(q.rover.x,s.rover.x,'Saved Yutu 2 x',.00001);
        close(q.rover.z,s.rover.z,'Saved Yutu 2 z',.00001);
      }else assert(q.portrait);
      assert(moonLeg(point,q.world.point).length<.02);
    }
    location.hash='';restore();still=saved;frameAtlas();
    console.log('Coordinate landings retain rover controls and field waypoints at both Chang’e sites.');
  }
  {
    const saved=still;still=false;
    const d=moonFeatured[1],def=moonInsetAt(d),asset=$('#inset-'+def.id),before=asset.dataset;
    asset.dataset={map:def.id};
    location.hash='#visit=moon&at='+d.lat+','+d.lon+'&descent=1&t=11&hd=0';
    restore();frameAtlas();let s=visit.walk;
    assert(!s.inset,'Honor disabled regional relief');
    s.flight.rate=2;walkClock(s);s.lamp=true;
    save();saveTimer();restore();frameAtlas();
    const q=visit.walk;
    assert(q.flight.paused&&q.flight.rate===2&&!q.inset&&!q.orbitSun&&q.light===s.light&&q.lamp,'A paused approach keeps manual lighting, rate, lamp and HD preference');
    location.hash='#visit=moon&at='+d.lat+','+d.lon+'&descent=1&t=11&hd=copernicus';
    restore();frameAtlas();s=visit.walk;
    assert(s.inset?.def===def&&!s.inset.automatic,'Explicit local relief at a coordinate');
    s.inset.pending=false;s.inset.grid=new Int16Array(def.w*def.h);
    moonToggleInset(s,def);
    save();saveTimer();restore();frameAtlas();
    assert(!visit.walk.inset,'Keep HD off after copying the approach');
    asset.dataset=before;
    location.hash='';restore();still=saved;frameAtlas();
    console.log('Paused descent links keep speed, light, headlamp and terrain choices.');
  }
  {
    const saved=still;still=false;
    location.hash='#visit=earth';restore();frameAtlas();
    openVisit('moon');tick(anim.start+25);updateHud(active());
    assert(!canAimMoon()&&$('#lunar-drop').hidden,'Wait until the lunar transfer is complete');
    tick(anim.start+anim.ms+1);frameAtlas();updateHud(active());
    assert.equal(visitDestination(),pointDescent,'Continue the Earth to Moon route at the crosshair');
    assert.equal($('#inward')['aria-label'],'Descend here');
    const {m,frame}=earthMoonGeometry(getCam(),{size:1}),v=globeRay(getCam(),.18,.49);
    assert(centerMoon(m.x+.18*m.size,m.y-.49*m.size));
    $('#inward').onclick();
    const f=visit.walk?.flight;
    assert(f?.mode==='descent','Start the guided descent while the target is centering');
    close(dot(v,surfaceNormal(frame,f.lunarPass.ground.point)),1,'Use the full tap position');
    endWalk();frameAtlas();
    const q=moonAim();
    $('#lunar-drop').onclick();
    assert(visit.walk&&!visit.walk.flight&&moonLeg(q,visit.walk.world.point).length<.02,'Land here reaches the same point without the flight');
    location.hash='';restore();still=saved;frameAtlas();
    console.log('The Moon shares the primary descent and quick landing controls with Mars.');
  }
  {
    const saved=still;still=false;
    const draw=walkMesh;let builds=0;
    walkMesh=(...args)=>{builds++;return draw(...args)};
    try{
      location.hash='#visit=moon&at=34.6,17.7&descent=1&t=6';restore();frameAtlas();
      const s=visit.walk;
      assert(s&&moonAirspace(s)&&!s.mesh&&!builds,'Do not build the walking grid on the way into orbit');
      moonLift(s);
      assert(!s.flight&&s.mesh&&builds===1,'Skipping to the ground builds the walking mesh exactly once');
    }finally{
      walkMesh=draw;
      location.hash='';restore();still=saved;frameAtlas();
    }
    console.log('Deferred walking mesh and immediate ground landing passed.');
  }
  console.log('Continuous navigation checks passed.');
}
runInContext('(' + checkAtlas.toString() + ')()', context, {filename: 'atlas-checks.js'});

async function checkFlybyTerrain(){
  const sparse=loadApproach,full=loadSurfaceTile;
  const calls=[];
  try{
    loadSurfaceTile=t=>{calls.push(surfaceFile(t));return Promise.resolve()};
    loadApproach=()=>Promise.resolve('arrival');
    assert.equal(await flybyTerrain(),'arrival');
    assert.equal(calls.length,0);
    loadApproach=()=>Promise.reject(Error('Omitted from standalone'));
    assert.equal(await flybyTerrain(),null);
    assert.deepEqual(calls,['jezero-0','jezero-basin','meg128-jezero']);
    loadSurfaceTile=()=>Promise.reject(Error('Survey unavailable'));
    await assert.rejects(flybyTerrain(),/Survey unavailable/);
  }finally{
    loadApproach=sparse;loadSurfaceTile=full;
  }
  console.log('Mars flyby opens with a compact arrival or the complete Jezero grids.');
}
await runInContext('('+checkFlybyTerrain.toString()+')()',context,{filename:'flyby-terrain.js'});

async function checkFlybyLoading(){
  const script=needSurfaceScript,enter=enterExpedition,grid=loadFlybyGrid,photo=loadPhobosImage;
  const radii=phobosSurvey.radii,model=flags.model;
  try{
    flags.model=true;restoreVisit(new URLSearchParams('visit=mars'));frameAtlas();
    const h=new URLSearchParams('near=mars&body=mars&view=surface&phobos=orbit&agl=5957302,3&walk=0,0,0,0,1,3,0');
    for(const first of ['mars-flight','landings','cancel']){
      const queue=new Map();
      let opens=0,reads=0;
      phobosSurvey.radii=null;
      needSurfaceScript=name=>new Promise(done=>queue.set(name,done));
      enterExpedition=()=>opens++;
      loadPhobosImage=()=>{};
      loadFlybyGrid=()=>{reads++;phobosSurvey.radii=true};
      startExpedition(h);
      const early=first==='cancel'?'mars-flight':first;
      assert.equal(queue.size,2);
      queue.get(early)();
      for(let i=0;i<4;i++)await Promise.resolve();
      assert.equal(reads,0,'The decoder needs both the flight and the terrain scripts');
      assert.equal(opens,0);
      if(first==='cancel')visit.loadingWalk=null;
      queue.get(early==='mars-flight'?'landings':'mars-flight')();
      for(let i=0;i<12;i++)await Promise.resolve();
      assert.equal(reads,first==='cancel'?0:1);
      assert.equal(opens,first==='cancel'?0:1);
    }
  }finally{
    needSurfaceScript=script;enterExpedition=enter;loadFlybyGrid=grid;loadPhobosImage=photo;
    phobosSurvey.radii=radii;flags.model=model;visit.loadingWalk=null;
    location.hash='';restore();frameAtlas();
  }
  console.log('Phobos bookmark waits for both modules and respects cancellation.');
}
await runInContext('('+checkFlybyLoading.toString()+')()',context,{filename:'flyby-bookmark.js'});

// A delayed global tile must neither move a later visitor nor silently
// replace a requested landing with the last surveyed site.
async function checkSurveyScheduling(){
  const old={...surveys},wide=W;
  W=390;
  const deferred=[],seen=[];
  const paths=['catalog/m31-wide/m31-wide.js','catalog/m31-hst/phat.js','catalog/stars/star-data.js','catalog/galaxies/galaxy-data.js','catalog/magellanic/variables.js'];
  const files=paths.map(survey=>({dataset:{survey}}));
  const loader=f=>new Promise(resolve=>{seen.push(f.dataset.survey);deferred.push(resolve)});
  const jobs=scheduleSurveyLoads(files,loader);
  assert.equal(seen.length,2,'leave room for a navigation request on phones');
  assert(seen.includes(paths[2]),'the nearby star field is an early priority');
  resetVisit('moon');
  deferred.splice(0).forEach(fn=>fn());
  for(let i=0;i<4;i++)await Promise.resolve();
  assert.equal(seen.length,2,'do not start another galaxy catalog while entering the Moon');
  assert(surveys.deferred);
  resetVisit('earth');
  assert.equal(seen.length,4);
  for(let i=0;i<5;i++){deferred.splice(0).forEach(fn=>fn());await Promise.resolve()}
  await Promise.all(jobs);
  assert.equal(new Set(seen).size,5);
  assert.equal(seen.length,5,'each queued file is requested just once');
  assert(!surveys.hold&&!surveys.deferred);
  Object.assign(surveys,old);W=wide;
  console.log('Mobile home page leaves connections for selected destinations and resumes surveys.');
}
await runInContext('('+checkSurveyScheduling.toString()+')()',context,{filename:'schedule.js'});

async function checkProgressiveLunarFlight(){
  const old={...moonField},fetchTile=loadMoonTile,overview=window.LUNAR_OVERVIEW;
  {
    const grid=moonField.grid,stream=moonField.progressive,ready=lunarMaps.requested;
    const maps=loadLunarMaps,tile=loadMoonTile,extract=moonImageChannel,create=document.createElement;
    const calls=[],requests=[];
    try{
      document.createElement=name=>{
        const el=create(name);
        if(name==='img')requests.push(el);
        return el;
      };
      loadLunarMaps=()=>{calls.push('color')};
      loadMoonTile=async id=>{
        moonField.tiles[id]=readLolaRegion(lolaTiles[id],1);
      };
      moonImageChannel=img=>reliefFiles[img.src].data;
      for(const success of [true,false]){
        lunarMaps.requested=false;
        moonField.grid=null;
        calls.length=0;
        location.hash='#visit=lunar-atlas&place=6163&survey=1&hd=1';
        applyLink();
        await moonField.loading;await Promise.resolve();
        const s=visit.walk;
        assert(s?.inset?.pending&&s.flight.mode==='survey');
        assert.equal(calls.length,0,'do not delay the requested closeup with two global maps');
        await Promise.all(moonStreaming().work.values());
        const img=requests.at(-1);
        if(success){
          img.naturalWidth=1536;img.naturalHeight=656;img.onload();
        }else img.onerror();
        assert.equal(calls.length,1,'continue global color after HD success or failure');
        assert.equal(!!moonActiveInset(s),success);
        location.hash='';applyLink();
      }
    }finally{
      loadLunarMaps=maps;loadMoonTile=tile;moonImageChannel=extract;document.createElement=create;
      lunarMaps.requested=ready;moonField.grid=grid;moonField.progressive=stream;
    }
    console.log('HD scheduling preserves the first frame and resumes global maps after success or failure.');
  }
  assert(overview,'ship flight overview');
  const data=decodeMoonSamples(overview,720,360);
  assert.equal(data.length,720*360);
  for(let j=0;j<360;j+=9)for(let i=0;i<720;i+=19){
    let sum=0;
    for(let v=0;v<8;v++)for(let u=0;u<8;u++)sum+=old.grid[(8*j+v)*5760+8*i+u];
    assert.equal(data[j*720+i],Math.round(sum/512)||0,'8 × 8 means from native half-meter values');
  }
  Object.assign(moonField,{grid:null,ready:0,loading:null,tiles:[],failed:false});
  const pulls=[];
  loadMoonTile=async i=>{
    pulls.push(i);
    moonField.tiles[i]=readLolaRegion(lolaTiles[i],1);
    moonField.ready++;
  };
  location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
  const s=visit.walk;
  moonLift(s);
  assert(s.flight&&!s.pending&&!moonField.grid,'lift off using only the local field');
  const task=moonField.loading;
  assert(task&&task===prepareMoonField());
  moonFly(s,.5);
  assert(s.flight.height>1&&!s.pending);
  moonAdjustAltitude(s,1);moonAdjustAltitude(s,1);moonAdjustAltitude(s,1);
  s.keys.add('w');
  for(let i=0;i<160;i++)moonFly(s,.05);
  assert(s.flight.height<moonHandoff*.53&&s.world.distance<=walkLimit);
  s.keys.clear();moonFly(s,.05);
  moonFlightReadout(s);
  assert.equal($('#moon-stage').textContent,'Loading flight map…','explain the temporary flight cap');
  assert(!moonInMotion(s),'the map limit must not run the animation loop while idle');
  await task;
  assert(moonField.grid&&moonStreaming());
  assert(!pulls.length,'local launch has no native tile dependency');
  const g=moonField.grid;
  const cell=k=>moonGridCell(g,k%5760,floor(k/5760));
  const blank=moonOverviewGrid(overview);
  const reference=(x,y)=>{
    const u=(x+.5)/8-.5,v=clamp((y+.5)/8-.5,0,359);
    const i=(floor(u)+720)%720,j=min(358,floor(v)),k=(i+1)%720;
    const row=y=>lerp(data[i+y*720],data[k+y*720],u-floor(u));
    return round(8*lerp(row(j),row(j+1),v-j))||0;
  };
  assert.equal(blank.order.length,0);
  assert.equal(blank.raw.byteLength,518400);
  for(const y of [0,1,4,311,319,320,1439,1440,2518,2879]){
    for(let x=0;x<5760;x+=11)assert.equal(moonGridCell(blank,x,y),reference(x,y));
  }
  for(let y=0;y<2879;y+=13)for(let x=y%9;x<5760;x+=53){
    const right=(x+1)%5760,fx=.27,fy=.86;
    const sample=j=>lerp(reference(x,j),reference(right,j),fx);
    assert.equal(moonGridHeight(blank,x,y,right,fx,fy),.5*lerp(sample(y),sample(y+1),fy),'interpolate rounded overview corners');
  }
  assert.equal(blank.order.length,0,'overview reads allocate no high-detail terrain');
  for(const id of [0,17,80,161]){
    const page=moonWritePage(blank,id);
    assert.equal(page,moonWritePage(blank,id));
    for(let j=0;j<320;j+=3)for(let i=0;i<320;i+=3)
      assert.equal(page[j*320+i],reference(id%18*320+i,floor(id/18)*320+j));
  }
  assert.equal(blank.order.length,4);
  for(const site of lunarSites){
    const field=lunarHeights(site);
    stitchMoonSite(site,field);
    for(let j=2;j<510;j+=21)for(let i=2;i<510;i+=18){
      const k=(field.y+j)*5760+(field.x+i+5760)%5760;
      assert.equal(cell(k),old.grid[k]);
    }
  }
  for(const [grid,x,y,n] of [[riseAssets.orbit,4160,1104,1152],[riseAssets.crisium,3776,1040,192]]){
    for(let i=0;i<n;i+=7)for(let j=0;j<n;j+=7){
      const k=x+i+5760*(y+j);
      assert.equal(cell(k),grid[i+j*n],'replay field survives transition to the streaming globe');
      assert.equal(cell(k),old.grid[k]);
    }
  }
  const before=moonField.revision;
  const tiles=moonStreaming().native;
  const strip=Int16Array.from({length:5760},(_,x)=>cell(1439*5760+x));
  await Promise.all([streamMoonTile(42),streamMoonTile(42)]);
  assert.deepEqual(pulls,[42]);
  for(let x=2880;x<3360;x++){
    const k=1440*5760+x;
    const covered=x>=4160||lunarSites.some(({relief:r})=>1439>=r.y&&1439<r.y+512&&(x-r.x+5760)%5760<512);
    if(covered)assert.equal(cell(k-5760),old.grid[k-5760],'retain real slopes inside the landing fields');
    else assert(abs(cell(k-5760)-cell(k))<=1+.03*abs(strip[x]-cell(k)),'feather the transition into the overview');
  }
  // The site window wraps; the fade on an adjacent tile never paints over it.
  for(const {relief:r} of lunarSites)for(let j=0;j<512;j+=2){
    for(const i of [0,1,40,210,400,510,511]){
      const k=(r.y+j)*5760+(r.x+i+5760)%5760;
      assert.equal(cell(k),old.grid[k]);
    }
  }
  const ring=moonBorderSectors(moonFrame(16,179.3));
  assert.deepEqual(ring,[35,24]);
  assert.deepEqual(moonBorderSectors(moonFrame(.1,-115)),[26,38]);
  assert.deepEqual(moonBorderSectors(moonFrame(45,-162.9)),[12]);
  const patch=moonFrame(-48,-32),person={...s,flight:null,wild:false,world:{...s.world,areas:[]}};
  const orig=visit.walk;
  visit.walk=person;
  moonPlace(person,patch);
  assert(person.wild&&person.mesh);
  const oldMesh=person.mesh,pt=person.world.point;
  await streamMoonTile(52);
  assert.notEqual(person.mesh,oldMesh,'rebase the live surface after the native sector arrives');
  assert.equal(person.world.point,pt);
  assert.equal(person.ground.ref,moonElevation(person.world.origin.lat,person.world.origin.lon));
  const stableMesh=person.mesh,zoom=moonChartView(patch,32);
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})};
  const relief=moonDetailImage(ctx,zoom,80,40);
  const planet=moonMapImage(ctx,960,480);
  const center=Object.assign(moonFrame(75,-12),{feature:{km:60}});
  const plan=moonSurveyPlan(center),point=moonSurveyPoint(plan,plan.angle);
  const f={...moonSurveyLens(plan,point),mode:'survey',sweep:plan,paused:true,time:0};
  const paused=visit.walk={world:{point},flight:f,tilt:f.tilt};
  const initial=f.height;
  await streamMoonTile(5);
  const target=moonSurveyLens(plan,point);
  assert(abs(initial-target.height)>1);
  assert.equal(f.height,target.height,'correct the height of a paused bookmark after its tile arrives');
  assert.equal(paused.tilt,target.tilt);
  assert(f.paused&&!f.time&&paused.world.point===point);
  visit.walk=person;
  const changed=moonMapImage(ctx,960,480);
  assert.equal(changed,planet,'update the map instead of reallocating its pixels');
  moonField.wall=null;
  assert.deepEqual(changed.data,moonMapImage(ctx,960,480).data,'partial shading agrees with a fresh render');
  const fresh=moonField.wall;
  const directMap=new Int16Array(5760*2880);
  for(let y=0;y<2880;y++)for(let x=0;x<5760;x++)directMap[y*5760+x]=moonGridCell(g,x,y);
  moonField.grid=directMap;
  assert.deepEqual(moonMapImage(ctx,960,480).data,changed.data,'streamed global shading keeps every original pixel');
  moonField.grid=g;moonField.wall=fresh;
  assert.equal(person.mesh,stableMesh,'distant patches do not rebuild the current surface');
  // The planner leaves the Moon visible through and around its panel.
  // A tile on the far side does not require a new software raster.
  const pausedMap={info:'moon',world:{point:patch},flight:{height:7000},mesh:s.mesh};
  assert(!moonKeepBackdrop(pausedMap,340,720));
  assert(moonKeepBackdrop(pausedMap,340,720));
  const pendingChange=moonStreaming().changes;
  pendingChange.push({x:2710,y:500,w:480,h:480});
  assert(moonKeepBackdrop(pausedMap,340,720));
  pendingChange.push({x:2110,y:1990,w:480,h:480});
  assert(!moonKeepBackdrop(pausedMap,340,720));
  pendingChange.length-=2;
  assert(!moonKeepBackdrop(pausedMap,720,340));
  pausedMap.info='';
  assert(!moonKeepBackdrop(pausedMap,720,340)&&!pausedMap.backdrop);
  assert.equal(moonDetailImage(ctx,zoom,80,40),relief,'skip irrelevant map shading');
  assert(moonRectNear(moonFrame(7,179),3,{x:0,y:1270,w:80,h:105}));
  assert(moonRectNear(moonFrame(-89,120),3,{x:0,y:2850,w:12,h:30}));
  assert(!moonRectNear(moonFrame(-89,120),3,{x:0,y:1450,w:12,h:30}));
  visit.walk=orig;
  assert(tiles.has(42)&&moonField.revision>before);
  for(let y=1440;y<1920;y+=27)for(let x=2880;x<3360;x+=11){
    const i=y*5760+x;
    assert.equal(cell(i),old.grid[i]);
  }
  const beforeRequests=pulls.slice();
  let size=0;
  const gl={
    UNPACK_ALIGNMENT:1,getParameter(){return 4},pixelStorei(){},texImage2D(){},
    texSubImage2D(t,l,x,y,w,h,fmt,ty,bytes){
      size=max(size,bytes.length);
      for(let j=0;j<h;j+=11)for(let i=0;i<w;i+=31){
        const k=2*(j*w+i),v=(bytes[k]|bytes[k+1]<<8)-32768;
        assert.equal(v,old.grid[(y+j)*5760+x+i],'GPU texture uploads match CPU elevation');
      }
    }
  };
  uploadMoonGrid(gl,old.grid,5760,2880);
  assert(size<=1024*1024,'no extra 32 MB copy');
  const assigned=new Set(),gpu={};
  gl.texImage3D=(t,l,fmt,w,h,n)=>{if(w===1){assert.equal(h*n,1);return}assert.equal(w,322);assert.equal(h,322);assert(n<=162)};
  gl.texSubImage3D=(t,l,x,y,z,w,h,d,fmt,ty,bytes)=>{
    assert.equal(d,1);assert.equal(w,322);assert.equal(h,322);
    const id=g.order[z],left=id%18*320,top=floor(id/18)*320;
    assigned.add(id);
    assert.equal(g.index[id],z+1);
    for(const row of [0,1,84,234,320,321])for(const col of [0,1,81,133,320,321]){
      const k=2*(row*w+col),v=(bytes[k]|bytes[k+1]<<8)-32768;
      const i=(left+col+5759)%5760,j=clamp(top+row-1,0,2879);
      assert.equal(v,cell(j*5760+i),'GPU gutters match numerical samples at both edges');
    }
  };
  Object.assign(gl,{createTexture(){return {}},activeTexture(){},bindTexture(){},texParameteri(){}});
  bindMoonPages(gl,gpu,moonStreaming());
  assert.equal(assigned.size,g.order.length);
  assert(gpu.layers<162);
  assigned.clear();bindMoonPages(gl,gpu,moonStreaming());
  assert.equal(assigned.size,0,'skip unchanged page uploads');
  assert.deepEqual(pulls,beforeRequests);
  assert(s.world&&!s.info);
  const active=moonStreaming();
  const finish=[];
  let busy=0,peak=0;
  const normal=loadMoonTile;
  const channel=moonImageChannel;
  const caps=[];
  moonImageChannel=img=>capFiles[img.src].data;
  for(const [sign,key,y] of [[1,'north',0],[-1,'south',2800]]){
    const asset=capFiles[key],tag=$('#moon-cap-'+key);
    tag.dataset={map:key};
    tag.naturalWidth=asset.w;tag.naturalHeight=asset.h;
    const grid=readMoonRegion(asset.data,5760,80,1);
    asset.check(grid);
    assert.deepEqual(grid,old.grid.subarray(y*5760,(y+80)*5760));
    const where=moonFrame(sign*89.67,129.78);
    const prior=active.native.size,priorReady=moonField.ready;
    const last=active.changes.length;
    const before=moonWorldElevation(sign*90,57);
    loadMoonTile=i=>{caps.push(i);return fetchTile(i)};
    requestMoonRegion(where);
    requestMoonRegion(moonFrame(sign*89.8,-172));
    assert.equal(caps.length,1,'one strip for all polar longitudes');
    assert.equal(active.work.size,1);
    assert.equal(tag.src,key);
    if(sign===1){
      tag.onerror();
      await Promise.all(active.work.values());
      assert(!moonNativeAt(where)&&active.work.size===0,'missing polar strip leaves the overview usable');
      requestMoonRegion(where);
      assert.equal(caps.length,1,'no hot retry or twelve-tile fallback on a weak connection');
      active.retry.clear();
      requestMoonRegion(where);
      assert.equal(caps.length,2);
    }
    tag.onload();
    await Promise.all(active.work.values());
    assert(!tag.src&&moonNativeAt(where));
    assert.equal(active.native.size,prior);
    assert.equal(moonField.ready,priorReady);
    assert.equal(active.changes.length,last+1);
    assert(moonPatchNear(active,last,where,1.2));
    assert(!moonPatchNear(active,last,moonFrame(70*sign,-128),1.2));
    assert.equal(moonWorldElevation(sign*90,0),moonWorldElevation(sign*90,-179));
    assert.notEqual(before,moonWorldElevation(sign*90,57));
    for(let j=0;j<80;j++)for(let i=0;i<5760;i+=23){
      assert.equal(moonGridCell(g,i,y+j),grid[i+5760*j]);
      assert(exactMoonCell(active,i,y+j));
    }
    for(let lon=-180;lon<=180;lon+=7){
      assert(localMoonCoverage(active,moonFrame(sign*87.5,lon),38));
      requestMoonRegion(moonFrame(sign*87.6,lon),true);
    }
    assert.equal(active.work.size,0);
    caps.length=0;delete tag.dataset;
    loadMoonTile=normal;
  }
  moonImageChannel=channel;
  console.log('One exact strip per polar footprint, failed-load isolation and pole cache updates passed.');
  loadMoonTile=async id=>{
    peak=max(peak,++busy);
    await new Promise(resolve=>finish.push(resolve));
    await normal(id);busy--;
  };
  const a=streamMoonTile(11),b=streamMoonTile(17);
  const later=loadEclipseArea({tiles:[21,22]});
  for(let n=0;n<10;n++){
    for(const f of finish.splice(0))f();
    for(let i=0;i<5;i++)await Promise.resolve();
  }
  await Promise.all([a,b,later]);
  assert.equal(peak,2,'observers and free flight share the same download limit');
  assert(active.native.has(21)&&active.native.has(22)&&!busy);
  loadMoonTile=normal;
  const download=moonDownloadAll(active);
  active.canceled=true;
  await download;
  assert(active.native.size<72);
  await moonDownloadAll(active);
  assert.equal(active.native.size,72,'optional manual preload covers every sector');
  assert.equal(new Set(pulls).size,72,'no duplicate downloads');
  for(let i=0;i<72;i++)await streamMoonTile(i);
  assert.equal(pulls.length,72);
  assert.equal(g.order.length,162);
  bindMoonPages(gl,gpu,moonStreaming());
  assert.equal(gpu.layers,162);
  assert.equal(assigned.size,162,'all pages survive a texture resize');
  const complete=new Int16Array(5760*2880);
  for(const id of g.order){
    const page=g.pages[id],origin=floor(id/18)*320*5760+id%18*320;
    for(let j=0;j<320;j++)complete.set(page.subarray(320*j,320*j+320),origin+j*5760);
  }
  assert.deepEqual(complete,old.grid,'complete coverage restores the original planet exactly');
  for(let i=0;i<640;i++){
    const x=(i*319)%5760,y=(i*97)%2879;
    const r=(x+1)%5760;
    const y1=moonGridHeight(g,x,y,r,.82,.27);
    assert.equal(y1,moonGridHeight(old.grid,x,y,r,.82,.27),'native interpolation after paging');
  }
  console.log('Sparse terrain, page gutters, partial map shading and full elevation parity passed.');
  for(const y of [-90,90])assert.equal(moonElevation(y,-159),moonElevation(y,178));
  // Do not couple local flight or a planned arrival to other landers.
  const actual=loadLunarSurvey,originalOverview=readMoonOverview;
  const here=lunarSites[0],there=lunarSites[1];
  const originals=[there.walkGrid,window.LUNAR_NAC[there.id]];
  delete there.walkGrid;delete window.LUNAR_NAC[there.id];
  {
    const start=loadLunarSurvey,primer=prepareDisks;
    let warm=0,release;
    prepareDisks=()=>warm++;
    loadLunarSurvey=()=>new Promise(resolve=>release=resolve);
    atlasStarted=false;
    location.hash='#visit=yutu-2&start=ground';
    launchLocalVisit();
    assert(visit.loadingWalk?.arrival&&!visit.walk,'cold direct links reserve a local approach');
    assert(!warm&&deferDisks,'do not build a galaxy during lunar loading');
    assert.equal($('#walk-approach b').textContent,'Yutu 2');
    assert(!$('#walk-approach').hidden&&!$('#walk-load').hidden);
    assert($('#walk-approach small').textContent.includes('S'));
    $('#walk-cancel').onclick();release();await Promise.resolve();
    assert(!visit.walk&&!visit.loadingWalk&&$('#walk-load').hidden,'cancel supersedes the loader');
    loadLunarSurvey=()=>Promise.reject(Error('offline'));
    atlasStarted=false;launchLocalVisit();await Promise.resolve();
    assert(!visit.walk&&!visit.loadingWalk&&$('#walk-load').hidden&&dirty,'recover the orbit on failure');
    prepareDisks=primer;loadLunarSurvey=start;deferDisks=false;
    console.log('Direct lunar approach, cancellation and offline return to orbit passed.');
  }
  const calls=[];
  loadLunarSurvey=async site=>{calls.push(site.id);throw Error('offline')};
  readMoonOverview=async()=>{throw Error('outline offline')};
  Object.assign(moonField,{grid:null,ready:0,loading:null,tiles:[],failed:false,progressive:null});
  location.hash='#visit=apollo-11&view=surface&start=ground';applyLink();
  const pilot=visit.walk;
  const n=pulls.length;
  moonLift(pilot);await moonField.loading;
  assert(pilot.flight&&moonField.failed&&pulls.length===n,'a failed small request does not start a large transfer');
  assert(!calls.length,'nearby lift needs no other survey');
  readMoonOverview=originalOverview;
  window.LUNAR_OVERVIEW={...overview,data:overview.data.slice(0,16)};
  assert.equal(await prepareMoonField(),false);
  assert(!window.LUNAR_OVERVIEW&&!moonField.grid,'discard a truncated overview so retry can fetch it again');
  window.LUNAR_OVERVIEW=overview;
  walkPanel(pilot,'moon');
  await moonField.loading;await Promise.resolve();moonPlanHud(pilot);
  assert(moonField.grid&&there.surveyFailed,'recover the overview even with a missing landing site');
  assert.equal($('#moon-go-to').textContent,'Retry');
  moonSelect(pilot,0);
  assert(!$('#moon-go-to').disabled&&$('#moon-go-to').textContent.startsWith('Fly there'));
  assert.equal(calls.length,1);
  loadLunarSurvey=async site=>{calls.push(site.id);there.walkGrid=originals[0]};
  moonSelect(pilot,1);
  $('#moon-go-to').onclick();
  await Promise.resolve();await Promise.resolve();moonPlanHud(pilot);
  assert(!there.surveyFailed&&readWalkGrid(there));
  assert(!$('#moon-go-to').disabled&&$('#moon-go-to').textContent.startsWith('Fly there'));
  window.LUNAR_NAC[there.id]=originals[1];loadLunarSurvey=actual;
  $('#moon-go-to').onclick();moonFly(pilot,30);
  assert.equal(pilot.site,there);
  assert.notEqual(pilot.site,here);
  assert.equal(calls.join(','),there.id+','+there.id);
  console.log('Missing sectors or landing grids stay local, with explicit recovery and no large fallback download.');
  loadMoonTile=fetchTile;
  location.hash='';applyLink();
  delete moonField.progressive;
  Object.assign(moonField,old);
  delete window.LUNAR_OVERVIEW;
  console.log('Immediate liftoff, bounded loading and complete native LOLA reconstruction passed.');
}
await runInContext('('+checkProgressiveLunarFlight.toString()+')()',context,{filename:'quick-flight.js'});

async function checkMoonTravelLoading(){
  const original=moonField.grid;
  moonField.grid=null;moonField.failed=false;moonField.ready=0;
  const load=loadMoonTile;
  let settle,fail=true,attempts=0;
  loadMoonTile=async i=>{
    if(i===3){
      attempts++;
      if(fail)await new Promise((resolve,reject)=>{settle=reject});
    }
    moonField.tiles[i]=readLolaRegion(lolaTiles[i],1);
    moonField.ready++;
  };
  const h='#visit=change-4&view=surface&start=ground';
  location.hash=h;applyLink();
  const first=visit.walk;
  moonLift(first);assert(first.pending);
  const job=moonField.loading;
  await Promise.resolve();await Promise.resolve();
  assert.equal(job,prepareMoonField(),'one loader across overlapping actions');
  location.hash=h+'&glide=2.11,-126,50400,5';applyLink();
  const second=visit.walk;
  assert(second.restoring);
  settle(new Error('offline'));await job;
  assert(!first.flight,'ignore a superseded action');
  assert(second.mapError&&!second.flight&&!second.restoring);
  assert(second.retryPosition,'remember which point failed');
  assert(moonField.ready>0&&moonField.ready<72);
  fail=false;
  moonLift(second);await moonField.loading;
  assert.equal(attempts,2);
  assert(!second.mapError&&!second.retryPosition&&!second.restoring);
  assert.equal(second.flight.height,50400);
  assert.equal(second.world.point.lon,-126);
  assert.equal(moonField.ready,72,'retry only unresolved tiles');
  assert.deepEqual(moonField.grid,original);
  moonField.grid=null;moonField.tiles=[];moonField.ready=0;
  location.hash=h;applyLink();
  const third=visit.walk;
  moonLift(third);moonLift(third);await moonField.loading;
  assert(!third.pending&&!third.flight,'cancel takeoff while tiles are loading');
  moonField.grid=null;moonField.tiles=[];moonField.ready=0;
  const boundary='#visit=apollo-11&view=surface&walk=0,-360,0,-.14,1,0,0';
  location.hash=boundary;applyLink();
  const edge=visit.walk;
  assert(moonField.loading,'preload on opening a legacy bookmark at the old walking limit');
  walkStep(edge,.1,0,1);
  assert(edge.edge&&edge.z===-360,'hold the boundary while the map loads');
  await moonField.loading;
  advanceWalk(edge,.05);
  assert(!edge.edge,'clear the loading banner even with the keys released');
  walkStep(edge,.1,0,1);
  assert(edge.z<-360&&edge.world.outside,'walk north across the old limit');
  walkStep(edge,.2,0,-1);
  assert(edge.z>-360&&!edge.world.outside,'walk back into the landing site');
  location.hash=boundary;applyLink();
  assert(!visit.walk.edge,'a warm start at the same point skips the loading banner');
  location.hash='';applyLink();
  loadMoonTile=load;
  console.log('Interrupted loading, restore retry, deduplication and cancellation passed.');
}
await runInContext('('+checkMoonTravelLoading.toString()+')()',context,{filename:'moon-travel-loading.js'});

// A single observer needs the terrain within sight of the camera. Partial
// maps must not unlock free travel or change any elevation sample.
async function checkEclipseLoading(){
  const whole=moonField.grid,load=loadMoonTile;
  assert(whole);
  const calls=[];
  const reading=(p,d,b)=>{
    const q=moonFrom(p,d*cos(b),d*sin(b));
    return [q.lat,q.lon,moonElevation(q.lat,q.lon)];
  };
  const points=[[41,14],[-.03,90.08],[87.2,1],[89.999,-88],[-88,179],[-14,180],[.15,-175],[29,-91],[0,0],[81,12]];
  for(const coords of points){
    const p=moonFrame(...coords),area=eclipseArea(p);
    const samples=[reading(p,0,0)];
    for(let n=0;n<160;n++)samples.push(reading(p,145000*(1-n%5*.19),n*.77444));
    moonField.grid=null;moonField.tiles=[];moonField.ready=0;
    loadMoonTile=async i=>{
      calls.push(i);
      moonField.tiles[i]=readLolaRegion(lolaTiles[i],1);moonField.ready++;
    };
    await Promise.all([loadEclipseArea(area),loadEclipseArea(area)]);
    assert(readyEclipseArea(area));
    assert.equal(moonField.ready,area.tiles.length,'one request per tile');
    assert(moonField.ready<=(abs(p.lat)>81?12:4)&&!moonField.grid,'no global grid needed');
    for(const [lat,lon,height] of samples){
      assert(Number.isNaN(moonElevation(lat,lon)),'partial terrain cannot be used for travel');
      assert.equal(eclipseElevation(lat,lon),height,'exact elevation within the visible neighborhood');
    }
    moonField.grid=whole;
  }
  assert.equal(eclipseArea(moonFrame(18.56,61.81)).site.id,'blue-ghost');
  moonField.grid=null;moonField.tiles=[];moonField.ready=0;
  location.hash='#visit=lunar-eclipse&t=14980&compare=1';applyLink();
  const s=visit.walk,initial=s.world.point;
  let settle;
  loadMoonTile=async i=>{
    await new Promise((resolve,reject)=>{settle={resolve,reject}});
    moonField.tiles[i]=readLolaRegion(lolaTiles[i],1);moonField.ready++;
  };
  const target=moonFrame(17,45);
  moveEclipseObserver(s,target);
  const first=s.reel.transfer;
  assert(first&&settle&&!moonField.loading);
  $('#sky-cancel').onclick();
  settle.reject(new Error('unavailable'));await first.done;
  assert(!s.reel.transfer&&initial===s.world.point,'a cancelled transfer leaves the same sky');
  moveEclipseObserver(s,target);
  settle.reject(new Error('offline'));
  await s.reel.transfer.done;
  assert(s.reel.transfer.failed&&!s.reel.custom);
  $('#sky-retry').onclick();
  settle.resolve();await s.reel.transfer.done;
  assert(s.reel.custom&&!s.reel.transfer&&s.world.point===target&&s.mesh.verts.every(Number.isFinite));
  assert.equal(moonField.ready,1);
  moveEclipseObserver(s,moonFrame(-16,-16));
  const stale=s.reel.transfer;
  assert(stale);
  location.hash='#visit=earthrise&t=298';applyLink();
  const fresh=visit.walk;
  settle.resolve();await stale.done;
  assert.equal(visit.walk,fresh);
  assert.equal(visit.walk.reel.t,298,'a stale transfer cannot jump into another event');
  assert.equal(s.world.point,target);
  location.hash='';applyLink();
  moonField.grid=whole;moonField.tiles=[];moonField.ready=72;
  loadMoonTile=load;
  console.log('Partial observers, seams, poles, retry, cancellation and stale sky loads passed.');
}
await runInContext('('+checkEclipseLoading.toString()+')()',context,{filename:'sky-loading.js'});

// The two image requests may stall or fail independently. Exercise the
// actual rasterizer and the retry callbacks without a network connection.
function checkMoonLoading(){
  const main=$('#lroc'),dem=$('#lola'),jobs=[];
  const create=document.createElement,timer=window.setTimeout,paint=pen.drawImage;
  main.dataset={map:'lroc.jpg',lunarOverview:window.moonOverview};
  dem.dataset={map:'lola.jpg'};
  window.location.hash='#visit=moon';
  restore();
  for(const key of Object.keys(lunarMaps))delete lunarMaps[key];
  const images=[];
  pen.drawImage=source=>images.push(source);
  document.createElement=name=>name!=='canvas'?create(name):({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
    drawImage(){},putImageData(){},
    getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h).fill(193)})
  })});
  const draw=size=>drawMoon(getCam(),{x:150,y:150,size},lunarFrame(visit.time));
  for(const size of [44,253]){
    draw(size);
    assert(images.length&&lunarMaps.image,'render real samples before the first response');
    const data=lunarMaps.image.data;
    assert(data.some((v,i)=>i%4===0&&v>130),'illuminated lunar terrain');
    assert(data.some((v,i)=>i%4===0&&v>0&&v<45),'unlit hemisphere');
    assert(new Set(lunarMaps.preview.data).size>=12,'geographically varying albedo');
    assert.equal(lunarMaps.color,undefined,'preview must not count as the detailed mosaic');
    assert(visitHud().note.includes('Preview'));
  }
  assert.equal(main.src,'lroc.jpg');assert.equal(dem.src,'lola.jpg');
  assert.equal(main.fetchPriority,'high');
  window.setTimeout=(fn,delay)=>{jobs.push({fn,delay});return fn};
  const bad=(img)=>{const count=jobs.length;img.onerror();draw(44);assert.equal(jobs.length,count+1)};
  bad(main);
  const first=jobs.shift();assert(first.delay>0);first.fn();
  assert.notEqual(main.src,'lroc.jpg','try a new request after a cached failure');
  assert.equal(dem.src,'lola.jpg','do not retry an unrelated map');
  bad(main);
  const second=jobs.shift();assert(second.delay>first.delay);second.fn();
  main.onerror();draw(44);
  assert(!jobs.length&&lunarMaps.lrocFailed&&visitHud().note.includes('Preview'),'keep a usable globe after bounded retries');
  const before=images.length;
  draw(44);assert.equal(images.length,before+1);
  Object.assign(dem,{naturalWidth:1024,naturalHeight:512});
  dem.onload();draw(44);
  assert(lunarMaps.relief&&!lunarMaps.color,'even a relief-only download helps the preview');
  const relief=lunarMaps.relief;
  listeners.online();
  Object.assign(main,{naturalWidth:2048,naturalHeight:1024});
  main.onload();
  assert(lunarMaps.color&&!lunarMaps.lrocFailed&&lunarMaps.key===null,'updated data invalidates the paused frame');
  assert.equal(lunarMaps.relief,relief);
  draw(44);assert.equal(visitHud().note,'LROC + LOLA');
  document.createElement=create;window.setTimeout=timer;pen.drawImage=paint;
  console.log('Moon first frame, offline preview, independent retries and recovery passed.');
}
context.moonOverview=moonOverview;
runInContext('('+checkMoonLoading.toString()+')()',context,{filename:'moon-loading.js'});
// Exercise the optional online path using the source CSV layout. A small
// change to one record makes cache and replay distinguishable. No net I/O.
{
  const now=Date.parse('2026-12-30T08:35:00Z');
  const reference=JSON.parse(runInContext('JSON.stringify(orbitElements)',context));
  reference[0].MEAN_MOTION=15.51;
  const csv=r=>Object.keys(r).join(',')+'\r\n'+Object.values(r).join(',')+'\r\n';
  const calls=[],saved=new Map();
  context.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  context.AbortController=AbortController;
  context.fetch=async (url,options)=>{
    const parsed=new URL(url);
    assert.equal(parsed.origin,'https://celestrak.org');
    assert.equal(parsed.searchParams.get('FORMAT'),'CSV');
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.redirect,'error');
    const id=Number(parsed.searchParams.get('CATNR'));
    calls.push(id);
    return {status:200,text:async()=>csv(reference.find(r=>r.NORAD_CAT_ID===id))};
  };
  const service=expr=>runInContext(expr,context);
  assert.equal(service('typeof currentOrbitBatch'),'function','opt in to an estimate for the current time');
  assert.equal(calls.length,0);
  const [batch,parallel]=await Promise.all([service('currentOrbitBatch('+now+')'),service('currentOrbitBatch('+now+')')]);
  assert.equal(batch,parallel,'share a single in-flight batch');
  assert.equal(batch.tiangong.gp.OBJECT_ID,'2021-035A');
  assert.deepEqual(calls,[25544,48274,20580,49260]);
  await service('currentOrbitBatch('+(now+7199000)+')');
  assert.equal(calls.length,4,'do not request any GP twice in two hours');
  context.batch=batch;
  assert.notEqual(service('orbitBatchId(batch)'),service('orbitBatchId(cachedOrbits({rows:orbitElements},'+now+'))'),
    'corrected elements with the same epoch must not silently replace a saved view');
  context.badRow={...reference[0],EPOCH:[reference[0].EPOCH]};
  assert.throws(()=>service('validatedGP(badRow,orbiters[0],'+now+')'),'a cache epoch must be plain text');
  context.badRow={...reference[0],EPOCH:'2026-12-28T24:00:00.000000'};
  assert.throws(()=>service('validatedGP(badRow,orbiters[0],'+now+')'),'reject normalized invalid UTC times');
  for(const input of [csv(reference[1]),csv({...reference[0],EPOCH:'2015-06-01T00:00:00.000000'}),
    csv({...reference[0],MEAN_MOTION:'NaN'}),csv({...reference[0],ECCENTRICITY:1}),
    csv({...reference[0],EPHEMERIS_TYPE:4}),csv({...reference[0],MEAN_ANOMALY:'0xA6'}),
    csv({...reference[0],REV_AT_EPOCH:'12.5'}),'<html>Unavailable</html>']){
    context.input=input;
    assert.throws(()=>service('readPublicGP(input,orbiters[0],'+now+')'),'reject a corrupt, stale or mismatched orbit');
  }
  context.fetch=async url=>{calls.push(url);return {status:503}};
  await assert.rejects(service('currentOrbitBatch('+(now+7210000)+')'),/503/);
  assert.equal(calls.length,5,'a failed response stops the whole batch');
  await assert.rejects(service('currentOrbitBatch('+(now+7220000)+')'));
  assert.equal(calls.length,5,'a failed request is also rate limited');
  service("location.hash='#visit=iss&track=1&play=0';restore();updateHud(0)");
  const previous=service('visit.leo.ms');
  service('useOrbitBatch(batch,'+now+');updateHud(0)');
  const link=service('visitHash()');
  assert.equal(service('visit.leo.ms'),now);
  assert(!service("$('#orbit-map').hidden"),'Now keeps the ground track inset open');
  assert.equal(service("distance(byId('iss'))"),'92.84 min','current period uses the active elements');
  assert(service("$('#english').textContent.includes('ESTIMATE')"));
  assert(service("$('#orbit-phase').hidden"),'the fixed replay slider cannot change the current-time estimate');
  service("$('#orbit-now').onclick();updateHud(0)");
  assert.equal(service('visit.leo.ms'),previous,'restore the original replay after inspecting Now');
  assert.equal(service("distance(byId('iss'))"),'92.90 min','restore the published period with the replay');
  assert(!service("$('#orbit-phase').hidden"));
  assert(!service("$('#orbit-map').hidden"),'Replay keeps the inset open');
  context.location.hash='#visit=iss'+link;
  service("restore();updateHud(0)");
  assert.equal(service('visit.leo.ms'),now);
  assert(service('visit.leo.fresh&&!visit.playing'),'reopen the exact estimate at rest from the local cache');
  saved.clear();service("orbitMemory=null;restore();updateHud(0)");
  assert(!service("visit.leo.fresh"));
  assert(service("$('#orbit-note').textContent.includes('unavailable')"),'explain when an estimate cannot be reconstructed');
  assert.equal(calls.length,5,'opening a saved link never triggers a network request');
  service("$('#orbit-phase').oninput({target:{value:'2500'}});updateHud(0)");
  const note=service("$('#orbit-note').textContent");
  assert(note.includes('°'),'show coordinates again when the user chooses a replay time');
  service('Date.now=()=>'+(now+14420000));
  await service("$('#orbit-now').onclick()");
  service('updateHud(0)');
  assert.equal(calls.length,6,'a failed update stops on the first HTTP error');
  assert(service("$('#status').textContent.includes('HTTP 503')"),'report the source failure');
  assert.equal(service("$('#orbit-note').textContent"),note,'a failed update does not replace replay data');
  await service("$('#orbit-now').onclick()");
  assert.equal(calls.length,6,'the control also honors the backoff');
  assert(service("$('#status').textContent.includes('UTC')"),'explain when another attempt is possible');
  console.log('Current-time estimates, GP validation, cache and error handling passed.');
}

// The longitude seam of a rotating map should look like any other
// neighboring pair of columns. Include both gas giants and ice giants.
{
  const renderer={},document={createElement:()=>({
    getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})})
  })};
  new Function('window','document',read('src/solar/planets.js'))(renderer,document);
  for(const id of ['jupiter','neptune','venus','saturn','uranus']){
    const {w,h,data}=renderer.bodyAtlas(id);
    const jump=x=>{
      let total=0;
      for(let y=0;y<h;y++){
        const i=4*(y*w+x),j=4*(y*w+(x+1)%w);
        for(let k=0;k<3;k++)total+=Math.abs(data[i+k]-data[j+k]);
      }
      return total/(3*h);
    };
    const typical=(jump(0)+jump(1)+jump(w-2)+jump(w-3))/4;
    assert(jump(w-1)<1.6*typical+.2,'seam on '+id+' exceeds the local texture contrast');
  }
  console.log('Longitude continuity checks passed.');
}

// Exercise the actual software renderer without a native canvas dependency.
// Snapshot pixels by disk radius so the checks are independent of sprite size.
function surfaceSampler() {
  const draws = {allocations:0};
  const document = {createElement() {
    draws.allocations++;
    return {
      getContext() {return this},
      createImageData(width,height) {return {width,height,data:new Uint8ClampedArray(4*width*height)}},
      putImageData(frame) {this.frame=frame}
    };
  }};
  const renderer = {};
  new Function('window','document',read('src/stars/exoworlds.js'))(renderer,document);
  const pen = {
    save() {}, restore() {}, translate() {}, rotate(a) {this.tilt=a},
    createRadialGradient() {return {addColorStop() {}}}, fillRect() {},
    drawImage({frame},x,y,w,h) {
      const pixels=frame.data.slice(), angle=this.tilt||0;
      draws.width=frame.width;
      this.tilt=0;
      draws.pixel=(u,v)=>{
        const a=64*(u*Math.cos(angle)+v*Math.sin(angle));
        const b=64*(v*Math.cos(angle)-u*Math.sin(angle));
        const i=Math.floor((a-x)*frame.width/w), j=Math.floor((b-y)*frame.height/h);
        const k=4*(j*frame.width+i);
        return pixels.slice(k,k+4);
      };
    }
  };
  return {
    allocations(){return draws.allocations},
    star(seed,bv,frame) {renderer.drawExostar(pen,seed,bv,0,0,64,frame);return draws.pixel},
    world(type,light,opening=.33,spin=0,radius=64,settled=false) {
      renderer.drawExoworld(pen,946366922,type,0,0,radius,{light,opening,spin,tilt:0},settled);
      draws.pixel.width=draws.width;
      return draws.pixel;
    }
  };
}
const surfaces=surfaceSampler();
const view=(yaw,pitch=0,roll=0)=>runInContext('camera(0,0,1,'+yaw+','+pitch+',3.2,O,'+roll+')',context);
const starFrom=(yaw,pitch,roll)=>surfaces.star(1571724322,2.074,view(yaw,pitch,roll));
const nearStar=starFrom(0), turnedStar=starFrom(Math.PI/2), rolledStar=starFrom(0,0,Math.PI);
const pixelsAt=(r,n=120)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
const mean=(points,fn)=>points.reduce((total,[x,y])=>total+fn(x,y),0)/points.length;
const samples=[.12,.26,.39,.53,.68,.8,.91].flatMap(r=>pixelsAt(r));
const difference=(a,b)=>a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0);
assert(mean(samples,(x,y)=>difference(nearStar(x,y),turnedStar(x,y)))>22,
  'different stellar hemispheres must show different surface detail');
assert(mean(samples,(x,y)=>difference(nearStar(x,y),rolledStar(-x,-y)))<3,
  'surface features turn with the sphere when the camera rolls');
assert(samples.every(([x,y])=>nearStar(x,y)[0]>64&&nearStar(x,y)[3]===255),
  'cooler regions of the model star should still emit light');
assert(mean(pixelsAt(.4),(x,y)=>nearStar(x,y)[1])>mean(pixelsAt(.963),(x,y)=>nearStar(x,y)[1])+8,
  'the apparent limb should be dimmer than the central disk');
console.log('Stellar surface projection checks passed.');
const siriusSurface=surfaces.star(4715,.01,view(0));
assert(mean(samples,(x,y)=>siriusSurface(x,y)[0]>249?1:0)<.24,
  'blue-white stars retain texture below white clipping');
assert(mean(samples,(x,y)=>siriusSurface(x,y)[2]-siriusSurface(x,y)[0])>26,
  'a blue-white star keeps its cool tint');
const diskLight=pixel=>mean(samples,(x,y)=>pixel(x,y)[1]);
const full=diskLight(surfaces.world('ice',[0,0,1]));
const halfLit=surfaces.world('ice',[1,0,0]);
const dark=diskLight(surfaces.world('ice',[0,0,-1]));
assert(full>dark+85&&full>diskLight(halfLit)+35&&diskLight(halfLit)>dark+30,
  'the star direction should produce full, half and dark phases');
assert(halfLit(.51,0)[1]>halfLit(-.51,0)[1]+75,'the hemisphere facing the star is illuminated');
const fromLeft=surfaces.world('ringed',[-1,0,0]);
const fromRight=surfaces.world('ringed',[1,0,0]);
assert(fromLeft(-1.6,0)[0]>fromRight(-1.6,0)[0]+65&&fromLeft(1.6,0)[0]+65<fromRight(1.6,0)[0],
  'the ring shadow falls away from the star');
assert(surfaces.world('ocean',[0,0,-1])(0,0)[2]>0,'the dark hemisphere stays finite at conjunction');
{
  const sky=[.6,0,.8],normal=surfaces.world('basalt',sky,.33);
  const shifted=surfaces.world('basalt',sky,.33,.00027);
  const jumps=samples.map(([x,y])=>difference(normal(x,y),shifted(x,y)));
  assert(Math.max(...jumps)<15,'subpixel motions must not pop between terrain cells');
  const wrap=surfaces.world('basalt',sky,.33,Math.PI*2);
  assert(mean(samples,(x,y)=>difference(normal(x,y),wrap(x,y)))<.01,'a full turn returns to identical terrain');
  const forward=surfaces.world('rocky',[.8,0,.6],0);
  const reverse=surfaces.world('rocky',[-.8,0,.6],0);
  const meridian=Array.from({length:130},(_,k)=>[0,(k/129-.5)*1.5]);
  assert(mean(meridian,(x,y)=>difference(forward(x,y),reverse(x,y)))>7,
    'terrain on the central meridian responds to changing grazing light');
  const low=surfaces.world('basalt',sky,0,0,330,false);
  const high=surfaces.world('basalt',sky,0,0,330,true);
  assert(high.width>=660&&high.width>low.width,'increase sampling for a settled planetary close-up');
  const allocations=surfaces.allocations();
  surfaces.world('basalt',sky,0,.13,330,false);
  surfaces.world('basalt',sky,0,.13,330,true);
  assert.equal(surfaces.allocations(),allocations,'retain both interactive and settled textures between drags');
}
console.log('Planetary phase and ring shadow checks passed.');
console.log('Atlas checks passed.');

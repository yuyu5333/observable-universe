// node catalog/mars/build-mastcam.mjs <directory with the 160 normal ECV .IMG files>
// Repack original L7 detector counts. Display gain is applied by the viewer.
// File timestamps supply cadence. Compare elapsed time using a single fitted
// translation, without moving the predicted contacts or rescaling time.
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {fieldPNG} from '../field.mjs';

const dir=process.argv[2],files=readdirSync(dir)
  .filter(x=>/^ZL7_0397_0702168\d{3}_\d{3}ECV_N0180000ZCAM01517_1100LMJ\d{2}\.IMG$/.test(x)).sort();
assert.equal(files.length,160);
const digest=createHash('sha256');
const tile=128,w=16*tile,h=10*tile,grid=Buffer.alloc((w+1)*h);
const times=[],visible=[];
for(const [k,file] of files.entries()){
  const data=readFileSync(join(dir,file)),label=data.subarray(0,27648).toString('ascii');
  assert.equal(data.length,633600);
  assert(/\^IMAGE\s+= 58\b/.test(label)&&/FILTER_NAME\s+= "ZCAM_L7_RGB_ND6"/.test(label));
  digest.update(file);digest.update(data);
  const clock=Number(file.slice(9,23).replace('_','.'));
  times.push(Math.round(1000*(clock-702168496.179)));
  const x=2*Math.round((296+25*k/159)/2),y=2*Math.round((427-42*k/159)/2);
  const left=k%16*tile,top=Math.floor(k/16)*tile;
  let area=0;
  for(let j=0;j<tile;j++){
    const at=43776+(y-64+j)*768+x-64;
    data.copy(grid,(top+j)*(w+1)+1+left,at,at+tile);
    for(let i=0;i<tile;i++){
      const n=data[at+i],gain=[79,54,54,36][2*(j%2)+i%2];
      if((n-40)/gain>=.25)area++;
    }
  }
  visible.push(area);
}
assert.equal(digest.digest('hex'),'3a54dc0cf92a5e1dcb45a908949b029fd0c9504778b5a39fbca078c7ecb2ea9d');
const raw=fieldPNG(w,h,grid);
const sha=createHash('sha256').update(raw).digest('hex');
const file='mastcam-397-'+sha.slice(0,12)+'.png';

const src=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const program=src('../../src/core/engine.js').split('function camera(')[0]+
  src('phobos.js')+src('../../src/expeditions/phobos-orbit.js');
const area=runInNewContext(program+'\nArray.from({length:phobosDuration*100+1},(_,k)=>phobosFrame(k/100).covered)');
const full=visible.slice(0,13).reduce((a,v)=>a+v,0)/13;
let offset=0,rms=Infinity;
for(let i=-400;i<=400;i++){
  let sum=0;
  for(let k=0;k<times.length;k++){
    const t=Math.min(area.length-1,Math.max(0,Math.round(times[k]/10)+i));
    sum+=(1-visible[k]/full-area[t])**2;
  }
  const e=Math.sqrt(sum/times.length);
  if(e<rms){offset=i*10;rms=e}
}
console.log({file,bytes:raw.length,offset,rms,duration:times.at(-1)});
assert(rms<.009&&Math.abs(offset-1800)<150);
writeFileSync(new URL(file,import.meta.url),raw);
writeFileSync(new URL('mastcam-time.js',import.meta.url),
  "'use strict';\n// M2020 ZCAM01517. Milliseconds from the first frame, plus a fitted phase shift.\n"+
  'const mastcamOffset='+offset+';\nconst mastcamTimes=new Uint16Array(['+times.join(',')+']);\n');

// Extract the portion that overlaps Voyager 2. No interpolation or denoising.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';

const name='VIMS_2008_290_GAMCRU_I_TAU_01KM';
function input(ext,hash){
  const bytes=readFileSync(join(process.argv[2],name+'.'+ext));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,ext+' checksum');
  return bytes.toString('ascii');
}
const label=input('LBL','cb27e4d547f7186e83a529a3b90c2f070335556b0e5f5e7a0857d2476e404d26');
const rows=input('TAB','08cbfe72e28320d138e23f956f04d0fd9c9e0ddc203369cbad43418c465b8616').trimEnd().split(/\r?\n/);
assert.equal(rows.length,79133);
assert.match(label,/RADIAL_SAMPLING_INTERVAL\s+= 01\s+<km>/);
const names=Array.from(label.matchAll(/^    NAME\s+= "([^"]+)"/gm),m=>m[1]);
assert.equal(names[3],'NORMAL OPTICAL DEPTH');
assert.equal(names[13],'NOTE FLAG');
const start=72000, count=70501;
const depths=Buffer.alloc(count*2), notes=Buffer.alloc(Math.ceil(count/2));
const limits=[];
for(let i=0;i<count;i++){
  const fields=rows[start-65000+i].split(',').map(Number);
  assert.equal(fields.length,14);
  assert.equal(fields[0],start+i);
  const [tau,high,low]=fields.slice(3,6).map(n=>Math.round(n*10000));
  const flag=fields[13];
  assert(Number.isInteger(flag)&&flag>=0&&flag<=3);
  assert(tau>=-2048&&tau<63488&&low>0&&high>low);
  const key=high+','+low;
  if(!limits.includes(key))limits.push(key);
  const index=limits.indexOf(key);
  assert(index<4);
  depths.writeUInt16LE(tau+2048,i*2);
  notes[i>>1]|=(index*4+flag)<<((i&1)*4);
}
const result={start,count,limits:limits.map(s=>s.split(',').map(Number)),data:depths.toString('base64'),notes:notes.toString('base64')};
writeFileSync(new URL('vims.js',import.meta.url),'// Cassini VIMS · '+name+'.TAB · 1 km · see catalog/saturn/README.md\nwindow.VIMS_RINGS='+JSON.stringify(result)+';\n');

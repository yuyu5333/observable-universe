// Usage: node catalog/saturn/build-profile.mjs path/to/pps-directory
// Keep the instrument team's signed estimates and both limits at the
// original four decimal places, including its 99 and −9 status codes.
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { strict as assert } from 'node:assert';

function source(ext,expected){
  const bytes=readFileSync(join(process.argv[2],'PS1P01.'+ext));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),expected);
  return bytes.toString('ascii');
}
const label=source('LBL','8ce65751e48b1c13b6e3a4ae3936f92b074113ceb1e67caf3a44348bb68e7e30');
assert.match(label,/MEDIAN_NORMAL_OPACITY/);
assert.match(label,/NORMAL_OPACITY_LOWER_LIMIT/);
assert.match(label,/NORMAL_OPACITY_UPPER_LIMIT/);
const rows=source('TAB','181a6939e7a605104fd09c59a6610bc1fe8a35aea9d3ac7a39ce918ce4b86540').trimEnd().split(/\r?\n/);
assert.equal(rows.length,14101);
const data=[];
let opaque=0,negative=0;
for(const [i,line] of rows.entries()){
  assert.equal(line.length,48);
  const cols=line.split(',').map(Number);
  assert.equal(cols.length,6);
  assert.equal(cols[0],72000+i*5);
  const [value,lo,hi]=cols.slice(3);
  assert(lo<=value&&value<=hi);
  if(value===99)opaque++;
  if(value<0)negative++;
  data.push(...[value,lo,hi].map(x=>Math.round(x*10000)));
}
assert.equal(opaque,500);
assert.equal(negative,831);
const lines=[];
for(let i=0;i<data.length;i+=24)lines.push('  '+data.slice(i,i+24).join(','));
const out='// Voyager 2 PPS, KM005/PS1P01.TAB, columns 4–6 × 10000. See README.md.\n'+
  'window.PPS_SATURN=new Int32Array([\n'+lines.join(',\n')+'\n]);\n';
writeFileSync(new URL('profile.js',import.meta.url),out);
console.log(rows.length,'samples',Buffer.byteLength(out),'bytes');

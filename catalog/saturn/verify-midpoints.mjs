// Compare the shipped interpolation code to additional Horizons epochs.
// Query parameters and file names are documented in README.md.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const source=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const window={};
const code=['../../src/core/engine.js','../../src/voyages/gap-orbit.js','pan.js','daphnis.js'];
const sample=runInNewContext(code.map(source).join('\n')+'\n;gapVector',{window});
let n=0,largest=0;
for(const {name,begin,track,id} of Object.values(window.GAP_BODIES)){
  const start=Date.parse(begin+'Z')/86400000+2440587.5;
  for(const [role,column,target,center] of [['ship',0,-82,id],['orbit',6,id,699],['sun',12,10,id]]){
    const file=join(process.argv[2],name+'-'+role+'-half.txt');
    const text=readFileSync(file,'ascii');
    const has=(match,k)=>text.split(match)[1]?.split('\n')[0].includes('('+k+')');
    assert(has('Target body name:',target)&&has('Center body name:',center),role);
    for(const label of ['TDB','ICRF','KM-S','GEOMETRIC cartesian states'])assert(text.includes(label),role);
    const rows=text.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/);
    assert.equal(rows.length,36);
    for(const [index,row] of rows.entries()){
      const values=row.split(','),seconds=30+index*60;
      assert(Math.abs(+values[0]-start-seconds/86400)<1e-8);
      const v=sample(track,seconds,column);
      const error=Math.hypot(...v.slice(0,3).map((x,k)=>x-Number(values[2+k])))*1e6;
      assert(error<3,`${name} ${role} ${seconds} s differs by ${error} mm`);
      largest=Math.max(error,largest);
      n++;
    }
  }
}
assert.equal(n,216);
console.log(n,'independent midpoint comparisons. Maximum interpolation residual (mm)',largest);

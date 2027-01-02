// Repack SHAP5 without changing its topology. Verify the result with the
// actual browser decoder before writing the opt-in flight bundle.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {packShape} from '../pack-shape.mjs';
import {strict as assert} from 'node:assert';
const input=file=>readFileSync(join(process.argv[2],file),'ascii');
const sha=text=>createHash('sha256').update(text).digest('hex');
const source=input('ROS_CG_K050_OSPCLPS_N_V2.OBJ');
assert.equal(sha(source),'98d6e6cf435eb30c50b636752abe1949ca2ff488c2b4ccf9807b55d6162f3352');
const shape=packShape(source,{scale:32000,count:24877,triangles:49748,isolated:[4814]});

const horizons=input('comet-horizons.txt');
assert(horizons.includes('67P/Churyumov-Gerasimenko'));
assert(horizons.includes('Sun (10)'));
assert(horizons.includes('GEOMETRIC cartesian states'));
assert(horizons.includes('Ecliptic of J2000.0'));
assert(horizons.includes('AU-D'));
const rows=horizons.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/);
assert.equal(rows.length,2466);
const hash=sha(rows.join('\n')+'\n');
if(hash!=='0758e1bfee7e0793f4ce2c45d38deae3013df96d3d0329c14f6422b5c945adbd')
  throw Error('The Horizons solution changed. Inspect the new solution and update the checks before rebuilding.');
const start=2456018.5,step=3;
const daily=rows.map((row,i)=>{
  const r=row.split(',');
  assert.equal(Number(r[0]),start+i);
  const state=r.slice(2,8).map(Number);
  assert(state.every(Number.isFinite));
  return state;
});
const knots=daily.filter((_,i)=>i%step===0||i===daily.length-1).map(row=>row.map((x,i)=>Math.round(x*(i<3?1e10:1e12))));
// Third differences of the integer samples are small even at perihelion.
// Integer arithmetic on both ends restores the stored knots exactly.
const delta=knots.map((row,i)=>i<3?row:row.map((x,k)=>x-3*knots[i-1][k]+3*knots[i-2][k]-knots[i-3][k]));
const product={shape,start,end:start+daily.length-1,step,delta};
const script='// Rosetta OSIRIS SHAP5 + JPL Horizons K284/1. See catalog/comet/README.md.\nwindow.CG67='+JSON.stringify(product)+';\n';
const lib=path=>readFileSync(new URL('../../src/'+path,import.meta.url),'utf8');
const api=runInNewContext(lib('core/engine.js')+'\n'+script+lib('voyages/comet-data.js')+'\n;({cometState})',{window:{}});
let pos=0,vel=0;
daily.forEach((row,i)=>{
  const s=api.cometState(start+i);
  pos=Math.max(pos,Math.hypot(...s.pos.map((p,k)=>p-row[k]))*149597870.7);
  vel=Math.max(vel,Math.hypot(...s.vel.map((v,k)=>v-row[k+3]))*149597870.7/86400);
});
console.log('SHAP5 verified. Maximum daily differences from Horizons:',pos,'km and',vel*1000,'m/s');
assert(pos<12&&vel<.00025);
writeFileSync(new URL('67p.js',import.meta.url),script);

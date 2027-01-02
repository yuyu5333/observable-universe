// Repack SHAP5 without changing its topology. Verify the result with the
// actual browser decoder before writing the opt-in flight bundle.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {strict as assert} from 'node:assert';
const input=file=>readFileSync(join(process.argv[2],file),'ascii');
const sha=text=>createHash('sha256').update(text).digest('hex');
const source=input('ROS_CG_K050_OSPCLPS_N_V2.OBJ');
assert.equal(sha(source),'98d6e6cf435eb30c50b636752abe1949ca2ff488c2b4ccf9807b55d6162f3352');
const scale=32000;
const vertices=[],links=new Map(),sourceFaces=[];
for(const line of source.trim().split(/\r?\n/)){
  const [kind,...values]=line.trim().split(/\s+/);
  const p=values.map(Number);
  assert.equal(p.length,3);assert(p.every(Number.isFinite));
  if(kind==='v')vertices.push(p.map(x=>Math.round(x*scale)));
  else{
    assert.equal(kind,'f');
    const face=p.map(x=>x-1);
    sourceFaces.push(face);
    for(let i=0;i<3;i++)links.set(face[i]*65536+face[(i+1)%3],face[(i+2)%3]);
  }
}
assert.equal(vertices.length,24877);
assert.equal(links.size,49748*3);
const order=[],sequence=new Map(),stream=[];
function write(n){
  assert(n>=0&&Number.isSafeInteger(n));
  while(n>127){stream.push(128|(n&127));n>>>=7}
  stream.push(n);
}
function introduce(v,predict){
  sequence.set(v,order.length);order.push(v);
  for(let i=0;i<3;i++){
    const d=vertices[v][i]-predict[i];
    write(d<0?-2*d-1:2*d);
  }
}
const todo=[];
function push(a,b,c){
  links.delete(a*65536+b);
  todo.push(b,a,c);
}
const [a,b,c]=sourceFaces[0];
for(const v of [a,b,c])introduce(v,[0,0,0]);
push(a,b,c);push(b,c,a);push(c,a,b);
// Walk across each edge. 0 means the neighboring face has already been
// visited. 1 introduces a vertex predicted as the opposite corner of a
// parallelogram. Other integers refer to an existing vertex by distance.
while(todo.length){
  const z=todo.pop(),y=todo.pop(),x=todo.pop(),v=links.get(x*65536+y);
  if(v===undefined){write(0);continue}
  if(sequence.has(v))write(order.length-sequence.get(v)+1);
  else{
    write(1);
    introduce(v,vertices[x].map((p,k)=>p+vertices[y][k]-vertices[z][k]));
  }
  links.delete(x*65536+y);
  push(y,v,x);push(v,x,y);
}
assert.equal(links.size,0);
// Vertex 4815 in the source OBJ is not referenced by any face.
assert(!sequence.has(4814));
introduce(4814,[0,0,0]);
assert.equal(order.length,vertices.length);
const shape={scale,count:order.length,triangles:sourceFaces.length,data:Buffer.from(stream).toString('base64')};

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
const api=runInNewContext(lib('core/engine.js')+'\n'+script+lib('voyages/comet-data.js')+'\n;({cometShape,cometState})',{atob,window:{}});
const model=api.cometShape();
for(let i=0;i<order.length;i++){
  for(let k=0;k<3;k++){
    assert.equal(Math.round(model.points[3*i+k]*scale),vertices[order[i]][k]);
  }
}
// A cyclic permutation of a face preserves the normal. A reversal fails.
function key(x,y,z){
  if(x<y&&x<z)return x+','+y+','+z;
  if(y<z)return y+','+z+','+x;
  return z+','+x+','+y;
}
const expected=new Set(sourceFaces.map(face=>key(...face)));
for(let i=0;i<model.faces.length;i+=3){
  assert(expected.delete(key(...Array.from(model.faces.subarray(i,i+3),x=>order[x]))));
}
assert.equal(expected.size,0);
let pos=0,vel=0;
daily.forEach((row,i)=>{
  const s=api.cometState(start+i);
  pos=Math.max(pos,Math.hypot(...s.pos.map((p,k)=>p-row[k]))*149597870.7);
  vel=Math.max(vel,Math.hypot(...s.vel.map((v,k)=>v-row[k+3]))*149597870.7/86400);
});
console.log('SHAP5 verified. Maximum daily differences from Horizons:',pos,'km and',vel*1000,'m/s');
assert(pos<12&&vel<.00025);
writeFileSync(new URL('67p.js',import.meta.url),script);

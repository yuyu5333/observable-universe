// Input files, retrieval parameters and attribution are in README.md.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {issFrames} from './iss-frames.mjs';
import {packShape} from '../pack-shape.mjs';

const read=file=>readFileSync(join(process.argv[2],file),'ascii');
const sha=text=>createHash('sha256').update(text).digest('hex');
const sources=[
  {name:'pan',id:618,mesh:'S18_Pan_30k.obj',count:13736,triangles:27468,
    begin:'2017-03-07T17:48:00',digests:[
      'd84f58bbbe50140b7cda07f28a2063715fefd33182707af4fc5b75cdb843f0e1',
      'e222c3a24454614cc695e0de6cb8149e5c2499ccdd5737ab5f7d193911ab9368',
      'c3a21b4b53cda5c7c60605ee573f321cbf98a2cc674c88d567b6768456e87ca3',
      '11d40f6c053f56dfd7ad311fb182a2dc664a11f465694ac28e98dcb6dcae4632'
    ]},
  {name:'daphnis',id:635,mesh:'S35_Daphnis_30k.obj',count:13465,triangles:26926,
    begin:'2017-01-16T13:03:00',digests:[
      'ac93394f2aa9dddf06fad52b57a2d2df5f74148e98a79434ee9f6a98874a633e',
      '44ee9ed9f989b2ead757b2eae3597f5b6952578a327392a50ce9661aebead94c',
      '3ef678caa1e76eda447abc4426368597a8111233aaa55d34469a5e26025a6fb6',
      '23e37c17f6a6b3fbc9b21273b934eb64c69794f3d1da9d25bdf2af42b9fe000b'
    ]}
];
function states(info,role,target,center,digest){
  const text=read(info.name+'-'+role+'.txt');
  for(const key of ['GEOMETRIC cartesian states','KM-S','ICRF','TDB','sat415_merged_DE437'])assert(text.includes(key),key);
  const has=(match,n)=>text.split(match)[1]?.split('\n')[0].includes('('+n+')');
  assert(has('Target body name:',target)&&has('Center body name:',center),'Check vector origin');
  const rows=text.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/).map(s=>s.trim());
  assert.equal(rows.length,37);
  assert.equal(sha(rows.join('\n')+'\n'),digest,'Inspect changes to the Horizons solution');
  const start=Date.parse(info.begin+'Z')/86400000+2440587.5;
  return rows.map((line,i)=>{
    const r=line.split(',');
    assert(Math.abs(+r[0]-start-i/1440)<1e-8);
    const v=r.slice(2,8).map(Number);
    assert(v.every(Number.isFinite));
    return v.map((n,k)=>+n.toFixed(k<3?6:9));
  });
}
for(const info of sources){
  const {name,id,mesh,digests,count,triangles,begin}=info;
  const source=read(mesh);
  assert.equal(sha(source),digests[0],mesh);
  const shape=packShape(source,{count,triangles,scale:1000});
  const ship=states(info,'ship',-82,id,digests[1]);
  const orbit=states(info,'orbit',id,699,digests[2]);
  const sun=states(info,'sun',10,id,digests[3]);
  const track=ship.map((row,i)=>[...row,...orbit[i],...sun[i]]);
  const exposures=issFrames(info,process.argv[2]);
  const data=JSON.stringify({name,id,shape,begin,track,exposures});
  const script='// Cassini ISS shapes and Horizons vectors. See catalog/saturn/README.md.\n'+
    '(window.GAP_BODIES ||= {}).'+name+'='+data+';\n';
  writeFileSync(new URL(name+'.js',import.meta.url),script);
  console.log(name,triangles,'original triangles, compressed bytes:',gzipSync(script).length);
}

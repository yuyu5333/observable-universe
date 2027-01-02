// Input files and column units are documented alongside this builder.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
function raw(name,digest){
  const data=readFileSync(join(process.argv[2],name));
  assert.equal(createHash('sha256').update(data).digest('hex'),digest,'Check the release and selection for '+name);
  return data.toString('ascii').trim().split(/\r?\n/);
}
const models={
  1:'a962600501741588e17ac133d60040ca686c62a2e5f07100f9eeeec3be1bc4f3',
  2:'0e89177229a16eecf84a2f69336a27349adb0151c34637b0191ba16fa173b5c1',
  15:'5a59b5d0f517aa3fbe972855c5d2942e9a598727d1bfde3ab171d394d826b5c4'
};
const columns=['star_age','star_mass','log_L','log_Teff','log_R','center_h1','center_he4','center_c12','center_o16','phase'];
const factors=[100,1e5,1e5,1e5,1e5,1e5,1e5,1e5,1e5,1];
function track(mass){
  const lines=raw(String(100*mass).padStart(5,'0')+'M.track.eep',models[mass]);
  assert(lines[0].trim().endsWith('1.2')&&lines[1].trim().endsWith('7503'));
  const fields=i=>lines[i].slice(1).trim().split(/\s+/);
  assert.deepEqual(fields(4).map(Number),[.2703,.0142857,0,0,0]);
  const [initial,count,,width]=fields(7).map(Number);
  assert.equal(initial,mass);
  assert.equal(count,mass===15?808:1710);
  const eep=fields(8).slice(1).map(Number);
  assert.equal(eep.at(-1),count);
  const slots=columns.map(name=>fields(11).indexOf(name));
  assert.deepEqual(slots,[0,1,6,11,13,51,52,53,55,76]);
  const last=Array(columns.length).fill(0);
  const delta=[];
  for(const line of lines.slice(12)){
    const row=line.trim().split(/\s+/);
    assert.equal(row.length,width);
    const values=slots.map((k,i)=>Math.round(Number(row[k])*factors[i]));
    assert(values.every(Number.isSafeInteger));
    assert(values[0]>last[0]);
    for(let i=0;i<values.length;i++){
      delta.push(values[i]-last[i]);last[i]=values[i];
    }
  }
  assert.equal(delta.length,count*columns.length);
  return {eep,delta};
}
const tracks={};
for(const mass of Object.keys(models))tracks[mass]=track(Number(mass));
const gaia=raw('gaia_hr.csv','9b91b6dc1299996c60e94247cad83ca34d8a99ea338af1bb9a8c2e739842a218');
assert.equal(gaia.shift(),'source_id,teff_gspphot,lum_flame');
assert.equal(gaia.length,2715);
const stars=[];
let previous=0n;
for(const line of gaia){
  const [id,t,l]=line.split(',');
  assert(/^\d+$/.test(id)&&BigInt(id)>previous);
  assert(+t>0&&+l>0);
  stars.push([id,Math.round(t),Math.round(1e4*Math.log10(+l))]);
  previous=BigInt(id);
}
const source='// MIST v1.2 / Gaia DR3. See catalog/stellar/README.md for selection, attribution and units.\n';
writeFileSync(new URL('tracks.js',import.meta.url),source+'window.LIFE_TRACKS='+JSON.stringify({tracks,factors,stars})+';\n');

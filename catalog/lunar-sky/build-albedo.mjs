// LROC WAC Hapke 566 nm reflectance from 84–112° E and 5–17° S.
// See README.md for product identifiers, byte ranges and registration.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Specify a folder with WAC-0450.rows and WAC-1350.rows.');
const hash=createHash('sha256');
const width=28*76,height=12*76,pitch=width+1;
const field=Buffer.alloc(height*pitch);
for(const code of ['0450','1350']){
  const rows=readFileSync(join(dir,'WAC-'+code+'.rows'));
  hash.update(rows);
  const west=code==='0450';
  const src=west?84*76:0,dest=west?0:6*76,count=(west?6:22)*76;
  assert.equal(rows.length,height*27360);
  for(let j=0;j<height;j++)for(let i=0;i<count;i++){
    const value=rows.readFloatLE(27360*j+4*(src+i));
    assert(value>=0&&value<=.1);
    field[j*pitch+1+dest+i]=Math.round(2550*value);
  }
}
assert.equal(hash.digest('hex'),'7a68bf926ea27db2987205b201fdf20d93555956663effbd1daf4bdd5face5e4');
const png=fieldPNG(width,height,field);
const digest=b=>createHash('sha256').update(b).digest('hex');
const name='wac-'+digest(png).slice(0,12)+'.png';
writeFileSync(new URL(name,import.meta.url),png);
console.log(name,width,height,png.length,digest(field));

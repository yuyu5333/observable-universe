// Narrow-angle exposures during each 36-minute window. The fixed-width
// offsets are one-based START_BYTE values from the COISS index labels.
import {strict as assert} from 'node:assert';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const sets={
  pan:{volume:'COISS_2111',hash:'a3f8bed30e3ca42ae1ba0f61304cf1af3dc63aaf9fe15d05ec17c79022019077',
    path:'1867604117_1867668218',expected:9},
  daphnis:{volume:'COISS_2110',hash:'a5f0f4873444d79727738d1d97c2b5a3cb91badc747704affd5f80a98e1349a9',
    path:'1863231911_1863269539',expected:3}
};
const digest=buf=>createHash('sha256').update(buf).digest('hex');

// NAIF naif0012.tls, valid here for the two 2017 flybys only.
function tdbOffset(ms){
  const offset=37+32.184;
  const t=(ms-Date.UTC(2000,0,1,12))/1000+offset;
  const m=6.239996+1.99096871e-7*t;
  return offset+.001657*Math.sin(m+.01671*Math.sin(m));
}
export function issFrames({name,begin},dir){
  const {volume,hash,path,expected}=sets[name];
  const index=readFileSync(join(dir,volume+'.tab'));
  assert.equal(digest(index),hash,'Original PDS index with CRLF records required');
  const rows=[],start=Date.parse(begin+'Z');
  for(const line of index.toString('ascii').trimEnd().split(/\r?\n/)){
    const text=(offset,n)=>line.slice(offset-1,offset-1+n).trim();
    if(text(1629,24)!==name.toUpperCase()||text(849,4)!=='FULL'||text(2,1)!=='N')continue;
    const [date,clock]=text(700,22).split('T');
    const [year,ordinal]=date.split('-').map(Number);
    if(year!==2017)continue;
    const utc=new Date(Date.UTC(year,0,ordinal)).toISOString().slice(0,11)+clock;
    const ms=Date.parse(utc+'Z');
    const seconds=+((ms-start)/1000+tdbOffset(ms)).toFixed(6);
    if(!Number.isFinite(seconds)||seconds<0||seconds>2160)continue;
    const [y,x]=text(1910,23).split(',').map(Number);
    if(!(y>=1&&y<=1024&&x>=1&&x<=1024))continue;
    const id=text(2,13);
    assert.match(id,/^N\d{10}_\d$/);
    assert.equal(text(27,48),`data/${path}/${id}.IMG`);
    const row={id,utc,seconds,filters:text(643,5)+' / '+text(651,5),
      north:+text(1874,11),phase:+text(1886,11),scale:+text(1898,11),
      line:y,sample:x,km:+text(2601,14)};
    assert(row.km>22000&&row.km<33000&&row.phase>0&&row.phase<180);
    assert(row.scale>.12&&row.scale<.2&&row.north>=0&&row.north<360);
    rows.push(row);
  }
  assert.equal(rows.length,expected);
  const folder=new URL('iss/',import.meta.url);
  mkdirSync(folder,{recursive:true});
  for(const row of rows){
    const bytes=readFileSync(join(dir,row.id+'_med.jpg'));
    assert(bytes[0]===255&&bytes[1]===216&&bytes.length<32000);
    row.digest=digest(bytes).slice(0,12);
    writeFileSync(new URL(row.id+'-'+row.digest+'.jpg',folder),bytes);
  }
  return rows.sort((a,b)=>a.seconds-b.seconds);
}

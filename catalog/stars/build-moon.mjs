// Match the on-foot renderer's cutoff exactly, retaining HYG row references.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

const source=readFileSync(new URL('star-data.js',import.meta.url),'utf8');
const all=JSON.parse(source.match(/window\.STARS\s*=\s*(\[[^;]+\])/)[1]);
assert.equal(all.length%5,0);
const rows=[];
for(let i=0;i<all.length;i+=5)if(all[i+3]<=6.3){
  rows.push(all[i],all[i+1],i/5,all[i+3],all[i+4]);
}
const head=source.split('// RA (deg)')[0];
const content=head+'// RA (deg), Dec (deg), source row, visual magnitude, B-V. See source.md.\n'+
  'window.LUNAR_STARS='+JSON.stringify(rows)+';\n';
writeFileSync(new URL('moon-stars.js',import.meta.url),content);
console.log(rows.length/5+' stars, '+content.length+' bytes.');

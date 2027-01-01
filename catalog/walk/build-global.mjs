// Store all NASA SVS 4720 LOLA samples losslessly as eight lazy tiles.
// Input is the same unsigned TIFF as ../moon/build-relief.mjs.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fieldPNG} from '../field.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=readFileSync(process.argv[2]);
assert.equal(sha(raw),'45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62');
const ifd=raw.readUInt32LE(4),tags=new Map();
for(let k=0;k<raw.readUInt16LE(ifd);k++){
  const j=ifd+2+12*k;
  tags.set(raw.readUInt16LE(j),raw.readUInt32LE(j+8));
}
const n=1440,rows=tags.get(273);
assert.equal(tags.get(256),4*n);assert.equal(tags.get(257),2*n);
const page=new URL('../../index.html',import.meta.url);
let html=readFileSync(page,'utf8');
const tagsOut=[];
for(let i=0;i<8;i++){
  const ox=(i%4)*n,oy=(i>>2)*n,size=n+1;
  const data=Buffer.alloc(2*n*size);
  for(let j=0;j<n;j++){
    const offset=raw.readUInt32LE(rows+4*(oy+j))+ox*2;
    let prev=0;
    for(let k=0;k<n;k++){
      const value=raw.readUInt16LE(offset+2*k)-20000,delta=value-prev;
      assert(value>=-32768&&value<32768&&delta>=-32768&&delta<32768);
      const p=j*size+1+k;
      data[p]=delta&255;data[p+n*size]=(delta>>8)&255;
      prev=value;
    }
  }
  const png=fieldPNG(n,n*2,data),name='lola-'+i+'-'+sha(png).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),png);
  console.log(name,png.length,sha(data));
  tagsOut.push('<img hidden alt="" id="moon-grid-'+i+'" data-map="catalog/walk/'+name+'">');
}
const re=/<!-- lunar-grid -->[\s\S]*?<!-- end-lunar-grid -->/;
assert(re.test(html));
writeFileSync(page,html.replace(re,'<!-- lunar-grid -->\n'+tagsOut.join('\n')+'\n<!-- end-lunar-grid -->'));

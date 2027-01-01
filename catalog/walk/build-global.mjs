// Store all NASA SVS 4720 LOLA samples losslessly as 30° regions.
// Input is the same unsigned TIFF as ../moon/build-relief.mjs.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {packMoonRegion} from '../moon/pack.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const raw=readFileSync(process.argv[2]);
assert.equal(sha(raw),'45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62');
const ifd=raw.readUInt32LE(4),tags=new Map();
for(let k=0;k<raw.readUInt16LE(ifd);k++){
  const j=ifd+2+12*k;
  tags.set(raw.readUInt16LE(j),raw.readUInt32LE(j+8));
}
const n=480,rows=tags.get(273);
assert.equal(tags.get(256),12*n);assert.equal(tags.get(257),6*n);
mkdirSync(new URL('regions/',import.meta.url),{recursive:true});
const page=new URL('../../index.html',import.meta.url);
let html=readFileSync(page,'utf8');
const tagsOut=[];
for(let i=0;i<72;i++){
  const ox=(i%12)*n,oy=Math.floor(i/12)*n;
  const data=Buffer.alloc(2*n*n);
  for(let j=0;j<n;j++){
    const offset=raw.readUInt32LE(rows+4*(oy+j))+ox*2;
    for(let k=0;k<n;k++){
      const value=raw.readUInt16LE(offset+2*k)-20000;
      data.writeInt16LE(value,2*(j*n+k));
    }
  }
  const png=packMoonRegion(data,n),name='regions/lola-'+i+'-'+sha(png).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),png);
  console.log(name,png.length,sha(data));
  tagsOut.push('<img hidden alt="" id="moon-grid-'+i+'" data-map="catalog/walk/'+name+'" data-bytes="'+png.length+'">');
}
// At the poles one footprint intersects all twelve longitudes. Serve
// the same samples in a narrow strip so a short visit needs one request.
for(const [key,y] of [['north',0],['south',2800]]){
  const w=5760,h=80,data=Buffer.alloc(2*w*h);
  for(let j=0;j<h;j++){
    const at=raw.readUInt32LE(rows+4*(y+j));
    for(let i=0;i<w;i++)data.writeInt16LE(raw.readUInt16LE(at+2*i)-20000,2*(j*w+i));
  }
  const png=packMoonRegion(data,w,960);
  const name='regions/'+key+'-'+sha(png).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),png);
  console.log(name,png.length,sha(data));
  tagsOut.push('<img hidden alt="" id="moon-cap-'+key+'" data-map="catalog/walk/'+name+'" data-bytes="'+png.length+'">');
}
const re=/<!-- lunar-grid -->[\s\S]*?<!-- end-lunar-grid -->/;
assert(re.test(html));
writeFileSync(page,html.replace(re,'<!-- lunar-grid -->\n'+tagsOut.join('\n')+'\n<!-- end-lunar-grid -->'));

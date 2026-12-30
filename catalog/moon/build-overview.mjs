// Only the optional data rebuild needs a JPEG decoder. The browser and
// the standalone build read these 4-bit samples directly from the page.
import { createRequire } from 'node:module';
import { readFileSync,writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
const sharp=createRequire(import.meta.url)('sharp');
const page=new URL('../../index.html',import.meta.url);
const html=readFileSync(page,'utf8');
const src=html.match(/id="lroc" data-map="(catalog\/moon\/lroc-[a-f0-9]{12}\.jpg)"/)[1];
const bytes=readFileSync(new URL(src,page));
assert(src.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
const {data,info}=await sharp(bytes).raw().toBuffer({resolveWithObject:true});
assert.deepEqual([info.width,info.height,info.channels],[2048,1024,3]);

const packed=Buffer.alloc(256*128/2);
for(let i=0;i<256*128;i++){
  const x=(i%256)*8,y=Math.floor(i/256)*8;
  let total=0;
  for(let dy=0;dy<8;dy++)for(let dx=0;dx<8;dx++){
    const p=((y+dy)*2048+x+dx)*3;
    total+=.299*data[p]+.587*data[p+1]+.114*data[p+2];
  }
  const value=Math.max(0,Math.min(15,Math.round((total/64-110)/9)));
  packed[i>>1]|=value<<((i&1)*4);
}
const overview='\n  data-lunar-overview="'+packed.toString('base64')+'"';
writeFileSync(page,html.replace(/(id="lroc" data-map="[^"]+")(?:\s+data-lunar-overview="[^"]+")?/,(_,tag)=>tag+overview));
console.log('LROC overview',packed.length,'bytes',createHash('sha256').update(packed).digest('hex'));

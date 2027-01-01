// A fourfold reduction along both axes of the three source fields.
// The file stores physical heights, never the appearance of a lit ridge.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
import {fieldPNG} from '../field.mjs';
const root=new URL('../../',import.meta.url);
const page=readFileSync(new URL('index.html',root),'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
const fields=[];
for(const [key,w,h] of [['height',3584,1536],['orbit',1152,1152],['albedo',2128,912]]){
  const path=page.match(new RegExp('id="rise-'+key+'" data-map="(catalog/lunar-sky/[a-z]+-[a-f0-9]{12}.png)"'))[1];
  const png=readFileSync(new URL(path,root));
  assert(path.includes(sha(png).slice(0,12)));
  const data=inflateSync(png.subarray(41,-16)),hills=key!=='albedo';
  assert.equal(data.length,(w+1)*h*(hills?2:1));
  const cols=w/4,rows=h/4,n=cols*rows;
  const sums=new Int32Array(n),above=new Int32Array(w);
  for(let y=0;y<h;y++){
    let t=0;
    for(let x=0;x<w;x++){
      const k=y*(w+1)+x+1;
      const delta=(data[k]|data[k+h*(w+1)]<<8)<<16>>16;
      t+=delta;
      const value=key==='height'?(above[x]+=t):key==='orbit'?t/2:data[k];
      assert(Math.abs(value)<13000);
      sums[(y>>2)*cols+(x>>2)]+=hills?value*2:value;
    }
  }
  const out=Buffer.alloc(n*(hills?2:1));
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=y*cols+x;
    const z=sums[i]=Math.round(sums[i]/(hills?32:16));
    if(hills){
      const d=z-(x?sums[i-1]:0)-(y?sums[i-cols]:0)+(x&&y?sums[i-cols-1]:0);
      assert(d>=-32768&&d<=32767);
      out[i]=d&255;out[i+n]=d>>8;
    }else out[i]=z;
  }
  fields.push(out);
}
const bytes=Buffer.concat(fields),w=896,h=Math.ceil(bytes.length/w);
const packed=Buffer.alloc((w+1)*h);
for(let j=0;j<h;j++)bytes.copy(packed,j*(w+1)+1,j*w,(j+1)*w);
const png=fieldPNG(w,h,packed);
const file='preview-'+sha(png).slice(0,12)+'.png';
writeFileSync(new URL(file,import.meta.url),png);
console.log(file,w,h,png.length,sha(packed));

// Rebuild the optional relief insets from the byte ranges in README.md.
// Rounded integer meters relative to the same radius as the world map.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {inflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {packMoonRegion} from '../moon/pack.mjs';
const root=process.argv[2];
if(!root)throw Error('Pass the folder containing the original row and tile ranges.');
const digest=b=>createHash('sha256').update(b).digest('hex');
const sources=createHash('sha256');
function read(name){
  const bytes=readFileSync(join(root,name));
  sources.update(bytes);
  return bytes;
}
// Average the 566 nm samples over each 1/38-degree cell. The Copernicus
// crop starts halfway through both a source row and a source column.
function reflectance(id){
  const bytes=readFileSync(join(root,id+'-wac.rows'));
  const south=id==='tycho',w=south?228:171,h=171;
  const from=south?5757:5139;
  assert.equal(digest(bytes),south?'a7f73d266a7d7ae9108dc52da8488ec91dc5cb2293b84d3e85a6e93264dfd119':
    '92975ae52b4728fdb2fef1114817d7e432b93e12da28bf4a16f16ea91bc92cb0');
  const weights=south?[.5,.5]:[.25,.5,.25];
  const out=Buffer.alloc(w*h);
  for(let j=0;j<h;j++){
    let last=0;
    for(let i=0;i<w;i++){
      let value=0;
      for(let y=0;y<weights.length;y++)for(let x=0;x<weights.length;x++){
        const pos=27360*(j*2+y)+4*(from+i*2+x);
        const sample=bytes.readFloatLE(pos);
        assert(sample>=0&&sample<.125);
        value+=weights[x]*weights[y]*sample;
      }
      const code=Math.round(2040*value);
      out[j*w+i]=code-last;
      last=code;
    }
  }
  return out;
}
const files=[];
function field(name,w,h){
  const raw=Buffer.alloc(w*h*2);
  let min=Infinity,max=-Infinity,count=0;
  return {
    set(x,y,height){
      assert(Number.isFinite(height)&&Math.abs(height)<12000&&x>=0&&x<w&&y>=0&&y<h);
      const m=Math.round(height);
      min=Math.min(min,m);max=Math.max(max,m);count++;
      raw.writeInt16LE(m,2*(w*y+x));
    },
    finish(){
      assert.equal(count,w*h);
      const trailer=name==='south-pole'?null:reflectance(name);
      const png=packMoonRegion(raw,w,w,trailer);
      assert(png.length<1e6);
      const file=name+'-'+digest(png).slice(0,12)+'.png';
      files.push({file,png});
      console.log(file,w,h,png.length,png.readUInt32BE(20),min,max,digest(raw));
    }
  };
}
// Each 3-degree strip starts at 240 E in the 256 samples/degree product.
// Row zero of the crops is 41 S for Tycho and 11.875 N for Copernicus.
for(const [id,left,w] of [['tycho',345.75,1536],['copernicus',337.625,1152]]){
  const h=1152,tile=field(id,w,h);
  for(let j=0;j<6;j+=3){
    const rows=read(id+'-'+j+'.rows'),width=120*256;
    assert.equal(rows.length,width*768*4);
    for(let y=0;y<768;y++){
      const v=j*256+y-192;
      if(v<0||v>=h)continue;
      let p=(width*y+(left-240)*256)*4;
      for(let x=0;x<w;x++,p+=4)tile.set(x,v,rows.readFloatLE(p)*1000);
    }
  }
  tile.finish();
}
// The first BigTIFF directory describes the full-resolution surface.
// The lower-resolution overviews have their own tile tables.
const header=read('polar-head.bin');
assert.equal(header.toString('ascii',0,2),'II');
assert.equal(header.readUInt16LE(2),43);
const u64=i=>Number(header.readBigUInt64LE(i)),ifd=u64(8);
const fields={};
for(let i=0;i<u64(ifd);i++){
  const t=ifd+8+20*i;
  fields[header.readUInt16LE(t)]=t+12;
}
for(const [id,expected] of [[256,7600],[257,7600],[258,32],[259,8],[317,3],[322,512],[323,512],[339,3]]){
  assert.equal(header.readUInt16LE(fields[id]),expected);
}
const offset=i=>u64(u64(fields[324])+i*8);
const length=i=>header.readUInt32LE(u64(fields[325])+i*4);
const pole=field('south-pole',1536,1536);
const origin=(7600-1536)/2;
for(let ty=5;ty<=9;ty++){
  const strip=read('polar-'+ty+'.tiles'),start=offset(ty*15+5);
  for(let tx=5;tx<=9;tx++){
    const i=ty*15+tx,a=offset(i)-start;
    const b=inflateSync(strip.subarray(a,a+length(i)));
    assert.equal(b.length,512*2048);
    const value=Buffer.alloc(4);
    for(let j=0;j<512;j++){
      const y=ty*512+j-origin;
      if(y<0||y>=1536)continue;
      // TIFF floating-point prediction differences run across byte
      // planes, starting again at each row. The high byte plane comes first.
      const row=j*2048;
      for(let p=row+1;p<row+2048;p++)b[p]+=b[p-1];
      for(let k=0;k<512;k++){
        const x=tx*512+k-origin;
        if(x<0||x>=1536)continue;
        for(let q=0;q<4;q++)value[q]=b[row+k+q*512];
        pole.set(x,y,value.readFloatBE(0));
      }
    }
  }
}
pole.finish();
const checksum=sources.digest('hex');
assert.equal(checksum,'b7fc16ecc8ccf44d10a65ee66090c090af88e1bc5066006a9e6655fbd70f3b6b');
for(const {file,png} of files)writeFileSync(new URL(file,import.meta.url),png);

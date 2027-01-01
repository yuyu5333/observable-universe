// Exact windows of the existing LOLA tiles. Ship only terrain that can
// enter a replay camera. Decode the same data as the global flight map.
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fieldPNG} from '../field.mjs';
import {globalField} from '../walk/read-global.mjs';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const grid=globalField();
function height(x,y){
  return grid[y*5760+x];
}
for(const [key,west,north,degrees] of [['orbit',80,21,72],['crisium',56,25,12]]){
  const size=16*degrees,pitch=size+1,field=Buffer.alloc(2*size*pitch);
  const ox=(west+180)*16,oy=(90-north)*16;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const z=height(ox+i,oy+j),d=z-(i?height(ox+i-1,oy+j):0);
    const k=j*pitch+i+1;
    field[k]=d&255;field[k+size*pitch]=(d>>8)&255;
  }
  const png=fieldPNG(size,2*size,field);
  const name=key+'-'+digest(png).slice(0,12)+'.png';
  writeFileSync(new URL(name,import.meta.url),png);
  console.log(name,png.length,digest(field));
}

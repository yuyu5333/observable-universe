import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// Use one body-fixed frame and one source for the occulting outline
// and the close-range mesh. Coordinates are in kilometers.
export function phobosShape(directory){
  // This reader only accepts the pinned, single-segment, type-2 DSK.
  // Its DAS little-endian double cluster starts at record 5. The first
  // 24 doubles describe the segment and the next 10 its spatial bounds.
  // The integer cluster starts at record 3227 (DLA header + type-2 sizes).
  const kernel=readFileSync(join(directory,'phobos_2014_09_22.bds'));
  assert.equal(createHash('sha256').update(kernel).digest('hex'),'8f8fe4ea2dc97355d37279ee8136a974015a0d1b5f1199f43678ba5ad03fd2b6');
  assert.equal(kernel.toString('ascii',0,7),'DAS/DSK');
  const integer=i=>kernel.readInt32LE(3226*1024+i*4);
  const real=i=>kernel.readDoubleLE(4096+i*8);
  assert.deepEqual(Array.from({length:6},(_,i)=>real(i)),[401,401,2,2,10021,1]);
  const count=integer(11),faces=integer(12);
  assert.equal(count,137439);assert.equal(faces,274874);
  const vertex=Array.from({length:count},(_,i)=>[0,1,2].map(j=>real(34+3*i+j)));
  const plates=new Int32Array(faces*3);
  for(let k=0;k<plates.length;k++){
    const n=integer(21+k)-1;
    assert(n>=0&&n<count);
    plates[k]=n;
  }
  return {count,faces,vertex,plates};
}

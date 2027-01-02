// Preserve vertex positions to the chosen precision and check every oriented face.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

export function packShape(source,{scale,count,triangles,isolated=[]}){
  const vertices=[],links=new Map(),sourceFaces=[];
  for(const line of source.trim().split(/[\r\n]+/)){
    const [kind,...values]=line.trim().split(/\s+/);
    const p=values.map(Number);
    assert.equal(p.length,3);assert(p.every(Number.isFinite));
    if(kind==='v')vertices.push(p.map(x=>Math.round(x*scale)||0));
    else{
      assert.equal(kind,'f');
      const face=p.map(x=>x-1);
      sourceFaces.push(face);
      for(let i=0;i<3;i++)links.set(face[i]*65536+face[(i+1)%3],face[(i+2)%3]);
    }
  }
  assert.equal(vertices.length,count);
  assert(count<65536);
  assert.equal(sourceFaces.length,triangles);
  assert.equal(links.size,triangles*3);
  const order=[],sequence=new Map(),stream=[];
  function write(n){
    assert(n>=0&&Number.isSafeInteger(n));
    while(n>127){stream.push(128|(n&127));n>>>=7}
    stream.push(n);
  }
  function introduce(v,predict){
    sequence.set(v,order.length);order.push(v);
    for(let i=0;i<3;i++){
      const d=vertices[v][i]-predict[i];
      write(d<0?-2*d-1:2*d);
    }
  }
  const todo=[];
  function push(a,b,c){
    links.delete(a*65536+b);
    todo.push(b,a,c);
  }
  const [a,b,c]=sourceFaces[0];
  for(const v of [a,b,c])introduce(v,[0,0,0]);
  push(a,b,c);push(b,c,a);push(c,a,b);
  // Walk across each edge. 0 means the neighboring face has already been
  // visited. 1 introduces a vertex predicted as the opposite corner of a
  // parallelogram. Other integers refer to an existing vertex by distance.
  while(todo.length){
    const z=todo.pop(),y=todo.pop(),x=todo.pop(),v=links.get(x*65536+y);
    if(v===undefined){write(0);continue}
    if(sequence.has(v))write(order.length-sequence.get(v)+1);
    else{
      write(1);
      introduce(v,vertices[x].map((p,k)=>p+vertices[y][k]-vertices[z][k]));
    }
    links.delete(x*65536+y);
    push(y,v,x);push(v,x,y);
  }
  assert.equal(links.size,0);
  for(const i of isolated){
    assert(!sequence.has(i));introduce(i,[0,0,0]);
  }
  assert.equal(order.length,vertices.length);
  const shape={scale,count:order.length,triangles:sourceFaces.length,data:Buffer.from(stream).toString('base64')};

  const decoder=readFileSync(new URL('../src/voyages/body-shape.js',import.meta.url),'utf8');
  const unpack=runInNewContext(decoder+'\n;decodeBodyShape',{atob});
  const model=unpack(shape,isolated.length);
  for(let i=0;i<order.length;i++){
    for(let k=0;k<3;k++){
      assert.equal(Math.round(model.points[3*i+k]*scale),vertices[order[i]][k]);
    }
  }
  // A cyclic permutation of a face preserves the normal. A reversal fails.
  function key(x,y,z){
    if(x<y&&x<z)return x+','+y+','+z;
    if(y<z)return y+','+z+','+x;
    return z+','+x+','+y;
  }
  const expected=new Set(sourceFaces.map(face=>key(...face)));
  for(let i=0;i<model.faces.length;i+=3){
    assert(expected.delete(key(...Array.from(model.faces.subarray(i,i+3),x=>order[x]))));
  }
  assert.equal(expected.size,0);
  return shape;
}

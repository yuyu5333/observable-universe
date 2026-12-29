// Run with node test.mjs. Only built-in modules are needed.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { strict as assert } from 'node:assert';
const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
const html = read('index.html');
assert(html.includes('lang="en"'));
const scripts = Array.from(html.matchAll(/<script src="([^"]+)"/g),m=>m[1]);
const code = scripts.map(read);
const headless = code.slice(0,scripts.indexOf('scene.js')).join('\n')
  .split('const canvas=$(\'#scene\')')[0];
runInNewContext(headless + `
  const stars=window.STARS, galaxies=window.GALAXIES;
  assert.equal(stars.length,24577*5);
  assert.equal(galaxies.length,43390*3);
  for(const [data,stride] of [[stars,5],[galaxies,3]]){
    assert(data.every(Number.isFinite));
    for(let i=0;i<data.length;i+=stride){
      assert(data[i]>=0 && data[i]<360 && abs(data[i+1])<=90);
      assert(data[i+2]>0 && (i===0||data[i+2]>=data[i+2-stride]));
    }
  }
  assert.equal(new Set(catalog.map(o=>o.id)).size,catalog.length);
  assert.equal(stages.length,7);
  assert.equal(objects.length,48);
  assert.equal(bodies.length,9);
  assert(shells[0].ly<shells[1].ly);
  for(const o of objects){
    assert(namesByScene[o.stage].includes(o.id));
    assert(abs(hypot(...position(o,o.stage))*scales[o.stage]/o.ly-1)<1e-6);
    assert(o.ly>0 && o.ly<horizon);
  }
  for(let i=0;i<stages.length;i++){
    const c=camera(500,300,250,...angles[i].slice(0,2),3.2,centers[i],angles[i][2]);
    const p=c.project(centers[i]);
    assert(abs(p.x-500)<.001 && abs(p.y-300)<.001);
    for(const id of namesByScene[i])assert(byId(id),id);
    const data=getBuffer(i);
    assert.equal(data.length%8,0);
    assert(data.length>0 && data.every(Number.isFinite));
    if(i===3)assert(data.length>7000*8,'Local Group galaxies missing');
    console.log(stages[i].name,data.length/8,'render samples');
  }
`,{window:{},document:{querySelectorAll:()=>[]},matchMedia:()=>({matches:true}),console,assert});
console.log('Atlas checks passed.');

// Run directly for the flight dynamics or via the atlas integration suite.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {createContext,runInContext} from 'node:vm';
import {strict as assert} from 'node:assert';

const file=path=>new URL('../'+path,import.meta.url);
const read=path=>readFileSync(file(path),'utf8');
const env=createContext({atob,assert,console,URLSearchParams,byId:()=>({p:[1,0,0]})});
const run=code=>runInContext(code,env);
const load=path=>runInContext(read(path),env,{filename:path});
run('globalThis.window=globalThis');
load('src/core/engine.js');
load('src/solar/saturn-globe.js');
load('src/solar/saturn.js');
load('catalog/saturn/profile.js');
{
  const product='catalog/saturn/vims.js';
  assert(existsSync(file(product)),'The flight needs the 1 km Cassini scan');
  load(product);
  load('src/voyages/optics.js');
  const source=run('readVims');
  assert.equal(source(71999.9),null);
  assert.equal(source(142500.1),null);
  assert.equal(source(NaN),null);
  assert.equal(source(128000).tau,.5998);
  assert.equal(source(128001).tau,.6722);
  assert.equal(source(133570).tau,-.0038,'keep the signed estimate in a gap');
  assert.equal(source(72075).flags,2,'interpolated by the archive');
  assert.equal(source(99047).flags,1,'substituted upper detection threshold');
  assert.equal(source(99047).maxTau,4.403);
  assert.equal(source(142500).minTau,.0062);
  // Independent digest over ASCII columns 4, 5, 6 (x10000) and 14 from PDS.
  const digest=createHash('sha256');
  for(let r=72000;r<=142500;r++){
    const {tau,maxTau,minTau,flags}=source(r);
    digest.update([tau,maxTau,minTau].map(t=>Math.round(t*1e4)).join(',')+','+flags+'\n');
  }
  assert.equal(digest.digest('hex'),'6898baa9753356c92c7d3ddb738765080613acdb712963511ec3d3acae41a119');
  assert(gzipSync(read(product)).length<170000,'the optional profile stays compact on mobile');
  console.log('Cassini VIMS optical depths, detection limits and flags match all 70,501 source rows.');
}
{
  assert(existsSync(file('src/voyages/ring-flight.js')),'Approach and cross the selected plane continuously');
  load('src/voyages/flight-math.js');
  load('src/voyages/ring-flight.js');
  run(`{
    assert.equal(ringTarget('128001'),128001);
    for(const bad of [null,'NaN',0,'Infinity',72000-1,142501])assert.equal(ringTarget(bad),128000);
    const oa=ringMeasure(128001);
    assert.equal(oa.cassini.tau,.6722);
    assert.equal(oa.pps[0],.4802);
    assert.equal(oa.ppsRadius,128000);
    assert.equal(ringMeasure(105000).pps[0],99);
    assert(ringMeasure(128000).speed>17.21&&ringMeasure(128000).speed<17.22);
    assert(ringMeasure(105000).speed>oa.speed);
    assert(ringMeasure(128000).blocked>.45&&ringMeasure(128000).blocked<.46);
    assert.equal(ringMeasure(133570).blocked,0);
    assert.equal(ringMeasure(165000).cassini,null);
    for(const target of [72000,80000,105000,119000,128001,133570,142500]){
      const s={target};
      let prev=ringFlightAt(s,0),inside=0,crossings=0;
      for(let i=1;i<=ringDuration*25;i++){
        const p=ringFlightAt(s,i/25);
        assert([p.x,p.r,p.h,p.yaw,p.pitch,p.roll,p.lens].every(Number.isFinite));
        assert(hypot(p.r,p.h/1000)>65500,'avoid Saturn');
        if(abs(p.h)<5){
          inside++;
          assert(abs(p.r-target)<.001,'meet the selected ring, within a meter');
        }
        if(prev.h>0&&p.h<=0)crossings++;
        assert(abs(Math.asinh(p.h)-Math.asinh(prev.h))<.1,'do not skip height scales');
        const b=voyageAxes(p);
        assert(abs(dot(b.right,b.up))+abs(dot(b.up,b.forward))<1e-7);
        assert(abs(dot(b.forward,b.forward)-1)<1e-7);
        assert(dot(b.forward,voyageAxes(prev).forward)>.998);
        prev=p;
      }
      assert(inside>=450,'at least 18 seconds among modeled ice');
      assert.equal(crossings,1);
      assert(prev.h< -1000000);
      const ice=ringFlightAt(s,52);
      assert(abs(ice.h)<1&&abs(ice.r-target)<.0001);
      s.manual={...ice,yaw:PI/2,pitch:0};
      const start=s.manual.x;
      moveRingPilot(s,{forward:1,right:0,up:0},1);
      assert(s.manual.x>start+1&&abs(ice.r-s.manual.r)<.001,'thrust follows gaze');
    }
  }`);
  console.log('Ring heights, physical crossings, two independent optical depths and steering passed.');
}
{
  const {bundles}=await import('../web/entries.mjs');
  const html=read('index.html');
  for(const feature of ['voyage','rings']){
    assert(bundles['web/'+feature+'.js'],'Missing on-demand flight bundle '+feature);
    assert(html.includes('data-terrain="web/'+feature+'.js?'));
    assert(!html.includes('src="web/'+feature+'.js?'));
    assert(!html.includes('href="web/'+feature+'.js?'));
  }
  load('src/voyages/launch.js');
  load('src/voyages/playback.js');
  run(`{
    const params=q=>new URLSearchParams(q);
    assert.equal(voyageLink(params('flight=rings&ring=92001')).id,'rings');
    for(const text of ['flight=earth','flight=__proto__','flight=rings&v=0','flight=rings&visit=moon','flight=../../sky'])
      assert(!voyageLink(params(text)));
    const start=readVoyageTime(params(''),86,false);
    assert(start.playing&&start.time===0);
    assert(!readVoyageTime(params(''),86,true).playing);
    assert.equal(readVoyageTime(params('t=94'),86,false).time,86);
    assert.equal(readVoyageTime(params('t=-5'),86,false).time,0);
    assert.equal(readVoyageTime(params('t=NaN'),86,false).time,0);
    const link=readVoyageTime(params('t=52.5&play=0&look=-2,1.01,1.4'),86,false);
    assert(!link.playing&&link.time===52.5&&link.yaw===-2&&link.pitch===1.01&&link.zoom===1.4);
    const state={...start,duration:86,rate:1};
    stepVoyageTime(state,10);
    assert(state.time>0&&state.time<=.1,'a suspended tab cannot skip a chapter');
    state.time=85.999;stepVoyageTime(state,.02);
    assert(!state.playing&&state.time===86);
    stepVoyageTime(state,.02);assert.equal(state.time,86);
  }`);
  console.log('On-demand flight routes, paused links, motion preference and final frame passed.');
}
{
  assert(run('typeof voyageSnapshot')==='function','Locations should reopen paused at the exact frame');
  run(`{
    const state={route:{id:'rings'},target:119000,time:52.38,yaw:.31,pitch:-.2,zoom:1.31,rate:.5};
    const url=voyageSnapshot(state,'1110','&ring=119000');
    assert(!url.includes('undefined'));
    const h=new URLSearchParams(url.slice(1));
    assert.equal(h.get('flight'),'rings');
    assert.equal(h.get('layers'),'1110');
    assert.equal(h.get('ring'),'119000');
    const frozen=readVoyageTime(h,86,false);
    for(const key of ['time','yaw','pitch','zoom','rate'])assert.equal(frozen[key],state[key]);
    assert.equal(frozen.playing,false);
    assert.equal(voyageChapter([[0,'A'],[24,'B'],[40,'C']],23.99),0);
    assert.equal(voyageChapter([[0,'A'],[24,'B'],[40,'C']],24),1);
  }`);
}
{
  assert(existsSync(file('src/voyages/ring-plane.js')),'The projected ring layer must use the measured VIMS profile');
  load('src/voyages/ring-plane.js');
  run(`{
    const profile=makeRingBins();
    assert.equal(sampleRingBin(profile,61000,0),0);
    assert.equal(sampleRingBin(profile,152000,0),0);
    assert.equal(sampleRingBin(profile,133570,0),0);
    assert(abs(sampleRingBin(profile,128000,0)-.4510786)<.001);
    assert(sampleRingBin(profile,105000,0)>.97);
    assert(sampleRingBin(profile,133570,52)<.055);
    const front=traceRing([0,2300,128000],[0,-1,0]);
    assert(!front.planet&&abs(front.radius-128000)<.001);
    const below=traceRing([0,-1,128000],[0,1,0]);
    assert.equal(below.radius,front.radius);
    const surface=traceRing([0,0,128000],[0,0,-1]);
    assert.equal(surface.planet,128000-60268);
    assert.equal(surface.radius,null);
    const pole=traceRing([0,120000,0],[0,-1,0]);
    assert(abs(pole.planet-65636)<1e-5&&pole.radius===null);
    assert.equal(traceRing([0,1000,128000],[0,0,1]).planet,null);
    const camera=voyageBasis({yaw:0,pitch:0,lens:.79},900,610);
    for(const [x,y] of [[0,0],[810,120],[395,218],[590,340]]){
      const point=voyagePoint(camera,voyageRay(camera,x,y));
      assert(hypot(point.x-x,point.y-y)<.001);
    }
    const saturnColor=new Uint8Array([220,185,115,255]);
    const flat={data:saturnColor,w:1,h:1};
    const pixels=new Uint8ClampedArray(4);
    const scene={profile,gas:flat,eye:[0,0,128000],sun:norm([1,.4,.4]),az:0};
    shadeRingPixel(scene,0,0,-1,.001,pixels,0);
    assert(pixels[0]>pixels[2]&&pixels[3]===255);
    shadeRingPixel(scene,0,.4,1,.001,pixels,0);
    assert.equal(pixels[3],0,'clear sky stays visible');
    scene.eye=[0,3,128000];
    shadeRingPixel(scene,0,-1,0,.001,pixels,0);
    assert(pixels[3]>90&&pixels[3]<150);
    scene.eye=[0,3,133570];shadeRingPixel(scene,0,-1,0,.001,pixels,0);
    assert(pixels[3]<20,'Encke remains a gap');
  }`);
  console.log('Perspective oblate limb, measured radial filtering and ring occlusion passed.');
}
{
  assert(existsSync(file('src/voyages/ring-ice.js')),'Resolve the measured ring into a 3D ice field');
  load('src/voyages/ring-ice.js');
  load('src/voyages/surfaces.js');
  run(`{
    const scenes=makeRingBins();
    const frame=(target,t=51)=>{
      const p=ringFlightAt({target},t);
      return {p,c:voyageBasis(p,960,600)};
    };
    const points=makeRingIce();
    const groups=ringParticleBuffer();
    const sample=(target,t)=>{
      const {p,c}=frame(target,t);
      gatherRingIce(points,groups,scenes,p,c,t);
      return groups.map(o=>o.count);
    };
    const A=sample(128000,51),B=sample(105000,51),empty=sample(133570,51);
    assert(A.reduce((a,b)=>a+b)>325,'resolvable ice near the observer');
    assert(B.reduce((a,b)=>a+b)>A.reduce((a,b)=>a+b),'the optical depth influences modeled ice');
    assert(A.reduce((a,b)=>a+b)>10*empty.reduce((a,b)=>a+b),'sparse gap');
    assert.deepEqual(A,sample(128000,51),'rewinding restores the same field');
    assert(groups.every(group=>group.data.every(Number.isFinite)));
    for(const g of groups)for(let i=0;i<g.count;i++){
      const base=8*i,d=g.data;
      assert(d[base+3]>0&&d[base+3]<4);
      assert(abs(d[base+1])<8);
      assert(hypot(d[base],d[base+1],d[base+2])>d[base+3]);
    }
    assert(sample(128000,0).every(n=>n===0));
    assert(ringShear(0,128000)===0);
    assert(ringShear(100,128000)<-.02&&ringShear(-100,128000)>.02);
    const ice=iceMesh(3);
    assert(ice.length>8000&&ice.length%18===0);
    for(let i=0;i<ice.length;i+=6){
      const p=ice.subarray(i,i+3),n=ice.subarray(i+3,i+6);
      assert(abs(hypot(...n)-1)<.0001&&dot(p,n)>.05,'outward finite ice normals');
    }
    console.log('Reversible 3D ice field, gap contrast, orbital shear and mesh normals passed.');
  }`);
}
{
  assert(existsSync(file('src/voyages/ring-deck.js')),'Direct flights, selectable 1 km cuts and camera bookmarks');
  load('src/voyages/ring-deck.js');
  load('src/voyages/starlight.js');
  run(`{
    const model={h:new URLSearchParams('ring=128001&t=52&play=0')};
    const flight=createRingFlight(model);
    assert.equal(model.target,128001);
    assert(flight.chapters.length>=4&&flight.chapters.every(([t],i,a)=>!i||t>a[i-1][0]+5));
    assert.equal(flight.duration,ringDuration);
    assert.equal(flight.hash(model),'&ring=128001');
    const loc={...model,time:52,yaw:0,pitch:0,zoom:1};
    const p=ringView(loc);
    assert(abs(p.h)<1);
    loc.manual={...p,h:-2.77,x:5.1,r:128001.236};
    const saved=flight.hash(loc);
    const copy={h:new URLSearchParams(saved.slice(1))};
    createRingFlight(copy);
    assert.equal(copy.manual.r,128001.236);
    assert.equal(copy.manual.h,-2.77);
    for(const invalid of ['abc','Infinity,42,105000','0,0,500','0,0,1500000']){
      const temp={h:new URLSearchParams('ring=119000&pilot='+invalid)};
      createRingFlight(temp);assert(!temp.manual);
    }
    const field=voyageStars([0,0,10,1.2,.9,90,0,20,2.6,.2]);
    assert(field.length===2&&abs(field[0].dir[0]-1)<1e-6&&abs(field[1].dir[2]+1)<1e-6);
  }`);
  console.log('Inside-ring camera bookmarks and star directions passed.');
}
{
  assert(existsSync(file('src/voyages/ring-scene.js')),'Project the ring scene with or without WebGL');
  load('src/voyages/ring-scene.js');
  run(`{
    const basis=ringCamera({target:128000},ringFlightAt({target:128000},52),960,600);
    assert(abs(hypot(...basis.sun)-1)<1e-6);
    const sat=voyagePoint(basis,mul(basis.eye,-1));
    assert(sat.x>100&&sat.x<860&&sat.y>100&&sat.y<500);
    assert(abs(basis.sun[1]-.324)<.01);
    const pt=new Float32Array([.2,-.3,.7,.5,1,.55,1,1]);
    const r=iceRotation(pt,0);
    assert(abs(dot(r.x,r.y))+abs(dot(r.z,r.x))+abs(dot(r.z,r.y))<.00001);
    assert(abs(dot(r.z,cross(r.x,r.y))-1)<.00001);
    assert.equal(ringShadow([0,0,100000],[0,0,1]),0);
    assert.equal(ringShadow([0,0,-100000],[0,0,1]),1);
  }`);
}
{
  assert(existsSync(file('src/voyages/ring-gpu.js')),'Resolve subpixel rings and frost at display resolution');
  load('src/voyages/rendering.js');
  load('src/voyages/ring-gpu.js');
  run(`{
    const filtered=makeRingBins(),map=packRingTexture(filtered);
    assert(map.w%2===0&&map.pixels.length===map.h*map.w);
    let n=0;
    for(let i=0;i<filtered.length;i++){
      for(let j=0;j<filtered[i].length;j++){
        const index=map.starts[i]+j;
        assert(abs(map.pixels[index]/255-filtered[i][j])<.0021);
        n++;
      }
    }
    assert(n>140000);
    const t=voyageGrain(256,37);
    assert(t.length===256*256);
    assert(new Set(t).size===256);
  }`);
}
{
  const findings=run(`(()=>{
    const failures=[];
    const s={target:128000,yaw:0,pitch:0,zoom:1};
    let maxSize=0;
    for(let i=0;i<=140;i++){
      const p=ringFlightAt(s,i/10);
      const projected=p.lens*60268/hypot(p.r,p.h*.001);
      if(projected<maxSize-.001){failures.push('Saturn recedes on approach');break}
      maxSize=max(maxSize,projected);
    }
    s.manual={...ringFlightAt(s,52),yaw:0,pitch:0};
    s.yaw=PI/2;s.keys=new Set(['w']);
    ringThrust(s,.8);
    if(s.manual.x<1.7||abs(s.manual.r-s.target)>.00001)failures.push('thrust ignores drag');
    const start=ringFlightAt(s,7);
    const other={target:128000,h:new URLSearchParams('ring=128000&depart=.02,-.42,.42,.36,15,-.64')};
    const model=createRingFlight(other);
    if(!other.launch||ringFlightAt(other,0).cx!==.42)failures.push('paused link loses launch attitude');
    return failures.join(', ');
  })()`);
  assert.equal(findings,'');
  console.log('Inbound apparent size, live view-relative thrust and saved departure passed.');
}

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
  load('src/voyages/gap-picker.js');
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
{
  const product='catalog/comet/67p.js';
  assert(existsSync(file(product)),'Include Rosetta SHAP5 and JPL Horizons 67P');
  assert(gzipSync(read(product)).length<210000,'Keep the nucleus off the critical path and compact');
  load(product);
  load('src/voyages/body-shape.js');
  load('src/voyages/body-mesh.js');
  load('src/voyages/body-software.js');
  load('src/voyages/comet-data.js');
  run(`{
    const {points,faces}=cometShape();
    assert.equal(points.length,24877*3);
    assert.equal(faces.length,49748*3);
    const vertex=i=>Array.from(points.slice(i*3,i*3+3));
    let volume=0,smallest=Infinity;
    const edges=new Set();
    for(let i=0;i<faces.length;i+=3){
      const [a,b,c]=faces.subarray(i,i+3);
      const p=vertex(a),q=vertex(b),r=vertex(c);
      volume+=dot(p,cross(q,r))/6;
      const normal=cross(add(q,p,-1),add(r,p,-1));
      smallest=min(smallest,hypot(...normal));
      for(const k of [a*65536+b,b*65536+c,c*65536+a]){
        assert(!edges.has(k),'no duplicate half edges');
        edges.add(k);
      }
    }
    for(const k of edges)assert(edges.has((k&65535)*65536+(k>>>16)),'watertight');
    assert(smallest>0&&abs(volume-18.7448954)<.00008);
    const ref=[
      [2456069.5,-2.59798405754,-5.05464030291,-.15347609695,7.483431],
      [2456875.5,1.23593624762,-3.36029468883,-.38312262266],
      [2456973.5,1.61923180561,-2.49434827175,-.35092634654],
      [2457247.5,.56884563941,1.10498089662,.03354636722,34.217633],
      [2457661.5,-3.59473347337,-1.30334307704,.23736638242],
      [2458396.5,-2.73590352084,-4.96531590585,-.13482376840,7.123990]
    ];
    for(const [jd,x,y,z,speed] of ref){
      const {pos,vel,au,kms}=cometState(jd);
      assert(hypot(...add(pos,[x,y,z],-1))*149597870.7<12);
      assert(abs(au-hypot(x,y,z))<1e-7);
      if(speed)assert(abs(kms-speed)<.0002);
      assert(abs(kms-hypot(...vel)*149597870.7/86400)<1e-8);
    }
    assert.equal(cometState(1).jd,2456018.5);
    assert.equal(cometState(3e6).jd,2458483.5);
    assert.equal(cometState(2457247.5).date,'13 Aug 2015');
  }`);
  console.log('Rosetta SHAP5 topology, volume and JPL Horizons 67P state vectors passed.');
}
{
  assert(existsSync(file('src/voyages/comet-flight.js')),'Ride the same comet through a full return');
  load('src/voyages/comet-flight.js');
  run(`{
    let last=0;
    for(let t=0;t<=cometDuration;t+=.25){
      const p=cometFlightAt(t),c=cometFollow(p,{zoom:1,yaw:0,pitch:0},960,540);
      assert(p.jd>last);last=p.jd;
      assert(abs(cometTimeAt(p.jd)-t)<.005);
      assert(p.activity>=0&&p.activity<=1);
      assert(abs(hypot(...p.sun)-1)<1e-9);
      assert(abs(hypot(...p.tail)-1)<1e-9);
      assert(dot(p.tail,p.sun)<-.9999999);
      assert(dot(p.velocity,p.sun)>-.99999);
      assert(abs(dot(c.right,c.up))<1e-8);
      assert(hypot(...c.eye)>3);
      const center=voyagePoint(c,mul(c.eye,-1));
      assert(center.x>365&&center.x<595&&center.y>170&&center.y<300);
      const eq=cometToSky(c,p);
      assert(abs(dot(eq.right,eq.up))<1e-8&&dot(eq.forward,cross(eq.up,eq.right))>.999);
    }
    assert.equal(cometFlightAt(0).date,'22 May 2012');
    assert.equal(cometFlightAt(12).date,'6 Aug 2014');
    assert.equal(cometFlightAt(23).date,'12 Nov 2014');
    const hot=cometFlightAt(47);
    assert.equal(hot.date,'13 Aug 2015');
    assert(abs(hot.latitude+47.68)<.04);
    assert(abs(cometFlightAt(34).latitude)<.5);
    assert(hot.activity<cometFlightAt(55).activity);
    assert(hot.activity>20*cometFlightAt(12).activity);
    assert.equal(cometFlightAt(80).date,'30 Sep 2016');
    assert.equal(cometFlightAt(cometDuration).date,'5 Oct 2018');
    const shape=cometShape();
    const beam=cometImpact(shape,[-.74,-.2,4],[0,0,-1]);
    assert(beam&&beam.point[2]>1.05&&beam.point[2]<1.55);
    assert.equal(cometImpact(shape,[4,0,0],[1,0,0]),null);
    const location=cometPerch(shape,beam.index);
    assert.equal(location.index,beam.index);
    assert(hypot(...add(location.eye,location.point,-1))>.045);
    assert.equal(cometImpact(shape,location.eye,location.up),null);
    const cam=cometRide(location,{zoom:1,pitch:0,yaw:0},480,720);
    assert(dot(cross(cam.forward,cam.up),cam.right)>.9999&&abs(dot(cam.forward,cam.up))<1e-7);
    assert(Number.isFinite(cometPerch(shape,-1).index));
  }`);
  console.log('Perihelion, seasonal Sun, along-track timing and terrain attachment passed.');
}
{
  assert(existsSync(file('src/voyages/comet-mesh.js')),'Render the measured comet surface and a deterministic dust model');
  load('src/voyages/comet-mesh.js');
  run(`{
    const mesh=makeCometMesh();
    assert.equal(mesh.vertices.length,24877*7);
    let pits=0,bright=0;
    for(let i=0;i<mesh.vertices.length;i+=7){
      const n=mesh.vertices.subarray(i+3,i+6),ao=mesh.vertices[i+6];
      assert(abs(hypot(...n)-1)<1e-5);
      assert(ao>=.15&&ao<=1);
      if(ao<.7)pits++;
      if(ao>.9)bright++;
    }
    assert(pits>180&&bright>500);
    const dust=makeCometDust(mesh,1200);
    assert.equal(dust.length,1200*12);
    assert(dust.every(Number.isFinite));
    assert.deepEqual(dust,makeCometDust(mesh,1200));
    const at=cometFlightAt(55),night=cometFlightAt(0);
    const a=cometDustAt(dust,0,at),b=cometDustAt(dust,0,night);
    assert(abs(hypot(...a.position))>0&&a.light>=0&&b.light>=0);
    assert.equal(cometDustAt(dust,0,at).size,a.size);
    const shadow=bodyShadowFrame(at.sun);
    assert(abs(dot(shadow.x,at.sun))<1e-8);
    assert(dot(cross(shadow.x,shadow.y),at.sun)>.999);
  }`);
  console.log('SHAP5 normal field, relief contrast, illumination and repeatable dust passed.');
}
{
  assert(existsSync(file('src/voyages/comet-software.js')),'Maintain the same detailed nucleus without WebGL2');
  load('src/voyages/comet-software.js');
  run(`{
    const m=makeCometMesh(),s={pitch:0,yaw:0,zoom:1};
    let low,high;
    for(const t of [0,12,23,47,55,80,96]){
      const p=cometFlightAt(t);
      const c=cometFollow(p,s,320,176),size=320*176;
      const img=new Uint8ClampedArray(size*4);
      const z=new Float32Array(size);
      paintBodySurface(m,p,c,320,176,img,z);
      low=255;high=0;let n=0;
      for(let i=0;i<size;i++)if(img[4*i+3]){
        low=min(low,img[4*i]);high=max(high,img[4*i]);n++;
        assert(z[i]>0);
      }
      assert(n>950&&n<.89*size,'nucleus visible with surrounding sky');
      assert(high>low+35,'lit relief and nightside');
      assert(img[3]===0);
    }
  }`);
  console.log('Depth-tested software nucleus across the full time axis passed.');
}
{
  assert(existsSync(file('src/voyages/comet-gpu.js')),'Shade the real shape and its own cast shadows in 3D');
  load('src/voyages/comet-gpu.js');
  run(`{
    for(const wh of [[390,844],[1480,730]]){
      const p=cometFlightAt(23),c=cometFollow(p,{pitch:.1,yaw:-.36,zoom:1.6},...wh);
      const [a,b,x,y]=cometClip(c);
      for(const v of [[1,0,0],[0,-1,.66],[.5,-.5,.1]]){
        const screen=voyagePoint(c,v);
        if(!screen)continue;
        assert(abs((dot(c.right,v)*a/screen.z+x+1)*c.w*.5-screen.x)<1e-5);
        assert(abs((1-y-dot(c.up,v)*b/screen.z)*c.h*.5-screen.y)<1e-5);
      }
    }
    assert(cometRockFragment.includes('sampler2DShadow'));
  }`);
}
{
  assert(existsSync(file('src/voyages/comet-chart.js')),'Use the orbit as a navigable time axis');
  load('src/voyages/comet-chart.js');
  run(`{
    const samples=cometOrbitSamples();
    assert(samples.length>500);
    for(const [w,h] of [[390,844],[1260,720],[844,390]]){
      const m=cometChartFrame(samples,{yaw:0,pitch:0,zoom:1},w,h);
      for(const x of samples){
        const u=m.project(x.pos);
        assert(u.x>w*.047&&u.x<w*.951&&u.y>h*.1&&u.y<h*.755);
      }
      const p=cometFlightAt(23);
      const u=m.project(p.pos);
      assert(abs(cometChartTime(m,u.x,u.y)-23)<.06);
      assert.equal(cometChartTime(m,-120,-150),null);
    }
  }`);
}
{
  const path='catalog/stellar/tracks.js';
  assert(existsSync(file(path)),'Use the published MIST tracks and Gaia-derived HR comparison');
  assert(gzipSync(read(path)).length<130000,'Delay and compress stellar data');
  load(path);load('src/voyages/star-data.js');
  run(`{
    assert.deepEqual(starMasses,[1,2,15]);
    const cloud=starGaia();
    assert.equal(cloud.length,2715);
    assert.equal(cloud[0].source,'3235862721054592');
    assert(abs(cloud[0].temp-4000.88)<.5&&abs(10**cloud[0].logL-.09685486)<.00002);
    assert.equal(new Set(cloud.map(a=>a.source)).size,cloud.length);
    for(const mass of starMasses){
      const rows=starTrack(mass);
      assert.equal(rows.length,mass===15?808:1710);
      let age=0;
      for(const r of rows){
        assert(r.age>age&&r.mass<=mass+.001);
        assert(r.h+r.he+r.carbon+r.oxygen<=1.0002);
        assert(abs(10**(r.logT+.5*r.logR-.25*r.logL)-5772.16)<.4);
        age=r.age;
      }
    }
    const sun=starTrack(1)[354];
    assert(abs(sun.age-4581815090)<1&&abs(sun.h-.32659)<.0001);
    assert(abs(10**sun.logT-5848.6)<3);
    const white=starTrack(1).at(-1);
    assert(abs(10**white.logR-.018494)<.00001&&abs(white.mass-.53983)<.0001);
    assert(abs(starTrack(2).at(-1).age/1e9-1.3427471)<.000001);
    const red=starTrack(15).at(-1);
    assert(abs(10**red.logR-949.38)<.04);
    assert(abs(red.age/1e6-13.82275)<.00002);
    assert(abs(red.carbon-.042992)<.0001);
  }`);
  console.log('All 4,228 MIST states, lifetimes, luminosity relation, core fractions and 2,715 Gaia references passed.');
}
{
  assert.equal(run('typeof bodyGravel'),'function','Use repeatable terrain detail in the software view');
  run(`{
    const grit=bodyGravel();
    assert(grit.length===256*256);
    assert(grit.every(x=>x>.3&&x<1.6));
    assert.deepEqual(grit,bodyGravel());
  }`);
}
{
  run(`{
    const m={points:new Float32Array([-.1,-.28,-1,.9,-.28,-1,.13,.3,.42]),faces:new Uint16Array([0,1,2])};
    m.vertices=new Float32Array(21);
    for(let i=0;i<3;i++)m.vertices.set([...m.points.slice(i*3,i*3+3),0,0,1,1],i*7);
    const w=81,h=69,img=new Uint8ClampedArray(w*h*4),z=new Float32Array(w*h);
    const c=cometFrame([0,0,0],[0,0,-1],[0,1,0],.75,w,h);
    paintBodySurface(m,cometFlightAt(12),c,w,h,img,z);
    let err=0;
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const ray=voyageRay(c,x,y),hit=cometImpact(m,c.eye,ray);
      if(!!hit!==!!z[y*w+x]||hit&&abs(1/z[y*w+x]-hit.distance*dot(ray,c.forward))>.0001)err++;
    }
    assert.equal(err,0,'Rocks crossing the eye plane must clip to the projected horizon');
  }`);
}
{
  const {bundles}=await import('../web/entries.mjs');
  assert(bundles['web/comet.js']?.includes('catalog/comet/67p.js'),'Load the shape only in the comet flight');
  assert(read('index.html').includes('data-terrain="web/comet.js?'));
  assert(!read('index.html').includes('src="web/comet.js?'));
  load('src/voyages/comet-scene.js');
  load('src/voyages/philae-selector.js');
  load('src/voyages/comet-deck.js');
  run(`{
    const route=voyageLink(new URLSearchParams('flight=comet'));
    assert(route&&route.ready()&&route.aliases.includes('67P'));
    const s={h:new URLSearchParams('view=ride&face=812&jets=0')};
    const deck=route.create(s);
    assert(s.shape.vertices?.length===24877*7,'The opened flight must pass a lit mesh to the dust emitters');
    assert.equal(deck.duration,cometDuration);
    assert(deck.chapters.every(([t],i,a)=>!i||t>a[i-1][0]+6));
    assert.equal(s.mount,'ride');
    assert.equal(s.site.index,812);
    assert.equal(deck.hash(s),'&view=ride&face=812&jets=0');
    const other={h:new URLSearchParams('view=____&face=999999')};
    const deck2=route.create(other);
    assert.equal(deck2.hash(other),'');
    assert.equal(other.mount,'follow');
    assert(deck.notes.includes('SHAP5')&&deck.notes.includes('Horizons')&&deck.notes.includes('Simulated'));
  }`);
  console.log('Comet deep links, isolated loading and evidence labels passed.');
}
{
  run(`{
    const model=makeCometMesh();
    for(const index of [20285,30760,13104,31798,34377,28560,4767]){
      const station=cometPerch(model,index);
      const c=cometRide(station,{zoom:1,pitch:0,yaw:0},900,600);
      const px=new Uint8ClampedArray(225*150*4),z=new Float32Array(225*150);
      paintBodySurface(model,cometFlightAt(47),c,225,150,px,z);
      const area=z.reduce((a,v)=>a+ +(v>0),0)/z.length;
      assert(area>.16&&area<.88,'Frame both terrain and sky from facet '+index+' (fraction '+area+')');
    }
  }`);
  console.log('Rider horizon remains visible across both lobes and the saddle.');
}
{
  assert.equal(run('typeof cometBlocks'),'function','Anchor modeled boulders to the SHAP5 plates');
  run(`{
    const m=makeCometMesh();
    const rocks=cometBlocks(m);
    assert(rocks.length>40000&&rocks.length%8===0);
    assert(rocks.every(Number.isFinite));
    assert.deepEqual(cometBlocks(m),rocks);
    for(let i=0;i<rocks.length;i+=8){
      assert(rocks[i+3]>=.001&&rocks[i+3]<.021);
      assert(abs(hypot(...rocks.subarray(i+4,i+8))-1)<1e-6);
      if(i%5208===0){
        const center=Array.from(rocks.slice(i,i+3));
        const dir=norm(center),start=add(center,dir,.0001);
        const hit=cometImpact(m,start,mul(dir,-1));
        assert(hit&&abs(hit.distance-.0001)<.000025);
      }
    }
  }`);
  console.log('Simulated boulder anchors are in contact with the reconstructed surface.');
}
{
  assert(existsSync(file('src/voyages/comet-approach.js')),'Board a selected facet along a continuous obstruction-free path');
  load('src/voyages/comet-approach.js');
  run(`{
    const mesh=makeCometMesh(),s={pitch:0,yaw:0,zoom:1};
    for(const [t,n] of [[0,31798],[12,30760],[23,28560],[47,13104],[55,20285],[63,4767]]){
      const a=cometFollow(cometFlightAt(t),s,980,640);
      const b=cometRide(cometPerch(mesh,n),s,980,640);
      const path=cometWaypoints(mesh,a,b);
      assert(Array.isArray(path)&&path.length>1);
      for(let k=1;k<path.length;k++){
        const line=add(path[k],path[k-1],-1);
        const hit=cometImpact(mesh,path[k-1],norm(line));
        assert(!hit||hit.distance>hypot(...line),'clear the reconstructed nucleus');
      }
      for(const [start,end,list] of [[a,b,path],[b,a,path.slice().reverse()]]){
        let last=start;
        for(let i=0;i<=120;i++){
          const c=cometApproach(start,end,list,i/120);
          assert(abs(dot(c.up,c.forward))<1e-7);
          assert(dot(cross(c.forward,c.up),c.right)>.99999);
          assert(dot(last.forward,c.forward)>.979);
          assert(hypot(...add(last.eye,c.eye,-1))<.45);
          last=c;
        }
        for(const key of ['eye','forward','up'])assert(hypot(...add(end[key],last[key],-1))<1e-6);
      }
    }
    const far=cometFlightAt(55),near=cometFlightAt(23);
    assert(cometFollow(far,s,390,844).focal>390*1.04);
    assert(cometFollow(near,s,390,844).focal<390*.6);
  }`);
  console.log('Smooth boarding, safe passages across both lobes and portrait framing passed.');
}
{
  const html=read('index.html');
  assert(html.includes('id="voyage-picker"'),'Offer the journeys without requiring search');
  assert(html.includes('id="voyage-pick" aria-haspopup="dialog" aria-controls="voyage-picker"'));
  assert(html.includes('id="voyage-switch"'));
  for(const id of run('voyageRoutes.map(x=>x.id)')){
    const card=html.split('data-voyage="'+id+'"')[1]?.split('</button>')[0]||'';
    const path=card.match(/data-map="(catalog\/voyages\/[a-z-]+-[a-f0-9]{12}\.jpg)"/)?.[1];
    assert(path&&!card.includes(' src='),'Delay the '+id+' preview until browsing');
    const bytes=readFileSync(file(path));
    assert(path.includes(createHash('sha256').update(bytes).digest('hex').slice(0,12)));
    assert(bytes.length<50000&&!bytes.includes('Exif'),'compact scene-only preview');
  }
  console.log('Discoverable atlas and in-flight menu, local preview fingerprints and deferred images passed.');
}
{
  assert.equal(run('typeof cometTailPlane'),'function','Project the anti-solar ion tail continuously on the sky');
  run(`{
    for(const t of [0,12,23,41,47,55,80,96]){
      const p=cometFlightAt(t),s={pitch:0,yaw:0,zoom:1};
      const c=cometFollow(p,s,520,760),axis=cometTailPlane(c,p);
      assert(abs(hypot(...axis.away)-1)<.0001);
      const u=voyagePoint(c,add(mul(c.eye,-1),p.tail,.02));
      const delta=[u.x-c.cx,c.cy-u.y];
      assert(abs(delta[0]*axis.away[1]-delta[1]*axis.away[0])<.00001);
      assert(axis.strength>=0&&axis.strength<=1);
      assert.equal(cometTailPlane({...c,eye:mul(c.eye,-1)},p),null);
    }
  }`);
}
{
  assert(existsSync(file('src/voyages/star-time.js')),'Navigate a variable clock with an explicit end to the model');
  load('src/voyages/star-time.js');
  run(`{
    for(const m of starMasses){
      const t=stellarPath(m);
      let age=0;
      for(let i=0;i<=t.end*10;i++){
        const p=stellarMoment(t,i*.1);
        assert(p.data&&p.age>age);
        age=p.age;
        assert(abs(stellarTime(t,p.eep)-p.time)<.01);
        assert(p.temperature>2400&&p.temperature<175000);
        assert(p.mass<=m+.001&&p.mass>.38);
        assert(p.fraction.every(x=>x>=0&&x<=1));
      }
      assert.equal(stellarMoment(t,14).eep,202);
      assert.equal(stellarMoment(t,37).eep,454);
      assert.equal(stellarMoment(t,50).eep,605);
      assert.equal(stellarMoment(t,65).eep,707);
      assert.equal(stellarMoment(t,t.end).eep,starTrack(m).length);
    }
    const solar=stellarPath(1),giant=stellarPath(15);
    const hydrogen=stellarMoment(solar,24);
    assert(hydrogen.h>.32&&hydrogen.h<.36);
    assert(hydrogen.title==='Main sequence');
    assert(stellarMoment(solar,50).radius>170);
    assert(stellarMoment(solar,stellarDuration).title.includes('white dwarf'));
    assert(stellarMoment(giant,70).data);
    const sn=stellarMoment(giant,82),ns=stellarMoment(giant,stellarDuration);
    for(const p of [sn,ns]){
      assert(!p.data&&p.possible&&p.age==null&&p.temperature==null&&p.mass==null&&p.fraction==null);
    }
    assert(ns.title.toLowerCase().includes('neutron star'));
    assert(sn.title.toLowerCase().includes('supernova'));
    assert.equal(stellarPath(0).initial,1);
    assert.equal(stellarPath(NaN).initial,1);
    assert.equal(stellarPath(15).end,77);
  }`);
  console.log('EEP clock, matching burning stages, true ages and explicit scenario boundary passed.');
}
{
  assert(existsSync(file('src/voyages/star-scene.js')),'Give each stage continuous camera and dispersal dynamics');
  load('src/voyages/star-scene.js');
  run(`{
    const solar=stellarPath(1),heavy=stellarPath(15);
    for(const path of [solar,stellarPath(2),heavy]){
      let last;
      for(let i=0;i<=stellarDuration*10;i++){
        const p=stellarMoment(path,i*.1);
        const v=starAppearance(path,p);
        for(const a of [v.radius,v.disk,v.cold,v.wind,v.shell,v.flash,v.remnant,...v.tint])assert(Number.isFinite(a)&&a>=0&&a<=1.2);
        if(last)assert(abs(last-v.radius)<.045,'camera motion should be continuous even across thermal pulses');
        last=v.radius;
      }
    }
    const shell=starAppearance(solar,stellarMoment(solar,97));
    assert(shell.shell>.6&&shell.radius<.1&&!shell.remnant);
    const pulsar=starAppearance(heavy,stellarMoment(heavy,104));
    assert(pulsar.remnant>.97&&pulsar.radius<.055&&pulsar.flash<.01);
    const ember=starAppearance(heavy,stellarMoment(heavy,79.4));
    assert(ember.flash>.48);
    assert(starColor(3200)[2]<starColor(5600)[2]&&starColor(5600)[0]>starColor(20000)[0]);
    for(const [w,h] of [[320,568],[390,844],[1280,720],[844,390]]){
      const screen=starFraming({pitch:0,yaw:0,zoom:1,mode:'core'},shell,w,h);
      assert(screen.r>min(w,h)*.17&&screen.r<min(w,h)*.41);
      assert(screen.cy>h*.3&&screen.cy<h*.6);
    }
  }`);
}
{
  assert(existsSync(file('src/voyages/star-gpu.js')),'Build the plasma, gas, remnant and cutaway around one rotating star');
  load('src/voyages/star-gpu.js');
  run(`{
    const points=starLoops();
    assert(points.length===8*72);
    assert(points.every(Number.isFinite));
    assert.deepEqual(starLoops(),points);
    for(let i=0;i<points.length;i+=8){
      assert(abs(hypot(...points.slice(i,i+3))-1)<1e-6);
      assert(points[i+3]>.01&&points[i+3]<.46);
    }
    const p=stellarMoment(stellarPath(1),30),view=starAppearance(stellarPath(1),p);
    const setting={pitch:.23,yaw:.15,mode:'surface',zoom:.98};
    const frame=starFraming(setting,view,1140,870),sky=stellarFrameMatrix(frame,view);
    assert(sky.length===9&&sky.every(Number.isFinite));
    assert(dot(cross(sky.slice(0,3),sky.slice(3,6)),sky.slice(6,9))>.99999);
    const same=stellarFrameMatrix(frame,view);
    assert.deepEqual(sky,same);
    assert.notDeepEqual(sky,stellarFrameMatrix(frame,{...view,spin:view.spin+1}));
  }`);
}
{
  assert(existsSync(file('src/voyages/star-chart.js')),'Let users scrub the HR curve separately from Gaia field stars');
  load('src/voyages/star-chart.js');
  run(`{
    for(const [w,h] of [[980,680],[320,568],[844,390]]){
      const frame=starChartFrame(w,h);
      assert(frame.w>140&&frame.h>90);
      const hot=starHRPoint(frame,4.7,2),cool=starHRPoint(frame,3.53,3);
      assert(hot.x<cool.x&&cool.y<hot.y);
      for(const mass of starMasses){
        const path=stellarPath(mass),cloud=starGaia();
        const curve=starHRCurve(frame,path);
        assert.equal(curve.length,path.rows.length);
        for(let i=0;i<curve.length;i++){
          const u=curve[i];
          assert(u.x>=frame.x&&u.x<=frame.x+frame.w);
          assert(u.y>=frame.y&&u.y<=frame.y+frame.h);
        }
        const u=curve[300],near=starHRPick(frame,curve,cloud,u.x,u.y);
        assert(near?.eep&&abs(near.eep-301)<.05);
        assert.equal(starHRPick(frame,curve,cloud,-30,-40),null);
      }
    }
    assert.equal(starTick(0),'1');
  }`);
}

{
  assert(existsSync(file('src/voyages/star-software.js')),'Keep a textured, rotating star and expanding envelope without WebGL 2');
  load('src/voyages/star-software.js');
  run(`{
    const frame={pitch:.31,yaw:.2,mode:'surface',zoom:1};
    const buffer=new Uint8ClampedArray(114*114*4);
    for(const [mass,t] of [[1,0],[1,25],[2,59],[2,100],[15,78],[15,88],[15,101]]){
      const path=stellarPath(mass),v=starAppearance(path,stellarMoment(path,t));
      const c=starFraming(frame,v,622,553);
      softwareStarDisk(buffer,114,c,v);
      assert.equal(buffer[3],0);
      assert.equal(buffer[(57*114+57)*4+3],255);
      const plane=new Set();
      for(let i=0;i<buffer.length;i+=4)if(buffer[i+3]===255)plane.add(buffer[i+1]);
      assert(plane.size>15);
      const prior=buffer.slice();
      softwareStarDisk(buffer,114,c,v);
      assert.deepEqual(buffer,prior);
      softwareStarDisk(buffer,114,{...c,core:true},v);
      assert(buffer[(57*114+57)*4+2]>=180,'bright illustrative center in the cutaway');
      assert.notDeepEqual(buffer,prior);
      softwareStarDisk(buffer,114,{...c,yaw:c.yaw+.52},v);
      assert.notDeepEqual(buffer,prior);
    }
  }`);
}

{
  assert(existsSync(file('src/voyages/star-deck.js')),'A mass selector, core view and observation reference');
  load('src/voyages/star-deck.js');
  run(`{
    const s={h:new URLSearchParams('mass=15&view=core')};
    const deck=createStarFlight(s);
    assert.equal(s.mode,'core');
    assert.equal(s.path.initial,15);
    assert.equal(deck.duration,104);
    assert(deck.chapters.every(([t],i,a)=>!i||t>a[i-1][0]+6));
    assert.equal(deck.hash(),'&mass=15&view=core');
    assert.equal(createStarFlight({h:new URLSearchParams('mass=2&view=hr')}).hash(),'&mass=2&view=hr');
    assert.equal(createStarFlight({h:new URLSearchParams('mass=75&view=nebula')}).hash(),'');
    for(const term of ['MIST','Gaia DR3','Simulated','core','mass','2,715','temperature','possible','carbon'])assert(deck.notes.includes(term),term);
    const before=starReadout(stellarMoment(s.path,77),'core');
    const sn=starReadout(stellarMoment(s.path,80),'surface');
    assert(before.facts.includes(' yr')&&before.facts.includes(' K'));
    assert(sn.kind.includes('Possible')&&sn.kind.includes('simulation'));
    assert(!/ K| yr|L☉|R☉|M☉/.test(sn.facts));
    assert(starReadout(stellarMoment(s.path,90),'hr').facts.includes('end'));
    const sample=starGaia()[0];
    const observed=starReadout(stellarMoment(s.path,70),'hr',sample);
    assert(observed.title.includes(sample.source)&&observed.facts.includes(' K')&&observed.kind.includes('Gaia DR3'));
    assert.equal(starGaia().find(a=>a.source===sample.source),sample);
    const query='mass=2&view=hr&source='+sample.source;
    const again={h:new URLSearchParams(query)};
    const saved=createStarFlight(again);
    assert.equal(saved.hash(),'&'+query);
    assert.equal(again.reference,sample);
    assert.equal(createStarFlight({h:new URLSearchParams('view=hr&source=xyz')}).hash(),'&view=hr');
    saved.seek();assert(!again.reference);
    const route=voyageLink(new URLSearchParams('flight=star'));
    assert(route&&route.ready()&&route.aliases.includes('Supernova'));
    assert.equal(route.destination,'visit=sun');
  }`);
  const {bundles}=await import('../web/entries.mjs');
  assert.deepEqual(Object.keys(bundles).filter(b=>bundles[b].includes('catalog/stellar/tracks.js')),['web/star.js']);
  assert(read('index.html').includes('data-terrain="web/star.js?'));
  assert(!read('index.html').includes('src="web/star.js?'));
  console.log('Stellar flight, explicit end to model measurements and Gaia star permalinks passed.');
}

{
  run(`{
    const hero=createStarFlight({h:new URLSearchParams()});
    assert(hero.tools.includes('id="star-hr"'),'Group diagram and core controls above the chart');
    for(const [w,h,low,high] of [[320,568,157,350],[390,844,170,627],[1280,720,158,462],[844,390,123,244]]){
      const f=starChartFrame(w,h);
      assert(f.y>=low&&(f.y+f.h)<=high);
    }
  }`);
}

{
  run(`{
    const c={yaw:.15,pitch:.34};
    for(const mass of [1,2]){
      const path=stellarPath(mass);
      const nebula=stellarMoment(path,94);
      const bright=starAppearance(path,nebula),faded=starAppearance(path,stellarMoment(path,104));
      assert(bright.shell>.5&&faded.shell<.01,'The nebula must disperse well before the last age on the cooling track');
      assert.equal(round(nebula.temperature),round(10**Math.max(...path.rows.map(a=>a.logT))));
      for(let t=88;t<=103;t+=.1){
        const p=stellarMoment(path,t),after=p.age-path.rows[1529].age;
        const v=starAppearance(path,p);
        if(after>80000)assert(v.shell<.01,'Do not keep showing gas millions of years later');
      }
      const frame=stellarShellFrame(c,bright);
      assert.deepEqual(frame,stellarShellFrame(c,{...bright,spin:1}),'Detached gas must not rotate at the photosphere speed');
      assert.notDeepEqual(frame,stellarShellFrame({...c,yaw:.84},bright));
      assert(dot(cross(frame.slice(0,3),frame.slice(3,6)),frame.slice(6,9))>.99999);
    }
    const fuzz=new Uint8ClampedArray(168*168*4);
    const p=stellarPath(15),late=starAppearance(p,stellarMoment(p,98));
    softwareGasImage(fuzz,168,c,late);
    const original=fuzz.slice();
    let emitting=0,red=0,blue=0;
    for(let i=0;i<fuzz.length;i+=4){
      if(fuzz[i+3]>18)emitting++;
      if(fuzz[i]>fuzz[i+2]+18)red++;
      if(fuzz[i+2]>fuzz[i]+18)blue++;
    }
    assert(emitting>1550&&red>320&&blue>320);
    softwareGasImage(fuzz,168,c,late);assert.deepEqual(fuzz,original);
    softwareGasImage(fuzz,168,{...c,pitch:-.2},late);assert.notDeepEqual(fuzz,original);
  }`);
}

{
  assert(existsSync(file('src/voyages/infall-time.js')),'Radial free fall, finite horizon crossing and the last distant signal');
  load('src/voyages/infall-time.js');
  run(`{
    const s=infallTarget('sgr-a'),m=infallTarget('m87-star');
    assert.equal(infallTarget('wormhole').id,'sgr-a');
    assert.equal(s.mass,4e6);
    assert.equal(m.mass,6.5e9);
    assert(abs(s.unit-19.70196)<.0001);
    assert(abs(s.length-5906500)<50);
    const start=infallMoment(s,0);
    assert(start.r===42&&start.local===0&&start.remote===0);
    const crossing=infallMoment(s,72);
    assert.equal(crossing.r,2);
    assert.equal(crossing.remote,null);
    assert.equal(crossing.signal,0);
    assert(abs(crossing.left-26.26928)<.0002);
    assert(abs(infallMoment(m,72).left/crossing.left-1625)<1e-8);
    assert(abs(infallMoment(s,57).r-3)<1e-8);
    assert(abs(infallMoment(s,42).r-6)<1e-8);
    const inside=infallMoment(s,88);
    assert(inside.r<2&&inside.left>0&&inside.remote===null);
    assert.equal(infallMoment(s,infallDuration).r,.28);
    let prior=start;
    for(let i=1;i<=infallDuration*20;i++){
      const p=infallMoment(s,i/20);
      assert(p.r<prior.r&&p.r>0);
      assert(p.local>prior.local&&p.left<prior.left);
      assert(abs(p.local+p.left-start.left)<1e-7);
      if(p.r>2){
        assert(p.remote>p.local&&p.remote>prior.remote);
        assert(p.signal<prior.signal&&p.signal>0);
        assert(abs((p.local-prior.local)/(p.remote-prior.remote)-p.signal)<.003);
      }else assert.equal(p.remote,null);
      prior=p;
    }
    assert(infallMoment(s,71.9999).remote>infallMoment(s,71).remote+500);
    assert.equal(infallClock(1.1),'1.1 s');
    assert(!infallClock(null).includes('0'));
  }`);
  console.log('Proper time, redshift of outgoing pulses and arrival-time divergence passed.');
}

{
  assert(existsSync(file('src/voyages/infall-rays.js')),'Trace the sky from a freely falling camera on both sides of r=2');
  load('src/voyages/infall-rays.js');
  run(`{
    assert(abs(infallShadow(2)/RAD-42.10344887)<.00001);
    assert(abs(infallShadow(3)/RAD-35.26438968)<.00001);
    assert(abs(infallShadow(42)/RAD-5.557656)<.00001);
    const board=createInfallTable(513,64);
    let last=0;
    for(const r of [42,24,12,6,3.02,3,2.2,2,1.99999,1.1,.28]){
      const cone=infallShadow(r);
      assert(cone>last&&cone<PI*.5);
      last=cone;
      const rim=infallRay(r,cone);
      assert(abs(rim.impact-3*sqrt(3))<1e-8);
      for(const a of [.1*cone,.94*cone,cone+.012,1.6,2.34,PI-.01]){
        const b=infallRay(r,a);
        assert(abs(b.slope*b.slope+b.u*b.u*(1-2*b.u)-(b.energy/b.L)**2)<1e-7);
        assert(abs(b.u*r-1)<1e-9);
      }
      const copy=board.data;
      buildInfallTable(board,r);
      assert.equal(copy,board.data);
      assert(board.data.every(Number.isFinite));
      assert.equal(infallExit(board,cone-.0001),null);
      assert(abs(infallExit(board,PI))<.00001);
      assert(infallExit(board,cone+.0004)>3);
      for(let j=0;j<=10;j++){
        const step=infallAngle(board,j*(board.width-1)/10);
        assert(abs(infallColumn(board,step)-j*(board.width-1)/10)<.001);
      }
      // Independent RK4 solution with a much smaller angular step.
      for(const a of [cone+.002,cone+.08,cone+.5,2.18,2.56]){
        const {u:initial,slope}=infallRay(r,a);
        let u=initial,d=slope,phi=0;
        const h=.0005,f=x=>3*x*x-x;
        let deviation=0;
        while(phi<15&&u>0){
          const k1=f(u),u2=u+d*h/2,k2=f(u2),d2=d+k1*h/2;
          const u3=u+d2*h/2,k3=f(u3),d3=d+k2*h/2;
          const u4=u+d3*h,k4=f(u4),d4=d+k3*h;
          const next=u+h/6*(d+2*d2+2*d3+d4);
          if(next<=0){phi+=h*u/(u-next);break}
          d+=h/6*(k1+2*k2+2*k3+k4);u=next;phi+=h;
          if(u>1/35&&u<1/6&&abs(phi-3.2*round(phi/3.2))<.002){
            deviation=max(deviation,abs(infallInverse(board,a,phi)-u));
          }
        }
        const map=infallExit(board,a);
        assert(map>0&&abs(map-phi)<.011,JSON.stringify({r,a,map,phi}));
        assert(deviation<.001,JSON.stringify({r,a,deviation}));
      }
    }
    assert(board.data.byteLength<550000);
  }`);
  console.log('Infall shadow angle, free-fall null constraint, ray table and precision reference passed.');
}

{
  assert(existsSync(file('src/voyages/infall-camera.js')),'Give the observer a stable, steerable full-sky projection');
  load('src/voyages/infall-camera.js');
  run(`{
    const target=infallTarget('sgr-a');
    for(const [w,h] of [[1280,720],[390,844],[320,568],[844,390]]){
      let prior;
      for(let t=0;t<=infallDuration;t+=.25){
        const s={target,yaw:0,pitch:0,zoom:1,facing:'in'};
        const p=infallMoment(target,t);
        const c=infallFrame(s,p,w,h),axis=infallSight(c,c.cx,c.cy);
        assert(abs(axis[2]+1)<1e-7);
        assert(c.cx>w*.35&&c.cx<w*.65&&c.cy>h*.35&&c.cy<h*.58);
        const size=2*c.focal*Math.tan(infallShadow(p.r)*.5);
        assert(size>min(w,h)*.103&&size<min(w,h)*.445);
        assert(abs(Math.acos(-infallSight(c,c.cx+size,c.cy)[2])-infallShadow(p.r))<1e-6);
        if(prior)assert(abs(c.focal/prior-1)<.012);
        prior=c.focal;
        s.facing='out';
        const outward=infallFrame(s,p,w,h);
        assert(infallSight(outward,c.cx,c.cy)[2]>.9999);
        s.facing='rim';
        const side=infallFrame(s,p,w,h);
        const aim=infallSight(side,c.cx,c.cy);
        assert(abs(Math.acos(-aim[2])-infallShadow(p.r))<.11);
        assert(abs(dot(aim,aim)-1)<1e-7);
      }
    }
    for(let t of [0,18,42,57,72,86,99,104]){
      const p=infallMoment(target,t);
      for(const tangent of [[0,-1],[0,1],[.6,.8],[-.6,.8],[1,0]]){
        const [x,y]=tangent;
        const a=infallDiskPlane(x,y);
        assert(a.phi>0&&a.phi<PI);
        const onPlane=cos(a.phi)*sin(infallTilt)+sin(a.phi)*y*cos(infallTilt);
        assert(abs(onPlane)<1e-6);
        if(y===-1)assert(abs(a.phi-infallTilt)<1e-8);
      }
      const u=1/8,psi=infallShadow(p.r)+.1;
      const ray=infallRay(p.r,psi);
      assert(infallDiskShift(u,ray.energy,-ray.L*.4)>infallDiskShift(u,ray.energy,ray.L*.4));
    }
    assert(abs(infallDiskShift(1/12,1,0)-sqrt(.75))<1e-8);
    assert(infallDiskLight(1/5.9)===0&&infallDiskLight(1/35)===0);
    assert(infallDiskLight(1/8)>infallDiskLight(1/19));
  }`);
  console.log('Stereographic viewing angles, ray–plane intersections and disk shifts passed.');
}

{
  assert(existsSync(file('src/voyages/infall-software.js')),'Project the accretion disk and lensed sky even without WebGL 2');
  load('src/voyages/infall-software.js');
  run(`{
    const dummy={w:128,h:64,pixels:voyageGrain(128,743)};
    dummy.pixels=new Uint8Array([...dummy.pixels,...dummy.pixels]);
    const field=infallField(dummy,[{dir:[0,0,1],mag:1,color:'#fff'}]);
    assert.equal(field.pixels[4*(32*128+64)+3],255);
    assert.notEqual(dummy.pixels[4*(32*128+64)+3],255,'Preserve the other black hole views');
    const w=110,h=74,image=new Uint8ClampedArray(w*h*4);
    const s={target:infallTarget('sgr-a'),zoom:1,pitch:0,yaw:0};
    const tab=createInfallTable(257,44);
    for(const t of [0,18,42,57,71.99,72,72.01,86,104]){
      const p=infallMoment(s.target,t);
      buildInfallTable(tab,p.r);
      for(const facing of ['in','out','rim']){
        s.facing=facing;
        const c=infallFrame(s,p,w,h);
        softwareInfall(image,w,h,c,p,tab,field,true);
        let total=0,lit=0,shadow=0;
        for(let i=0;i<image.length;i+=4){
          assert.equal(image[i+3],255);
          total+=image[i]+image[i+1]+image[i+2];
          if(image[i]+image[i+1]+image[i+2]>190)lit++;
          if(image[i]+image[i+1]+image[i+2]<13)shadow++;
        }
        assert(total>42000,JSON.stringify({facing,t,total}));
        if(facing==='in'){
          assert(shadow>h*2&&lit>25,JSON.stringify({t,shadow,lit}));
          const center=4*(floor(c.cy)*w+floor(c.cx));
          assert(image[center]<5&&image[center+1]<5&&image[center+2]<8);
        }
      }
    }
    assert.equal(infallDiskShift(1/9,1,0),sqrt(1-3/9));
  }`);
  console.log('Visible disk, clear central shadow and returning sky across the horizon passed.');
}

{
  assert(existsSync(file('src/voyages/infall-gpu.js')),'Bend actual sight lines and layer disk images in WebGL 2');
  load('src/voyages/infall-gpu.js');
  run(`{
    for(const [w,h] of [[393,852],[1280,720],[2560,1440],[7680,4320]]){
      const live=infallPixelRatio(w,h,3,false);
      const paused=infallPixelRatio(w,h,3,true);
      assert(live>0&&live<=paused&&paused<=1.81);
      assert(w*h*live*live<1380000);
      assert(w*h*paused*paused<2550000);
    }
    const tab=createInfallTable(1025,64);
    assert(tab.data.byteLength<800000);
    assert(infallLensShader.includes('texelFetch')&&infallLensShader.includes('rayTable'));
    assert(infallBloomShader.includes('textureLod'));
  }`);
}

{
  assert(existsSync(file('src/voyages/infall-deck.js')),'Compare inferred masses, radial signals and camera directions on one clock');
  load('src/voyages/infall-deck.js');
  run(`{
    const s={h:new URLSearchParams('hole=m87-star&view=out&signals=1')};
    const deck=createInfallFlight(s);
    assert.equal(s.hole.id,'m87-star');
    assert.equal(s.facing,'out');
    assert(s.signals);
    assert.equal(deck.duration,104);
    assert.equal(deck.hash(),'&hole=m87-star&view=out&signals=1');
    assert.equal(s.destination,'visit=m87-star');
    const fallback={h:new URLSearchParams('hole=wormhole&view=Sun&signals=on')};
    assert.equal(createInfallFlight(fallback).hash(),'');
    assert.equal(fallback.hole.id,'sgr-a');
    for(const term of ['EHT','Schwarzschild','horizon','Simulated','outward','nonrotating','signal','inferred']){
      assert(deck.notes.toLowerCase().includes(term.toLowerCase()),term);
    }
    assert(infallStage(infallMoment(s.hole,72)).toLowerCase().includes('horizon'));
    assert(infallStage(infallMoment(s.hole,57)).toLowerCase().includes('photon'));
    assert(infallStage(infallMoment(s.hole,95)).toLowerCase().includes('inside'));
    const outer=infallSignal(infallMoment(s.hole,35));
    const inner=infallSignal(infallMoment(s.hole,75));
    assert(outer.received.includes('d')&&outer.strength.includes('%'));
    assert(inner.received.includes('No arrival')&&!inner.strength.includes('%'));
    assert(!JSON.stringify(inner).includes('NaN'));
  }`);
}

{
  const {bundles}=await import('../web/entries.mjs');
  const html=read('index.html');
  assert(bundles['web/infall.js']?.includes('src/voyages/infall-rays.js'),'Load ray tracing only for the plunge');
  assert(html.includes('data-terrain="web/infall.js?')&&!html.includes('src="web/infall.js?'));
  assert(read('src/gravity/gravity.js').includes('Fall in'),'Start from the selected EHT target');
  run(`{
    const route=voyageLink(new URLSearchParams('flight=infall'));
    assert(route&&route.ready()&&route.aliases.includes('Fall into a black hole'));
    assert.equal(route.destination,'visit=sgr-a');
    assert.equal(route.create({h:new URLSearchParams('hole=m87-star')}).hash(),'&hole=m87-star');
  }`);
  console.log('Independent infall route, aperture directions and EHT destination passed.');
}

{
  run(`{
    const hole=infallTarget('sgr-a');
    for(const t of [0,47,72,100])for(const facing of ['rim','in','out']){
      const p=infallMoment(hole,t);
      const from=infallFrame({pitch:.72,yaw:-1.3,zoom:2.14,facing:'rim'},p,970,665);
      const turn=infallTurn(from,facing,p.r);
      const settings={facing,pitch:0,yaw:0,zoom:1,turn};
      const begin=infallFrame(settings,p,970,665);
      assert(dot(from.forward,begin.forward)>.999999&&abs(from.focal-begin.focal)<1e-5);
      let prior=from;
      for(let i=0;i<=100;i++){
        turn.t=i*.01;
        const c=infallFrame(settings,p,970,665);
        assert(dot(c.forward,prior.forward)>.997);
        prior=c;
      }
      const dest=infallFrame({...settings,turn:null},p,970,665);
      assert(dot(prior.forward,dest.forward)>.999999&&abs(prior.focal-dest.focal)<1e-5);
    }
    assert(infallLensShader.includes('textureGrad(atlas'),'Filter periodic longitude at the disk seam');
  }`);
}

{
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const atlas={},document={createElement:()=>({
    getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})})
  })};
  new Function('window','document',read('src/solar/planets.js'))(atlas,document);
  assert.equal(typeof atlas.saturnBandsJob,'function','Allow large flight textures to yield to input');
  function finish(step){
    let count=0;
    while(!step())assert(++count<=150);
    assert(count>10);
  }
  const partial=atlas.saturnBandsJob();
  assert.equal(partial(),false);
  finish(atlas.saturnBandsJob());
  const saturn=atlas.bodyAtlas('saturn').data;
  assert.equal(hash(saturn),'3ae9d6bf560d5aeb3578b6451d693fff40f9c979f7285567b8dfc81d6a8ff245');
  assert.equal(atlas.saturnBandsJob(),null,'Never repeat completed texture work');
  const gravity=new Function(read('src/core/engine.js')+read('src/gravity/lensing.js')+
    '\nreturn {lensField,lensFieldJob};')();
  finish(gravity.lensFieldJob());
  assert.equal(hash(gravity.lensField().pixels),'27cd4d04561673206fe20039862a68087ee1a711c45a01d1ad5ec3f1c7fb6cd5');
  assert.equal(gravity.lensFieldJob(),null);
  let clock=0,called=0,throttled=0;
  const player=run('prepareVoyageTexture');
  const active=()=>true;
  env.performance={now:()=>clock};
  env.scheduler={yield:async()=>{throttled++}};
  await player(active,()=>{clock+=1;return ++called===28});
  assert.equal(called,28);
  assert(throttled>=2&&throttled<8);
  called=throttled=0;
  await player(()=>!throttled,()=>{clock+=1;return ++called>28});
  assert(called<12&&called>0&&throttled===1,'Dropping a flight cancels remaining preparation');
  assert(read('src/voyages/launch.js').includes('prepareVoyageTexture'));
  console.log('Cancelable cold-start rendering preserves Saturn and lens textures byte for byte.');
}

{
  const ui=read('src/voyages/voyage.css');
  const compact=ui.split('@media(max-width:560px){').at(-1);
  assert(!compact.includes('#voyage-cards{grid-template-columns:1fr}'),'Keep every journey title visible on small screens');
  assert(compact.includes('#voyage-cards img')&&compact.includes('#voyage-cards span'));
  assert.equal(run('voyageRoutes.length'),4);
}

{
  const rectification='src/voyages/ring-projection.js';
  assert(existsSync(file(rectification)),'Fly to a radius selected on the curved Cassini panorama');
  load(rectification);
  run(`{
    // Independent checks. Dawes and Keeler were not used for fitting.
    const marks=[
      [90210,[[369,155],[1255,325],[1418,425],[1408,480],[1240,570],[408,732]]],
      [136505,[[3742,0],[4151,50],[5503,325],[5686,480],[5360,680],[3854,946],[3463,990]]],
      [133584,[[3445,0],[5168,300],[5417,475],[3021,999]]]
    ];
    for(const [r,points] of marks)for(const [x,y] of points){
      assert(abs(cassiniRadius(x,y)-r)<180,'registered radius within 180 km at '+x+','+y);
      const point=panoramaTarget(x,y);
      assert(point!==null);
      assert(abs(point-r)<230);
      assert.equal(point%100,0,'No kilometre-level precision from a press mosaic');
    }
    for(const [x,y] of [[5800,490],[4450,0],[4500,985],[-1,69],[231,1050],[NaN,467],[350,NaN]]){
      assert.equal(panoramaTarget(x,y),null,'Do not target the sky outside the outer A ring');
    }
    for(const y of [0,225,376,478,615,840,999]){
      let last=-Infinity;
      for(let x=0;x<5890;x+=17){
        const r=cassiniRadius(x,y);
        assert(r>last);
        assert(abs(cassiniColumn(r,y)-x)<.001);
        last=r;
      }
    }
    assert(cassiniColumn(130000,50)+900<cassiniColumn(130000,470),'Trace the arc across the image');
    assert.equal(cassiniColumn(80000,0),null,'Some arcs are cropped by the source frame');
  }`);
  console.log('Panoramic Rings follows the curvature of the held-out Keeler and Dawes gaps.');
}

{
  const model='catalog/saturn/fit-panorama.mjs';
  assert(existsSync(file(model)),'Publish the landmark measurements and camera fit');
  const {fitPanorama}=await import(file(model));
  const {coefficients,count,maxError,rmse}=fitPanorama();
  assert.equal(count,88);
  assert(rmse<55&&maxError<180);
  run('photoPlane').forEach((p,i)=>assert(Math.abs(p-coefficients[i])<Math.max(1e-9,Math.abs(p)*1e-7)));
  const source=readFileSync(file('catalog/saturn/pia06175-c24b81b30b61.jpg'));
  assert.equal(createHash('sha256').update(source).digest('hex'),'c24b81b30b617dbb82690886434f711293b414ec05da837bb971d698b067e025');
  assert(source.length<445000);
}

{
  run(`{
    for(const [w,h] of [[1010,260],[402,240],[280,188],[840,138],[1270,194]]){
      for(const km of [74700,80000,119000,128000,133600,136700]){
        let previous=Infinity;
        for(const zoom of [1,2,4,8]){
          const f=panoramaWindow(w,h,km,zoom);
          assert(f.w<=5890&&f.h<=1000&&f.w>0&&f.h>0);
          assert(abs(f.w/f.h-w/h)<1e-9,'preserve the mosaic aspect ratio');
          assert(f.x>=0&&f.y>=0&&f.x+f.w<=5890.00001&&f.y+f.h<=1000.00001);
          assert(f.w<previous);
          previous=f.w;
          const x=cassiniColumn(km,448);
          assert(x>=f.x&&x<=f.x+f.w&&448>=f.y&&448<=f.y+f.h,'keep the selected arc visible after zooming');
          const pointer=panoramaPick(f,(x-f.x)/f.w,(448-f.y)/f.h);
          assert.equal(pointer,km);
          for(const [u,v] of [[-.1,.5],[.2,NaN],[.7,1.1]])assert.equal(panoramaPick(f,u,v),null);
        }
      }
    }
  }`);
  const html=read('index.html');
  const tag=html.match(/<img [^>]*id="cassini-plate"[^>]*>/)?.[0]||'';
  assert(tag.includes('data-map="catalog/saturn/pia06175-c24b81b30b61.jpg"')&&!tag.includes('src='),'request the image only on demand');
  const entries=read('web/entries.mjs');
  for(const script of ['ring-projection','ring-panorama'])assert(entries.includes("'src/voyages/"+script+".js'"));
  console.log('Cassini mosaic framing and target selection work from phone to widescreen.');
}

{
  const panel='src/voyages/ring-panorama.js';
  assert(existsSync(file(panel)),'Select a radius from Cassini with mouse, touch or keyboard');
  load(panel);
  run(`{
    const state={target:128001,h:new URLSearchParams('ring=128001')};
    const flight=createRingFlight(state);
    assert(flight.tools.includes('id="ring-open-photo"'));
    assert(flight.notes.includes('PIA06175'));
    assert.equal(readPanorama(state.h),null);
    for(const value of ['','0','0x0','Inf','999990','-1','abc','82000.67']){
      assert.equal(readPanorama(new URLSearchParams('photo='+value)),null);
    }
    const selection={km:133600,zoom:4};
    state.photo=selection;
    const stored=flight.hash(state);
    assert(stored.includes('&ring=128001'),'inspecting an image must not commit a new flight');
    assert(stored.includes('&photo=133600'));
    const back=readPanorama(new URLSearchParams(stored));
    assert.equal(back.km,selection.km);
    assert.equal(back.zoom,selection.zoom);
    assert.equal(readPanorama(new URLSearchParams('photo=117600&scale=64')).zoom,1);
    assert.equal(readPanorama(new URLSearchParams('photo=117619')).km,117600);
    let requested;
    state.reset=()=>{state.resetCalled=true};state.seek=(t,play)=>{requested={t,play}};
    for(const [inside,reduced] of [[true,false],[false,false],[false,true]]){
      state.photo={...selection};state.resetCalled=false;
      const target=state.photo.km;
      enterPanoramaFlight(state,inside,reduced);
      assert.equal(state.target,target);assert(!state.photo&&state.resetCalled);
      assert.equal(requested.play,!inside&&!reduced);
      assert.equal(requested.t,inside?52:32);
    }
  }`);
}

{
  run(`{
    const bins=makeRingBins();
    const strip=panoramaProfile(bins,619);
    assert.equal(strip.length,619);
    const averageAt=km=>strip[floor((km-ringPlate.min)/(ringPlate.max-ringPlate.min)*strip.length)];
    assert(averageAt(105000)>.8);
    assert(averageAt(133600)<.02);
    assert(averageAt(128000)>.15);
    assert(strip.every(x=>x>=0&&x<=1));
    for(const [i,v] of [[0,'τ '],[1,'Limit'],[2,'Interp.'],[3,'Limit']]){
      const text=ringOpticalText({flags:i,tau:-.0123});
      assert(text.includes(v)&&text.includes('-0.0123'));
    }
    const mosaic=panoramaSelection({target:128000,manual:{r:119000.31}});
    assert.equal(mosaic.km,119000,'manual flight previews the current location');
  }`);
}

{
  run(`{
    assert.equal(panoramaBlocked(readVims(128000)),'45.1%');
    assert.equal(panoramaBlocked(readVims(133570)),'0.0%');
    assert.equal(panoramaBlocked(readVims(99047)),'Limit · 98.8%');
    assert(panoramaBlocked({flags:2,tau:.4}).startsWith('Interp.'));
    assert(panoramaBlocked({flags:3,tau:4.4}).startsWith('Limit'));
    const frame=panoramaWindow(345,200,119000,4);
    const span=panoramaSpan(frame);
    const mark=(119000-ringPlate.min)/(ringPlate.max-ringPlate.min);
    assert(span[0]<mark&&span[1]>mark);
    for(const [idx,delta] of [[0,0],[1,frame.w]]){
      const values=Array.from({length:251},(_,i)=>cassiniRadius(frame.x+delta,frame.y+i));
      const radius=idx?max(...values):min(...values);
      const projected=lerp(ringPlate.min,ringPlate.max,span[idx]);
      assert(abs(radius-projected)<.1,'cover every row of the crop');
    }
    const full=panoramaSpan(panoramaWindow(1200,180,105000,1));
    assert.equal(full[0],0);
    assert.equal(full[1],1);
  }`);
}

{
  assert(existsSync(file('src/voyages/body-shape.js')),'A common reversible shape codec for the two Cassini meshes and Rosetta');
  for(const [moon,vertices,plates,km3] of [['pan',13736,27468,10760.39956],['daphnis',13465,26926,247.21270]]){
    const url='catalog/saturn/'+moon+'.js';
    assert(existsSync(file(url)),'Include the Cassini shape and Horizons state vectors of '+moon);
    assert(gzipSync(read(url)).length<108000,'Load just one light moon shape on request');
    load(url);
    run(`{
      const record=window.GAP_BODIES.${moon};
      const {points:p,faces:f}=decodeBodyShape(record.shape);
      assert.equal(p.length,3*${vertices});assert.equal(f.length,3*${plates});
      const edges=new Set();
      const get=i=>Array.from(p.subarray(i*3,i*3+3));
      let volume=0;
      for(let i=0;i<f.length;i+=3){
        const [a,b,c]=f.subarray(i,i+3);
        const x=get(a),y=get(b),z=get(c);
        assert(hypot(...cross(add(x,y,-1),add(x,z,-1)))>0,'nondegenerate facets');
        volume+=dot(x,cross(y,z))/6;
        for(const edge of [65536*a+b,65536*b+c,65536*c+a]){
          assert(!edges.has(edge),'no repeated directed edges');edges.add(edge);
        }
      }
      for(const edge of edges)assert(edges.has(65536*(edge&65535)+(edge>>>16)),'watertight');
      assert(abs(volume/${km3}-1)<.0001,'preserve the model volume in km³');
      assert.throws(()=>decodeBodyShape({...record.shape,data:record.shape.data.slice(8)}));
      assert.equal(record.track.length,37);
      assert(record.track.every(state=>state.length===18&&state.every(Number.isFinite)));
    }`);
  }
  console.log('Cassini shape volume, topology, round trip and separate file budgets passed.');
}

{
  const fileName='src/voyages/gap-orbit.js';
  assert(existsSync(file(fileName)),'Reconstruct the two ring-grazing passes from Horizons vectors');
  load(fileName);
  run(`{
    const checks=[
      ['pan',133585.067,1.22,[-16021.719,5916.950,14262.458],
        [11891.62553463185,18353.74078165181,4156.30753091493],
        [-35328.06370682619,128667.7718316407,-6442.218800962226]],
      ['daphnis',136505.207,1.375,[17158.021,-8673.248,11344.092],
        [-19284.23602581147,8716.89609112087,-7137.363343904199],
        [-16228.3241890655,135265.8124506915,-8571.74933547071]]
    ];
    for(const [name,r,h,ship,shipHalf,moonHalf] of checks){
      const data=GAP_BODIES[name];
      const mid=gapState(data,1080);
      assert(abs(mid.r-r)<.01&&abs(mid.h-h)<.01,'reproduce the local frame');
      assert(hypot(...add(mid.ship,ship,-1))<.02);
      assert(abs(hypot(...mid.sun)-1)<1e-8);
      assert(mid.sun[1]>.43&&mid.sun[1]<.47);
      assert(mid.kms>16.6&&mid.kms<17);
      for(const [i,ref] of [[0,shipHalf],[6,moonHalf]]){
        const state=gapVector(data.track,1050,i);
        assert(hypot(...add(ref,state,-1))<.0001,'withheld Horizons half-minute sample');
      }
      const closest=closestGapTime(data);
      assert(closest>1050&&closest<1110);
      const approach=gapState(data,closest);
      assert(approach.range<=mid.range);
      for(const t of [closest-1,closest+1])assert(gapState(data,t).range>approach.range);
      for(let i=0;i<=36;i++){
        const state=gapState(data,i*60);
        assert(abs(state.range-hypot(...data.track[i].slice(0,3)))<1e-6);
        assert(Math.abs(dot(cross(state.east,state.north),state.out)-1)<1e-9);
        assert.equal(ringZone(state.r),name==='pan'?'Encke Gap':'Keeler Gap');
      }
    }
    assert.equal(gapState(GAP_BODIES.pan,1080).clock,'18:06:00 TDB');
    assert.equal(gapState(GAP_BODIES.daphnis,1080).clock,'13:21:00 TDB');
    assert.deepEqual(gapVector(GAP_BODIES.pan.track,-80,0),gapVector(GAP_BODIES.pan.track,0,0));
  }`);
}

{
  const script='src/voyages/gap-camera.js';
  assert(existsSync(file(script)),'Make both flyby cameras orbit the actual 3D shape');
  load(script);
  run(`{
    const defaults={yaw:0,pitch:0,zoom:1};
    for(const name of ['pan','daphnis']){
      const product=GAP_BODIES[name];
      const options=gapInfo(name);
      const core=options.radius;
      for(const track of [false,true]){
        const route={track,product,options};
        let previous;
        for(let i=0;i<=860;i++){
          const frame=gapPose({...defaults,time:i*.1},route);
          const camera=voyageBasis(frame,980,710);
          const at=voyagePoint(camera,frame.center),q=frame.epoch;
          assert(hypot(at.x-camera.cx,at.y-camera.cy)<.0001);
          assert(abs(frame.eye[1]+frame.center[1]-q.h)<.00001);
          assert(abs(frame.eye[0]+frame.center[0])<.00001);
          assert(abs(frame.eye[2]+frame.center[2]-q.r)<.00001);
          assert(abs(frame.range-at.z)<1e-7);
          assert(frame.range>core*2.35);
          const extent=camera.focal*core/at.z;
          assert(extent<295);
          if(track){
            assert(hypot(...add(frame.center,q.ship))<1e-6,'anchor real travel at the Cassini vectors');
            assert(extent>38);
          }else if(i===430)assert(extent>131,'get up close to the equatorial ridge');
          if(previous){
            assert(abs(Math.log(frame.range/previous.range))<.04);
            assert(dot(camera.forward,previous.forward)>.999);
          }
          previous={range:frame.range,forward:camera.forward};
        }
        const p=gapPose({...defaults,time:43},route);
        const moved=gapPose({time:43,yaw:.14,pitch:.27,zoom:1.5},route);
        assert(abs(p.range-moved.range)<1e-6);
        if(track)assert.deepEqual(moved.eye,p.eye);
        else assert(hypot(...add(moved.eye,p.eye,-1))>core*.1);
        assert(moved.lens>p.lens);
      }
    }
    assert.equal(gapInfo('bogus'),null);
    assert.equal(gapInfo('__proto__'),null);
    console.log('Both gap cameras stay outside the meshes and keep the moons centered.');
  }`);
}

{
  assert(existsSync(file('src/voyages/gap-surface.js')),'Use the planetocentric shape in the ring camera frame');
  load('src/voyages/gap-surface.js');
  run(`{
    const opts={time:43,yaw:0,pitch:0,zoom:1};
    for(const product of Object.values(GAP_BODIES)){
      const s={...opts,gap:{product,options:gapInfo(product.name)}};
      const mesh=s.gap.mesh=gapSurface(product),v=mesh.points;
      const original=decodeBodyShape(product.shape).points;
      for(let i=0;i<v.length;i+=3){
        assert(abs(v[i]+original[i+1])<1e-7&&abs(v[i+1]-original[i+2])<1e-7&&abs(v[i+2]+original[i])<1e-7);
      }
      const buffer=new Uint8ClampedArray(280*158*4),z=new Float32Array(280*158);
      for(const t of [23,35,43,72]){
        s.time=t;
        for(const track of [false,true]){
          s.gap.track=track;
          const p=gapPose(s,s.gap),c=ringCamera(s,p,280,158);
          assert.deepEqual(c.eye,p.eye);
          assert.deepEqual(c.sun,p.epoch.sun);
          assert.deepEqual(c.body.center,p.center);
          paintGapBody(c,280,158,buffer,z);
          const center=73*280+140;
          const diameter=mesh.limit;
          assert(abs(1/z[center]-p.range)<diameter);
          assert(buffer[center*4+3]===255);
          assert(buffer.every(Number.isFinite));
          assert(z.filter(x=>x>0).length>130&&z.filter(x=>x>0).length<17000);
        }
      }
    }
  }`);
}

{
  const source='src/voyages/gap-wakes.js';
  assert(existsSync(file(source)),'Optional, mass-dependent deflection of each gap edge');
  load(source);
  run(`{
    const disabled=gapWake(136504,17.5,0);
    for(const displacement of disabled.samples)assert(abs(displacement)<1e-7);
    for(const name of ['pan','daphnis']){
      const info=gapInfo(name);
      assert(info.mass>0&&info.width>0);
      const w=gapWake(info.orbit,info.width/2,info.mass);
      const finer=gapWake(info.orbit,info.width/2,info.mass,.008);
      const scale=info.width/2;
      let upstream=0,downstream=0;
      for(let i=-40;i<=40;i+=.0125){
        const x=scale*i;
        const out=gapDeflection(w,x,scale);
        const inside=gapDeflection(w,-x,-scale);
        assert(abs(out+inside)<.0001,'the two edges have opposite drift');
        assert(abs(out-gapDeflection(finer,x,scale))<.01,'convergence of edge displacement to 10 m');
        if(i<-2)downstream=max(downstream,abs(out));
        if(i>2)upstream=max(upstream,abs(out));
        assert.equal(gapDeflection(w,x,scale*4),0);
        assert.equal(gapDeflection(w,x,0),0);
      }
      assert(downstream>1&&downstream<scale*.55);
      assert(upstream*3<downstream,'outer edge ripples trail the satellite');
      assert.equal(gapDeflection(w,1e5,scale),0);
    }
    assert.equal(gapDeflection(null,100,20),0);
  }`);
}

{
  run(`{
    const scene={profile:makeRingBins(),eye:[0,3,105000],sun:[0,.77,.638]};
    const a=new Uint8ClampedArray([17,22,31,255]);
    shadeRingPixel(scene,0,-1,0,.001,a,0,.5);
    assert.deepEqual(Array.from(a),[17,22,31,255],'a nearby moon hides the ring behind it');
    shadeRingPixel(scene,0,-1,0,.001,a,0,.1);
    assert(a[0]>218,'a foreground opaque ring hides the moon');
    const b=new Uint8ClampedArray([17,22,31,255]);
    scene.eye=[0,3,136502];
    shadeRingPixel(scene,0,-1,0,.001,b,0,.1);
    assert(b[0]<20,'the moon stays visible through the Keeler Gap');
  }`);
}

{
  assert(existsSync(file('src/voyages/gap-gpu.js')),'Use a separate depth-tested layer for the irregular moon and foreground ice');
  load('src/voyages/gap-gpu.js');
  run(`{
    const stages=gapShaderStages();
    for(const shader of Object.values(stages))assert(shader.startsWith('#version 300 es'));
    assert(stages.rings.includes('gl_FragDepth'));
    assert(stages.surface.includes('sampler2DShadow'));
    assert(stages.rings.includes('texelFetch')&&stages.rings.includes('opacity'));
    assert(stages.rings.includes(ringSampling),'sample the same 70,501 optical depths');
    for(const z of [4,14,300,23000]){
      const near=gapNear(z);
      assert(near<z*.48&&near>0);
      const planetDepth=1-near/z;
      assert(planetDepth<1&&planetDepth>.1);
      assert(1-near/(z*.67)<planetDepth&&1-near/(z*2)>planetDepth);
    }
  }`);
}

{
  const picker='src/voyages/gap-picker.js';
  assert(existsSync(file(picker)),'Direct and optional satellite flybys can be cancelled or retried in place');
  run(`{
    const model={h:new URLSearchParams('ring=128000')};
    const flight=createRingFlight(model);
    assert(flight.tools.includes('ring-open-moons'));
    assert(flight.tools.includes('data-gap="pan"')&&flight.tools.includes('data-gap="daphnis"'));
    assert.equal(flight.hash(model),'&ring=128000');
    assert.equal(gapLink(new URLSearchParams('flyby=__proto__')),null);
    assert.equal(gapLink(new URLSearchParams('flyby=pan&photo=128000')),null);
    for(const name of ['pan','daphnis'])for(const track of [false,true])for(const waves of [false,true]){
      const params=new URLSearchParams({flyby:name,view:track?'cassini':'orbit',waves:waves?'1':'0'});
      const pick=gapLink(params);
      assert.deepEqual(pick,{name,track,waves});
      model.gap=pick;
      const url=flight.hash(model);
      const restored=gapLink(new URLSearchParams(url));
      assert.deepEqual(pick,restored);
      assert(url.startsWith('&ring=128000'));
      const stages=gapGuide({...pick,product:GAP_BODIES[name]});
      assert(stages[0][0]===0&&stages.every(([t],i)=>t<86&&(!i||t>stages[i-1][0]+4)));
    }
    const s={time:43,yaw:0,pitch:0,zoom:1};
    const route={name:'pan',options:gapInfo('pan'),product:GAP_BODIES.pan,track:false};
    const p=gapPose(s,route);
    route.track=true;
    const end=gapPose(s,route);
    route.from=p;
    let last=null;
    for(let i=0;i<=150;i++){
      route.blend=i/150;
      const pos=gapPose(s,route);
      if(last)assert(abs(Math.log(pos.range/last.range))<.08);
      if(i===0)assert(hypot(...add(p.eye,pos.eye,-1))<1e-6);
      if(i===150)assert(hypot(...add(end.eye,pos.eye,-1))<1e-6);
      last=pos;
    }
  }`);
}

{
  const html=read('index.html');
  for(const [id,sha,asset] of [['pan','262cc4a65601','pia21436'],['daphnis','d92523c6a61e','pia21056']]){
    const url='catalog/saturn/'+asset+'-'+sha+'.jpg';
    const tag=html.match(new RegExp('<img [^>]*id="ring-image-'+id+'"[^>]*>'))?.[0]||'';
    assert(tag.includes('data-map="'+url+'"')&&!tag.includes(' src='),'keep camera references optional on mobile');
    assert(createHash('sha256').update(readFileSync(file(url))).digest('hex').startsWith(sha));
    assert(html.includes('data-terrain="web/ring-'+id+'.js'));
    assert(!html.includes('src="web/ring-'+id+'.js'));
  }
  const deck=read('src/voyages/gap-deck.js');
  for(const word of ['Cassini','Simulated','JPL Horizons','VIMS','PDS','OBJ','Light','TDB','Space Science Institute']){
    assert(deck.includes(word),'identify '+word+' to visitors');
  }
}

run(`{
  const points=makeRingIce(),groups=ringParticleBuffer();
  const p=ringFlightAt({target:128000},51),camera=voyageBasis(p,960,600);
  gatherRingIce(points,groups,[new Float32Array(70501)],p,camera,51);
  assert.deepEqual(groups.map(x=>x.count),[0,0,0],'an empty sheet should have no resolved ice');
  const body={h:new URLSearchParams('flyby=daphnis')};
  const flight=createRingFlight(body);
  assert.equal(body.target,136504,'return to the same gap from a shared flyby');
  assert(flight.tools.indexOf('id="ring-moon-list"')<flight.tools.indexOf('id="ring-choices"'),'moon choices are inside the instrument');
  const pan={h:new URLSearchParams('flyby=pan')};
  createRingFlight(pan);
  assert.equal(pan.target,133584);
  const custom={h:new URLSearchParams('flyby=pan&ring=120300')};
  createRingFlight(custom);
  assert.equal(custom.target,120300);
}`);

run(`{
  for(const name of ['pan','daphnis']){
    const product=GAP_BODIES[name],options=gapInfo(name),route={product,options,track:false};
    const pose=time=>gapPose({time,yaw:0,pitch:0,zoom:1},route);
    const close=pose(43);
    const phase=Math.acos(dot(mul(close.center,-1/close.range),close.epoch.sun))/RAD;
    assert(phase>49&&phase<83,'oblique sunlight at closest virtual approach makes relief readable');
    assert(pose(65).eye[1]<0,'pass under the rings in both flights');
    if(name==='daphnis'){
      const start=pose(0);
      assert(start.elev>1,'see both edges of the Keeler Gap on arrival');
      assert(start.az>0&&close.az<-.6,'orbit around the leading side of Daphnis');
    }
    const real=gapPose({time:43,yaw:0,pitch:0,zoom:1},{...route,track:true});
    assert.equal(real.tracking,true);
  }
}`);

run(`{
  assert.equal(typeof moonAtRing,'function','discover moons from the measured radius and the photo');
  for(const r of [133423,133500,133600,133700,133745])assert.equal(moonAtRing(r),'pan');
  for(const r of [136487,136500,136522])assert.equal(moonAtRing(r),'daphnis');
  for(const r of [128000,133400,133746,136486,136523,136700])assert.equal(moonAtRing(r),null);
}`);
{
  const html=read('src/voyages/ring-panorama.js');
  assert(html.includes('id="plate-meet"')&&html.includes('value="136500"'));
}

run(`{
  assert.equal(typeof voyageSearch,'object','discover either satellite without opening a ring menu');
  assert(voyageSearch.every(o=>o.kind&&o.en&&o.name&&o.id));
  assert.equal(new Set(voyageSearch.map(o=>o.id)).size,voyageSearch.length);
  for(const name of ['Pan','Daphnis']){
    const jump=voyageSearch.find(q=>q.name===name);
    assert(jump&&!voyageRoutes.includes(jump));
    const params=new URLSearchParams(jump.link);
    assert.equal(voyageLink(params),voyageRoutes[0]);
    assert.equal(gapLink(params).name,name.toLowerCase());
    assert.equal(readVoyageTime(params,86,false).playing,true);
    assert.equal(readVoyageTime(params,86,true).playing,false);
    assert(jump.aliases.includes(name==='Pan'?'Encke Gap':'Keeler Gap'));
  }
}`);

{
  const html=read('index.html');
  const data=run("GAP_BODIES");
  for(const name of ['pan','daphnis']){
    const frames=data[name].exposures;
    assert(Array.isArray(frames),'attach the original Cassini ISS exposure geometry');
    assert.equal(frames.length,name==='pan'?9:3);
    let previous=-1;
    for(const row of frames){
      assert(row.seconds>previous&&row.seconds>=0&&row.seconds<=2160);
      previous=row.seconds;
      const uri='catalog/saturn/iss/'+row.id+'-'+row.digest+'.jpg';
      const tag=html.match(new RegExp('<img [^>]*id="iss-'+row.id+'"[^>]*>'))?.[0]||'';
      assert(tag.includes('data-map="'+uri+'"')&&!tag.includes(' src='),'defer camera scans until requested');
      const image=readFileSync(file(uri));
      assert(image.length<32000&&image[0]===255&&image[1]===216);
      assert.equal(createHash('sha256').update(image).digest('hex').slice(0,12),row.digest);
      const dh=Date.parse(row.utc+'Z')-Date.parse(data[name].begin+'Z');
      assert(Math.abs(row.seconds-dh/1000-69.184)<.002);
    }
  }
  run(`{
    const green=GAP_BODIES.daphnis.exposures[0];
    assert.equal(green.id,'N1863267232_1');
    assert.equal(green.utc,'2017-01-16T13:06:18.761');
    assert.equal(green.filters,'CL1 / GRN');
    assert.deepEqual([green.line,green.sample,green.km,green.north,green.scale,green.phase],
      [764.60273,656.53423,28026.716,336.19038,.16783974,70.35259]);
    const clear=GAP_BODIES.pan.exposures[6];
    assert.equal(clear.id,'N1867604669_1');
    assert.equal(clear.utc,'2017-03-07T17:56:28.204');
    assert.equal(clear.filters,'CL1 / CL2');
    assert.deepEqual([clear.line,clear.sample,clear.km,clear.north,clear.scale,clear.phase],
      [524.67846,488.49465,24543.291,144.44628,.14694666,19.175674]);
  }`);
}

{
  const src='src/voyages/gap-frame.js';
  assert(existsSync(file(src)),'reconstruct the actual camera scale, pole direction and off-axis framing');
  load(src);
  run(`{
    let maxRangeError=0,maxPhaseError=0;
    for(const g of Object.values(GAP_BODIES)){
      const rows=g.exposures;
      assert.equal(nearestExposure(rows,0),0);
      assert.equal(nearestExposure(rows,2160),rows.length-1);
      for(const [idx,row] of rows.entries()){
        assert.equal(nearestExposure(rows,row.seconds),idx);
        const s={gap:{name:g.name,track:true,product:g,options:gapInfo(g.name),waves:false}};
        const p=gapFrameAt(s.gap,row),c=voyageBasis(p,1024,1024);
        const center=voyagePoint(c,p.center),north=voyagePoint(c,add(p.center,[0,1,0]));
        const clock=Math.atan2(north.x-center.x,center.y-north.y);
        assert(abs(sin(clock-row.north*RAD))<.0001&&cos(clock-row.north*RAD)>.99);
        assert(abs(center.x-(row.sample-.5))<.001&&abs(center.y-(row.line-.5))<.001);
        assert(abs(p.range/c.focal-row.scale)<1e-8);
        assert(abs(p.epoch.seconds-row.seconds)<1e-6);
        const phase=Math.acos(dot(p.epoch.sun,mul(p.center,-1/p.range)))/RAD;
        maxRangeError=max(maxRangeError,abs(p.range-row.km));
        maxPhaseError=max(maxPhaseError,abs(phase-row.phase));
        for(const zoom of [1,2,4]){
          const frame=exposureCrop(row,zoom);
          assert(frame.x<=0&&frame.y<=0&&frame.x+zoom>=1&&frame.y+zoom>=1);
          assert(frame.x+zoom*p.cx>=.22&&frame.x+zoom*p.cx<=.78);
          assert(frame.y+zoom*p.cy>=.22&&frame.y+zoom*p.cy<=.78);
        }
        s.iss=row;
        const snap=new URLSearchParams(gapHash(s));
        assert.equal(snap.get('frame'),row.id);
        assert.equal(exposureLink(g,snap),idx);
      }
      assert.equal(exposureLink(g,new URLSearchParams('frame=__proto__')),-1);
      assert.equal(exposureLink(g,new URLSearchParams()),-1);
    }
    assert(maxRangeError<20&&maxPhaseError<.025,[maxRangeError,maxPhaseError].join(' '));
    console.log('ISS index vs Horizons maximum range (km) and phase (degrees)',maxRangeError,maxPhaseError);
  }`);
}

{
  const src='src/voyages/gap-compare.js';
  assert(existsSync(file(src)),'open and scrub the matching ISS frames in a modal');
  load(src);
  run(`{
    const html=gapComparisonUI();
    for(const part of ['type="range"','Observed','Model','Compare','iss-prev','iss-next','iss-fly','iss-image','iss-model','Retry']){
      assert(html.includes(part),'mission frame control '+part);
    }
    const rows=GAP_BODIES.pan.exposures;
    assert.equal(issFlightTime(rows[0]),rows[0].seconds*86/2160);
    const m=issDetails(rows[6]);
    assert(m.includes('147 m/px')&&m.includes('19.2°'));
    assert(m.includes('24,543 km')&&m.includes('17:56:28.204 UTC'));
    assert(issPreview(GAP_BODIES.pan,rows[6]).endsWith('COISS_2111/data/1867604117_1867668218/N1867604669_1_full.png'));
    assert(issPreview(GAP_BODIES.daphnis,GAP_BODIES.daphnis.exposures[1]).includes('COISS_2110/data/1863231911_1863269539/'));
  }`);
}

run(`{
  for(const product of Object.values(GAP_BODIES)){
    for(const row of product.exposures){
      const state=gapState(product,row.seconds);
      assert.equal(state.utc,row.utc,'return to the same UTC observation instant');
    }
    const g={name:product.name,options:gapInfo(product.name),product,track:true,waves:true};
    assert.equal(gapAutoplay({restore:true,playing:true},true,true),false);
    assert.equal(gapAutoplay({restore:true,playing:true},false,false),true);
    assert.equal(gapAutoplay({restore:true,playing:false},false,false),false);
    assert.equal(gapAutoplay({restore:false,playing:false},false,false),true);
    assert.equal(gapAutoplay({restore:false,playing:true},true,false),true);
    assert.equal(gapAutoplay({restore:false,playing:false},true,false),false);
  }
}`);

run(`{
  const s={target:128000};
  assert.equal(typeof ringEvidence,'function','avoid stale A-ring evidence after switching to a moon');
  for(const [body,center,pps] of [['pan','133,584 km','133,585 km'],['daphnis','136,504 km','136,505 km']]){
    s.gap={name:body,options:gapInfo(body)};
    const notes=ringEvidence(s,128000);
    assert(notes.vims.includes(s.gap.options.gap)&&notes.vims.includes(center));
    assert(notes.pps.includes(pps));
  }
  s.gap=null;
  assert(ringEvidence(s,128000).vims.includes('A ring · 128,000 km · τ 0.5998'));
  assert(ringEvidence(s,128000).pps.includes('0.4802'));
  assert(ringEvidence(s,133570).vims.includes('Encke Gap'));
}`);

run(`{
  let layer=2,prevented=0;
  const s={escape:()=>{if(!layer)return false;layer--;return true}};
  const event={key:'Escape',preventDefault(){prevented++}};
  assert.equal(typeof consumeVoyageEscape,'function');
  assert(consumeVoyageEscape(s,event));
  assert.equal(layer,1);
  assert(consumeVoyageEscape(s,{...event,repeat:true}));
  assert.equal(layer,1,'holding Escape leaves at most one nested layer');
  assert(consumeVoyageEscape(s,event));
  assert.equal(layer,0);
  assert.equal(prevented,3);
  assert(!consumeVoyageEscape(s,event),'native dialog can now leave the voyage');
  assert.equal(prevented,3);
}`);

run(`{
  const modal={open:true,close(){this.open=false}};
  let stopped=0,cancelled=0;
  const e={key:'ArrowDown',stopPropagation(){stopped++},preventDefault(){cancelled++}};
  assert.equal(typeof voyageDialogKey,'function');
  voyageDialogKey(modal,e);
  assert.equal(stopped,1);assert.equal(cancelled,0);assert(modal.open);
  voyageDialogKey(modal,{...e,key:'Escape'});
  assert.equal(stopped,2);assert.equal(cancelled,1);assert(!modal.open);
}`);

{
  const product='catalog/comet/philae.js';
  assert(existsSync(file(product)),'Fly with Philae along the two ESA reconstructions');
  assert(gzipSync(read(product)).length<18000,'small, independently loaded trajectory');
  load(product);
  load('src/voyages/philae-track.js');
  run(`{
    // Independent SPICE samples in 67P/C-G_CK, with off-grid checks.
    const states=[
      [0,[-17169937,10150778,10689812]],
      [6431.038,[-2378509,15467518,8220787]],
      [21777.201,[4823820,-1194187,2062796]],
      [25142.98,[2124798,-967212,502857]],
      [25143.98,[2123468,-959272,497006]],
      [25644.092,[2229473,-901127,389573]],
      [27900.98,[2422859,-572916,-169830]],
      [27921.574,[2426261,-570456,-172421]],
      [31252.05,[2515874,-172416,-362550]],
      [31826.98,[2450316,-85915,-337500]],
      [32167,[2446492,-67884,-347674]],
      [32177,[2446170,-67350,-347848]]
    ];
    for(const [sec,mm] of states){
      const p=philaeState(sec);
      assert(hypot(...add(mul(p.position,1e6),mm,-1))<5,'reconstruction sample '+sec);
      assert(abs(hypot(...p.sun)-1)<1e-9);
      assert(dot(cross(p.x,p.y),p.north)>.9999999);
    }
    assert(abs(philaeState(25143.9799).speed-1.0101)<.0001);
    assert(abs(philaeState(25143.98).speed-.3298)<.001);
    assert(abs(philaeState(32177).sun[1]+.383117)<.00001);
    assert.equal(philaeAt(0).utc,'08:35:00');
    assert.equal(philaeAt(40).utc,'15:34:04');
    assert.equal(philaeAt(59).utc,'16:20:01');
    assert.equal(philaeAt(81).utc,'17:25:27');
    assert.equal(philaeAt(95).utc,'17:31:17');
    let last=null;
    for(let i=0;i<=1920;i++){
      const p=philaeAt(i*.05);
      assert(p.sec>=0&&p.sec<=32177&&(!last||p.sec>=last.sec-1e-8));
      assert(hypot(...add(p.position,p.anchor,-1))<.00921,'display registration stays local');
      if(last){
        assert(dot(p.x,last.x)>.997);
        if(abs(i*.05-40)<.075)assert(hypot(...add(p.anchor,last.anchor,-1))<.001);
      }
      last=p;
    }
  }`);
}

{
  const product='catalog/comet/philae-attitude.js';
  assert(existsSync(file(product)),'Use reconstructed attitudes only where supported');
  load(product);
  load('src/voyages/philae-attitude.js');
  run(`{
    const at=philaeAttitude;
    for(const [sec,normal] of [
      [0,[-.8466,.1494,.5108]],[8000,[-.76085,.40368,.50809]],
      [12500,[.20383,.85565,.47572]],[24250,[.97636,-.2038,.07202]],
      [25143.98,[.83122,-.45365,.32138]],[32177,[-.1447,-.5522,.8211]]
    ]){
      const p=at(sec);
      assert(p.reconstructed,'kernel coverage '+sec);
      assert(dot(p.up,normal)>.999,'attitude '+sec);
    }
    for(const sec of [2,6000,11000,15600,17900,22200,25130,25145,27176,31827]){
      assert(!at(sec).reconstructed,'gaps are illustrative '+sec);
    }
    let last;
    for(let t=0;t<=32177;t+=3){
      const p=at(t);
      assert(abs(hypot(...p.up)-1)<1e-8&&dot(cross(p.front,p.left),p.up)>.99999);
      if(last)assert(dot(last.up,p.up)>.99,'continuous up at '+t);
      last=p;
    }
  }`);
}

{
  assert(existsSync(file('src/voyages/philae-craft.js')),'Tripod lander with solar hood');
  load('src/voyages/philae-craft.js');
  run(`{
    for(const cheap of [true,false]){
      const v=philaeCraft(cheap);
      assert(v instanceof Float32Array&&v.length%36===0);
      assert(v.every(isFinite));
      assert(v.length/36<(cheap?1800:7100));
      const feet=new Set();
      for(let i=0;i<v.length;i+=12){
        assert(abs(hypot(v[i+3],v[i+4],v[i+5])-1)<1e-4);
        assert(hypot(v[i],v[i+1],v[i+2])<1.88);
        if(v[i+2]<-.89)feet.add(round(3*Math.atan2(v[i+1],v[i])/TAU)+0);
      }
      assert.equal(feet.size,3);
      assert(v.some((value,i)=>i%12===10&&value>4),'tiled solar arrays');
    }
  }`);
}

{
  const product='catalog/comet/agilkia.js';
  assert(existsSync(file(product)),'Local stereo terrain for the Philae corridor');
  load(product);load('src/voyages/philae-terrain.js');
  assert(gzipSync(read(product)).length<46000);
  run(`{
    const base=cometShape(),land=philaeTerrain(base);
    assert(land.points.length/3<65536&&land.points.length>base.points.length);
    assert(land.faces instanceof Uint16Array);
    const counts=new Map();
    for(let i=0;i<land.faces.length;i++){
      const a=land.faces[i],b=land.faces[i%3===2?i-2:i+1];
      assert(a!==b&&a*3<land.points.length);
      const id=a*65536+b;
      assert(!counts.has(id),'edges occur once per direction');
      counts.set(id,1);
    }
    for(const id of counts.keys())assert(counts.has((id%65536)*65536+floor(id/65536)),'closed terrain');
    for(const [t,x] of [[40,2.118923],[59,2.421636],[81,2.445372],[95,2.443005]]){
      const [,y,z]=philaeAt(t).position;
      const hit=cometImpact(land,[4,y,z],[-1,0,0]);
      assert(abs(hit.point[0]-x)<.0012,'SHAP4S ray intercept at '+t);
    }
    console.log('Philae terrain is watertight. Plate count',land.faces.length/3);
  }`);
}

{
  assert(existsSync(file('src/voyages/philae-camera.js')),'Follow Philae all the way down');
  load('src/voyages/philae-camera.js');
  run(`{
    const terrain=philaeTerrain(cometShape());
    const flight=philaeRoute(terrain);
    for(const t of [40,59,81,95]){
      const p=philaeFrame(flight,t);
      assert(abs(flight.clearance(p))<.00012,'visible contact at '+t);
    }
    const s={yaw:0,pitch:0,zoom:1};
    for(let i=0;i<=384;i++){
      const p=philaeFrame(flight,i/4);
      if(i>=160)assert(flight.clearance(p)>=-1e-6);
      for(const cam of ['chase','aboard','map']){
        const c=philaeCamera(flight,p,s,cam,390,744);
        assert(abs(dot(c.up,c.forward))<1e-6);
        assert(abs(hypot(...c.right)-1)<1e-6);
        assert(c.focal>0&&c.focal<7000);
        if(cam==='chase'){
          const target=voyagePoint(c,add(p.center,c.eye,-1));
          assert(target&&abs(target.x-195)<2&&target.y>220&&target.y<470);
        }
        if(i%5===0){
          const ray=norm(c.eye);
          const hit=cometImpact(terrain,c.eye,ray);
          assert(!hit,cam+' eye below terrain at '+p.time);
        }
      }
    }
    console.log('All Philae contact fits and three stabilized camera tracks passed.');
  }`);
}

{
  const request=run("voyageSearch.find(o=>o.id==='philae')");
  assert(request&&request.link==='flight=comet&view=philae','directly discover the lander');
  assert.match(read('index.html'),/data-terrain="web\/philae\.js/);
  load('src/voyages/philae-map.js');
  run(`{
    assert.equal(philaePick({targets:[{x:36,y:63,width:74,t:40}]},10,75),40);
    assert.equal(philaePick({targets:[{x:36,y:63,t:40}]},120,75),null);
    assert.equal(philaePick({targets:[{x:36,y:63,t:40}]},31,65),40);
    for(const cam of ['chase','aboard','map']){
      const q=new URLSearchParams(philaeHash(cam));
      assert.equal(q.get('view'),'philae');
      assert.equal(philaeCam(q),cam);
    }
    assert.equal(philaeCam(new URLSearchParams('cam=__proto__')),'chase');
    assert.equal(philaeCam(new URLSearchParams('cam=xyz')),'chase');
  }`);
}

{
  assert(existsSync(file('src/voyages/philae-ground.js')),'Resolved close-up material, free of derivative grids');
  load('src/voyages/philae-ground.js');
  run(`{
    const texture=philaeStoneField(128);
    assert.equal(texture.length,128*128*4);
    assert.deepEqual(texture,philaeStoneField(128));
    const metric=[0,1,2].map(k=>texture.reduce((s,x,i)=>s+(i%4===k?abs(x-128):0),0)/16384);
    assert(metric[0]>7&&metric[1]>7&&metric[2]>8);
    const mesh=philaeTerrain(cometShape()),f=philaeRoute(mesh);
    const v=philaeStones(f);
    assert(v.length/8>2000&&v.length/8<12000);
    for(let i=0;i<v.length;i+=8){
      const [x,y,z,r]=v.subarray(i,i+4);
      assert(abs(x-f.ground(y,z))<1e-5);
      assert(r<=.0012&&r>0);
      for(const site of f.sites)assert(hypot(y-site.point[1],z-site.point[2])>.002+r);
    }
  }`);
}

{
  assert(existsSync(file('src/voyages/philae-software.js')),'Depth-test the solar hood against the body in software');
  load('src/voyages/philae-software.js');
  run(`{
    const terrain=bodyVertices(philaeTerrain(cometShape()));
    const f=philaeRoute(terrain),w=448,h=300;
    for(const t of [0,23,40,59,81,95]){
      const p=philaeFrame(f,t);
      const c=philaeCamera(f,p,{zoom:1,pitch:0,yaw:0},'chase',w,h);
      const pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);
      paintBodySurface(terrain,p,c,w,h,pixels,depth);
      const solid=depth.slice(),before=pixels.slice();
      paintPhilae(p,c,w,h,pixels,depth);
      let craft=0,shadow=0;
      for(let j=0;j<w*h;j++){
        assert(depth[j]>=solid[j]);
        if(depth[j]>solid[j]+1){
          assert.equal(pixels[4*j+3],255);
          craft++;
        }else if(before[4*j]-pixels[4*j]>20)shadow++;
      }
      assert(craft>410,'visible hardware '+t);
      if(t===40)assert(shadow>50,'ground shadow');
    }
  }`);
}

{
  // The linked landing time must never be used as a year-long orbit time
  // while the optional replay is still being fetched or after it failed.
  const make=Function('needSurfaceScript','$','$$','voyage','cometStops','still','philaeStops','makePhilaeReplay',
    read('src/voyages/philae-selector.js')+';return installPhilae(voyage,{},[])');
  const el={hidden:true,innerHTML:'',textContent:''};
  let release;
  const initial={yaw:-.44,pitch:.16,zoom:1.66,time:81};
  const s={...initial,playing:false,mount:'follow',h:new URLSearchParams('view=philae&cam=map'),
    listen(){},save(){},refresh(){},guide(){},pause(){this.playing=false},
    reset(){this.yaw=this.pitch=0;this.zoom=1},seek(time){this.time=time}};
  const replay=make(()=>new Promise(resolve=>{release=resolve}),()=>el,()=>[],s,[],false,[],()=>({}));
  const request=replay.enter(true);
  assert.equal(s.time,23,'show the mission date while waiting');
  assert.equal(replay.bookmark().time,81);
  assert.equal(replay.bookmark().yaw,-.44);
  assert.equal(replay.hash(),'&view=philae&cam=map');
  replay.cancel();release();await request;
  assert.equal(s.mount,'follow');
  assert.equal(s.time,23);
  assert.equal(replay.hash(),'');
}

{
  run(`{
    // Rapid SPK transitions fall on the UTC second boundaries. Position
    // quantization must not show up as large velocity spikes between knots.
    for(const [sec,v] of [
      [27900.427,[.17351751,.11736544,-.12130638]],
      [27901.013,[.16631259,.11960964,-.12606227]],
      [31826.427,[.01390152,.05004807,-.04276071]],
      [31827.013,[.0092688,.0531882,-.04180709]]
    ])assert(hypot(...add(philaeState(sec).velocity,v,-1))<.0001,'velocity at '+sec);
  }`);
}

{
  load('src/voyages/philae-replay.js');
  run(`{
    assert(philaeFacts(philaeAt(40)).includes('1.010 → 0.330 m/s'),'show arrival and rebound separately');
    assert(philaeFacts(philaeAt(95)).includes('Arrival'));
    assert.equal(philaeTip(philaeAt(79),'map'),'Earlier contacts unresolved');
    assert.equal(philaeTip(philaeAt(40),'map'),'Tap the path or a site');
  }`);
}

{
  // An optional shader can fail at first draw on an otherwise usable
  // WebGL device. The software renderer must take over on the same frame.
  let disposed=0,rendered=0;
  const noop=()=>{};
  const fallback=Function('drawVoyageSky','cometToSky','dot','renderCometCPU','console',
    read('src/voyages/comet-scene.js')+';return drawCometScene')
    (noop,noop,()=>0,()=>{rendered++},{warn:noop});
  const scene={gpu:{lost:()=>false,draw(){throw Error('No optional shader')},dispose(){disposed++}}};
  const p={philae:{mesh:{}},camera:{},cam:'chase'};
  for(let i=0;i<2;i++)fallback(scene,{mount:'philae',keys:new Set()},p,{},320,568);
  assert.equal(rendered,2);
  assert.equal(disposed,1);
}

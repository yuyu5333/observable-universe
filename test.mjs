// Run with node test.mjs. Only built-in modules are needed.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createContext, runInContext } from 'node:vm';
import { strict as assert } from 'node:assert';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('index.html');
assert(html.includes('lang="en"'));
for (const [, file, version] of html.matchAll(/(?:src|href|data-survey)="([\w/.-]+\.(?:css|js))(?:\?v=([\da-f]+))?"/g)) {
  const current = createHash('sha256').update(read(file)).digest('hex').slice(0,12);
  assert.equal(version, current, file+' changed. Run node build.mjs --stamp to update asset URLs.');
}
const scripts = Array.from(html.matchAll(/<script (?:src|data-survey)="([^"]+)"/g), m => m[1].split('?')[0]);
assert.equal(html.match(/<script data-survey="catalog\//g)?.length,7);
assert(scripts.indexOf('controls.js')<scripts.indexOf('catalog/stars/star-data.js'));
assert(scripts.includes('scene.js') && scripts.indexOf('atlas.js') < scripts.indexOf('navigation.js'));
assert(scripts.indexOf('navigation.js') < scripts.indexOf('scene.js'));

// Load the same classic scripts as the page, with an inert canvas for the
// renderer constructor. Do not replace or truncate any of the camera code.
const listeners = {}, elements = new Map();
function element() {
  return {
    style: {setProperty() {}}, classList: {toggle() {}, add() {}, remove() {}},
    getContext: () => null, append() {}, setAttribute() {}, removeAttribute() {},
    blur() {}, focus() {}, closest() {return null}, replaceChildren() {},
    addEventListener() {}, querySelector: element
  };
}
const context = createContext({
  assert, atob, console, URLSearchParams, listeners,
  addEventListener(name, callback) {listeners[name] = callback},
  document: {
    querySelectorAll: () => [],
    querySelector(name) {
      if (!elements.has(name)) elements.set(name, element());
      return elements.get(name);
    },
    createElement: element, addEventListener() {}
  },
  matchMedia: () => ({matches: true,addEventListener(name,callback) {listeners.motion=callback}}),
  location: {hash: '',pathname:'/observable-universe/',search:'?test'},
  history: {replaceState(_state, _title, url) {
    const {pathname,search}=context.location;
    assert(url.startsWith('#')||url===pathname+search);
    context.location.hash = url.startsWith('#')?url:'';
  }},
  performance: {now: () => 0}, requestAnimationFrame() {}, setTimeout: fn => fn, clearTimeout() {}
});
runInContext('globalThis.window = globalThis', context);
for (const file of scripts) {
  // Keep the event handlers and camera math live. No drawing or wall-clock
  // callbacks are needed to step through the controls deterministically.
  if (file === 'controls.js') runInContext('resize = render = prepareDisks = () => {}', context);
  runInContext(read(file), context, {filename: file});
  if(file==='controls.js')runInContext(`
    assert(atlasStarted&&level===2&&!surveys.loaded);
    assert(!getBuffer(1)&&!getBuffer(5));
    startJourney();
    assert(!journey.active&&surveys.pending===startJourney);
    assert($('#survey-state').textContent.includes('queued'));
    haltFlight();
    assert(!surveys.pending,'manual takeover cancels a pending departure');
    assert(!$('#survey-state').textContent.includes('queued'));
    quickAndromeda();
    assert(!anim&&surveys.pending===quickAndromeda);
  `,context);
}
runInContext(`
  listeners.DOMContentLoaded();
  assert(surveys.loaded&&surveys.andromeda&&M31_COUNT&&m31.infrared);
  assert(anim.express&&!surveys.pending,'queued departure starts after the surveys load');
  stopMove();restore();
`,context);

// A worker cannot see the main thread's math helpers. Run the real
// worker body in isolation and compare every component on a small grid.
const diskWorker=createContext({});
runInContext(runInContext('diskWorkerSource()',context),diskWorker);
const makeDisk=runInContext('diskMap',context);
for(const bar of ['milky',false,true]){
  let result;
  diskWorker.postMessage=data=>{result=data};
  diskWorker.onmessage({data:{bar,size:96}});
  assert.equal(result.bar,bar);
  assert.deepEqual(Buffer.from(result.bytes),Buffer.from(makeDisk(96,bar?345:712,bar)));
}

function checkAtlas() {
  'use strict';
  function close(actual, expected, message, tolerance = 1e-10) {
    assert(Number.isFinite(actual) && Number.isFinite(expected) &&
      Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    message + ': ' + actual + ' vs ' + expected);
  }
  function vector(actual, expected, message) {
    for (let i = 0; i < 3; i++) close(actual[i], expected[i], message);
  }
  function projection(actual, expected, label, tolerance) {
    for (const k of ['x', 'y', 'z', 'k']) close(actual[k], expected[k], label + ' ' + k, tolerance);
  }

  const stars = window.STARS, galaxies = window.GALAXIES;
  assert.equal(stars.length, 24577 * 5);
  assert.equal(galaxies.length, 43390 * 3);
  for (const [data, stride] of [[stars, 5], [galaxies, 3]]) {
    assert(data.every(Number.isFinite));
    for (let i = 0; i < data.length; i += stride) {
      assert(data[i] >= 0 && data[i] < 360 && abs(data[i + 1]) <= 90);
      assert(data[i + 2] > 0 && (i === 0 || data[i + 2] >= data[i + 2 - stride]));
    }
  }
  assert.equal(new Set(catalog.map(o => o.id)).size, catalog.length);
  assert.equal(stages.length, 7);
  assert.equal(objects.length, 48);
  assert.equal(bodies.length, 9);
  assert(shells[0].ly < shells[1].ly);
  assert.equal(shells[1].ly, horizon);
  vector(sky(0, 0), [1, 0, 0], 'RA 0');
  vector(sky(90, 0), [0, 0, -1], 'RA 90');
  vector(sky(0, 90), [0, 1, 0], 'north celestial pole');
  for (const o of [...objects, ...bodies]) {
    assert(namesByScene[o.stage].includes(o.id));
    const p = worldPosition(o);
    vector(p, mul(position(o, o.stage), scales[o.stage]), o.id);
    if (o.stage === 0) {
      // Solar orbits use a square-root display radius anchored at Neptune.
      close(hypot(...p) / AU, sqrt(o.au * 30.05), o.id);
    } else {
      assert(o.ly > 0 && o.ly < horizon);
      close(hypot(...p) / o.ly, 1, o.id);
      vector(p, sky(o.ra, o.dec, o.ly), o.id);
    }
  }

  CX = 500; CY = 300; R = 250;
  assert.equal(level,2,'unlinked visits open on the Milky Way');
  assert.equal(spinning,false,'reduced motion visits start still');
  close(fieldRadius(),scales[2],'galaxy framing');
  function at(t) {
    level = t;
    const c = getCam();
    close(c.span / fieldRadius(), 1, 'view radius');
    close(c.span * state.zoom / scaleAt(t), 1, 'zoom');
    return c;
  }
  for (let i = 0; i < 7; i++) {
    for (const id of namesByScene[i]) assert(byId(id), id);
    close(scaleAt(i) / scales[i], 1, 'bookmark ' + i);
    const c = at(i);
    vector(c.target, centers[i], 'bookmark center ' + i);
    const p = c.projectWorld(worldPosition(stages[i]));
    close(p.x, CX, 'center x'); close(p.y, CY, 'center y');
    if (i < 6) close(scaleAt(i + .5) / sqrt(scales[i] * scales[i + 1]), 1, 'log midpoint');
  }

  let previous = 0;
  for (let step = -8; step <= 200; step++) {
    const t = step / 32, s = scaleAt(t);
    assert(s > previous, 'moving out must increase the viewing radius');
    close(levelAt(s), t, 'fractional scale round trip');
    previous = s;
  }
  for (const s of [AU, .001, 1, 7300, 290000, 11000000, 45.2e9, horizon]) {
    close(scaleAt(levelAt(s)) / s, 1, 'physical radius round trip');
  }

  // A fixed point must not jump when the nearest bookmark changes. Probe
  // both sides of all integer stops and all half-stop selection boundaries.
  let plotted;
  const raster={w:2*CX,h:2*CY,ctx:{
    save(){},restore(){},fillRect(x,y,w,h){plotted=[x+w/2,y+h/2]}
  }};
  state = {yaw: .41, pitch: -.32, orbit: .56, shift: [.04, -.09, .02], zoom: 1.7};
  const reference = at(0);
  for (let n = 0; n <= 12; n++) {
    const t = n / 2, c = at(t);
    const center = add(targetAt(scaleAt(t)), state.shift, scaleAt(t));
    const probe = add(center, [.25, -.22, .09], c.span);
    vector(c.target, mul(center, 1 / c.span), 'shifted camera target');
    for (const axis of ['right', 'up', 'back']) vector(c[axis], reference[axis], 'camera ' + axis);
    const screen = c.projectWorld(probe);
    for (const dt of [-1e-8, 1e-8]) {
      projection(at(t + dt).projectWorld(probe), screen, 'continuity at ' + t, 1e-6);
    }
    for (const unit of [...scales, AU]) {
      const local = inUnits(c, unit);
      close(local.ratio * c.span / unit, 1, 'shader ratio');
      projection(local.project(mul(probe, 1 / unit)), screen, 'unit conversion at ' + t);
      plotted=null;
      ParticleRenderer.prototype.software.call(raster,[...mul(probe,1/unit),.4,.8,.7,1,2],local,1);
      assert(plotted,'point should be visible in Canvas mode');
      close(plotted[0],screen.x,'Canvas point x');
      close(plotted[1],screen.y,'Canvas point y');
    }
  }

  // Trace a projected point back through the Canvas renderer. It should
  // land on the same map texel under either disk orientation.
  for(const [center,radius,axis,normal] of [
    [galacticCenter,localRadii['scale-2'],norm(galacticCenter),galacticPole],
    [M31_CENTER,localRadii.andromeda,M31_MAJOR,M31_NORMAL]
  ]){
    const v=norm(cross(normal,axis)),u=cross(normal,v);
    for(let i=0;i<36;i++){
      const c=camera(CX,CY,R,TAU*i/36,.39*sin(i),3.2,mul(center,1/radius),-.12);
      c.span=radius;
      const {origin,dx,dy,base}=diskPlane(c,center,radius,axis,normal);
      const x=.61*cos(i),y=.54*sin(i);
      const p=c.project(add(add(c.target,u,x),v,y));
      const ray=add(add(base,dx,p.x),dy,p.y);
      vector(add(origin,ray,-origin[2]/ray[2]),[x,y,0],'Canvas disk intersection');
    }
  }
  const bands=new Uint8Array([255,0,0,0,0,255,0,0,0,0,0,0,255,255,0,0]);
  const w1=luminousDisk(bands,2,'infrared',1),w3=luminousDisk(bands,2,'infrared',3);
  assert(w1[2]>0&&w1[4]===0&&w3[0]===0&&w3[4]>0,'independent WISE channels in Canvas mode');

  // The web is normalized to the horizon. The outer solar buffer uses AU.
  const units = [...scales, AU];
  for (let i = 0; i < units.length; i++) {
    const label = stages[i]?.name ?? 'Outer Solar System';
    const data = getBuffer(i);
    assert.equal(data.length % 8, 0);
    assert(data.length > 0 && data.every(Number.isFinite), label + ' samples');
    assert.equal(getBuffer(i), data, label + ' cache');
    if (i === 3) assert(data.length > 7000 * 8, 'Local Group galaxies missing');
    const c = at(i === 7 ? levelAt(5000 * AU) : i);
    const local = inUnits(c, units[i]);
    let lastRadius = 0;
    for (let k = 0; k < data.length; k += 8) {
      assert(data[k + 6] >= 0 && data[k + 7] > 0, label + ' particle intensity/diameter');
      if (i === 6 || i === 7) {
        const r = hypot(data[k], data[k + 1], data[k + 2]);
        if (i === 6) assert(r <= 1, 'web particle outside horizon');
        else assert(r >= 29.999 && r <= 100001 && r >= lastRadius * (1 - 2e-7), 'outer solar radius');
        lastRadius = r;
      }
      if (k % (8 * 127) === 0) {
        const p = [data[k], data[k + 1], data[k + 2]];
        projection(local.project(p), c.projectWorld(mul(p, units[i])), label + ' projection');
      }
    }
    if (i === 7) assert(lastRadius > 90000, 'outer Oort cloud missing');
    console.log(label, data.length / 8, 'render samples');
  }

  for(const layer of [starBackdrop(),detailedWeb()]){
    assert(layer.length>50000&&layer.length%8===0&&layer.every(Number.isFinite));
  }
  for(const id of ['ring','virgo','3c273','m13']){
    const model=getDeepField(byId(id));
    assert(model.length>80000*8 && model.length%8===0 && model.every(Number.isFinite),id);
    assert.equal(model,getDeepField(byId(id)));
    for(let k=0;k<model.length;k+=8)assert(hypot(model[k],model[k+1],model[k+2])<=1);
  }
  assert.equal(getDeepField(byId('earth')),null);
  // Match every source within the distance cuts to a particle. A source
  // may also have a second luminous halo at the same position.
  for (const i of [1, 4, 5]) {
    const source = i === 1 ? stars : galaxies;
    const stride = i === 1 ? 5 : 3, unit = i === 1 ? 1 : 1e6;
    const data = getBuffer(i);
    let k = 0;
    for (let j = 0; j < source.length; j += stride) {
      const r = source[j + 2] * unit / scales[i];
      if (r > (i === 1 ? 2 : 1.95)) break;
      const expected = sky(source[j], source[j + 1], r);
      const matches = () => expected.every((v, axis) => abs(v - data[k + axis]) <= 1e-7);
      assert(matches(), 'survey ' + i + ' row ' + j / stride);
      k += 8;
      if (k < data.length && matches() && data[k + 7] >= 6) k += 8;
    }
    assert.equal(k, data.length, 'extra survey particles');
  }

  // First selected J2000 direction in each OGLE file. The simulated
  // spread must preserve the measured rays for all 47,669 entries.
  for(const [id,family,n,ra,dec] of [
    ['lmc','cep',4645,67.7405,-69.060388889],
    ['lmc','rr',34882,66.939375,-70.72],
    ['smc','cep',4754,5.269125,-73.770916667],
    ['smc','rr',3388,5.205666667,-72.052666667]
  ]){
    const o=byId(id),origin=mul(worldPosition(o),1/localRadii[id]);
    assert.equal(window.MAGELLANIC[id][family].length,n*2);
    const flat=cloudPoints(o,family,false),spread=cloudPoints(o,family,true);
    assert.equal(flat.length,n*8);
    assert.equal(spread.length,n*16);
    assert(flat.every(Number.isFinite)&&spread.every(Number.isFinite));
    const ray=norm(add(origin,flat.subarray(0,3)));
    assert(hypot(...add(ray,sky(ra,dec),-1))<.46/3600*RAD,'catalog sky position');
    for(let i=0;i<n;i++){
      const p=flat.subarray(i*8,i*8+3),q=spread.subarray(i*8,i*8+3);
      assert(hypot(...p)<1.000025);
      assert(abs(dot(norm(origin),p))<1e-7,'common plane');
      const a=norm(add(origin,p)),b=norm(add(origin,q));
      assert(hypot(...add(a,b,-1))<1.6e-8,'observed direction after depth scatter');
      for(let j=0;j<3;j++)assert.equal(q[j],spread[(n+i)*8+j],'attached halo');
    }
  }
  assert.equal(groupGap(galacticCenter,M31_CENTER),'2.5 M ly');
  console.log('OGLE positions, populations, planar projections and simulated depths passed.');

  // Press the real key handlers once per leg, then drive the same frame loop
  // without key repeats. Sample the same physical radii on the reverse leg.
  const eye = c => mul(c.eye, c.span);
  const key = (action, key, shiftKey = false) =>
    listeners[action]({key, shiftKey, target: canvas, preventDefault() {}});
  function resetFlight(t = 6) {
    haltFlight(); if(m31.active)m31Frame(false);
    state = baseState();
    level = goal = t;
    focus = selected = anim = null;
    last = 0;
  }
  function flyLeg(keyName, target, track = false) {
    const sign = keyName === 'w' ? -1 : 1;
    assert(sign * Math.log(target / radiusNow()) > 0);
    const seen = new Set([active()]), route = new Map();
    const samples = track ? Array.from({length: 11}, (_, j) => scaleAt((j + 1) / 2)) : [];
    if (sign < 0) samples.reverse();
    let frames = 0;
    key('keydown', keyName);
    for (const destination of [...samples, target]) {
      while (sign * Math.log(destination / radiusNow()) > 1e-11) {
        assert(++frames < 18000, 'flight never reached its destination');
        const before = getCam();
        const dt = min(1 / 60, abs(Math.log(destination / before.span)) / cruiseSpeed);
        tick(last + dt * 1000);
        const after = getCam();
        assert(sign * (after.span - before.span) > 0, 'flight stalled or reversed');
        close(rulerPosition(), levelAt(after.span), 'physical ruler');
        // A close-up can slow the guided approach. Only enforce the regular
        // cruise rate on the default route without a selected object.
        if (track) {
          close(after.span / before.span, exp(sign * dt * cruiseSpeed), 'uninterrupted ' + keyName);
          const displacement = add(eye(after), eye(before), -1);
          assert(sign * dot(displacement, before.back) > 0, 'guided eye moved in the wrong direction');
          vector(after.target, mul(targetAt(after.span), 1 / after.span), 'route center');
        }
        seen.add(active());
      }
      if (track) route.set(destination, eye(getCam()));
    }
    key('keyup', keyName);
    const end = getCam();
    tick(last + 50);
    vector(eye(getCam()), eye(end), 'release must stop the flight');
    close(radiusNow() / target, 1, 'flight destination');
    return {route, seen: [...seen]};
  }
  resetFlight();
  const inward = flyLeg('w', scales[0], true);
  assert.deepEqual(inward.seen, [6, 5, 4, 3, 2, 1, 0]);
  const outward = flyLeg('s', horizon, true);
  assert.deepEqual(outward.seen, [0, 1, 2, 3, 4, 5, 6]);
  for (const [radius, position] of inward.route) {
    if (outward.route.has(radius)) vector(position, outward.route.get(radius), 'reverse flight path');
  }
  vector(eye(getCam()), mul(getCam().back, 3.2 * horizon), 'return to overview');
  for (let i = 1; i < 6; i++) {
    for (const sign of [-1, 1]) {
      resetFlight(i);
      assert(advanceFlight(sign * .13));
      close(radiusNow() / scales[i], exp(sign * .13), 'no snapping at bookmark ' + i);
      assert(advanceFlight(-sign * .13));
      close(radiusNow() / scales[i], 1, 'reverse at bookmark ' + i);
    }
  }
  resetFlight();
  assert(advanceFlight(-100));
  close(radiusNow() / INNER_LIMIT, 1, 'inner limit');
  assert.equal(advanceFlight(-.1), false);
  assert(advanceFlight(100));
  close(radiusNow() / OUTER_LIMIT, 1, 'outer limit');
  assert.equal(advanceFlight(.1), false);

  // Off-axis drifts larger than the previous 5-unit cap survive frame
  // updates and the legacy URL reader, then fade smoothly over a full trip.
  resetFlight();
  state.shift = [11.4, -9.2, .38];
  state.yaw = -.54;
  const beforePan = getCam();
  dirty = true;
  tick(20); save(); saveTimer();
  resetFlight(); restore();
  vector(getCam().target, beforePan.target, 'unclipped pan in saved view');
  assert(advanceFlight(-.001));
  assert(hypot(...state.shift) > 10, 'pan was cleared on first flight step');
  flyLeg('w', scales[0]);
  assert(hypot(...state.shift) < 1e-8, 'pan stranded the camera outside the Solar System');

  // A legacy deep link uses separate level and zoom values. A new search
  // starts at 1.15x. Both must relinquish focus in either travel direction.
  resetFlight();
  location.hash = '#v=3,0,0,5,0.55394,0.4947,-0.10452&layers=1111&id=andromeda&near=andromeda';
  restore();
  assert.equal(focus, byId('andromeda'));
  close(radiusNow() / scales[3], .2, 'legacy close-up');
  const nearEye = eye(getCam());
  beginFlight();
  assert(advanceFlight(1e-6));
  assert(hypot(...add(eye(getCam()), nearEye, -1)) < radiusNow() * 1e-4, 'legacy view jumped');
  flyLeg('s', horizon);
  assert.equal(focus, null);
  for (const [id, near] of [['andromeda', false], ['andromeda', true], ['triangulum',true], ['lmc',true], ['smc',true], ['virgo', true], ['earth', true]]) {
    resetFlight();
    const o = byId(id);
    approach(o, near);
    tick(50);
    if(near&&o===M31){
      assert(m31.active);
      close(radiusNow(),M31_DISK,'disk framing');
      vector(m31Camera().aim,O,'disk center');
    }else{
      close(state.zoom, near ? closeZoom(o) : 1.15, id + ' framing');
      vector(mul(getCam().target, radiusNow()), worldPosition(o), id + ' search position');
    }
    const startRadius = radiusNow();
    zoom(1.4);
    close(radiusNow() / startRadius, exp(1.4), id + ' wheel crossing');
    flyLeg('s', horizon);
    assert.equal(focus, null);
    assert.equal(selected, null);
  }
  for (const near of [false, true]) {
    resetFlight();
    approach(byId('andromeda'), near); tick(50);
    flyLeg('w', 460);
    assert(m31.active,'M31 must retain the selected galaxy during inward transit');
    assert.equal(m31.source,M31_ANCHOR);
    const sys=m31Sys();
    flyLeg('w',sys.span);
    vector(m31Camera().aim,m31Point(M31_ANCHOR),'host stayed in M31');
    assert(hypot(...state.shift)<1e-8,'host did not reach center');
    flyLeg('s',scales[3]);
    assert(!m31.active,'outbound flight returns to Local Group');
  }

  // Survey selection, identifiers and the actual observed sightlines.
  assert.equal(M31_W,120708);
  assert.equal(M31_COUNT-M31_W,76600);
  assert.equal(m31Name(M31_ANCHOR),'LGGS J004633.50+421109.4');
  assert.equal(window.m31WideInfo(M31_ANCHOR).membership,1);
  close(M31_WIDE[M31_ANCHOR*4+2],19.332,'LGGS V');
  close(M31_WIDE[M31_ANCHOR*4+3],2.074,'LGGS B-V');
  assert.equal(m31Search('phat#22')[0].source,M31_W+21);
  close(M31_HST[21*4+2],18.802,'PHAT F475W');
  close(M31_HST[21*4+3],18.855,'PHAT F814W');
  assert(m31RowUrl(M31_ANCHOR).includes('J004633.50%2B421109.4'));
  assert(m31RowUrl(M31_W+21).includes('11.6448128193%20%2B42.1951209731'));
  assert.equal(M31_FLUX.data.length,1024*1024);
  assert.equal(M31_FLUX.unit,'MJy/sr');
  assert(M31_FLUX.data.every(Number.isFinite));
  assert(M31_FLUX.data[512*1024+512]>80);
  for(const key of ['width','height','ra','dec','degPerPixel','x0','y0','projection','frame','unit','fwhmArcsec']){
    assert.equal(M31_DUST[key],M31_FLUX[key],'WISE alignment '+key);
  }
  assert.equal(M31_DUST.microns,12);
  assert.equal(M31_DUST.data.length,M31_FLUX.data.length);
  assert(M31_DUST.data.every(Number.isFinite));
  assert(M31_DUST.data[512*1024+512]>10);
  assert.notEqual(M31_DUST.data[512*1024+512],M31_FLUX.data[512*1024+512]);
  for(let i=0;i<M31_COUNT;i+=83){
    const a=catalogOf(i),j=rowOf(i),ray=sky(a[j],a[j+1]);
    for(const thick of [false,true]){
      const point=m31Point(i,thick);
      vector(norm(add(M31_CENTER,point)),ray,'observed direction');
      if(!thick)close(dot(point,M31_NORMAL),0,'inferred plane',1e-8);
    }
  }
  resetFlight();
  location.hash='#m31=7401';restore();
  assert(m31.active);
  close(fieldRadius(),M31_DISK,'start on disk');
  const initialEye=m31Camera().eye;
  for(const band of [1,3]){
    $('#band-w'+band).onclick();
    vector(m31Camera().eye,initialEye,'band changes preserve the camera');
    location.hash='#'+m31Hash();restore();
    assert.equal(m31.band,band);
    assert.equal(m31.source,M31_ANCHOR);
  }
  $('#inward').onclick();
  for(let frame=0;cruise&&frame<2000;frame++)tick(last+16.667);
  assert.equal(cruise,0);
  close(fieldRadius(),64*AU,'automatic arrival');
  assert.equal(m31.band,0,'no infrared overlay in the planetary system');
  assert.equal(m31Sys().worlds.length,6);
  for(const w of m31Sys().worlds)close(hypot(...w.pos),w.a,'model orbit',1e-8);
  const ringed=m31Sys().worlds.find(w=>w.type==='ringed');
  m31Go(m31Sys().span*.012,m31.source,ringed.k);tick(last+10);
  const planetCam=m31Camera();
  const planet=planetCam.project(add(planetCam.star,ringed.pos,1/planetCam.span));
  close(planet.x,CX,'planet lock x');close(planet.y,CY,'planet lock y');
  const planetHash=m31Hash();
  location.hash='#'+planetHash;restore();
  assert.equal(m31World().k,ringed.k);assert.equal(m31Hash(),planetHash);
  $('#model').onchange({target:{checked:false}});
  assert.equal(m31World(),null);
  assert.equal(m31.planet,-1);
  $('#model').onchange({target:{checked:true}});
  m31Go(460);tick(last+10);
  const before=m31Camera(),nextSource=M31_W+21;
  const picked=m31CatalogObject(nextSource);
  const skyBefore=before.fromDisk(m31Point(nextSource));
  selectObject(picked);
  assert.equal(m31.source,nextSource);
  projection(m31Camera().fromDisk(m31Point(nextSource)),skyBefore,'selection keeps the eye still',1e-8);
  $('#inward').onclick();
  for(let frame=0;cruise&&frame<2000;frame++)tick(last+16.667);
  assert.equal(m31.source,nextSource);
  close(fieldRadius(),m31Sys().span,'new system arrival');
  close(m31Camera().project(m31Camera().star).x,CX,'new target centered');
  m31Go(460,M31_ANCHOR);
  assert.equal(m31.source,nextSource,'depart from the current source');
  tick(last+10);tick(last+10);
  assert.equal(m31.source,M31_ANCHOR,'switch sources outside the field');
  close(fieldRadius(),460,'return to the other field');
  $('#route-group').onclick();tick(last+10);tick(last+10);
  assert(!m31.active);close(fieldRadius(),scales[3],'back to Local Group');
  resetFlight();
  location.hash='#m31=9999999,-20,7,Infinity';restore();
  assert.equal(m31.source,M31_ANCHOR);assert.equal(m31.planet,-1);
  close(fieldRadius(),M31_DISK,'malformed view');
  console.log('Andromeda catalog, travel, selection, simulation and URL checks passed.');

  // The projected disk holds its tilt and position angle for a full orbit.
  // The Sun should trace one continuous circuit, even near a celestial pole.
  resetFlight(2);
  location.hash='';restore();
  const home=getCam();
  const inclination=dot(home.back,galacticPole);
  assert(abs(inclination)>.55&&abs(inclination)<.85);
  const steps=3600;
  const angleOfSun=c=>{
    const p=c.projectWorld(O);
    return Math.atan2(p.y-CY,p.x-CX);
  };
  let angle=angleOfSun(home),rotation=0;
  for(let i=0;i<steps;i++){
    orbitMilkyWay(TAU/(steps*.058));
    const c=getCam();
    close(dot(c.back,galacticPole),inclination,'fixed inclination');
    close(dot(c.right,galacticPole),dot(home.right,galacticPole),'stable major axis');
    close(dot(c.up,galacticPole),dot(home.up,galacticPole),'stable minor axis');
    const next=angleOfSun(c);
    const delta=Math.atan2(sin(next-angle),cos(next-angle));
    assert(abs(delta)<.003,'no sudden roll');
    rotation+=delta;angle=next;
    vector(c.target,centers[2],'centered galaxy');
    if(i===550)assert(hypot(...add(home.eye,c.eye,-1))>1,'camera actually moves');
  }
  vector(getCam().eye,home.eye,'closed orbit');
  close(abs(rotation),TAU,'one visible revolution');
  const viewport=[W,H,CX,CY,R];
  for(const size of [[1280,720],[1920,1080],[390,844],[320,568],[320,700],[375,667],
      [430,932],[768,1024],[568,320],[667,375],[844,390],[1024,720],[580,570],
      [770,560],[970,548],[1080,1920],[1366,768],[1200,630]]){
    [W,H]=size;frameAtlas();
    const a=compact()?77:W<=1050?83:89,b=compact()?92:W<=1050?99:106;
    let previous;
    for(let i=0;i<480;i++){
      state.orbit=shortAngle(TAU*i/480);
      const p=getCam().projectWorld(O),l=openingLabelLayout(p,a,b);
      const {x,y,coreX,coreY}=l;
      assert(x>a/2+3&&x<W-a/2-3&&y>63&&y<H-100,'solar label in frame');
      assert(abs(p.x-coreX)>=b/2+7||abs(p.y-coreY)>=18,'core label clears Sun');
      assert(abs(p.x-x)>=a/2+6||abs(p.y-y)>=16,'solar label clears Sun');
      assert(abs(x-coreX)>=(a+b)/2||abs(y-coreY)>=25,'separate opening labels');
      if(previous){
        assert(hypot(x-previous.x,y-previous.y)<8,'solar label follows orbit');
        assert(hypot(coreX-previous.coreX,coreY-previous.coreY)<8,'no core label jump');
      }
      previous=l;
    }
  }
  [W,H,CX,CY,R]=viewport;
  restore();
  close(groupScale(scales[2]),1,'unscaled Milky Way');
  close(groupScale(M31_OUT),1,'unscaled Andromeda handoff');
  close(localRadii.triangulum/localRadii['scale-2'],.5,'relative Triangulum radius');
  assert(localRadii.andromeda>localRadii['scale-2']);
  assert(localRadii.triangulum>localRadii.lmc&&localRadii.lmc>localRadii.smc);
  assert(groupScale(scales[3])>1);
  for(const id of ['triangulum','lmc','smc']){
    const framing=scales[3]/closeZoom(byId(id));
    assert(framing>=localRadii[id]&&framing<=localRadii[id]*1.5,id+' close view');
  }
  // Both large spirals and M33 must remain distinct at the group hold
  // regardless of when the user departs the changing Milky Way view.
  for(let k=0;k<24;k++){
    state.orbit=shortAngle(TAU*k/24);
    startJourney();journeyPose(journey.group.t);
    const c=getCam();
    const [a,b,d]=[galacticCenter,M31_CENTER,worldPosition(byId('triangulum'))].map(c.projectWorld);
    for(const p of [a,b,d])assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'galaxy in frame');
    assert(hypot(a.x-b.x,a.y-b.y)>R,'primary galaxies separated');
    assert(hypot(b.x-d.x,b.y-d.y)>.28*R,'Triangulum clear of M31');
    paintJourney(0);endJourney();
    go(0);tick(anim.start+anim.ms+1);
    assert(abs(getCam().back[1])>.55,'Solar System bookmark stays readable');
    restore();
  }
  state.yaw+=.21;
  const steered=getCam().back;
  go(0);tick(anim.start+anim.ms+1);
  vector(getCam().back,steered,'respect a hand-picked camera angle');
  restore();
  orbitMilkyWay(43);
  const paused=getCam();
  setSpin(false);saveTimer();restore();
  for(const key of ['back','right','up']){
    assert(hypot(...add(getCam()[key],paused[key],-1))<.00001,'paused '+key+' in shared URL');
  }
  assert(!spinning&&!homeMotion);
  location.hash='';
  listeners.motion({matches:false});restore();
  assert(homeMotion&&spinning,'a normal root visit starts the orbit');
  tick(34);tick(68);save();saveTimer();
  assert.equal(location.hash,'','automatic motion leaves the landing URL clean');
  assert(hypot(...add(home.eye,getCam().eye,-1))>.001);
  listeners.motion({matches:true});
  assert(!homeMotion&&!spinning,'reduced motion interrupts a running orbit');
  listeners.motion({matches:false});
  resetFlight(3);
  for(const id of ['lmc','smc']){
    const cloud=byId(id),before=getCam();
    approach(cloud,true);
    const leg=anim;
    tick(leg.start);
    vector(eye(getCam()),eye(before),'start the local approach in place');
    let passedGroup=false;
    for(let i=1;i<=55;i++){
      tick(leg.start+leg.ms*(i/55));
      if(i===45){
        $('#type-rr').onclick();
        assert.equal(anim,leg,'filter cannot interrupt approach');
      }
      const c=getCam(),p=c.projectWorld(worldPosition(cloud));
      if(c.span>localRadii[id]*4.5&&c.span<200000){
        updateHud(active());
        assert.equal($('#current').textContent,'Local Group','keep the right heading on approach');
        assert($('#variables').hidden);
        passedGroup=true;
      }
      if(c.span<localRadii[id]*4.5&&i>27){
        assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'visible cloud during arrival');
      }
    }
    assert(passedGroup);
    assert.equal(focus,cloud);
    vector(mul(getCam().target,fieldRadius()),worldPosition(cloud),'cloud centered');
    close(dot(getCam().back,norm(worldPosition(cloud))),-1,'view from Earth');
    save();saveTimer();assert(location.hash.endsWith('&type=rr'));
    variableType='all';restore();
    assert.equal(variableType,'rr');
    assert(abs(fieldRadius()/localRadii[id]-1.18)<.00001,'reopen a cloud at its saved zoom');
    const ogle=window.MAGELLANIC;
    window.MAGELLANIC=null;
    updateHud(active());
    assert.equal($('#english').textContent,'OGLE UNAVAILABLE');
    assert($('#variables').hidden&&!$('#back').hidden);
    window.MAGELLANIC=ogle;
    updateHud(active());
    assert(!$('#variables').hidden&&$('#english').textContent.includes('OGLE ·'));
    $('#type-all').onclick();assert(!variableHash());
  }
  go(3);
  const departure=anim;
  for(let i=0;i<=50;i++){
    tick(departure.start+departure.ms*(i/50));
    const p=getCam().projectWorld(worldPosition(byId('smc')));
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'keep SMC visible during return');
  }
  assert(!focus&&level===3);
  location.hash='';
  listeners.motion({matches:false});restore();
  $('#m31-open').onclick();
  const express=anim;
  assert(express.express&&!homeMotion);
  tick(express.start+express.group.t*express.ms);
  close(fieldRadius(),scales[3],'both galaxies framed on the shortcut');
  for(const center of [M31_CENTER,galacticCenter]){
    const p=getCam().projectWorld(center);
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'both galaxies in view');
  }
  tick(express.start+express.ms);
  assert(m31.active);
  close(fieldRadius(),M31_DISK,'express disk arrival');
  $('#route-group').onclick();
  tick(m31.motion.start+m31.motion.ms+1);
  const outbound=anim;
  for(let i=1;i<=40;i++){
    tick(outbound.start+outbound.ms*i/40);
    const p=getCam().projectWorld(M31_CENTER);
    assert(p.z>0&&hypot(p.x-CX,p.y-CY)<R,'no overshoot on return to the Local Group');
  }
  assert(!m31.active&&level===3);
  // The brand returns to the moving landing view. Ordinary bookmarks
  // keep the user's perspective and stay put on arrival.
  for(const homeButton of [false,true]){
    location.hash='#m31=7401';restore();
    const heading=getCam().back;
    if(homeButton)$('.brand').onclick();else go(2);
    tick(m31.motion.start+m31.motion.ms+1);
    const trip=anim;
    for(let i=0;i<=100;i++){
      tick(trip.start+trip.ms*i/100+.01);
      const c=getCam();
      assert([M31_CENTER,galacticCenter].map(c.projectWorld).some(p=>
        p.z>0&&hypot(p.x-CX,p.y-CY)<1.1*R),'keep a galaxy visible on the way home');
    }
    assert.equal(level,2);
    assert.equal(spinning,homeButton);
    if(homeButton){
      assert(atOpeningPose()&&homeMotion&&!location.hash);
      const angle=state.orbit;
      tick(last+50);assert.notEqual(state.orbit,angle);
    }else vector(heading,getCam().back,'keep bookmark orientation');
  }
  key('keydown','7');tick(anim.start+anim.ms+1);
  assert(level===6&&!spinning,'the horizon is still accessible');
  $('.brand').onclick();tick(anim.start+anim.ms*.5);
  zoom(-.1);tick(last+45);
  assert(!anim&&!spinning&&!homeMotion,'manual flight supersedes a return');
  location.hash='#v=6,0,0,1,0,0,0&layers=1101';restore();
  $('.brand').onclick();tick(anim.start+anim.ms+1);saveTimer();
  assert(homeMotion&&!flags.grid&&location.hash.endsWith('&layers=1101'),
    'home preserves a custom layer selection');
  flags.grid=true;
  resetFlight(2);
  location.hash='';restore();
  $('#tour').onclick();
  assert(touring&&!spinning&&!homeMotion,'the original tour takes control');
  stopTour();stopMove();
  listeners.motion({matches:true});
  location.hash='#v=6,0,0,1,0,0,0&layers=1111';restore();
  assert(!spinning&&!homeMotion&&level===6,'shared views stay at their destination');
  $('.brand').onclick();tick(last+1);
  assert(atOpeningPose()&&!spinning&&!homeMotion&&!location.hash,'still home with reduced motion');

  // Sample both coordinate frames in physical units and retrace the same
  // camera path in reverse, including the star and the selected planet.
  function journeyEye(){
    const c=getCam();
    return m31.active?add(add(M31_CENTER,c.aim),eye(c)):eye(c);
  }
  for(const start of [0,2,3,6]){
    resetFlight(start);
    state={yaw:6.41,pitch:-.19,orbit:start===2?-2.85:0,zoom:1.03,shift:[.13,-.12,.06]};
    const before=journeyEye(),back=getCam().back;
    startJourney();
    assert(journey.active&&journey.paused,'reduced motion starts in step mode');
    vector(journeyEye(),before,'no jump at departure');
    vector(getCam().back,back,'no rotation at departure');
    const samples=[];
    for(let i=0;i<=1100;i++){
      const t=journey.duration*i/1100;
      const r=journeyPose(t),pos=journeyEye(),view=getCam().back;
      assert(r>0&&pos.every(Number.isFinite));
      close(fieldRadius()/r,1,'sample radius');
      if(i){
        const prev=samples[i-1];
        const step=hypot(...add(pos,prev.pos,-1))/max(prev.r,r);
        assert(step<1.6,'bounded physical step at '+t+' s: '+step);
        assert(dot(view,prev.view)>.995,'bounded angular step');
      }
      samples.push({pos,view,r,t});
    }
    assert(m31.active&&m31World().type==='ringed');
    close(fieldRadius(),m31Limit(),'planet arrival');
    for(const sample of samples.reverse()){
      journeyPose(sample.t);
      vector(journeyEye(),sample.pos,'reversible camera');
      vector(getCam().back,sample.view,'reversible orientation');
    }
    paintJourney(0);
    seekChapter(1);assert(journey.time>0);
    const paused=journey.time;advanceJourney(.08);
    close(journey.time,paused,'paused playhead');
    seekChapter(-1);close(journey.time,0,'previous chapter');
    paintJourney(journey.disk.t);
    assert(m31.active&&m31.source===M31_ANCHOR);
    close(fieldRadius(),M31_DISK,'guided disk');
    toggleJourney();advanceJourney(.08);assert(journey.time>journey.disk.t);
    suspendFlight();assert(journey.paused);
    const heldPos=journeyEye();
    key('keydown','Escape');
    assert(!journey.active&&m31.active);
    vector(journeyEye(),heldPos,'take over in place');
  }
  resetFlight(2);flags.model=false;
  startJourney();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&!flags.model&&m31.active&&!m31World());
  assert.equal(journey.chapter.key,'source','no simulated stop when models are off');
  close(fieldRadius(),7,'catalog source arrival');
  resetFlight(2);flags.model=true;
  startJourney();toggleJourney();advanceJourney(journey.duration);
  assert(!journey.active&&m31World().type==='ringed');
  const landing=m31Hash();
  location.hash='#'+landing;restore();
  assert.equal(m31Hash(),landing,'guided landing deep link');
  resetFlight(2);startJourney();zoom(-.1);
  assert(!journey.active&&fieldRadius()<scales[2],'wheel input takes over');
  console.log('Milky Way orbit, guided flight, pause, takeover and reverse seek checks passed.');

  // A straight translation must be collinear with the actual viewing ray,
  // even after rotating, panning and switching out of a zoomed-in view.
  resetFlight(3);
  state = {yaw: 1.33, pitch: -.72, shift: [12, -.48, 2.4], zoom: 1.15};
  for (const delta of [-.11, .07, -.36, .42]) {
    const a = getCam();
    assert(advanceStraight(delta));
    const b = getCam();
    const displacement = mul(add(eye(b), eye(a), -1), 1 / a.span);
    close(dot(displacement, a.back), a.dist * Math.expm1(delta), 'ray displacement');
    close(dot(displacement, a.right), 0, 'lateral drift');
    close(dot(displacement, a.up), 0, 'vertical drift');
    vector(b.back, a.back, 'orientation during straight flight');
  }
  console.log('Continuous navigation checks passed.');
}
runInContext('(' + checkAtlas.toString() + ')()', context, {filename: 'atlas-checks.js'});
console.log('Atlas checks passed.');

// Run with node test.mjs. Only built-in modules are needed.
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { strict as assert } from 'node:assert';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('index.html');
assert(html.includes('lang="en"'));
const scripts = Array.from(html.matchAll(/<script src="([^"]+)"/g), m => m[1]);
assert(scripts.includes('scene.js') && scripts.indexOf('atlas.js') < scripts.indexOf('navigation.js'));
assert(scripts.indexOf('navigation.js') < scripts.indexOf('scene.js'));

// Load the same classic scripts as the page, with an inert canvas for the
// renderer constructor. Do not replace or truncate any of the camera code.
const listeners = {}, elements = new Map();
function element() {
  return {
    style: {}, classList: {toggle() {}, add() {}, remove() {}},
    getContext: () => null, append() {}, setAttribute() {}, removeAttribute() {},
    blur() {}, addEventListener() {}, querySelector: element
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
  matchMedia: () => ({matches: true}),
  location: {hash: ''}, history: {replaceState(_state, _title, hash) {context.location.hash = hash}},
  performance: {now: () => 0}, requestAnimationFrame() {}, setTimeout: fn => fn, clearTimeout() {}
});
runInContext('globalThis.window = globalThis', context);
for (const file of scripts) {
  // Keep the event handlers and camera math live. No drawing or wall-clock
  // callbacks are needed to step through the controls deterministically.
  if (file === 'controls.js') runInContext('resize = render = prepareDisks = () => {}', context);
  runInContext(read(file), context, {filename: file});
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
  state = {yaw: .41, pitch: -.32, shift: [.04, -.09, .02], zoom: 1.7};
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
    }
  }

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
  for (const [id, near] of [['andromeda', false], ['andromeda', true], ['virgo', true], ['earth', true]]) {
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

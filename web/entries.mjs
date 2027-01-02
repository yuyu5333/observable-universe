// Classic scripts and styles in dependency order. Keep large surveys and
// terrain off this list so they stay lazy on the hosted site.
export const bundles={
  'web/atlas.css':[
    'src/core/atlas.css',
    'src/galaxies/m31.css',
    'src/flight/journey.css',
    'src/expeditions/flyby.css',
    'src/galaxies/group.css',
    'src/core/visits.css',
    'src/solar/solar.css',
    'src/jupiter/jupiter.css',
    'src/cupola/cupola.css',
    'src/moon/walk.css',
    'src/moon/moon-nav.css',
    'src/moon/sky-watch.css',
    'src/moon/moon-atlas.css',
    'src/expeditions/surface.css',
    'src/expeditions/flight-log.css',
    'src/expeditions/depot.css',
    'src/expeditions/phobos.css',
    'src/expeditions/navcam.css',
    'src/voyages/voyage.css',
    'src/voyages/rings.css',
    'src/voyages/gap.css',
    'src/voyages/gap-compare.css',
    'src/voyages/comet.css',
    'src/voyages/star.css',
    'src/voyages/infall.css'
  ],
  'web/sky.js':[
    'catalog/landmarks/landmarks.js',
    'src/core/engine.js',
    'src/galaxies/web-field.js',
    'src/solar/interstellar.js',
    'src/galaxies/disks.js',
    'src/galaxies/nebulae.js',
    'src/galaxies/clouds.js',
    'src/solar/planets.js',
    'src/core/atlas.js',
    'src/moon/early-visit.js',
    'src/core/navigation.js',
    'src/core/scene.js',
    'src/stars/exoworlds.js',
    'src/galaxies/m31.js',
    'src/galaxies/group.js',
    'src/galaxies/m31-view.js',
    'src/galaxies/m31-ui.js',
    'src/flight/journey.js',
    'src/core/globe.js',
    'src/solar/sun.js',
    'src/solar/mercury.js'
  ],
  'web/moon.js':[
    'src/moon/moon-packing.js',
    'src/moon/moon.js',
    'src/moon/moon-pages.js',
    'src/moon/moon-stream.js',
    'src/moon/moon-globe.js',
    'src/moon/moon-insets.js',
    'src/moon/nac-approach.js',
    'src/moon/inset-light.js',
    'src/moon/moon-surface.js',
    'src/moon/walk-terrain.js',
    'src/moon/walk.js',
    'src/moon/moon-survey.js',
    'src/moon/moon-travel.js',
    'src/moon/moon-air.js',
    'src/moon/moon-ui.js',
    'src/moon/moon-names.js',
    'src/moon/moon-relief.js',
    'src/moon/moon-atlas.js',
    'src/moon/moon-map.js',
    'src/moon/moon-sky.js',
    'catalog/lunar-sky/positions.js',
    'src/moon/sky-geometry.js',
    'src/moon/sky-icrf.js',
    'src/moon/sky-terrain.js',
    'src/moon/sky-replay.js',
    'src/moon/sky-watch.js',
    'src/moon/sky-clock.js',
    'src/moon/sky-light.js',
    'src/moon/sky-eclipse.js',
    'src/moon/sky-shadow.js',
    'src/moon/walk-survey.js',
    'src/moon/walk-camera.js',
    'src/moon/walk-controls.js'
  ],
  'web/missions.js':[
    'src/solar/mars-globe.js',
    'src/solar/saturn-globe.js',
    'src/solar/saturn.js',
    'src/solar/mars.js',
    'src/expeditions/registry.js',
    'src/expeditions/models.js',
    'src/expeditions/light.js',
    'catalog/jupiter/horizons.js',
    'src/jupiter/jupiter.js',
    'src/jupiter/jupiter-globe.js',
    'src/jupiter/jovian.js',
    'catalog/jupiter/coverage.js',
    'src/jupiter/jovian-maps.js',
    'src/jupiter/jovian-scene.js',
    'src/earth/earth-globe.js',
    'src/earth/earth.js',
    'catalog/orbits/satellite.min.js',
    'catalog/orbits/elements.js',
    'src/orbits/orbits.js',
    'src/orbits/orbit-now.js',
    'src/orbits/orbit-scene.js',
    'src/cupola/cupola.js',
    'src/cupola/cupola-sky.js',
    'src/cupola/cupola-gl.js',
    'src/cupola/cupola-frame.js',
    'src/orbits/orbit-map.js',
    'src/orbits/spacecraft.js',
    'src/moon/blue-ghost.js',
    'src/moon/yutu.js',
    'src/moon/rover-view.js',
    'src/moon/suit-patterns.js',
    'src/moon/suit-gear.js',
    'src/moon/suit-gloves.js',
    'src/moon/suit-limbs.js',
    'src/moon/suit-wave.js',
    'src/moon/suit-pose.js',
    'src/moon/suit-camera.js',
    'src/moon/footfall.js',
    'src/moon/suit-materials.js',
    'src/moon/suit-visor.js',
    'src/moon/suit-software.js',
    'src/moon/walk-hardware.js',
    'src/orbits/craft-renderer.js'
  ],
  'web/explore.js':[
    'src/voyages/launch.js',
    'src/stars/multiples.js',
    'src/stars/proxima.js',
    'src/gravity/ellis.js',
    'src/gravity/lensing.js',
    'src/gravity/gravity.js',
    'src/solar/solar.js',
    'src/jupiter/jovian-visit.js',
    'src/core/visits.js',
    'src/flight/earth-flight.js',
    'src/flight/jupiter-flight.js',
    'src/galaxies/survey-targets.js',
    'src/flight/pilot.js',
    'src/moon/helmet-light.js',
    'src/moon/walk-light.js',
    'src/moon/walk-view.js',
    'src/moon/walk-software.js',
    'src/core/controls.js'
  ],
  // Loaded on request from Mars or Proxima b. The offline file embeds it.
  'web/landings.js':[
    'src/expeditions/coordinates.js',
    'src/expeditions/survey.js',
    'src/expeditions/ortho.js',
    'src/expeditions/approach.js',
    'src/expeditions/mars-ground.js',
    'src/expeditions/landing.js',
    'src/expeditions/arrivals.js',
    'src/expeditions/glide.js',
    'src/expeditions/console.js',
    'src/expeditions/field-book.js',
    'src/expeditions/rover-outline.js',
    'src/expeditions/perseverance.js',
    'src/expeditions/sky.js',
    'src/expeditions/proxima-b.js',
    'src/expeditions/neighbor-sky.js',
    'src/expeditions/aurora.js',
    'src/expeditions/alien-sky.js',
    'src/expeditions/world-map.js',
    'src/expeditions/software.js',
    'src/expeditions/rover-camera.js',
    'src/expeditions/terrain-rings.js',
    'src/expeditions/geology.js',
    'src/expeditions/crossing.js',
    'src/expeditions/overlook.js',
    'src/expeditions/planet-orbit.js',
    'src/expeditions/descent.js',
    'src/expeditions/cruise-light.js',
    'src/expeditions/pass-detail.js',
    'src/expeditions/passages.js'
  ],
  'web/voyage.js':[
    'src/voyages/flight-math.js',
    'src/voyages/body-shape.js',
    'src/voyages/body-mesh.js',
    'src/voyages/body-software.js',
    'src/voyages/starlight.js',
    'src/voyages/surfaces.js',
    'src/voyages/rendering.js',
    'src/voyages/playback.js',
    'src/voyages/viewer.js'
  ],
  'web/comet.js':[
    'catalog/comet/67p.js',
    'src/voyages/comet-data.js',
    'src/voyages/comet-flight.js',
    'src/voyages/comet-approach.js',
    'src/voyages/comet-mesh.js',
    'src/voyages/comet-software.js',
    'src/voyages/comet-gpu.js',
    'src/voyages/comet-chart.js',
    'src/voyages/comet-scene.js',
    'src/voyages/philae-selector.js',
    'src/voyages/comet-deck.js'
  ],
  'web/philae.js':[
    'catalog/comet/philae.js',
    'catalog/comet/philae-attitude.js',
    'catalog/comet/agilkia.js',
    'src/voyages/philae-track.js',
    'src/voyages/philae-attitude.js',
    'src/voyages/philae-terrain.js',
    'src/voyages/philae-craft.js',
    'src/voyages/philae-camera.js',
    'src/voyages/philae-ground.js',
    'src/voyages/philae-gpu.js',
    'src/voyages/philae-map.js',
    'src/voyages/philae-software.js',
    'src/voyages/philae-replay.js'
  ],
  'web/star.js':[
    'catalog/stellar/tracks.js',
    'src/voyages/star-data.js',
    'src/voyages/star-time.js',
    'src/voyages/star-scene.js',
    'src/voyages/star-chart.js',
    'src/voyages/star-light.js',
    'src/voyages/star-remnant.js',
    'src/voyages/star-gpu.js',
    'src/voyages/star-software.js',
    'src/voyages/star-deck.js'
  ],
  'web/infall.js':[
    'src/voyages/infall-time.js',
    'src/voyages/infall-rays.js',
    'src/voyages/infall-camera.js',
    'src/voyages/infall-software.js',
    'src/voyages/infall-gpu.js',
    'src/voyages/infall-scene.js',
    'src/voyages/infall-deck.js'
  ],
  'web/rings.js':[
    'catalog/saturn/vims.js',
    'src/voyages/optics.js',
    'src/voyages/ring-flight.js',
    'src/voyages/ring-projection.js',
    'src/voyages/ring-panorama.js',
    'src/voyages/ring-plane.js',
    'src/voyages/ring-gpu.js',
    'src/voyages/ice-gpu.js',
    'src/voyages/ring-ice.js',
    'src/voyages/ring-scene.js',
    'src/voyages/gap-picker.js',
    'src/voyages/ring-deck.js'
  ],
  'web/gaps.js':[
    'src/voyages/gap-orbit.js',
    'src/voyages/gap-camera.js',
    'src/voyages/gap-surface.js',
    'src/voyages/gap-wakes.js',
    'src/voyages/gap-gpu.js',
    'src/voyages/gap-frame.js',
    'src/voyages/gap-compare.js',
    'src/voyages/gap-deck.js'
  ],
  'web/ring-pan.js':['catalog/saturn/pan.js'],
  'web/ring-daphnis.js':['catalog/saturn/daphnis.js'],
  'web/interstellar.js':[
    'src/expeditions/approach-b.js',
    'src/expeditions/interstellar.js',
    'src/expeditions/flight-chart.js',
    'src/expeditions/photosphere.js',
    'src/expeditions/flight-sky.js'
  ],
  'web/lunar-flight.js':[
    'src/flight/lunar-flight.js'
  ],
  'web/mars-flight.js':[
    'src/expeditions/flyby-data.js',
    'src/expeditions/flyby-route.js',
    'src/expeditions/flyby-camera.js',
    'src/expeditions/flyby-light.js',
    'src/expeditions/flyby-software.js',
    'src/expeditions/flyby-study.js',
    'src/expeditions/flyby-input.js'
  ],
  'web/navcam.js':[
    'src/expeditions/navcam-data.js',
    'src/expeditions/navcam-render.js',
    'src/expeditions/navcam.js',
    'src/expeditions/navcam-controls.js',
    'src/expeditions/navcam-ui.js'
  ],
  'web/phobos.js':[
    'catalog/mars/phobos.js',
    'catalog/mars/mastcam-time.js',
    'src/expeditions/phobos-orbit.js',
    'src/expeditions/phobos-filter.js',
    'src/expeditions/phobos-clock.js'
  ],
  'web/depot.js':[
    'catalog/mars/depot.js',
    'src/expeditions/three-forks.js',
    'src/expeditions/sample-tube.js',
    'src/expeditions/microscope.js',
    'src/expeditions/depot-guide.js'
  ],
  'web/ingenuity.js':[
    'catalog/mars/ingenuity.js',
    'src/expeditions/rotor.js',
    'src/expeditions/helicopter.js',
    'src/expeditions/flight-log.js',
    'src/expeditions/air-map.js',
    'src/expeditions/sortie.js'
  ]
};

// Time series from Horizons change smoothly. Keep the catalogs readable
// and pack equal-scale integer differences by column in the served JS.
// No interpolation, rounding of the source values or extra HTTP requests.
function expandColumns(packed,order){
  const columns=packed.map(([scale,...data])=>{
    for(let k=order;k>0;k--)for(let i=k;i<data.length;i++)data[i]+=data[i-1];
    return data.map(n=>n/scale);
  });
  return columns[0].map((_,i)=>columns.map(column=>column[i]));
}
function packColumns(rows,order){
  const columns=rows[0].map((_,i)=>{
    let scale=1;
    while(rows.some(row=>Math.round(row[i]*scale)/scale!==row[i])){
      if(scale>=1e9)throw Error('Unrepresentable ephemeris value');
      scale*=10;
    }
    const data=rows.map(row=>Math.round(row[i]*scale));
    for(let k=1;k<=order;k++)for(let j=data.length-1;j>=k;j--)data[j]-=data[j-1];
    if(!data.every(Number.isSafeInteger))throw Error('Unsafe ephemeris delta');
    return [scale,...data];
  });
  if(JSON.stringify(expandColumns(columns,order))!==JSON.stringify(rows))throw Error('Lossy ephemeris');
  return 'expandColumns('+JSON.stringify(columns)+','+order+')';
}
function bundleSource(path,source){
  const jupiter=path==='catalog/jupiter/horizons.js';
  if(!jupiter&&path!=='catalog/lunar-sky/positions.js')return source;
  const start=source.indexOf('=')+1;
  const value=JSON.parse(source.slice(start,-1));
  function encode(obj){
    if(Array.isArray(obj))return packColumns(obj,jupiter?4:2);
    if(typeof obj!=='object'||!obj)return JSON.stringify(obj);
    return '{'+Object.entries(obj).map(([k,v])=>JSON.stringify(k)+':'+encode(v)).join(',')+'}';
  }
  return source.slice(0,start)+'(()=>{\n'+expandColumns+'\nreturn '+encode(value)+';\n})();';
}
// Carry a small, exact HYG subset in the optional flight. The lunar
// preview has row numbers in place of the distances needed for parallax.
function brightFlightStars(read){
  const src=read('catalog/stars/star-data.js');
  const rows=JSON.parse(src.match(/window\.STARS\s*=\s*(\[.*?\]);/s)[1]);
  if(rows.length%5||!rows.every(Number.isFinite))throw Error('Invalid HYG rows');
  const subset=[];
  for(let i=0;i<rows.length;i+=5){
    if(rows[i+3]<=4.75||rows[i+2]<9)subset.push(...rows.slice(i,i+5));
  }
  const credit=src.slice(0,src.indexOf('window.STARS'));
  return credit+'window.FLIGHT_STARS='+JSON.stringify(subset)+';';
}
export function renderBundle(file,read){
  const chunks=bundles[file].map(path=>'/* '+path+' */\n'+bundleSource(path,read(path).trimEnd()));
  if(file==='web/interstellar.js'||file==='web/voyage.js')chunks.unshift(brightFlightStars(read));
  const separator=file.endsWith('.js')?'\n;\n':'\n';
  return '/* Generated by node build.mjs --stamp. Edit the listed source files. */\n'+chunks.join(separator)+'\n';
}

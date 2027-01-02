// node catalog/mars/build-traverse.mjs <directory with the two NASA GeoJSON files>
// Use numeric mission fields only. The archive changes as the rover travels.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {strict as assert} from 'node:assert';

const load=which=>JSON.parse(readFileSync(join(process.argv[2],'M20_'+which+'.json'),'utf8')).features
  .filter(f=>f.properties.sol<=1000);
const stops=load('waypoints').filter(f=>f.properties.final==='y').map(f=>{
  const p=f.properties;
  return [p.sol,p.lon,p.lat,+p.elev_geoid.toFixed(2),+p.yaw.toFixed(3),+p.dist_total_m.toFixed(2)];
});
assert.equal(stops.length,267);
assert(stops.every(row=>row.every(Number.isFinite)));

const scale=3396190*Math.PI/180;
const [,lon,lat]=stops[0];
// Preserve each individual LineString. Simplify it in the projected
// plane to within 0.25 m before rounding each component to 0.1 m.
function reduce(points){
  const path=[];
  function split(i,j){
    const [x,y]=points[i],u=points[j][0]-x,v=points[j][1]-y;
    let index=i,worst=.25;
    for(let k=i+1;k<j;k++){
      const a=points[k][0]-x,b=points[k][1]-y;
      const t=Math.max(0,Math.min(1,(a*u+b*v)/(u*u+v*v||1)));
      const d=Math.hypot(a-t*u,b-t*v);
      if(d>worst){index=k;worst=d}
    }
    if(index!==i){split(i,index);split(index,j)}
    else path.push(points[i]);
  }
  split(0,points.length-1);
  path.push(points.at(-1));
  return path.flat().map(n=>Math.round(n*10));
}
const legs=load('traverse').map(f=>{
  assert.equal(f.geometry.type,'LineString');
  const points=f.geometry.coordinates.map(([x,y])=>[(x-lon)*scale,(lat-y)*scale]);
  return [f.properties.sol,...reduce(points)];
});
assert.equal(legs.length,271);
assert(legs.every(row=>row.every(Number.isInteger)));
const rows=values=>'[\n    '+values.map(v=>JSON.stringify(v)).join(',\n    ')+'\n  ]';
const output=[
  '// NASA Mars 2020 mapping team. Rebuild with build-traverse.mjs.',
  '// Stops are sol, east longitude, latitude, areoid elevation (m), yaw (deg) and total drive (m).',
  '// Legs are sol and pairs of projected east/south decimeters from the first stop.',
  'const jezeroRoute={',
  '  stops:'+rows(stops)+',',
  '  legs:'+rows(legs),
  '};',''
].join('\n');
const hash=createHash('sha256').update(output).digest('hex');
assert.equal(hash,'8dbd7f081458e0e71e11a2511b1f2a07b00d8ca353dff0cfae730b472f58f71c',
  'NASA has revised a published field. Review the changes before updating the snapshot.');
console.log('Jezero track',output.length,'bytes',hash);
writeFileSync(new URL('traverse.js',import.meta.url),output);

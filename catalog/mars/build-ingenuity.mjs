// node catalog/mars/build-ingenuity.mjs <folder with NASA GeoJSON files>
// Numeric tracks, public airfield names and Earth dates only. The map
// gives horizontal positions in order, without a time for each vertex.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

function features(file,hash){
  const bytes=readFileSync(join(process.argv[2],file+'.json'));
  if(hash)assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
  return JSON.parse(bytes).features;
}
const points=features('m20_heli_waypoints','457b536b6851259d2dfd1ee75c076ca95f4ad7f5f1cbd49c880564c3cf5d787b');
const paths=features('m20_heli_flight_path','f0b19df6290a4d26c6618188d8986774b01c509e3d98841e410e8168f868240a');
const rover=features('M20_waypoints').map(f=>f.properties).filter(p=>p.final==='y'&&p.sol<=1036);
assert(points.length===73&&paths.length===72);
let vertices=0,worst=0;
const legs=paths.map((path,i)=>{
  const a=points[i].properties,b=points[i+1].properties;
  assert.equal(a.Flight,i);
  assert.equal(b.Flight,i+1);
  // The path file interchanges the Flight and Sol labels on 12 and
  // 13. Match each touchdown clock, both endpoints and the map length
  // to the waypoint table. Keep the waypoint dates and flight numbers.
  assert.equal(path.properties.SCLK_END,b.SCLK_START);
  assert.equal(path.properties.Length_m,b.Dist_m);
  const label=b.Flight===12?13:b.Flight===13?12:b.Flight;
  assert.equal(path.properties.Flight,label);
  assert.equal(path.properties.Sol,points[label].properties.Sol);
  assert.equal(path.geometry.type,'LineString');
  for(const name of [b.FromAirfld,b.ToAirfld])assert(/^(Wright Brothers Field|Airfield [A-Za-z]+)$/.test(name));
  const date=new Date(b.Earth_Date+' 00:00:00 UTC').toISOString().slice(0,10);
  const last=rover.filter(p=>p.sol<=b.Sol).at(-1);
  // A reference stop, not an interpolation of the rover during the flight.
  const stop=[last.sol,last.lon,last.lat,+last.elev_geoid.toFixed(2),+last.yaw.toFixed(3),+last.dist_total_m.toFixed(2)];
  const pose=p=>[p.Lon,p.Lat,p.yaw];
  const line=path.geometry.coordinates;
  for(const [v,q] of [[a,line[0]],[b,line.at(-1)]]){
    assert(Math.hypot(q[0]-v.Lon,q[1]-v.Lat)*59275<.001);
  }
  // Quantize absolute positions, then difference the integers. No
  // cumulative drift. This bound describes storage, not navigation error.
  const track=[];
  let x=0,y=0;
  for(const [lon,lat] of line){
    assert(lon>77&&lon<78&&lat>18&&lat<19);
    const u=Math.round((lon-a.Lon)*1e7),v=Math.round((lat-a.Lat)*1e7);
    track.push(u-x,v-y);
    x=u;y=v;
    const error=59275*Math.hypot(a.Lon+x*1e-7-lon,a.Lat+y*1e-7-lat);
    assert(error<.0042);
    worst=Math.max(worst,error);vertices++;
  }
  const sol=b.Sol,peak=b.Max_Alt_m,seconds=b.Duration_s,speed=b.Max_Spd_m;
  assert([sol,peak,seconds,speed,...stop,...pose(a),...pose(b)].every(Number.isFinite));
  assert(peak>0&&seconds>0&&stop[0]<=sol);
  return {number:i+1,sol,date,peak,seconds,speed,from:b.FromAirfld,to:b.ToAirfld,
    start:pose(a),end:pose(b),stop,track};
});
assert.equal(vertices,60602);
const code='// NASA/JPL-Caltech Mars 2020 mapping team. Rebuild with build-ingenuity.mjs.\n'+
  '// East longitude and latitude deltas, in 1e-7 degrees from each departure.\n'+
  'const ingenuityFlights=[\n  '+legs.map(leg=>JSON.stringify(leg)).join(',\n  ')+'\n];\n';
writeFileSync(new URL('ingenuity.js',import.meta.url),code);
console.log(legs.length,'flights,',vertices,'positions, maximum storage error',worst,'m');

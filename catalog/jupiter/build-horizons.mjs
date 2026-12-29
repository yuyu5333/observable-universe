// Rebuild the numerical track from six NASA/JPL Horizons responses.
// Inputs, epoch conventions and the approximations are in README.md.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const folder=process.argv[2];
if(!folder)throw Error('Specify the folder with the six Horizons JSON files.');
const hash=createHash('sha256');
function rows(name,id){
  const {signature,result}=JSON.parse(readFileSync(join(folder,name+'ICRF.json'),'utf8'));
  assert.equal(signature.source,'NASA/JPL Horizons API');
  const observer=id===599;
  assert.equal(+result.match(/Target body name: [^\n]+?\((\d+)\)/)[1],id);
  assert.equal(+result.match(/Center body name: [^\n]+?\((\d+)\)/)[1],observer?399:599);
  assert.match(result,/Start time\s+: A.D. 2015-Jan-18 22:00:00.0000 UT/);
  assert.match(result,/Step-size\s+: 60 minutes/);
  if(observer){
    assert(result.includes('West-longitude positive')&&result.includes('1-way_down_LT'));
  }else{
    for(const field of ['ICRF','GEOMETRIC cartesian states','KM-S','JDUT'])assert(result.includes(field));
  }
  const data=result.split('$$SOE')[1].split('$$EOE')[0].trim().split('\n').map(line=>{
    const row=line.split(',').slice(observer?3:2,-1).map(Number);
    assert(row.every(Number.isFinite)&&row.length===(observer?7:6));
    return row;
  });
  assert.equal(data.length,413);
  hash.update(JSON.stringify(data));
  return data;
}
const earth=rows('observer',599),solar=rows('sun',10);
const moons=['io','europa','ganymede','callisto'].map((name,i)=>rows(name,501+i));
assert.equal(hash.digest('hex'),'678d8218c68d39c2998015499c45dc5be7adab403eb536ecd5d0f226d5e91ba2');

// Each input velocity is in km/s. Interpolate at the approximate instant
// of emission at Jupiter corresponding to a whole UT hour on Earth.
function state(track,t){
  const i=Math.floor(t),f=t-i,a=track[i],b=track[i+1];
  const q=f*f*(3-2*f);
  return [0,1,2].map(k=>a[k]*(1-q)+b[k]*q+3600*f*(1-f)*((1-f)*a[k+3]-f*b[k+3]));
}
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const unit=v=>v.map(x=>x/Math.hypot(...v));
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d];
const rad=Math.PI/180,deg=x=>Math.round(x*1e5)/1e5;
const centric=b=>Math.atan(Math.tan(b*rad)*(66854/71492)**2)/rad;
const out=[];
let angle;
for(let i=1;i<412;i++){
  const [obsW,obsLat,sunW,sunLat,delay,ra,dec]=earth[i];
  const t=i-delay/60,sun=state(solar,t);
  const north=[Math.cos(ra*rad)*Math.cos(dec*rad),Math.sin(ra*rad)*Math.cos(dec*rad),Math.sin(dec*rad)];
  const east=unit(cross(north,sun)),noon=cross(east,north);
  const decSun=Math.asin(dot(north,unit(sun)))/rad;
  assert(Math.abs(decSun-centric(sunLat))<.002,'consistent solar latitude');
  // Unwrap the subsolar meridian before interpolation. Preserve the signed
  // angle to the observer as Jupiter moves through opposition.
  const w=sunW+(angle==null?0:360*Math.round((angle-sunW)/360));
  if(angle!=null)assert(w-angle>36&&w-angle<37);
  angle=w;
  const row=[deg(w),deg(decSun),deg((sunW-obsW+540)%360-180),deg(centric(obsLat)),Math.round(Math.hypot(...sun))];
  for(const moon of moons){
    const p=state(moon,t);
    row.push(...[east,north,noon].map(axis=>Math.round(dot(axis,p))));
  }
  out.push(row);
}
const data='// NASA/JPL Horizons. See catalog/jupiter/README.md for units and interpolation.\n'+
  'const jovian2015=[\n'+out.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];\n';
writeFileSync(new URL('horizons.js',import.meta.url),data);
console.log(out.length,'hourly samples including two edge samples,',data.length,'bytes');

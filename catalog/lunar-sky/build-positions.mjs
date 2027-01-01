// Convert JPL Horizons observer tables into a small offline ephemeris.
// See README.md for the exact observer settings. All angles are degrees.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const folder=process.argv[2];
if(!folder)throw Error('Specify the directory containing the Horizons JSON responses.');
function observer(name,target,center,start,step,n,kind='globe'){
  const {result,signature}=JSON.parse(readFileSync(join(folder,name+'.json'),'utf8'));
  assert.equal(signature.source,'NASA/JPL Horizons API');
  assert(result.includes('Target body name: '+target)&&result.includes('Center body name: '+center));
  assert(result.includes('R.A.___(ICRF)'));
  if(kind==='globe'){
    assert(result.includes('ObsSub-LON')&&result.includes('SunSub-LAT'));
    assert(result.includes('East-longitude positive'));
  }
  if(kind==='pole')assert(result.includes('N.Pole-RA'));
  if(kind==='planet')assert(result.includes('APmag')&&result.includes('Ang-diam'));
  const rows=result.split('$$SOE')[1].split('$$EOE')[0].trim().split('\n');
  assert.equal(rows.length,n);
  return rows.map((record,i)=>{
    const fields=record.split(',').map(v=>v.trim());
    const [yr,month,day]=fields[0].split(' ')[0].split('-');
    const m=1+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(month);
    const date=yr+'-'+String(m).padStart(2,'0')+'-'+day+'T'+fields[0].split(' ')[1]+'Z';
    assert.equal(Date.parse(date),Date.parse(start)+i*step*1000);
    const row=fields.map(Number);
    if(kind!=='globe'){
      const cols=kind==='pole'?[5,6]:kind==='sun'?[3,4]:[3,4,5,7,8];
      assert(cols.every(k=>fields[k]&&isFinite(row[k])));
      if(kind==='planet')assert(row[7]>0&&row[8]>2e7);
      return cols.map(k=>k===8?Math.round(row[k]):+row[k].toFixed(6));
    }
    assert([3,4,5,6,7,8,9,10,13,15].every(k=>fields[k]&&isFinite(row[k])));
    assert(row[15]>350000&&row[15]<415000&&row[13]>1.4e8&&row[13]<1.6e8);
    return row;
  });
}
const series={};
const planets=['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'];
const ids=[199,299,499,599,699,799,899];
for(const [name,start,step,n] of [['as8','1968-12-24T16:34:00Z',30,19],['eclipse','2025-03-14T02:00:00Z',120,271]]){
  const moon=observer(name+'-moon','Moon','Earth',start,step,n);
  const earth=observer(name+'-earth','Earth','Moon',start,step,n);
  // Lunar sub-Earth and subsolar points, range and diameter of Earth
  // seen from the Moon, range to Sun, and the face of the terrestrial globe.
  const rows=moon.map((a,i)=>{
    const b=earth[i];
    return [a[7],a[8],a[9],a[10],+b[15].toFixed(2),b[6],Math.round(a[13]),b[7],b[8],b[9],b[10],b[5],
      +b[3].toFixed(6),+b[4].toFixed(6)];
  });
  const cadence=name==='as8'?180:600,count=1+(n-1)*step/cadence;
  const read=(id,target,center,kind)=>observer(name+'-'+id,target,center,start,cadence,count,kind);
  const pole=read(301,'Moon','Earth','pole'),solar=read(10,'Sun','Moon','sun');
  const tracks=ids.map((id,i)=>read(id,planets[i],'Moon','planet'));
  const sky=pole.map((v,i)=>[...v,...solar[i],...tracks.flatMap(q=>q[i])]);
  series[name]={start,step,rows,cadence,sky};
}
const lines=JSON.stringify(series).replaceAll('],[','],\n[');
const code='// NASA/JPL Horizons observer tables. Column definitions in catalog/lunar-sky/README.md.\nwindow.LUNAR_SKY = '+lines+';\n';
writeFileSync(new URL('positions.js',import.meta.url),code);
console.log('Sky observer samples',series.as8.rows.length,series.eclipse.rows.length);

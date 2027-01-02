// node catalog/mars/build-depot.mjs <directory with PDS tables and Navcam grids>
// Inputs, projection, measured pixels and limitations are in the local README.
import {strict as assert} from 'node:assert';
import {openSync,readSync,closeSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const from=file=>join(process.argv[2],file);
const rows=file=>readFileSync(from(file+'.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
const places=rows('best_interp').filter(row=>row[0]==='ROVER'&&row[1]==='32');
const ids=rows('sample_tube_identifiers');
const drops=rows('sample_tube_locations');
// Zero-based sample and line of each bright tube near the drop, RZS
// revision, NASA sample type, source feature, sol sealed and height in cm.
// The last witness tube did not take a core. Sols below are seal dates,
// which can differ from the sol in the sample designation.
const readings=[
  [3128,2133,2,'Igneous','Issole',337,3.07],
  [2064,2480,1,'Sedimentary','Amalik',619,7.36],
  [2063,3078,3,'Regolith','Observation Mountain',639,5.30],
  [2821,2004,3,'Atmosphere','Roubion',164,null],
  [2011,2958,2,'Igneous','Brac',271,3.30],
  [2675,1999,2,'Igneous','Rochette',194,5.98],
  [2039,2551,2,'Sedimentary','Wildcat Ridge',516,6.24],
  [3044,2031,2,'Sedimentary','Skinner Ridge',495,5.85],
  [2983,3560,1,'Igneous','Sid',377,6.00],
  [3010,3577,2,'Witness','Amalik',null,null]
];
const d=.00250044642855,scale=3396190*Math.PI/180,parallel=18.4663;
const position=drive=>places.find(row=>+row[2]===drive).map(Number);
function checkAxis(file,x,y,az){
  // A narrow window is enough. Estimate the principal axis of bright
  // returns without imposing the archived vector or assuming the tip.
  const fd=openSync(from(file),'r'),row=Buffer.alloc(87*3);
  let xx=0,xy=0,yy=0,sx=0,sy=0,n=0;
  for(let j=-43;j<=43;j++){
    const pos=((y+j)*5600+x-43)*3;
    assert.equal(readSync(fd,row,0,row.length,pos),row.length);
    for(let i=-43,k=0;i<=43;i++,k+=3){
      if(row[k]+2*row[k+1]+row[k+2]<398)continue;
      xx+=i*i;xy+=i*j;yy+=j*j;sx+=i;sy+=j;n++;
    }
  }
  closeSync(fd);
  assert(n>=80&&n<300,file);
  const axis=Math.atan2(-2*(xy-sx*sy/n),yy-xx+(sx*sx-sy*sy)/n)*90/Math.PI;
  const gap=Math.abs((axis-az+450)%180-90);
  assert(gap<6,file+' differs from the PDS azimuth');
  return gap;
}
assert.equal(drops.length,10);
const out=drops.map(([id,name,sol,site,drive,lat,lon,,az],i)=>{
  const row=ids.find(v=>v[0]===id);
  assert.equal(name,row[1]);
  const serial=Number(row[5].slice(2));
  const [x,y,revision,kind,feature,sealed,cm]=readings[i];
  const photo=position(+drive+12),drop=position(+drive);
  assert(Math.abs(drop[9]-lat)<1e-7&&Math.abs(drop[11]-lon)<1e-7);
  const file='F_LRGB_'+String(photo[27]).padStart(4,'0')+'_RZS_0'+site+String(+drive+12).padStart(4,'0')+'_ORR_L_07MTELMJ0'+revision+'.img';
  const gap=checkAxis(file,x,y,+az);
  // The RZS labels have zero bounds. Estimate the grid origin by
  // centering the north-up image on the post-drop PLACES rover fix.
  const north=photo[7]+(2799.5-y)*d,east=photo[8]+(x-2799.5)*d;
  const distance=Math.hypot(north-drop[7],east-drop[8]);
  assert(distance>.6&&distance<1);
  console.log(file,name,distance.toFixed(2)+' m from drop fix, axis residual '+gap.toFixed(1)+' deg');
  const localLat=+(north/scale).toFixed(8);
  const localLon=+(east/(scale*Math.cos(parallel*Math.PI/180))).toFixed(8);
  return {name,serial,sol:+sol,az:+az,kind,feature,sealed,cm,lat:localLat,lon:localLon};
});
const output='// PDS Three Forks, PLACES and NASA samples. Coordinates estimated from Navcam.\n'+
  '// Rebuild with build-depot.mjs. Keep drop order to match WATSON PIA25738.\n'+
  'const depotSamples=[\n  '+out.map(o=>JSON.stringify(o)).join(',\n  ')+'\n];\n';
assert.equal(createHash('sha256').update(output).digest('hex'),'fa62cff96a25d56fcbc7c503725a5bcdfd684fea6ceecb5558b164ed320c8c8f',
  'A localization or sample record changed. Review the source tables before updating this snapshot.');
writeFileSync(new URL('depot.js',import.meta.url),output);

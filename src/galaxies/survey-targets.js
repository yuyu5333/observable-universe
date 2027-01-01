'use strict';
// Retain one entry per measured source. A bright point can have a second
// halo sprite in the render buffer. It is never a second selectable star.
let surveyLayer=null;
const sourceCache=new Map(),sourceKeys=new Map();
const surveyRows=i=>i===1?window.HYG_SOURCES:window.TWOMASS_SOURCES;
function sourceKey(i,record){
  const key=record.slice(0,record.indexOf('|'));
  return i===1?'hyg-'+key:'2mass-j'+key.replace('+','p').replace('-','m');
}
function surveyAlias(s){
  return s.trim().toLowerCase().replace(/\s/g,'');
}
// Identifiers are at fixed field boundaries. Only the small set of
// proper names and aliases needs a case-insensitive index.
function sourceLookup(i,key){
  const rows=surveyRows(i);
  if(!rows)return;
  if(key.startsWith('hyg-')||key.startsWith('2mass-j')){
    const prefix=(i===1?key.slice(4):key.slice(7).replace('p','+').replace('m','-'))+'|';
    return rows.findIndex(s=>s.startsWith(prefix));
  }
  if(/^hip\d+$/.test(key)){
    const field='|'+key.slice(3)+'|';
    return rows.findIndex(s=>s.startsWith(field,s.indexOf('|')));
  }
  if(sourceKeys.has(i))return sourceKeys.get(i).get(key);
  const lookup=new Map();
  function addKey(key,row){
    if(!key)return;
    const previous=lookup.get(key);
    lookup.set(key,previous===undefined?row:[].concat(previous,row));
  }
  for(let n=0;n<rows.length;n++){
    const row=rows[n];
    const end=i===1&&row.endsWith('|1')?row.length-2:row.length;
    const start=row.lastIndexOf('|',end-1)+1;
    if(start<end)addKey(surveyAlias(row.slice(start,end)),n);
  }
  sourceKeys.set(i,lookup);
  return lookup.get(key);
}
function surveyObject(id){
  if(typeof id!=='string')return;
  const i=/^hyg-\d{1,6}$/.test(id)?1:/^2mass-j\d{8}[mp]\d{7}$/.test(id)?5:0;
  if(!i)return;
  if(sourceCache.has(id))return sourceCache.get(id);
  return sourceObject(i,sourceLookup(i,id));
}
function searchSources(text){
  const q=surveyAlias(text);
  if(q.length<3)return [];
  const suffix=/^(?:2mass-?)?j(\d{8})([+pm-])(\d{7})$/.exec(q);
  const key=suffix?'2mass-j'+suffix[1]+('p+'.includes(suffix[2])?'p':'m')+suffix[3]:
    q.replace(/^hyg-?(\d+)$/,'hyg-$1');
  const i=suffix||/^(?:m|ngc|ic|ugc)\d/.test(q)?5:1;
  const found=sourceLookup(i,key);
  return found===undefined?[]:[].concat(found).map(n=>sourceObject(i,n)).filter(Boolean);
}
function galaxyType(code){
  const t=parseInt(code,10);
  if(t>=1&&t<=9||t===20)return 'Spiral';
  if(t>=-7&&t<=-5)return 'Elliptical';
  if(t===-4)return 'E/S0';
  if(t>=-3&&t<=0)return 'Lenticular';
  if([10,11,16].includes(t))return 'Irregular';
  if(t===-9)return 'Active nucleus';
  return 'Unclassified';
}
function sourceObject(index,row){
  const stars=index===1,data=stars?window.STARS:window.GALAXIES;
  const record=surveyRows(index)?.[row];
  if(!data||!record)return;
  const id=sourceKey(index,record);
  if(sourceCache.has(id))return sourceCache.get(id);
  const j=(stars?5:3)*row;
  const o={id,row,ra:data[j],dec:data[j+1],ly:data[j+2]*(stars?1:1e6)};
  if(stars){
    const [number,hip,spectrum,proper,missing]=record.split('|');
    const identity=hip?'HIP '+hip:'HYG '+number;
    Object.assign(o,{survey:'HYG',stage:1,kind:'Star',number,hip,spectrum,identity,
      name:proper||identity,en:'HYG v4 · '+(proper?identity:spectrum||'Catalog star'),
      magnitude:data[j+3],bv:missing?null:data[j+4],
      desc:'The position and brightness come from the HYG catalog. The close view enlarges the star and simulates its surface.'});
  }else{
    const [suffix,v,code,r,a,alt]=record.split('|');
    const morph=galaxyType(code),identity='2MASS J'+suffix;
    const axis=10**Number(a);
    Object.assign(o,{survey:'2MRS',stage:o.ly<1e8?4:5,kind:'Galaxy',identity,
      name:alt||'J'+suffix,en:'2MRS · '+morph,velocity:Number(v),morph,code,
      ratio:r?Number(r):null,axis,extent:o.ly*Math.tan(axis*RAD/3600),
      desc:'The 2MASS Redshift Survey gives the sky position and radial velocity. Distance uses a first-order Hubble estimate, which can be affected by local motions.'});
  }
  if(sourceCache.size>=64){
    for(const [key,obj] of sourceCache)if(obj!==selected&&obj!==focus){sourceCache.delete(key);break}
  }
  sourceCache.set(id,o);
  return o;
}
// The source table reports b/a, not a position angle. Choose a stable
// angle in its tangent plane. For spirals only, use a thin disk whose
// inclination reproduces b/a when looking along the catalog sightline.
function sourceAxes(o){
  if(o.axes)return o.axes;
  const back=mul(sky(o.ra,o.dec),-1),east=sky(o.ra+90,0);
  const angle=rng(o.row+2767)()*TAU,ratio=o.ratio??1;
  const major=add(mul(east,cos(angle)),cross(back,east),sin(angle));
  const minor=cross(back,major);
  const normal=add(mul(back,ratio),minor,sqrt(1-ratio*ratio));
  return o.axes={major,minor,back,normal};
}
function sourcePose(o){
  const {back}=sourceAxes(o);
  return {yaw:Math.atan2(back[0],back[2])-1.38,pitch:Math.asin(back[1])-.43,orbit:0};
}
function sourceDetails(o){
  const star=o.survey==='HYG';
  const measured=star?m31Row('HYG v4.0',o.number)+(o.hip?m31Row('Hipparcos','HIP '+o.hip):'')+
    (o.spectrum?m31Row('Spectral type',o.spectrum):'')+m31Row('Visual magnitude',o.magnitude.toFixed(2))+
    m31Row('B−V color index',o.bv??'Unavailable'):
    m31Row('2MASS',o.identity.slice(6))+m31Row('Radial velocity',o.velocity.toLocaleString('en-US')+' km/s')+
    m31Row('Morphology',o.morph+' · '+o.code)+m31Row('K20 semimajor axis',o.axis.toFixed(1)+'″')+
    (o.ratio?m31Row('Projected b/a',o.ratio):'');
  const note=star?(o.bv===null?'A neutral color stands in for missing B−V.':'The display tint follows the B−V color index.'):
    (o.morph==='Unclassified'?'Only a light envelope is shown. No spiral structure is assumed.':
      'The model follows a broad catalog class. Orientation, color and internal details are illustrative.');
  const link=star?'https://github.com/astronexus/HYG-Database/tree/main/hyg':'https://heasarc.gsfc.nasa.gov/W3Browse/all/twomassrsc.html';
  return '<section>'+m31Row('RA · J2000',o.ra+'°')+m31Row('Dec · J2000',o.dec+'°')+
    measured+'<p>'+m31Tag('sim','Simulated')+' · '+note+'</p>'+
    '<a class="survey-link" rel="noopener noreferrer" target="_blank" href="'+link+'">'+o.survey+' catalog ↗</a></section>';
}
function setSurveyLayer(index,c,buffer,opacity){
  const rows=surveyOffsets.get(index);
  surveyLayer=opacity>.01&&buffer&&rows&&surveyRows(index)?{index,c,buffer,opacity,rows}:null;
}
// Project from the very same Float32 positions, view basis, depth cut
// and opacity as the particle renderer. No per-frame picking texture.
function surveyPick(x,y,tolerance=mobile()?6.5:1.75){
  if(!surveyLayer||!Number.isFinite(x+y)||immersive||journey.active||m31.active||visitHost()||focus&&detailPower()>1.7)return null;
  const {index,c,buffer:b,opacity,rows}=surveyLayer;
  const {back,right,up,eye,ratio,focal,cx,cy}=c;
  let nearest=Infinity,found=-1;
  for(let n=0;n<rows.length;n++){
    const k=rows[n];
    const a=b[k]*ratio-eye[0],d=b[k+1]*ratio-eye[1],e=b[k+2]*ratio-eye[2];
    const z=-a*back[0]-d*back[1]-e*back[2];
    if(z<=.035||z>=15)continue;
    const scale=focal/z;
    const dx=cx+scale*(a*right[0]+d*right[1]+e*right[2])-x;
    if(abs(dx)>10)continue;
    const dy=cy-scale*(a*up[0]+d*up[1]+e*up[2])-y;
    const sq=dx*dx+dy*dy;
    if(sq>=nearest||sq>max(tolerance,min(4,.55*b[k+7]*clamp(sqrt(3.1/z),.68,2)))**2)continue;
    const gain=b[k+6]*opacity*smooth((15-z)/10)*smooth((z-.035)/.175)*clamp(3.1/z,.32,1.8);
    if(gain<.014)continue;
    found=n;nearest=sq;
  }
  return found<0?null:sourceObject(index,found);
}
function surveyHover(o){
  if(!o?.survey||!surveyLayer||o===selected||o===focus)return null;
  const p=surveyLayer.c.projectWorld(worldPosition(o));
  return p.z>.035&&p.z<15?p:null;
}

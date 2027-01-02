'use strict';
// The HiRISE mosaic uses the Mars 2000 cartographic sphere. Work in
// meters in the tangent frame, retaining angular positions for links.
const marsDatum=3396190,jezeroMeter=marsDatum*RAD;
function groundFrame(lat,lon,radius){
  return {...moonFrame(lat,lon),radius};
}
function surfacePosition(p,x,z){
  const scale=moonRadius/p.radius;
  const q=moonFrom(p,x*scale,z*scale);
  return q===p?p:{...q,radius:p.radius};
}
function surfaceXZ(p,q){
  const [x,z]=moonLocal(p,q.n?q:moonFrame(q.lat,q.lon));
  const scale=p.radius/moonRadius;
  return [x*scale,z*scale];
}
function jezeroPixel(point){
  return {x:point.lon*jezeroMeter-4577366,z:1106618-point.lat*jezeroMeter};
}
const marsWindows=[
  {id:'jezero',west:75.4453125,north:19.9453125,w:512,h:384},
  {id:'olympus',west:223,north:20.90625,w:768,h:640},
  {id:'marineris',west:297.796875,north:-11.734375,w:768,h:512},
  {id:'hellas',west:68,north:-41.40625,w:512,h:320}
];
// These wider windows fill in the slopes around the landing regions.
const marsDistricts=[
  {id:'mola32-jezero',ppd:32,col:2126,row:2001,w:704,h:576},
  {id:'mola32-olympus',ppd:32,col:6784,row:2003,w:896,h:576},
  {id:'mola32-marineris',ppd:32,col:9145,row:3031,w:960,h:576},
  {id:'mola32-hellas',ppd:32,col:1872,row:3957,w:736,h:576}
];
function marsDistrict(q,padding=0){
  const x=(q.lon%360+360)%360*32,y=(90-q.lat)*32;
  return marsDistricts.find(t=>min(x-t.col,t.col+t.w-x,y-t.row,t.row+t.h-y)>=-padding)||null;
}
function marsWindow({lat,lon}){
  const x=(lon%360+360)%360;
  for(const r of marsWindows){
    if(x>=r.west&&x<r.west+r.w/128&&lat<=r.north&&lat>r.north-r.h/128)return r;
  }
  return null;
}

const jezeroBasin={id:'basin',w:1152,h:512,left:2048,top:8192,step:16};
const jezeroTiles=[
  [13024,12832],
  [13024,13792],
  [12064,13792],
  [13984,11872],
  [13024,11872],
  [12064,11872],
  [11104,11872],
  [10144,11872],
  [10144,12832],
  [10144,10912],
  [9184,10912],
  [8224,10912],
  [7264,10912],
  [7264,9952],
  [12064,12832],
  [11104,12832],
  [6304,9952],
  [5344,9952],
  [6304,8992]
].map(([left,top],id)=>({id,left,top,step:1,w:1024,h:1024}));
function jezeroWindow({x,z}){
  // Each 960 m cell owns the center of its grid. The 32 m margins
  // overlap the next cell to blend across tile boundaries.
  return jezeroTiles.find(t=>x>=t.left+32&&x<t.left+992&&z>=t.top+32&&z<t.top+992)||null;
}
function jezeroSample(tile,field,x,z,backup){
  const h=readSurfaceGrid(field,tile.w,tile.h,(x-tile.left)/tile.step,(z-tile.top)/tile.step,backup);
  return h===null?null:-2400+h*.05;
}

// Cut the global 8 px/degree field into 45° windows. The polar
// bands contain all longitudes. Longitudes wrap across column zero.
const marsPreview={id:'mola1-world',w:360,h:180,ppd:1};
const marsSwaths=Array.from({length:32},(_,i)=>({
  id:'mola8-'+i,col:i%8*360-12,row:floor(i/8)*360-12,w:384,h:384,ppd:8
}));
for(const cap of ['north','south'])marsSwaths.push({id:'mola8-'+cap,cap,col:-1,
  row:cap==='north'?0:1384,w:2882,h:56,ppd:8});
function marsSwath(p){
  if(abs(p.lat)>=84)return marsSwaths[p.lat>0?32:33];
  const col=floor(((p.lon%360+360)%360)/45)%8;
  return marsSwaths[floor((90-p.lat)/45)*8+col];
}
function marsMargin(r,p){
  const u=((p.lon%360+360)%360-r.west)*128,v=(r.north-p.lat)*128;
  return min(v,r.h-v,min(u,r.w-u)*cos(p.lat*RAD));
}
function marsSlice(tile,heights,lon,lat,preview){
  let u=lon*8-tile.col;
  const v=clamp((90-lat)*8,.5,molaHeight-.5)-tile.row;
  if(u>tile.w)u-=molaWidth;
  if(u<0)u+=molaWidth;
  const h=readSurfaceGrid(heights,tile.w,tile.h,u,v);
  if(h==null)return null;
  const dx=tile.cap?12:min(u,tile.w-u);
  const edge=tile.cap==='north'?tile.h-v:tile.cap==='south'?v:min(dx,v,tile.h-v);
  return edge>=7||preview==null?h:lerp(preview,h,smooth(edge/7));
}

'use strict';
// A spherical Moon in meters. Longitude increases eastward from +Z.
// The tangent directions match the east, up, south axes of the site grids.
const moonRadius=1737400;
function moonFrame(lat,lon){
  const a=lat*RAD,b=lon*RAD,la=sin(a),ca=cos(a),lo=sin(b),co=cos(b);
  return {lat,lon,n:[ca*lo,la,ca*co],e:[co,0,-lo],s:[la*lo,-ca,la*co]};
}
function moonAt(v){
  return moonFrame(Math.atan2(v[1],hypot(v[0],v[2]))/RAD,Math.atan2(v[0],v[2])/RAD);
}
function moonSite(i){const {lat,lon}=lunarSites[i];return moonFrame(lat,lon)}
function moonLocal(p,q){
  const u=dot(p.e,q.n),v=dot(p.s,q.n),m=hypot(u,v),z=dot(p.n,q.n);
  if(m<1e-15)return [z>0?0:moonRadius*PI,0];
  const k=moonRadius*Math.atan2(m,z)/m;
  return [u*k,v*k];
}
function moonFrom(p,x,z){
  const d=hypot(x,z);
  if(!d)return p;
  const k=sin(d/moonRadius)/d;
  return moonAt(add(add(mul(p.n,cos(d/moonRadius)),p.e,x*k),p.s,z*k));
}
function moonLeg(p,q){
  const [x,z]=moonLocal(p,q),length=hypot(x,z),angle=length/moonRadius;
  const bearing=length?Math.atan2(x,-z):0;
  const tangent=add(mul(p.e,sin(bearing)),p.s,-cos(bearing));
  return {p,q,length,angle,bearing,tangent};
}
function moonAlong(leg,f){
  if(f<=0)return leg.p;
  if(f>=1)return leg.q;
  const a=leg.angle*f;
  return moonAt(add(mul(leg.p.n,cos(a)),leg.tangent,sin(a)));
}
function moonCourse(leg,f,center){
  const a=leg.angle*f,dir=add(mul(leg.tangent,cos(a)),leg.p.n,-sin(a));
  return Math.atan2(dot(center.e,dir),-dot(center.s,dir));
}
// Transport the observer's heading with the motion. Holding forward thus
// follows a great circle, including across the 180° meridian or a pole.
function moonAdvance(p,yaw,right,forward){
  const angle=hypot(right,forward)/moonRadius;
  if(!angle)return {point:p,yaw};
  const offset=Math.atan2(right,forward),bearing=yaw+offset;
  const tangent=add(mul(p.e,sin(bearing)),p.s,-cos(bearing));
  const point=moonAt(add(mul(p.n,cos(angle)),tangent,sin(angle)));
  return {point,yaw:shortAngle(moonCourse({p,tangent,angle},1,point)-offset)};
}
function moonGroundVector(s,v){
  const t=s.world?.twist;
  if(!t)return v;
  const a=cos(t),b=sin(t);
  return [v[0]*a+v[2]*b,v[1],v[2]*a-v[0]*b];
}
function moonGroundYaw(s){return s.yaw-(s.world?.twist||0)}
function moonRange(m){
  return m<1000?round(m)+' m':m<100000?(m/1000).toFixed(1)+' km':round(m/1000).toLocaleString('en-US')+' km';
}

const moonField={tiles:[],ready:0};
function readMoonTile(data,stride=4){
  const n=1440,count=n*n;
  if(data.length!==2*count*stride)throw Error('Incomplete LOLA tile');
  const heights=new Int16Array(count);
  for(let y=0,k=0;y<n;y++){
    let value=0;
    for(let x=0;x<n;x++,k++){
      const delta=data[k*stride]|data[(count+k)*stride]<<8;
      value+=(delta<<16)>>16;
      if(value < -24000 || value>24000)throw Error('Bad lunar elevation');
      heights[k]=value;
    }
  }
  return heights;
}
function mergeMoonTiles(tiles){
  const n=1440,g=new Int16Array(8*n*n);
  for(let i=0;i<8;i++)for(let j=0;j<n;j++)
    g.set(tiles[i].subarray(j*n,j*n+n),((i>>2)*n+j)*4*n+(i%4)*n);
  return g;
}
function moonElevation(lat,lon){
  const g=moonField.grid,w=5760,h=2880;
  if(!g)return NaN;
  const u=(lon+180)*16-.5,v=(90-lat)*16-.5;
  const i=floor(u),j=clamp(floor(v),0,h-2),k=(i%w+w)%w,r=(k+1)%w;
  const a=j*w+k,b=j*w+r;
  const elevation=lerp(lerp(g[a],g[b],u-i),lerp(g[a+w],g[b+w],u-i),clamp(v-j))*.5;
  // The file is pixel-centered. Collapse the final half row to one
  // pole height so the value is independent of longitude at each pole.
  if(v<0||v>h-1){
    if(moonField.poleGrid!==g){
      let north=0,south=0;
      for(let t=0;t<w;t++){north+=g[t];south+=g[g.length-w+t]}
      Object.assign(moonField,{poleGrid:g,north:north/(2*w),south:south/(2*w)});
    }
    return v<0?lerp(elevation,moonField.north,clamp(-2*v)):lerp(elevation,moonField.south,clamp((v+1-h)*2));
  }
  return elevation;
}
function loadMoonTile(i){
  return new Promise((resolve,reject)=>{
    const img=$('#moon-grid-'+i),url=img?.dataset?.map;
    const done=()=>{img.onload=img.onerror=null;img.removeAttribute('src')};
    if(!url){reject();return}
    img.onerror=()=>{done();reject()};
    img.onload=()=>{
      try{
        if(img.naturalWidth!==1440||img.naturalHeight!==2880)throw Error('Bad LOLA tile');
        const cv=document.createElement('canvas');
        cv.width=1440;cv.height=2880;
        const ctx=cv.getContext('2d');
        ctx.drawImage(img,0,0);
        moonField.tiles[i]=readMoonTile(ctx.getImageData(0,0,1440,2880).data);
        cv.width=cv.height=1;
        moonField.ready++;dirty=true;resolve();
      }catch(error){reject(error)}
      finally{done()}
    };
    img.decoding='async';img.src=url;
  });
}
function loadLunarSurvey(site){
  if(readWalkGrid(site))return Promise.resolve();
  const url=$('script[data-terrain*="/walk/'+site.id+'.js"]')?.dataset?.terrain;
  return new Promise((resolve,reject)=>{
    if(!url){reject();return}
    const tag=document.createElement('script');
    tag.onload=tag.onerror=()=>{tag.remove();if(readWalkGrid(site))resolve();else reject()};
    tag.src=url;document.head.append(tag);
  });
}
function prepareMoonField(){
  if(moonField.grid)return Promise.resolve(true);
  if(moonField.loading)return moonField.loading;
  loadLunarMaps();
  moonField.failed=false;
  const group=async parity=>{
    for(let i=parity;i<8;i+=2)if(!moonField.tiles[i])await loadMoonTile(i);
  };
  const work=[group(0),group(1),...lunarSites.map(loadLunarSurvey)];
  moonField.loading=Promise.allSettled(work).then(results=>{
    const ready=results.every(r=>r.status==='fulfilled');
    if(ready){moonField.grid=mergeMoonTiles(moonField.tiles);moonField.tiles=[]}
    moonField.failed=!ready;
    moonField.loading=null;dirty=true;return ready;
  });
  return moonField.loading;
}

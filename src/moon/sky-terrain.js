'use strict';
const riseAssets={height:null,albedo:null,image:null,orbit:null,crisium:null,pending:{}};
function skyElevation(lat,lon){
  const orbit=lon>80;
  const data=orbit?riseAssets.orbit||riseAssets.preview?.orbit:riseAssets.crisium;
  if(moonField.grid&&(!data||!orbit||!visit.walk?.reel?.rise))return moonElevation(lat,lon);
  if(!data)return NaN;
  const size=orbit?(riseAssets.orbit?1152:288):192,scale=orbit?size/72:16;
  const x=(lon-(orbit?80:56))*scale-.5,y=((orbit?21:25)-lat)*scale-.5;
  return .5*walkCell(data,size,x,y);
}
function decodeRisePreview(bytes,stride=4){
  if(bytes.length!==896*1089*stride)throw Error('Unexpected Earthrise preview size');
  const end=896*384*2*stride,strip=end+288*288*2*stride;
  const height=decodeRiseHeight(bytes.subarray(0,end),stride,896,384);
  const orbit=decodeRiseHeight(bytes.subarray(end,strip),stride,288,288,12000);
  const albedo=new Uint8Array(532*228);
  for(let i=0;i<albedo.length;i++)albedo[i]=bytes[strip+i*stride];
  return {height,orbit,albedo};
}
function decodeRiseHeight(bytes,stride=4,w=3584,h=1536,range=0){
  const n=w*h;
  if(bytes.length!==n*2*stride)throw Error('Unexpected SLDEM grid size');
  const out=new Int16Array(n);
  for(let j=0,k=0;j<h;j++){
    let value=0;
    for(let i=0;i<w;i++,k++){
      const d=bytes[k*stride]|bytes[(k+n)*stride]<<8;
      value+=(d<<16)>>16;
      const meters=value+(j?out[k-w]/2:0);
      if(meters< -(range||5887)||meters>(range||6077))throw Error('Invalid lunar elevation');
      out[k]=2*meters;
    }
  }
  return out;
}
function riseWeight(lat,lon){
  return smooth(min(lon-84,112-lon,-5-lat,17+lat));
}
function riseDetail(s){
  if(!riseAssets.height&&!riseAssets.preview)return 0;
  if(s.reel?.rise)return 1;
  if(s.epoch?.name!=='as8'||!s.flight)return 0;
  const {lat,lon}=s.world.point;
  const across=min(52-abs(lon-98),41-abs(lat+11));
  return smooth(across/14)*smooth((s.flight.height-12000)/25000);
}
function riseElevation(lat,lon){
  const g=riseAssets.height||riseAssets.preview?.height;
  const w=g?riseWeight(lat,lon):0;
  if(!w)return skyElevation(lat,lon);
  const scale=riseAssets.height?128:32,cols=28*scale,rows=12*scale;
  const u=clamp((lon-84)*scale-.5,0,cols-1),v=clamp((-lat-5)*scale-.5,0,rows-1);
  const i=min(floor(u),cols-2),j=min(floor(v),rows-2),k=i+j*cols;
  const y=.5*lerp(lerp(g[k],g[k+1],u-i),lerp(g[k+cols],g[k+cols+1],u-i),v-j);
  return w===1?y:lerp(skyElevation(lat,lon),y,w);
}
function riseReflectance(lat,lon){
  const data=riseAssets.albedo||riseAssets.preview?.albedo;
  if(!data||lat>=-5||lat<=-17||lon<=84||lon>=112)return null;
  const scale=riseAssets.albedo?76:19,cols=28*scale,rows=12*scale;
  const u=clamp((lon-84)*scale-.5,0,cols-1),v=clamp((-lat-5)*scale-.5,0,rows-1);
  const i=min(floor(u),cols-2),j=min(floor(v),rows-2),k=i+j*cols;
  return lerp(lerp(data[k],data[k+1],u-i),lerp(data[k+cols],data[k+cols+1],u-i),v-j)/2550;
}
function loadRiseAssets(ids=['image','height','albedo','orbit']){
  function load(id){
    if(riseAssets.pending[id])return riseAssets.pending[id];
    return riseAssets.pending[id]=new Promise(resolve=>{
      const image=$('#rise-'+id);
      if(riseAssets[id]||!image?.dataset?.map){resolve();return}
      const done=()=>{
        image.onload=image.onerror=null;
        if(id!=='image'||!riseAssets[id])image.removeAttribute('src');
        dirty=true;resolve();
      };
      image.onerror=done;
      image.onload=()=>{
        try{
          if(id==='image'){
            if(image.naturalWidth===1920&&image.naturalHeight===1920)riseAssets.image=image;
          }else{
            const [w,h]={preview:[896,1089],height:[3584,3072],albedo:[2128,912],orbit:[1152,2304],crisium:[192,384]}[id];
            if(image.naturalWidth!==w||image.naturalHeight!==h)throw Error('Invalid regional field');
            const bytes=moonImageChannel(image);
            if(id==='preview')riseAssets.preview=decodeRisePreview(bytes,1);
            else if(id==='height')riseAssets.height=decodeRiseHeight(bytes,1);
            else if(id==='orbit'||id==='crisium'){
              riseAssets[id]=readMoonTile(bytes,1,w);stitchSkyWindows();
            }else riseAssets.albedo=bytes;
          }
        }catch{riseAssets[id]=null}
        done();
      };
      image.decoding='async';image.src=image.dataset.map;
    }).finally(()=>{delete riseAssets.pending[id]});
  }
  return Promise.all(ids.map(load));
}
// Keep the cells under the telephoto lens dense. The remaining spokes
// close the sphere around the observer for panning and wide shots.
function riseSectorGrid(){
  const spokes=416,rings=408;
  const vertices=new Float32Array(3*(rings+1)*spokes),indices=new Uint32Array(6*rings*spokes);
  for(let i=0,j=0;i<=rings;i++)for(let a=0;a<spokes;a++){
    const k=i*spokes+a,l=i*spokes+(a+1)%spokes,t=a*2/spokes-1;
    const angle=.335*t+(PI-.335)*t**11;
    vertices[3*k]=sin(angle);vertices[3*k+1]=-cos(angle);
    const f=i/rings;
    vertices[3*k+2]=f*(1.42-.42*f);
    if(i===rings)continue;
    indices[j++]=k;indices[j++]=l;indices[j++]=l+spokes;
    indices[j++]=l+spokes;indices[j++]=k+spokes;indices[j++]=k;
  }
  return {vertices,indices};
}
// The software telephoto view sweeps concentric strips away from the
// observer. Each screen column keeps its nearest visible ridge, so
// an irregular summit can cover a part of Earth or a more distant rim.
function riseStripPixels(s,c,w,h){
  const image=new Uint8ClampedArray(w*h*4);
  const f=c.focal*w/c.w,st=c.forward[1],ct=sqrt(1-st*st);
  const R=moonRadius,orbit=R+s.flight.height+1.66+skyElevation(s.world.point.lat,s.world.point.lon);
  const bottom=s.tilt-Math.atan(.5*h/f);
  const dip=Math.acos(R/orbit);
  if(bottom>-dip+.035)return image;
  const p=s.world.point,dir=add(mul(p.e,sin(s.yaw)),p.s,-cos(s.yaw));
  const right=add(mul(p.e,cos(s.yaw)),p.s,sin(s.yaw));
  const S=moonGlobalSun(s),ny=p.n[1];
  const lo=max(.044,Math.asin(clamp(orbit/(R+6100)*cos(bottom)))-PI/2-bottom-.008);
  const hi=dip+.088;
  const steps=moonInMotion(s)?166:386,cols=moonInMotion(s)?228:min(816,w);
  const arc=min(1.29,.028+Math.atan(.53*w/f*ct)+Math.asin(clamp(-st*.56*w/f)));
  const bx=new Float64Array(cols+1),by=new Float64Array(cols+1),bz=new Float64Array(cols+1);
  const cs=new Float64Array(cols+1),sn=new Float64Array(cols+1);
  for(let i=0;i<=cols;i++){
    const u=arc*(2*i/cols-1),a=cs[i]=cos(u),b=sn[i]=sin(u);
    bx[i]=dir[0]*a+right[0]*b;by[i]=dir[1]*a+right[1]*b;bz[i]=dir[2]*a+right[2]*b;
  }
  // Store the same precision used to round row boundaries. A float32
  // rounded down to an integer would skip the seam between two strips.
  const edge=new Float64Array(w).fill(h+12),light=new Float32Array(w);
  const grid=riseAssets.height||riseAssets.preview?.height;
  const scale=riseAssets.height?128:32,colsDEM=28*scale;
  for(let j=0;j<=steps;j++){
    const a=lerp(lo,hi,j/steps),ca=cos(a),sa=sin(a);
    let px=0,py=0,pl=0;
    for(let i=0;i<=cols;i++){
      const x=p.n[0]*ca+bx[i]*sa,y=ny*ca+by[i]*sa,z=p.n[2]*ca+bz[i]*sa;
      const lon=Math.atan2(x,z)/RAD,lat=Math.asin(y)/RAD;
      const radius=R+riseElevation(lat,lon);
      const dy=radius*ca-orbit,forward=radius*sa*cs[i],depth=dy*st+forward*ct;
      const u=.5*w+f*radius*sa*sn[i]/depth-.5,v=.5*h-f*(dy*ct-forward*st)/depth-.5;
      const local=riseWeight(lat,lon),step=lerp(1/16,1/scale,local)*.74;
      let dx,dz;
      if(local===1){
        const a=(lon-84)*scale-.5,b=(-lat-5)*scale-.5;
        const u=floor(a),v=floor(b),k=u+v*colsDEM;
        const t=grid[k],l=grid[k+1],m=grid[k+colsDEM],n=grid[k+colsDEM+1];
        dx=.74*lerp(l-t,n-m,b-v);dz=.74*lerp(m-t,n-l,a-u);
      }else{
        dx=riseElevation(lat,lon+step)-riseElevation(lat,lon-step);
        dz=riseElevation(lat-step,lon)-riseElevation(lat+step,lon);
      }
      const cLat=sqrt(1-y*y);
      const slope=(dx*(z*S[0]-x*S[2])/(cLat*cLat)+dz*((x*S[0]+z*S[2])*y/cLat-cLat*S[1]))/(60646*step);
      const L=max(0,x*S[0]+y*S[1]+z*S[2]-slope);
      const band=riseReflectance(lat,lon);
      const tone=band?lerp(1,(band/.0363)**.72,local):1;
      const value=9+173*tone*max(.056,.095+.87*sqrt(L)-1.3*clamp(slope,-.54,.54));
      const lum=value<204?value:204+51*(1-exp(-(value-204)/51));
      if(i&&px<w&&u>0){
        const end=min(w,Math.ceil(u));
        for(let m=max(0,Math.ceil(px));m<end;m++){
          const q=(m-px)/(u-px),top=lerp(py,v,q),l=lerp(pl,lum,q),old=edge[m];
          if(top>old)continue;
          const endRow=min(h,Math.ceil(old));
          for(let row=max(0,Math.ceil(top));row<endRow;row++){
            const k=(row*w+m)*4,shade=lerp(l,light[m],(row-top)/max(.001,old-top));
            image[k]=shade*1.012;image[k+1]=shade;image[k+2]=shade*.993;image[k+3]=255;
          }
          edge[m]=top;light[m]=l;
        }
      }
      px=u;py=v;pl=lum;
    }
  }
  return image;
}

// An observer's outer terrain ring is a 98 km half-square. Its diagonal,
// a possible tangent-frame shift and a bilinear sample fit within 5.5°.
// Load just the intersecting regions. A complete overview alone does not
// supply the native heights required to move an eclipse observer.
function eclipseArea(point){
  const {near,distance}=moonNearest(point);
  if(distance<moonSiteFrame)return {site:lunarSites[near],tiles:[]};
  return {tiles:moonBorderSectors(point,5.5)};
}
function readyEclipseArea(area){
  if(area.site)return !!readWalkGrid(area.site);
  const stream=moonStreaming();
  return stream?area.tiles.every(i=>stream.native.has(i)):!!moonField.grid||area.tiles.every(i=>!!moonField.tiles[i]);
}
async function loadEclipseArea(area){
  if(readyEclipseArea(area))return true;
  if(area.site){
    try{await loadLunarSurvey(area.site)}catch{return false}
  }else{
    const queue=area.tiles.slice();
    const next=async()=>{
      while(queue.length){
        const i=queue.shift();
        if(moonStreaming()){
          if(!await streamMoonTile(i))return;
        }else await requestLolaTile(i);
      }
    };
    await Promise.allSettled([next(),next()]);
  }
  return readyEclipseArea(area);
}
function eclipseSiteHeight(area,p){
  if(!area.site)return 1.66+eclipseElevation(p.lat,p.lon);
  const [x,z]=moonLocal(moonFrame(area.site.lat,area.site.lon),p);
  const height=walkHeight(readWalkGrid(area.site),x,z);
  if(Number.isFinite(height))return height+1.66;
  // Between a stereo survey and the neighboring frame, use the regional
  // reference level for the camera until the full globe is available.
  return (moonField.grid?moonElevation(p.lat,p.lon):readWalkGrid(area.site).base)+1.66;
}
function eclipseElevation(lat,lon){
  if(moonField.grid)return moonElevation(lat,lon);
  const tiles=moonField.tiles,n=lolaSide,w=n*lolaAcross,h=n*lolaDown;
  const sample=(x,y)=>tiles[floor(y/n)*lolaAcross+floor(x/n)]?.[y%n*n+x%n];
  const u=(lon+180)*16-.5,v=(90-lat)*16-.5;
  const i=floor(u),j=clamp(floor(v),0,h-2),k=(i%w+w)%w,r=(k+1)%w;
  const top=lerp(sample(k,j),sample(r,j),u-i);
  const bottom=lerp(sample(k,j+1),sample(r,j+1),u-i);
  const height=.5*lerp(top,bottom,clamp(v-j));
  if(v>=0&&v<=h-1)return height;
  const row=v<0?0:h-1,tag=v<0?'north':'south';
  if(!Number.isFinite(tiles[tag])){
    let sum=0;
    for(let x=0;x<w;x++)sum+=sample(x,row);
    tiles[tag]=sum/(2*w);
  }
  return lerp(height,tiles[tag],clamp(v<0?-2*v:2*(v+1-h)));
}

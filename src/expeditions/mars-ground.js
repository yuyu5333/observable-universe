'use strict';
// Use the areoid for absolute heights and a camera-local tangent plane
// for rendering. Traverse coordinates are planetocentric, east positive.
function marsGlobal(field,lon,lat,ppd=8){
  const w=360*ppd,h=180*ppd;
  const x=lon*ppd-.5,y=clamp((90-lat)*ppd-.5,0,h-1);
  const i=floor(x),j=min(h-2,floor(y));
  const a=(i+w)%w,b=(a+1)%w,k=j*w;
  return lerp(lerp(field[k+a],field[k+b],x-i),lerp(field[k+a+w],field[k+b+w],x-i),y-j);
}
function marsGround(origin,approach=null){
  const global=marsMaps.topography.heights;
  const swath=marsSwath(origin),section=surfaceRegions.get(swath.id);
  const chart=surfaceRegions.get(marsPreview.id);
  const region=marsWindow(origin),district=marsDistrict(origin);
  const site=region||marsWindows.find(t=>marsMargin(t,origin)>-238);
  const surroundings=district||marsDistrict(origin,52);
  const medium=surroundings&&surfaceRegions.get(surroundings.id);
  const full=site&&surfaceRegions.get(surfaceFile(site));
  const chartBasin=region===marsWindows[0]&&surfaceRegions.get('jezero-basin');
  if(region!==marsWindows[0]||full&&chartBasin&&(!approach?.fine||surfaceRegions.has('jezero-0')))approach=null;
  const coarse=full||approach?.coarse;
  const basin=chartBasin||approach?.basin;
  const tiles=region===marsWindows[0]?jezeroTiles.map(t=>({...t,data:surfaceRegions.get(surfaceFile(t))})).filter(t=>t.data):[];
  if(approach?.fine&&!surfaceRegions.has('jezero-0')){
    tiles.unshift({...jezeroTiles[0],data:approach.fine,backup:approach.inner});
  }
  const lon0=origin.lon*RAD,lat0=origin.lat*RAD,ct=cos(lat0),st=sin(lat0);
  let fallback=0;
  function sample(x,z,record){
    // Inverse azimuthal equidistant projection. Keeping the exact
    // transform matters at meter scale and while crossing a pole.
    const r=sqrt(x*x+z*z),a=r/marsDatum,b=r?sin(a)/r:0,c=cos(a);
    const lat=Math.asin(clamp(st*c-ct*z*b,-1,1))/RAD;
    let lon=(lon0+Math.atan2(x*b,ct*c+st*z*b))/RAD;
    lon-=360*floor(lon/360);
    let h=fallback,res=0;
    if(global){h=marsGlobal(global,lon,lat);res=7409}
    else if(section||chart){
      const preview=chart?marsGlobal(chart,lon,lat,1):null;
      const value=section?marsSlice(swath,section,lon,lat,preview):null;
      if(value!=null){h=value;res=7409}
      else if(preview!=null){h=preview;res=59275}
    }
    if(medium){
      const u=lon*32-surroundings.col,v=(90-lat)*32-surroundings.row;
      const area=readSurfaceGrid(medium,surroundings.w,surroundings.h,u,v);
      if(area!=null){
        const weight=res?smooth(min(u,v,surroundings.w-u,surroundings.h-v)/17):1;
        h=lerp(h,area,weight);
        if(weight>.5)res=1852;
      }
    }
    if(coarse){
      const u=(lon-site.west)*128,v=(site.north-lat)*128;
      // A fast departure may briefly need the sparse regular grid.
      // Only exact samples may contribute to the scientific readout.
      const area=readSurfaceGrid(coarse,site.w,site.h,u,v,!record&&approach?.far);
      if(area!=null){
        const weight=res?smooth(min(u,v,site.w-u,site.h-v)/9):1;
        h=lerp(h,area,weight);
        if(weight>.5)res=463;
      }
    }
    if(basin||tiles.length){
      const u=lon*jezeroMeter-4577366,v=1106618-lat*jezeroMeter;
      if(basin){
        const area=jezeroSample(jezeroBasin,basin,u,v,!record&&approach?.near);
        if(area!=null){
          const weight=smooth(min(u-2048,v-8192,20480-u,16384-v)/328);
          h=lerp(h,area,weight);if(weight>.5)res=16;
        }
      }
      for(const t of tiles){
        const edge=min(u-t.left,v-t.top,t.left+1024-u,t.top+1024-v);
        if(edge<=0)continue;
        const area=jezeroSample(t,t.data,u,v,!record&&t.backup);
        if(area==null)continue;
        const weight=smooth(edge/32);
        h=lerp(h,area,weight);if(weight>.5)res=1;
        if(weight===1)break;
      }
    }
    if(record)return {elevation:res?h:null,spacing:res,lat,lon};
    return h;
  }
  const survey=(x,z)=>sample(x,z,true);
  const ref=survey(0,0).elevation??0;
  fallback=ref;
  function height(x,z,step){
    const h=sample(x,z,false);
    const t=(x*x+z*z)/(marsDatum*marsDatum),c=cos(sqrt(t));
    const curve=(marsDatum+h)*(1-c);
    // Pebbles and drifts below survey resolution are illustrative. Keep
    // this residual out of the elevation readout and off distant meshes.
    let fine=0;
    if(step<4){
      const k=1-t/6+t*t/120;
      const {n,e,s}=origin;
      const a=n[0]*marsDatum*c+(e[0]*x+s[0]*z)*k;
      const b=n[1]*marsDatum*c+(e[1]*x+s[1]*z)*k;
      const d=n[2]*marsDatum*c+(e[2]*x+s[2]*z)*k;
      fine=.042*walkNoise((a-d)*1.57,b*1.91)+.029*walkNoise((a+b)*.44,d*.56);
      fine+=.009*sin(8.4*a+13.7*b+6.19*d+3*walkNoise(d*.85,a*.65));
    }
    return h-ref-curve+fine;
  }
  return {origin,region,district,coarse,medium,basin:chartBasin,approach,tiles,global,swath,section,chart,ref,height,survey};
}

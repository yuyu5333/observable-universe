'use strict';
// The same elevation windows serve both the tangent mesh and the
// curved globe. Do not download the complete grid to make a short hop.
const flyMaps=new WeakMap();
function flightDetail(tile,field){
  if(!field)return null;
  const known=flyMaps.get(field);
  if(known)return known;
  const {w,h}=tile,ppd=tile.ppd||128;
  const a=ppd*360,b=ppd*180;
  const left=tile.col??tile.west*ppd,top=tile.row??(90-tile.north)*ppd;
  const span=[(left+.5*w)/a,(top+.5*h)/b,a/w,b/h];
  const map={data:marsSlopes(field,ppd,tile),w,h,span,tile};
  flyMaps.set(field,map);
  return map;
}
function localPassUV(map,u,v,xy){
  const [a,b,w,h]=map.span;
  const dx=u-a;
  const s=xy[0]=(dx-round(dx))*w+.5,t=xy[1]=(v-b)*h+.5;
  const edge=min(min(s,1-s)*map.w,min(t,1-t)*map.h);
  if(w>32)return smooth(min(s,1-s)*3.55)*smooth(min(t,1-t)*3.55);
  return smooth((edge-1)/30);
}
function flightFetch(s,tile){
  const id=surfaceFile(tile);
  const known=surfaceRegions.get(id);
  if(known)return flightDetail(tile,known);
  const p=s.planet;
  const old=p.passRequests??=new Set();
  if(old.has(id)||pendingSurfaceRegions.size>=2)return null;
  old.add(id);
  loadSurfaceTile(tile).then(()=>{
    old.delete(id);
    if(visit.walk===s)dirty=true;
  },()=>{});
  return null;
}
function flightWindows(s,c,pass){
  if(!pass.mars)return [];
  // Allow the first frame and a direct touchdown to use the local
  // packet before starting the much wider regional transfers.
  if(s.flight?.approach?.lock&&s.flight.time<.48&&s.ground.approach?.fine)return [];
  const {q}=pass;
  // Cover the sub-observer point and a point in the lower part of the
  // view. This keeps the current landing sharp while looking ahead.
  const ray=norm(add(c.forward,c.up,-.235*c.h/c.focal));
  const n=new Float64Array(4);
  const next=passHit(pass,...ray,n)?moonAt(n):q;
  const find=p=>marsWindows.find(t=>marsMargin(t,p)>-448);
  const area=find(q)||find(next);
  const near=marsSwath(q),far=marsSwath(next);
  const maps=[];
  if(!marsMaps.topography.field){
    maps[0]=flightFetch(s,near);
    if(near!==far)maps[1]=flightFetch(s,far);
  }
  const surroundings=marsDistrict(q)||marsDistrict(next);
  if(surroundings)maps[2]=flightFetch(s,surroundings);
  if(area)maps[3]=flightFetch(s,area);
  return maps;
}

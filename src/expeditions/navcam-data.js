'use strict';
// Site 3, drive 28. The local level axes are north, east, down.
// COSMOS uses east, up, south. Units in this view are meters.
const navOrigin=[.264098,1.87699,1.05183];
const navScale=12.9066/RAD,navFirst=57.2975*RAD,navLevel=158.469;
const navCols=928,navRows=288,navCells=navCols*navRows;
function navDecode(bytes){
  const grid=readMoonRegion(bytes,navCols,3*navRows,1);
  let seen=0;
  for(let k=0;k<navCells;k++){
    const x=grid[k],y=grid[k+navCells],z=grid[k+2*navCells];
    if(!x&&!y&&!z)continue;
    const a=y*.001-navOrigin[0],b=-z*.001-navOrigin[1],c=-x*.001-navOrigin[2];
    const d=a*a+b*b+c*c;
    if(d<1.799**2||d>16.001**2)throw Error('Invalid stereo coordinates');
    seen++;
  }
  if(seen!==167429)throw Error('Incomplete stereo field');
  return grid;
}
function navPoint(grid,k){
  if(!grid||!Number.isInteger(k)||k<0||k>=navCells)return null;
  const n=grid[k],e=grid[k+navCells],d=grid[k+navCells*2];
  return n||e||d?[e/1000,-d/1000,-n/1000]:null;
}
function navGap(a,b){return hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}
function navCell(k){return [k%navCols*3,floor(k/navCols)*3+120]}
function navPick(grid,[x,y]){
  const i=round(x/3),j=round((y-120)/3);
  if(i<0||i>=navCols||j<0||j>=navRows)return null;
  const k=j*navCols+i;
  return navPoint(grid,k)?k:null;
}
function navFrame(eye,yaw,tilt,zoom,w,h){
  const focal=max(w*.565,h*.836)*zoom;
  const forward=[sin(yaw)*cos(tilt),sin(tilt),-cos(yaw)*cos(tilt)];
  const right=[cos(yaw),0,sin(yaw)],up=cross(right,forward);
  return {eye,focal,w,h,forward,right,up,yaw,tilt};
}
function navPhotoRay(x,y){
  const a=navFirst+x/navScale,b=(navLevel-y)/navScale;
  return [sin(a)*cos(b),sin(b),-cos(a)*cos(b)];
}
function navRayCell([x,y,z]){
  const a=(Math.atan2(x,-z)+TAU)%TAU;
  return [(a-navFirst)*navScale,navLevel-Math.atan2(y,hypot(x,z))*navScale];
}
function navPixelRay(c,x,y){
  return add(add(c.forward,c.right,(x-c.w/2)/c.focal),c.up,(c.h/2-y)/c.focal);
}
function navProject(c,p,direction=false){
  const d=direction?p:add(p,c.eye,-1),depth=dot(d,c.forward),scale=c.focal/max(.001,depth);
  return {x:c.w*.5+scale*dot(d,c.right),y:c.h*.5-scale*dot(d,c.up),depth};
}
// Display values come from the same two radiance inputs as the
// stereo map. Never extend the angular footprint into the sky.
function navColors(preview,detail=null){
  const w=detail?2816:1408,h=detail?1024:512;
  const out=new Uint8ClampedArray(w*h*4),scale=detail?1:2;
  if(preview.length!==1408*768||detail&&detail.length!==w*h)throw Error('Incomplete Navcam bands');
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const v=detail?detail[i]:preview[i];
    if(!v)continue;
    const k=1408*(512+(y*scale>>2))+(x*scale>>2);
    const r=preview[k]-128,b=preview[k+704]-128,g=v-.25*(r+b);
    out[4*i]=g+r;out[4*i+1]=g;out[4*i+2]=g+b;out[4*i+3]=255;
  }
  return {data:out,w,h,scale};
}
const navFields=new Map(),navRequests=new Map();
function navRead(id){
  const path=$('#nav-'+id)?.dataset?.map;
  if(!path)return Promise.reject(Error('Navcam field unavailable'));
  if(navFields.has(id))return Promise.resolve(navFields.get(id));
  if(navRequests.has(id))return navRequests.get(id);
  const [w,h]=id==='points'?[1024,364]:id==='view'?[1408,768]:[2816,1024];
  const request=new Promise((resolve,reject)=>{
    const img=new Image();
    img.decoding='async';img.fetchPriority=id==='detail'?'low':'high';
    img.onload=()=>{
      try{
        if(img.naturalWidth!==w||img.naturalHeight!==h)throw Error('Invalid navigation data');
        const bytes=moonImageChannel(img);
        const data=id==='points'?navDecode(bytes):bytes;
        navFields.set(id,data);resolve(data);
      }catch(e){reject(e)}
    };
    img.onerror=()=>reject(Error('Navigation data unavailable'));
    img.src=path;
  }).finally(()=>navRequests.delete(id));
  navRequests.set(id,request);
  return request;
}
// Heights are signed above the archive site datum. Saturating the ends
// of the color ramp does not change the coordinates used by the ruler.
function navElevation(grid){
  const stops=[[38,30,98],[30,104,165],[35,197,187],[236,222,113],[255,111,54]];
  const rgb=new Uint8ClampedArray(navCells*4);
  for(let i=0;i<navCells;i++){
    const down=grid[2*navCells+i];
    if(!down&&!grid[i]&&!grid[i+navCells])continue;
    const u=clamp(-down/50,0,4),s=min(3,floor(u));
    for(let j=0;j<3;j++)rgb[i*4+j]=lerp(stops[s][j],stops[s+1][j],u-s);
    rgb[i*4+3]=255;
  }
  return rgb;
}
function navRise(n){
  if(n.pins.length!==2)return '';
  const [a,b]=n.pins.map(id=>navPoint(n.grid,id));
  if(!a||!b)return '';
  const cm=round((b[1]-a[1])*100);
  return (cm<0?'−':cm>0?'+':'')+abs(cm)+' cm';
}
function navSurveyNear(grid,a){
  for(let k=0;k<navCells;k++){
    if(!grid[k]&&!grid[k+navCells]&&!grid[k+navCells*2])continue;
    if(abs(-grid[k]*.001-a[2])<1&&abs(grid[k+navCells]*.001-a[0])<1&&
        abs(-grid[k+navCells*2]*.001-a[1])<.5)return true;
  }
  return false;
}

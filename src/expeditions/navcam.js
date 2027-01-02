'use strict';
const navModes=['photo','stereo','compare'];
function navSetup(h,w,hgt){
  const aim=readLandingNumbers(h,'aim',3)||[163,-20.5,1];
  const mode=h.get('navcam');
  const raw=h.get('pins')||'';
  const pins=/^\d{1,6}(,\d{1,6})?$/.test(raw)?raw.split(',').map(Number):[];
  const orbit=readLandingNumbers(h,'cloud',6);
  const n={mode:navModes.includes(mode)?mode:'photo',yaw:aim[0]*RAD,tilt:aim[1]*RAD,zoom:aim[2],
    pins,height:h.get('height')==='1',drag:new Map(),split:clamp(Number(h.get('split')||.5)||.5,.08,.92),saved:orbit,grid:null,colors:null};
  navLimit(n,w,hgt);
  return n;
}
function navLimit(n,w,h){
  n.zoom=clamp(n.zoom,1,5);
  const f=max(w*.565,h*.836)*n.zoom;
  const halfY=Math.atan(.5*h/f),halfX=Math.atan(.5*w/f);
  n.tilt=clamp(n.tilt,-62*RAD+halfY,9.1*RAD-halfY);
  n.yaw=clamp(n.yaw,87*RAD+halfX,247*RAD-halfX);
}
function navRestore(n,w=W,h=H){
  n.pins=n.pins.filter((k,i)=>navPoint(n.grid,k)&&n.pins.indexOf(k)===i);
  if(n.mode!=='stereo')return;
  navOrbit(n,true,w,h);
  const a=n.saved;
  if(a&&hypot(...a.slice(0,3))<22&&a[1]>-2&&a[1]<4&&a[5]>=.6&&a[5]<=98&&(navGap(a,n.orbit.target)<.001||navSurveyNear(n.grid,a))){
    n.orbit={target:a.slice(0,3),yaw:shortAngle(a[3]),tilt:clamp(a[4],-1.54,-.05),distance:a[5]};
  }
  n.saved=null;
}
function navShare(n){
  const list=seq=>seq.map(x=>+x.toFixed(5)).join(',');
  let str='&navcam='+n.mode+'&aim='+list([n.yaw/RAD,n.tilt/RAD,n.zoom]);
  if(n.height)str+='&height=1';
  if(n.mode==='compare')str+='&split='+Number(n.split.toFixed(4));
  if(n.pins.length)str+='&pins='+n.pins.join(',');
  if(n.mode==='stereo'&&n.orbit){
    const o=n.orbit;
    str+='&cloud='+list([...o.target,o.yaw,o.tilt,o.distance]);
  }
  return str;
}
function navRay(a,t){return [sin(a)*cos(t),sin(t),-cos(a)*cos(t)]}
function navDemoLens(n){
  const d=n.demo,t=smooth(d.time/.93);
  return {yaw:lerp(d.yaw,n.yaw,t),tilt:lerp(d.tilt,n.tilt,t),
    zoom:exp(lerp(Math.log(d.zoom),Math.log(n.zoom),t))};
}
function navStopDemo(n){
  if(!n.demo)return;
  Object.assign(n,navDemoLens(n));n.demo=null;
}
function navLens(n,w,h){
  if(n.demo){
    const a=navDemoLens(n);
    return navFrame(navOrigin,a.yaw,a.tilt,a.zoom,w,h);
  }
  if(n.mode!=='stereo'||!n.orbit)return navFrame(navOrigin,n.yaw,n.tilt,n.zoom,w,h);
  const o=n.orbit,ray=navRay(o.yaw,o.tilt);
  const finish=add(o.target,ray,-o.distance);
  const blend=n.transition?smooth((n.transition.time-.13)/.84):1;
  const eye=blend===1?finish:navOrigin.map((v,i)=>lerp(v,finish[i],blend));
  const yaw=n.yaw+blend*shortAngle(o.yaw-n.yaw);
  return navFrame(eye,yaw,lerp(n.tilt,o.tilt,blend),lerp(n.zoom,1,blend),w,h);
}
// The horizon and the seam between frames have no matching depth.
// If the crosshair misses, orbit a real foreground sample. No synthetic
// point is added to the survey or to either end of the ruler.
function navPivot(n){
  const xy=navRayCell(navRay(n.yaw,n.tilt));
  const hit=navPoint(n.grid,navPick(n.grid,xy));
  if(hit)return hit;
  let best=Infinity,id=null;
  const aspect=cos(n.tilt);
  for(let j=0;j<navRows;j++){
    const dy=3*j+120-xy[1];
    if(dy*dy>best)continue;
    for(let i=0,k=j*navCols;i<navCols;i++,k++){
      const dx=(3*i-xy[0])*aspect,d=dx*dx+dy*dy;
      if(d>=best||!n.grid[k]&&!n.grid[k+navCells]&&!n.grid[k+2*navCells])continue;
      // Keep the pivot away from poorly sampled edges of the far field.
      if(navGap(navOrigin,navPoint(n.grid,k))>9)continue;
      best=d;id=k;
    }
  }
  return navPoint(n.grid,id);
}
function navOrbit(n,instant,w=W,h=H){
  n.spinning=false;
  const pts=n.pins.map(k=>navPoint(n.grid,k)).filter(Boolean);
  const target=pts.length===2?mul(add(pts[0],pts[1]),.5):pts[0]||navPivot(n);
  const delta=add(target,navOrigin,-1);
  const dist=navGap(navOrigin,target),yaw=Math.atan2(delta[0],-delta[2])-.58,tilt=-.85;
  let distance=clamp(dist*1.23/n.zoom,2.24,10);
  if(pts.length===2){
    const c=navFrame(target,yaw,tilt,1,w,h);
    for(const p of pts){
      const v=add(p,target,-1),z=dot(v,c.forward);
      const side=abs(dot(v,c.right))/(.355*w),up=abs(dot(v,c.up))/(.26*h);
      distance=max(distance,c.focal*max(side,up)-z);
    }
  }
  n.orbit={target,yaw,tilt,distance};
  n.transition=instant?null:{time:0};
}
function navChange(n,mode,instant=still){
  if(!navModes.includes(mode)||mode===n.mode)return;
  n.spinning=false;navStopDemo(n);
  if(mode==='stereo'){
    if(!n.grid)return;
    navOrbit(n,instant);
  }else n.transition=null;
  n.mode=mode;
}
function navMark(n,c,id){
  if(n.mode==='stereo')return navProject(c,navPoint(n.grid,id));
  return navProject(c,navPhotoRay(...navCell(id)),true);
}
function navMeasure(n){
  if(n.pins.length!==2)return '';
  const [a,b]=n.pins.map(id=>navPoint(n.grid,id));
  return a&&b?navGap(a,b).toFixed(2)+' m':'';
}
function navAimX(n,w){return w*.5*(n.mode==='compare'?n.split:1)}
function navLookup(n,c,x,y){
  if(!n.grid)return null;
  if(n.mode==='stereo')return navCloudHit(c,n.cloud,x,y);
  if(n.mode==='compare'&&x>c.w*n.split)return null;
  return navPick(n.grid,navRayCell(navPixelRay(c,x,y)));
}
function navPan(n,dx,dy,w,h){
  n.spinning=false;navStopDemo(n);
  if(n.mode==='stereo'&&n.orbit){
    n.transition=null;
    n.orbit.yaw=shortAngle(n.orbit.yaw+dx*4.2/w);
    n.orbit.tilt=clamp(n.orbit.tilt-dy*2.55/h,-1.54,-.05);
  }else{
    const f=max(w*.565,h*.836)*n.zoom;
    n.yaw+=dx/f/max(.47,cos(n.tilt));n.tilt-=dy/f;
    navLimit(n,w,h);
  }
}
function navZoom(n,factor,w,h){
  n.spinning=false;navStopDemo(n);
  if(n.mode==='stereo'&&n.orbit){
    n.transition=null;
    n.orbit.distance=clamp(n.orbit.distance/factor,.6,98);
  }else{
    n.zoom*=factor;
    navLimit(n,w,h);
  }
}

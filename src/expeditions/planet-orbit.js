'use strict';
// A cropped, centered orbital view. One canvas and one planet shader
// serve the entire descent. The level-ground renderer stays cold until
// the flight reaches the upper edge of the local terrain.
let bGlobeCache;
function drawBGlobe(c,p,r=bEyeDistance,frame=bOrbitFrame()){
  const point=bOrbitPoint(c.back,frame);
  const q=groundFrame(point.lat,point.lon,bWorldRadius);
  const yaw=entryAxes(c,frame,q);
  const focal=p.size*sqrt(r*r-1);
  const side=p.size*1.62,l=max(0,p.x-side),t=max(0,p.y-side);
  const width=min(W,p.x+side)-l,height=min(H,p.y+side)-t;
  if(width<1||height<1)return;
  const world=$('#walk-world');
  prepareWalkDevice(world);
  const moving=visitInMotion();
  const cap=walkDevice?(moving?856:1830):(moving?288:690);
  const density=min(DPR,cap/max(width,height));
  const w=max(2,round(width*density)),h=max(2,round(height*density));
  const cache=bGlobeCache??={image:document.createElement('canvas')};
  const view=[q.lat,q.lon,yaw,r,p.size,p.x-l,p.y-t,w,h].map(n=>n.toFixed(6)).join('/');
  if(cache.view!==view||cache.device!==walkDevice){
    const image=cache.image;
    if(w!==image.width||h!==image.height){image.width=w;image.height=h}
    const ctx=image.getContext('2d');
    const s={planet:{id:'proxima-b',origin:q},x:0,z:0,flight:{height:q.radius*(r-1)-1.66}};
    const lens={w:width,h:height,forward:[0,-1,0],right:[cos(yaw),0,sin(yaw)],up:[sin(yaw),0,-cos(yaw)],
      focal,offX:p.x-l-width*.5,offY:p.y-t-height*.5};
    if(walkDevice)walkCanvas('#walk-world',w,h,1);
    if(walkDevice&&walkDevice(s,lens,true)){
      ctx.clearRect(0,0,w,h);ctx.drawImage(world,0,0,w,h);
    }else{
      const pixels=ctx.createImageData(w,h);
      pixels.data.set(orbitPixels(s,lens,w,h));
      ctx.putImageData(pixels,0,0);
    }
    cache.view=view;cache.device=walkDevice;
  }
  pen.drawImage(cache.image,l,t,width,height);
}
// Off-center projection keeps the globe at the original atlas position
// while the instrument bars move clear. It also allows a bounded crop.
function orbitAxis(c){
  if(!(c.offX||c.offY))return c.forward;
  return add(add(c.forward,c.right,-c.offX/c.focal),c.up,c.offY/c.focal);
}

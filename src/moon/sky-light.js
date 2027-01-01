'use strict';
// Film exposure hides faint stars. Keep the whole terrestrial disk behind
// the terrain until the camera's actual sight lines clear the mountains.
function paintArchiveEarth(s,c,ctx){
  const p=s.skyPose,center=c.project(add(c.eye,p.earth));
  if(center.depth<=.06)return;
  const r=c.focal*Math.tan(p.earthRadius)/center.depth;
  const photo=riseAssets.image;
  ctx.save();
  ctx.translate(center.x,center.y);
  if(photo){
    // Limb fit in the unmodified, square NASA scan. Remove the image's
    // 5.4 degree roll in the horizon-level view.
    ctx.rotate(-5.4*RAD);
    const f=r/146;
    ctx.beginPath();ctx.arc(0,0,r*1.045,0,TAU);ctx.clip();
    ctx.drawImage(photo,-1086.5*f,-1029.5*f,1920*f,1920*f);
  }else{
    const disk=walkEarth(s,r);
    if(disk)ctx.drawImage(disk.cv,-r*1.07,-r*1.07,r*2.14,r*2.14);
    else{
      ctx.fillStyle='#5b83b0';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
    }
  }
  ctx.restore();
}
function drawSkyAlternate(s,c,ctx){
  const e=s.reel;
  ctx.fillStyle='#020308';ctx.fillRect(0,0,c.w,c.h);
  if(e.waiting||e.error)return;
  if(e.rise&&riseAssets.image){
    const side=min(c.w,c.h);
    ctx.drawImage(riseAssets.image,(c.w-side)/2,(c.h-side)/2,side,side);
  }else if(!e.rise)paintEarthObserver(s,c,ctx);
}

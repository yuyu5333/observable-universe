'use strict';
function renderCometCPU(scene,ctx,p,c,still){
  const scale=min(still?1:.84,sqrt((still?860000:294000)/(c.w*c.h)));
  const w=max(2,round(c.w*scale)),h=max(2,round(c.h*scale));
  if(scene.cpu?.w!==w||scene.cpu?.h!==h){
    const board=document.createElement('canvas');board.width=w;board.height=h;
    const paint=board.getContext('2d');
    scene.cpu={board,w,h,paint,image:paint.createImageData(w,h),z:new Float32Array(w*h)};
  }
  const {z,image,paint,board}=scene.cpu;
  paintBodySurface(scene.mesh,p,c,w,h,image.data,z);
  if(p.philae&&p.cam==='chase')paintPhilae(p,c,w,h,image.data,z);
  paint.putImageData(image,0,0);
  ctx.drawImage(board,0,0,c.w,c.h);
  if(!scene.jets)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffe4c3';
  for(let i=0;i<min(scene.dust.length,4200*12);i+=12){
    const q=cometDustAt(scene.dust,i,p);
    if(q.light<.014)continue;
    const v=voyagePoint(c,add(q.position,c.eye,-1));
    if(!v||v.x<0||v.x>=c.w||v.y<0||v.y>=c.h||1/v.z<z[floor(v.y*h/c.h)*w+floor(v.x*w/c.w)])continue;
    if(q.kind<2){
      ctx.globalAlpha=q.light;
      ctx.fillRect(v.x,v.y,q.size*.7,q.size*.7);
    }else{
      ctx.globalAlpha=1;
      voyageGlow(ctx,v.x,v.y,min(108,c.focal*(.038+q.dist*.14)/v.z),'209,211,241',q.light*.25);
    }
  }
  ctx.restore();
}

'use strict';
function makeInfallScene(){
  const field=infallField(lensField(),voyageStars(window.FLIGHT_STARS||window.STARS||[]));
  const table=createInfallTable();
  const scene={table,field};
  try{scene.gpu=makeInfallGPU(table,field)}
  catch(error){console.warn('Using software geodesics.',error)}
  return scene;
}
function drawInfallScene(scene,s,p,ctx,w,h){
  const c=scene.camera=infallFrame(s,p,w,h);
  const frozen=!s.playing&&!s.turn&&!s.keys.size;
  const {table,field,gpu}=scene;
  buildInfallTable(table,p.r);
  if(gpu&&!gpu.lost())return gpu.draw(ctx,c,p,flags.stars,frozen);
  const ratio=min(1,sqrt((frozen?525000:96700)/(w*h)));
  const width=max(1,round(w*ratio)),height=max(1,round(h*ratio));
  if(!scene.low)scene.low=document.createElement('canvas').getContext('2d');
  const low=scene.low;
  if(!scene.pixels||low.canvas.width!==width||low.canvas.height!==height){
    low.canvas.width=width;low.canvas.height=height;
    scene.pixels=low.createImageData(width,height);
  }
  softwareInfall(scene.pixels.data,width,height,c,p,table,field,flags.stars);
  low.putImageData(scene.pixels,0,0);
  ctx.drawImage(low.canvas,0,0,w,h);
}

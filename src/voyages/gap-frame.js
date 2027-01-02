'use strict';
// ISS IMAGE_MID_TIME in the exposure table is already in elapsed TDB.
// Keep the Horizons spacecraft state. Use the archive's line and sample,
// projected north and native pixel scale without fitting the silhouette.
function gapFrameAt(g,row){
  const p=gapPose({time:row.seconds*ringDuration/2160,yaw:0,pitch:0,zoom:1},
    {track:true,options:g.options,product:g.product});
  p.cx=(row.sample-.5)/1024;p.cy=(row.line-.5)/1024;
  p.roll=row.north*RAD;p.lens=p.range/(1024*row.scale);
  return p;
}
function nearestExposure(rows,seconds){
  let best=0;
  for(let i=1;i<rows.length;i++){
    if(abs(rows[i].seconds-seconds)<abs(rows[best].seconds-seconds))best=i;
  }
  return best;
}
function exposureCrop(row,zoom){
  const place=p=>clamp(.5-zoom*(p-.5)/1024,1-zoom,0);
  return {x:place(row.sample),y:place(row.line)};
}
function exposureLink(data,h){
  const id=h.get('frame');
  return data.exposures.findIndex(q=>q.id===id);
}
function drawGapFrame(scene,g,row,canvas){
  const ctx=canvas.getContext('2d',{alpha:false}),p=gapFrameAt(g,row);
  ctx.fillStyle='#020408';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  drawRingScene(scene,p,{gap:g,playing:false,keys:new Set(),time:row.seconds*ringDuration/2160},
    ctx,canvas.width,canvas.height);
}

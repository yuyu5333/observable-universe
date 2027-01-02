'use strict';
function makeCometScene(s){
  const scene={mesh:s.shape,stars:makeVoyageSky(),dust:makeCometDust(s.shape,min(W,H)<550?13900:24100)};
  try{scene.gpu=makeCometGPU(scene)}
  catch(error){console.warn('Using software comet projection.',error)}
  return scene;
}
function drawCometGas(ctx,p,c){
  const center=voyagePoint(c,mul(c.eye,-1));
  if(!center)return;
  const r=c.focal/center.z;
  const angle=d=>Math.atan2(-dot(d,c.up),dot(d,c.right));
  const foreshorten=sqrt(max(.01,1-pow(dot(p.tail,c.forward),2)));
  const fade=pow(p.activity,.36);
  ctx.save();ctx.globalCompositeOperation='lighter';
  voyageGlow(ctx,center.x,center.y,r*6.4,'97,184,248',.49*fade);
  voyageGlow(ctx,center.x,center.y,r*3.5,'160,236,235',.52*fade);
  cometTails(ctx,center,angle(p.tail),angle(mul(p.velocity,-1)),
    min(16*r,1.3*max(c.w,c.h))*foreshorten,fade*1.24,115);
  ctx.restore();
}
function drawCometScene(scene,s,p,ctx,w,h){
  scene.jets=!p.philae&&s.emit;
  scene.mesh=p.philae?.mesh||s.shape;
  if(s.mount==='orbit')return drawCometChart(scene,s,p,ctx,w,h);
  const end=p.camera||(s.mount==='ride'?cometRide(s.site,s,w,h):cometFollow(p,s,w,h));
  const a=s.approach;
  const c=scene.camera=a?cometApproach(a.from,end,a.path,a.t):end;
  drawVoyageSky(ctx,cometToSky(c,p),scene.stars,.95);
  if((!scene.gpu||scene.gpu.lost())&&(s.mount==='follow'||a)&&scene.jets&&hypot(...c.eye)>2.9)drawCometGas(ctx,p,c);
  if(dot(p.sun,c.forward)>.14)voyageSun(ctx,c,p.sun,.00465/p.au,.85);
  const frozen=!s.playing&&!a&&!s.keys.size;
  if(scene.gpu&&!scene.gpu.lost()){
    try{scene.gpu.draw(ctx,p,c,frozen);return}
    catch(error){
      // Lander shaders are compiled on demand. Preserve the active
      // camera and clock even if a driver rejects that separate pass.
      console.warn('Continuing with the software comet projection.',error);
      scene.gpu.dispose();scene.gpu=null;
    }
  }
  renderCometCPU(scene,ctx,p,c,frozen);
}

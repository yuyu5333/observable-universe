'use strict';
// Apparent radii and contact times come from sky-geometry. These display
// curves simulate exposure, refraction and the camera's flare. They are
// not an atmospheric retrieval or a prediction of observed brightness.
function eclipseExposure(p){
  if(p?.coverage===undefined)return {ground:[1,1,1],diamond:0,photosphere:0};
  const uncovered=clamp(1-p.coverage),sunlight=uncovered**.41;
  const diamond=smooth(uncovered/.00065)*smooth((.105-uncovered)/.09);
  const photosphere=min(1,1.55*uncovered**.16);
  const depth=clamp((p.earthRadius-p.sunRadius-p.separation)/p.earthRadius);
  const copper=1-.55*smooth(depth/.49);
  return {ground:[lerp(.56*copper,1,sunlight),lerp(.173*copper,1,sunlight),lerp(.105*copper,1,sunlight)],
    diamond,photosphere,uncovered,depth};
}
function refractedIntensity(p,align){
  const d=p.separation/p.earthRadius;
  const gap=sqrt(max(0,1+d*d-2*d*align))-p.sunRadius/p.earthRadius;
  return .11+1.42*exp(-max(0,gap)*3.7);
}
function eclipseGlow(ctx,x,y,r,colors,alpha=1){
  if(alpha<=0)return;
  ctx.save();ctx.globalAlpha*=clamp(alpha);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(let i=0;i<colors.length;i+=2)g.addColorStop(colors[i],colors[i+1]);
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function eclipseRim(ctx,x,y,r,angle,p,exposure){
  const blue=clamp(1-exposure.depth*13),light=max(.2,1-.8*exposure.photosphere);
  const glow=ctx.createConicGradient(0,x,y);
  const fire=ctx.createConicGradient(0,x,y);
  const edge=ctx.createConicGradient(0,x,y);
  const count=360;
  for(let i=0;i<=count;i++){
    const t=i*TAU/count;
    const raw=refractedIntensity(p,cos(t-angle))*light;
    const patch=.86+.081*sin(t*7)+.056*sin(t*27)+.058*sin(t*51)+.09*walkSeed(i%count,135);
    const gain=clamp(raw*patch,0,1.55);
    const dust=clamp(2*gain);
    glow.addColorStop(i/count,'rgba(255,66,18,'+min(.6,.44*gain)+')');
    fire.addColorStop(i/count,'rgba(255,'+round(33+110*gain)+','+round(16+75*gain)+','+dust+')');
    edge.addColorStop(i/count,'rgba(255,'+round(95+136*min(1,gain))+','+
      round(51+159*min(1,gain))+','+clamp(gain*1.46)+')');
  }
  const line=(width,offset,stroke,alpha)=>{
    ctx.save();ctx.globalAlpha*=min(1,alpha);ctx.strokeStyle=stroke;
    ctx.lineWidth=max(.72,width*r);
    ctx.beginPath();ctx.arc(x,y,r*offset,0,TAU);ctx.stroke();ctx.restore();
  };
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=9;i>0;i--)line(.005*i*i,1.003,glow,.035+(9-i)*.019);
  line(.012,1.01,glow,.4);
  line(.011,1.004,fire,.85);
  line(.0055,1.003,edge,1);
  line(.003,1.013,'#629ad0',.18*blue);
  ctx.restore();
}
function solarGlint(ctx,x,y,r,strength){
  if(strength<=0)return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha*=strength;
  ctx.translate(x,y);
  eclipseGlow(ctx,0,0,5.5*r,[0,'#ffffffff',.03,'#fffce8ed',.1,'#ffc35d80',.25,'#fb823925',.58,'#fc531207',1,'#e1460d00']);
  eclipseGlow(ctx,0,0,1.49*r,[0,'#ffffff',.045,'#fffff1',.12,'#fff7cdcf',.32,'#fed58337',1,'#f1651700']);
  ctx.rotate(-.21);
  for(let i=0;i<12;i++){
    const length=r*(i%2?1.1:2.38),w=r*(i%2?.026:.047);
    const fade=ctx.createLinearGradient(0,0,length,0);
    fade.addColorStop(0,'#fffdddca');fade.addColorStop(.21,'#fffbd854');fade.addColorStop(1,'#ffae5100');
    ctx.fillStyle=fade;
    ctx.beginPath();ctx.moveTo(0,w);ctx.lineTo(length,0);ctx.lineTo(0,-w);ctx.fill();
    ctx.rotate(PI/6);
  }
  ctx.restore();
}
function paintSkyEclipse(s,c,ctx){
  const p=s.skyPose,earth=c.project(add(c.eye,p.earth)),sun=c.project(add(c.eye,p.sun));
  if(earth.depth<.08||sun.depth<.08)return;
  const r=c.focal*Math.tan(p.earthRadius)/earth.depth,b=c.focal*Math.tan(p.sunRadius)/sun.depth;
  const x=earth.x,y=earth.y,u=sun.x,v=sun.y,theta=Math.atan2(v-y,u-x);
  if(x< -r*4||x>c.w+4*r||y< -r*4||y>c.h+4*r)return;
  const exposure=eclipseExposure(p),light=exposure.photosphere;
  const dx=cos(theta),dy=sin(theta);
  ctx.save();
  // The opaque Earth cuts off the Sun and its corona. Only light scattered
  // into the camera is drawn on top of the foreground disk.
  eclipseGlow(ctx,x,y,r*2.52,[0,'#41151582',.4,'#86271747',.52,'#6c23131d',.7,'#531b1207',1,'#511b1400'],.6*(1-light));
  eclipseGlow(ctx,u,v,9*b,[0,'#fffdf7',.083,'#fff2d0e2',.154,'#ffeabd8f',.289,'#ffd19429',.61,'#ffa35208',1,'#fd963f00'],light);
  eclipseGlow(ctx,u,v,4*b,[0,'#ffe7c5',.24,'#fff6dca2',.34,'#ffe9c139',.64,'#ffcc780b',1,'#ffffff00'],light);
  if(exposure.uncovered>0){
    const face=ctx.createRadialGradient(u,v,0,u,v,b);
    face.addColorStop(0,'#fffffc');face.addColorStop(.76,'#fffef4');face.addColorStop(1,'#ffdd92');
    ctx.fillStyle=face;ctx.beginPath();ctx.arc(u,v,b,0,TAU);ctx.fill();
  }
  const earthShade=ctx.createRadialGradient(x,y,r*.49,x,y,r);
  earthShade.addColorStop(0,'#000001');earthShade.addColorStop(.93,'#010001');earthShade.addColorStop(1,'#090303');
  ctx.fillStyle=earthShade;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
  eclipseRim(ctx,x,y,r,theta,p,exposure);
  const focus=r*1.006;
  ctx.globalCompositeOperation='lighter';
  eclipseGlow(ctx,x+focus*dx,y+focus*dy,.88*r,[0,'#fba7638e',.18,'#ff603646',.45,'#c637171f',1,'#b1271200'],
    .44*exp(-exposure.depth*10)*(1-light));
  solarGlint(ctx,x+focus*dx,y+focus*dy,b,exposure.diamond);
  ctx.restore();
}

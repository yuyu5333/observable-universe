'use strict';
// Artist's scattering study. The gradient is anchored to the local
// horizon. It follows camera pitch and lens changes, not the interface.
function expeditionSkyHeight(c,altitude){
  const tilt=Math.asin(clamp(c.forward[1],-1,1));
  return c.h*.5-c.focal*Math.tan(clamp(altitude-tilt,-1.53,1.53));
}
function expeditionGradient(c,ctx,colors){
  const tilt=Math.asin(clamp(c.forward[1],-1,1));
  const gradient=ctx.createLinearGradient(0,c.h,0,0);
  for(let i=0;i<=24;i++){
    const t=i/24,angle=tilt+Math.atan((t-.5)*c.h/c.focal);
    let k=0;
    while(k<colors.length-2&&angle>colors[k+1][0])k++;
    const a=colors[k],b=colors[k+1],u=clamp((angle-a[0])/(b[0]-a[0]));
    gradient.addColorStop(t,'rgb('+[1,2,3].map(j=>round(lerp(a[j],b[j],u))).join(',')+')');
  }
  ctx.fillStyle=gradient;ctx.fillRect(0,0,c.w,c.h);
}
function skyBloom(ctx,x,y,r,stops){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [u,color] of stops)g.addColorStop(u,color);
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function airClear(s){return smooth(((s.flight?.height||0)-fieldBlend)/(fieldOrbit*1.64-fieldBlend))}
function spaceGradient(s,colors){
  const fade=airClear(s);
  if(fade)for(const row of colors)for(let k=1;k<4;k++)row[k]=lerp(row[k],[0,3,6,16][k],fade);
  return fade;
}
function paintExpeditionSky(s,c,ctx){
  if(s.planet.id==='proxima-b'){paintAlienSky(s,c,ctx);return}
  if(s.transit?.zoom>=.93){paintPhobos(s,c,ctx);return}
  const solar=s.solar,night=solar?.night||0;
  const dusk=solar?solar.altitude<.174:s.light===2,high=solar?solar.altitude>.8:s.light===1;
  const fade=smooth(((s.flight?.height||0)+max(0,s.ground.ref))/27500);
  const colors=dusk?[[0,201,142,115],[.135,174,106,86],[.45,101,64,75],[1.18,40,34,54]]:
    high?[[0,247,207,163],[.155,221,170,122],[.53,167,121,96],[1.24,111,84,78]]:
    [[0,255,204,149],[.11,238,174,119],[.46,188,116,81],[1.23,105,69,67]];
  const dark=[[46,37,59],[26,24,46],[10,13,32],[3,6,17]];
  for(let i=0;i<colors.length;i++)for(let j=1;j<=3;j++){
    const row=colors[i];
    row[j]=lerp(row[j],dark[i][j-1],night)*(1-smooth(row[0]/.49)*fade*.63);
  }
  const upper=spaceGradient(s,colors);
  ctx.save();
  expeditionGradient(c,ctx,colors);
  if(upper||night)neighborVault(s,c,ctx);
  ctx.globalAlpha=(1-upper)*(1-.91*night);
  // Thin strata of suspended dust, fixed to bearings in the sky.
  const random=rng(3108);
  for(let i=0;upper<1&&i<52;i++){
    const yaw=TAU*random(),alt=.027+.48*random()**2;
    const d=[sin(yaw)*cos(alt),sin(alt),-cos(yaw)*cos(alt)];
    const q=c.project(add(c.eye,d)),size=(.057+.41*random())*c.focal;
    if(q.depth<.56||q.x< -2*size||q.x>c.w+2*size||q.y< -size||q.y>c.h+size)continue;
    ctx.save();ctx.translate(q.x,q.y);ctx.rotate(.042*sin(yaw*3)-.014);
    ctx.scale(1,.018+.036*sin(i)**2);
    skyBloom(ctx,0,0,size/q.depth,[[0,'#ffeed609'],[1,'#ffe6c700']]);
    ctx.restore();
  }
  ctx.globalAlpha=1;
  if(s.transit||s.sunWatch){ctx.restore();paintPhobos(s,c,ctx);return}
  const sun=c.project(add(c.eye,marsSkyRay(s)));
  if(sun.depth>.14&&(!solar||solar.altitude+passDepression(s)>-.00306)){
    const x=sun.x,y=sun.y,scale=c.focal/sun.depth;
    ctx.globalAlpha=1-upper;
    if(dusk)skyBloom(ctx,x,y,scale*.63,[[0,'#e7faff'],[.127,'#9cc4e5f7'],[.33,'#789ccaad'],[.7,'#8699c042'],[1,'#cec0c000']]);
    ctx.globalAlpha=1-upper*.73;
    const size=max(1.25,scale*.00306);
    skyBloom(ctx,x,y,scale*(dusk?.22:.82),dusk?
      [[0,'#ffffff'],[.08,'#effcffdc'],[.24,'#ceeaff6e'],[.57,'#baddff27'],[1,'#bdefff00']]:
      [[0,'#fffde9'],[.025,'#ffffe7f5'],[.11,'#fff4bfd7'],[.34,'#ffe6ac72'],[1,'#ffcd9100']]);
    ctx.globalAlpha=1;
    skyBloom(ctx,x,y,size*6,[[0,'#ffffff'],[.22,'#ffffffeb'],[1,'#fff9ef00']]);
    circle(ctx,x,y,size,'#fffffc');
  }
  ctx.restore();
}

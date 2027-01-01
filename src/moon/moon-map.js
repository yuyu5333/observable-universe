'use strict';
// Center the equirectangular map at 90° E so the three surveyed sites
// are in one view. The path is sampled on the sphere before projection.
function moonCoords(p){
  return abs(p.lat).toFixed(2)+'°'+(p.lat<0?'S':'N')+'  '+abs(p.lon).toFixed(2)+'°'+(p.lon<0?'W':'E');
}
function moonChartUV(p){return [((p.lon+450)%360)/360,(90-p.lat)/180]}
function moonPickPoint(u,v,w){
  const p=moonFrame(90-180*clamp(v),((360*clamp(u)+90)%360)-180);
  let pick=p,best=min(13,w*.025);
  for(let i=0;i<lunarSites.length;i++){
    const [x,y]=moonChartUV(lunarSites[i]),d=hypot(x-u,(v-y)*.5)*w;
    if(d<best){best=d;pick=i}
  }
  return pick;
}
function moonOpenMap(s){
  s.mapError=false;
  $('#walk-heading').textContent='Moon map';
  if(!moonField.grid)prepareMoonField();
  loadLunarMaps();
  s.world.chartKey=null;
  moonPlanHud(s);
}
function moonSelect(s,i){
  s.mapChoice=i;s.world.chartKey=null;
  moonPlanHud(s);
}
function moonChartKey(e){
  const s=visit.walk;
  if(s?.info!=='moon'||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key;
  if(key==='Enter'){
    e.preventDefault();e.stopPropagation();
    const button=$('#moon-go-to');
    if(!button.disabled&&!e.repeat)button.onclick();
    return;
  }
  const east=Number(key==='ArrowRight')-Number(key==='ArrowLeft');
  const north=Number(key==='ArrowUp')-Number(key==='ArrowDown');
  if(!east&&!north)return;
  e.preventDefault();e.stopPropagation();
  const p=moonDestination(s.mapChoice),step=e.shiftKey?1/16:3;
  moonSelect(s,moonFrame(clamp(p.lat+north*step,-90,90),(p.lon+east*step+540)%360-180));
}
function moonPlanHud(s){
  const w=s.world;
  const ready=!!moonField.grid,failed=moonField.failed;
  const key=[ready,failed,moonField.ready,!!lunarMaps.color].join('/');
  if(w.chartKey===key)return;
  w.chartKey=key;
  const target=s.mapChoice,q=moonDestination(target),leg=moonLeg(w.point,q);
  for(let i=0;i<lunarSites.length;i++){
    const id='#moon-site-'+i;
    $(id).setAttribute('aria-pressed',target===i);
    const d=moonLeg(w.point,moonDestination(i)).length;
    $(id+' small').textContent=d<40&&!s.flight?'Here':moonRange(d);
  }
  $('#moon-plan b').textContent=Number.isInteger(target)?lunarSites[target].name:'Map pin';
  $('#moon-plan span').textContent=moonCoords(q)+' · '+moonRange(leg.length);
  const btn=$('#moon-go-to');
  btn.disabled=!ready&&!failed;
  btn.textContent=ready?'Fly there · '+round(moonDuration(leg.length,s.flight?.height))+' s':failed?'Retry':'Loading…';
  $('#moon-data').textContent=ready?'LOLA elevation · 1.9 km at the equator · Simulated flight':
    failed?'Terrain unavailable. Check your connection and retry.':'Loading global terrain · '+moonField.ready+' / 8';
  moonDrawChart(w,leg);
}
function moonMapImage(ctx,w,h){
  const color=lunarMaps.color,g=moonField.grid;
  const cache=moonField.wall;
  if(cache&&cache.g===g&&cache.color===color)return cache.frame;
  const frame=ctx.createImageData(w,h);
  const pix=frame.data;
  // The global DEM has exactly six samples per map pixel. A short
  // hillshade preserves small craters even at the planner's scale.
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+w/4)%w,u=(x+.5)/w,v=(j+.5)/h;
    const k=4*(j*w+i),a=4*(floor(v*1024)*2048+floor(u*2048));
    const albedo=color?color[a]*.92:156;
    const r=(6*j+3)*5760+6*x+3;
    const relief=g?(g[r+2]-g[r-2]+g[r+11520]-g[r-11520])*.027:0;
    const light=clamp((albedo-80)*.88+relief,9,174);
    pix[k]=9+light*.82;pix[k+1]=18+light*.94;pix[k+2]=29+light;pix[k+3]=255;
  }
  moonField.wall={frame,color,g};
  return frame;
}
function moonDrawChart(world,leg){
  const cv=$('#moon-chart'),ctx=cv.getContext('2d');
  if(!ctx)return;
  const w=cv.width,h=cv.height;
  ctx.putImageData(moonMapImage(ctx,w,h),0,0);
  ctx.save();
  ctx.strokeStyle='#e2f1ff2e';ctx.lineWidth=1;
  ctx.beginPath();
  for(let i=1;i<12;i++){ctx.moveTo(w*i/12,0);ctx.lineTo(w*i/12,h)}
  for(let i=1;i<6;i++){ctx.moveTo(0,h*i/6);ctx.lineTo(w,h*i/6)}
  ctx.stroke();
  ctx.font='600 21px system-ui';ctx.textAlign='center';ctx.fillStyle='#f2f7ffdc';
  ctx.shadowColor='#000';ctx.shadowBlur=7;
  ctx.fillText('NEAR SIDE',w*.25,38);ctx.fillText('FAR SIDE',w*.75,38);
  const xy=p=>moonChartUV(p).map((v,i)=>v*(i?h:w));
  ctx.beginPath();
  let lastX;
  for(let j=0;j<=200;j++){
    const [x,y]=xy(moonAlong(leg,j/200));
    if(!j||abs(x-lastX)>w*.5)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    lastX=x;
  }
  ctx.lineWidth=6;ctx.strokeStyle='#051e29bb';ctx.stroke();
  ctx.lineWidth=4;ctx.strokeStyle='#93fff2';ctx.setLineDash([10,6]);ctx.stroke();
  ctx.setLineDash([]);
  function marker(point,color,r,outline=false){
    const [x,y]=xy(point);
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    if(outline){ctx.lineWidth=4;ctx.strokeStyle=color;ctx.stroke()}
    else{ctx.fillStyle=color;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#081522';ctx.stroke()}
  }
  lunarSites.forEach((site,i)=>{
    const [x,y]=xy(site);
    marker(site,'#f7f7fc',8);
    ctx.fillStyle='#fff';ctx.font='650 24px system-ui';
    ctx.textAlign='center';
    const u=x+[0,-30,36][i],v=y+[-30,-36,50][i];
    ctx.lineWidth=7;ctx.strokeStyle='#0a141cbd';ctx.lineJoin='round';
    ctx.strokeText(site.name,u,v);ctx.fillText(site.name,u,v);
  });
  marker(leg.q,'#ffcd83',18,true);
  marker(leg.q,'#ffcd83',9);
  marker(world.point,'#80fff0',12);
  marker(world.point,'#80fff0',20,true);
  ctx.restore();
}

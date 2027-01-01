'use strict';
// Center the equirectangular map at 90° E so the surveyed landing sites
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
  if(!moonField.grid)lunarMaps.preview??=lunarOverview();
  else loadLunarMaps();
  s.world.chartKey=null;
  moonPlanHud(s);
}
function moonSelect(s,i){
  s.atlasId=null;s.mapChoice=i;s.world.chartKey=null;
  if(s.chart){
    const q=moonDestination(i),[u,v]=moonChartProject(s.chart,q);
    if(u<.04||u>.9||v<.06||v>.94)s.chart=moonChartView(q,s.chart.zoom);
  }
  moonPlanHud(s);save();
}
function moonChartKey(e){
  const s=visit.walk;
  if(s?.info!=='moon'||e.ctrlKey||e.altKey||e.metaKey)return;
  const key=e.key;
  if(['+','=','-','0'].includes(key)){
    e.preventDefault();e.stopPropagation();
    moonAtlasZoom(s,key==='0'?0:key==='-'?-1:1);
    return;
  }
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
  const p=moonDestination(s.mapChoice),step=e.shiftKey?1/16:max(.125,3/(s.chart?.zoom||1));
  moonSelect(s,moonFrame(clamp(p.lat+north*step,-90,90),(p.lon+east*step+540)%360-180));
}
function moonPlanHud(s){
  moonResolutionButton();
  const w=s.world;
  const q=moonDestination(s.mapChoice),site=moonNearbySurvey(q);
  const available=!s.atlasId&&watchMoonSurvey(site);
  const ready=!!moonField.grid&&available,failed=moonField.failed||site?.surveyFailed;
  const key=[ready,failed,moonField.ready,moonField.revision,!!lunarMaps.color,!!moonField.grid,!!moonNames.rows,W,H].join('/');
  if(w.chartKey===key)return;
  w.chartKey=key;
  const target=s.mapChoice,leg=moonLeg(w.point,q);
  for(let i=0;i<lunarSites.length;i++){
    const id='#moon-site-'+i;
    $(id).setAttribute('aria-pressed',target===i);
    const d=moonLeg(w.point,moonDestination(i)).length;
    $(id+' small').textContent=d<40&&!s.flight?'Here':moonRange(d);
  }
  $('#moon-plan b').textContent=moonPinTitle(target);
  $('#moon-plan span').textContent=moonCoords(q)+' · '+moonRange(leg.length);
  const btn=$('#moon-go-to');
  btn.disabled=!ready&&!failed;
  btn.textContent=ready?'Fly there · '+round(moonDuration(leg.length,s.flight?.height))+' s':failed?'Retry':'Loading…';
  $('#moon-data').textContent=ready?moonDetailNote(q):
    failed?'Terrain unavailable. Check your connection and retry.':s.atlasId?'Loading place names…':available?moonLoadingLabel():'Loading '+site.name+' terrain…';
  moonAtlasDetail(s,q);
  moonDrawChart(s,leg);
}
// An overview pixel covers a 6 × 6 block on the 16 px/degree grid.
// Compute the three vertical blends once per row, not for every tap.
function moonOverviewLine(line,raw,y){
  const j=clamp(y-4,0,2871),row=(j>>3)*720,f=y<4?0:y>=2876?16:(j&7)*2+1;
  for(let i=0;i<720;i++){
    const a=raw[row+i];line[i+1]=(a<<4)+(raw[row+720+i]-a)*f;
  }
  line[0]=line[720];line[721]=line[1];
}
function moonLineValue(line,x){
  const i=(x+4)>>3,t=((x+4)&7)*2+1;
  return (line[i]*(16-t)+line[i+1]*t+128)>>8;
}
function moonMapImage(ctx,w,h){
  const color=lunarMaps.color,g=moonField.grid,preview=lunarMaps.preview?.data;
  const stream=moonStreaming();
  let cache=moonField.wall;
  const reuse=cache&&cache.g===g&&cache.color===color&&cache.preview===preview&&cache.w===w&&cache.h===h;
  if(!reuse)cache=moonField.wall={g,color,preview,w,h,frame:ctx.createImageData(w,h)};
  const {frame}=cache,pix=frame.data;
  // A new survey only changes the part of the chart it covers.
  const row=()=>new Int32Array(722),a=row(),b=row(),c=row();
  function paint(left,top,right,bottom,overview=false){
    for(let j=top;j<bottom;j++){
      const ty=6*j+3,v=(j+.5)/h;
      if(overview){
        moonOverviewLine(a,g.raw,ty-2);
        moonOverviewLine(b,g.raw,ty);
        moonOverviewLine(c,g.raw,ty+2);
      }
      for(let x=left;x<right;x++){
        const i=(x+w*3/4)%w,u=(x+.5)/w,tx=6*x+3;
        const k=4*(j*w+i),address=4*(floor(v*1024)*2048+floor(u*2048));
        const albedo=color?color[address]*.92:preview?preview[floor(v*128)*256+floor(u*256)]*.92:156;
        const slope=overview?moonLineValue(b,tx+2)-moonLineValue(b,tx-2)+moonLineValue(c,tx)-moonLineValue(a,tx):
          g?moonGridCell(g,tx+2,ty)-moonGridCell(g,tx-2,ty)+moonGridCell(g,tx,ty+2)-moonGridCell(g,tx,ty-2):0;
        const light=clamp((albedo-80)*.88+slope*.027,9,174);
        pix[k]=9+light*.82;pix[k+1]=18+light*.94;pix[k+2]=29+light;pix[k+3]=255;
      }
    }
  }
  if(!reuse){
    const simple=stream&&stream.changes.length<24;
    paint(0,0,w,h,!!simple);
    cache.seen=simple?0:stream?.changes.length;
  }
  if(stream)for(let i=cache.seen;i<stream.changes.length;i++){
    const r=stream.changes[i];
    paint(floor(r.x/6),floor(r.y/6),min(w,Math.ceil((r.x+r.w)/6)),min(h,Math.ceil((r.y+r.h)/6)));
  }
  cache.seen=stream?.changes.length;
  return frame;
}
function moonDrawChart(s,leg,draft=false){
  const cv=$('#moon-chart'),ctx=cv.getContext('2d'),map=s.chart;
  $('#moon-global').disabled=$('#moon-minus').disabled=!map;
  $('#moon-plus').disabled=map?.zoom>=moonChartMax;
  $('#moon-map-tip').textContent=map?+map.zoom.toFixed(1)+'× · Drag to pan':'Tap or use arrows';
  if(!ctx)return;
  const w=cv.width,h=cv.height;
  const bw=draft?320:w,bh=draft?160:h;
  ctx.putImageData(map?moonDetailImage(ctx,map,bw,bh):moonMapImage(ctx,w,h),0,0);
  if(map&&draft)ctx.drawImage(cv,0,0,bw,bh,0,0,w,h);
  ctx.save();
  const small=cv.clientWidth<375;
  const scale=small?1.2:1;
  const xy=p=>moonChartProject(map,p).map((v,i)=>v*(i?h:w));
  const occupied=[[w-90,h/2-138,w,h/2+138]];
  const hits=s.chartHits=[];
  const free=(x,y,r=0)=>x>=r&&x<=w-r&&y>=r&&y<=h-r;
  ctx.lineJoin='round';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor='#0008';ctx.shadowBlur=4;
  function letters(text,x,y,size,color){
    ctx.font='600 '+size+'px system-ui';ctx.fillStyle=color;
    ctx.lineWidth=6;ctx.strokeStyle='#091321ce';
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
  }
  if(!map){
    ctx.strokeStyle='#e2f1ff2e';ctx.lineWidth=1;
    ctx.beginPath();
    for(let i=1;i<12;i++){ctx.moveTo(w*i/12,0);ctx.lineTo(w*i/12,h)}
    for(let i=1;i<6;i++){ctx.moveTo(0,h*i/6);ctx.lineTo(w,h*i/6)}
    ctx.stroke();
    for(const x of [w*.25,w*.75]){
      letters(x<w*.5?'NEAR SIDE':'FAR SIDE',x,31,19*scale,'#e5f3ffdc');
      occupied.push([x-90,0,x+90,52]);
    }
  }else{
    // A local compass travels with the tangent basis during a drag.
    ctx.save();ctx.translate(52,53);ctx.rotate(-map.yaw);
    ctx.strokeStyle='#041628a8';ctx.lineWidth=4;ctx.fillStyle='#eefaff';
    ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(13,21);ctx.lineTo(0,14);ctx.lineTo(-13,21);ctx.closePath();ctx.stroke();ctx.fill();
    ctx.translate(0,-30);ctx.rotate(map.yaw);letters('N',0,0,18*scale,'#fff');ctx.restore();
    occupied.push([0,0,102,107]);
    const unit=10**floor(Math.log10(map.width*.19)),range=[5,2,1].find(k=>k*unit<=map.width*.19)*unit;
    const len=range*w/map.width;
    ctx.beginPath();ctx.moveTo(31,h-33);ctx.lineTo(31,h-21);ctx.lineTo(31+len,h-21);ctx.lineTo(31+len,h-33);
    ctx.strokeStyle='#061325bc';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#f2fbff';ctx.lineWidth=3;ctx.stroke();
    letters(moonRange(range),31+len*.5,h-50,20*scale,'#fff');
    occupied.push([0,h-70,max(155,len+48),h]);
  }
  ctx.beginPath();
  let prev;
  for(let j=0;j<=200;j++){
    const [x,y]=xy(moonAlong(leg,j/200));
    if(!j||hypot(x-prev[0],y-prev[1])>w*.5)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    prev=[x,y];
  }
  ctx.lineWidth=6;ctx.strokeStyle='#051e29bb';ctx.stroke();
  ctx.lineWidth=4;ctx.strokeStyle='#93fff2';ctx.setLineDash([10,6]);ctx.stroke();ctx.setLineDash([]);
  function marker(x,y,color,r,outline=false){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    if(outline){ctx.lineWidth=4;ctx.strokeStyle=color;ctx.stroke()}
    else{ctx.fillStyle=color;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#081522';ctx.stroke()}
  }
  const [px,py]=xy(s.world.point),[qx,qy]=xy(leg.q);
  for(const [x,y] of [[px,py],[qx,qy]])occupied.push([x-24,y-24,x+24,y+24]);
  const room=(a,b,c,d)=>!occupied.some(box=>box[0]<c&&box[1]<d&&box[2]>a&&box[3]>b);
  function label(p,title,value,important=false){
    const [x,y]=xy(p);
    if(!free(x,y,6)||!important&&!room(x-13,y-13,x+13,y+13))return false;
    const color=important?value===s.mapChoice?'#ffe0aa':'white':'#daebf7';
    const size=(important?23:20)*scale;
    ctx.font='600 '+size+'px system-ui';
    const r=ctx.measureText(title).width*.5+8,t=size*.67;
    for(const [u,v] of [[x,y-t-27],[x,y+t+27],[x-r-25,y],[x+r+25,y]]){
      const box=[u-r,v-t,u+r,v+t];
      if(u-r<5||u+r>w-5||v-t<5||v+t>h-5||!room(...box))continue;
      letters(title,u,v,size,color);marker(x,y,color,important?8:5);
      hits.push({box,x,y,value});occupied.push(box,[x-16,y-16,x+16,y+16]);return true;
    }
    if(important)marker(x,y,'#fff',7);
    return false;
  }
  const selected=s.mapChoice?.feature;
  if(selected)label(leg.q,selected.name,s.mapChoice,true);
  lunarSites.forEach((p,i)=>label(p,p.name,i,true));
  if(!draft&&moonNames.rows){
    const examples=[6163,1296,3685,3682,3678,6108,5381,5450,4757,1381];
    const names=map?moonNames.rows:examples.map(moonPlaceById);
    const step=(map?.width||0)/moonRadius/RAD;
    let shown=0;
    for(const d of names){
      if(!d||d.id===selected?.id)continue;
      if(map&&(abs(d.lat-map.point.lat)>step*.56||d.km&&d.km<map.width/42000))continue;
      if(label(d,d.name,d)&&++shown>=(map?12:6))break;
    }
  }
  marker(qx,qy,'#ffcd83',18,true);marker(qx,qy,'#ffcd83',9);
  marker(px,py,'#80fff0',11);marker(px,py,'#80fff0',20,true);
  ctx.restore();
}

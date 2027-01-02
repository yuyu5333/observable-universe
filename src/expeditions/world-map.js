'use strict';
function bLongitude(lon){return (lon%360+540)%360-180}
function bAltitude(q){return Math.asin(clamp(q.n[2],-1,1))/RAD}
function bIllumination(angle){
  return angle>10?'Day side':angle<-10?'Night side':'Twilight';
}
function bSide(q){
  const angle=bAltitude(q);
  return bIllumination(angle)+' · '+(angle>0?'+':'')+angle.toFixed(1)+'°';
}
function alienGuide(s,field,detail){
  const observer=expeditionPoint(s);
  $('#walk-heading').textContent=field?'Explore Proxima b':'Proxima b field notes';
  $('#expedition-reading').innerHTML='<b>'+(field?'You · ':'Simulated · ')+expeditionCoords(s)+'</b>Stellar altitude · '+bSide(observer);
  if(!field){
    detail.innerHTML='<b>A view from 4.25 light-years away</b><p>Drag to look. Use WASD or the stick to walk. B changes the suit view. P switches the helmet light on or off. Press C for a photo, G to fly, Q or E for altitude, + or − for speed, Space for cruise. M opens the map. Choose Fly here for a time-compressed trip. Press Space to pause or steer to take over. R resets the landing.</p>'+
      '<p><b>Choose a landing site</b> · Orbit takes you above your current location. Tap the globe to center a point, then choose Descend. Pause with Space or steer to take over.</p>'+
      '<p><b>Find the light</b> · T faces the red dwarf. At Polar ice, look for our Sun instead. The <a target="_blank" rel="noopener" href="https://github.com/astronexus/HYG-Database">HYG sky</a> is shifted to Proxima for one assumed orientation.</p>'+
      '<p><b>Aurora · L</b> · At Polar ice, pause or resume the simulated lights. Their motion also stops while you frame a photo. The curtains are imagined.</p>'+
      '<p><b>Measured and inferred</b> · Radial velocities give a fitted <a target="_blank" rel="noopener" href="https://arxiv.org/pdf/2507.21751#page=14">11.18-day orbit</a>. The stellar disk spans about '+(2*proximaRadius()/RAD).toFixed(2)+'° using a <a target="_blank" rel="noopener" href="https://arxiv.org/abs/2610.33373">0.162 solar radius fit</a>.</p>'+
      '<p><b>Flare · L</b> · On <a target="_blank" rel="noopener" href="https://arxiv.org/pdf/1804.02001#page=2">18 March 2016</a>, Evryscope recorded 38× the usual g′ flux over two minutes. The fitted peak was about 68×. This short lighting effect is an illustration.</p>'+
      '<p><b>Simulated</b> · We assume synchronous rotation, zero axial tilt, Earth’s radius and gravity. The terrain, ice, sky colors and aurora are imagined. No surface map exists here.</p>';
    return;
  }
  expeditionChart(s);
}
// Both maps show north up and east to the right, with the prime
// meridian centered. The edges share the same meridian at 180°.
function mapPosition(q,w,h){
  return [(bLongitude(q.lon)/360+.5)*w,(.5-q.lat/180)*h];
}
function mapPoint(u,v,radius){
  return groundFrame(clamp(90-180*v,-90,90),((u*360+180)%360+360)%360,radius);
}
function marsPins(s){
  const row=s.planet.stop||marsSol13;
  return [{name:'Jezero',lat:row[2],lon:row[1],sol:row[0]},...marsSites];
}
function expeditionChart(s){
  const observer=expeditionPoint(s),red=s.planet.id==='mars';
  const sites=red?marsPins(s):bZones;
  const strip=$('#field-zones'),map=$('#field-grid'),land=$('#field-land'),note=$('#field-note');
  strip.replaceChildren();
  map.setAttribute('aria-label',(red?'Mars elevations.':'Simulated daylight on Proxima b.')+
    ' Tap or use the arrow keys to choose a landing point. Hold Shift for 10° steps. Press F to fly or Enter to land.');
  const buttons=sites.map(o=>{
    const b=document.createElement('button');
    b.textContent=o.short||o.name;b.title=o.name;
    b.onclick=()=>select(o.lat,o.lon);
    strip.append(b);return b;
  });
  let point=observer,grid=red?surfaceRegions.get(marsPreview.id):null;
  function select(lat,lon){
    const q=point=groundFrame(clamp(lat,-90,90),(lon%360+360)%360,observer.radius);
    let chosen=null;
    buttons.forEach((b,i)=>{
      const z=sites[i];
      const same=abs(z.lat-q.lat)<.001&&abs(bLongitude(z.lon-q.lon))<.001;
      b.setAttribute('aria-pressed',same);
      if(same)chosen=z;
    });
    $('#field-here b').textContent=abs(q.lat).toFixed(1)+'° '+(q.lat<0?'S':'N')+'  ·  '+(round(q.lon*10)%3600/10).toFixed(1)+'° E';
    const value=red&&grid?marsGlobal(grid,q.lon,q.lat,1):null;
    $('#field-here span').textContent=!red?bSide(q):value==null?'':('1° grid · ≈ '+(value/1000).toFixed(1)+' km');
    bindPlanetTrip(s,$('#field-fly'),chosen||q);
    land.textContent='Land '+(chosen?'at '+chosen.name:'here');
    land.onclick=()=>requestExpedition(s.planet.id,fieldTarget(s,q,chosen));
    drawNeighborMap(map,observer,q,red,grid,sites);
  }
  map.onclick=e=>{
    const r=map.getBoundingClientRect();
    const q=mapPoint((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,observer.radius);
    const target=sites.find(o=>{
      const [x,y]=mapPosition(o,r.width,r.height);
      return hypot(x-e.clientX+r.left,y-e.clientY+r.top)<11;
    })||q;
    select(target.lat,target.lon);
  };
  map.onkeydown=e=>{
    const step=e.shiftKey?10:1;
    const d={ArrowRight:[0,step],ArrowLeft:[0,-step],ArrowUp:[step,0],ArrowDown:[-step,0]}[e.key];
    if(d){e.preventDefault();select(point.lat+d[0],point.lon+d[1])}
    if(e.key.toLowerCase()==='f'){e.preventDefault();e.stopPropagation();if(!e.repeat)$('#field-fly').click()}
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat)land.click()}
  };
  const caption='MOLA overview · Tap anywhere or use the arrow keys. Heights here average a broad area. Landing loads finer terrain.';
  note.textContent=red?grid?caption:'Reading the Mars overview…':
    'Daylight model · The center faces the star. The edges meet on the night side. Pick a point and fly across the twilight line.';
  select(observer.lat,observer.lon);
  if(red&&!grid){
    const active=()=>visit.walk===s&&s.info==='field'&&map.onclick===handler&&!$('#field-world').hidden;
    const handler=map.onclick;
    loadSurfaceTile(marsPreview).then(data=>{
      if(!active())return;
      grid=data;note.textContent=caption;
      select(point.lat,point.lon);
    }).catch(()=>{
      if(active())note.textContent='Overview unavailable. Tap the grid to land by coordinates or select Mars map to retry.';
    });
  }
}
function fieldTarget(s,q,chosen){
  const args={at:q.lat+','+q.lon,start:'ground'};
  if(chosen?.sol)args.sol=chosen.sol;
  if(s.planet.id==='mars')args.light=['morning','noon','sunset','globe'][s.light];
  if(s.solar)args.phase=visit.time;
  return args;
}
let bChart,marsChart;
function drawNeighborMap(map,observer,point,red,grid,sites){
  const ctx=map.getContext('2d'),w=map.width,h=map.height;
  if(!ctx?.createImageData)return;
  if(!red&&!bChart){
    const chart=bChart=ctx.createImageData(w,h),pixels=chart.data;
    // The chart encodes illumination, without invented coastlines.
    const colors=[[0,18,29,60],[.3,29,62,100],[.455,59,89,127],[.5,167,98,119],[.584,228,126,80],[.87,242,177,95],[1,255,221,155]];
    for(let y=0,k=0;y<h;y++){
      const a=sin(PI*(y+.5)/h);
      for(let x=0;x<w;x++,k+=4){
        const value=.5-.5*a*cos(TAU*(x+.5)/w);
        let i=0;
        while(i<colors.length-2&&value>colors[i+1][0])i++;
        const p=colors[i],q=colors[i+1],u=smooth((value-p[0])/(q[0]-p[0]));
        for(let j=0;j<3;j++)pixels[k+j]=lerp(p[j+1],q[j+1],u);
        pixels[k+3]=255;
      }
    }
  }
  if(red&&!grid){ctx.fillStyle='#162333';ctx.fillRect(0,0,w,h)}
  else ctx.putImageData(red?(marsChart??=marsReliefMap(ctx,grid,w,h)):bChart,0,0);
  ctx.save();
  ctx.strokeStyle='#f3fbff35';ctx.lineWidth=1.3;
  ctx.beginPath();
  for(let i=1;i<12;i++){ctx.moveTo(i*w/12,0);ctx.lineTo(i*w/12,h)}
  for(let j=1;j<6;j++){ctx.moveTo(0,j*h/6);ctx.lineTo(w,j*h/6)}
  ctx.stroke();
  const pin=q=>mapPosition(q,w,h);
  ctx.font='bold 24px system-ui';ctx.textAlign='center';
  if(red){
    ctx.font='600 20px system-ui';
    ctx.textAlign='left';ctx.fillStyle='#fff2dc';
    ctx.fillText('N ↑',23,37);
    ctx.textAlign='center';ctx.fillText('0°',w*.5,h-17);
  }else{
    ctx.fillStyle='#d5e6ffbe';ctx.fillText('NIGHT',.115*w,.53*h);ctx.fillText('NIGHT',.885*w,.53*h);
    ctx.fillStyle='#622e299e';ctx.fillText('DAY',.5*w,.53*h);
  }
  const arc=moonLeg(observer,point);
  if(arc.angle>.001){
    ctx.lineJoin='round';ctx.beginPath();
    let prior=0;
    for(let j=0;j<=160;j++){
      const [u,v]=pin(moonAlong(arc,j/160));
      if(!j||abs(u-prior)>w/2)ctx.moveTo(u,v);
      else ctx.lineTo(u,v);
      prior=u;
    }
    ctx.lineWidth=7;ctx.strokeStyle='#05121acf';ctx.stroke();
    ctx.lineWidth=3.5;ctx.strokeStyle='#99fff1';ctx.stroke();
  }
  for(const z of sites)circle(ctx,...pin(z),7.7,'#fff9db','#372738c9',3);
  circle(ctx,...pin(observer),9.5,'#7effec','#09212e',3.3);
  const [x,y]=pin(point);
  for(const u of [x,x-w,x+w]){
    circle(ctx,u,y,17,null,'#132038bf',9);
    circle(ctx,u,y,17,null,'#fff',4);
    circle(ctx,u,y,3.5,'#ffffff');
  }
  ctx.restore();
}


// A color ramp and hill shading for navigation only. The readout
// interpolates the 1° field, independently of the shaded pixels.
function marsReliefMap(ctx,grid,w,h){
  const img=ctx.createImageData(w,h),v=img.data;
  const palette=[[-8500,34,27,49],[-5100,61,54,87],[-3300,94,78,95],[-500,152,85,68],
    [1400,188,103,66],[3050,220,145,87],[6200,243,184,130],[13400,253,219,183],[21000,255,244,229]];
  const a=(x,y)=>marsGlobal(grid,((x+.5)*360/w+180)%360,90-(y+.5)*180/h,1);
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const z=a(x,y);
    const dx=(a(x+1,y)-a(x-1,y)),dy=a(x,y+1)-a(x,y-1);
    const slope=(dx+.72*dy)/(1500+hypot(dx,dy));
    const light=clamp(.95+slope*.88,.36,1.32);
    let j=1;
    while(j<palette.length-1&&z>palette[j][0])j++;
    const lo=palette[j-1],hi=palette[j],u=clamp((z-lo[0])/(hi[0]-lo[0]));
    for(let c=0;c<3;c++)v[k+c]=lerp(lo[c+1],hi[c+1],u)*light;
    v[k+3]=255;
  }
  return img;
}

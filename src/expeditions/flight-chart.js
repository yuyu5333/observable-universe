'use strict';
// The chart uses the same orbital renderer and tangent frame as the
// descent. A preview has no effect on the route until Land here.
function cleanFlightPoint(q){
  if(q.id)return q;
  const lat=clamp(q.lat,-90,90),lon=((q.lon%360)+360)%360;
  return bZones.find(z=>abs(z.lat-lat)<1e-8&&abs(z.lon-lon)<1e-8)||{lat,lon};
}
function flightDestinationHash(q){
  if(q===bZones[0])return '';
  if(q.id)return '&zone='+q.id;
  return '&at='+[+q.lat.toFixed(9),+q.lon.toFixed(9)];
}
const flightElevation=q=>bAltitude(moonFrame(q.lat,q.lon));
function flightClimate(q){
  return bIllumination(flightElevation(q));
}
function setFlightDestination(path,q){
  const zone=path.legs.zone=cleanFlightPoint(q);
  const title=zone.name||'Selected site';
  const stop=key=>path.stops.find(p=>p.key===key);
  const night=flightClimate(zone)==='Night side';
  Object.assign(stop('orbit'),zone===bZones[0]?{
    title:'The edge of night',
    note:'Here the same side always faces the star. Choose a point on the globe or continue to Twilight ridge.'
  }:{
    title:night?'The dark hemisphere':flightClimate(zone)==='Day side'?'Facing the red dwarf':'The edge of night',
    note:'This model keeps one side facing the star. Ice, rock and atmosphere are all imagined.'
  });
  stop('ridge').title=title;
  stop('boots').note=night?'Use the helmet light to see the ground. The map can take you back into daylight.':
    'Walk, lift off or use the map to find a new vantage point. Look for the red dwarf in the sky.';
  path.chapter=null;
}
function flightLandingHit(c,x,y){
  const r=c.planetRange/bMetric.radius;
  const size=c.focal/sqrt(r*r-1);
  const n=bOrbitNormal(c,(x-c.cx)/size,(c.cy-y)/size,r);
  return n?cleanFlightPoint(moonAt(n)):null;
}
function flightPointBetween(a,b,t){
  if(t<=0)return a;
  if(t>=1)return b;
  return {lat:lerp(a.lat,b.lat,t),lon:a.lon+shortAngle((b.lon-a.lon)*RAD)*t/RAD};
}
function flightChartCamera(path=journey){
  const chart=path.chart;
  const mix=smooth(chart.progress);
  const c=interstellarCamera(path.time,path.stops,path.legs);
  if(!mix)return c;
  const wide=H<=470&&W>H*1.22;
  const short=H<610;
  const panel=min(340,max(246,W*.384));
  const cx=wide?(W-panel)/2:W/2;
  const cy=wide?H/2:short?H/2-31:H/2-35;
  const radius=wide?min((W-panel)*.4,H*.382):max(27,min(W*.377,.291*H,H/2-(short?134:175)));
  const q=flightPointBetween(moonAt(c.back),chart.point,mix);
  const frame=moonFrame(q.lat,q.lon);
  const range=c.planetRange*pow(bEyeDistance*bMetric.radius/c.planetRange,mix);
  c.eye=add(bCenter,frame.n,range);
  c.planetRange=range;
  c.starRange=hypot(...c.eye);
  c.back=frame.n;c.right=frame.e;c.up=mul(frame.s,-1);
  c.focal=lerp(c.focal,radius*sqrt(bEyeDistance*bEyeDistance-1),mix);
  c.cx=lerp(c.cx,cx,mix);c.cy=lerp(c.cy,cy,mix);
  return c;
}
function paintFlightSite(c,chart){
  if(chart.progress<.22)return;
  pen.save();
  pen.globalAlpha*=smooth((chart.progress-.22)/.78);
  const x=c.cx,y=c.cy;
  pen.lineCap='round';
  for(const [style,line] of [['#05101bd4',4],['#b4ffed',1.6]]){
    pen.lineWidth=line;pen.strokeStyle=style;
    pen.beginPath();
    for(let j=0;j<4;j++){
      const a=cos(j*TAU/4),b=sin(j*TAU/4);
      pen.moveTo(x+a*6,y+b*6);pen.lineTo(x+a*14,y+b*14);
    }
    pen.stroke();
    circle(pen,x,y,1.5,style);
  }
  pen.restore();
}
function flightChartReadout(){
  const p=journey.chart.point;
  const lat=abs(p.lat).toFixed(3)+'° '+(p.lat<0?'S':'N');
  const lon=(p.lon>=359.9995?0:p.lon).toFixed(3)+'° E';
  const title=p.name||'Custom site';
  const elevation=Number(flightElevation(p).toFixed(1));
  const label=elevation<0?'−'+abs(elevation).toFixed(1):'+'+elevation.toFixed(1);
  $('#chart-selection').textContent=title+' · Star '+label+'°';
  $('#chart-coords').textContent=lat+'   '+lon;
  for(const q of bZones)$('#chart-'+q.id).setAttribute('aria-pressed',q===p);
  dirty=true;
}
function openFlightChart(at){
  const path=journey;
  if(!path.active||path.route!=='proxima'||path.chart||visit.walk||path.time<bMetric.inbound)return;
  const before=path.paused;
  pauseJourney(true);showHover(null);
  path.chart={point:at||path.legs.zone,before,progress:still?1:0,turn:null,pointer:null};
  $('#journey').hidden=$('#journey-site').hidden=true;
  $('#flight-chart').hidden=false;
  $('main').classList.add('chart-open');
  flightChartReadout();
  canvas.focus({preventScroll:true});
}
function aimFlightChart(point){
  const c=journey.chart;
  if(!c||c.closing)return;
  const to=cleanFlightPoint(point);
  c.turn={from:c.point,to,t:0};
  if(still){c.point=to;c.turn=null;flightChartReadout()}
  dirty=true;
}
function resetFlightChart(){
  if(!journey.chart)return;
  journey.chart=null;
  canvas.classList.remove('dragging');
  $('#flight-chart').hidden=true;
  $('main').classList.remove('chart-open');
}
function closeFlightChart(apply){
  const c=journey.chart;
  if(!c||c.closing)return;
  const destination=c.turn?.to||c.point;
  c.closing=true;c.fly=apply;
  c.turn=c.pointer=null;
  if(apply){
    c.point=destination;
    setFlightDestination(journey,c.point);
    flightChartReadout();
    paintJourney(39.82);
    $('#journey-site').hidden=true;
  }
  if(still)advanceFlightChart(1);
  dirty=true;
}
function advanceFlightChart(dt){
  const c=journey.chart;
  if(c.closing){
    c.progress=max(0,c.progress-dt/.42);
    if(!c.progress){
      resetFlightChart();
      $('#journey').hidden=$('#journey-site').hidden=false;
      pauseJourney(c.fly?still:c.before);
      $('#journey-toggle').focus({preventScroll:true});
      save();
    }
    dirty=true;
    return;
  }
  if(c.progress<1){
    c.progress=min(1,c.progress+dt/.69);
    dirty=true;
  }
  if(c.turn){
    const turn=c.turn;
    turn.t=min(1,turn.t+dt/.57);
    c.point=cleanFlightPoint(flightPointBetween(turn.from,turn.to,smooth(turn.t)));
    if(turn.t===1)c.turn=null;
    flightChartReadout();
  }
}
function flightChartDown(e){
  let c=journey.chart;
  if(!c){
    if(immersive||visit.walk||journey.time<36.8||journey.time>=bMetric.entry)return false;
    const view=interstellarCamera(journey.time,journey.stops,journey.legs);
    const q=flightLandingHit(view,e.clientX,e.clientY);
    if(!q)return false;
    openFlightChart(q);
    return true;
  }
  if(c.closing||c.pointer)return true;
  const x=e.clientX,y=e.clientY;
  c.pointer={x,y,id:e.pointerId,moved:false};
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
  return true;
}
function flightChartMove(e){
  const c=journey.chart,p=c.pointer;
  if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.moved&&hypot(dx,dy)<3)return;
  c.turn=null;
  const lens=flightChartCamera();
  const pixel=sqrt(bEyeDistance*bEyeDistance-1)/lens.focal/RAD;
  c.point=cleanFlightPoint({lat:c.point.lat+dy*pixel,lon:c.point.lon-dx*pixel});
  p.moved=true;p.x=e.clientX;p.y=e.clientY;
  flightChartReadout();
}
function flightChartUp(e){
  const c=journey.chart,p=c.pointer;
  if(!p||p.id!==e.pointerId)return;
  canvas.classList.remove('dragging');
  c.pointer=null;
  if(p.moved||e.type!=='pointerup')return;
  const q=flightLandingHit(flightChartCamera(),e.clientX,e.clientY);
  if(q)aimFlightChart(q);
}
function flightChartKey(e,k){
  if(k==='escape'){e.preventDefault();closeFlightChart(false);return}
  if(k==='enter'&&!e.target.closest('button')){e.preventDefault();closeFlightChart(true);return}
  const d={arrowup:[1,0],arrowdown:[-1,0],arrowleft:[0,-1],arrowright:[0,1]}[k];
  if(!d||journey.chart.closing)return;
  e.preventDefault();
  const chart=journey.chart,p=chart.point,step=e.shiftKey?1:5;
  chart.point=cleanFlightPoint({lat:p.lat+d[0]*step,lon:p.lon+d[1]*step});
  chart.turn=null;flightChartReadout();
}
function bindFlightChart(){
  $('#journey-site').onclick=()=>openFlightChart();
  $('#chart-confirm').onclick=()=>closeFlightChart(true);
  $('#chart-cancel').onclick=()=>closeFlightChart(false);
  for(const q of bZones)$('#chart-'+q.id).onclick=()=>aimFlightChart(q);
}

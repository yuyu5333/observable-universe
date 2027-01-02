'use strict';
function marsLocation(s,q=expeditionPoint(s)){
  if(s.sunWatch||s.transit)return {title:'Jezero · Sol 397',sol:397};
  const region=marsWindow(q);
  if(region===marsWindows[0]){
    const near=s.planet.marker&&hypot(...surfaceXZ(s.planet.marker,q))<1000;
    if(near)return {title:'Jezero · Sol '+s.planet.sol,sol:s.planet.sol};
    const pixel=jezeroPixel(q);
    if(pixel.x>0&&pixel.x<34000&&pixel.z>0&&pixel.z<31000)return {title:'Jezero'};
  }else if(region){
    const site=marsSites[marsWindows.indexOf(region)-1];
    if(site)return {title:site.name};
  }
  return {title:'Mars'};
}
function visitIngenuity(s){
  if(s.sortie)sortieView(s,'follow');
  else requestExpedition('ingenuity');
}
async function joinDepot(s){
  if(s.depot){walkPanel(s,'samples');return}
  const button=$('#walk-depot');
  button.disabled=true;
  try{
    await Promise.all([depotAsset(),loadMarsTraverse()]);
    if(visit.walk!==s)return;
    const place=depotSite(0);
    const distance=hypot(...surfaceXZ(expeditionPoint(s),place));
    if(distance<.5&&!s.flight)requestExpedition(depotWalk.id,{start:'ground'});
    else startPlanetTrip(s,place);
  }catch{
    if(visit.walk===s)statusMsg('Sample log unavailable. Check your connection and retry.');
  }finally{button.disabled=false}
}
function expeditionBook(s,panel){
  const sections=[
    [$('#mars-chart'),$('#field-world'),()=>expeditionChart(s)],
    [$('#mars-log'),$('#jezero-log'),()=>roverLog(s)],
    [$('#mars-rotor'),$('#air-log'),()=>openFlightLog(s)]
  ];
  function select(i){
    sections.forEach(([tab,box],k)=>{
      box.hidden=k!==i;tab.setAttribute('aria-pressed',k===i);
    });
    sections[i][2]();
  }
  sections.forEach(([tab],i)=>{tab.onclick=()=>select(i)});
  const globe=panel==='moon'||!marsLocation(s).title.startsWith('Jezero');
  select(panel==='air'?2:panel==='log'?1:globe?0:1);
}
function openFlightLog(s){
  const active=()=>visit.walk===s&&s.info==='field'&&!$('#air-log').hidden;
  const note=$('#air-note');
  if(typeof flightBook==='function'){flightBook(s);return}
  for(const item of $('#air-log').children||[])item.hidden=item!==note;
  note.textContent='Reading NASA flight tracks…';
  needSurfaceScript('ingenuity',()=>typeof flightBook==='function').then(()=>{
    if(active())flightBook(s);
  },()=>{
    if(active())note.textContent='Flight log unavailable. Select Ingenuity to retry.';
  });
}
function roverLog(s){
  $('#jezero-phobos').onclick=()=>requestExpedition(phobosEvent.id);
  $('#jezero-depot').onclick=()=>joinDepot(s);
  $('#jezero-tubes').onclick=()=>requestExpedition(depotWalk.id,{start:'ground'});
  const note=$('#jezero-note'),log=$('#jezero-log');
  const active=()=>visit.walk===s&&s.info==='field'&&!log.hidden;
  for(const node of log.children||[])node.hidden=node!==note&&typeof jezeroRoute==='undefined';
  if(typeof jezeroRoute==='undefined'){
    note.textContent='Opening the Perseverance route…';
    loadMarsTraverse().then(()=>{if(active())roverLog(s)}).catch(()=>{
      if(active())note.textContent='Rover record unavailable. Select Perseverance to retry.';
    });
    return;
  }
  if(!s.ground.basin&&!s.jezeroChart){
    loadSurfaceTile(jezeroBasin).then(grid=>{
      s.jezeroChart=grid;
      if(active())roverLog(s);
    }).catch(()=>{});
  }
  const rows=jezeroRoute.stops,slider=$('#jezero-sol'),canvas=$('#jezero-map');
  slider.max=rows.length-1;
  const stops=rows.map(([,lon,lat])=>jezeroPlot(jezeroPixel({lon,lat})));
  const anchors=$('#jezero-anchors');
  anchors.replaceChildren();
  for(const [i,sol] of [13,430,700,1000].entries()){
    const b=document.createElement('button');
    b.textContent='Sol '+sol;
    b.onclick=()=>choose(rows.findIndex(a=>a[0]===sol));
    anchors.append(b);
  }
  function choose(index){
    const [sol,lon,lat,height,yaw,distance]=rows[index];
    slider.value=s.lastSolIndex=index;
    slider.setAttribute('aria-valuetext','Sol '+sol);
    $('#jezero-meter b').textContent='Sol '+sol;
    $('#jezero-meter span').textContent=moonRange(distance)+' driven · '+round(height).toLocaleString('en-US')+' m';
    const visitButton=$('#jezero-visit');
    visitButton.textContent='Join on sol '+sol;
    bindPlanetTrip(s,$('#jezero-fly'),{sol,lon,lat,name:'Sol '+sol});
    visitButton.onclick=()=>requestExpedition('jezero',{sol,start:'ground'});
    drawJezeroMap(s,canvas,stops,index);
  }
  slider.oninput=()=>choose(+slider.value);
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;
    let k=0,best=Infinity;
    for(let i=0;i<stops.length;i++){
      const d=hypot(stops[i][0]-x,stops[i][1]-y);
      if(d<best){k=i;best=d}
    }
    choose(k);
  };
  $('#jezero-note').innerHTML='267 recorded stops through sol 1000. Tap the path or slide to a different day. Gaps in the <a href="https://science.nasa.gov/mission/mars-2020-perseverance/location-map/" target="_blank" rel="noopener">NASA record</a> remain open.';
  choose(s.lastSolIndex??max(0,rows.findIndex(row=>row[0]===s.planet.sol)));
}
function jezeroPlot({x,z}){
  return [(x-5840)/11.5,(z-9509)/11.5];
}
function jezeroBase(s,w,h){
  const basin=s.ground.basin||s.jezeroChart;
  if(!basin)return null;
  if(s.reliefMap)return s.reliefMap;
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const p=cv.getContext('2d');
  if(!p?.createImageData)return null;
  const im=p.createImageData(w,h),v=im.data;
  const sample=(x,y)=>jezeroSample(jezeroBasin,basin,5840+11.5*x,9509+11.5*y)??-2570;
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const a=sample(i,j),dx=sample(i+1,j)-a,dz=sample(i,j+1)-a;
    const t=clamp(.45+(a+2475)/226);
    const light=clamp(.54+.22*(dx+dz),.16,1.17);
    const band=abs(a-round(a/25)*25)<.53?8:0;
    v[k]=(99+119*t)*light+band;v[k+1]=(70+73*t)*light+band;v[k+2]=(57+34*t)*light+band;v[k+3]=255;
  }
  p.putImageData(im,0,0);
  return s.reliefMap=cv;
}
function drawJezeroMap(s,canvas,stops,index){
  const p=canvas.getContext('2d');
  if(!p)return;
  const w=canvas.width,h=canvas.height,base=jezeroBase(s,w,h);
  if(base)p.drawImage(base,0,0);else{p.fillStyle='#211b1b';p.fillRect(0,0,w,h)}
  const stop=jezeroRoute.stops[index][0];
  const [u,v]=stops[0];
  p.save();p.lineCap='round';p.lineJoin='round';
  for(const travel of [false,true]){
    p.beginPath();
    for(const line of jezeroRoute.legs){
      if((line[0]<=stop)!==travel)continue;
      for(let i=1;i<line.length;i+=2){
        const x=u+line[i]/115,y=v+line[i+1]/115;
        if(i===1)p.moveTo(x,y);else p.lineTo(x,y);
      }
    }
    p.strokeStyle='#120d10d9';p.lineWidth=9;p.stroke();
    p.strokeStyle=travel?'#88ffec':'#e9d6bcad';p.lineWidth=travel?5:3.5;p.stroke();
  }
  p.fillStyle='#e0fff9';p.font='500 23px system-ui';p.textAlign='left';
  p.fillText('N ↑',26,42);p.fillText('1 km',27,h-38);p.fillRect(28,h-26,1000/11.5,4);
  for(const k of [0,stops.length-1])circle(p,...stops[k],8,'#ffe1b1','#30252a',3);
  const pos=jezeroPlot(jezeroPixel(expeditionPoint(s)));
  if(pos[0]>0&&pos[1]>0&&pos[0]<w&&pos[1]<h)circle(p,...pos,9,'#fff','#161d28',4);
  const [x,y]=stops[index];
  circle(p,x,y,17,'#06131ecf','#9affee',4);circle(p,x,y,6,'#9affee');
  p.restore();
}

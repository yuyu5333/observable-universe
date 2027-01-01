'use strict';
function addLunarMatches(items,text,exact){
  const key=moonNameKey(text);
  if(key.length<3||/^\d+$/.test(key))return items;
  if(!window.LUNAR_PLACES){
    if(!moonNames.failed&&!moonNames.loading)needMoonNames(ok=>{
      if(ok&&!matches.hidden&&search.value)listMatches();
    });
    return items;
  }
  const places=findMoonPlaces(text,5);
  if(!places.length)return items;
  const linked=places.map(p=>({id:'lunar-'+p.id,name:p.name,kind:p.kind,en:'Moon · '+moonCoords(p),atlasFeature:p}));
  // A star and a crater can have the same name. Retain both destinations
  // and keep an exact existing visit (e.g. a mission alias) first.
  if(!exact&&(places[0].key===key||places[0].other===key||/\b(crater|lunar|moon)\b/i.test(text)))items.unshift(linked.shift());
  return items.concat(linked);
}
function openMoonAtlas(id){
  if(!flags.model){statusMsg('Enable Simulated structures to explore the Moon.');return}
  if($('#walk-picker').open)$('#walk-picker').close();
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();resetPilot();clearTimeout(saveTimer);
  if(m31.active)m31Frame(false);
  restoreVisit(new URLSearchParams({visit:lunarAtlas.id,place:id||''}));
  dirty=true;lastHud=-1;
}
function moonFocusPlace(s,d){
  closeMoonLookup();
  const q=moonNamedPoint(d);
  s.chart=moonChartView(q,moonFeatureZoom(d));
  moonSelect(s,q);
  $('#moon-chart').focus({preventScroll:true});
  save();
}
function closeMoonLookup(){
  const input=$('#moon-lookup');
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
  input.value='';$('#moon-hits').hidden=true;
}
function moonAtlasInit(s){
  s.chartHits=[];s.mapInput=null;s.chart=null;
  if(s.mapChoice?.feature)s.chart=moonChartView(s.mapChoice,moonFeatureZoom(s.mapChoice.feature));
  closeMoonLookup();
  const token=s.lookup={rows:[],cursor:0};
  needMoonNames(ok=>{
    if(visit.walk!==s||s.info!=='moon'||token!==s.lookup)return;
    if(s.atlasId){
      const d=ok&&moonPlaceById(s.atlasId);
      s.atlasId=null;
      if(d)moonFocusPlace(s,d);
    }
    if(!$('#moon-hits').hidden)moonSuggestions(s);
    s.world.chartKey=null;dirty=true;
  });
}
function moonSuggestCursor(s,n){
  const {rows}=s.lookup;
  if(!rows.length)return;
  const k=s.lookup.cursor=(n+rows.length)%rows.length;
  $$('#moon-hits button').forEach((el,i)=>{
    el.setAttribute('aria-selected',k===i);
    if(k===i){
      const list=$('#moon-hits');
      if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop;
      if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight;
    }
  });
  $('#moon-lookup').setAttribute('aria-activedescendant','moon-place-'+rows[k].id);
}
function moonSuggestions(s){
  const input=$('#moon-lookup'),list=$('#moon-hits'),q=input.value.trim();
  const rows=s.lookup.rows=q?findMoonPlaces(q,8):
    [6163,1296,5450,3685,6440,4004,6108,3691].map(moonPlaceById).filter(Boolean);
  list.replaceChildren();list.hidden=false;
  input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');
  if(!rows.length){
    const msg=document.createElement('span');
    msg.textContent=moonNames.loading?'Loading place names…':!moonNames.rows?'Names unavailable. Reopen the map to retry.':'No matches. Try Tycho or Imbrium.';
    list.append(msg);return;
  }
  rows.forEach((d,i)=>{
    const b=document.createElement('button'),title=document.createElement('span'),kind=document.createElement('small');
    b.id='moon-place-'+d.id;b.setAttribute('role','option');b.tabIndex=-1;
    title.textContent=d.name;kind.textContent=d.alias||d.kind+(d.km?' · '+moonRange(d.km*1000):'');
    if(moonInsetAt(d)){
      const hd=document.createElement('span');
      hd.className='moon-badge';hd.textContent='HD';title.append(hd);
    }
    b.append(title,kind);
    b.onmousedown=e=>e.preventDefault();
    b.onpointermove=e=>{if(e.pointerType==='mouse')moonSuggestCursor(s,i)};
    b.onclick=()=>moonFocusPlace(s,d);
    list.append(b);
  });
  list.scrollTop=0;
  moonSuggestCursor(s,0);
}
function moonLookupEvents(){
  const field=$('#moon-lookup'),hits=$('#moon-hits');
  field.oninput=field.onfocus=()=>{if(visit.walk?.info==='moon')moonSuggestions(visit.walk)};
  document.addEventListener('pointerdown',e=>{
    if(!hits.hidden&&!e.target.closest('#moon-find'))closeMoonLookup();
  });
  field.onkeydown=e=>{
    e.stopPropagation();
    const s=visit.walk;
    if(!s||s.info!=='moon'||e.isComposing)return;
    const k=e.key;
    if(k==='Tab'){closeMoonLookup();return}
    if(!['ArrowUp','ArrowDown','Enter','Escape'].includes(k))return;
    e.preventDefault();
    if(k==='Escape'){
      closeMoonLookup();$('#moon-chart').focus({preventScroll:true});return;
    }
    if(hits.hidden)moonSuggestions(s);
    const {cursor,rows}=s.lookup;
    if(k==='Enter'){if(rows[cursor])moonFocusPlace(s,rows[cursor]);return}
    moonSuggestCursor(s,cursor+(k==='ArrowDown'?1:-1));
  };
}
function moonHeightLabel(value){
  return (value>0?'+':'')+round(value).toLocaleString('en-US')+' m';
}
function drawMoonSection(s,u=.5){
  if(!s?.section)return;
  const {span,samples,coarse}=s.section;
  const i=round(clamp(u)*(samples.length-1));
  const height=(coarse[i]?'≈ ':'')+moonHeightLabel(samples[i]);
  $('#moon-elevation').textContent=height;
  $('#moon-section-span').textContent=i===(samples.length>>1)?moonRange(span)+' across':moonRange(abs(i/(samples.length-1)-.5)*span)+' from center';
  const cv=$('#moon-section'),ctx=cv.getContext('2d');
  const hi=max(...samples),lo=min(...samples);
  cv.setAttribute('aria-label',(coarse.some(Boolean)?'Includes overview terrain · ':'')+'West to east · '+moonRange(span)+' · '+moonHeightLabel(lo)+' to '+moonHeightLabel(hi));
  if(!ctx)return;
  const w=cv.width,h=cv.height;
  const x=k=>w*k/(samples.length-1),y=k=>12+(hi-samples[k])*(h-26)/max(1,hi-lo);
  ctx.clearRect(0,0,w,h);ctx.beginPath();
  ctx.strokeStyle='#a2c9df3a';ctx.lineWidth=1.5;
  for(let j=1;j<=3;j++){ctx.moveTo(0,h*j/4);ctx.lineTo(w,h*j/4)}
  ctx.stroke();ctx.beginPath();
  samples.forEach((a,k)=>k?ctx.lineTo(x(k),y(k)):ctx.moveTo(x(k),y(k)));
  ctx.strokeStyle='#83d8eb';ctx.lineWidth=3;ctx.lineJoin='round';ctx.stroke();
  ctx.lineTo(w,h);ctx.lineTo(0,h);
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#5bc8ea65');grad.addColorStop(1,'#5bc8ea06');
  ctx.fillStyle=grad;ctx.fill();
  ctx.strokeStyle='#ffcd83a8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x(i),0);ctx.lineTo(x(i),h);ctx.stroke();
  ctx.fillStyle='#ffcd83';ctx.beginPath();ctx.arc(x(i),y(i),6,0,TAU);ctx.fill();
}
function moonAtlasDetail(s,q){
  const f=q.feature,link=$('#moon-reference');
  const def=moonInsetAt(q);
  moonInsetButton(s,$('#moon-map-hd'),def);
  link.hidden=!f;
  if(f)link.href='https://planetarynames.wr.usgs.gov/Feature/'+f.id;
  else link.removeAttribute('href');
  const type=Number.isInteger(s.mapChoice)?'Landing site':abs(q.lon)<=90?'Near side':'Far side';
  $('#moon-kind span').textContent=f?f.kind+(f.km?' · '+moonRange(f.km*1000):' · Size unknown'):type;
  const ready=!!moonField.grid;
  $('#moon-profile').hidden=!ready;
  $('#moon-survey').hidden=!f;
  $('#moon-survey').disabled=!ready;
  if(ready&&moonStreaming()){
    if(Number.isInteger(s.mapChoice))lunarHeights(lunarSites[s.mapChoice]);
    else if(f&&!moonNativeAt(q)&&s.plannedArea!==q){
      s.plannedArea=q;
      setTimeout(()=>{
        if(visit.walk===s&&s.info==='moon'&&s.mapChoice===q)requestMoonRegion(q);
        else if(s.plannedArea===q)s.plannedArea=null;
      },220);
    }
  }
  s.section=ready?moonSection(q):null;
  if(ready)drawMoonSection(s);
}
function moonRefreshChart(s,draft=false){
  if(visit.walk!==s||s.info!=='moon')return;
  moonDrawChart(s,moonLeg(s.world.point,moonDestination(s.mapChoice)),draft);
  if(draft){
    clearTimeout(s.redrawAtlas);
    s.redrawAtlas=setTimeout(()=>moonRefreshChart(s),125);
  }
}
function moonAtlasZoom(s,dir,u,v,draft=false){
  if(!s||s.info!=='moon')return;
  const target=u===undefined?moonDestination(s.mapChoice):moonChartPoint(s.chart,u,v);
  const prev=s.chart;
  const z=prev?.zoom||1;
  const zoom=dir>0?2**(floor(Math.log2(z)+.001)+1):dir<0?2**(Math.ceil(Math.log2(z)-.001)-1):1;
  s.chart=moonZoomChart(prev,target,zoom,u,v);
  if(u===undefined&&prev&&s.chart){
    const [x,y]=moonChartProject(prev,target);
    if(x>.04&&x<.96&&y>.06&&y<.94)s.chart=moonChartView(target,s.chart.zoom);
  }
  moonRefreshChart(s,draft);
}
function moonChartPick(s,u,v,w){
  const px=u*960,py=v*480;
  for(const {box,x,y,value} of s.chartHits){
    const [a,b,c,d]=box;
    if(px>=a&&px<=c&&py>=b&&py<=d||hypot(px-x,py-y)<15){
      if(value.id)moonFocusPlace(s,value);
      else moonSelect(s,value);
      return;
    }
  }
  if(!s.chart){moonSelect(s,moonPickPoint(u,v,w));return}
  let val=moonChartPoint(s.chart,u,v),distance=12;
  lunarSites.forEach((p,i)=>{
    const [a,b]=moonChartProject(s.chart,p),r=hypot(a-u,.5*(b-v))*w;
    if(r<distance){val=i;distance=r}
  });
  moonSelect(s,val);
}
function moonAtlasEvents(){
  moonLookupEvents();
  const cv=$('#moon-chart'),section=$('#moon-section');
  const x=e=>(e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.getBoundingClientRect().width;
  const uv=e=>{
    const r=cv.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];
  };
  section.onpointermove=e=>drawMoonSection(visit.walk,x(e));
  section.onpointerleave=()=>drawMoonSection(visit.walk);
  for(const [name,dir] of [['plus',1],['minus',-1],['global',0]]){
    $('#moon-'+name).onclick=()=>moonAtlasZoom(visit.walk,dir);
  }
  cv.onkeydown=moonChartKey;
  cv.onclick=e=>{
    const s=visit.walk;
    if(s?.info!=='moon'||s.mapInput?.moved)return;
    moonChartPick(s,...uv(e),cv.getBoundingClientRect().width);
  };
  cv.onwheel=e=>{
    const s=visit.walk;
    if(s?.info!=='moon'||!e.deltaY)return;
    e.preventDefault();e.stopPropagation();
    const t=performance.now();
    if(s.zoomAt&&t-s.zoomAt<110)return;
    s.zoomAt=t;moonAtlasZoom(s,-e.deltaY,...uv(e),true);
  };
  cv.onpointerdown=e=>{
    const s=visit.walk;
    if(s?.info!=='moon'||e.button!==0)return;
    cv.setPointerCapture(e.pointerId);
    if(!s.mapInput?.points.size)s.mapInput={points:new Map(),moved:false,map:s.chart};
    const action=s.mapInput;
    action.points.set(e.pointerId,uv(e));
    if(action.points.size===1)action.start=uv(e);
    if(action.points.size===2){
      const [[a,b],[c,d]]=[...action.points.values()];
      action.moved=true;
      action.zoom=s.chart?.zoom||1;
      action.gap=max(.005,hypot(c-a,(d-b)*.5));
      action.map=s.chart;
      action.anchor=[(a+c)*.5,(b+d)*.5];
    }
  };
  cv.onpointermove=e=>{
    const s=visit.walk,a=s?.mapInput;
    if(s?.info!=='moon'||!a?.points.has(e.pointerId))return;
    const [u,v]=uv(e);
    a.points.set(e.pointerId,[u,v]);
    if(a.points.size>=2){
      const [[i,j],[x,y]]=[...a.points.values()];
      const z=a.zoom*hypot(i-x,(j-y)*.5)/a.gap;
      const target=moonChartPoint(a.map,...a.anchor);
      s.chart=moonZoomChart(a.map,target,z>1.25?max(2,z):1,...a.anchor);
    }else{
      const dx=a.start[0]-u,dy=(a.start[1]-v)*.5;
      if(!a.map||!a.moved&&hypot(dx,dy)*cv.clientWidth<5)return;
      s.chart=moonShiftChart(a.map,dx,dy);
    }
    a.moved=true;
    if(!a.paint)a.paint=requestAnimationFrame(()=>{
      a.paint=null;
      if(a.points.size&&s.mapInput===a)moonRefreshChart(s,true);
    });
  };
  cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
    const s=visit.walk,a=s?.mapInput;
    if(!a?.points.delete(e.pointerId))return;
    if(a.points.size===1){a.start=a.points.values().next().value;a.map=s.chart}
    if(!a.points.size&&a.moved)moonRefreshChart(s,true);
  };
}

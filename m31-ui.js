'use strict';
const m31Tag=(type,text)=>'<span class="ev-'+type+'">'+text+'</span>';
const m31Row=(k,v)=>'<div class="measure">'+k+'<b>'+v+'</b></div>';
function m31RowUrl(i){
  const a=catalogOf(i),j=rowOf(i);
  const query=i<M31_W
    ?{'-source':'J/AJ/152/62/catalog',LGGS:m31Name(i).slice(5),'-out':'LGGS,RAJ2000,DEJ2000,Vmag,e_Vmag,B-V,e_B-V,Cwd,Mm,SpT,r_SpT'}
    :{'-source':'J/ApJS/215/9/table5','-c':a[j].toFixed(10)+' +'+a[j+1].toFixed(10),'-c.rs':'.05','-out':'RAJ2000,DEJ2000,F475W,F814W,q_F475W,q_F814W,s_F475W,s_F814W'};
  return 'https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?'+new URLSearchParams(query).toString().replaceAll('+','%20');
}
function m31Details(o){
  selected=o;showHover(null);dirty=true;
  const star=o.source!==undefined;
  if(star&&o.source!==m31.source)m31Target(o.source);
  if(!star)m31Target(m31.source,o.planet);
  let title=o.name,body,action,fly;
  if(star){
    const i=o.source,a=catalogOf(i),j=rowOf(i),info=window.m31WideInfo(i);
    const err=n=>' ± '+n.toFixed(3);
    const membership=['Unclassified','Confirmed','Possible','Unknown'][info?.membership||0];
    body='<div class="sub">'+(i===M31_ANCHOR?'M1.5 I · Red supergiant':info?'Local Group Galaxies Survey':'Hubble / ACS · Local field index')+'</div>'+
      m31Row('RA · J2000',a[j].toFixed(7)+'°')+m31Row('Dec · J2000','+'+a[j+1].toFixed(7)+'°')+
      m31Row(info?'V magnitude':'F475W · Vega',a[j+2].toFixed(3)+(info?err(info.vError):''))+
      m31Row(info?'B − V':'F814W · Vega',a[j+3].toFixed(3)+(info?err(info.bvError):''))+
      m31Row('M31 membership',info?membership:'Unverified')+
      '<a class="survey-link" target="_blank" rel="noreferrer noopener" href="'+m31RowUrl(i)+'">View VizieR data (TSV) ↗</a>'+
      '<p>'+m31Tag('inf','Inferred')+' depth from an inclined disk. '+(flags.model?m31Tag('sim','Simulated')+' thickness, stellar surface and planetary system.':'Only the estimated disk plane is shown.')+'</p>';
    if(fieldRadius()>2800){
      action='Fly to star field';fly=()=>m31Go(i<M31_W&&i!==M31_ANCHOR?2100:460,i);
    }else if(flags.model&&fieldRadius()<m31Sys().span*1.75&&fieldRadius()>m31Sys().span*.15){
      action='Approach star';fly=()=>m31Go(m31Sys().span*.037,i,-1);
    }else{
      action=flags.model?'Fly to simulated system':'Center on source';
      fly=()=>m31Go(flags.model?m31System(i).span:42,i,-1,flags.model?M31_POSE:null);
    }
  }else{
    const w=m31Sys().worlds[o.planet],close=m31.planet===w.k&&fieldRadius()<m31Sys().span*.2;
    body='<div class="sub">Hypothetical planet · '+(w.k+1)+' of '+m31Sys().worlds.length+'</div>'+
      m31Row('Host source',m31Name(m31.source))+m31Row('Model orbit',(w.a/AU).toFixed(2)+' AU')+
      '<p>This world is fictional. Its existence, orbit, size and appearance are simulated. The host’s sky position and photometry come from a stellar catalog.</p>';
    action=close?'Return to system':'Approach planet';
    fly=()=>close?m31Go(m31Sys().span):visitM31Body(w.k);
  }
  detail.innerHTML='<div class="category">'+m31Tag(star?'obs':'sim',star?'OBSERVED · '+o.kind:'SIMULATED')+'</div>'+
    '<button aria-label="Close details" class="close">'+icon('close')+'</button><h2>'+title+'</h2>'+body+'<button class="fly">'+icon('locate')+action+'</button>';
  detail.hidden=false;detail.scrollTop=0;
  $('.close').onclick=dismiss;$('.fly').onclick=fly;save();
}
function m31ShowInfo(){
  if(fieldRadius()>7000){openManual(true);return}
  const planet=m31World();
  selectObject(planet?.object&&fieldRadius()<m31Sys().span*.5?planet.object:m31CatalogObject(m31.source));
}
function m31BodyPicker(){
  const strip=$('#m31-worlds');
  strip.hidden=!m31PickerVisible();
  if(strip.hidden)return;
  const sys=m31Sys();
  if(strip.source!==sys.i){
    strip.source=sys.i;
    strip.replaceChildren();
    strip.choices=[null,...sys.worlds].map((w,i)=>{
      const item=document.createElement('button');
      const name='Visit '+(w?w.name:'host star');
      item.setAttribute('aria-label',name);
      item.title=name+(w?' · '+(w.a/AU).toFixed(2)+' AU · Simulated':'');
      item.onclick=()=>visitM31Body(i-1);
      const thumb=document.createElement('canvas');
      thumb.setAttribute('aria-hidden','true');thumb.width=thumb.height=84;
      const ctx=thumb.getContext('2d');
      if(ctx){
        if(w)drawExoworld(ctx,w.seed,w.type,42,42,w.type==='ringed'?18:29,
          {light:[-.48,-.48,.734],tilt:-.38,spin:0,opening:.43});
        else drawExostar(ctx,sys.seed,m31Index(sys.i),42,42,27,camera(0,0,1,2.65,.35,3.2,O,-.12));
      }
      item.append(thumb);strip.append(item);
      return item;
    });
    strip.activeIndex=null;
  }
  const pick=fieldRadius()<sys.span*.68?m31.planet+1:-1;
  if(strip.activeIndex!==pick){
    strip.activeIndex=pick;
    strip.choices.forEach((item,i)=>item.setAttribute('aria-pressed',i===pick));
  }
}
function m31Hud(c){
  m31BodyPicker();
  const r=c.span,sys=m31Sys(),world=m31World(),system=r<sys.span*6,close=world&&c.zoom>.42;
  const inner=r<sys.span*.37&&!world;
  const phase=close?4:system?3:r<30?2:r<7300?1:0;
  const host=m31Short(m31.source),isAnchor=m31.source===M31_ANCHOR;
  const band=m31.band;
  const title=close?world.name:!phase?'Andromeda':phase===1?(isAnchor||m31.source>=M31_W?'Hubble star field':'LGGS star field'):
    inner||phase===2||!flags.model?(isAnchor?'Red supergiant':'Stellar source'):'Planetary system';
  const eyebrow=band?'M31  ·  WISE W'+band+'  ·  '+(band===1?'3.4':'12')+' μm':close?'M31  ·  Simulated planet':!phase?'Messier 31  ·  Local Group':
    phase===1?'M31  ·  '+(isAnchor||m31.source>=M31_W?'HST / PHAT':'LGGS'):
    inner&&flags.model?'M31  ·  Simulated surface':phase===3&&flags.model?'M31  ·  Simulated orbits':'M31  ·  Catalog source';
  const note=band?'Projected infrared brightness':!phase?'2.5 million ly from Earth':phase===1?'Select a star to redirect':close?'Model orbit '+(world.a/AU).toFixed(1)+' AU':host;
  const metric='View radius ≈ '+formatRadius(r);
  const showBands=!!gpu.volume&&m31.infrared&&r>=8800&&r<M31_OUT;
  const hash=[title,eyebrow,metric,note,flags.model,phase,host,showBands,mobile()].join('|');
  if(lastHud!==hash){
    lastHud=hash;
    $('#m31-bands').hidden=!showBands;
    $('main').classList.toggle('band-view',!!band);
    for(const [id,value] of [['all',0],['w1',1],['w3',3]])$('#band-'+id).setAttribute('aria-pressed',value===band);
    $('#english').textContent=band?eyebrow:eyebrow.toUpperCase();
    $('#current').textContent=title;
    $('#metric').innerHTML=metric+'<span>'+note+'</span>';
    $('#inf-note').textContent=band?'Disk projection':'Depth in the disk';
    $('#obs-note').textContent=band?'WISE W'+band+' brightness':!phase?(flags.model&&m31.infrared&&gpu.volume?'Stars · WISE W1 + W3':'Sky positions · photometry'):phase===1?'Positions · photometry':'Host position · photometry';
    $('#sim-note').textContent=band?'Display color only':!flags.model?'Off':system?'Star · planets · orbits':r<30?'Star surface · planets':'Thickness · color · shadows';
    $('#route-system').textContent=flags.model?'Planetary system':'Source';
    $('#m31-next').textContent=!flags.model?'Show simulation':close||inner?'System view':phase===3?'Visit planet':phase===0?'Enter star field':'Fly to system';
    $('#route button[data-step="0"]').textContent=mobile()?'M31':'Andromeda';
    $$('#route button[data-step]').forEach(el=>el.setAttribute('aria-current',Number(el.dataset.step)===min(3,phase)));
  }
  const stops=[M31_OUT,M31_DISK,m31Field(),13,sys.span];
  let segment=0;
  while(segment<3&&r<stops[segment+1])segment++;
  const t=clamp(Math.log(r/stops[segment])/Math.log(stops[segment+1]/stops[segment]));
  $('#route-cursor').style.left=(segment+t)*25+'%';
}
function m31Next(){
  const sys=m31Sys(),r=fieldRadius();
  if(!flags.model){m31.band=0;$('#model').checked=true;$('#model').onchange({target:$('#model')});return}
  if(r>7300)m31Go(m31Field());
  else if(r>=sys.span*6||r<sys.span*.37||m31Offsets(r).zoom>.42)m31Go(sys.span,m31.source,-1,M31_POSE);
  else visitM31Body((m31World()||sys.worlds.find(w=>w.type==='ringed')).k);
}
function m31Search(q){
  if(!M31_COUNT)return [];
  const phat=/^(?:phat|phatfield)#?(\d+)$/.exec(q);
  if(phat){
    const n=Number(phat[1])-1;
    if(n>=0&&n<M31_COUNT-M31_W)return [m31CatalogObject(M31_W+n)];
  }
  if(q==='phat'||q==='hst')return [m31CatalogObject(M31_W+21)];
  if(q==='lggs'||q==='redsupergiant'||q==='m1.5i')return [m31CatalogObject(M31_ANCHOR)];
  if(!/^(lggs)?j00\d{3}/.test(q))return [];
  const hits=[];
  for(let i=0;i<M31_W&&hits.length<10;i++){
    if(window.m31WideId(i).toLowerCase().replace(' ','').includes(q))hits.push(m31CatalogObject(i));
  }
  return hits;
}
$('#m31-open').onclick=()=>{closeSearch();closeOptions();approach(M31,true)};
$('#provenance').onclick=()=>openManual(true);
$('#route-group').onclick=()=>m31Go(M31_OUT,m31.source,-1,null,true);
$('#route-disk').onclick=()=>m31Go(M31_DISK,m31.source,-1,M31_POSE);
$('#route-field').onclick=()=>m31Go(m31Field());
$('#route-star').onclick=()=>m31Go(13);
$('#route-system').onclick=()=>m31Go(flags.model?m31Sys().span:3,m31.source,-1,M31_POSE);
$('#m31-next').onclick=m31Next;

function setM31Band(band){
  if(!m31.active||!m31.infrared||fieldRadius()<8800)return;
  haltFlight();stopMove();setSpin(false);dismiss();closeSearch();closeOptions();
  m31.band=band;m31.point=null;dirty=true;save();
}
$('#band-all').onclick=()=>setM31Band(0);
$('#band-w1').onclick=()=>setM31Band(1);
$('#band-w3').onclick=()=>setM31Band(3);

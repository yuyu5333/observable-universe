'use strict';
// Angles here are planetocentric in the Phobos body frame. Stickney's
// nominal 1° N, 49° W center guides a sightline, not a surveyed pin.
const stickneyAim={lat:1,lon:-49};
const studyLayers={lit:'study-lit',hrsc:'study-hrsc',radius:'study-radius-map'};
function phobosStudyHash(study){
  if(!study)return '';
  return '&phobos='+[+study.lat.toFixed(4),+study.lon.toFixed(4),+study.zoom.toFixed(3),study.mode].join(',');
}
function studyBounds(){
  const side=H<=575&&W>=520;
  const panel=side?clamp(W*.365,225,312):0;
  const room=side?W-panel-26:W;
  const tiny=H<=513;
  const top=side?0:W<700||H<670?59:85;
  const bottom=side?0:tiny?105:W<=438?192:164;
  const size=min(.81*room,(H-top-bottom)*.92);
  const x=room/2,y=top+(H-top-bottom)/2;
  return {x,y,panel,size:max(48,size)};
}
function studyPose(base,study){
  const t=smooth(study.progress),layout=studyBounds();
  const pin=$('#study-pin');
  $('#phobos-study').style.setProperty('--study-width',layout.panel+'px');
  pin.style.left=layout.x+'px';pin.style.top=layout.y+'px';pin.hidden=t<1;
  if(!t)return base;
  const {meridian,axes,orbit}=phobosCourse;
  const eye=add(mul(base.anchor.n,(base.height+marsDatum+1.66)*.001),axes.n,-orbit);
  const start=moonAt(eye),lon=meridian+180+study.lon;
  const frame=moonFrame(lerp(start.lat,study.lat,t),start.lon+t*shortAngle((lon-start.lon)*RAD)/RAD);
  const range=base.range*(36/base.range)**t;
  const position=add(mul(axes.n,orbit),frame.n,range),q=moonAt(position);
  const anchor=groundFrame(q.lat,q.lon,marsDatum);
  const local=v=>[dot(v,anchor.e),dot(v,anchor.n),dot(v,anchor.s)];
  const focal=layout.size*.5*sqrt(36*36-13.55**2)/13.55;
  const zoom=focal*study.zoom/min(.895*H,.855*W);
  return {anchor,range,zoom:base.zoom*pow(zoom/base.zoom,t),
    x:lerp(base.x,layout.x/W-.5,t),y:lerp(base.y,layout.y/H-.5,t),
    forward:local(mul(frame.n,-1)),up:local(mul(frame.s,-1)),right:local(frame.e),
    height:hypot(...position)*1000-marsDatum-1.66};
}
function pickPhobos(c,m,x,y){
  const offset=add(mul(m.right,(x-c.w/2-c.offX)/c.focal),m.up,(c.h/2+c.offY-y)/c.focal);
  const ray=norm(add(offset,m.back,-1));
  const center=-dot(m.eye,ray);
  const span=14*14-(dot(m.eye,m.eye)-center*center);
  if(span<=0||center<=0)return null;
  function sample(t){
    const body=add(m.eye,ray,t);
    const lon=Math.atan2(body[1],body[0]),lat=Math.atan2(body[2],hypot(body[0],body[1]));
    const radius=phobosDistance(phobosSurvey.radii,lon,lat);
    return {lat:lat/RAD,lon:lon/RAD,radius,body,clearance:hypot(...body)-radius};
  }
  // Walk a chord of the bounding sphere, then solve for the first
  // local crossing. A spherical hit alone is insufficient near a limb.
  const half=sqrt(span);
  let a=center-half;
  for(let j=1;j<=192;j++){
    let b=center-half+2*half*j/192;
    if(sample(b).clearance<=0){
      for(let k=0;k<22;k++){
        const t=(a+b)/2;
        if(sample(t).clearance<0)b=t;else a=t;
      }
      return sample((a+b)/2);
    }
    a=b;
  }
  return null;
}
function phobosStudyStatus(){
  const v=journey.study;
  if(!v)return;
  const lat=abs(v.lat).toFixed(1)+'° '+(v.lat<0?'S':'N');
  const lon=abs(v.lon).toFixed(1)+'° '+(v.lon<0?'W':'E');
  const r=phobosDistance(phobosSurvey.radii,v.lon*RAD,v.lat*RAD);
  $('#study-target').textContent=lat+'  '+lon;
  $('#study-radius').textContent='Radius '+r.toFixed(2)+' km';
  const photo=!!phobosSurvey.brightness;
  const layer=photo||v.mode!=='hrsc'?v.mode:'lit';
  const caption=layer==='radius'?'DLR shape · Distance from center':
    layer==='hrsc'?'Mars Express · Grayscale mosaic · Gaps in blue':
    photo?'DLR shape · HRSC detail · Simulated sunlight':'DLR shape · Simulated sunlight';
  $('#study-source').textContent=caption;
  $('#study-key').hidden=layer!=='radius';
  $('#study-hrsc').textContent=photo?'HRSC':phobosSurvey.loading?'Loading…':'Retry HRSC';
  $('#study-hrsc').disabled=!!phobosSurvey.loading;
  for(const mode of Object.keys(studyLayers))$('#'+studyLayers[mode]).setAttribute('aria-pressed',mode===layer);
  $('#study-out').disabled=v.zoom<=.72;$('#study-in').disabled=v.zoom>=3.4;
}
function setPhobosMode(mode){
  if(!journey.study||!Object.hasOwn(studyLayers,mode))return;
  if(mode==='hrsc'&&!phobosSurvey.brightness)loadPhobosImage();
  journey.study.mode=mode;
  phobosStudyStatus();dirty=true;save();
}
function openPhobosStudy(saved){
  const path=journey,f=visit.walk?.flight;
  if(!path.active||path.route!=='mars'||!f?.encounter||path.study||path.time<28||path.time>42.25)return;
  const t=path.time,pose=encounterTrack();
  const parts=saved?.split(',')||[],lat=Number(parts[0]),lon=Number(parts[1]),zoom=Number(parts[2]);
  const valid=abs(lat)<=90&&abs(lon)<=360&&zoom>=.72&&zoom<=3.4&&Object.hasOwn(studyLayers,parts[3]);
  const initial=saved?stickneyAim:{lat:passageCurve(pose,t,3),lon:passageCurve(pose,t,1)-180};
  const before=path.paused;
  pauseJourney(true);
  path.study={before,progress:still||saved?1:0,lat:valid?lat:initial.lat,lon:valid?bLongitude(lon):initial.lon,
    zoom:valid?zoom:1,mode:valid?parts[3]:'lit',touches:new Map()};
  $('#journey').hidden=$('#inspect-phobos').hidden=true;
  $('#phobos-study').hidden=false;$('#walk').inert=true;
  $('main').classList.add('studying');
  $('#study-view').focus({preventScroll:true});
  phobosStudyStatus();syncMarsFlyby(visit.walk,t);
  dirty=true;save();
}
function resetPhobosStudy(){
  journey.study=null;
  $('#phobos-study').hidden=$('#inspect-phobos').hidden=true;
  $('#walk').inert=false;$('main').classList.remove('studying');
}
function closePhobosStudy(){
  const v=journey.study;
  if(!v||v.closing)return;
  v.closing=true;v.turn=null;v.touches.clear();v.mode='lit';
  if(still)v.progress=0;
  advancePhobosStudy(0);
}
function aimPhobos(lat,lon){
  const v=journey.study;
  if(!v||v.closing)return;
  v.turn={startLat:v.lat,startLon:v.lon,lat,delta:shortAngle((lon-v.lon)*RAD)/RAD,t:0};
  advancePhobosStudy(still?1:0);
}
function zoomPhobos(scale){
  const v=journey.study;
  if(!v||v.closing)return;
  v.zoom=clamp(v.zoom*scale,.72,3.4);
  updatePhobosStudy();
}
function updatePhobosStudy(){
  phobosStudyStatus();
  syncMarsFlyby(visit.walk,journey.time);
  dirty=true;save();
}
function advancePhobosStudy(dt){
  const v=journey.study;
  if(!v)return;
  if(!v.turn&&!v.closing&&v.progress===1)return;
  v.progress=clamp(v.progress+(v.closing?-1:1)*dt/.55);
  if(v.closing&&!v.progress){
    resetPhobosStudy();
    $('#journey').hidden=false;
    paintJourney(journey.time);pauseJourney(v.before||still);
    // Space should resume a paused trip immediately after the study.
    $('#journey-toggle').focus({preventScroll:true});
    return;
  }
  if(v.turn){
    const a=v.turn,t=smooth(a.t+=dt/.57);
    v.lat=lerp(a.startLat,a.lat,t);v.lon=bLongitude(a.startLon+t*a.delta);
    if(t===1)v.turn=null;
  }
  updatePhobosStudy();
}

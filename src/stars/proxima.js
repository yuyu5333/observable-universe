'use strict';
// NIRPS + HARPS + ESPRESSO, 2025, Table 3, circular fit.
// Time is in days, semimajor axes in AU, minimum masses in Earth masses.
// The co-planar viewing geometry, starting angles and textures are invented.
const proxima=byId('proxima'),componentC=byId('alpha-centauri-c');
const proximaWorlds=[
  {letter:'d',period:5.12338,orbitAU:.02881,minimum:.260,seed:270419,type:'rocky',angle:5.48,
    desc:'The shorter of the two radial velocity signals repeats about every 5.12 days. This inner world completes more than two orbits for each trip made by its neighbor b.'},
  {letter:'b',period:11.18465,orbitAU:.04848,minimum:1.055,seed:139443,type:'basalt',angle:3.82,
    desc:'This world pulls on Proxima Centauri with a period of about 11.18 days. Spectra reveal the star’s motion along our line of sight. They do not resolve continents or an atmosphere.'}
];
const proximaPose=binaryPose(multipleStars['alpha-centauri']);
const proximaFrame=camera(0,0,1,1.38+proximaPose.yaw,.43+proximaPose.pitch,3.2,O,-.12);
const proximaU=norm(add(proximaFrame.right,proximaFrame.up,.27));
const proximaV=add(mul(cross(proximaFrame.back,proximaU),.655),proximaFrame.back,sqrt(1-.655**2));
for(const p of proximaWorlds){
  const id='proxima-'+p.letter;
  Object.assign(p,{id,host:proxima.id,stage:1,ly:proxima.ly,
    name:'Proxima Centauri '+p.letter,en:'Radial velocity · '+p.period.toFixed(2)+' days',kind:'Exoplanet',
    aliases:['Proxima '+p.letter,'Proxima Cen '+p.letter],axes:m31Axes(proximaFrame,p.type,p.seed)});
  catalog.push(p);
}
function proximaPosition(p,days){
  const a=p.angle+TAU*days/p.period;
  return add(mul(proximaU,p.orbitAU*cos(a)),proximaV,p.orbitAU*sin(a));
}
function proximaDays(){
  return (visit.laps+visit.time)*proximaWorlds[1].period;
}
function proximaDetails(o){
  const panel=document.createElement('section');
  const planet=o.host===proxima.id;
  panel.innerHTML=(planet?m31Row('Orbital period',o.period+' d')+
    m31Row('Semimajor axis',o.orbitAU+' AU')+m31Row('Minimum mass',o.minimum.toFixed(3)+' M⊕'):
    m31Row('Stellar system','Alpha Centauri C'))+
    '<p><b class="ev-obs">Observed</b> · Radial velocity signals. <b class="ev-inf">Inferred</b> · Two circular orbits and minimum masses. '+
    '<b class="ev-sim">Simulated</b> · Orientation, starting phases, enlarged sizes and surfaces.</p>'+
    '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://arxiv.org/pdf/2507.21751#page=14">NIRPS study · Table 3 ↗</a>';
  const button=document.createElement('button');
  button.textContent=planet?'View both orbits':'View the triple system';
  button.className='companion';button.onclick=()=>openVisit(planet?'proxima':'alpha-centauri');
  panel.append(button);
  detail.append(panel);
}
function proximaLayout(c){
  const returning=focus!==proxima;
  const days=returning?visit.transition?.days||0:proximaDays();
  const reach=fadeLog(detailPower(),1.35,closeZoom(focus));
  const worlds=proximaWorlds.map(o=>({o,pos:proximaPosition(o,days),weight:visitBlend(o.id)*reach}));
  const starClose=visitBlend(componentC.id),near=worlds[0].weight+worlds[1].weight;
  const show=(1-starClose)*reach;
  const scale=(.96+2.33*near)*max(.01,reach)/proximaWorlds[1].orbitAU;
  const center=mul(worldPosition(focus),1/c.span);
  const origin=worlds.reduce((a,w)=>add(a,w.pos,-scale*w.weight),center);
  const place=pos=>add(origin,pos,scale);
  const star=c.project(origin);
  star.size=lerp(2.2,R*lerp(.162,.50,starClose),reach);
  const bodies=[{p:star,o:proxima,opacity:1-near}];
  for(const {o,pos,weight} of worlds){
    const p=c.project(place(pos));
    p.size=lerp(max(3.5,R*(o.letter==='b'?.069:.051))*clamp(3.2/p.z,.68,1.24),R*.59,weight);
    const light=m31Lighting({...c,star:origin,span:1/scale},{axes:o.axes,pos});
    bodies.push({p,o,opacity:clamp(show-near+weight),light});
  }
  return {bodies,place,show,near};
}
// A synchronous illustration. The zero meridian faces the star as b
// moves along the circular orbit. Use the same axes for the crosshair,
// the large disk and the flight camera.
const bEyeDistance=4.2;
function bOrbitFrame(days=proximaDays()){
  const north=norm(cross(proximaU,proximaV)),front=norm(mul(proximaPosition(proximaWorlds[1],days),-1));
  return {north,front,east:cross(north,front)};
}
function bOrbitPoint(v,frame=bOrbitFrame()){
  const x=dot(v,frame.east),z=dot(v,frame.front);
  const lat=Math.atan2(dot(v,frame.north),hypot(x,z))/RAD;
  const lon=Math.atan2(x,z)/RAD;
  return {lat,lon:(lon+360)%360};
}
function bOrbitNormal(c,x,y){
  const t=x*x+y*y;
  if(t>1)return null;
  const r=bEyeDistance,k=r*r-1,z=(r*t+k*sqrt(max(0,1-t)))/(k+t);
  return add(mul(c.back,z),add(mul(c.right,x),c.up,y),(r-z)/sqrt(k));
}
function centerProxima(x,y){
  const p=hot.find(r=>r.o.id==='proxima-b')?.p;
  if(!p||visit.body!=='proxima-b'||visitHost()!==proxima)return false;
  const v=bOrbitNormal(getCam(),(x-p.x)/p.size,(p.y-y)/p.size);
  if(!v)return false;
  setVisitPlaying(false);dismiss();showHover(null);
  travel({...state,...globePose(v)},level,640);
  return true;
}
let bSurfacePending=false;
function prepareBGlobe(){
  if(bSurfacePending||typeof drawBGlobe==='function')return;
  bSurfacePending=true;
  needSurfaceScript('landings',()=>typeof drawBGlobe==='function').then(()=>{
    dirty=true;
  },()=>{}); // Keep the lightweight fallback until an explicit landing retries.
}
function drawProxima(c,visible){
  if(!visit.walk&&(visit.body==='proxima-b'||visit.body==='proxima'))prepareBGlobe();
  const {bodies,place,show,near}=proximaLayout(c);
  if(flags.grid&&show>.01&&near<.99&&!immersive){
    pen.save();pen.globalAlpha=show*(1-near);
    for(const o of proximaWorlds){
      path3(c,t=>place(proximaPosition(o,t*o.period/TAU)),o.letter==='b'?'#89d4ff9a':'#ffbb8599',1,[],128);
    }
    pen.restore();
  }
  hot=[];
  for(const body of [...bodies].sort((a,b)=>b.p.z-a.p.z)){
    const {p,o,opacity,light}=body;
    if(p.z<=.04||opacity<.01)continue;
    pen.save();pen.globalAlpha=opacity;
    if(o===proxima){
      glow(pen,p.x,p.y,p.size*4.87,'255,79,31',.31);
      drawExostar(pen,multipleStars['alpha-centauri'].seed+2,1.86,p.x,p.y,p.size,c);
    }else{
      const linked=o.id==='proxima-b'&&typeof drawBGlobe==='function'&&!visit.walk;
      if(linked)drawBGlobe(c,p);
      else drawExoworld(pen,o.seed,o.type,p.x,p.y,p.size,light,near>.99&&!visitInMotion());
      if(linked&&flags.names&&!immersive&&near>.85&&visit.body===o.id)planetReticle(p);
    }
    if(o===selected||o===hover)circle(pen,p.x,p.y,p.size+6,null,'#baffeeaf',1);
    pen.restore();
    if(!immersive&&opacity>.45)hot.unshift(body);
  }
  if(!immersive&&flags.names&&near<.31&&show>.62){
    placeSystemLabels(bodies,visible,o=>o===proxima?'Proxima':'Proxima '+o.letter);
  }
}

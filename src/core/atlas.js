'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const symbols={
  lamp:'<path d="m8.3 12.3-5.1 5.1a2.4 2.4 0 0 0 3.4 3.4l5.1-5.1 3.6-.8 2-2-6.2-6.2-2 2-.8 3.6Zm1-3.3 5.7 5.7M16.4 6.5l2.7-2.7m-5.6-.1.7-2m5.9 8 2-.7"/>',
  helmet:'<path d="M4 17C1 13 2 2 12 2s11 11 8 15l-2 3H6Zm2 3v2h12v-2M7 7Q4 8 6 15q6 2 12 0 2-7-1-8Z"/><path d="M9 10h3"/>',
  stars:'<path d="m9 4 1.9 5.1L16 11l-5.1 1.9L9 18l-1.9-5.1L2 11l5.1-1.9ZM18 3v5m-2.5-2.5h5m-2.5 9v6m-3-3h6"/>',
  camera:'<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/><path d="M18 10h.5"/>',
  walk:'<path d="m13 4 .2-.2m1.2 1.1a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6ZM6 12l1.5-4L12 7l4 4h3m-7-4-1.6 7 4.6 2 1.2 5.5m-6-8L8.8 18 5 21M4 7l1-2 3 .3"/>',
  replay:'<path d="M3 3v6h6M3.2 9a9 9 0 1 1 .5 7"/>',
  dawn:'<path d="M2 17h20M6 17a6 6 0 0 1 12 0M12 4v3M2 9l2 2m18-2-2 2M7 21h10"/>',
  satellite:'<g transform="rotate(-35 12 12)"><rect x="9" y="8" width="6" height="8" rx="1.3"/><path d="M1 9h6v6H1zM17 9h6v6h-6zM7 12h2m6 0h2M4 9v6m16-6v6M10 6q2-3 4 0m-2 10v3"/></g>',
  step:'<path d="M5 5v14l10-7Z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.3"/>',
  inward:'<path d="m5 15 7-7 7 7M5 9l7-7 7 7"/>',
  outward:'<path d="m5 9 7 7 7-7M5 15l7 7 7-7"/>',
  eye:'<path d="M2 12S5.5 5 12 5s10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  layers:'<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  help:'<circle cx="12" cy="12" r="9.4"/><path d="M9.2 9a2.9 2.9 0 0 1 5.7.5c0 2.4-2.9 2.5-2.9 4.4m0 3v.1"/>',
  full:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>',
  shrink:'<path d="M8 4v5H3m18 0h-5V4m0 16v-5h5M3 15h5v5"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  locate:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  orbit:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-38 12 12)"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="16" cy="5" r="1.9" fill="currentColor"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 7.7v.1"/>',
  play:'<path fill="currentColor" d="m6 4 13 8-13 8Z"/>',pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  click:'<path d="m5 4 16 7-7 2 5 6-2 2-6-6-2 6z"/>',
  drag:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
  wheel:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>'
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[k]+'</svg>';
$$('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const stages=[
  ['Solar System','PLANETARY ORBITS','Neptune ≈ 30 AU','Illustration','Eight planets orbit the Sun. One astronomical unit (AU) is roughly the average Earth–Sun distance. Orbital radii use a square-root scale to separate the inner planets. Bodies are enlarged and positions are illustrative.'],
  ['Nearby Stars','STELLAR NEIGHBORHOOD','Radius 160 ly','HYG catalog','Proxima Centauri is just 4.25 light-years away. More distant stars can still shine brightly in our sky. These points come from the HYG catalog, with colors based on stellar color indices.'],
  ['Milky Way','OUR GALAXY','Disk ≈ 100,000 ly across','Illustration','The Milky Way is a barred spiral galaxy. The Sun lies near the Orion Arm, about 26,700 light-years from the center. Landmarks use sky coordinates and distances. The arms, stars and central glow are illustrative.'],
  ['Local Group','GALACTIC NEIGHBORHOOD','Andromeda ≈ 2.5 million ly','Landmarks','The Milky Way, Andromeda, Triangulum and many dwarf galaxies form the Local Group. Selected galaxies appear in their observed directions, enlarged for visibility.'],
  ['Nearby Galaxies','LOCAL VOLUME','Radius 95 million ly','2MRS survey','Virgo is a major nearby galaxy cluster. Distances in the 2MRS survey are estimated from redshifts, so individual galaxy motions can shift their apparent positions. Named landmarks use independent published distances.'],
  ['Cosmic Web','LARGE-SCALE STRUCTURE','Radius 720 million ly','2MRS survey','Rotate the view to see galaxies clustering along filaments. The Milky Way obscures part of the sky, leaving a gap in the 2MRS survey. More distant galaxies are also harder to detect.'],
  ['Observable Universe','COSMIC HORIZON','Radius ≈ 46.1 billion ly','Landmarks only','The two ticks mark distances in all directions. The particle horizon is the limit of signals reaching us today. The nearer tick marks the last scattering of the cosmic microwave background. Named galaxies and quasars use catalog positions and estimated distances. The luminous web is a simulation.']
].map(([name,en,metric,source,desc],stage)=>({id:'scale-'+stage,name,en,metric,source,desc,stage,kind:'Scale'}));
const AU=1/63241.077, horizon=46.1e9, scales=[30.05*AU/1.08,160,50000,1800000,95e6,720e6,horizon];
const orbitR=au=>sqrt(au/30.05)*1.08;
const bodies=[
  ['sun','Sun','Sol',0,0,19,'The Sun is the only star in our solar system. Its light takes about 8 minutes and 20 seconds to reach Earth.'],
  ['mercury','Mercury','Planet I',.39,2.24,4.2,'Mercury orbits the Sun in just 88 Earth days. It has almost no atmosphere to trap heat.'],
  ['venus','Venus','Planet II',.72,5.2,6,'Venus is about the size of Earth. Its thick carbon dioxide atmosphere makes its surface the hottest of any planet in our solar system.'],
  ['earth','Earth','Planet III',1,1.07,7,'Earth is our vantage point on the universe. Oceans cover about 70% of its surface, and the Moon is its only natural satellite.'],
  ['mars','Mars','Planet IV',1.52,4.01,5.5,'Iron oxide in the dust gives Mars its red color. Traces of ancient rivers remain on its dry surface.'],
  ['jupiter','Jupiter','Planet V',5.2,.32,16,'Jupiter is the largest planet in our solar system. The Great Red Spot is a giant storm that has raged for generations.'],
  ['saturn','Saturn','Planet VI',9.58,2.6,13,'Countless pieces of ice and rock orbit Saturn. In sunlight, they appear to form continuous rings.'],
  ['uranus','Uranus','Planet VII',19.2,4.3,10,'Uranus spins almost on its side. This extreme tilt gives the planet long, dramatic seasons.'],
  ['neptune','Neptune','Planet VIII',30.05,5.8,9.5,'Neptune is the farthest planet from the Sun. Each orbit takes about 165 Earth years.']
].map(([id,name,en,au,a,size,desc])=>({id,name,en,au,desc,size,kind:au?'Planet':'Star',stage:0,p:[orbitR(au)*cos(a),0,orbitR(au)*sin(a)]}));
const shells=[
  {id:'cmb',name:'Cosmic Microwave Background',en:'CMB',kind:'Last scattering surface',ly:45.2e9,stage:6,aliases:['CMB','Last scattering surface'],desc:'Light began to travel freely when the universe was about 380,000 years old. The radiation we see today comes from a shell now about 45.2 billion light-years away in every direction.'},
  {id:'horizon',name:'Particle Horizon',en:'Limit of the observable universe',kind:'Horizon',ly:horizon,stage:6,aliases:['Observable boundary','Edge of the universe'],desc:'The particle horizon marks how far signals could have traveled to reach us since the early universe. As light traveled, space expanded, so the present-day radius exceeds 13.8 billion light-years.'}
];
const objects=window.LANDMARKS.map(o=>({...o,stage:o.ly<300?1:o.ly<1e5?2:o.ly<5e6?3:o.ly<1e8?4:o.ly<1.5e9?5:6}));
const catalog=[...stages,...bodies,...objects,...shells];
const byId=id=>catalog.find(o=>o.id===id)||(typeof surveyObject==='function'?surveyObject(id):undefined);
const position=(o,i)=>o.p||(!o.ra&&!o.dec?O:sky(o.ra,o.dec,o.ly/scales[i]));
const centers=[O,O,position(byId('galactic-center'),2),mul(position(byId('andromeda'),3),.46),O,O,O];
// The seven stops are bookmarks on a single, logarithmic camera path.
// All world positions, including the camera target, are in light-years.
const galacticCenter=mul(centers[2],scales[2]),groupCenter=mul(centers[3],scales[3]);
function scaleAt(t){
  const i=clamp(floor(t),0,5);
  return scales[i]*pow(scales[i+1]/scales[i],t-i);
}
function levelAt(s){
  let i=0;
  while(i<5&&s>scales[i+1])i++;
  return i+Math.log(s/scales[i])/Math.log(scales[i+1]/scales[i]);
}
const fadeLog=(s,lo,hi)=>smooth(Math.log(s/lo)/Math.log(hi/lo));
function targetAt(s){
  const disk=fadeLog(s,7300,50000);
  const group=fadeLog(s,290000,1800000);
  const wide=fadeLog(s,1800000,11000000);
  return add(mul(galacticCenter,disk*(1-group)),groupCenter,group*(1-wide));
}
function worldPosition(o){
  if(o.host)return worldPosition(byId(o.host));
  if(o.kind==='Hypothesis')return targetAt(scales[o.stage]); // Keep the current bookmark as a display origin only.
  if(o.p)return mul(o.p,scales[0]);
  if(shells.includes(o))return O; // Center of the surface. Labels use its visible limb.
  if(stages.includes(o))return targetAt(scales[o.stage]);
  return sky(o.ra,o.dec,o.ly);
}
const fieldRadius=()=>scaleAt(level)/state.zoom;
function getCam(){
  if(m31.active)return m31Camera();
  const s=scaleAt(level),span=s/state.zoom;
  const target=add(mul(targetAt(s),1/span),state.shift,state.zoom);
  // Expand the field across the long dimension without stretching the sky.
  // Ease in log space so zooming out always shrinks a fixed separation.
  const width=immersive?.55:.46;
  const extent=max(R,W*width,min(.62*W,.299*H));
  const radius=R*pow(min(3.6,extent/R),fadeLog(span,1.1e9,42e9));
  const c=atlasCamera(target,radius);
  c.span=span;
  c.projectWorld=p=>c.project(mul(p,1/span));
  return c;
}
// Convert buffer coordinates to camera units before projection. No change of pose.
function inUnits(c,unit){
  const ratio=unit/c.span;
  return {...c,ratio,project:p=>c.project(mul(p,ratio))};
}
const namesByScene=[
  bodies.map(o=>o.id),
  ['sun','proxima','vega','sirius','altair','trappist-1','fomalhaut','51-pegasi','barnard','tau-ceti','alpha-centauri','wolf-359','epsilon-eridani'],
  ['scale-0','galactic-center','m13','omega-centauri','crab','eagle','orion','ring','pleiades','betelgeuse'],
  ['scale-2','andromeda','triangulum','lmc','smc'],
  ['scale-3','virgo','fornax','whirlpool','sombrero','m81','m82','sculptor','centaurus-a','m87'],
  ['scale-3','shapley','coma','perseus','virgo','fornax'],
  ['scale-2','gn-z11','jades','3c9','j0100','spt0418','j1342','el-gordo','j0313','3c295','bullet','3c273']
];
const pretty=ly=>{
  const [m,u]=ly>=1e9?[1e9,' billion']:ly>=1e6?[1e6,' million']:[1,''];
  return (ly/m).toLocaleString('en-US',{maximumSignificantDigits:4})+u+' ly';
};
const distance=o=>o.norad?(orbitData(o).period/60).toFixed(2)+' min':
  o.metric||('au' in o?o.au+' AU':pretty(o.ly));
let W,H,DPR,R,CX,CY,dirty=true,level=2,goal=2,focus=null,selected=null,hover=null,hot=[],anim=null;
let state={yaw:0,pitch:0,orbit:0,shift:[0,0,0],zoom:1}, spinning=false,homeMotion=false,touring=false,immersive=false;
const flags={model:true,names:true,grid:true,stars:true};
const mobile=()=>W<=570;
const active=()=>clamp(round(level),0,6);
const compact=()=>W<=760;
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
let still=motionQuery.matches;
const canvas=$('#scene'), pen=canvas.getContext('2d'), gpu=new ParticleRenderer($('#points'));

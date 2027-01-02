'use strict';
// A display orbit around the enlarged Earth. Days are relative to an
// illustrative starting phase, not an ephemeris for a calendar date.
const moon={id:'moon',host:'earth',stage:0,name:'Moon',en:'Luna · Earth’s satellite',
  kind:'Natural satellite',metric:'384,400 km',period:27.32,aliases:['Luna','Lunar','Earth’s Moon'],
  desc:'The Moon turns once per orbit, keeping its near side toward Earth. The opposite side receives sunlight too. Rotate the view or play the orbit to explore both hemispheres.'};
catalog.push(moon);
const earth=byId('earth');
// Selenographic latitude and east-positive longitude, in degrees. The
// source mosaic resolves regional terrain, not the spacecraft.
const lunarSites=[
  {id:'apollo-11',name:'Apollo 11',en:'Sea of Tranquility · Near side',lat:.67416,lon:23.47314,
    desc:'The lunar module Eagle touched down on the Sea of Tranquility on 20 July 1969. The marker identifies the first crewed lunar landing.',
    source:'https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_sites.html'},
  {id:'change-4',name:'Chang’e 4',en:'Von Kármán crater · Far side',lat:-45.4561,lon:177.5885,
    desc:'On 3 January 2019, Chang’e 4 made the first soft landing on the far side of the Moon, inside Von Kármán crater.',
    source:'https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_artifact_impacts.html'},
  {id:'change-6',name:'Chang’e 6',en:'Apollo basin · Far side',lat:-41.6385,lon:-153.9852,
    desc:'Chang’e 6 landed in the Apollo basin in June 2024. Its samples became the first material returned to Earth from the lunar far side.',
    source:'https://ntrs.nasa.gov/api/citations/20250002845/downloads/M2M-30044%20Lunar%20Surface%20Data%20Book%20Baseline_Final.pdf#page=12'},
  {id:'blue-ghost',name:'Blue Ghost',en:'Mare Crisium · Near side',lat:18.5623,lon:61.8103,
    aliases:['Firefly','Blue Ghost 1','Mare Crisium','Sea of Crises'],
    desc:'Firefly’s Blue Ghost landed in Mare Crisium on 2 March 2025 with ten NASA instruments. Twelve days later, the lander photographed Earth passing in front of the Sun.',
    source:'https://www.lroc.im-ldi.com/images/1407'}
];
for(const site of lunarSites){
  const coord=(a,pos,neg)=>abs(a).toFixed(3)+'° '+(a<0?neg:pos);
  Object.assign(site,{host:'moon',kind:'Landing site',stage:0,
    metric:coord(site.lat,'N','S')+' · '+coord(site.lon,'E','W')});
  catalog.push(site);
}
const siteById=id=>lunarSites.find(site=>site.id===id);
const moonView=id=>id==='moon'||!!siteById(id);
function siteLightTime(site){
  const frame=lunarFrame(0);
  const noon=Math.atan2(dot(frame.sun,frame.east),dot(frame.sun,frame.front));
  return (2+(noon-site.lon*RAD-.67)/TAU)%1;
}
// The reticle, pick ray and incoming terrain share the atlas projection.
function moonAim(c=getCam(),frame=lunarFrame(visit.time)){
  return moonAt([dot(c.back,frame.east),dot(c.back,frame.north),dot(c.back,frame.front)]);
}
function readMoonAim(h){
  const v=lunarCoordinates(h);
  return v&&moonFrame(...v);
}
function canAimMoon(){
  return flags.model&&!pilot.free&&!journey.active&&visit.body==='moon'&&visitHost()===earth&&(!anim||!!anim.aimMoon);
}
function centerMoon(x,y){
  if(!canAimMoon())return false;
  const c=getCam(),{m,near}=earthMoonGeometry(c,{size:1});
  if(near<.99)return false;
  const v=globeRay(c,(x-m.x)/m.size,(m.y-y)/m.size);
  if(!v)return false;
  setVisitPlaying(false);dismiss();showHover(null);
  travel({...state,...globePose(v)},level,540);
  anim.aimMoon=true;
  return true;
}
// Delay both the terrain and the flight module until a descent is requested.
// A canceled load must never take over a new destination.
function requestMoonDrop(point,h){
  if(!canAimMoon()||visit.walk||visit.loadingWalk)return;
  if(!point&&anim?.aimMoon)state=anim.s;
  haltFlight();stopMove();stopTour();setSpin(false);dismiss();showHover(null);
  point??=moonAim();
  const local=moonNearbySurvey(point);
  const ready=()=>typeof startMoonDrop==='function';
  if(ready()&&moonField.grid&&(!local||readWalkGrid(local))){
    startMoonDrop(point,h);return;
  }
  const token=visit.loadingWalk={point};
  const panel=$('#walk-load');
  panel.classList.remove('arrival');
  panel.hidden=false;$('#walk-approach').hidden=true;
  const finish=ok=>{
    if(visit.loadingWalk!==token)return;
    visit.loadingWalk=null;panel.hidden=true;dirty=true;
    if(!canAimMoon())return;
    if(ok&&moonField.grid)startMoonDrop(point,h);
    else statusMsg('Lunar terrain unavailable. Choose Descend to retry.',4500);
  };
  const tasks=[needSurfaceScript('lunar-flight',ready),prepareMoonField()];
  if(local)tasks.push(loadLunarSurvey(local));
  Promise.all(tasks).then(()=>finish(true),()=>finish(false));
}
function lunarAimHud(){
  const button=$('#lunar-drop');
  button.hidden=!canAimMoon();
  if(button.hidden)return;
  const point=moonAim(),name=moonCoords(point);
  const output=$('#lunar-coords');
  if(output.textContent!==name)output.textContent=name;
}
function trackSite(){
  const site=siteById(visit.body);
  if(site&&focus===earth)Object.assign(state,lunarPose(visit.time,site));
}
function landingDetails(site){
  const notes=document.createElement('section');
  notes.innerHTML='<div id="site-elevation"></div><p>The ring marks the published coordinates on a lunar mosaic. A spacecraft is too small to resolve here. The model uses an illustrative sun angle, independent of the landing date.</p>'+
    '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="'+site.source+'">NASA · Landing coordinates ↗</a>';
  detail.append(notes);
  elevationDetails(site);
}
function elevationDetails(site){
  const row=$('#site-elevation');
  if(!row||selected!==site)return;
  const field=lunarHeights(site);
  row.innerHTML=field?m31Row('Nearest LOLA cell',field.meters.toLocaleString('en-US')+' m')+
    '<p>Height relative to a sphere of radius 1,737.4 km. Terrain shading is exaggerated.</p>'+
    '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/svs/cgi-moon-kit/">NASA · Laser altimetry ↗</a>':
    '<p>'+(site.failed?'Local elevation data unavailable.':'Loading local elevation…')+'</p>';
}
function lunarDetails(o){
  if(o===moon){
    const notes=document.createElement('section');
    notes.innerHTML='<div class="measure">Orbital period<b>27.32 days</b></div>'+
      '<p><b class="ev-obs">Observed</b> · Surface color and terrain from the Lunar Reconnaissance Orbiter. '+
      '<b class="ev-sim">Simulated</b> · Lighting, phase and enlarged spacing.</p>'+
      '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://science.nasa.gov/svs/cgi-moon-kit/">NASA · LROC and LOLA maps ↗</a>';
    detail.append(notes);
  }
  const companion=document.createElement('button');
  companion.className='companion';
  const id=o===moon?'earth':'moon';
  companion.innerHTML=icon('orbit')+(o===moon?'View Earth and Moon':'Visit the Moon');
  companion.onclick=()=>openVisit(id);
  detail.append(companion);
  if(o===earth){
    const notes=document.createElement('section');
    notes.innerHTML=$('#earth-evidence').innerHTML;
    detail.append(notes);
  }
}
function lunarFrame(time){
  const a=-1.97+time*TAU,i=5.1*RAD;
  const radial=[cos(a),sin(i)*sin(a),-cos(i)*sin(a)];
  const north=[0,cos(i),sin(i)],front=mul(radial,-1);
  return {radial,north,front,east:cross(north,front),sun:norm(mul(earth.p,-1))};
}
function lunarPose(time,site=null){
  return globePose(surfaceNormal(lunarFrame(time),site));
}

// Color comes from the LRO Camera mosaic. The lower resolution LOLA grid
// supplies relief. The display height is exaggerated to reveal small rims.
const lunarMaps={};
function lunarOverview(){
  const packed=$('#lroc')?.dataset?.lunarOverview;
  if(!packed)return;
  const bytes=atob(packed);
  if(bytes.length!==256*128/2)return;
  const data=new Uint8Array(256*128);
  for(let i=0;i<data.length;i++){
    data[i]=110+9*((bytes.charCodeAt(i>>1)>>((i&1)*4))&15);
  }
  return {w:256,h:128,data};
}
function loadLunarMaps(){
  if(lunarMaps.requested)return;
  lunarMaps.requested=true;
  lunarMaps.preview??=lunarOverview();
  requestLunarMap('lroc');requestLunarMap('lola');
}
function requestLunarMap(id,attempt=0){
  const img=$('#'+id),url=img?.dataset?.map;
  if(!url)return;
  const key=id+'Failed';
  lunarMaps[key]=false;
  img.fetchPriority=id==='lroc'?'high':'auto';
  img.decoding='async';
  img.onerror=()=>{
    img.onerror=img.onload=null;
    if(attempt<2&&!url.startsWith('data:')){
      setTimeout(()=>requestLunarMap(id,attempt+1),attempt?4000:900);
    }else lunarMaps[key]=true;
    dirty=true;lastHud=-1;
  };
  img.onload=()=>{
    const w=img.naturalWidth,h=img.naturalHeight;
    if(w!==(id==='lroc'?2048:1024)||h!==w/2){img.onerror();return}
    let data;
    try{
      const canvas=document.createElement('canvas');
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      data=ctx.getImageData(0,0,w,h).data;
    }catch{img.onerror();return}
    if(id==='lroc')lunarMaps.color=data;
    else{
      const relief=new Int16Array(w*h*2);
      for(let y=1;y<h-1;y++)for(let x=0;x<w;x++){
        const j=y*w+x;
        relief[j*2]=data[4*(y*w+((x+1)%w))]-data[4*(y*w+((x+w-1)%w))];
        relief[j*2+1]=data[4*(j-w)]-data[4*(j+w)];
      }
      lunarMaps.relief=relief;
    }
    img.onerror=img.onload=null;
    lunarMaps.key=null;lastHud=-1;dirty=true;
  };
  img.src=attempt?url+'?retry='+attempt:url;
}
// Resume only maps that exhausted both retries. Ordinary renders never
// start another request. A new lunar visit also works after a server outage.
function retryLunarMaps(){
  for(const id of ['lroc','lola']){
    if(lunarMaps[id+'Failed']&&!$('#'+id)?.dataset?.map?.startsWith('data:'))requestLunarMap(id);
  }
}
window.addEventListener('online',retryLunarMaps);
// Load the numerical grid only for a selected site. The lower-resolution
// global map remains visible while loading and beyond the 32° window.
function lunarHeights(site){
  if(site.relief)return site.relief;
  const source=window.LOLA?.[site.id];
  if(!source){
    if(site.requested)return;
    const url=$('script[data-terrain*="/moon/'+site.id+'.js"]')?.dataset?.terrain;
    if(!url)return;
    site.requested=true;
    const script=document.createElement('script');
    script.onload=script.onerror=()=>{
      script.remove();
      site.failed=!window.LOLA?.[site.id];
      if(!site.failed&&moonStreaming())lunarHeights(site);
      lunarMaps.key=null;dirty=true;lastHud=-1;
      elevationDetails(site);
    };
    script.src=url;
    document.head.append(script);
    return;
  }
  let grid;
  try{grid=decodeMoonSamples(source,512)}catch{site.failed=true;return}
  for(let i=0;i<grid.length;i++)grid[i]-=20000;
  site.relief={x:source.x,y:source.y,grid,meters:grid[256*512+256]/2};
  stitchMoonSite(site,site.relief);
  return site.relief;
}
function lunarGradient(field,u,v,out={}){
  // Pixel centers are half a sample from the edges. Chang’e 4 straddles
  // the map seam, so wrap longitude before checking the local bounds.
  const x=(u*5760-.5-field.x+5760)%5760,y=v*2880-.5-field.y;
  out.weight=0;
  if(x<1||y<1||x>=510||y>=510)return out;
  const i=floor(x),j=floor(y),fx=x-i,fy=y-j,g=field.grid,k=i+512*j;
  out.east=lerp(lerp(g[k+1]-g[k-1],g[k+2]-g[k],fx),
    lerp(g[k+513]-g[k+511],g[k+514]-g[k+512],fx),fy);
  out.north=lerp(lerp(g[k-512]-g[k+512],g[k-511]-g[k+513],fx),
    lerp(g[k]-g[k+1024],g[k+1]-g[k+1025],fx),fy);
  out.weight=smooth(min(x-1,y-1,510-x,510-y)/30);
  return out;
}
function lunarOverviewGradient(grid,u,v,out){
  const x=u*1024-.5,y=clamp(v*512-.5,0,511);
  const i=floor(x),j=floor(y),dx=x-i,dy=y-j;
  const a=2*(j*1024+(i&1023)),b=2*(j*1024+((i+1)&1023)),r=j===511?0:2048;
  out.east=lerp(lerp(grid[a],grid[b],dx),lerp(grid[a+r],grid[b+r],dx),dy);
  out.north=lerp(lerp(grid[a+1],grid[b+1],dx),lerp(grid[a+r+1],grid[b+r+1],dx),dy);
  return out;
}
function lunarTextureSize(radius){
  if(radius<54)return 112;
  if(radius<103)return 248;
  if(visitInMotion())return radius<300?336:480;
  return radius<185?440:clamp(Math.ceil(2*radius),616,1360);
}
function drawMoon(c,p,frame,output=pen){
  // A direct surface visit can show its globe from the embedded overview.
  // Give the active stereo grid priority over maps for the orbital view.
  if(visit.loadingWalk)lunarMaps.preview??=lunarOverview();
  else loadLunarMaps();
  const {color,relief,preview}=lunarMaps;
  if(p.size<3.5){
    circle(pen,p.x,p.y,p.size,'#d2d2d0','#cccfd5',.7);
    return;
  }
  const {front,east,north,sun}=frame;
  const site=focus===earth&&siteById(visit.body);
  const field=site&&!visit.loadingWalk&&lunarHeights(site),sample={};
  const n=min(lunarTextureSize(p.size),color?1360:480),half=n/2;
  const key=[n,field?.x||0,...c.right,...c.back,...front].map(x=>round(x*1e5)).join(',');
  if(key!==lunarMaps.key){
    if(lunarMaps.canvas?.width!==n){
      const canvas=lunarMaps.canvas=document.createElement('canvas');
      canvas.width=canvas.height=n;
      const ctx=lunarMaps.ctx=canvas.getContext('2d');
      lunarMaps.image=ctx.createImageData(n,n);
    }
    const data=lunarMaps.image.data;
    const local=v=>[dot(c.right,v),-dot(c.up,v),dot(c.back,v)];
    const e=local(east),u=local(north),f=local(front);
    const se=dot(sun,east),sn=dot(sun,north),sf=dot(sun,front);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)/half-1,y=(j+.5)/half-1,d=x*x+y*y;
      if(d>=1)continue;
      const z=sqrt(1-d);
      const a=x*e[0]+y*e[1]+z*e[2],b=clamp(x*u[0]+y*u[1]+z*u[2],-1,1),v=x*f[0]+y*f[1]+z*f[2];
      const lon=.5+Math.atan2(a,v)/TAU,lat=.5-Math.asin(b)/PI;
      const row=min(1023,floor(1024*lat)),col=floor(2048*lon)&2047;
      const k=(row*2048+col)*4,idx=((row>>1)*1024+(col>>1))*2;
      const light=a*se+b*sn+v*sf;
      const scale=1/max(.23,sqrt(1-b*b));
      const eastLight=(v*se-a*sf)*scale,northLight=sn-b*light;
      let slope=0;
      if(relief){
        if(n>440){
          lunarOverviewGradient(relief,lon,lat,sample);
          slope=.009*scale*(sample.east*eastLight+sample.north*northLight);
        }else slope=.009*scale*(relief[idx]*eastLight+relief[idx+1]*northLight);
      }
      if(field&&lunarGradient(field,lon,lat,sample).weight){
        // Two-cell baseline at 16 samples/degree, stored in half meters.
        const localSlope=2.4*scale*(sample.east*eastLight+sample.north*northLight)/(4*1737400*RAD/16);
        slope=lerp(slope,localSlope,sample.weight);
      }
      const day=smooth((light+.026)/.1);
      const sunlit=sqrt(clamp(light-clamp(slope,-.45,.45)))*day;
      const gain=.105+sunlit*.99+.073*day;
      const out=4*(j*n+i);
      if(!color){
        // Use the same phase, landing coordinates and available relief
        // on the very first frame, even if the global requests fail.
        const luma=(preview?globeSample(preview,lon,lat):184)*gain;
        data[out]=luma+2;data[out+1]=luma+3;data[out+2]=luma+7;
      }else if(n>616){
        const tx=2048*lon-.5,ty=clamp(1024*lat-.5,0,1023),ix=floor(tx),iy=floor(ty);
        const left=4*(iy*2048+(ix&2047)),right=4*(iy*2048+((ix+1)&2047));
        const stride=iy<1023?8192:0;
        for(let r=0;r<3;r++){
          const a=left+r,b=right+r;
          const albedo=lerp(lerp(color[a],color[b],tx-ix),lerp(color[a+stride],color[b+stride],tx-ix),ty-iy);
          data[out+r]=albedo*gain+(r===0?2:r===1?3:7);
        }
      }else{
        data[out]=color[k]*gain+2;data[out+1]=color[k+1]*gain+3;
        data[out+2]=color[k+2]*gain+7;
      }
      data[out+3]=255*clamp((1-d)*half*.5);
    }
    lunarMaps.ctx.putImageData(lunarMaps.image,0,0);lunarMaps.key=key;
  }
  output.drawImage(lunarMaps.canvas,p.x-p.size,p.y-p.size,p.size*2,p.size*2);
  if(output!==pen)return;
  if(!immersive&&flags.names&&canAimMoon()&&p.size>=.4*R){
    pen.save();planetReticle(p);pen.restore();
  }
  if(!site||immersive||!flags.names||p.size<.4*R)return;
  const normal=surfaceNormal(frame,site);
  if(dot(c.back,normal)<=0)return;
  const x=p.x+p.size*dot(c.right,normal),y=p.y-p.size*dot(c.up,normal);
  circle(pen,x,y,7,null,'#06151cdd',3.2);
  circle(pen,x,y,7,null,'#aaffec',1.4);
  circle(pen,x,y,1.8,'#93ffe6','#071827',1);
}

'use strict';
// The software renderer uses the same orbital axes and world maps as
// WebGL. The ray is unit length in the local frame of the observer.
function cupolaSurface(v,maps){
  const {distance:d,sun,east,north,front,dip,light}=v;
  const {night,day,cover,near}=maps;
  const radius=orbitEarthRadius,limb=-sin(dip),shade=1-.26*light;
  const visibility=.48+.52*smooth((v.alt+.04)/.042);
  const sq=x=>x*x;
  return (x,y,z)=>{
    const angle=sqrt(sq(x-sun[0])+sq(y-sun[1])+sq(z-sun[2]));
    const h=(y-limb)/cos(dip),toward=exp(-sq(angle/.66));
    let r=1.6,g=3.6,b=10.1;
    if(h<=0){
      const t=-y*d-sqrt(max(0,radius*radius-(1-y*y)*d*d));
      const a=x*t/radius,e=(d+y*t)/radius,f=z*t/radius;
      const rel=n=>a*n[0]+e*n[1]+f*n[2];
      const u=Math.atan2(rel(east),rel(front))/TAU,v=.5-Math.asin(clamp(rel(north),-1,1))/PI;
      const c=cover?globeSample(cover,u+.5/1440,(v*720+.5)/721)/255:0;
      let lamp=night?max(0,globeSample(night,u+.5,v)/255-.023):0;
      if(near){
        const [tx,ty]=cupolaUV(near,u,v);
        const edge=min(tx,1-tx,ty,1-ty);
        if(edge>.005)lamp=lerp(lamp,max(0,globeSample(near,tx,ty)/255-.014),smooth((edge-.005)/.11));
      }
      const ground=k=>day?globeSample(day,u+.5,v,k,4):0;
      const twilight=smooth((rel(sun)+.24)/.31),air=exp(12*h),city=lamp**.87*(1-.6*c)*(1-air);
      const level=.24*smooth((rel(sun)+.07)/.14);
      r=3+ground(0)*(.053+level)+c*(9+27*twilight)+465*city+32*air;
      g=8+ground(1)*(.084+level)+c*(14+39*twilight)+301*city+57*air;
      b=17+ground(2)*(.135+level)+c*(22+53*twilight)+111*city+84*air;
      const edge=smooth(-h/.005);
      r=lerp(1.6,r,edge);g=lerp(3.6,g,edge);b=lerp(10.1,b,edge);
    }
    const above=max(0,h),blue=exp(-abs(above-.017)*51+min(0,h)*84)*(.45+.55*toward);
    const gold=exp(-abs(h-.003)*153)*(.16+.84*toward)*visibility;
    const red=exp(-abs(h-.008)*185)*toward*visibility;
    r+=56*blue+424*gold+123*red;g+=146*blue+194*gold+21*red;b+=260*blue+36*gold+23*red;
    const flare=light*(1.25*exp(-angle*48)+.53*exp(-angle*9));
    const core=h>=0?1-smooth((angle-v.solarRadius+.001)/.002):0;
    return [r*shade+430*flare+255*core,g*shade+238*flare+235*core,b*shade+113*flare+220*core];
  };
}
// A truncated hexagonal dome. Local metres give the interior parallax,
// not a measured reconstruction of ISS fittings. The top of the drawing
// is the wider base of the Cupola. The round window points toward nadir.
const paneAxes=Array.from({length:6},(_,i)=>[sin(i*PI/3),cos(i*PI/3)]);
function paneHit([x,y,z],[ox,oy,oz]){
  let t=y<0?(-nadirDepth-oy)/y:Infinity,index=6,u=0;
  for(let i=0;i<6;i++){
    const [s,c]=paneAxes[i],speed=s*x+c*z-.40*y;
    if(speed<=0)continue;
    const time=(.78+.40*oy-s*ox-c*oz)/speed;
    if(time<t){index=i;t=time;u=(ox+x*t)*c-(oz+z*t)*s}
  }
  if(index===6){
    if(y>=0)return {index:0,x:0,y:.54};
    return {index,x:ox+x*t,y:oz+z*t};
  }
  return {index,x:u,y:oy+y*t};
}

// Both window atlases cover a 1.28 m square. Keep the side-panel
// boundary sealed all the way up to the overhead instrument band.
function cupolaFrame(view,maps,panes,rgba,w,h){
  const sample=cupolaSurface(view,maps);
  const {forward,right,up,eye,focal}=view;
  const sunlit=view.light;
  const side=panes[0],roundPane=panes[1];
  for(let j=0,k=0;j<h;j++){
    const y=(.5-(j+.5)/h)*view.h/focal;
    const cx=forward[0]+up[0]*y,cy=forward[1]+up[1]*y,cz=forward[2]+up[2]*y;
    for(let i=0;i<w;i++,k+=4){
      const x=((i+.5)/w-.5)*view.w/focal;
      const a=cx+x*right[0],b=cy+x*right[1],c=cz+x*right[2];
      const p=paneHit([a,b,c],eye),round=p.index===6;
      const pane=round?roundPane:side;
      const u=p.x,v=round?p.y:-p.y;
      const px=floor(clamp(u/1.28+.5,0,.99999)*pane.w);
      const py=floor(clamp(v/1.28+.5,0,.99999)*pane.h);
      const pos=(py*pane.w+px)*4,t=pane.data[pos+3]/255;
      let space;
      if(t<1){
        const l=1/sqrt(a*a+b*b+c*c);
        space=sample(a*l,b*l,c*l);
      }
      for(let d=0;d<3;d++){
        const material=pane.data[pos+d]*(.68+sunlit*(d===0?.66:d===1?.35:.12));
        rgba[k+d]=t*material+(t<1?(1-t)*space[d]:0);
      }
      rgba[k+3]=255;
    }
  }
}

const cupolaCache={};
function cupolaSoftware(v,cache,k){
  const {day,night,cover}=earthMaps;
  const maps={day:globeField(day,true),night:globeField(night),cover:globeField(cover)};
  if(dawnGrid.image)maps.near={...globeField(dawnGrid),west:dawnGrid.west};
  const panes=cache.panes.map(m=>globeField(m,true));
  const target=cache.canvas??=document.createElement('canvas');
  const w=max(1,round(v.w*k)),h=max(1,round(v.h*k));
  const ctx=target.getContext('2d');
  if(!cache.buf||target.width!==w||target.height!==h){
    target.width=w;target.height=h;cache.buf=ctx.createImageData(w,h);
  }
  cupolaFrame(v,maps,panes,cache.buf.data,w,h);
  ctx.putImageData(cache.buf,0,0);
  return target;
}
function cupolaRasterKey(v,scale,hardware){
  return [v.ms,v.w,v.h,v.focal,...v.forward,...v.right,earthMapsVersion,dawnGrid.version,flags.stars,scale,hardware].join('|');
}
// Start at the same oblique view and lens as the orbit inspector. Swing
// below the truss before closing the distance to the circular nadir pane.
function boardingPose(mesh,t,w=W,h=H){
  const start=orbitPose(),o=orbiter('iss');
  const basis=craftBasis(o,state.yaw-start.yaw,state.pitch-start.pitch);
  const view=turnToOrbit(basis,[0,0,-1],[-1,0,0],smooth((t-.03)/.56));
  const centered=smooth((t-.11)/.54);
  const swing=smooth(t/.53),approach=smooth((t-.39)/.51);
  const distance=(nadirDepth+nadirEye)/mesh.metersPerUnit;
  const lens=cupolaFocal(w,h,entryZoom)/(.54*max(w,h));
  // Interpolate log distance and focal length independently. The final
  // reflection fills the same pixels as the nadir pane in any aspect ratio.
  const range=lerp(-swing-Math.log(.19),Math.log(distance),approach);
  const focal=lerp(-.235*swing+Math.log(.97/.19),Math.log(lens),approach);
  return {...view,centered,origin:mul(mesh.cupola,centered),
    distance:exp(range),focal:exp(focal)};
}
function paintBoarding(t,sky){
  const c=getCam(),{g,view,frame,bodies}=orbitLayout(c);
  const iss=orbiter('iss'),ship=bodies.find(b=>b.o===iss);
  const k=smooth(t/.45),planet=g.planet;
  pen.fillStyle='#030714';pen.fillRect(0,0,W,H);
  if(flags.stars)pen.drawImage($('#sky'),0,0,W,H);
  planet.y+=H*.92*k;
  if(planet.y-planet.size<H*1.12){
    if(!drawEarthMaps(g,planet,view))drawBody(pen,'earth',planet.x,planet.y,planet.size,Math.atan2(-view.sun[1],view.sun[0]),state,view.sun[2]);
    orbitDawnLight(g,view,1);
  }
  const data=ship?.data||orbitSample(iss,visit.leo.ms,orbitData(iss));
  const p={x:lerp(ship?.p.x??CX,W/2,k),y:lerp(ship?.p.y??CY,H/2,k)};
  const radius=lerp(R*.91,max(W,H)*.54,k);
  paintCraft(iss,p,radius,view.sun,craftSunlight(data.xyz,frame.sun),{...boardingPose(craftMesh(iss),t),sky});
}
function renderCupola(){
  const s=visit.cupola,cache=cupolaCache;
  if(!!s!==!!cache.showing){
    cache.showing=!!s;
    $('main').classList.toggle('in-cupola',!!s);
    $('#cupola').hidden=!s;
    if(s){
      cache.label=canvas.getAttribute('aria-label');
      canvas.setAttribute('aria-label','ISS Cupola. Drag to look around. Tap to hide or show controls. Press Space to play or pause, R for the horizon or Escape to leave.');
      hot=[];showHover(null);
    }else{
      canvas.setAttribute('aria-label',cache.label);
      lastHud=-1;
    }
  }
  if(!s)return false;
  const v=cupolaView(visit.leo.ms,s,W,H);
  cupolaHud(v);
  const entry=s.hatch>s.begin?clamp((v.ms-s.begin)/(s.hatch-s.begin)):1;
  if(entry<1){
    paintBoarding(entry,v);
    if(entry<=.90)return true;
  }
  cache.panes??=[cupolaMaterial(false),cupolaMaterial(true)];
  if(cache.gpu===undefined){
    const changed=renderer=>{cache.gpu=renderer;cache.key=null;dirty=true};
    try{cache.gpu=makeCupolaGPU(cache.panes,changed)||false}
    catch(error){console.warn('Using software for the Cupola',error);cache.gpu=false}
  }
  const softwareScale=min(DPR,(visitInMotion()?360:1160)/max(W,H));
  const scale=cache.gpu?min(DPR,2048/max(W,H),sqrt(2400000/(W*H))):softwareScale;
  const key=cupolaRasterKey(v,scale,!!cache.gpu);
  if(cache.key!==key){
    if(cache.gpu){
      v.screenHeight=max(1,round(H*scale));
      try{cache.layer=cache.gpu(v,'cupola',max(1,round(W*scale)))}
      catch(error){console.warn('Using software for the Cupola',error);cache.gpu=false}
    }
    if(!cache.gpu)cache.layer=cupolaSoftware(v,cache,softwareScale);
    cache.key=key;
  }
  pen.save();
  pen.globalAlpha=smooth((entry-.90)/.10);
  pen.drawImage(cache.layer,0,0,W,H);
  pen.restore();
  return true;
}

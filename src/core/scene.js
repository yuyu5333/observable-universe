'use strict';
function circle(ctx,x,y,r,fill,stroke,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function glow(ctx,x,y,r,color,alpha){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+color+','+alpha+')');
  g.addColorStop(.18,'rgba('+color+','+(alpha*.48)+')');
  g.addColorStop(1,'rgba('+color+',0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function background(){
  const ctx=$('#sky').getContext('2d'),rand=rng(617);
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  glow(ctx,CX,CY,R*2.7,'16,35,70',.29);
  if(!flags.stars)return;
  for(let i=0;i<W*H/1360;i++){
    const x=rand()*W,y=rand()*H,m=rand()**5,bright=rand();
    const c=bright<.14?'250,205,170':bright<.57?'153,193,255':'220,232,255';
    if(m>.92)glow(ctx,x,y,rand()*5+3,c,.19);
    circle(ctx,x,y,.27+rand()*.38+m*.41,'rgba('+c+','+(.14+rand()*.29+m*.28)+')');
    if(m>.994){
      ctx.fillStyle='#93c9ff88';ctx.fillRect(x-3.5,y-.28,7,.56);ctx.fillRect(x-.28,y-3.5,.56,7);
    }
  }
}
function resize(){
  W=innerWidth;H=innerHeight;DPR=min(2,devicePixelRatio||1);
  for(const c of $$('main>canvas')){c.width=round(W*DPR);c.height=round(H*DPR)}
  pen.setTransform(DPR,0,0,DPR,0,0);
  frameAtlas();
  background();dirty=true;
}
function frameAtlas(){
  atlasLayout();
  if(!anim?.enterCupola&&!visit.cupola?.hatch)return;
  // Ease into the room freed by the hidden panels once per transfer.
  // Retain that framing as the station approach hands off to the replay.
  const gain=anim?.enterCupola&&anim.departing?
    smooth((anim.frameTime-anim.start)/max(1,min(anim.ms,850))):1;
  CX=lerp(CX,W/2,gain);
  CY=lerp(CY,H*.438,gain);
  R=lerp(R,min(.46*W,.378*H),gain);
}
function atlasLayout(){
  const top=H<=540?59:mobile()?172:clamp(.099*H,66,100);
  const bottom=H<=540?H-83:mobile()?H-241:H-clamp(.188*H,108,195);
  CX=W/2;CY=(top+bottom)/2;
  R=max(48,min(W*(mobile()?.404:.382),.49*(bottom-top)));
  const host=visitHost();
  const magnification=host&&!visit.observation?visit.mag:1;
  if(immersive){CY=H/2;R=.45*min(W,H)*magnification;return}
  const system=m31.active&&flags.model&&!journey.active;
  if(!host&&!system)return;
  const gain=system?1-fadeLog(fieldRadius(),m31Sys().span*2.35,m31Sys().span*3.7):
    nucleusOf(host)?lensVisibility(nucleusOf(host)):
    fadeLog(detailPower(),1.45,min(4,closeZoom(host)));
  if(H<=540){
    const end=H-122;
    const narrow=host&&W<=570;
    const left=narrow?min(.61*W,235):min(.405*W,240);
    CX=lerp(CX,max(W/2,left+(W-left-65)*(narrow?.5:.36)),gain);
    CY=lerp(CY,(61+end)*.5,gain);
    R=lerp(R,max(42,min((end-61)*.495,(W-left-65)*.46)),gain);
  }else if(mobile()){
    const stacked=H<=740;
    const start=stacked?203:225,end=H-(stacked?191:245);
    CY=lerp(CY,(start+end)*.5,gain);
    R=lerp(R,max(48,min((end-start)*.49,W*(stacked?.316:.404))),gain);
  }
  if(mobile()&&H>540&&flags.model&&(host===mars||host===proxima||visit.body===componentC.id)){
    // Leave room for both the landing row and the optional color key.
    // Flipping the Mars layer must not move the selected point.
    const red=host===mars,tight=H<=740;
    const start=tight?(red?271:242):(red?298:282);
    const end=H-(tight?181:251);
    const width=min((tight?.342:.404)*W,H<615?(W*.5-89)/(red?.768:.59):W);
    const fit=(end-start)*(red?.617:.739);
    CY=lerp(CY,(start+end)*.5,gain);
    R=lerp(R,max(44,min(width,fit)),gain);
  }
  if(host===earth&&visit.body==='moon'&&H>540&&!journey.active){
    // At default zoom, leave both limbs reachable beside or below the controls.
    const mix=gain*clamp(visit.leg);
    if(mobile()){
      const top=H>740?318:H<600?259:264,end=H-(H>740?251:H<600?208:192);
      CY=lerp(CY,(top+end)/2,mix);
      R=lerp(R,min(W*(H>740?.438:.358),(end-top)*.779),mix);
    }else{
      const left=clamp(.03*W,18,60)+(W<700?290:336)+12;
      const top=clamp(.034*H,19,42)+268,end=H-(H<=700?182:211);
      const side=(W-left-80)/2,below=(end-top)/2;
      if(CX-R*.61<left&&CY-R*.61<top){
        if(side>=below){
          const r=min(R*.61,side);
          CX=lerp(CX,max(CX,left+r),mix);
          R=lerp(R,r/.61,mix);
        }else{
          const r=min(R*.61,below);
          CY=lerp(CY,max(CY,top+r),mix);
          R=lerp(R,r/.61,mix);
        }
      }
    }
  }
  if(host===earth&&orbitMix()>0&&H>540){
    const mix=gain*orbitMix();
    if(mobile()){
      const tight=H<=740,top=tight?257:287,bottom=H-(tight?170:223);
      CY=lerp(CY,(top+bottom)/2,mix);
      R=lerp(R,max(52,min((bottom-top)*.55,W*(tight?.366:.44))),mix);
    }else if(W<1160){
      const top=clamp(.034*H,19,42)+220,bottom=H-clamp(.206*H,151,212);
      const portrait=smooth((1.4-W/H)/.45);
      const size=min(R,(W-111)*.47,lerp(R,max(94,(bottom-top)*.56),portrait));
      const x=min(W-79-.94*size,W/2+min(76,(1160-W)*.26)*(1-portrait));
      CX=lerp(CX,x,mix);
      CY=lerp(CY,lerp(CY+min(39,(1160-W)*.19),(top+bottom)*.5,portrait),mix);
      R=lerp(R,size,mix);
    }
  }
  if(host===earth&&visit.ground){
    const map=orbitMapFrame(W,H),mix=gain*orbitMix();
    CX=lerp(CX,map.x,mix);CY=lerp(CY,map.y,mix);
    R=lerp(R,min(map.r,R),mix);
  }
  if(host===saturn){
    const box=ringFrame(W,H,!!visit.ring);
    CX=lerp(CX,(box.left+box.right)/2,gain);
    CY=lerp(CY,(box.top+box.bottom)/2,gain);
  }
  if(host===jupiter&&H>540){
    // Leave the same room for the two maps while wiping or taking readings.
    if(mobile()){
      const tight=H<=740,start=tight?258:302,end=H-(tight?179:242);
      CY=lerp(CY,(start+end)/2,gain);
      R=lerp(R,max(48,min((end-start)*.59,W*(tight?.36:.415))),gain);
    }else if(W<900){
      CX+=gain*min(66,(900-W)*.23);
      CY+=gain*min(52,(900-W)*.3);
    }
    if(jupiterPortrait()){
      // Guided chapters replace the upper control panel with subtitles.
      // Make room for the panel again as the camera reaches Pwyll.
      const {top,bottom}=jupiterStoryArea();
      const blend=gain*journey.jovian.fit;
      CX=lerp(CX,W/2,blend);CY=lerp(CY,(top+bottom)/2,blend);
      const event=visit.jove.layout[2];
      R=lerp(R,min((.44-.035*event)*W,.485*(bottom-top)),blend);
      // At 06:28 UT Europa is 1.434 equatorial radii to the left.
      // Pan slightly before ingress so both the moon and its shadow fit.
      CX+=event*blend*max(0,1.44*.78*R*magnification+12-W/2);
    }else frameTransit(visit.jove.layout[2]*gain);
  }
  R*=lerp(1,magnification,gain);
}
function path3(c,fn,color,width=1,dash=[],segments=160){
  pen.beginPath();let live=false;
  for(let i=0;i<=segments;i++){
    const p=c.project(fn(TAU*i/segments));
    if(p.z<.09){live=false;continue}
    if(!live){pen.moveTo(p.x,p.y);live=true}
    else pen.lineTo(p.x,p.y);
  }
  pen.strokeStyle=color;pen.lineWidth=width;pen.setLineDash(dash);pen.stroke();pen.setLineDash([]);
}
function grid(i,c){
  const ring=(r,a)=>[r*cos(a),0,r*sin(a)];
  if(!i){
    for(const o of bodies.slice(1))path3(c,a=>ring(orbitR(o.au),a),'#abcfff59',.85);
    return;
  }
  if(i===3){
    // This reference plane is centered on the Local Group, not the Sun.
    const plane=(r,a)=>add(centers[3],ring(r,a));
    for(const r of [.5,1])path3(c,a=>plane(r,a),'#84b8ec70',.85,[2,6]);
    return;
  }
  if(i===2){
    const z=sky(192.86,27.13),u=norm(cross(z,centers[2])),v=cross(z,u);
    for(const r of [.53,1.07])path3(c,a=>add(add(centers[2],u,r*cos(a)),v,r*sin(a)),'#a6cbee59',.85,[3,5]);
    return;
  }
  const scale=1.09;
  for(const r of [.25,.5,.75,1])path3(c,a=>ring(r,a),'#83bffc5c',.9,r===1?[]:[2,5]);
  for(let n=0;n<144;n++){
    const t=TAU*n/144;
    const a=c.project(ring(scale,t)),b=c.project(ring(scale+(n%6===0?.033:.012),t));
    if(a.z<.15||b.z<.15)continue;
    pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y);
    pen.strokeStyle=n%6===0?'#a5d0fcb8':'#a5d0fc66';pen.lineWidth=.84;pen.stroke();
  }
}
// Both distances are observer-centered limits. Mark one tangent on each
// surface without enclosing the filaments in an opaque globe.
function horizonMarks(c){
  if(immersive)return;
  const origin=c.project(O),r0=hypot(...c.eye);
  if(origin.z<=1.01||r0<1.01)return;
  const axis=norm(c.eye),x=norm(cross(axis,c.up)),y=cross(x,axis);
  const rim=(r,a)=>c.project(add(add(mul(axis,r*r/r0),x,cos(a)*r*sqrt(1-r*r/r0/r0)),y,sin(a)*r*sqrt(1-r*r/r0/r0)));
  const rr=c.focal/sqrt(origin.z**2-1);
  if(!Number.isFinite(rr)||rr>W*4)return;
  const high=mobile()?.84:PI*.105,low=mobile()?.82:PI*.048;
  return shells.map((o,i)=>{
    const a=i?-low:PI-high,r=o.ly/horizon,p=rim(r,a);
    if(flags.grid&&p.z>.04){
      const shade=i?'#f4b375':'#9bcaff';
      const v=norm([p.x-origin.x,p.y-origin.y]);
      const length=min(rr*.32,154);
      const guide=pen.createLinearGradient(p.x,p.y,p.x-v[0]*length,p.y-v[1]*length);
      guide.addColorStop(0,shade+'b8');guide.addColorStop(1,shade+'00');
      pen.strokeStyle=guide;pen.lineWidth=.8;pen.beginPath();
      pen.moveTo(p.x,p.y);pen.lineTo(p.x-v[0]*length,p.y-v[1]*length);pen.stroke();
      for(let k=0;k<10;k++){
        const d=k*length/10,w=k===0?9:k===5?5:2.4;
        const x=p.x-v[0]*d,y=p.y-v[1]*d;
        pen.beginPath();pen.moveTo(x+v[1]*w,y-v[0]*w);
        pen.lineTo(x-v[1]*w,y+v[0]*w);pen.stroke();
      }
    }
    return p;
  });
}
const labelNodes=new Map();
function tagNode(o){
  if(!labelNodes.has(o.id)){
    if(o.survey){
      const old=tagNode.source;
      if(old){labelNodes.get(old)?.remove();labelNodes.delete(old)}
      tagNode.source=o.id;
    }
    const el=document.createElement('button');el.className='tag';el.textContent=o.name;
    el.onclick=()=>galileans.includes(o)||orbiter(o.id)?openVisit(o.id):selectObject(o);
    if(orbiter(o.id)){
      el.classList.add('orbiter');el.style.setProperty('--tint',o.tint);
    }
    el.onpointerenter=()=>showHover(o);
    el.onpointerleave=()=>showHover(null);
    $('#labels').append(el);labelNodes.set(o.id,el);
  }
  return labelNodes.get(o.id);
}
function marker(o,p,emphasis,home){
  const {x,y}=p, nucleus=['galactic-center','andromeda','triangulum','scale-2'].includes(o.id);
  const col=home?'115,255,224':o.kind==='Quasar'?'255,182,113':nucleus?'255,214,162':'160,207,255';
  if(!nucleus||!flags.model||o===hover||p.size<6){
    const r=emphasis?3.4:home?2.5:1.8;
    glow(pen,x,y,r*6.8,col,emphasis?.9:.65);
    circle(pen,x,y,r,'#fffdf9');
  }
  if((emphasis||home)&&(!nucleus||p.size<=5||emphasis)){
    circle(pen,x,y,emphasis?11.5:7.5,null,'rgba('+col+',.84)',1);
  }
}
// On the opening orbit the two primary labels have predictable motion.
// Follow the Sun around a soft rectangle outside its projected orbit, so
// the label never has to flip sides while passing the galactic center.
function openingLabelLayout(p,a,b){
  const dx=p.x-CX,dy=p.y-CY,len=(dx**4+dy**4)**.25;
  if(len<.1)return;
  const low=H<=540;
  const sides=low||(!mobile()&&(H<=650||CX<574&&CY-.60*R<(CX<470?183:198)));
  const rightMargin=low?65:mobile()?(W<=350?6:12):compact()?68:94;
  const rx=min(CX-a/2-rightMargin,max((a+b)/2+20,.57*R+a/2+14));
  const ry=min(H-(mobile()?255:compact()?196:164)-CY,max(66,.55*R+29),mobile()?CY-194:H);
  const u=dx/len,v=dy/len;
  // In a shallow viewport the free space is beside the disk, between
  // the launch card, the vertical tools and the row of flight buttons.
  const x=sides?min(W-rightMargin-a/2,CX+.83*R+a/2+8):CX+rx*u;
  const edge=clamp(.03*W,24,60)+258+a/2;
  const clearance=W>1050&&H>650?clamp(.034*H,19,42)+(flags.model?340:276)-max(0,x-edge):0;
  const y=sides?clamp(CY+1.13*dy,low?75:146,H-(low?129:196)):max(clearance,CY+ry*v);
  const coreX=sides?max(b/2+12,CX-.73*R-b/2):CX-(b/2+clamp(R*.13,22,56))*u;
  const lift=low?min(flags.model?218:188,H-111):
    W>1050&&H>650?clamp(.034*H,19,42)+(flags.model?339:275):173;
  const coreY=sides?max(lift,CY-.12*R):CY-clamp(R*.245,27,62)*v;
  return {x,y,coreX,coreY};
}
function placeOpeningLabels(records,visible,rects){
  if(!flags.names||focus||selected||journey.active||anim||touring||!atOpeningPose())return;
  const sun=records.find(r=>r.o.id==='scale-0'),core=records.find(r=>r.o.id==='galactic-center');
  if(!sun||!core)return;
  const width=o=>pen.measureText(o.name).width+o.name.length*.14;
  const a=width(sun.o),b=width(core.o),layout=openingLabelLayout(sun.p,a,b);
  if(!layout)return;
  const {x,y,coreX,coreY}=layout;
  const place=({o,p,origin},x,y,w,inset)=>{
    const label=tagNode(o);
    const dx=x-p.x,dy=y-p.y,d=hypot(dx,dy);
    const stop=1-min((w/2+6)/max(.001,abs(dx)),15/max(.001,abs(dy)));
    if(stop*d>inset){
      pen.beginPath();pen.moveTo(p.x+dx*inset/d,p.y+dy*inset/d);
      pen.lineTo(p.x+dx*stop,p.y+dy*stop);
      pen.lineWidth=.9;pen.strokeStyle=origin?'#83eddbbe':'#d3dffe9e';pen.stroke();
    }
    const left=x-w/2;
    label.style.left=left.toFixed(2)+'px';label.style.top=y.toFixed(2)+'px';
    label.classList.toggle('origin',origin);label.classList.remove('focus');label.hidden=false;
    rects.push({x:left,y,width:w});visible.add(o.id);
  };
  place(core,coreX,coreY,b,min(19,R*.1));
  place(sun,x,y,a,8);
}
// The companion has its own moving orbit. Prefer an adjacent caption,
// then move above or below it if the Earth or the tools occupy the gap.
function companionLabel(m,e,width,w=W,h=H){
  if(!e||m.x+m.size<0||m.x-m.size>w)return null;
  const short=h<=540,phone=w<=570&&!short,stacked=phone&&h<=740;
  const right=w-(stacked?55:phone?10:short?70:103);
  const top=short?71:phone?(stacked?232:248):83;
  const bottom=h-(short?110:phone?(stacked?194:254):178);
  const offset=m.size+9,dir=m.x>=e.x?1:-1;
  const positions=[dir,-dir].map(d=>[m.x+offset*d-(d<0?width:0),m.y]);
  const cx=clamp(m.x-width/2,9,right-width);
  for(const dy of [-1,1])positions.push([cx,m.y+dy*(m.size+19)]);
  for(const [x,y] of positions){
    if(x<8||x+width>right||y<top||y>bottom)continue;
    if(!phone&&x<(short?245:330)&&y<(short?182:218))continue;
    if(abs(x+width/2-m.x)>width+offset)continue;
    const dx=clamp(e.x,x,x+width)-e.x,dy=clamp(e.y,y-12,y+12)-e.y;
    if(hypot(dx,dy)>e.size+5)return {x,y,width};
  }
  return null;
}
function placeTags(i,c,ends,visible){
  if(visitHost()===earth&&orbitMix()>0){hot=drawEarthOrbits(c,visible);return}
  const lens=gravity[visitHost()?.id];
  if(lens){drawGravity(c,lens);return}
  if(visitHost()===proxima||visit.body===componentC.id&&visitHosts.proxima.includes(currentTransfer()?.from)){
    drawProxima(c,visible);return;
  }
  if(multipleStars[visitHost()?.id]){drawMultiple(c,visible);return}
  const span=c.span,au=span/AU;
  // Choose recognizable landmarks by their visibility, independently of the ruler.
  const ids=[];
  if(au<=270)ids.push(...namesByScene[0]);
  else if(span<750)ids.push('sun');
  if(span>=.65&&span<=1200)ids.push(...namesByScene[1].slice(1));
  if(span>=750&&span<175000)ids.push('scale-0');
  if(span>140&&span<175000)ids.push(...namesByScene[2].slice(1));
  if(span>=175000)ids.push(span<12e6||span>4e9?'scale-2':'scale-3');
  if(span>40000&&span<=20e6)ids.push(...namesByScene[3].slice(1));
  if(span>2e6&&span<=450e6)ids.push(...namesByScene[4].slice(1));
  if(span>60e6&&span<=3.5e9)ids.push(...namesByScene[5].slice(1));
  if(span>450e6)ids.push(...namesByScene[6].slice(1));
  const following=(journey.active&&journey.route==='andromeda'||anim?.express)&&span>=M31_OUT&&span<3.2e6;
  const home=following?'andromeda':ids[0],pinned=focus||selected;
  if(following)ids.unshift('andromeda');
  if(pinned&&pinned!==wormhole&&!pinned.host&&!shells.includes(pinned)&&!stages.includes(pinned))ids.unshift(pinned.id);
  const priorities=[...new Set(ids)].map(byId);
  if(ends)priorities.unshift(...shells);
  const records=priorities.map(o=>{
    const isShell=shells.includes(o);
    const p=isShell?ends[shells.indexOf(o)]:c.projectWorld(worldPosition(o));
    return {o,p,isShell,origin:o.id===home,selected:o===selected};
  }).filter(({o,p})=>p&&p.z>.04&&p.z<11&&p.x>-170&&p.x<W+170&&p.y>-160&&p.y<H+160&&
    (o===pinned||o.id===home||o.au!==undefined||!o.ly||o.ly/span>.066));
  const sunXY=c.project(O);
  let jovianHits=null;
  const planets=records.filter(({o})=>o.au!==undefined).sort((a,b)=>b.p.z-a.p.z);
  for(const {o,p} of planets){
    const mag=pow(scales[0]/span*3.2/p.z,.73);
    const bigScale=1-fadeLog(span,scales[0]*.045,scales[0]*.5);
    const base=o.size*(mobile()?.77:1);
    const cap=min(mobile()?W*(o.id==='saturn'?.185:.31):H*.195,o.id==='saturn'?R*.42:R*.565);
    const size=min(cap,mag*base*(1+bigScale*max(0,12/base-1)));
    p.size=max(o.au?1.1:2.3,size);
    if(o===focus&&o.stage===0)p.size=lerp(p.size,cap,fadeLog(detailPower(),1.1,18));
    if(o.au&&au>75)pen.globalAlpha=1-fadeLog(au,75,270);
    if(focus?.stage===0&&o!==focus){
      const f=fadeLog(detailPower(),1.45,8.4);
      p.size=lerp(p.size,min(p.size,o.au?2.2:10),f);
      pen.globalAlpha*=1-(o.au?.68:.16)*f;
    }
    if(o===focus&&illustratedBody(o)){
      const power=fadeLog(detailPower(),1.6,17);
      p.size=lerp(p.size,R*(o.au?.74:.61),power);
    }
    if(o===focus&&o===jupiter&&visit.jove?.layout[0]<1){
      jovianHits=drawJovianSystem(c,p,visible);
      pen.globalAlpha=1;
      continue;
    }
    const mapped=o===focus&&(o===mars&&drawMars(c,p)||o===saturn&&drawSaturn(c,p)||
      o===mercury&&drawMercury(c,p)||o===jupiter&&drawJupiter(c,p));
    if(o===earth)drawEarthMoon(c,p,records);
    else if(!mapped){
      const pos=o===focus&&o.au?norm(mul(o.p,-1)):null;
      const angle=pos?Math.atan2(-dot(pos,c.up),dot(pos,c.right)):Math.atan2(sunXY.y-p.y,sunXY.x-p.x);
      // Place the simulated storm on Jupiter's visible hemisphere at
      // arrival. The same longitude offset is retained on manual turns.
      const pose=o!==focus?null:o===jupiter?jupiterIllustration():state;
      drawBody(pen,o.id,p.x,p.y,p.size,angle,pose,pos?dot(c.back,pos):.56,
        o===focus&&o.au===0?c:null);
    }
    pen.globalAlpha=1;
  }
  if(immersive){
    if(flags.model&&focus?.kind==='Star'&&focus.stage!==0&&detailPower()>1.7){
      const p=c.projectWorld(worldPosition(focus));
      if(p.z>.04)paintStar(focus,p,c);
    }
    hot=[];return;
  }
  for(let j=records.length-1;j>0;j--){
    const {p,o}=records[j];
    if((o.au!==undefined||o===moon)&&au<55)continue;
    if(records.slice(0,j).some(k=>hypot(p.x-k.p.x,p.y-k.p.y)<(mobile()?18:14)))records.splice(j,1);
  }
  for(const rec of [...records].reverse()){
    const {p,o,origin}=rec;
    if(o===moon)continue;
    if(focus&&detailPower()>1.7&&guideWeight(focus,span)>.5&&o!==focus)continue;
    const emphasis=rec.selected||o===hover;
    if(o.au===undefined){
      if(o===focus&&closeModel(o)&&detailPower()>2&&flags.model&&
          (o.survey?p.k*o.extent/c.span>10:gpu.volume||!diskModel(o)))continue;
      const radius=localRadii[o.id];
      if(radius)p.size=clamp(p.k*radius*groupScale(span)/span*.26,5,55);
      if(o===focus&&detailPower()>1.7&&o.kind==='Star'&&flags.model){
        paintStar(o,p,c);
      }else{
        // Keep a plain locator if the selected survey did not load.
        const resolved=radius&&(isCloud(o)?window.MAGELLANIC:flags.model);
        if(!(focus===o&&detailPower()>1.7&&resolved)){
          const locator=o===focus&&isCloud(o)&&!resolved;
          marker(o,p,emphasis||locator,origin);
        }
      }
    }else if(emphasis&&o!==focus)circle(pen,p.x,p.y,p.size+6,null,'#87f5e5',1.1);
  }
  hot=records.filter(({o})=>!focus||detailPower()<=1.7||o===focus||o===moon)
    .map(({p,o})=>({p,o:o===earth&&visitHost()===earth&&moonView(visit.body)?byId(visit.body):o}));
  if(jovianHits&&visitHost()===jupiter)hot=jovianHits;
  const ruler=groupRuler(c,records);
  const rects=ruler?[ruler]:[],limit=(ruler?1:0)+(homeMotion?2:journey.active?(mobile()?2:3):mobile()?4:compact()?5:i===0?10:i===6?5:6);
  const fontSize=mobile()||W<=760?12:W<=1050?13:14;
  pen.font='500 '+fontSize+'px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  placeOpeningLabels(records,visible,rects);
  // Keep both targets accessible on short displays, where only a few
  // planet labels fit. Their positions still follow the projected bodies.
  const homeFlight=journey.active&&(journey.route==='earth'||journey.route==='moon');
  const giantFlight=journey.active&&journey.route==='jupiter';
  let earthLabel;
  if(i===0&&(homeFlight||giantFlight||compact()&&records.some(r=>r.o===moon))){
    const priority=giantFlight?r=>r.o===jupiter?0:r.origin?1:2:
      homeFlight?r=>r.o===earth?0:r.o===moon?1:r.origin?2:3:
      r=>r.origin?0:r.o===moon?1:r.o===earth?2:3;
    records.sort((a,b)=>priority(a)-priority(b));
  }
  for(const {p,o,isShell,origin,selected:chosen} of records){
    if(visible.has(o.id))continue;
    if(o!==moon&&focus&&detailPower()>1.7&&guideWeight(focus,span)>.5)continue;
    if(!flags.names&&!(chosen||o===hover))continue;
    if((o.au||o===moon)&&au>90)continue;
    if(rects.length>=limit&&!chosen)continue;
    const label=tagNode(o);
    if(o===proxima)label.style.transform='';
    const labelText=compact()&&o.id==='cmb'?'CMB':o.name;
    if(label.textContent!==labelText)label.textContent=labelText;
    label.setAttribute('aria-label',o.name);
    const width=pen.measureText(labelText).width+labelText.length*.6+2;
    if(o===moon&&visitHost()===earth){
      const spot=companionLabel(p,records.find(r=>r.o===earth)?.p,width);
      if(spot){
        visible.add(o.id);rects.push(spot);
        label.style.left=round(spot.x)+'px';label.style.top=round(spot.y)+'px';label.hidden=false;
        label.classList.toggle('focus',chosen);
      }
      continue;
    }
    const right=ruler?p.x>ruler.x+ruler.width/2:p.x>CX+3||origin;
    const size=p.size||5;
    const clearance=o.kind==='Galaxy'||o.id==='scale-2'?min(size*4.2,72):o.id==='saturn'?size*2.15:size;
    const first=isShell&&!compact()?clamp(.26*R,50,100):origin&&i?max(27,clearance+8):max(13,clearance+8);
    const directions=right?[1,-1]:[-1,1];
    let spot=null;
    const heights=isShell?[p.y<CY?-first*.53:first*.53,0,26,-26]:origin&&i?[22,-22,0,37]:
      o===moon?[0,-18,20,-36,36,54,-54,72,-72]:[0,-18,20,-36,36];
    for(const dy of heights){
      for(const d of directions){
        const offset=first+(abs(dy)>28&&!isShell?15:0);
        const x=p.x+d*offset-(d<0?width:0),y=p.y+dy;
        if(x<10||x+width>W-10||y<(H<=540?68:mobile()?126:73)||y>H-(H<=540?114:mobile()?250:129))continue;
        if(!journey.active&&underFlightCards(x,y))continue;
        if(i===6&&H<=540&&x<231&&y>H-135)continue;
        if(journey.active&&y>H-(H<=540?154:193))continue;
        if(!mobile()&&H>540&&y>H-max(169,H*.22))continue;
        if(!mobile()&&H>540&&y>H-max(238,H*.265)&&x<min(W*.46,465))continue;
        if(!mobile()&&x+width>W-105&&abs(y-H*.46)<115)continue;
        if(rects.some(r=>abs(y-r.y)<29&&x<r.x+r.width+17&&x+width>r.x-17))continue;
        if(records.some(other=>other.o!==o&&abs(other.p.y-y)<(other.p.size||6)+8&&other.p.x>x-7&&other.p.x<x+width+7))continue;
        spot={x,y,d,width};break;
      }
      if(spot)break;
    }
    if(!spot)continue;
    rects.push(spot);visible.add(o.id);
    if(o===earth)earthLabel=spot;
    const {x,y,d}=spot;
    if(abs(y-p.y)>4||isShell||(size>14&&o.au===undefined)){
      const end=x-(d===1?6:-width-6);
      const start=norm([d*(abs(y-p.y)||1),p.y-y]);
      const sign=isShell?1:.62;
      const inset=o.au===undefined&&o!==moon?min(10,size+2):size+2;
      pen.beginPath();pen.moveTo(p.x+start[0]*inset,p.y-start[1]*inset);
      if(abs(y-p.y)>inset)pen.lineTo(p.x+d*abs(y-p.y)*sign,y);
      pen.lineTo(end,y);
      pen.lineWidth=.9;pen.strokeStyle=origin?'#72edddbf':'#b3cff2a8';pen.stroke();
    }
    label.style.left=round(x)+'px';label.style.top=round(y)+'px';label.hidden=false;
    label.classList.toggle('origin',origin);label.classList.toggle('focus',chosen);
  }
  if(flags.names&&!journey.active&&!visitHost()&&solarRegion())placeSolarISS(earthLabel,rects,records,visible);
  if(flags.names&&visitHost()===earth&&visit.body==='earth')drawEarthISS(c,records,rects,visible);
}
// Objects too small to resolve in the catalogs get a local, illustrative
// model. It shares the world-space center of the selected landmark.
function closeModel(o){
  return !!o && (o.kind==='Early galaxy'||o.kind==='Galaxy'&&o.stage!==3||
    ['Nebula','Supernova remnant','Open cluster','Globular cluster','Supercluster','Galaxy cluster','Quasar'].includes(o.kind));
}
function paintStar(o,p,c){
  if(o.survey==='HYG'){
    p.size=max(1.6,min(129,R*.46)*fadeLog(detailPower(),2,closeZoom(o))**2);
    if(p.size<4)marker(o,p,false,false);
    else drawExostar(pen,+o.number,o.bv,p.x,p.y,p.size,c);
  }else{
    p.size=min(115,R*.43)*fadeLog(detailPower(),1,7);
    drawBody(pen,'sun',p.x,p.y,p.size);
  }
}
function diskModel(o){
  if(o.survey)return o.morph==='Spiral';
  return o.id!=='m87'&&['Galaxy','Early galaxy'].includes(o.kind);
}
function paintCloseModel(c,visibility){
  if(!flags.model||!closeModel(focus)||detailPower()<=1.3)return;
  const p=worldPosition(focus),zoom=closeZoom(focus),radius=focus.extent||scales[focus.stage]/zoom;
  const alpha=visibility*fadeLog(detailPower(),1.3,zoom*.85)*guideWeight(focus,c.span);
  const center=mul(p,1/c.span);
  const pos=c.project(center);
  if(pos.z<.04||pos.z>13||abs(pos.x-CX)>W*2||abs(pos.y-CY)>H*2)return;
  const px=pos.k*radius/c.span;
  if(focus.survey&&px<4)return;
  if(gpu.volume&&diskModel(focus)){
    if(focus.survey){
      const {major,normal}=sourceAxes(focus);
      if(gpu.gl||abs(dot(c.back,normal))>.16){
        gpu.volume.paint(c,p,radius,major,normal,alpha,focus.code.includes('B'));
        return;
      }
    }else{
      const normal={sombrero:[-.17,.98,.06],m82:[-.18,.97,-.22],whirlpool:[.76,.62,.07],
        'centaurus-a':[.69,.57,-.34],sculptor:[-.08,.94,-.39]}[focus.id]||[.56,.77,-.11];
      gpu.volume.paint(c,p,radius,[.5,-.1,.4],normal,alpha,focus.id!=='m81');
      return;
    }
  }
  const offset=inUnits(c,radius);
  offset.eye=add(c.eye,center,-1);
  offset.project=x=>c.project(add(center,x,radius/c.span));
  const model=getDeepField(focus);
  if(!model)return;
  const gain=focus.survey?clamp((px/219)**1.7,.003,2.6):
    clamp((R/270)**1.45,.32,2)*clamp((detailPower()/zoom)**1.6,.005,2.25);
  gpu.draw(model,offset,alpha*gain);
}
function paintGalaxies(c,visibility){
  const span=c.span;
  const group=visibility*fadeLog(span,3e4,2e5)*(1-fadeLog(span,3.8e6,21e6));
  // Keep an intervening illustrated spiral arm from hiding the selected
  // OGLE field as the camera crosses the Milky Way on the approach.
  const isolated=isCloud(focus)?
    fadeLog(max(span,hypot(...add(mul(c.target,span),worldPosition(focus),-1))),localRadii[focus.id]*5,160000):1;
  const mw=visibility*isolated*(1-fadeLog(span,2e6,6e6)),scale=groupScale(span);
  const field=fadeLog(span,110,1900);
  const near=focus&&['andromeda','triangulum'].includes(focus.id)&&detailPower()>1;
  const exposure=clamp((R/310)**1.3,.38,2.3)*(focus&&closeModel(focus)?1-.89*fadeLog(detailPower(),1.25,6):1);
  if(gpu.volume!==false&&(mw>0||group>0||closeModel(focus))){
    try{
      gpu.volume??=createDiskRenderer();
      if(mw>0)gpu.volume.paint(c,galacticCenter,localRadii['scale-2']*scale,norm(galacticCenter),galacticPole,
        mw*(.145+.855*fadeLog(span,2100,21000)),'milky');
      if(group>0||near){
        m31Disk(c,M31_CENTER,max(group,near?1:0),0,scale);
        gpu.volume.paint(c,worldPosition(byId('triangulum')),localRadii.triangulum*scale,[.3,1,.1],[-.978,.107,.162],max(group,near?1:0),false);
      }
    }catch(err){console.warn('Volume lighting unavailable',err);gpu.volume=false}
  }
  if(mw>0&&field>0){
    const weight=gpu.volume ? .57 : 1.9;
    const gain=weight*mw*field*clamp((50000/span)**1.68,.002,2.8);
    gpu.draw(getBuffer(2),inUnits(c,scales[2]),gain*exposure);
  }
  if(group>0||near){
    const gain=max(group,near?1:0)*clamp((2.1e5/span)**1.77,.008,1.54);
    gpu.draw(getBuffer(3),inUnits(c,scales[3]),gain*exposure*(gpu.volume?.76:2.5));
  }
}
function render(){
  if(visit.walk){dirty=false;renderWalk(visit.walk);return}
  if(visit.loadingWalk?.arrival){dirty=false;return}
  if(deferDisks){deferDisks=false;prepareDisks()}
  surveyLayer=null;
  frameAtlas();
  dirty=false;gpu.begin(W,H,DPR);pen.clearRect(0,0,W,H);
  const neighbor=journey.active&&journey.route==='proxima';
  if(neighbor&&journey.time>=bMetric.lensEnd){
    hot=[];paintInterstellar(journey.time);return;
  }
  if(renderCupola())return;
  const lens=gravity[visitHost()?.id];
  updateObservation(lens);
  if(m31.active){renderM31();return}
  const current=active(),visible=new Set(),c=getCam(),s=c.span,au=s/AU;
  const hostLight=1-lensVisibility(lens);
  const closeUp=focus&&detailPower()>1.3&&closeModel(focus)?fadeLog(detailPower(),1.3,closeZoom(focus)*.75):0;
  const exposure=clamp((R/310)**1.32,.39,2.4)*(1-.87*closeUp);
  const field=(i,opacity,innerFade=0)=>{
    if(opacity<.002)return;
    const layer=inUnits(c,i===7?AU:scales[i]);layer.innerFade=innerFade;
    if(i===6)layer.web=fadeLog(s,1.1e9,8e9);
    const data=getBuffer(i);
    gpu.draw(data,layer,opacity);
    if(i===1||i===5)setSurveyLayer(i,layer,data,opacity);
  };
  if(flags.stars&&gpu.gl){
    const skyCam={...c,eye:O};
    const contrast=isCloud(focus)?1-.69*fadeLog(detailPower(),2,12):1;
    gpu.draw(starBackdrop(),skyCam,contrast*(.88-.54*fadeLog(s,120e6,5e9))*(.82+.2*fadeLog(s,15000,70000)));
  }
  if(focus===M31&&s<300000){
    const diskCam={...c,aim:O,eye:add(c.eye,M31_CENTER,-1/s),
      fromDisk:p=>c.projectWorld(add(M31_CENTER,p))};
    for(const {layer,buf,gain} of m31Layers(diskCam))gpu.draw(buf,layer,gain);
  }
  if(flags.model){
    if(hostLight>0){
      paintGalaxies(c,hostLight);
      paintCloseModel(c,hostLight);
    }
    field(0,1-fadeLog(au,38,160));
    field(7,exposure*(.88+.67*fadeLog(au,55,235)-.43*fadeLog(au,2200,6800))*
      fadeLog(au,3,22)*(1-fadeLog(s,1.45,6.4)),1);
    const fine=fadeLog(s,.58e9,2.1e9)*(1-fadeLog(s,7.8e9,24e9));
    if(fine>.001)gpu.draw(detailedWeb(),inUnits(c,10.6e9),1.82*exposure*fine*clamp((5.2e9/s)**1.6,.01,2));
    const spread=(c.radius/R)**1.35;
    field(6,1.24*exposure*spread*fadeLog(s,450e6,2.37e9)*clamp((horizon/s)**1.03,.04,6.4));
  }
  paintVariables(c);
  const resolved=multipleStars[visitHost()?.id]||visitHost()===proxima?1-fadeLog(detailPower(),1.2,5):1;
  field(1,exposure*resolved*fadeLog(s,.48,4.2)*(1-fadeLog(s,1700,4400))*clamp((175/s)**1.5,.015,1.25));
  field(5,hostLight*exposure*fadeLog(s,2.7e6,11e6)*(1-fadeLog(s,2.3e9,14e9))*clamp((437e6/s)**1.75,.013,1.75));
  pen.save();
  let ends=null;
  if(!lens&&!immersive&&flags.grid&&(!focus||detailPower()<1.7)){
    for(let j=0;j<6;j++){
      const ratio=s/scales[j];
      let opacity=j===0?1-fadeLog(ratio,1.2,5):fadeLog(ratio,.34,.91)*(1-fadeLog(ratio,1.2,3.4));
      if(opacity<.01)continue;
      pen.globalAlpha=opacity*(j===0?.86:.47);
      grid(j,inUnits(c,scales[j]));
    }
    pen.globalAlpha=1;
  }
  if(s>horizon*.32){
    const h=inUnits(c,horizon);
    const surface={...h,eye:mul(c.eye,1/h.ratio),target:mul(c.target,1/h.ratio),
      project:v=>{const p=h.project(v);p.z/=h.ratio;return p}};
    pen.globalAlpha=fadeLog(s/horizon,.32,.63);
    ends=horizonMarks(surface);pen.globalAlpha=1;
  }
  placeTags(current,c,ends,visible);
  if(pilot.free)updateSight();
  if(courseStop)drawCourseSight(c);
  const pointer=surveyHover(hover);
  if(pointer)circle(pen,pointer.x,pointer.y,9,null,'#83f8ed',1.25);
  pen.restore();
  labelNodes.forEach((el,id)=>{if(!visible.has(id))el.hidden=true});
  if(hover)showHover(pointer||hot.some(h=>h.o===hover)?hover:null);
  if(neighbor&&journey.time>bMetric.lensStart)paintInterstellar(journey.time);
  if(!journey.active)updateHud(current);
  else if(journey.route==='earth'||journey.route==='moon'||journey.route==='jupiter')updateJourneyCaption();
}

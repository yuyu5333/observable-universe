'use strict';
// The globe shows a path through inertial space. On this plate carrée
// inset each point instead uses Earth’s orientation at its own time.
const groundPoint=p=>({x:.5+p.lon/360,y:.5-p.lat/180});
function groundTrack(o,ms){
  const parts=[[]];
  let last;
  for(const sample of orbitTrail(o,ms,true)){
    const p=groundPoint(sample);
    if(last&&abs(last.x-p.x)>.5){
      const edge=last.x>.5?1:0;
      const dx=p.x-last.x+(edge===1?1:-1);
      const y=dx?lerp(last.y,p.y,(edge-last.x)/dx):last.y;
      parts.at(-1).push({x:edge,y});
      parts.push([{x:1-edge,y}]);
    }
    parts.at(-1).push(p);
    last=p;
  }
  return parts;
}
function terminatorLatitude(frame,u){
  const a=TAU*(u-.5),{north,east,front,sun}=frame;
  const along=dot(sun,front)*cos(a)+dot(sun,east)*sin(a);
  const pole=dot(sun,north);
  return Math.atan2(pole<0?along:-along,abs(pole));
}
// Leave a clear area for the orbit camera, including on phones where
// there is only enough room for a compact map next to the target.
function orbitMapFrame(w,h){
  const low=h<=540,phone=w<=570&&!low,short=phone&&h<=740;
  const pad=w<=364?11:w<=570?16:w<=760?18:clamp(.03*w,24,60);
  const panel=low?min(235,.53*w):phone?w-2*pad:330;
  const top=low?60:phone?short?115:119:clamp(.034*h,19,42)+65;
  const beside=low?w>=500:!phone&&(w<780||w<h*1.02);
  const compact=low||phone;
  const split=low||short&&h<625;
  const width=low?clamp(w-422,137,234):phone?min(panel,clamp(h-495,138,295)):
    beside?min(w-2*pad-panel-12,285):clamp(2*(h-454),160,330);
  const l=beside?pad+panel+8:phone&&!split?(w-width)/2:pad;
  const t=beside?top:top+(low?137:short?136:156);
  const box={l,t,r:l+width,b:t+width/2+(compact?6:29)};
  const stack=!split&&(phone||beside);
  const start=stack?box.b+6:low?62:phone?t:top;
  const end=h-(low?123:phone?short?181:244:clamp(.2*h,151,212));
  const left=stack?9:max(box.r,low&&!beside?0:phone?0:pad+panel)+7;
  const right=w-(phone?short?49:9:low?65:79);
  const r=max(41,min((end-start)*.5,(right-left)*.49));
  const x=clamp(w*.5,left+r,right-r);
  return {box,width,compact,dx:l-pad,beside,stack,x,y:(start+end)/2,r};
}
function initOrbitMap(){
  $('#orbit-map-toggle').onclick=()=>{
    visit.ground=!visit.ground;
    dirty=true;save();
  };
  for(const o of orbiters){
    const pin=document.createElement('button');
    pin.id='pin-'+o.id;pin.title=o.name;
    pin.setAttribute('aria-label','Locate '+o.name+' from map');
    pin.style.setProperty('--tint',o.tint);
    pin.onclick=()=>openVisit(o.id);
    $('#orbit-map-pins').append(pin);
  }
}
const groundMap={};
function groundBackdrop(ctx,w,h,ms){
  const surface=earthMaps.day.image;
  if(surface&&surface!==groundMap.source){
    const tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const layer=tile.getContext('2d');
    layer.imageSmoothingQuality='high';
    layer.filter='brightness(1.27) contrast(.92) saturate(.8)';
    layer.drawImage(surface,0,0,w,h);
    Object.assign(groundMap,{source:surface,tile});
  }
  ctx.fillStyle='#152b44';ctx.fillRect(0,0,w,h);
  if(surface){
    ctx.globalAlpha=.78;
    ctx.drawImage(groundMap.tile,0,0);
    ctx.globalAlpha=1;
  }
  if(flags.model){
    const frame=orbitFrame(ms);
    const pole=dot(frame.north,frame.sun)<0?0:h;
    ctx.beginPath();ctx.moveTo(0,pole);
    for(let x=0;x<=w;x+=2)ctx.lineTo(x,h*(.5-terminatorLatitude(frame,x/w)/PI));
    ctx.lineTo(w,pole);ctx.closePath();
    ctx.fillStyle='#040d2187';ctx.fill();
  }
  if(flags.grid){
    ctx.beginPath();
    for(let i=1;i<12;i++){
      ctx.moveTo(i*w/12,0);ctx.lineTo(i*w/12,h);
      if(i>=6)continue;
      ctx.moveTo(0,i*h/6);ctx.lineTo(w,i*h/6);
    }
    ctx.strokeStyle='#99bde73b';ctx.lineWidth=1;ctx.stroke();
  }
}
function drawOrbitMap(body,ms){
  const frame=orbitMapFrame(W,H),panel=$('#orbit-map');
  if(panel.frameKey!==W+'x'+H){
    panel.frameKey=W+'x'+H;
    panel.style.top=frame.beside?'-1px':'calc(100% + 6px)';
    panel.style.left=frame.dx-1+'px';
    panel.style.width=frame.width+'px';
    panel.classList.toggle('compact',frame.compact);
  }
  const canvas=$('#orbit-map-view'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  const {width:w,height:h}=canvas;
  groundBackdrop(ctx,w,h,ms);
  const el=$('#orbit-map-range');
  const label=(body?body.name+' · ':'')+(flags.grid?'Last orbit':'Position');
  if(el.textContent!==label)el.textContent=label;
  for(const o of orbiters){
    const paths=flags.grid&&(!body||body===o)?groundTrack(o,ms):null;
    if(paths){
      ctx.lineJoin='round';ctx.beginPath();
      for(const part of paths){
        ctx.moveTo(part[0].x*w,part[0].y*h);
        for(let i=1;i<part.length;i++)ctx.lineTo(part[i].x*w,part[i].y*h);
      }
      ctx.strokeStyle='#000c1ca8';ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle=o.tint;ctx.lineWidth=body?2.7:2;ctx.stroke();
    }
    const pt=paths?paths.at(-1).at(-1):groundPoint(orbitSample(o,ms,orbitData(o)));
    const pin=$('#pin-'+o.id);
    pin.style.left=(100*pt.x).toFixed(3)+'%';
    pin.style.top=(100*pt.y).toFixed(3)+'%';
    pin.setAttribute('aria-pressed',body===o);
  }
}

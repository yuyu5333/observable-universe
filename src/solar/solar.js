'use strict';
// Reuse the same destinations on a wide dock and in the compact search
// picker. Keep the Moon and both stations next to their host.
const solarItems=bodies.flatMap(o=>o===earth?[o,moon,orbiter('iss'),orbiter('tiangong')]:[o]);
const solarBody=o=>bodies.includes(o);
function solarPose(o){
  if(o===saturn)return saturnPose('oblique');
  if(o.au===0)return {...solarView,pitch:-.26};
  const sun=norm(mul(o.p,-1)),side=cross([0,1,0],sun);
  const direction=add(mul(sun,.76),side,.65);
  return globePose(norm(add(direction,[0,1,0],.23)));
}
function launchSolar(o){
  openVisit(o.id);
}
// At Solar System scale the station and Earth project onto the same
// pixel. Attach an action to Earth's label instead of inventing a wider
// orbit. Keep it separate from the four position markers in Earth orbit.
function* stationLabelSlots(anchor,p,width){
  if(anchor){
    const left=anchor.x-7-width,right=anchor.x+anchor.width+7;
    const middle=anchor.x+(anchor.width-width)/2;
    yield [anchor.d<0?left:right,anchor.y];
    for(const x of [middle,left,right]){
      yield [x,anchor.y+34];
      yield [x,anchor.y-34];
    }
  }
  // A conjunction can hide even the Earth label. Route a short leader
  // into the nearest vacant space without displacing another planet.
  const side=p.x<CX?-1:1;
  for(const gap of [44,72,96])for(const dy of [0,-32,32,-58,58]){
    for(const d of [side,-side])yield [p.x+(d>0?gap:-gap-width),p.y+dy,d];
  }
}
function clearStationLine(a,b,labels,bodies){
  // The three-pixel clearance exceeds the gap between samples. An
  // obstructed line could accidentally point to the wrong planet.
  const steps=Math.ceil(hypot(b.x-a.x,b.y-a.y)/3);
  for(let i=0;i<=steps;i++){
    const x=lerp(a.x,b.x,i/steps),y=lerp(a.y,b.y,i/steps);
    if(labels.some(q=>abs(y-q.y)<12&&x>=q.x-4&&x<=q.x+q.width+4))return false;
    if(bodies.some(({o,p})=>o!==earth&&hypot(p.x-x,p.y-y)<p.size*(o===saturn?2:1)+3))return false;
  }
  return true;
}
function placeSolarISS(anchor,labels,bodies,visible){
  const width=52,id='solar-iss',p=bodies.find(b=>b.o===earth)?.p;
  if(!p||p.x<0||p.x>W||p.y<0||p.y>H)return;
  const bottom=H-(H<=540?113:mobile()?243:148);
  let spot;
  for(const [x,y,d] of stationLabelSlots(anchor,p,width)){
    const right=x+width;
    if(x<7||right>W-7||y<(H<=540?68:73)||y>bottom||underFlightCards(x,y-12))continue;
    if(right>W-74&&abs(y-H*.46)<118&&(!mobile()||H<=740))continue;
    if(labels.some(b=>abs(y-b.y)<27&&x<b.x+b.width+4&&right>b.x-4))continue;
    if(bodies.some(({o,p})=>hypot(p.x-clamp(p.x,x,right),p.y-clamp(p.y,y-12,y+12))<
      (p.size||4)*(o===saturn?2:1)+3))continue;
    spot??={x,y};
    if(d){
      const end=d>0?x-3:right+3;
      if(!clearStationLine(p,{x:end,y},labels,bodies))continue;
      const v=norm([end-p.x,y-p.y]),inset=p.size+2;
      pen.beginPath();pen.moveTo(p.x+v[0]*inset,p.y+v[1]*inset);pen.lineTo(end,y);
      pen.strokeStyle='#73f7e07a';pen.lineWidth=.9;pen.stroke();
    }
    spot={x,y};break;
  }
  if(!spot)return;
  let label=labelNodes.get(id);
  if(!label){
    label=document.createElement('button');
    label.className='tag solar-iss';
    label.innerHTML=icon('satellite')+'ISS';
    label.title='Fly to the International Space Station';
    label.setAttribute('aria-label','Fly to ISS · International Space Station');
    label.onclick=()=>launchSolar(orbiter('iss'));
    $('#labels').append(label);labelNodes.set(id,label);
  }
  label.style.left=round(spot.x)+'px';label.style.top=round(spot.y)+'px';
  label.hidden=false;visible.add(id);
}
function buildSolarPicker(el){
  if(el.items)return;
  el.items=solarItems.map(o=>{
    const item=document.createElement('button');
    item.title='Visit '+o.name;
    item.setAttribute('aria-label',item.title);
    item.onclick=()=>launchSolar(o);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=84;canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');
    if(ctx){
      if(orbiter(o.id)){
        if(!o.thumb){
          const n=canvas.width;
          o.thumb=ctx.createImageData(n,n);
          rasterCraft(craftMesh(o),craftBasis(o,0,.3),norm([-.25,.25,1]),1,n,o.thumb.data,new Float32Array(n*n));
        }
        ctx.putImageData(o.thumb,0,0);
        item.classList.add('station');
      }else if(o===moon){
        const g=ctx.createRadialGradient(25,29,1,31,32,46);
        g.addColorStop(0,'#fffcea');g.addColorStop(.6,'#b6b7b7');g.addColorStop(.95,'#292b39');
        circle(ctx,42,42,23,g);
        for(const [x,y,r] of [[34,36,6],[42,52,4],[40,31,3],[51,33,4]])circle(ctx,x,y,r,'#50526644');
      }else drawBody(ctx,o.id,42,42,o===saturn?18:o===byId('sun')?24:29,-2.53);
    }
    const name=document.createElement('span');name.textContent=o.name;
    item.append(canvas,name);el.append(item);
    return item;
  });
}
function solarPicker(el,visible){
  el.hidden=!visible;
  if(!visible)return;
  buildSolarPicker(el);
  const host=visitHost(),target=host===earth&&byId(visit.body);
  const active=host===earth&&moonView(visit.body)?moon:solarItems.includes(target)?target:host||null;
  if(el.choice!==active){
    el.choice=active;
    el.items.forEach((item,i)=>item.setAttribute('aria-pressed',solarItems[i]===active));
  }
}
function solarRegion(){
  return !m31.active&&fieldRadius()<=74*AU&&(!focus||solarBody(focus));
}
function solarHud(){
  const nearby=solarRegion();
  solarPicker($('#solar-dock'),nearby&&matches.hidden&&W>=1150&&H>540);
  const box=$('#search');
  const compact=W<360||W>570&&W<940||H<=540&&W<=570;
  const hint=compact?'Search':m31.active?'Search by ID':visit.leo&&visitHost()===earth?'Search spacecraft':
    nearby?'Search planets':'Search the sky';
  if(box.placeholder!==hint)box.placeholder=hint;
}
function illustratedBody(o){
  return o!==earth&&o!==mars&&o!==saturn&&o!==jupiter&&solarBody(o);
}

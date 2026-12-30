'use strict';
// Reuse the same destinations on a wide dock and in the compact search
// picker. The Moon belongs to the Earth close-up and has its own shortcut.
const solarItems=bodies.flatMap(o=>o===earth?[o,moon]:[o]);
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
      if(o===moon){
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
  const active=visitHost()===earth&&moonView(visit.body)?moon:visitHost()||null;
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
  const hint=compact?'Search':m31.active?'Search by ID':nearby?'Search planets':'Search the sky';
  if(box.placeholder!==hint)box.placeholder=hint;
}
function illustratedBody(o){
  return o!==earth&&o!==mars&&o!==saturn&&o!==jupiter&&solarBody(o);
}

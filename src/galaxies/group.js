'use strict';
// Nominal illustration radii in light-years. The M31 value is the radius
// of the rendering volume used to map the two WISE grids. No galaxy has
// a hard photometric edge. See the size references in the README.
const localRadii={'scale-2':52000,'galactic-center':52000,andromeda:81500,
  triangulum:26000,lmc:16000,smc:9000};
const groupPose={yaw:.14,pitch:.09,orbit:-1.12};
// Enlarge the disks together in the group overview, leaving all centers
// and the measured fields in the inner reference frames unchanged.
function groupScale(span){
  return 1+1.82*fadeLog(span,M31_OUT,scales[3]);
}
function groupGap(a,b){
  return (hypot(...add(a,b,-1))/1e6).toFixed(1)+' M ly';
}
// Fly in physical units. Lateral motion takes place mainly at the widest
// part of a transfer, even when a search is redirected halfway through.
function planGroupLeg(c,target,end){
  const start=c.span,from=mul(c.target,start);
  const delta=add(target,from,-1),wide=max(start,end,hypot(...delta)*1.05);
  const away=Math.log(wide/start),near=Math.log(wide/end);
  const peak=away&&near?clamp(away/(away+near),.22,.78):away?1:0;
  const stops=[{r:start,t:0,hold:0}];
  if(peak>0&&peak<1)stops.push({r:wide,t:peak,hold:0});
  stops.push({r:end,t:1,hold:0});
  anim.groupLeg={from,delta,wide,peak,stops};
  anim.ms=still?0:clamp(820+215*(away+near),930,6400);
}
function groupLegPose({from,delta,wide,peak,stops},t){
  const r=journeyRadius(stops,t);
  const w=t<peak||peak===1?
    (peak===1?1:.5)*smooth(t/peak)*r/wide:
    1-(peak===0?1:.5)*smooth((1-t)/(1-peak))*r/wide;
  const aim=add(from,delta,w);
  return {r,shift:mul(add(aim,targetAt(r),-1),1/r)};
}
// A projected ruler between the two large spirals. Its label describes
// three-dimensional separation, independent of apparent foreshortening.
function groupRuler(c,records){
  if(!flags.grid||!flags.names||c.span<810000||c.span>4e6)return null;
  const a=records.find(r=>r.o.id==='scale-2')?.p;
  const b=records.find(r=>r.o===M31)?.p;
  if(!a||!b)return null;
  const dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy);
  const midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
  const margin=compact()?44:57;
  if(d<margin*2+44||midX<margin+8||midX>W-margin-8)return null;
  if(midY<(mobile()?166:82)||midY>H-(H<=540?114:mobile()?248:183))return null;
  const fade=fadeLog(c.span,810000,1450000)*(1-fadeLog(c.span,2.2e6,4e6));
  const alpha=fade*smooth((d-margin*2-44)/45);
  if(alpha<.03)return null;
  const ux=dx/d,uy=dy/d;
  const gap=min(margin/max(.001,abs(ux)),15/max(.001,abs(uy)));
  const cut=(p,r)=>flags.model?max(12,p.k*r*groupScale(c.span)/c.span+5):12;
  const left=cut(a,localRadii['scale-2']),right=cut(b,localRadii.andromeda);
  if(max(left,right)+gap+5>d/2)return null;
  pen.save();
  pen.globalAlpha=alpha;
  pen.strokeStyle='#98d7dd9c';pen.lineWidth=.9;
  pen.setLineDash([2,4]);
  pen.beginPath();
  for(const [sign,dist] of [[-1,left],[1,right]]){
    const n=sign*(d/2-dist);
    pen.moveTo(midX+ux*n,midY+uy*n);
    pen.lineTo(midX+ux*sign*gap,midY+uy*sign*gap);
  }
  pen.stroke();pen.setLineDash([]);
  pen.beginPath();
  for(const n of [left-d/2,d/2-right]){
    const x=midX+ux*n,y=midY+uy*n;
    pen.moveTo(x-3*uy,y+3*ux);pen.lineTo(x+3*uy,y-3*ux);
  }
  pen.stroke();
  pen.font='500 '+(compact()?11:13)+'px -apple-system, BlinkMacSystemFont, sans-serif';
  pen.textAlign='center';pen.textBaseline='middle';
  pen.fillStyle='#b7d8e1';pen.shadowColor='#061320';pen.shadowBlur=6;
  pen.fillText('≈ '+groupGap(galacticCenter,M31_CENTER),midX,midY);
  pen.restore();
  return {x:midX-margin,y:midY,width:2*margin};
}

// OGLE directions are stored as tangent-plane offsets at a common adopted
// distance. Depth scatter only slides a source along its measured ray.
const isCloud=o=>o?.id==='lmc'||o?.id==='smc';
const variableCache=new Map();
let variableType='all',variableHudKey=null;
function cloudPose(o){
  const yaw=o.ra*RAD-PI/2-1.38,pitch=-o.dec*RAD-.43;
  return {yaw:state.yaw+shortAngle(yaw-state.yaw),
    pitch:state.pitch+shortAngle(pitch-state.pitch),orbit:0};
}
function cloudPoints(o,family,model){
  const key=o.id+family+Number(model);
  if(variableCache.has(key))return variableCache.get(key);
  const offsets=window.MAGELLANIC[o.id][family],cep=family==='cep';
  const radius=localRadii[o.id],origin=mul(worldPosition(o),1/radius);
  const east=sky(o.ra+90,0),north=cross(norm(origin),east);
  const rand=rng((o.id==='smc'?5124:1112)+(cep?23:0));
  const n=offsets.length/2;
  const data=new Float32Array(n*8*(model?2:1));
  const color=cep?[.24,.68,1]:[1,.65,.34];
  for(let i=0;i<n;i++){
    const x=offsets[2*i]/32767,y=offsets[2*i+1]/32767;
    const scatter=model?(rand()+rand()+rand()-1.5)*(o.id==='lmc'?.17:.32):0;
    const base=add(mul(east,x),north,y);
    const pos=add(base,add(origin,base),scatter*radius/o.ly);
    const gain=cep?.84:.48,size=cep?2.65:1.85;
    data.set([...pos,...color,gain,size],i*8);
    if(model)data.set([...pos,...color,cep?.058:.019,cep?13:9],(n+i)*8);
  }
  variableCache.set(key,data);
  return data;
}
function paintVariables(c){
  if(!window.MAGELLANIC||c.span<2000||c.span>2.5e6)return;
  for(const id of ['lmc','smc']){
    const o=byId(id),center=mul(worldPosition(o),1/c.span),point=c.project(center);
    const unit=localRadii[id],ratio=unit/c.span;
    if(point.z< -ratio||point.z>14)continue;
    const px=point.k*ratio;
    if(px<4||abs(point.x-CX)>W/2+2*px||abs(point.y-CY)>H+2*px)continue;
    const layer=inUnits(c,unit);
    layer.eye=add(c.eye,center,-1);
    layer.project=v=>c.project(add(center,v,ratio));
    const active=focus===o?variableType:'all';
    const gain=clamp((px/200)**1.78,.001,2.2)*(id==='smc'?1.6:1)*(flags.model?1:1.42);
    for(const family of ['rr','cep']){
      if(active!=='all'&&active!==family)continue;
      gpu.draw(cloudPoints(o,family,flags.model),layer,gain*(active==='all'?1:1.38));
    }
  }
}
function variableHash(){
  return isCloud(focus)&&variableType!=='all'?'&type='+variableType:'';
}
function variablesHud(o){
  const key=o?o.id+variableType:'';
  if(variableHudKey===key)return;
  variableHudKey=key;
  $('#variables').hidden=!o;
  if(!o)return;
  const {cep,rr}=window.MAGELLANIC[o.id];
  const n=((variableType!=='rr'?cep.length:0)+(variableType!=='cep'?rr.length:0))/2;
  $('#variable-count').textContent=n.toLocaleString('en-US')+' observed positions';
  for(const tag of ['all','cep','rr'])$('#type-'+tag).setAttribute('aria-pressed',variableType===tag);
}
for(const key of ['all','cep','rr'])$('#type-'+key).onclick=()=>{
  haltFlight();stopTour();setSpin(false);
  if(!anim?.groupLeg)stopMove();
  variableType=key;dirty=true;save();
};
$('#variable-notes').onclick=()=>{
  openManual(true);
  $('#variable-info').scrollIntoView({block:'start'});
};

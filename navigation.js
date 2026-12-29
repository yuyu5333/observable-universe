'use strict';
// Motion is integrated in light-years. Only the ruler and legacy URL need
// a bookmark index. Never discard motion at a bookmark or close-up boundary.
const INNER_LIMIT=scaleAt(-.37), OUTER_LIMIT=scaleAt(6.15);
const cruiseSpeed=1.58; // natural log of radius per second
const radiusNow=()=>fieldRadius();
const rulerPosition=()=>levelAt(radiusNow());
function closeZoom(o){
  const zooms={andromeda:scales[3]/M31_DISK,triangulum:19.2,lmc:26,smc:35,'galactic-center':3.6};
  return zooms[o.id]||(o.stage===0?18:o.kind==='Star'?8:closeModel(o)?12:3.8);
}
// Close-up detail is a function of distance, never a second lens or a zoom stop.
const detailPower=()=>focus?scales[focus.stage]/radiusNow():1;
function guideWeight(o,r){
  if(!o)return 0;
  const base=scales[o.stage],near=base/closeZoom(o);
  const leaving=o.stage===0||o===M31?1:fadeLog(r,near*.35,near*.97);
  return leaving*(1-fadeLog(r,base/1.15,base*1.65));
}
function guidePoint(r,o){
  const home=targetAt(r),weight=guideWeight(o,r);
  if(!weight)return home;
  return add(mul(home,1-weight),worldPosition(o),weight);
}
function setWorldTarget(radius,target){
  const r=clamp(radius,INNER_LIMIT,OUTER_LIMIT);
  level=goal=levelAt(r);
  state.zoom=1;
  state.shift=mul(add(target,targetAt(r),-1),1/r);
  dirty=true;
}
function advanceFlight(delta){
  if(!delta)return false;
  const c=getCam(),radius=clamp(c.span*exp(delta),INNER_LIMIT,OUTER_LIMIT);
  const moved=Math.log(radius/c.span);
  if(abs(moved)<1e-12)return false;
  const aim=focus;
  if(aim===M31&&delta<0&&radius<=M31_OUT){
    dockM31();return m31Step(delta,false);
  }
  // Express any existing pan in the current physical frame before changing
  // radius. An off-axis approach steers back toward the solar route gradually.
  const offset=add(mul(c.target,c.span),guidePoint(c.span,aim),-1);
  const influence=exp(-abs(moved)*(moved<0?2.32:.3));
  const next=add(guidePoint(radius,aim),offset,influence);
  setWorldTarget(radius,next);
  if(aim&&guideWeight(aim,radius)===0)focus=null;
  return true;
}
// Unassisted translation. Keep the eye on the actual viewing ray and use
// its distance from the observer to adapt render precision and flight speed.
function advanceStraight(delta){
  if(!delta)return false;
  const c=getCam(),eye=mul(c.eye,c.span);
  const r0=hypot(...eye);
  const distance=3.2*c.span*(exp(delta)-1);
  const moved=add(eye,c.back,distance);
  const r1=hypot(...moved);
  const r=clamp(c.span+(r1-r0)/3.2,INNER_LIMIT,OUTER_LIMIT);
  setWorldTarget(r,add(moved,c.back,-3.2*r));
  if(focus&&(guideWeight(focus,r)===0||hypot(...add(worldPosition(focus),moved,-1))>10*r))focus=null;
  return true;
}

// Far from the solar route, a small change of radius can imply a much
// larger lateral move. Slow the turn while a close-up joins the route.
function guidedStep(amount){
  if(!focus||amount>=0||focus.stage===0)return amount;
  const r=radiusNow(),p=guidePoint(r,focus),budget=abs(amount)*8;
  let step=amount;
  for(let n=0;n<5;n++){
    const next=r*exp(step);
    const travel=hypot(...add(guidePoint(next,focus),p,-1))/next;
    if(travel<=budget||travel===0)break;
    step*=max(.05,budget/travel);
  }
  return step;
}

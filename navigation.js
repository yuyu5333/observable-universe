'use strict';
// Motion is integrated in light-years. Only the ruler and legacy URL need
// a bookmark index. Never discard motion at a bookmark or close-up boundary.
const INNER_LIMIT=scaleAt(-.37), OUTER_LIMIT=scaleAt(6.15);
const cruiseSpeed=1.58; // natural log of radius per second
const galacticPole=sky(192.86,27.13);
const shortAngle=a=>Math.atan2(sin(a),cos(a));
const openingPose={yaw:.15,pitch:-.12};
const atOpeningPose=()=>abs(level-2)<.00001&&abs(state.zoom-1)<.00001&&
  abs(state.yaw-openingPose.yaw)<.00001&&abs(state.pitch-openingPose.pitch)<.00001&&
  hypot(...state.shift)<.00001;
// Rotate the whole camera frame around the galactic pole. Keeping the
// equatorial up vector fixed would roll the disk as we crossed the poles.
// The same transform drives projection, picking and the M31 handoff.
function atlasCamera(target,radius=R){
  let orient=null;
  if(state.orbit){
    const n=galacticPole,c=cos(state.orbit),s=sin(state.orbit);
    orient=v=>add(add(mul(v,c),cross(n,v),s),n,dot(n,v)*(1-c));
  }
  return camera(CX,CY,radius,1.38+state.yaw,.43+state.pitch,3.2,target,-.12,orient);
}
function orbitMilkyWay(dt){
  state.orbit=shortAngle(state.orbit+.058*dt);
}
const radiusNow=()=>fieldRadius();
const rulerPosition=()=>levelAt(radiusNow());
function closeZoom(o){
  if(o.survey==='2MRS')return scales[o.stage]/(1.22*o.extent);
  if(o.survey==='HYG')return scales[o.stage]/1.2;
  if(o.stage===3&&o!==M31&&localRadii[o.id])return scales[3]/(1.18*localRadii[o.id]);
  const zooms={andromeda:scales[3]/M31_DISK,'galactic-center':3.6};
  return zooms[o.id]||(o.stage===0?18:o.kind==='Star'?8:closeModel(o)?12:3.8);
}
// Close-up detail is a function of distance, never a second lens or a zoom stop.
const detailPower=()=>focus?scales[focus.stage]/radiusNow():1;
// Give a galaxy and its nucleus two separate approach distances on
// one sightline. The intervening factor is an illustration scale.
function nucleusOf(o){
  const child=o&&gravity[o.id];
  return child&&child!==wormhole?child:null;
}
function arrivalZoom(o,body){
  const nucleus=nucleusOf(o);
  return closeZoom(o)*(nucleus&&body===nucleus.id?12:1);
}
function approachLimit(o){
  if(!o||o===M31||o===wormhole)return INNER_LIMIT;
  return max(INNER_LIMIT,scales[o.stage]/arrivalZoom(o,nucleusOf(o)?.id));
}
function flightTarget(o){
  return o&&!o.host&&!stages.includes(o)&&!shells.includes(o)&&o!==wormhole&&
    (o.au!==undefined||Number.isFinite(o.ly))?o:null;
}
const pickedDestination=()=>selected!==focus&&flightTarget(selected);
function guideWeight(o,r){
  if(!o)return 0;
  const base=scales[o.stage];
  return 1-fadeLog(r,base/1.15,base*1.65);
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
  const c=getCam(),aim=focus;
  const limit=approachLimit(aim);
  // Never step backwards if the user picked a label from closer in.
  const radius=clamp(c.span*exp(delta),delta<0?min(limit,c.span):INNER_LIMIT,OUTER_LIMIT);
  const moved=Math.log(radius/c.span);
  if(abs(moved)<1e-12)return false;
  if(aim===M31&&delta<0&&radius<=M31_OUT){
    if(!M31_COUNT){waitForM31(quickAndromeda);return false}
    dockM31();return m31Step(delta,false);
  }
  // Express a pan in light-years. Ease its last part to zero by distance
  // remaining, so short wheel ticks and long held flights land together.
  const offset=add(mul(c.target,c.span),guidePoint(c.span,aim),-1);
  let influence=exp(-abs(moved)*(moved<0?2.32:.3));
  if(aim&&limit>INNER_LIMIT&&moved<0){
    const settle=r=>smooth(Math.log(r/limit)/1.15);
    influence*=settle(radius)/max(1e-15,settle(c.span));
  }
  const next=add(guidePoint(radius,aim),offset,influence);
  setWorldTarget(radius,next);
  const nucleus=nucleusOf(aim);
  if(nucleus){
    const inside=detailPower()>closeZoom(aim)*(1+1e-9);
    if(inside&&visit.body!==nucleus.id)resetVisit(nucleus.id);
    if(!inside&&visit.body===nucleus.id)resetVisit();
  }
  if(aim&&moved>0&&guideWeight(aim,radius)===0)focus=null;
  return true;
}
// Intersect each translation with the camera's working volume. Clipping
// the distance along the ray keeps an oblique approach on its heading.
// A legacy link outside the limit can still move toward the origin.
function allowedTravel(eye,dir,length){
  const limit=3.2*OUTER_LIMIT;
  const radius=hypot(...eye),toward=-dot(eye,dir);
  if(radius>=limit*(1-1e-12)&&toward<=0)return 0;
  const discriminant=toward*toward+(limit-radius)*(limit+radius);
  const exit=toward+sqrt(max(0,discriminant));
  return clamp(length,0,max(0,exit));
}
function moveSideways(c,right,up){
  if(!right&&!up)return;
  const vector=add(mul(c.right,right),c.up,up);
  if(!pilot.free){state.shift=add(state.shift,vector);return}
  const direction=norm(vector),unit=c.span*state.zoom;
  const travel=allowedTravel(mul(c.eye,c.span),direction,hypot(right,up)*unit);
  state.shift=add(state.shift,direction,travel/unit);
}
// Unassisted translation. Keep the eye on the actual viewing ray and use
// its distance from the observer to adapt render precision and flight speed.
function advanceStraight(delta){
  if(!delta)return false;
  const c=getCam(),eye=mul(c.eye,c.span);
  const r0=hypot(...eye);
  const heading=delta<0?mul(c.back,-1):c.back;
  const distance=allowedTravel(eye,heading,3.2*c.span*abs(Math.expm1(delta)));
  if(distance<=c.span*1e-12)return false;
  const moved=add(eye,heading,distance);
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

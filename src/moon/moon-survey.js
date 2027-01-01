'use strict';
// A moving camera on a small circle, not a Keplerian spacecraft. Keep
// distance and heading on the sphere even for a feature next to a pole.
function moonSurveyPlan(center,from){
  const size=clamp((center.feature.km||32)*1000,14500,710000);
  const angle=from?moonLeg(center,from).bearing:-2.34;
  return {center,angle,height:size*.665,range:size*.92};
}
function moonSurveyPoint(plan,angle){
  return moonFrom(plan.center,plan.range*sin(angle),-plan.range*cos(angle));
}
function moonSurveyLens(plan,p){
  const {center,range}=plan;
  const to=moonElevation(center.lat,center.lon),under=moonElevation(p.lat,p.lon);
  const height=clamp(plan.height+to-under,2300,moonCeiling);
  const radius=moonRadius+to,a=range/moonRadius;
  const drop=height+1.66+under-to+2*radius*sin(.5*a)**2;
  return {height,yaw:moonLeg(p,center).bearing,tilt:-Math.atan2(drop,radius*sin(a))};
}
function moonSurveyPose(s,dt=0){
  const f=s.flight,plan=f.sweep;
  f.time=(f.time+dt*f.rate)%f.seconds;
  const angle=plan.angle+TAU*f.time/f.seconds;
  const point=moonSurveyPoint(plan,angle);
  const lens=moonSurveyLens(plan,point);
  f.height=lens.height;
  f.speed=TAU*moonRadius*sin(plan.range/moonRadius)*f.rate/f.seconds;
  s.yaw=lens.yaw;s.tilt=lens.tilt;
  moonPlace(s,point);
}
function moonBeginSurvey(s,plan,paused=false,rate=1){
  const f=s.flight||moonStart(s);
  s.world.selected=plan.center;s.world.nav=false;
  Object.assign(f,{mode:'survey',time:0,seconds:64,rate,paused,sweep:plan,site:-1,leg:null,cruise:false,lift:null});
  requestMoonRegion(plan.center);
  moonSurveyPose(s);
  moonUpdateSite(s);dirty=true;save();
}
function moonSurveyHash(s){
  const q=s.world?.selected,f=s.flight;
  if(!q?.feature)return '';
  const id='&place='+q.feature.id;
  if(f?.mode==='survey'){
    const angle=shortAngle(f.sweep.angle+TAU*f.time/f.seconds);
    return id+'&sweep='+(+angle.toFixed(9))+','+f.rate;
  }
  return !f&&moonLeg(s.world.point,q).length<2?id:'';
}
// Three short links can open before the search index. The release tests
// compare every field with the adopted entries in the full gazetteer.
const moonFeatured=[
  [6163,'Tycho',-43.2958,-11.2153,85.294],
  [1296,'Copernicus',9.6209,-20.0786,96.07],
  [5450,'Shackleton',-89.67,129.78,20.925]
].map(([id,name,lat,lon,km])=>({id,name,lat,lon,km,code:'AA',kind:'Crater'}));
function moonSweepRequest(h){
  const raw=h.get('sweep'),start=h.get('visit')===lunarAtlas.id&&h.get('survey')==='1';
  const parts=raw?.split(',')||[],[angle,rate]=parts.map(Number);
  const saved=parts.length===2&&parts.every(t=>t.trim())&&abs(angle)<=PI+.00001&&[.5,1,2,4].includes(rate);
  return {saved,angle,rate,start};
}
function moonLaunchSweep(s,q,{angle,saved,rate}){
  const plan=moonSurveyPlan(q);
  if(saved)plan.angle=angle;
  const zoom=s.zoom;
  moonBeginSurvey(s,plan,saved||still,saved?rate:1);
  s.zoom=zoom;
}
// A flyover starts in space. Avoid building a ground scene thousands
// of kilometers away and discarding it on the first frame of flight.
function moonOpenFlyover(site,h){
  if(!h?.get('place')||h.get('visit')!==lunarAtlas.id||h.has('walk')||h.has('glide')||h.has('sky'))return false;
  const request=moonSweepRequest(h);
  if(!request.start&&!request.saved)return false;
  const id=h.get('place'),featured=moonFeatured.find(d=>d.id===+id);
  // Load the requested closeup before the two orbital mosaics. A tiny
  // albedo map in the page covers the intervening frames.
  const hd=h.get('hd'),deferColor=!!(featured&&hd&&(hd==='1'||moonInsets.some(a=>a.id===hd))&&!lunarMaps.requested);
  const token=visit.loadingWalk={site,arrival:!atlasStarted,deferColor};
  if(deferColor)lunarMaps.preview??=lunarOverview();
  const fallback=()=>{
    if(visit.loadingWalk!==token)return;
    visit.loadingWalk=null;$('#walk-load').hidden=true;
    const next=new URLSearchParams(h);
    next.delete('sweep');next.delete('survey');
    landAtSite(next);
  };
  const start=d=>{
    if(visit.loadingWalk!==token)return;
    if(!d||!moonField.grid){fallback();return}
    const s=visit.walk=walkModel({site},null);
    visit.loadingWalk=null;$('#walk-load').hidden=true;
    s.wild=true;s.visited=true;s.deferColor=deferColor;
    moonInitialize(s);showMoonwalk(s);
    moonInsetLink(s,h);
    moonLaunchSweep(s,moonNamedPoint(d),request);
    surveys.wakeStars?.();
  };
  const field=moonField.grid?null:prepareMoonField();
  const identified=d=>{
    if(visit.loadingWalk!==token)return;
    if(!d){fallback();return}
    if(field){
      $('#walk-approach b').textContent=d.name;
      field.then(()=>start(d));
    }else start(d);
  };
  if(field||!featured){
    $('#walk-load').hidden=false;
    $('#walk-load').classList.toggle('arrival',token.arrival);
    $('#walk-approach').hidden=!token.arrival;
    if(token.arrival)walkArrival(site,h);
  }
  if(featured)identified(featured);
  else needMoonNames(ok=>identified(ok&&moonPlaceById(id)));
  return true;
}
function moonSurveyLink(s,h){
  const id=h?.get('place');
  if(!id)return false;
  const request=moonSweepRequest(h),{start,saved}=request;
  if(!start&&!saved){
    if(s.world&&!h.has('wayfinder')&&h.has('walk'))needMoonNames(ok=>{
      const d=ok&&moonPlaceById(id);
      if(visit.walk===s&&d&&!s.world.nav&&!s.flight){s.world.selected=moonNamedPoint(d);dirty=true}
    });
    return false;
  }
  s.restoring=true;s.drop=0;
  const token=s.pending={};
  needMoonNames(ok=>{
    if(visit.walk!==s||s.pending!==token)return;
    const d=ok&&moonPlaceById(id);
    if(!d){
      s.pending=null;s.restoring=false;
      if(saved&&h.has('glide'))moonRestoreLink(s,h.get('glide'));
      else walkPanel(s,'moon');
      return;
    }
    const q=moonNamedPoint(d);
    s.pending=null;s.world.selected=q;
    moonRequest(s,()=>{
      s.restoring=false;
      moonLaunchSweep(s,q,request);
    });
  });
  return true;
}

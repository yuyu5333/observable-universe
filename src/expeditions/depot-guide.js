'use strict';
function tubeLabel(index){return String(index+1).padStart(2,'0')}
function tubeLogged(d,i){return !!(d.logged&(1<<i))}
function tubeCount(d){return d.points.filter(o=>tubeLogged(d,o.index)).length}
function tubeRange(r){return r<10?r.toFixed(1)+' m':moonRange(r)}
function tubeProjection(s,c,o){return tubeProjectPoint(s,c,tubeFrame(s,o).center)}
function tubeProjectPoint(s,c,center){
  const view=add(center,c.eye,-1);
  const t=groundTwist(s);
  if(!t)return c.project(center);
  return c.project(add(c.eye,[view[0]*cos(t)-view[2]*sin(t),view[1],view[2]*cos(t)+view[0]*sin(t)]));
}
function tubeTap(s,c,x,y){
  let best=32,index=-1;
  for(const o of s.depot.points){
    if(depotDistance(s,o)>45)continue;
    const p=tubeProjection(s,c,o),r=hypot(x-p.x,y-p.y);
    if(p.depth>.02&&r<best){best=r;index=o.index}
  }
  if(index<0)return false;
  s.depot.index=index;
  if(depotDistance(s,depotTarget(s))<2.85)inspectTube(s);
  else aimTube(s);
  return true;
}
function tubeAngles(s,o){
  const r=depotDistance(s,o);
  const yaw=shortAngle(Math.atan2(o.x-s.x,s.z-o.z)+groundTwist(s));
  const height=walkFloor(s.mesh,s.x,s.z)-walkFloor(s.mesh,o.x,o.z);
  const tilt=s.exterior?-.23-.25*(1-smooth((r-1)/5)):clamp(-Math.atan2(1.49+height,max(.15,r-.33))+.063,-1.4,-.16);
  return {yaw,tilt};
}
function aimTube(s){
  releaseWalk(s);
  const {yaw,tilt}=tubeAngles(s,depotTarget(s));
  s.look={from:s.yaw,lower:s.tilt,zoom:s.zoom,dy:shortAngle(yaw-s.yaw),tilt,to:1,time:0};
  if(still)walkPan(s,1);
  dirty=true;save();
}
function selectTube(s,index){
  if(s.info)walkPanel(s,'');
  s.depot.index=(index+10)%10;
  aimTube(s);
}
function approachTube(s){
  const d=s.depot;
  if(d.walking){releaseWalk(s);return}
  const o=depotTarget(s),r=depotDistance(s,o);
  if(s.air||s.vy)return;
  if(r<=2.85){inspectTube(s);return}
  if(r>112){
    startPlanetTrip(s,{...depotSite(d.index),logged:d.logged});return;
  }
  releaseWalk(s);
  d.walking={stuck:0};
  s.zoom=1;dirty=true;
}
// Aim the view at the chosen tube, but steer the boots around the
// nearest intervening one. A head-on approach has two equal tangents.
function depotStep(s,range,dt){
  const yaw=moonGroundYaw(s),dx=sin(yaw),dz=-cos(yaw);
  let angle=0,limit=range-1.5;
  for(const p of s.obstacles){
    const x=p.x-s.x,z=p.z-s.z;
    const ahead=x*dx+z*dz;
    if(ahead<=0||ahead>=limit)continue;
    const lateral=z*dx-x*dz;
    const clearance=p.tube?.88:p.r+.37;
    if(abs(lateral)>=clearance)continue;
    const r=hypot(x,z);
    const avoid=Math.asin(min(1,clearance/r))+.75*max(0,clearance-r);
    angle=(lateral>0?-1:1)*(avoid-Math.atan2(abs(lateral),ahead));
    limit=ahead;
  }
  walkStep(s,dt,sin(angle),cos(angle),range>5.6&&abs(angle)<.68);
}
function depotStride(s,dt){
  const d=s.depot;
  if(!d?.walking)return false;
  if(s.keys.size||hypot(...s.stick)>.01||s.touches?.size||s.air||s.vy||s.info||s.flight||s.instrument){
    d.walking=null;return false;
  }
  const o=depotTarget(s),r=depotDistance(s,o);
  const {yaw,tilt}=tubeAngles(s,o);
  const a=shortAngle(yaw-s.yaw);
  s.yaw=shortAngle(s.yaw+(still?a:clamp(a,-dt*2.68,dt*2.68)));
  s.tilt+=clamp(tilt-s.tilt,-dt*1.05,dt*1.05);
  if(r<1.72){
    releaseWalk(s);aimTube(s);return true;
  }
  if(abs(a)<.08){
    const before=s.distance;
    depotStep(s,r,dt);
    d.walking.stuck=s.distance-before<dt*.13?d.walking.stuck+dt:0;
    if(d.walking.stuck>.36){
      releaseWalk(s);statusMsg('Path blocked. Walk around the obstacle.');
    }
  }else if(s.pace||s.exterior?.strength)walkStep(s,dt,0,0);
  dirty=true;save();
  return true;
}
function depotDial(s,ctx,scale){
  const d=s.depot;
  for(const o of d.points){
    const a=Math.atan2(o.x-s.x,s.z-o.z),r=depotDistance(s,o)*scale;
    const target=d.index===o.index;
    if(!target&&r>93)continue;
    const k=min(87,r);
    circle(ctx,sin(a)*k,-cos(a)*k,target?8:4,target?'#ffda83':tubeLogged(d,o.index)?'#71fdec':'#edf4ff','#101d27',2);
  }
}
function depotHud(s,c,pen){
  const d=s.depot,o=depotTarget(s),range=depotDistance(s,o);
  const r=tubeRange(range),near=range<=2.85;
  if(range<140){
    $('#walk-site b').textContent='Three Forks';
    $('#walk-site small').textContent='Mars · Sol 693';
  }
  $('#tube-log small').textContent=tubeCount(d)+' / 10 logged · '+r;
  $('#tube-log b').textContent=tubeLabel(d.index)+'  '+o.record.name;
  const go=$('#tube-action');
  go.textContent=d.walking?'Stop':near?'Inspect':range>112?'Fly back':'Walk here';
  go.title=go.textContent+' · E';
  go.disabled=!!(s.air||s.vy);
  const p=tubeProjection(s,c,o);
  if(range>142||s.air)return;
  const hit=p.depth>.08&&p.x>20&&p.x<c.w-20&&p.y>102&&p.y<c.h-68;
  const edge=shortAngle(Math.atan2(o.x-s.x,s.z-o.z)-moonGroundYaw(s));
  pen.save();
  const color='#ffdc96';
  if(hit){
    const h=clamp(.034*c.focal/p.depth+17,19,50);
    const tag=p.y-h-16;
    pen.beginPath();pen.moveTo(p.x,p.y-min(14,h*.5));pen.lineTo(p.x,tag);
    pen.lineWidth=1.5;pen.strokeStyle=color;pen.stroke();
    circle(pen,p.x,tag,13,'#19181bee',color,1.2);
    pen.fillStyle=color;pen.font='bold 12px system-ui';pen.textAlign='center';
    pen.fillText(tubeLabel(d.index),p.x,tag+4);
  }else{
    const vx=sin(edge),vy=p.depth>.08?clamp((p.y-c.h*.5)/c.h,-1,1):0;
    const a=abs(edge)>1.38?(edge>0?0:PI):Math.atan2(vy,vx);
    const size=min((c.w*.5-28)/max(.01,abs(cos(a))),(c.h*.5-94)/max(.01,abs(sin(a))));
    pen.translate(c.w*.5+size*cos(a),c.h*.5+size*sin(a));pen.rotate(a);
    pen.lineWidth=3;pen.strokeStyle=color;
    pen.beginPath();pen.moveTo(-5,-8);pen.lineTo(2,0);pen.lineTo(-5,8);pen.stroke();
  }
  pen.restore();
}
function depotBook(s,box){
  const d=s.depot;
  $('#walk-heading').textContent='Three Forks';
  const n=tubeCount(d);
  box.innerHTML='<b>'+(n===10?'All 10 tubes documented':n+' of 10 logged')+'</b>'+
    '<p>Choose a tube. Walk to within 2.8 m and press E to inspect it. Leave the sealed tubes on Mars.</p><div id="tube-list"></div>'+
    '<p>The <a href="https://pds-geosciences.wustl.edu/missions/mars2020/three_forks_depot.htm" target="_blank" rel="noopener">PDS archive</a> gives the rover fixes and tube bearings. Tube locations are estimates from Navcam and rover positions. The 3D hardware, ground details and light are simulated.</p>'+
    '<p>Heights and types follow the <a href="https://science.nasa.gov/mission/mars-2020-perseverance/mars-rock-samples/" target="_blank" rel="noopener">NASA sample catalog</a>. The map uses the rover’s sol 693 stop. Only the current link remembers your field notes.</p>';
  for(const o of d.points){
    const b=document.createElement('button');
    b.innerHTML='<span>'+(tubeLogged(d,o.index)?'✓':tubeLabel(o.index))+'</span>'+o.record.name+'<small>'+tubeRange(depotDistance(s,o))+'</small>';
    b.setAttribute('aria-pressed',o.index===d.index);
    b.onclick=()=>selectTube(s,o.index);$('#tube-list').append(b);
  }
}
function bindDepot(s){
  const control=fn=>()=>{
    if(visit.walk!==s||s.info||s.instrument||s.drop||s.flight)return;
    fn();
    if(!s.info)$('#walk-glass').focus({preventScroll:true});
    dirty=true;save();
  };
  $('#tube-back').onclick=control(()=>selectTube(s,s.depot.index-1));
  $('#tube-forward').onclick=control(()=>selectTube(s,s.depot.index+1));
  $('#tube-log').onclick=control(()=>walkPanel(s,'samples'));
  $('#tube-action').onclick=control(()=>approachTube(s));
  bindTubeCamera(s);
}
function depotKey(s,e,k){
  if(s.info==='sample')return tubeCameraKey(s,e,k);
  if(s.drop||s.info||s.flight||s.instrument)return false;
  if(k==='escape'&&s.depot.walking){releaseWalk(s);return true}
  if(!['e','[',']'].includes(k))return false;
  e.preventDefault();
  if(!e.repeat){
    if(k==='e')approachTube(s);
    else selectTube(s,s.depot.index+(k===']'?1:-1));
  }
  return true;
}

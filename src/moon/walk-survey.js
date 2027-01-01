'use strict';
// Survey positions use the original stereo heights. Only the rendered
// meshes include the small procedural rocks, pits and soil detail.
function walkStop(s,i=s.target){return i===3?s.waypoint:s.spots[i]}
function walkSurveyPoint(s,x,z){
  if(!Number.isFinite(x+z)||hypot(x,z)>walkLimit+.001)return false;
  const elevation=walkHeight(s.ground.field,x,z);
  if(!Number.isFinite(elevation))return false;
  s.waypoint={name:'Waypoint',x,z,elevation,h:0,r:0};
  return true;
}
function walkClear(s,x,z){return s.obstacles.every(o=>hypot(x-o.x,z-o.z)>=o.r-.00001)}
function walkLine(s,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,span=max(dx*dx+dz*dz,.000001);
  return s.obstacles.every(o=>{
    const t=clamp(((o.x-a.x)*dx+(o.z-a.z)*dz)/span);
    return hypot(o.x-a.x-t*dx,o.z-a.z-t*dz)>=o.r-.00001;
  });
}
// A short path around the landing supports. Adjacent chords on a ring
// clear its obstacle. Test every segment against all the other supports.
function walkPath(s,goal){
  if(!walkClear(s,goal.x,goal.z))return null;
  if(walkLine(s,s,goal))return [goal];
  const nodes=[{x:s.x,z:s.z},goal],steps=12;
  for(const o of s.obstacles){
    const r=o.r/cos(PI/steps)+.065;
    for(let k=0;k<steps;k++){
      const a=TAU*k/steps,x=o.x+r*cos(a),z=o.z+r*sin(a);
      if(hypot(x,z)<walkLimit&&walkClear(s,x,z))nodes.push({x,z});
    }
  }
  const best=new Float64Array(nodes.length).fill(Infinity);
  const prior=new Int32Array(nodes.length),done=new Set();
  best[0]=0;
  while(true){
    let i=-1,d=Infinity;
    for(let j=0;j<nodes.length;j++)if(!done.has(j)&&best[j]<d){i=j;d=best[j]}
    if(i<0)return null;
    if(i===1)break;
    done.add(i);
    const a=nodes[i];
    for(let j=1;j<nodes.length;j++){
      if(done.has(j))continue;
      const b=nodes[j],cost=d+hypot(b.x-a.x,b.z-a.z);
      if(cost<best[j]&&walkLine(s,a,b)){best[j]=cost;prior[j]=i}
    }
  }
  const points=[];
  for(let i=1;i;i=prior[i])points.unshift(nodes[i]);
  return points;
}
function walkApproach(s,id,experiment=false){
  const o=walkStop(s,id);
  if(!o)return;
  if(experiment&&(s.index!==0||id!==1))return;
  if(walkRemote(s)){
    walkPanel(s,'');walkAim(s,id);save();return;
  }
  const space=id===0?(s.index===0?7.6:5.8):id===1?2.48:1.5;
  // Approach the west-facing array on its reflective side.
  const bearing=s.index===0&&id===1?-.46:Math.atan2(s.x-o.x,s.z-o.z);
  const distance=hypot(s.x-o.x,s.z-o.z);
  if(distance<space+.16){finishApproach(s,id,experiment);return}
  let points;
  for(const turn of [0,1,-1,2,-2,3,-3,4]){
    const a=bearing+turn*PI/4;
    const goal={x:o.x+space*sin(a),z:o.z+space*cos(a)};
    if(hypot(goal.x,goal.z)>walkLimit)continue;
    points=walkPath(s,goal);
    if(points)break;
  }
  if(!points){finishApproach(s,id,experiment);return}
  walkPanel(s,'');s.target=id;s.zoom=1;s.earthFocus=null;
  s.route={points,experiment};dirty=true;save();
}
function finishApproach(s,id,experiment){
  if(s.info)walkPanel(s,'');
  s.route=null;s.pace=0;
  walkAim(s,id);
  if(experiment){
    if(s.look)walkPan(s,1);
    walkPanel(s,'object');
  }
  dirty=true;save();
}
function walkTravel(s,dt){
  const r=s.route,p=r.points[0];
  const x=p.x-s.x,z=p.z-s.z,d=hypot(x,z),yaw=Math.atan2(x,-z);
  const turn=shortAngle(yaw-s.yaw);
  const f=still?1:min(1,dt*4);
  s.yaw+=clamp(turn,-PI*f,PI*f);
  s.tilt=lerp(s.tilt,-.134,f);
  const dir=yaw-s.yaw,gain=clamp(1.24-abs(dir)*.91);
  const speed=min(1,d/max(.0001,dt*3.65))*gain;
  walkStep(s,dt,sin(dir)*speed,cos(dir)*speed,true);
  if(hypot(p.x-s.x,p.z-s.z)<.028)r.points.shift();
  if(!r.points.length){finishApproach(s,s.target,r.experiment);return}
  dirty=true;save();
}
function surveyPhoto(s,retry=false){
  const img=$('#walk-photo-'+s.site.id);
  if(!img?.dataset?.map)return;
  const [x,z,dx,step]=img.dataset.grid.split(',').map(Number);
  const photo=s.photo??={img,x,z,dx,step,day:img.dataset.day};
  if(photo.loaded||photo.loading||photo.failed&&!retry)return;
  const ready=loaded=>{
    photo.loaded=loaded;photo.loading=false;photo.failed=!loaded;
    if(visit.walk===s&&s.info==='guide')walkSurvey(s);
  };
  if(img.complete&&img.naturalWidth){ready(true);return}
  photo.loading=true;photo.failed=false;
  img.onload=()=>ready(true);img.onerror=()=>ready(false);
  img.src=img.dataset.map;
}
function walkSurvey(s){
  const p=walkCenter(s),field=s.ground.field,photo=s.photo;
  const using=!s.relief&&photo?.loaded;
  const unit=using?photo.step:field.step;
  const height=walkHeight(field,p.x,p.z),pin=s.waypoint;
  $('#walk-photo').setAttribute('aria-pressed',!!using);
  $('#walk-relief').setAttribute('aria-pressed',!using);
  $('#walk-photo').textContent=photo?.failed?'Retry photo':photo?.loading?'Loading…':'LROC photo';
  $('#walk-wide').setAttribute('aria-pressed',!!s.wide);
  $('#walk-wide').textContent=s.wide?'Nearby':'Wide';
  const date=using?photo.day+(s.index===3?' · Before landing':''):'LROC stereo';
  $('#walk-elevation').textContent=date+' · '+unit+' m/px · Elevation '+round(height).toLocaleString('en-US')+' m';
  $('#walk-mark').hidden=!pin;
  if(pin){
    const d=round(pin.elevation-height);
    $('#walk-mark-reading').textContent=walkRange(s,pin)+' away · '+(d>0?'+':'')+d+' m elevation change';
    $('#walk-mark-go').textContent=walkRemote(s)?'Face pin':'Walk to pin';
  }
  dirty=true;s.chartDirty=true;
}
function initSurvey(){
  const map=$('#walk-chart');
  const change=(id,fn)=>$('#walk-'+id).onclick=()=>{
    const s=visit.walk;if(s?.info!=='guide')return;
    fn(s);walkSurvey(s);save();
  };
  change('photo',s=>{s.relief=false;surveyPhoto(s,true)});
  change('relief',s=>s.relief=true);
  change('wide',s=>s.wide=!s.wide);
  change('mark-clear',s=>{s.waypoint=null;if(s.target===3)s.target=0});
  $('#walk-mark-go').onclick=()=>walkApproach(visit.walk,3);
  map.onclick=e=>{
    const s=visit.walk;if(s?.info!=='guide')return;
    const r=map.getBoundingClientRect(),w=map.width,h=map.height;
    const u=(e.clientX-r.left)*w/r.width,v=(e.clientY-r.top)*h/r.height;
    const layout=walkMapLayout(s,w,h);
    const i=layout.slice(1).findIndex(p=>hypot(p.u-u,p.v-v)<20);
    if(i>=0){
      if(walkRemote(s)&&i===1)toggleRover(s);
      else{walkPanel(s,'');walkAim(s,i);save()}
      return;
    }
    const {px,py,scale}=walkMapFrame(s,w,h,true);
    const x=(u-px(0))/scale,z=(v-py(0))/scale;
    if(walkSurveyPoint(s,x,z)){walkSurvey(s);save()}
    else $('#walk-elevation').textContent='Choose a point within 360 m of the lander.';
  };
  map.onkeydown=e=>{
    const s=visit.walk;if(s?.info!=='guide')return;
    const key=e.key.toLowerCase();
    const d=({arrowdown:[0,1],arrowup:[0,-1],arrowleft:[-1,0],arrowright:[1,0]})[key];
    if(key==='enter'&&s.waypoint){e.preventDefault();e.stopPropagation();walkApproach(s,3);return}
    if(!d)return;
    e.preventDefault();e.stopPropagation();
    const p=s.waypoint||walkCenter(s),speed=e.shiftKey?10:1;
    if(walkSurveyPoint(s,p.x+d[0]*speed,p.z+d[1]*speed)){walkSurvey(s);save()}
  };
}

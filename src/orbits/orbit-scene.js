'use strict';
// All positions in this view have a common km scale. Only the sizes of
// spacecraft symbols and inspection models are enlarged.
const orbitEarthRadius=6371;
function orbitTurn(v,axis,a){
  const t=cos(a);
  return add(add(mul(v,t),cross(axis,v),sin(a)),axis,dot(axis,v)*(1-t));
}
// Combine the swing and roll into one unit quaternion. As a moving
// target crosses the half-turn, q and -q still describe the same frame.
// Select the sign nearest the previous one to keep the camera on its arc.
function turnToOrbit(c,b,targetRight,t,transport){
  if(t>=1)return {right:targetRight,up:cross(b,targetRight),back:b};
  if(t<=0)return {right:c.right,up:cross(c.back,c.right),back:c.back};
  const chord=cross(c.back,b),length=hypot(...chord);
  const axis=length<1e-9?c.right:mul(chord,1/length);
  const a=Math.atan2(length,dot(c.back,b));
  const end=orbitTurn(c.right,axis,a);
  const twist=.5*Math.atan2(dot(cross(end,targetRight),b),dot(end,targetRight));
  const swing=mul(axis,sin(a/2));
  let v=add(mul(swing,cos(twist)),add(mul(b,cos(a/2)),cross(b,swing)),sin(twist));
  let w=cos(a/2)*cos(twist);
  if(transport?.v&&dot(v,transport.v)+w*transport.w<0){v=mul(v,-1);w=-w}
  if(transport)Object.assign(transport,{v,w});
  const n=hypot(...v),k=n>1e-10?mul(v,1/n):axis;
  const angle=2*t*Math.atan2(n,w);
  const back=orbitTurn(c.back,k,angle),right=orbitTurn(c.right,k,angle);
  return {right,up:cross(back,right),back};
}
// Perspective inverse for a sphere with a unit apparent radius. q is
// radius / eye distance. q=0 recovers the ordinary orthographic globe.
function orbitSurface(x,y,q){
  const z=sqrt(max(0,1-x*x-y*y)),k=sqrt(1-q*q)/(1+q*z);
  return [x*k,y*k,(z+q)/(1+q*z)];
}
function orbitGeometry(c,center,sample,follow=0,bearing=0,transport){
  let {back,up,right}=c;
  const planet={...center};
  let q=0;
  if(sample&&follow>0){
    const vertical=norm(sample.xyz),right0=norm(cross(sample.vel,vertical));
    const side=orbitTurn(right0,vertical,-bearing);
    const course=cross(vertical,side);
    const r=hypot(...sample.xyz)/orbitEarthRadius;
    const dive=smooth((follow-.31)/.69);
    q=dive/(r+.005);
    // Keep the vehicle just above the apparent limb as the camera drops
    // into orbit. Solve k = r sin(a) sqrt(1-q²) / (1-q r cos(a)).
    const k=1.032,f=sqrt(1-q*q);
    const angle=Math.asin(k/(r*hypot(f,k*q)))-Math.atan2(k*q,f);
    const eye=add(mul(vertical,cos(angle)),course,-sin(angle));
    ({back,up,right}=turnToOrbit(c,eye,side,smooth(follow/.58),transport));
    planet.size*=1+1.95*dive;
    planet.y+=planet.size*k*smooth((follow-.16)/.84);
  }
  const scale=sqrt(1-q*q);
  function project(v){
    const z=dot(v,back)/orbitEarthRadius;
    const k=scale/(orbitEarthRadius*max(.0001,1-q*z));
    const x=dot(v,right)*k,y=dot(v,up)*k;
    return {x:planet.x+planet.size*x,y:planet.y-planet.size*y,z,visible:z>=q||x*x+y*y>=1};
  }
  return {back,right,up,planet,project,inverseDistance:q};
}

// Fixed UTC samples remain reusable while time runs. Bound the cache to
// one revolution per object, with exact SGP4 endpoints after every seek.
function orbitTrail(o,ms,ground=false){
  const data=orbitData(o);
  const step=25000,from=ms-1000*data.period;
  const start=floor(from/step)+1,end=Math.ceil(ms/step)-1;
  const ring=data.trail??=new Array(256);
  const at=t=>({t,position:orbitVector(data,t).position});
  const sample=entry=>ground?(entry.geo??=orbitSubpoint(entry.position,entry.t)):(entry.xyz??=orbitAxes(entry.position));
  const points=[sample(at(from))];
  for(let i=start;i<=end;i++){
    const j=i%ring.length;
    if(ring[j]?.t!==i*step)ring[j]=at(i*step);
    points.push(sample(ring[j]));
  }
  points.push(sample(at(ms)));
  return points;
}
function traceOrbit(o,ms,g,alpha){
  const points=orbitTrail(o,ms).map(g.project);
  pen.save();pen.lineCap='round';pen.lineJoin='round';
  function segment(start,end,width,opacity,color){
    let drawing=false;
    pen.beginPath();
    for(let i=start;i<=end;i++){
      const {x,y,visible}=points[i];
      if(visible){
        if(!drawing)pen.moveTo(x,y);
        else pen.lineTo(x,y);
      }
      drawing=visible;
    }
    pen.lineWidth=width;pen.globalAlpha=alpha*opacity;pen.strokeStyle=color;pen.stroke();
  }
  const last=points.length-1;
  const active=hover===o;
  segment(0,last,2.5,.42,'#020e20');
  segment(0,last,active?1.7:1.05,active?.95:.58,o.tint);
  for(let i=0;i<9;i++){
    const head=last-4*i,w=1-i/9;
    segment(head-4,head,5*w+.7,.16*w,o.tint);
    segment(head-4,head,1.3+w,.95*w,o.tint);
  }
  pen.restore();
}
// Rotate inertial positions with the prime meridian during a camera
// transfer. Earth and the ISS retain the same relative longitude.
function orientOrbit(g,from,to){
  const project=g.project;
  g.project=v=>project(add(add(mul(to.front,dot(from.front,v)),
    to.east,dot(from.east,v)),to.north,dot(from.north,v)));
}
function orbitDot(o,p){
  const ring=hover===o?10:7;
  circle(pen,p.x,p.y,ring+1,'#061329b3','#02101a80');
  circle(pen,p.x,p.y,ring,null,o.tint,1.25);
  circle(pen,p.x,p.y,3.6,o.tint);
  circle(pen,p.x-.6,p.y-.7,1.6,'#fff');
}
// A model day on the ordinary globe previews the 24-hour replay. The
// surface composites and the longer lunar clock remain independent.
function earthISSTime(){
  if(visit.body==='earth'&&earthDayClock()&&earthLayer()==='globe'&&!journey.active)
    return lerp(orbitStart,orbitEnd,earthDayPart());
}
function earthISS(c,planet){
  const ms=earthISSTime();
  if(!ms||!planet)return null;
  const o=orbiter('iss'),g=orbitGeometry(c,planet);
  orientOrbit(g,orbitFrame(ms),earthFrame(earthDays()));
  const data=orbitSample(o,ms),p=g.project(data.xyz);
  if(!p.visible||p.x<-10||p.x>W+10||p.y<-10||p.y>H+10)return null;
  p.size=9;
  return {o,g,p,ms,data,opacity:fadeLog(detailPower(),3,12)};
}
function drawEarthISS(c,records,labels,visible){
  const station=earthISS(c,records.find(b=>b.o===earth)?.p);
  if(!station||station.opacity<.02)return;
  const {o,g,p,ms,opacity}=station;
  const m=records.find(b=>b.o===moon)?.p;
  if(m&&hypot(p.x-m.x,p.y-m.y)<m.size+7)return;
  pen.save();
  if(flags.grid){
    let a=p;
    for(let i=1;i<=12;i++){
      const b=g.project(orbitAxes(orbitVector(o.data,ms-15000*i).position));
      if(!b.visible)break;
      pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y);
      pen.strokeStyle=o.tint;pen.lineWidth=1.8;pen.globalAlpha=opacity*(1-i/13);pen.stroke();
      a=b;
    }
  }
  pen.globalAlpha=opacity;orbitDot(o,p);pen.restore();
  if(opacity<.5)return;
  hot.push(station);
  const boxes=labels.map(b=>({l:b.x,t:b.y-12,r:b.x+b.width,b:b.y+12}));
  if(m)boxes.push({l:m.x-m.size,t:m.y-m.size,r:m.x+m.size,b:m.y+m.size});
  placeSystemLabels([station],visible,o=>o.name,boxes);
}
const orbitMix=()=>anim?.orbitHandoff?.weight??Number(!!visit.leo);
function orbitLayout(c){
  const {ms}=visit.leo||anim.orbitHandoff.clock,mix=orbitMix();
  const power=fadeLog(detailPower(),1.45,16);
  const center=c.projectWorld(worldPosition(earth));
  center.size=R*lerp(.09,lerp(.60,.745,mix),power);
  let target,near=0;
  for(const o of orbiters){
    const weight=visitBlend(o.id)*fadeLog(detailPower(),4,17);
    if(weight>near){near=weight;target=o}
  }
  const sample=target&&orbitSample(target,ms,orbitData(target));
  const az=target?orbitPasses(target).az:0;
  // A map beside the model narrows the unobstructed sky on the left.
  // Keep the same bearing throughout playback and local magnification.
  const map=visit.ground&&!immersive&&orbitMapFrame(W,H);
  const span=map&&!map.stack?2*min(map.x-map.box.r,W-map.x):W;
  const rim=lerp(.385,.49,smooth((span*visit.mag/R-2.3)/1.4));
  // A transfer between spacecraft has separate departure and arrival turns.
  const transport=target&&anim?((anim.turns??={})[target.id]??={}):null;
  const g=orbitGeometry(c,center,sample,near,az-(az>0?rim:-rim),transport);
  const reference=orbitFrame(ms),frame={...reference};
  if(mix<1){
    const start=earthFrame(earthDays());
    const axes=turnToOrbit({back:start.front,right:start.east},frame.front,frame.east,mix,anim.orbitHandoff);
    frame.front=axes.back;frame.north=axes.up;frame.east=axes.right;
    frame.sun=norm(add(mul(norm(earth.p),mix-1),frame.sun,mix));
    orientOrbit(g,reference,frame);
  }
  const view=globeView(g,frame,frame.sun);
  view.inverseDistance=g.inverseDistance;
  const wide=power*(1-smooth(near/.57))*smooth((mix-.3)/.7);
  const bodies=[];
  for(const o of orbiters){
    const opacity=o===target||o.id==='iss'&&anim?.orbitHandoff?.iss?power:wide;
    if(opacity<.02)continue;
    const data=o===target?sample:orbitSample(o,ms,orbitData(o));
    if(!data)continue;
    const p=g.project(data.xyz);
    if(!p.visible)continue;
    p.size=9;p.z=3-p.z;
    bodies.push({o,p,opacity,data});
  }
  return {g,view,frame,wide,near,bodies,target};
}
function drawEarthOrbits(c,visible){
  const {g,view,frame,wide,near,bodies,target}=orbitLayout(c);
  const {ms}=visit.leo||anim.orbitHandoff.clock,p=g.planet;
  const companion=orbitMix()<.7&&flags.model&&earthMoonGeometry(c,p);
  const lunar=()=>{
    if(!companion||companion.m.z<.05)return;
    pen.save();pen.globalAlpha=1-smooth(orbitMix()/.7);
    drawMoon(c,companion.m,companion.frame);pen.restore();
  };
  if(companion&&companion.m.z>p.z)lunar();
  if(!drawEarthMaps(g,p,view))drawBody(pen,'earth',p.x,p.y,p.size,Math.atan2(-view.sun[1],view.sun[0]),state,view.sun[2]);
  if(companion&&companion.m.z<=p.z)lunar();
  if(flags.model&&near>.93)orbitDawnLight(g,view,near);
  if(flags.grid&&!immersive&&wide>.02)for(const o of orbiters)traceOrbit(o,ms,g,wide);
  for(const body of bodies){
    const {o,p,opacity,data}=body;
    pen.save();
    const shown=o===target&&flags.model?smooth((near-.38)/.62):0;
    if(shown>0){
      const r=lerp(9,R*(o.id==='tiangong'?.96:.91),shown);
      pen.globalAlpha=opacity*smooth(shown*7);
      paintCraft(o,p,r,view.sun,craftSunlight(data.xyz,frame.sun));
      p.size=.7*r;
    }
    if(shown>.18){pen.restore();continue}
    pen.globalAlpha=opacity*(1-smooth(shown/.18));
    orbitDot(o,p);
    pen.restore();
  }
  if(!immersive&&flags.names&&wide>.55)placeSystemLabels(bodies,visible,o=>o.name);
  return immersive?[]:bodies.filter(b=>b.opacity>.4);
}

// Find exits from a cylindrical Earth shadow. Dates are approximate:
// no atmospheric refraction, oblate limb, or station attitude is implied.
function orbitPasses(o){
  if(o.passes)return o.passes;
  const illuminated=ms=>craftSunlight(orbitAxes(orbitVector(o.data,ms).position),orbitFrame(ms).sun)>=.5;
  const rises=[],crossings=[];
  let last=illuminated(orbitStart);
  for(let ms=orbitStart+120000;ms<=orbitEnd;ms+=120000){
    const lit=illuminated(ms);
    if(lit&&!last){
      let a=ms-120000,b=ms;
      for(let i=0;i<14;i++){
        const t=(a+b)/2;
        if(illuminated(t))b=t;else a=t;
      }
      // Preserve the exact geometric crossing for the interior replay.
      // The exterior shortcut stops just after first light for visibility.
      crossings.push(round((a+b)/2));
      rises.push(min(orbitEnd,round(b+2400)));
    }
    last=lit;
  }
  // Pick a fixed viewing bearing relative to the direction of motion.
  // Offset it from dawn so the Sun clears the silhouette of the vehicle.
  const t=rises.find(v=>v>=orbitOpening)||rises[0]||orbitOpening;
  const {xyz,vel}=orbitSample(o,t),sun=orbitFrame(t).sun;
  const radial=norm(xyz),side=norm(cross(vel,radial));
  const az=Math.atan2(dot(sun,side),dot(sun,cross(radial,side)));
  return o.passes={rises,crossings,az};
}
function jumpToDawn(){
  const o=orbiter(visit.body),clock=visit.leo;
  if(!o||!clock||clock.fresh)return;
  const {rises}=orbitPasses(o);
  if(!rises.length){statusMsg('No modeled sunrise in this window');return}
  adjustVisitClock();
  if(anim)anim.playOrbit=false;
  clock.ms=rises.find(t=>t>clock.ms+1000)||rises[0];
  setVisitPlaying(false);
}
function orbitSunPoint(g,view){
  const q=g.inverseDistance,{x,y,size}=g.planet,s=view.sun;
  if(!q||s[2]>=-.001)return null;
  const f=-sqrt(1-q*q)/(q*s[2]);
  return {x:x+size*s[0]*f,y:y-size*s[1]*f,d:hypot(s[0],s[1])*f};
}
function orbitDawnLight(g,view,near){
  const p=orbitSunPoint(g,view);
  if(!p||near<.93||p.d<.93||p.d>3.5)return;
  const {x,y}=p,r=g.planet.size;
  const level=smooth((near-.93)/.07)*smooth((p.d-.93)/.085)*(1-smooth((p.d-1.6)/1.9));
  const warm=1-smooth((p.d-1)/.26);
  pen.save();pen.globalCompositeOperation='lighter';
  pen.globalAlpha=level;
  glow(pen,x,y,r*.63,'255,122,40',.22*warm);
  glow(pen,x,y,r*.31,'255,122,36',.43*warm);
  glow(pen,x,y,r*.15,'255,202,133',.65);
  glow(pen,x,y,r*.067,'255,241,196',.99);
  // Long, faint diffraction streak tangent to the limb.
  pen.save();pen.translate(x,y);pen.rotate(Math.atan2(x-g.planet.x,g.planet.y-y));
  pen.scale(1,.023);glow(pen,0,0,r*.39,'255,188,108',.5*warm);
  pen.restore();
  pen.beginPath();pen.rect(0,0,W,H);
  pen.arc(g.planet.x,g.planet.y,r,0,TAU);pen.clip('evenodd');
  glow(pen,x,y,r*.032,'255,245,222',.99);
  circle(pen,x,y,r*.009,'#fffde8');
  pen.restore();
}

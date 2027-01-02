'use strict';
let walkDevice;
function walkCanvas(id,w,h,dpr){
  const cv=$(id),x=max(1,round(w*dpr)),y=max(1,round(h*dpr));
  if(cv.width!==x||cv.height!==y){cv.width=x;cv.height=y}
  return cv;
}
let lunarEarthSamples;
function readLunarEarth(data,stride=4){
  const w=180,h=90,l=w*h,day=new Uint8Array(4*l),night=new Uint8Array(l),cover=new Uint8Array(l);
  if(data.length!==5*l*stride)throw Error('Incomplete lunar Earth field');
  for(let i=0;i<l;i++){
    for(let c=0;c<3;c++)day[i*4+c]=data[(l*c+i)*stride];
    night[i]=data[(3*l+i)*stride];
    cover[i]=data[(4*l+i)*stride];
  }
  return {day:{w,h,data:day},night:{w,h,data:night},cover:{w,h,data:cover,centered:true}};
}
function distantEarth(){
  const image=$('#lunar-earth');
  if(!image?.dataset?.map||image.src||lunarEarthSamples)return;
  image.onload=()=>{
    try{
      if(image.naturalWidth!==180||image.naturalHeight!==450)return;
      const cv=document.createElement('canvas');cv.width=180;cv.height=450;
      const ctx=cv.getContext('2d');
      ctx.drawImage(image,0,0);
      lunarEarthSamples=readLunarEarth(ctx.getImageData(0,0,180,450).data);
      cv.width=cv.height=1;dirty=true;
    }catch{/* Keep the shaded disk available during magnification. */}
  };
  image.decoding='async';image.src=image.dataset.map;
}
function walkEarth(s,r=0){
  const large=s.zoom>1.5&&r>25||s.earthFocus;
  if(large)loadEarthMaps('globe');
  const full=!!(earthMaps.day.image&&(large||earthMaps.day.field));
  if(!full&&!lunarEarthSamples){distantEarth();return null}
  const lat=(s.world?.point.lat??s.site.lat)*RAD,front=mul(s.earth,-1);
  const east=norm(cross([0,sin(lat),-cos(lat)],front)),north=cross(front,east);
  const key=[full,earthMapsVersion,s.light,round(moonSunMeridian(s)/5)].join('|');
  if(s.disk?.key===key){s.disk.north=north;return s.disk}
  const daylight=[dot(s.sun,east),dot(s.sun,north),dot(s.sun,front)];
  const a=1.9;
  const view={east:[cos(a),0,sin(a)],north:[0,1,0],front:[-sin(a),0,cos(a)],sun:daylight};
  const sample=full?earthRaster.software(view,'globe'):earthSampler(view,'globe',lunarEarthSamples);
  const n=full?352:96,cv=document.createElement('canvas');cv.width=cv.height=n;
  const ctx=cv.getContext('2d'),frame=ctx.createImageData(n,n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=2.14*((i+.5)/n-.5),y=2.14*(.5-(j+.5)/n);
    if(x*x+y*y<1.14)frame.data.set(sample(x,y),4*(i+j*n));
  }
  ctx.putImageData(frame,0,0);
  return s.disk={key,cv,north};
}
function paintWalkSky(s,c,ctx){
  if(s.planet){paintExpeditionSky(s,c,ctx);return}
  const {w,h,eye,focal,project}=c;
  ctx.fillStyle=s.skyPose?'#000':'#020307';ctx.fillRect(0,0,w,h);
  if(flags.stars)paintMoonStars(s,c,ctx);
  if(s.skyPose){
    if(s.skyPose.coverage!==undefined){
      paintSkyEclipse(s,c,ctx);return;
    }
    paintArchiveEarth(s,c,ctx);
    if(s.reel)return;
  }
  const projectSky=d=>project(add(eye,d));
  const earth=projectSky(s.earth);
  const limb=s.flight?-sqrt(1-(moonRadius/(moonRadius+s.flight.height))**2):0;
  if(!s.skyPose&&Math.asin(clamp(s.earth[1],-1,1))+.021>Math.asin(limb)&&earth.depth>.25&&earth.x>-focal*.12&&earth.x<w+focal*.12&&earth.y>-focal*.12&&earth.y<h+focal*.12){
    const r=focal*.01659/earth.depth,disk=walkEarth(s,r);
    ctx.save();ctx.translate(earth.x,earth.y);
    const halo=ctx.createRadialGradient(0,0,r*.7,0,0,r*1.65);
    halo.addColorStop(0,'#4592fe73');halo.addColorStop(1,'#257df000');
    ctx.fillStyle=halo;ctx.fillRect(-r*2,-r*2,4*r,4*r);
    if(disk){
      ctx.rotate(Math.atan2(dot(disk.north,c.right),dot(disk.north,c.up)));
      ctx.drawImage(disk.cv,-r*1.07,-r*1.07,r*2.14,r*2.14);
    }else{
      ctx.fillStyle='#5288cb';ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
    }
    ctx.restore();
  }
  const sun=projectSky(s.sun);
  if(sun.depth>.14){
    const r=max(2,focal*.00465/sun.depth),glow=r*62;
    ctx.save();ctx.translate(sun.x,sun.y);
    const g=ctx.createRadialGradient(0,0,0,0,0,glow);
    for(const [p,color] of [[0,'#ffffff'],[.02,'#fffefa'],[.06,'#fff3dbab'],[.18,'#ffe3bc47'],[.44,'#ffe3bc13'],[1,'#ffe0c000']])g.addColorStop(p,color);
    ctx.fillStyle=g;ctx.fillRect(-glow,-glow,glow*2,glow*2);
    for(let i=0;i<12;i++){
      ctx.rotate(PI/6);
      const l=r*(i%2?9:22);
      const ray=ctx.createLinearGradient(0,0,l,0);
      ray.addColorStop(0,'#fffdf3cf');ray.addColorStop(1,'#fffdf300');
      ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(0,-r*.53);ctx.lineTo(l,0);ctx.lineTo(0,r*.53);ctx.fill();
    }
    ctx.restore();
  }
}
function prepareWalkDevice(world){
  if(walkDevice===undefined){
    world.addEventListener('webglcontextlost',e=>{e.preventDefault();walkDevice=null;dirty=true});
    world.addEventListener('webglcontextrestored',()=>{walkDevice=undefined;dirty=true});
    try{walkDevice=makeWalkLight(world)}
    catch(error){console.warn('Using software terrain',error);walkDevice=null}
  }
}
function paintWalkWorld(s,c,sky,world){
  if(s.transit&&c.forward[1]>.59&&c.focal>c.h*2.3){world.hidden=true;return}
  if(s.reel&&!s.reel.rise&&s.tilt-Math.atan(.5*c.h/c.focal)>.24){
    world.hidden=true;return;
  }
  prepareWalkDevice(world);
  const mix=moonAirLayer(s,c,sky,world);
  if(mix===1)return;
  if(groundTwist(s))c={...c,forward:moonGroundVector(s,c.forward),
    right:moonGroundVector(s,c.right),up:moonGroundVector(s,c.up)};
  const hardware=walkDevice&&walkDevice(s,c);
  world.hidden=!hardware||!!mix;
  sky.save();sky.globalAlpha=1-mix;
  if(mix&&hardware)sky.drawImage(world,0,0,W,H);
  if(!hardware){
    const moving=moonInMotion(s)||s.pace||s.exterior?.strength||s.drop||s.rover?.speed||s.look||s.touches?.size||s.keys.size;
    const scale=min(1,(moving?580:1160)/max(W,H));
    const photo=s.info==='photo';
    const w=photo?world.width:max(1,round(W*scale)),h=photo?world.height:max(1,round(H*scale));
    const cv=s.software??=document.createElement('canvas');
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const ctx=cv.getContext('2d'),target=walkRasterTarget(s,ctx,w,h);
    walkRaster(s,c,w,h,photo,target);ctx.putImageData(target.frame,0,0);
    sky.drawImage(cv,0,0,W,H);
  }
  sky.restore();
}
// Map clicks and downloads can update the planner dozens of times while
// the camera is stationary. Retain the visible sky and surface until a
// local survey, light, view or drawing buffer changes.
function moonKeepBackdrop(s,w,h){
  if(s.info!=='moon'||s.drop||s.restoring||s.reel){
    s.backdrop=null;return false;
  }
  const p=s.world.point,altitude=s.flight?.height||0;
  const stream=moonStreaming(),old=s.backdrop;
  const key=[w,h,W,H,s.yaw,s.tilt,s.zoom,altitude,earthMapsVersion,!!lunarEarthSamples,
    !!(window.STARS||window.LUNAR_STARS),flags.stars,!!lunarMaps.color].join('/');
  const reuse=old&&old.key===key&&old.point===p&&old.mesh===s.mesh&&old.device===walkDevice&&
    old.sky===s.skyPose&&old.sun===s.sun&&old.stream===stream;
  s.backdrop={key,point:p,mesh:s.mesh,device:walkDevice,sky:s.skyPose,sun:s.sun,stream,seen:stream?.changes.length};
  if(!reuse)return false;
  if(!stream||altitude<moonHandoff*.53)return true;
  const horizon=Math.acos(moonRadius/(moonRadius+altitude+1.66))/RAD;
  return !moonPatchNear(stream,old.seen,p,horizon+1);
}
function renderWalk(s){
  if(journey.active){
    const [w,h,full]=journey.lens;
    if(w!==W||h!==H||full!==immersive){
      if(journey.route==='moon')syncLunarFlight(s,journey.time);
      else if(journey.route==='mars')syncMarsFlyby(s,journey.time);
      else syncInterstellarEntry(s,journey.time);
    }
  }
  if(s.flight?.lunarPass){
    const [w,h,full]=s.flight.lunarPass.lens;
    if(w!==W||h!==H||full!==immersive)advanceLunarPass(s,0);
  }
  if(s.navcam){renderNavcam(s);return}
  const dpr=min(DPR,1.65,sqrt(2400000/(W*H)));
  const c=walkCamera(s,W,H);
  if(s.planet?.satellite&&s.flight?.height>=fieldOrbit)c.satellite=phobosProjection(s,c);
  const sky=walkCanvas('#walk-sky',W,H,dpr).getContext('2d');
  const world=walkCanvas('#walk-world',W,H,dpr);
  if(s.planet?.lights)prepareWalkDevice(world);
  const ink=walkCanvas('#walk-glass',W,H,min(2,DPR)).getContext('2d');
  sky.setTransform(dpr,0,0,dpr,0,0);
  if(s.reel&&(s.reel.waiting||s.reel.error||s.reel.remote)){
    world.hidden=true;drawSkyAlternate(s,c,sky);
  }else if(!moonKeepBackdrop(s,world.width,world.height)){
    paintWalkSky(s,c,sky);
    paintWalkWorld(s,c,sky,world);
    if(s.backdrop)s.backdrop.device=walkDevice;
  }
  ink.setTransform(min(2,DPR),0,0,min(2,DPR),0,0);
  ink.clearRect(0,0,W,H);
  if(s.flight?.moonChart)lunarEntryMap(s,ink);
  else if(s.flight?.chart)marsDepartureMap(s,c,ink);
  if(journey.active){
    if(journey.route==='moon')updateJourneyCaption();
    return;
  }
  if(s.transit||s.sunWatch)shadePhobos(s.transit||s.sunWatch,ink);
  if(s.drop>.82&&s.transition){
    const a=(1-s.drop)/.18,k=exp(2.08*a);
    ink.save();ink.globalAlpha=1-smooth((a-.25)/.75);
    ink.drawImage(canvas,W/2-k*CX,H/2-k*CY,W*k,H*k);
    ink.restore();
  }
  walkHud(s,c,ink);
  warmSuit(s);
}

// Keep the surveyed locations exact. Displace only the number labels
// and connect them to their anchors if equipment is close together.
function walkMapFrame(s,w,h,full){
  const locations=[s,...s.spots];
  if(s.waypoint&&!s.wide)locations.push(s.waypoint);
  const xs=locations.map(p=>p.x),zs=locations.map(p=>p.z);
  const p=walkCenter(s);
  const x=full?s.wide?0:(max(...xs)+min(...xs))/2:p.x,z=full?s.wide?0:(max(...zs)+min(...zs))/2:p.z;
  const extent=full?s.wide?392:max([35,86,68,44][s.index],(max(...zs)-min(...zs))*.69,(max(...xs)-min(...xs))*.415):22;
  const scale=h/(2*extent);
  return {px:u=>w*.5+(u-x)*scale,py:v=>h*.5+(v-z)*scale,scale,extent};
}
function walkMapLayout(s,w,h){
  const {px,py}=walkMapFrame(s,w,h,true),out=[];
  for(const p of [s,...s.spots]){
    const x=px(p.x),y=py(p.z);
    let point;
    for(let r=0;r<126&&!point;r+=6)for(let i=0;i<16;i++){
      const a=i*PI/8,u=x+r*cos(a),v=y+r*sin(a);
      if(u<17||u>w-17||v<17||v>h-17||out.some(t=>hypot(t.u-u,t.v-v)<36))continue;
      point={x,y,u,v};break;
    }
    out.push(point||{x,y,u:x,v:y});
  }
  return out;
}
// North stays up on the survey, while the visor scale follows the viewer.
function walkMap(s,full){
  const cv=$(full?'#walk-chart':'#walk-dial'),w=cv.width,h=cv.height,ctx=cv.getContext('2d');
  if(!s.map){
    const field=s.ground.field,n=field.n;
    const surface=s.map=document.createElement('canvas');surface.width=surface.height=n;
    const pen=surface.getContext('2d'),pic=pen.createImageData(n,n);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,g=field.samples;
      const dx=g[k+(i<n-1?1:0)]-g[k-(i>0?1:0)],dz=g[k+(j<n-1?n:0)]-g[k-(j>0?n:0)];
      const tone=clamp(65+1.52*(dx+dz)/field.step+.11*g[k],12,164);
      const line=(g[k]+50000)%100<8;
      pic.data.set([tone*.67,tone*.87+6,tone+12,line?140:235],4*k);
    }
    pen.putImageData(pic,0,0);
  }
  const {px,py,extent,scale}=walkMapFrame(s,w,h,full);
  ctx.save();ctx.clearRect(0,0,w,h);ctx.fillStyle='#091522';ctx.fillRect(0,0,w,h);
  const {n,dx,step,x:cx,z:cz}=s.ground.field;
  ctx.imageSmoothingEnabled=true;
  if(full&&s.photo?.loaded&&!s.relief){
    const {img,x,z,dx,step}=s.photo;
    ctx.drawImage(img,px(-(x+.5)*dx),py(-(z+.5)*step),scale*dx*img.naturalWidth,scale*step*img.naturalHeight);
    ctx.fillStyle='#06152740';ctx.fillRect(0,0,w,h);
  }else ctx.drawImage(s.map,px(-(cx+.5)*dx),py(-(cz+.5)*step),scale*dx*n,scale*step*n);
  if(full&&s.wide){
    ctx.strokeStyle='#a6fff2ae';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(px(0),py(0),walkLimit*scale,0,TAU);ctx.stroke();
  }
  ctx.beginPath();
  const spacing=full?(extent<130?20:50):10;
  for(let i=-400;i<=400;i+=spacing){
    ctx.moveTo(px(i),0);ctx.lineTo(px(i),h);ctx.moveTo(0,py(i));ctx.lineTo(w,py(i));
  }
  ctx.lineWidth=1;ctx.strokeStyle='#bbd6e12e';ctx.stroke();
  ctx.beginPath();
  let prev=null;
  for(const p of [...s.trail,[s.x,s.z]]){
    if(p)ctx[prev?'lineTo':'moveTo'](px(p[0]),py(p[1]));
    prev=p;
  }
  ctx.lineWidth=full?3.2:4.5;ctx.strokeStyle='#83ffeea8';ctx.stroke();
  if(s.waypoint){
    const u=px(s.waypoint.x),v=py(s.waypoint.z),p=walkCenter(s);
    ctx.save();ctx.strokeStyle='#ffdf87';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(px(p.x),py(p.z));ctx.lineTo(u,v);ctx.setLineDash([5,5]);ctx.stroke();
    ctx.restore();
    ctx.beginPath();ctx.arc(u,v,full?12:7,0,TAU);
    ctx.fillStyle='#ffcc67';ctx.strokeStyle='#10151a';ctx.lineWidth=3;ctx.fill();ctx.stroke();
    ctx.fillStyle='#10151a';ctx.beginPath();ctx.arc(u,v,4,0,TAU);ctx.fill();
  }
  if(s.rover){
    ctx.beginPath();
    for(const [u,v] of s.rover.trail)ctx.lineTo(px(u),py(v));
    ctx.lineTo(px(s.rover.x),py(s.rover.z));
    ctx.strokeStyle='#ffbf72cf';ctx.stroke();
    if(s.driving){
      ctx.beginPath();ctx.arc(px(s.x),py(s.z),full?8:6,0,TAU);
      ctx.fillStyle='#75ffef';ctx.fill();
    }
  }
  ctx.font='bold 19px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const pins=full&&walkMapLayout(s,w,h);
  s.spots.forEach((o,i)=>{
    const {u,v}=full?pins[i+1]:{u:px(o.x),v:py(o.z)};
    if(full){
      ctx.beginPath();ctx.moveTo(px(o.x),py(o.z));ctx.lineTo(u,v);
      ctx.lineWidth=2;ctx.strokeStyle='#eaeaffd6';ctx.stroke();
      ctx.fillStyle='#ffd68e';ctx.beginPath();ctx.arc(px(o.x),py(o.z),3,0,TAU);ctx.fill();
    }
    ctx.fillStyle=i===s.target?'#ffcd8c':'#edf6ff';ctx.beginPath();
    ctx.arc(u,v,full?14:6,0,TAU);ctx.fill();
    if(full){
      ctx.fillStyle='#101620';ctx.fillText(i+1,u,v+1);
    }
  });
  ctx.fillStyle='#f2fbff';ctx.fillText('N',full?w-24:w/2,full?23:19);
  if(full){
    const len=extent>=315?100:extent>=140?50:extent>=55?25:10;
    ctx.save();ctx.lineWidth=3;ctx.shadowColor='black';ctx.shadowBlur=7;ctx.strokeStyle='#fff';
    ctx.beginPath();ctx.moveTo(21,h-24);ctx.lineTo(21,h-18);
    ctx.lineTo(21+len*scale,h-18);ctx.lineTo(21+len*scale,h-24);ctx.stroke();
    ctx.textAlign='left';ctx.fillText(len+' m',20,h-40);ctx.restore();
  }
  const observer=walkCenter(s);
  ctx.translate(px(observer.x),py(observer.z));ctx.rotate(s.yaw);
  ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);ctx.closePath();
  ctx.lineWidth=4;ctx.strokeStyle='#0a171f';ctx.stroke();ctx.fillStyle=walkRemote(s)?'#ffbe79':'#74fff3';ctx.fill();ctx.restore();
}
function walkCompass(s,c,p){
  const w=min(292,.34*W),x=W*.5,y=42;
  if(W>=850&&H>440){
    p.save();p.textAlign='center';p.textBaseline='middle';p.font='500 11px system-ui';
    const a=s.yaw/RAD;
    for(let i=Math.ceil((a-44)/5)*5;i<a+44;i+=5){
      const offset=shortAngle((i-a)*RAD)/RAD/44;
      p.globalAlpha=1-smooth((abs(offset)-.54)/.52);
      const u=x+offset*w/2;
      const cardinal=i%45===0;
      p.fillStyle='#edf7ff';
      p.fillRect(u-.5,y,1,cardinal?8:4);
      if(cardinal)p.fillText(['N','NE','E','SE','S','SW','W','NW'][((i/45)%8+8)%8],u,y-11);
    }
    p.globalAlpha=1;p.fillStyle='#7ffbed';p.fillRect(x-1,y+7,2,6);
    p.fillText(String((round(a)+360)%360).padStart(3,'0')+'°',x,y+24);
    p.restore();
  }
  if(s.follow||s.exterior)return;
  p.save();p.translate(W/2+(c.offX||0),H/2+(c.offY||0));p.shadowColor='#000';p.shadowBlur=4;
  p.fillStyle='#f1fffadd';p.beginPath();p.arc(0,0,1.45,0,TAU);p.fill();
  for(let i=0;i<4;i++){p.rotate(PI/2);p.fillRect(7,-.5,4,1)}
  p.restore();
}
function walkTurn(s,c){
  const o=walkStop(s);
  const p=c.project([o.x,walkFloor(s.mesh,o.x,o.z)+o.h,o.z]);
  if(p.depth<=.02||p.x<0||p.x>c.w){
    const yaw=Math.atan2(o.x-c.eye[0],c.eye[2]-o.z);
    return shortAngle(yaw-s.yaw)>0?'right':'left';
  }
  return p.y<0?'up':p.y>c.h?'down':'';
}
function walkHud(s,c,p){
  const ui=$('#walk-console'),drop=!!s.drop;
  ui.hidden=s.clean;
  if(s.clean)return;
  waveButtons(s);
  $('#walk-lamp').hidden=!helmetLampAllowed(s);
  $('#walk-lamp').setAttribute('aria-pressed',!!s.lamp);
  if(s.reel){if(s.skyPose)planetLabels(s,c,p);reelHud(s);return}
  $('#walk-descent').hidden=!drop;
  $('#walk-bottom').hidden=$('#walk-stick').hidden=drop||!!s.info;
  if(s.portrait)$('#walk-stick').hidden=true;
  $('#walk-top').hidden=!!s.info;
  $('#walk-cameras').hidden=!s.driving||drop||!!s.info;
  $('#walk-tools').hidden=drop||!!s.restoring;
  $('#walk-stroll').hidden=!s.route||!!s.info||drop;
  if(s.route)$('#walk-stroll span').textContent='Stop walking · '+walkRange(s,walkStop(s));
  $('#walk-live').hidden=drop||!!s.info||!s.edge;
  if(s.edge)$('#walk-live').textContent='360 m limit · Turn toward the lander';
  const pin=$('#walk-pin');
  pin.hidden=drop||!!s.info;
  if(s.planet){expeditionHud(s,c,p);return}
  epochHud(s);
  moonHud(s,c,p);
  if(s.restoring||s.flight)return;
  if(drop){
    $('#walk-descent small').textContent=s.lifting?'RETURN TO ORBIT':'SIMULATED DESCENT';
    $('#walk-descent b').textContent=round(c.height+1.66).toLocaleString('en-US')+' m';
    $('#walk-skip span').textContent=s.lifting?'Return now':'Touch down';
    return;
  }
  if(s.info){
    if(s.echo)drawEcho(s,c,p);
    if(s.chartDirty&&s.info==='guide'){walkMap(s,true);s.chartDirty=false}
    return;
  }
  $('#walk-earth').hidden=s.earth[1]<=0;
  $('#walk-earth span').textContent=s.earthFocus?'Ground':'Earth';
  $('#walk-earth').title=s.earthFocus?'Return to ground view · T':'Look at Earth · T';
  $('#walk-zoom span').textContent=(+s.zoom.toFixed(1))+'×';
  $('#walk-jump span').textContent=s.portrait?'Shutter':s.driving?'Recenter':s.air?s.air.toFixed(1)+' m':'Jump';
  $('#walk-map b').textContent=s.portrait?'Camera rover':s.driving?round(s.rover.range)+' m driven':round(s.distance)+' m walked';
  $('#walk-instructions').hidden=s.portrait?false:s.driving?s.rover.range>8:s.distance>1.6;
  walkCompass(s,c,p);
  if(s.world?.outside){
    moonHeadingDial(s);pin.hidden=true;return;
  }
  walkMap(s,false);
  if(s.exterior||s.world?.nav||s.portrait||s.earthFocus||s.tilt<-.92&&s.target!==1){pin.hidden=true;return}
  const o=walkStop(s);
  const head=s.target===0?[6.7,3.18,4.18,2.13][s.index]:s.target===1?[.56,1.58,.55,1.53][s.index]:.08;
  const pt=c.project([o.x,walkFloor(s.mesh,o.x,o.z)+head,o.z]);
  const turn=walkTurn(s,c);
  const inside=!turn&&pt.depth>.08&&pt.x>46&&pt.x<W-46&&pt.y>118&&pt.y<H-92;
  if(!inside){
    const d=shortAngle(Math.atan2(o.x-c.eye[0],c.eye[2]-o.z)-s.yaw);
    pt.x=W*.5+clamp(d/.84,-1,1)*(W/2-91);
    pt.y=pt.depth<0||abs(d)>.82?H*.52:pt.y>H/2?H-112:121;
  }
  // In follow mode the rover occupies the center. Keep distance and
  // bearing visible without placing the tag on the mast or solar arrays.
  if(s.follow){
    const above=max(H<=440?90:118,H*.5-c.focal*.296);
    if(pt.y>above&&abs(pt.x-W*.5)<.49*c.focal+89)pt.y=above;
    if(pt.x<325)pt.y=max(pt.y,H<=440?144:169);
  }
  pin.classList.toggle('off',!inside);
  pin.dataset.turn=turn;
  pin.style.left=clamp(pt.x,84,W-84)+'px';
  pin.style.top=clamp(pt.y-12,H<=440?71:91,H-(H<=440?68:107))+'px';
  $('#walk-pin span').textContent=o.name;
  $('#walk-pin b').textContent=walkRange(s,o);
  pin.title=(turn?'Face ':'Inspect ')+o.name;
  pin.setAttribute('aria-label',pin.title);
}

function drawEcho(s,c,p){
  const e=s.echo;
  if(!e.running||still)return;
  // The brief reticle marks the inferred bounce, not a visible laser beam.
  const glow=clamp(1-abs(e.elapsed-e.total/2)/.215);
  if(!glow)return;
  const q=c.project(walkReflector(s));
  if(q.depth<=0)return;
  p.save();p.translate(q.x,q.y);p.globalAlpha=glow;
  const k=min(63,.12*W);
  const g=p.createRadialGradient(0,0,0,0,0,k);
  g.addColorStop(0,'#fff9e6');g.addColorStop(.12,'#ffd599d0');g.addColorStop(1,'#ffc86c00');
  p.fillStyle=g;p.fillRect(-k,-k,2*k,2*k);
  p.strokeStyle='#ffdca2';p.lineWidth=1.3;p.beginPath();p.arc(0,0,k*(.4+1.5*(1-glow)),0,TAU);p.stroke();
  p.restore();
}

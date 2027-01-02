'use strict';
function ringCamera(s,p,w,h){
  const c=voyageBasis(p,w,h);
  if(p.epoch){
    const sun=p.epoch.sun;
    return {...c,eye:p.eye,sun,az:Math.atan2(-sun[0],sun[2]),x:p.x,
      body:{mesh:s.gap.mesh,center:p.center,range:p.range}};
  }
  const north=.72*sin(26.73*RAD),q=sqrt(1-north*north);
  const sun=[-sin(p.az)*q,north,cos(p.az)*q];
  const eye=[0,p.h*.001,p.r];
  return {...c,eye,sun,az:p.az,x:p.x};
}
function ringShadow(eye,sun){
  const t=dot(eye,sun)+oblate*eye[1]*sun[1];
  const sep=dot(eye,eye)+oblate*eye[1]*eye[1]-t*t/(1+oblate*sun[1]*sun[1]);
  return t>=0?0:smooth((1.01-sep/(saturnRadius*saturnRadius))/.02);
}
function iceRotation(buf,k){
  const a=buf[k+4],b=buf[k+5],u=cos(a),v=sin(a),m=cos(b),n=sin(b);
  return {x:[m,n,0],y:[-n*u,m*u,v],z:[n*v,-m*v,u]};
}
function makeRingScene(profile){
  const gas=ringMaps.gas.field||=window.bodyAtlas('saturn');
  const scene={profile,gas,points:makeRingIce(),groups:ringParticleBuffer(),stars:makeVoyageSky()};
  try{if(typeof makeRingGPU==='function')scene.gpu=makeRingGPU(scene)}
  catch(error){console.warn('Falling back to software ring projection.',error)}
  return scene;
}
function drawRingScene(scene,p,s,ctx,w,h){
  const c=ringCamera(s,p,w,h);
  scene.sun=c.sun;scene.eye=c.eye;scene.az=c.az;
  scene.body=c.body;scene.bodyRadius=p.epoch?.r;
  scene.wake=c.body&&s.gap.waves?s.gap.wake:null;
  drawVoyageSky(ctx,c,scene.stars,.9);
  voyageSun(ctx,c,c.sun,.00049,1-ringShadow(c.eye,c.sun));
  gatherRingIce(scene.points,scene.groups,scene.profile,p,c,s.time);
  if(scene.gpu&&!scene.gpu.lost()){
    try{
      scene.gpu.draw(ctx,c,!s.playing&&!s.keys.size);
      return;
    }catch(error){
      console.warn('Switching the ring scene to software.',error);
      scene.gpu.dispose();scene.gpu=null;
    }
  }
  softwareRings(ctx,c,scene,!s.playing&&!s.keys.size);
  softwareIce(ctx,c,scene);
}
function softwareIce(ctx,c,scene){
  const [specks,stones,near]=scene.groups;
  if(!specks.count&&!stones.count&&!near.count)return;
  const list=[];
  for(const group of scene.groups){
    const data=group.data;
    for(let j=0;j<group.count;j++){
      const k=j*8;
      const center=voyagePoint(c,[data[k],data[k+1],data[k+2]]);
      if(center)list.push({data,k,center,r:c.focal*data[k+3]/center.z});
    }
  }
  list.sort((a,b)=>b.center.z-a.center.z);
  scene.mesh||=[iceMesh(0),iceMesh(1),iceMesh(2)];
  for(const {data,k,center,r} of list){
    const brightness=data[k+6];
    if(r<4){
      ctx.globalAlpha=clamp(brightness*data[k+7]*(.4+r));
      ctx.fillStyle=brightness>.95?'#f7e3c5':brightness>.81?'#a4a4af':'#66768b';
      ctx.fillRect(center.x-r,center.y-r,max(.72,r*1.6),max(.72,r*1.65));
      continue;
    }
    ctx.globalAlpha=1;
    const axes=iceRotation(data,k);
    const base=[data[k],data[k+1],data[k+2]];
    const mesh=scene.mesh[r>50?2:r>12?1:0];
    const oriented=i=>add(add(mul(axes.x,mesh[i]),axes.y,mesh[i+1]),axes.z,mesh[i+2]);
    const corner=i=>voyagePoint(c,add(base,oriented(i),data[k+3]));
    for(let i=0;i<mesh.length;i+=18){
      const n=oriented(i+3);
      if(dot(n,base)>0)continue;
      const a=corner(i),b=corner(i+6),d=corner(i+12);
      if(!a||!b||!d)continue;
      const l=sqrt(max(0,dot(c.sun,n)))*brightness;
      const bounce=clamp(.42+.4*n[1]+.19*n[2]);
      ctx.fillStyle=ctx.strokeStyle=`rgb(${17+25*bounce+209*l},${23+29*bounce+193*l},${31+40*bounce+171*l})`;
      ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fill();ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}

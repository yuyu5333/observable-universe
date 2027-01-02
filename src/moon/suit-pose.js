'use strict';
// Two-link inverse kinematics with a bend direction. The helmet view,
// external view and shadow all share the same joint positions.
function suitBend(a,b,along,l1,l2){
  const d=add(b,a,-1),length=hypot(...d),axis=mul(d,1/length);
  const h=(l1*l1-l2*l2+length*length)/(2*length);
  const offset=sqrt(max(.0016,l1*l1-h*h));
  const lateral=norm(add(along,axis,-dot(axis,along)));
  return add(add(a,axis,h),lateral,offset);
}
function suitYaw(s){
  return walkRemote(s)?s.bootView.yaw:s.exterior?s.exterior.face-groundTwist(s):moonGroundYaw(s);
}
function suitWeight(s){
  const e=s.exterior;
  const strength=still?0:e?.strength||0,beat=e?.beat||0;
  const angle=-.077*strength*sin(beat);
  const study=e?smooth(s.depot?.study||0)*(1-(s.greeting?.lift||0)):0;
  const bend=still?0:(s.touchdown?.bend||0)*(1-.72*study);
  const pitch=.354*study+.179*bend,rise=cos(pitch),tip=sin(pitch);
  const x=.027*strength*cos(beat),y=-.031*strength*sin(beat)**2-.084*study-.108*bend;
  // Keep the pivot at the hip. As the knees bend the pelvis moves
  // back slightly to balance the weight of the upper suit.
  const seat=.092*study+.071*bend;
  const lift=y+.904*(1-rise)-.021*tip,back=seat+.904*tip+.021*(1-rise);
  return {x,y,angle,strength,beat,c:cos(angle),d:sin(angle),study,bend,lift,back,seat,rise,tip,pitch};
}
function suitStride(weight,length,side){
  // In stance the ankle travels backwards by exactly the distance the
  // body covers. Lift clear of the ground before bringing it forward.
  const phase=shortAngle(weight.beat+(side<0?PI:0));
  const limit=.27*PI/length;
  const t=clamp((abs(phase)-limit)/(PI-limit));
  const z=t?Math.sign(phase)*(.27+(length-.27)*t-length*t*t):phase*length/PI;
  return {z:weight.strength*z,lift:weight.strength*(.11+.089*(length-.69))*sin(PI*t/2)**2};
}
// Estimate a tangent plane under each boot. The ankle is above the
// tread along its normal, so simply adding 115 mm vertically sinks the
// toe on a slope. Sample both edges of the heel and forefoot as well.
function suitBootFit(floorAt,x,z,side,tuck,lift){
  const gx=(floorAt(x+.083,z)-floorAt(x-.083,z))/.166;
  const gz=(floorAt(x,z+.092)-floorAt(x,z-.185))/.277;
  const lean=(1-tuck)/max(1,hypot(gx,gz)/1.45);
  const normal=norm([-gx*lean,1,-gz*lean-lift-.23*tuck]);
  const center=floorAt(x,z);
  const bend=hypot(gx,gz);
  // Stay on the original center contact on gentle grades. Let the
  // edges lift the ankle only once the correction exceeds a few mm.
  const lock=smooth((bend-.24)/.19)*(1-smooth(tuck/.28));
  let grade=center+.115;
  if(lock){
    const back=norm(cross([1,0,.072*side],normal)),right=cross(normal,back);
    let rest=-Infinity;
    for(const u of [-.091,.091])for(const v of [-.209,-.05,.104]){
      const dx=u*right[0]-.115*normal[0]+v*back[0];
      const dy=u*right[1]-.115*normal[1]+v*back[1];
      const dz=u*right[2]-.115*normal[2]+v*back[2];
      rest=max(rest,floorAt(x+dx,z+dz)-dy);
    }
    grade+=lock*clamp(rest-grade-.003,0,.216);
  }
  const foot=[x,lerp(grade,.32,tuck)+lift,z];
  return {foot,normal};
}
function walkPose(s,weight=suitWeight(s)){
  const moving=!(still||walkRemote(s)),pace=moving?min(1,s.pace*.65):0;
  const gait=s.exterior?weight:{beat:suitBeat(s),strength:pace};
  const step=sin(gait.beat)*gait.strength;
  const tuck=min(1,s.air),ground=walkFloor(s.mesh,s.x,s.z);
  const yaw=suitYaw(s),c=cos(yaw),d=sin(yaw);
  const floorAt=(x,z)=>walkFloor(s.mesh,s.x+x*c-z*d,s.z+x*d+z*c)-ground;
  const worn=(x,y,z)=>{
    const p=weight.back+z*weight.rise-y*weight.tip;
    return [weight.x+x*weight.c-p*weight.d,weight.lift+y*weight.rise+z*weight.tip,p*weight.c+x*weight.d];
  };
  return [-1,1].map(side=>{
    const phase=side*step*(s.exterior?1:s.forward??1),lateral=side*step*(s.exterior?0:s.strafe??0);
    const hip=[side*.126+weight.x,.904+weight.y,.021+weight.seat],shoulder=worn(.245*side,1.331,-.008);
    const reach=weight.study*(side>0?1:.36);
    let glove=worn((.365+.222*tuck+.018*phase+.075*weight.bend)*side,.946+.143*tuck+.053*phase-.036*reach,-.208-.197*phase-.073*tuck-.094*reach-.036*weight.bend);
    let elbow=suitBend(shoulder,glove,[side*.56,-.24,1],.287,.264);
    if(side>0&&s.greeting)({elbow,glove}=wavePose(s.greeting,shoulder,elbow,glove));
    const stride=suitStride(gait,s.exterior?.length||s.stepLength||.69,side);
    const x=side*.151-.056*lateral,z=stride.z*(s.exterior?1:s.forward??1)+.155*tuck;
    const lift=stride.lift;
    const {foot,normal}=suitBootFit(floorAt,x,z,side,tuck,lift);
    const knee=suitBend(hip,foot,[side*.127,0,-1],.414,.39);
    return {side,hip,knee,foot,normal,shoulder,elbow,glove};
  });
}
function suitTransforms(s){
  const remote=walkRemote(s),yaw=suitYaw(s);
  const e=s.exterior;
  const raised=s.greeting?.lift||0,sway=s.greeting?.sway||0;
  const key=[s.x,s.z,yaw,s.air,raised,sway,e?.strength,e?.beat,s.depot?.study,s.touchdown?.bend,...(remote?[]:[s.foot,s.stride,s.stepLength,s.pace,s.forward,s.strafe,still])].join();
  const prior=s.suitPose;
  if(prior&&prior.key===key&&prior.mesh===s.mesh)return prior;
  const {body,spin,offsets}=prior||{body:new Float32Array(9),spin:new Float32Array(108),offsets:new Float32Array(39)};
  const c=cos(yaw),d=sin(yaw);
  const base=walkFloor(s.mesh,s.x,s.z)+s.air;
  const rotate=p=>[p[0]*c-p[2]*d,p[1],p[2]*c+p[0]*d];
  const weight=suitWeight(s),a=cos(yaw+weight.angle),b=sin(yaw+weight.angle);
  const {tip,rise,back,lift}=weight;
  body.set([a,0,b,b*tip,rise,-a*tip,-b*rise,tip,a*rise]);
  offsets.set([s.x+c*weight.x-b*back,base+lift,s.z+d*weight.x+a*back]);
  function bone(i,p,up,span=1,side=[1,0,0]){
    const z=norm(cross(side,up)),x=cross(up,z),start=9*(i-1);
    spin.set(rotate(x),start);spin.set(rotate(mul(up,span)),start+3);spin.set(rotate(z),start+6);
    offsets.set(add([s.x,base,s.z],rotate(p)),i*3);
  }
  const link=(i,a,b,len)=>{
    const v=add(a,b,-1);
    bone(i,a,norm(v),hypot(...v)/len);
  };
  for(const {side,hip,knee,foot,normal,shoulder,elbow,glove} of walkPose(s,weight)){
    const k=side===1?7:1;
    link(k,shoulder,elbow,.287);
    link(k+1,elbow,glove,.264);
    const open=side>0?raised:0;
    const axis=norm(add(norm(add(elbow,glove,-1)),[side*.16*(1-open)-.51*sway*open,.43*(1-open),-.13]));
    const palm=[lerp(.244,-1,open),.55*side*(1-open),-.82*side*(1-open)];
    bone(k+2,glove,axis,1,palm);
    link(k+3,hip,knee,.414);
    link(k+4,knee,foot,.39);
    bone(k+5,foot,normal,1,[1,0,.072*side]);
  }
  const pose={body,spin,offsets,key,mesh:s.mesh,open:raised,ground:base-s.air};
  pose.visor=suitMount(pose,1.643,-.035);
  return s.suitPose=pose;
}
// Project the sole centers and short axes onto the ground. Keep this
// small patch of occlusion independent of sun and helmet light shadows.
function suitFootContact(pose){
  if(pose.contact)return pose.contact;
  const {offsets,spin,mesh}=pose;
  return pose.contact=[6,12].map(i=>{
    const j=3*i,k=9*(i-1);
    const x=offsets[j]-.115*spin[k+3]-.043*spin[k+6];
    const z=offsets[j+2]-.115*spin[k+5]-.043*spin[k+8];
    const y=offsets[j+1]-.115*spin[k+4]-.043*spin[k+7];
    const w=1-smooth((y-walkFloor(mesh,x,z)-.012)/.17);
    const scale=w/hypot(spin[k],spin[k+2]);
    return [x,z,spin[k]*scale,spin[k+2]*scale];
  });
}
function suitBootShade(boot,x,z){
  const dx=x-boot[0],dz=z-boot[1],r=dx*dx+dz*dz;
  if(r>.25)return 1;
  const a=boot[2],b=boot[3],side=dx*a+dz*b;
  return 1-(a*a+b*b)*(.51*exp(-r*24-52*side*side)+.13*exp(-r*12));
}
// A point attached to the rigid torso or helmet follows the same
// rotation in the hardware path, the software path and the lamp.
function suitMount({offsets,body},height,depth=0){
  return [0,1,2].map(i=>offsets[i]+body[i+3]*height+body[i+6]*depth);
}
// Transform each joint's unique vertices once. The software path can
// reuse this skin as long as the observer moves and the astronaut rests.
function suitVertices(s){
  const pose=suitTransforms(s);
  if(pose.skin)return pose.skin;
  const model=suitModel(),src=model.src;
  const out=s.suitSkin??=new Float32Array(src.length);
  const {body,spin,offsets}=pose;
  const patch=pose.open&&glovePatch(model,pose.open);
  const startHand=patch?patch.start:src.length,endHand=patch?patch.start+patch.data.length:0;
  for(let j=0;j<src.length;j+=12){
    const b=model.bones[j/12]-1,m=b?spin:body,start=b?(b-1)*9:0;
    const local=j>=startHand&&j<endHand?patch.data:src,k=local===src?j:j-startHand;
    const px=local[k],py=local[k+1],pz=local[k+2],nx=local[k+3],ny=local[k+4],nz=local[k+5];
    for(let l=0;l<3;l++){
      const a=start+l,x=m[a],y=m[a+3],z=m[a+6];
      out[j+l]=px*x+py*y+pz*z+offsets[3*b+l];
      out[j+3+l]=nx*x+ny*y+nz*z;
    }
    const r=1/sqrt(out[j+3]**2+out[j+4]**2+out[j+5]**2);
    for(let l=3;l<6;l++)out[j+l]*=r;
    for(let l=6;l<12;l++)out[j+l]=src[j+l];
  }
  return pose.skin=out;
}
// Expand only for near-plane clipping, including first-person boots.
function suitTriangles(s,lower=false){
  const pose=suitTransforms(s),id=lower?'legs':'all';
  if(pose[id])return pose[id];
  const model=suitModel(),src=suitVertices(s);
  const count=lower?model.lower:model.faces.length;
  if(!s.suitScratch||s.suitScratch.length<count*12)s.suitScratch=new Float32Array(count*12);
  const out=s.suitScratch.subarray(0,count*12);
  for(let i=0;i<count;i++){
    const j=model.faces[i]*12;
    for(let l=0;l<12;l++)out[i*12+l]=src[j+l];
  }
  return pose[id]=out;
}
function walkBoots(s){return suitTriangles(s,true)}
function walkExplorer(s){return suitTriangles(s)}

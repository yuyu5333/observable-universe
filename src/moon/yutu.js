'use strict';
// Original interpretive model. The six samples in roverPose give the
// contact points. +Z faces forward and Y is height above the track.
function yutuBody(kit,model){
  const {X,Y,Z,box,tube,strut,face,al,ink,joint,shell,vtx}=kit;
  const brass=[201,148,68,1],seal=[38,44,51,0],trim=[129,142,154,1];
  const silver=[197,202,209,12],gold=[224,152,59,12],ivory=[218,219,216,1];
  const cells=[22,39,78,3],lens=[14,35,47,6];
  const unit=(x,y,z,w,h,d,m)=>box([x,y,z],[w,h,d],m);
  const post=(x,y,z,h,r,m,n=12)=>tube([x,y,z],[x,y+h,z],r,m,r,n);
  const axle=(x,y,z,w,r,m,n=12)=>tube([x,y,z],[x+w,y,z],r,m,r,n);
  // Thermal blankets, instrument bays and edge rails. Separate surfaces
  // have physical thickness so the frame never competes with a cover.
  unit(0,.49,0,.879,.265,1.264,seal);
  unit(0,.575,0,.945,.312,1.322,gold);
  unit(0,.712,0,.992,.092,1.355,silver);
  unit(0,.768,0,1.014,.022,1.376,trim);
  unit(0,.792,0,.986,.028,1.35,ivory);
  unit(0,.355,0,.765,.05,1.19,trim);
  for(const end of [-1,1]){
    const z=end*.692;
    unit(0,.544,z,.989,.287,.057,silver);
    unit(0,.405,z,.985,.02,.075,brass);
    unit(0,.691,z,.997,.018,.071,trim);
    unit(0,.539,z+.037*end,.302,.22,.028,gold);
    unit(0,.54,z+.053*end,.216,.139,.008,seal);
    for(let i=-2;i<=2;i++)unit(0,.54+i*.024,z+.059*end,.201,.009,.006,al);
    for(const side of [-1,1]){
      const x=.333*side;
      unit(x,.556,z+.035*end,.231,.188,.033,trim);
      unit(x,.556,z+.053*end,.203,.163,.01,ink);
      const ring=(h,length,r,paint)=>{
        const tip=d=>[x,.556,z+end*d];
        tube(tip(h),tip(h+length),r,paint,r,12);
      };
      ring(.056,.042,.069,seal);ring(.098,.014,.063,al);
      ring(.112,.009,.051,ink);ring(.121,.003,.037,lens);
      unit(x,.441,z+.043*end,.12,.015,.01,brass);
    }
  }
  // A low radiator, electronics enclosures and two independently framed wings.
  unit(-.022,.811,-.086,.398,.013,.425,seal);
  for(let j=-5;j<=5;j++)unit(.035*j-.022,.829,-.086,.014,.023,.393,trim);
  for(const side of [-1,1]){
    const x=side*.38;
    unit(x,.612,0,.174,.084,1.339,brass);
    unit(.464*side,.536,0,.052,.198,1.3,gold);
    for(const row of [-1,0,1])unit(.494*side,.525,row*.415,.018,.191,.341,silver);
    for(const z of [-.564,.025,.553])unit(.439*side,.816,z,.092,.018,.12,silver);
    unit(x,.83,.411,.111,.052,.141,seal);
    unit(x,.865,.411,.087,.018,.13,al);
    post(x,.871,.411,.097,.011,trim,8);
    const outward=norm([side,.137,0]),up=norm([-.137*side,1,0]);
    const origin=[.529*side,.783,0],u=mul(outward,side);
    const pt=(a,b,z)=>add(add(add(origin,outward,a),up,b),Z,z);
    const part=(a,b,z,w,t,d,m)=>box(pt(a,b,z),[w,t,d],m,[u,up,Z]);
    part(.455,0,0,.91,.031,1.162,brass);
    part(.455,.018,0,.881,.009,1.134,ink);
    // The struts meet their sockets underneath the active cells.
    for(const k of [-1,1]){
      const z=.425*k;
      unit(side*.506,.748,z,.108,.067,.104,trim);
      tube(pt(.016,.009,z-.064),pt(.016,.009,z+.064),.028,al,.028,8);
      unit(side*.507,.548,z*.7,.037,.057,.069,trim);
      strut([side*.512,.55,z*.7],pt(.59,-.04,z),.012,al);
      part(.59,-.026,z,.061,.028,.062,trim);
    }
    for(const r of [.232,.678]){
      face(pt(r,.025,0),mul(Z,1.108),mul(u,.423),cells,up);
      for(const z of [-.507,.507])part(r,-.023,z,.423,.022,.028,al);
    }
    part(.455,.025,0,.013,.009,1.14,brass);
    part(.455,.028,0,.851,.005,.012,trim);
    for(const j of [-1,0,1])yutuWheel(kit,model,side,j);
  }
  // Gimballed high-gain dish. Keep the support visible from below.
  unit(.206,.85,-.424,.178,.089,.235,gold);
  post(.206,.881,-.424,.091,.048,joint);
  axle(.104,.975,-.424,.205,.049,shell);
  const axis=norm([.37,.64,-.8]),root=[.206,.981,-.424];
  const pole=t=>add(root,axis,t);
  tube(pole(0),pole(.059),.05,trim,.096,18,true);
  tube(pole(.057),pole(.133),.093,shell,.245,30,true);
  tube(pole(.132),pole(.139),.247,al,.247,30,true);
  // craftKit.tube builds the outer skin of a frustum. Flip only the
  // inner reflector so its illuminated side faces the feed.
  const inside=vtx.length;
  tube(pole(.14),pole(.075),.247,ivory,.052,30,true);
  for(let k=inside;k<vtx.length;k+=12){
    for(let j=k+3;j<k+6;j++)vtx[j]=-vtx[j];
  }
  tube(pole(.059),pole(.095),.055,trim,.04,12);
  strut(pole(.084),pole(.241),.009,trim);
  tube(pole(.225),pole(.268),.023,brass,.018,10);
  // Draw this stationary mast in the shadow pass, but keep it out of the
  // first-person lens on the mast. The turntable remains visible below.
  post(-.18,.794,.44,.068,.099,silver);
  post(-.18,.861,.44,.029,.085,seal);
  post(-.18,.884,.44,.103,.064,gold);
  model.mast=vtx.length;
  post(-.18,.98,.44,.343,.041,shell);
  post(-.18,1.006,.44,.026,.052,trim);
  post(-.18,1.227,.44,.04,.053,brass);
  post(-.18,1.302,.44,.044,.071,joint);
  strut([-.225,.923,.44],[-.225,1.312,.44],.009,seal);
  unit(-.18,1.337,.453,.342,.06,.156,al);
  unit(-.18,1.422,.45,.437,.162,.178,gold);
  unit(-.18,1.425,.546,.414,.152,.026,seal);
  unit(-.18,1.514,.456,.478,.024,.227,silver);
  for(const x of [-.303,-.057]){
    const barrel=(z,d,r,m)=>tube([x,1.435,z],[x,1.435,z+d],r,m,r,16);
    barrel(.552,.048,.072,al);barrel(.596,.053,.068,seal);
    barrel(.644,.013,.064,brass);barrel(.656,.008,.057,ink);
    barrel(.663,.003,.042,lens);
  }
}
function yutuWheel(kit,model,side,j){
  const {vtx,X,tube,strut,joint,al,shell}=kit;
  const web=[87,95,106,13],edge=[156,164,169,1],hub=[51,57,69,1];
  const wheel=[.62*side,.182,j*.604];
  const axis=t=>add(wheel,X,t*side);
  const spoke=(t,i,r)=>add(axis(t),[0,cos(TAU*i),sin(TAU*i)],r);
  // Suspension belongs to the chassis. The rotating group starts at
  // the hub, and each wheel retains an independent contact height.
  const link=vtx.length,pivot=[.484*side,.454,j*.344];
  strut(pivot,axis(-.09),.034,shell);
  strut([pivot[0],.414,pivot[2]-.107],axis(-.101),.014,joint);
  tube(axis(-.126),axis(-.036),.047,joint,.047,10);
  const start=vtx.length;
  tube(axis(-.075),axis(.075),.173,web,.173,24,true);
  for(const sign of [-1,1]){
    tube(axis(sign*.082),axis(sign*.069),.176,edge,.176,24,true);
    tube(axis(sign*.082),axis(sign*.081),.177,al,.152,24,true);
  }
  for(let i=0;i<8;i++)strut(spoke(.042,i/8,.049),spoke(.069,i/8,.158),.009,edge);
  tube(axis(-.067),axis(.06),.062,hub,.062,12);
  tube(axis(.058),axis(.079),.053,al,.053,12);
  tube(axis(.078),axis(.09),.031,joint,.031,10);
  for(let i=0;i<16;i++)strut(spoke(-.076,i/16,.175),spoke(.076,i/16,.175),.007,edge);
  model.wheels.push({link,start,end:vtx.length,wheel});
}
// 0 belongs to static scenery. 1 follows the chassis, 2–7 the spinning
// wheels and 8–13 the lower suspension joints at the same contact points.
function yutuModel(r){
  if(r.model)return r.model;
  const kit=craftKit(),model={wheels:[]};
  yutuBody(kit,model);
  model.src=new Float32Array(kit.vtx);
  const bones=model.bones=new Uint8Array(kit.vtx.length/12).fill(1);
  model.wheels.forEach(({link,start,end},i)=>{
    bones.fill(i+2,start/12,end/12);
    for(let j=link;j<start;j+=12)if(kit.vtx[j+1]<.3)bones[j/12]=i+8;
  });
  return r.model=model;
}
// The terrain shadow map uses a bias of a few centimeters. Recover
// the small contact patch it misses at each tire, including on turns.
// Match the footprint in the software and WebGL ground shaders.
function yutuFootprint(s){
  const r=s.rover;
  return !s.wild&&r?[r.x,r.z,cos(r.heading),sin(r.heading)]:null;
}
function yutuContact(p,x,z){
  if(!p)return 1;
  const u=x-p[0],v=z-p[1];
  if(max(abs(u),abs(v))>1.3)return 1;
  const side=abs(u*p[2]+v*p[3]),row=abs(v*p[2]-u*p[3]);
  const dx=max(0,abs(side-.62)-.05),dz=min(row,abs(row-.604));
  const edge=clamp(1-126*dx*dx-49*dz*dz);
  return 1-.92*edge*edge;
}
// The ride is simulated and accelerated. Integrate the path of each
// contact point, including a turn about the center at zero throttle.
function yutuRoll(s,x,z,turn,dt){
  const r=s.rover,mid=r.heading-turn*.5;
  const along=(r.x-x)*sin(mid)-(r.z-z)*cos(mid);
  const spacing=TAU*.182/16;
  const n=r.stamped;
  for(let i=0;i<6;i++){
    const side=i<3?-.62:.62,row=(i%3-1)*.604;
    // In the chassis axes +X points left and +Z forward. The end
    // axles pivot. The middle wheels stay parallel to the chassis.
    const dx=-row*turn,dz=along+side*turn;
    const steer=row?clamp(Math.atan2(dx*(dz<0?-1:1),abs(dz)),-.81,.81):0;
    const a=r.steer[i]+=clamp(steer-r.steer[i],-4.6*dt,4.6*dt);
    const path=dx*sin(a)+dz*cos(a);
    r.spin[i]+=path/.182;
    // On a straight all three wheels on a side share one rut.
    // Add the outer and inner marks as the paths separate in a turn.
    if(row&&abs(turn)*2.6<abs(along))continue;
    const distance=abs(path),lo=r.imprint[i];
    if(!distance)continue;
    for(let mark=spacing-lo;mark<=distance;mark+=spacing){
      const k=mark/distance,h=r.heading-(1-k)*turn;
      const slot=r.stamped++%yutuStampLimit;
      r.track[slot]={
        x:lerp(x,r.x,k)-side*cos(h)+row*sin(h),
        z:lerp(z,r.z,k)-side*sin(h)-row*cos(h),
        heading:h-a
      };
    }
    r.imprint[i]=(lo+distance)%spacing;
  }
  if(r.stamped!==n)s.printVersion=(s.printVersion||0)+1;
}
// Two six-vertex treads per rib, each vertex has 12 floats. The
// renderer can catch up after a skipped frame using the same ranges.
const yutuStampLimit=1800,yutuStampFloats=144;
function yutuRanges(old,count,write){
  if(count<=old)return;
  if(count-old>=yutuStampLimit){write(0,yutuStampLimit);return}
  const first=old%yutuStampLimit,end=first+(count-old);
  write(first,min(end,yutuStampLimit));
  if(end>yutuStampLimit)write(0,end-yutuStampLimit);
}
function yutuTreads(s){
  const r=s.rover;
  if(!r?.stamped||s.wild)return null;
  const {track,stamped}=r;
  const tape=r.treads??={};
  if(tape.mesh!==s.mesh){tape.mesh=s.mesh;tape.count=0}
  if(tape.count===stamped)return tape;
  if(!tape.buffer||tape.buffer.length<track.length*yutuStampFloats){
    const capacity=min(yutuStampLimit,max(128,2**Math.ceil(Math.log2(track.length))));
    tape.buffer=new Float32Array(yutuStampFloats*capacity);tape.count=0;
  }
  yutuRanges(tape.count,stamped,(a,b)=>{
    const tread=walkTreadWriter(s,tape.buffer,a*yutuStampFloats);
    for(let i=a;i<b;i++){
      const {x,z,heading}=track[i];
      tread(x,z,heading,.154,.03,73);
      tread(x,z,heading,.147,.009,184,.019);
    }
  });
  tape.data=tape.buffer.subarray(0,track.length*yutuStampFloats);
  tape.count=stamped;
  return tape;
}
function yutuTransforms(s){
  const r=s.rover,t=yutuModel(r);
  let pose=t.pose;
  if(pose&&pose.revision===r.revision&&pose.mesh===s.mesh)return pose;
  pose??=t.pose={body:new Float32Array(9),spin:new Float32Array(108),offsets:new Float32Array(39)};
  const {body,spin,offsets}=pose;
  const {feet,origin,X,Y,Z}=roverPose(s);
  body.set(X);body.set(Y,3);body.set(Z,6);
  offsets.set(origin);
  // Bones 2–7 follow the full wheel rotation. Bones 8–13 follow the
  // steerable hubs without spinning their suspension links.
  for(let i=0;i<6;i++){
    const c=cos(r.spin[i]),d=sin(r.spin[i]),a=cos(r.steer[i]),b=sin(r.steer[i]);
    const [x,y,z]=t.wheels[i].wheel,j=9*i;
    for(let k=0;k<3;k++){
      const axle=a*X[k]-b*Z[k],path=b*X[k]+a*Z[k];
      spin[j+k]=spin[54+j+k]=axle;
      spin[54+j+3+k]=Y[k];spin[54+j+6+k]=path;
      spin[j+3+k]=Y[k]*c+path*d;spin[j+6+k]=path*c-Y[k]*d;
      const p=feet[i][k]-axle*x;
      offsets[3*(i+1)+k]=p-spin[j+3+k]*y-spin[j+6+k]*z;
      offsets[3*(i+7)+k]=p-Y[k]*y-path*z;
    }
  }
  pose.revision=r.revision;pose.mesh=s.mesh;
  return pose;
}

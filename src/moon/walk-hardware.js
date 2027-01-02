'use strict';
// Interpretive reconstructions in local meters. Only the central lander is
// placed at survey coordinates. Secondary hardware is positioned for study.
function walkHardware(s,includeRover=true){
  if(s.planet)return expeditionHardware(s);
  if(s.index===3)return blueGhostHardware(s);
  const kit=craftKit();
  const {vtx,X,Y,Z,al,ink,rim,shell,white,joint,foil,dark,box,tube,strut,collar,face,dish}=kit;
  const brass=[226,156,65,2],blanket=[238,176,81,2],black=[39,40,44,2];
  const floorAt=(x,z)=>walkFloor(s.mesh,x,z);
  const apollo=s.index===0,sample=s.index===2;
  const deck=apollo?2.98:sample?2.02:1.67;
  const base=apollo?1.13:sample?.86:.69;
  const radius=apollo?2.03:sample?1.37:1.18;
  tube([0,base-.83*base,0],[0,base+.26,0],radius*.345,joint,radius*.17,24,true);
  tube([0,base*.17,0],[0,base*.21,0],radius*.355,ink);
  const side=2*radius*Math.tan(PI/8);
  for(let i=0;i<8;i++){
    const a=i*PI/4,p=[cos(a),0,sin(a)],q=cross(Y,p);
    const loc=(x,y,z)=>add(add([0,y,0],q,x),p,z);
    const frame=[q,Y,p];
    const m=apollo?i%2?brass:black:blanket;
    box(loc(0,(base+deck)/2,radius/2),[side,deck-base,radius],m,frame);
    const top=loc(0,deck,radius+.01),bottom=loc(0,base,radius+.01);
    for(const h of [top,bottom])strut(add(h,q,-side*.5),add(h,q,side*.5),.033,rim);
    for(const x of [-.47,.47])strut(add(top,q,x*side),add(bottom,q,x*side),.022,al);
    for(const y of [.14,.83])box(loc(0,lerp(base,deck,y),radius+.012),[side,.026,.016],joint,frame);
    if(i%2===0){
      box(loc(0,lerp(base,deck,.54),radius+.05),[side*.66,.42,.12],apollo?black:shell,frame);
      for(let j=-2;j<=2;j++)box(loc(0,lerp(base,deck,.54)+j*.056,radius+.125),[side*.52,.024,.031],joint,frame);
    }
    if(i%2!==(apollo?0:1))continue;
    const reach=apollo?4.12:2.26,padR=apollo?.48:.26;
    const foot=mul(p,reach);
    foot[1]=floorAt(foot[0],foot[2]);
    const ankle=add(foot,Y,.16),knee=loc(0,deck-.26,radius+.065);
    tube(foot,add(foot,Y,.08),padR,brass,padR*.87,18);
    tube(add(foot,Y,.08),ankle,padR*.87,blanket,padR*.43,18);
    tube(ankle,knee,apollo?.131:.076,al);
    collar(ankle,knee,apollo?.168:.109,brass,.62,.59);
    for(const t of [.15,.29,.81,.9])collar(ankle,knee,apollo?.18:.115,dark,t,.025);
    for(const sign of [-1,1]){
      const hip=loc(sign*side*.65,base+.22,radius-.12);
      const elbow=add(ankle,add(knee,ankle,-1),.27);
      strut(hip,elbow,apollo?.086:.044,brass);
      strut(hip,knee,.04,al);
      strut(loc(sign*side*.38,deck-.19,radius),loc(0,base+.14,radius+.015),.025,rim);
    }
  }
  tube([0,deck-.08,0],[0,deck+.03,0],radius*1.039,rim,radius*1.04,8);
  if(apollo)walkEagle(s,kit,deck,brass);
  else{
    const cobalt=[29,46,105,3];
    // Hinges run across the wing root. Face the cells upward and outward.
    for(const sign of [-1,1]){
      const u=norm([0,.64,-.77]),v=cross(X,u);
      const w=sample?2.72:2.16,h=sample?1.68:1.44;
      const jointP=[sign*(radius+.29),deck+.36,-.07];
      tube([sign*(radius-.32),deck,0],jointP,.086,al);
      for(let j=0;j<2;j++){
        const c=add(jointP,X,sign*(w*(.25+j*.5)+.032*j));
        box(c,[w*.5,h,.045],rim,[X,u,v]);
        face(add(c,v,-.024),mul(X,w*.5-.052),mul(u,h-.054),foil,mul(v,-1));
        for(const row of [-1,1])
          face(add(add(c,v,.024),u,row*h*.25),mul(X,w*.5-.052),mul(u,h*.5-.038),cobalt,v);
        for(const e of [-1,0,1])strut(add(add(c,u,h*.5*e),X,-w*.25),add(add(c,u,h*.5*e),X,w*.25),.014,al);
      }
    }
    if(sample){
      tube([0,deck,0],[0,deck+1.55,0],1.05,blanket,.9,8);
      tube([0,deck+1.55,0],[0,deck+1.88,0],.97,foil,.54,16);
      tube([0,deck+1.88,0],[0,deck+2.04,0],.56,dark,.56,16);
      for(let i=0;i<4;i++){
        const a=PI*i/2;
        box([.91*cos(a),deck+.79,.91*sin(a)],[.52,1.31,.55],i%2?white:brass);
      }
      const end=[2.75,floorAt(2.75,2.32)+.17,2.32];
      walkSampler(kit,[[.82,deck,1],[1.78,deck+.14,2.14],[2.68,.73,2.83],end]);
      tube([-1.02,.02,1.09],[-1.02,2.72,1.09],.054,al);
      for(const y of [1,1.22,2.36])box([-1.02,y,1.09],[.31,.13,.3],white);
    }else{
      box([0,deck+.12,-.08],[1.39,.21,1.45],foil);
      box([0,deck+.38,-.08],[1.31,.39,1.28],blanket);
      for(const sign of [-1,1]){
        const start=[sign*.51,deck-.11,1.17],end=[sign*.51,floorAt(sign*.51,3.44)+.042,3.44];
        const v=norm(add(end,start,-1)),up=cross(v,X);
        box(mul(add(start,end),.5),[.37,.054,hypot(...add(end,start,-1))],joint,[X,up,v]);
        for(let i=0;i<=20;i++)strut(add(add(start,add(end,start,-1),i/20),X,-.18),
          add(add(start,add(end,start,-1),i/20),X,.18),.012,al);
        tube([sign*.7,deck+.26,-.43],[sign*.85,deck+1.18,-.38],.032,shell);
      }
    }
    const y=sample?deck+1.04:deck+.93;
    const post=sample?[-.72,y,1.386]:[-.83,y,.52];
    const mount=[post[0],deck,sample?1.06:post[2]];
    strut(mount,post,.05,al);
    strut(add(mount,X,.248),add(post,Y,-.13),.018,joint);
    tube(add(post,Y,-.055),add(post,Y,.04),.092,foil);
    dish(post,[-.45,.63,.56],sample?.48:.39);
    for(const d of [-1,1]){
      const e=sample?[.871,deck+.79,d*.964]:[.73,deck+.79,d*.58];
      strut([e[0],deck,e[2]],e,.037,shell);
      box(e,[.24,.21,.24],white);
      tube(add(e,Z,.13*d),add(e,Z,.18*d),.082,ink);
    }
    walkInstrumentRack(kit,deck,sample);
    if(includeRover)for(const k of walkVehicle(s))vtx.push(k);
  }
  return new Float32Array(vtx);
}
function walkEagle(s,kit,deck,brass){
  const {X,Y,Z,box,tube,face,strut,dish,white,al,joint,ink,rim,foil,glass,vertex}=kit;
  const hull=[170,178,163,1],shadow=[49,48,51,2];
  const drum=(y,z,r,h,m)=>tube([0,y,z],[0,y,z+h],r,m,r,12);
  // Offset equipment bay, cylindrical cabin and faceted forward hatch.
  box([0,deck+.95,-.86],[2.84,1.8,1.43],hull);
  box([0,deck+1.04,-1.64],[2.68,1.61,.2],foil);
  drum(4.35,-.65,1.32,1.51,hull);
  drum(4.35,.86,1.29,.73,joint);
  drum(4.35,1.59,1.253,.06,hull);
  for(const sign of [-1,1]){
    const x=sign*1.43;
    tube([x,3.28,-.15],[x,4.53,-.15],.41,shadow,.46,9);
    tube([x,4.53,-.15],[x,4.84,-.15],.46,hull,.2,9);
    box([sign*1.21,3.59,.54],[.68,.82,1.28],shadow);
    box([sign*.68,4.02,1.6],[.48,.67,.21],joint);
    for(const t of [-1,1]){
      const c=[sign*1.77,4.39,t*.94];
      strut([sign*.96,4.67,t*.63],c,.094,hull);
      box(c,[.32,.34,.33],foil);
      for(const d of [mul(X,sign),Y,mul(Y,-1),mul(Z,t)]){
        tube(add(c,d,.15),add(c,d,.45),.054,joint,.154,10,true);
        tube(add(c,d,.41),add(c,d,.43),.146,ink);
      }
    }
    for(const j of [0,1]){
      const z=1.674+j*.012;
      const p=[[.18+.08*j,4.5+.076*j,z],[1.162-.114*j,4.5+.076*j,z],[.36,5.41-.12*j,z]];
      for(const a of p)vertex([a[0]*sign,a[1],a[2]],Z,0,0,j?glass:ink);
      if(!j)for(let i=0;i<3;i++){
        const q=p[(i+1)%3],r=p[i];
        strut([r[0]*sign,r[1],z],[q[0]*sign,q[1],z],.023,white);
      }
    }
    const foot=[sign*.26,walkFloor(s.mesh,0,4.12)+.58,4.09],top=[sign*.26,3.28,2.06];
    strut(foot,top,.039,al);
    if(sign>0)for(let i=0;i<=9;i++){
      const left=add(foot,add(top,foot,-1),i/9);
      strut(left,add(left,X,-.52),.028,white);
    }
    strut([sign*.4,3.19,2.3],[sign*.4,3.98,2.2],.023,al);
    strut([sign*.4,3.98,2.2],[sign*.4,4.04,1.77],.023,al);
  }
  box([0,3.82,1.68],[.93,.93,.13],ink);
  box([0,3.82,1.77],[.79,.8,.06],hull);
  box([0,3.83,1.84],[.66,.69,.081],white);
  box([0,3.19,2.06],[1.07,.083,.73],rim);
  tube([0,5.28,0],[0,5.86,0],.69,hull,.72,12);
  tube([0,5.86,0],[0,6,0],.45,joint);
  for(const x of [-1.46,1.48]){
    strut([x*.72,4.9,-.97],[x,6.35,-.75],.026,rim);
    for(const sign of [-1,1])strut([x,6.31,-.75],[x+.39*sign,6.53,-.6*sign-.75],.014,white);
  }
  strut([.84,4.94,-.41],[1,5.95,-.41],.054,al);
  dish([1,5.95,-.41],[.4,.79,.32],.58);
  const p=s.spots[1],c=[p.x,walkFloor(s.mesh,p.x,p.z)+.32,p.z];
  const up=norm([-.4,.9165,0]),right=[up[1],-up[0],0];
  box(c,[.52,.076,.52],al,[right,up,Z]);
  for(let i=-4.5;i<5;i++)for(let j=-4.5;j<5;j++){
    const a=add(add(add(c,right,.047*i),Z,.047*j),up,.041);
    tube(a,add(a,up,.009),.02,ink,.019,8);
    tube(add(a,up,.009),add(a,up,.011),.0165,[173,200,211,11],.0156,8);
  }
  for(const x of [-1,1])for(const z of [-1,1]){
    const foot=[p.x+.36*x,0,p.z+.36*z];foot[1]=walkFloor(s.mesh,foot[0],foot[2]);
    strut(add(add(c,right,x*.2),Z,z*.2),foot,.018,rim);
    tube(foot,add(foot,Y,.014),.044,al);
    strut(add(add(c,right,.255*x),Z,.252*z),add(add(c,right,.255*x),Z,-.252*z),.013,rim);
  }
  for(const z of [-1,1]){
    const q=add(add(c,Z,z*.251),up,.036);
    strut(add(q,right,-.25),add(q,right,.25),.01,white);
  }
}
function walkMiniRover(s,kit){
  const {X,box,tube,strut,foil,gold,al,ink,dark,shell,glass,joint}=kit;
  const p=s.spots[1],scale=.31;
  const c=[p.x,walkFloor(s.mesh,p.x,p.z)+.54*scale,p.z];
  const at=(x,y,z)=>add(c,[x,y,z],scale);
  const unit=(x,y,z,w,h,d,m)=>box(at(x,y,z),mul([w,h,d],scale),m);
  unit(0,0,0,.96,.41,1.34,gold);
  unit(0,.22,0,1,.036,1.4,foil);
  for(const sign of [-1,1])for(const j of [-1,1]){
    const wheel=at(.62*sign,0,j*.604);
    wheel[1]=walkFloor(s.mesh,wheel[0],wheel[2])+.182*scale;
    const a=add(wheel,X,-.065*scale),b=add(wheel,X,.065*scale);
    tube(a,b,.182*scale,joint,.182*scale,18);
    tube(add(a,X,-.014*scale),add(b,X,.014*scale),.135*scale,ink,.135*scale,18);
    tube(add(a,X,-.028*scale),add(b,X,.028*scale),.077*scale,al,.077*scale,12);
    for(let i=0;i<16;i++){
      const radial=[0,cos(TAU*i/16),sin(TAU*i/16)];
      strut(add(a,radial,.18*scale),add(b,radial,.18*scale),.012*scale,al);
    }
    strut(at(.49*sign,-.05,.29*j),wheel,.038*scale,shell);
  }
  tube(at(-.18,.21,.44),at(-.18,.49,.44),.047*scale,shell);
  unit(-.18,.535,.45,.43,.176,.17,dark);
  for(const u of [-.292,-.068]){
    tube(at(u,.54,.52),at(u,.54,.637),.071*scale,al);
    tube(at(u,.54,.64),at(u,.54,.65),.055*scale,glass);
  }
}
// The chassis follows a plane fitted to six samples of the same triangular
// surface used by the observer. Each wheel has its own contact height.
function roverPose(s){
  const r=s.rover;
  const a=-cos(r.heading),b=-sin(r.heading),feet=[];
  let y=0,slopeX=0,slopeZ=0;
  for(const side of [-1,1])for(const row of [-1,0,1]){
    const x=r.x+side*.62*a-row*.604*b,z=r.z+side*.62*b+row*.604*a;
    const h=walkFloor(s.mesh,x,z);
    feet.push([x,h+.182,z]);y+=h;slopeX+=h*side;slopeZ+=h*row;
  }
  const origin=[r.x,y/6,r.z],X=norm([a,slopeX/(6*.62),b]);
  const Y=norm(cross([-b,slopeZ/(4*.604),a],X)),Z=cross(X,Y);
  const camera=add(add(add(origin,X,-.18),Y,1.435),Z,.55);
  return {feet,origin,X,Y,Z,camera};
}
function miniCamera(s){
  const p=s.spots[1],yaw=Math.atan2(-p.x,p.z),a=cos(yaw),b=sin(yaw);
  return [p.x+.217*b+.056*a,walkFloor(s.mesh,p.x,p.z)+.335,p.z-.217*a+.056*b];
}
function walkVehicle(s){
  if(s.sortie)return rotorTriangles(s);
  if(s.index===2){
    if(s.cameraModel?.mesh===s.mesh)return s.cameraModel.data;
    const kit=craftKit(),p=s.spots[1],yaw=Math.atan2(-p.x,p.z),a=cos(yaw),b=sin(yaw);
    walkMiniRover(s,kit);
    const data=new Float32Array(kit.vtx);
    for(let i=0;i<data.length;i+=12)for(let j=i;j<=i+3;j+=3){
      const cx=j===i?p.x:0,cz=j===i?p.z:0,x=data[j]-cx,z=data[j+2]-cz;
      data[j]=cx-x*a+z*b;data[j+2]=cz-x*b-z*a;
    }
    s.cameraModel={mesh:s.mesh,data};return data;
  }
  const r=s.rover;
  if(!r)return null;
  const t=yutuModel(r);
  if(t.rev===r.revision&&t.mesh===s.mesh)return t.dst;
  t.rev=r.revision;t.mesh=s.mesh;
  const {body,spin,offsets}=yutuTransforms(s);
  const {src,bones}=t,dst=t.dst??=src.slice();
  for(let i=0;i<src.length;i+=12){
    const id=bones[i/12],mat=id>1?spin:body,offset=id>1?(id-2)*9:0;
    for(let j=i;j<=i+3;j+=3){
      const x=src[j],y=src[j+1],z=src[j+2];
      for(let k=0;k<3;k++)dst[j+k]=mat[offset+k]*x+mat[offset+k+3]*y+mat[offset+k+6]*z+(i===j?offsets[3*(id-1)+k]:0);
    }
  }
  return dst;
}
// Coarse basalt-like fragments. Small-scale scatter is a seeded illustration.
// A coarse field of outcrops is visible at all distances. Smaller stones
// are generated in world-space tiles with a repeatable seed per site.
// Write triangles straight into the GPU format. Reuse the same small
// scratch space for every stone instead of building arrays per facet.
const stoneBounds=new WeakMap();
function walkStoneBuffer(sides){
  return {
    data:new Float32Array(sides*9*12),length:0,
    point:new Float64Array(15*8),bounds:[],
    finish(){
      const data=this.data.subarray(0,this.length);
      stoneBounds.set(data,Float32Array.from(this.bounds));
      return data;
    }
  };
}
function walkStone(s,kit,rand,x,z,w,local,rotation=0){
  const y=walkFloor(s.mesh,x,z),a=rand()*TAU+rotation,c=cos(a),d=sin(a);
  const h=w*(.27+rand()*.63),depth=.44+rand()*.53,shoulder=.45+.38*rand();
  const sides=w>.24?7:5,k=101+rand()*88;
  const lean=(rand()-.5)*.42,cut=(rand()-.5)*.31;
  const p=kit.point;
  if(kit.length+sides*9*12>kit.data.length){
    const grown=new Float32Array(max(kit.data.length*2,kit.length+sides*9*12));
    grown.set(kit.data);kit.data=grown;
  }
  let radius2=0;
  function point(i,u,v,t,top){
    const dx=w*u+t*lean*h,dz=w*v*depth;
    const px=x+dx*c-dz*d,pz=z+dz*c+dx*d;
    const floor=walkFloor(s.mesh,px,pz);
    const py=top?max(floor+.012*w,y+h*t):floor-.24*w;
    const ny=top?h*t*.64:-.19*w,scale=1/(hypot(px-x,ny,pz-z)||1);
    p[i]=px;p[i+1]=py;p[i+2]=pz;
    p[i+3]=(px-x)*scale;p[i+4]=ny*scale;p[i+5]=(pz-z)*scale;
    p[i+6]=local?max(0,py-floor+.024):0;p[i+7]=+top;
    // Cover both the raised shape and the lowered distant version.
    radius2=max(radius2,dx*dx+dz*dz+max((py-y)**2,(py-y-p[i+6])**2));
  }
  // Crown, then alternating base and rim positions.
  point(0,rand()*.32-.16,rand()*.29-.145,1,true);
  for(let j=0;j<sides;j++){
    const angle=(j+rand()*.36)*TAU/sides,r=.73+.31*rand();
    const u=cos(angle)*r,v=sin(angle)*r,l=shoulder+rand()*.14;
    point(8+16*j,u,v,0,false);
    point(16+16*j,u*l,v*l,.44+.37*rand()+cut*u,true);
  }
  const mix=.18+.68*rand(),out=kit.data;
  let off=kit.length;
  function vertex(i,nx,ny,nz){
    const dx=nx+p[i+3]*mix,dy=ny+p[i+4]*mix,dz=nz+p[i+5]*mix;
    const scale=1/(hypot(dx,dy,dz)||1),top=p[i+7];
    out[off++]=p[i];out[off++]=p[i+1];out[off++]=p[i+2];
    out[off++]=dx*scale;out[off++]=dy*scale;out[off++]=dz*scale;
    out[off++]=p[i+6];out[off++]=kit.fade||0;
    out[off++]=(top?k:k*.57)/255;out[off++]=k*(top?.975:.551)/255;
    out[off++]=k*(top?.956:.55)/255;out[off++]=7;
  }
  function tri(i,j,l){
    const u=p[j]-p[i],v=p[j+1]-p[i+1],w=p[j+2]-p[i+2];
    const a=p[l]-p[i],b=p[l+1]-p[i+1],c=p[l+2]-p[i+2];
    const x=v*c-w*b,y=w*a-u*c,z=u*b-v*a;
    const inv=1/(hypot(x,y,z)||1);
    vertex(i,x*inv,y*inv,z*inv);
    vertex(j,x*inv,y*inv,z*inv);
    vertex(l,x*inv,y*inv,z*inv);
  }
  for(let j=0;j<sides;j++){
    const i=8+16*j,next=8+16*((j+1)%sides);
    tri(i+8,0,next+8);tri(i,i+8,next+8);tri(i,next+8,next);
  }
  kit.length=off;
  kit.bounds.push(off/12,x,y,z,sqrt(radius2)+.001);
}
function walkRocks(s){
  if(s.planet)return fieldOutcrops(s);
  const kit=walkStoneBuffer(1080*7),rand=rng(492+s.index*71);
  for(let i=0;i<1080;i++){
    const a=rand()*TAU,r=i<330?4.3+121*rand()**1.43:45+453*sqrt(rand());
    const x=cos(a)*r,z=sin(a)*r;
    if(r<8&&abs(x)<4&&z>0||r<17&&abs(x+5.36)<1.2&&abs(z-12.93)<1.2)continue;
    const w=(.127+.53*rand()**2.3)*min(1,r*.045);
    walkStone(s,kit,rand,x,z,w,false);
  }
  return kit.finish();
}
function walkRockTile(s,i,j){
  if(s.world&&(s.wild||hypot(i+.5,j+.5)>22)){
    const kit=walkStoneBuffer(50*5);
    moonStones(s.world.origin,i,j,(x,z,w,seed)=>walkStone(s,kit,rng(seed^0xa37261fd),x,z,w,true));
    return kit.finish();
  }
  const seed=walkSeed(i+s.index*6127,j-3931)*4294967296;
  const rand=rng(seed),count=29+floor(rand()*36),kit=walkStoneBuffer(count*5);
  for(let n=0;n<count;n++){
    const x=20*(i+rand()),z=20*(j+rand());
    if(abs(x)<3.2&&z>0&&z<6.1)continue;
    walkStone(s,kit,rand,x,z,.024+.16*rand()**3.26,true);
  }
  return kit.finish();
}
function walkRockField(s){
  if(s.planet)return fieldGravel(s);
  const p=walkCenter(s),cx=floor(p.x/20),cz=floor(p.z/20),old=s.stones;
  const cache=old?.mesh===s.mesh?old:null;
  if(cache?.cx===cx&&cache.cz===cz)return cache.data;
  const tiles=new Map();
  let size=0;
  for(let j=cz-2;j<=cz+2;j++)for(let i=cx-2;i<=cx+2;i++){
    const k=i+','+j,tile=cache?.tiles.get(k)??walkRockTile(s,i,j);
    tiles.set(k,tile);size+=tile.length;
  }
  const data=new Float32Array(size),bounds=[];
  let offset=0;
  for(const tile of tiles.values()){
    const g=stoneBounds.get(tile);
    for(let k=0;k<g.length;k+=5)bounds.push(g[k]+offset/12,g[k+1],g[k+2],g[k+3],g[k+4]);
    data.set(tile,offset);offset+=tile.length;
  }
  stoneBounds.set(data,Float32Array.from(bounds));
  s.stones={mesh:s.mesh,tiles,cx,cz,data};
  return data;
}
function walkTreadWriter(s,out,cursor=0){
  return function tread(x,z,yaw,w,d,m,off=0){
    const a=cos(yaw),b=sin(yaw);
    function v(i,j){
      const u=x+i*w*a/2-(j*d/2+off)*b,t=z+i*w*b/2+(j*d/2+off)*a;
      const k=cursor;cursor+=12;
      out[k]=u;out[k+1]=walkFloor(s.mesh,u,t)+.007;out[k+2]=t;
      out[k+4]=1;out[k+6]=i;out[k+7]=j;
      out[k+8]=out[k+9]=out[k+10]=m/255;out[k+11]=8;
    }
    v(-1,-1);v(-1,1);v(1,1);v(-1,-1);v(1,1);v(1,-1);
  };
}
function walkTracks(s){
  const built=s.trackMesh??={},ramp=!s.wild&&s.index===1,last=s.prints.at(-1);
  if(built.data&&built.last===last&&built.mesh===s.mesh&&built.ramp===ramp)return built.data;
  const count=(ramp?108:0)+s.prints.length*18;
  if(!built.buffer||built.buffer.length<count*72){
    const capacity=count?max(128,2**Math.ceil(Math.log2(count))):0;
    built.buffer=new Float32Array(capacity*72);
  }
  const tread=walkTreadWriter(s,built.buffer);
  if(ramp)for(let i=0;i<54;i++){
    const t=i/53;
    const a=Math.atan2(2.65*6*t*(1-t),1.57),x=2.65*smooth(t),z=3.38+t*1.57;
    const axle=lerp(.51,.62,t);
    for(const sign of [-1,1])tread(x+axle*sign*cos(a),z-axle*sign*sin(a),-a,.15,.029,73);
  }
  for(const {x,z,yaw} of s.prints){
    for(let i=-4;i<=4;i++){
      const w=abs(i)===4?.113:i>1?.136:.164;
      tread(x,z,yaw,w,.029,73,i*.036);
      tread(x,z,yaw,w,.005,184,i*.036+.016);
    }
  }
  built.last=last;built.mesh=s.mesh;built.ramp=ramp;
  return built.data=built.buffer.subarray(0,count*72);
}

// Shadow caster for the first-person observer. The torso stays vertical
// while the legs articulate about the hips and knees. Never draw it over
// the visor. Its separation from the terrain follows the jump trajectory.
function walkSuit(s){
  if(walkRemote(s)||s.exterior)return walkExplorer(s);
  const yaw=moonGroundYaw(s);
  const {vtx,box,tube,Y,white}=craftKit(),c=cos(yaw),d=sin(yaw);
  const axis=[c,0,d],aft=[-d,0,c],base=walkFloor(s.mesh,s.x,s.z)+s.air;
  const at=(x,y,z)=>[s.x+x*c-z*d,base+y,s.z+x*d+z*c];
  const pack=(x,y,z,w,h,b)=>box(at(x,y,z),[w,h,b],white,[axis,Y,aft]);
  const limb=(a,b,r,q=r)=>tube(at(...a),at(...b),r,white,q,8);
  pack(0,1.16,.228,.51,.73,.28);
  pack(0,1.49,.22,.46,.16,.26);
  limb([0,.79,0],[0,1.36,0],.228,.286);
  limb([0,1.36,0],[0,1.46,0],.29,.19);
  limb([0,1.43,0],[0,1.55,0],.18,.225);
  limb([0,1.55,0],[0,1.73,0],.225,.21);
  limb([0,1.73,0],[0,1.81,0],.21,.12);
  limb([0,1.81,0],[0,1.84,0],.12,.04);
  for(const {hip,knee,foot,shoulder,elbow,glove} of walkPose(s)){
    limb(shoulder,elbow,.117,.09);limb(elbow,glove,.089,.073);
    limb(glove,add(glove,[0,0,-.12]),.081);
    limb(hip,knee,.137,.105);limb(knee,foot,.111,.099);
    pack(foot[0],foot[1]-.022,foot[2]-.06,.191,.162,.322);
  }
  return new Float32Array(vtx);
}

// Stylized joints, protective jackets, power lines and a scoop.
function walkSampler(kit,arm){
  const {X,Y,Z,al,joint,dark,shell,foil,gold,ink,rim,tube,collar,strut,box}=kit;
  for(let i=1;i<arm.length;i++){
    const a=arm[i-1],b=arm[i],v=norm(add(b,a,-1)),u=norm(cross(v,Z));
    const len=hypot(...add(a,b,-1));
    tube(a,b,.06,shell);
    for(const sign of [-1,1]){
      const branch=t=>add(add(a,v,t),u,sign*.065);
      strut(branch(.082),branch(len-.082),.013,sign>0?joint:rim);
    }
    for(const d of [.094,len*.41,len-.094])collar(a,b,.08,joint,d/len,.048/len);
    const axis=i===1?Z:X;
    const left=add(b,axis,-.123),right=add(b,axis,.123);
    tube(left,right,.108,joint);
    for(const side of [-1,1]){
      const e=add(b,axis,side*.123),f=add(b,axis,side*.144);
      tube(e,f,.095,foil);
      tube(f,add(f,axis,side*.014),.057,gold);
    }
  }
  const p=arm.at(-1);
  box(add(p,Y,-.056),[.293,.144,.362],al);
  box(add(p,Z,.184),[.22,.111,.023],dark);
  for(const side of [-1,1])box(add(p,X,.144*side),[.026,.194,.38],rim);
  for(let k=-2;k<=2;k++)box(add(add(add(p,Z,.179),Y,-.077),X,.046*k),[.019,.039,.078],ink);
}
function walkInstrumentRack(kit,deck,sample){
  const {X,Y,Z,al,joint,dark,shell,white,foil,ink,rim,glass,box,tube,strut}=kit;
  for(let j=0;j<8;j++){
    const a=j*PI/4,p=[cos(a),0,sin(a)],q=cross(Y,p),frame=[q,Y,p];
    const loc=(x,y,z)=>add(add([0,y,0],q,x),p,z);
    const r=sample?1.387:1.197;
    for(const sign of [-1,1]){
      strut(loc(.23*sign,deck-.63,r),loc(.352*sign,deck-.891,r+.05),.01,joint);
      strut(loc(.352*sign,deck-.891,r+.05),loc(.352*sign,deck-.32,r+.05),.01,al);
      for(const y of [deck-.19,deck-.78])box(loc(.358*sign,y,r+.04),[.071,.05,.048],rim,frame);
    }
    if(j%2===1){
      const t=loc(0,deck-.237,r);
      box(t,[.37,.183,.135],foil,frame);
      box(add(t,p,.072),[.279,.108,.016],ink,frame);
      for(const d of [-1,1]){
        const e=loc(.072*d,deck-.24,r+.082);
        tube(e,add(e,p,.046),.049,al);
        tube(add(e,p,.047),add(e,p,.049),.035,glass);
      }
    }
    if(!sample)continue;
    const low=loc(0,deck+.114,1.01),high=loc(0,deck+1.48,.904);
    strut(low,high,.021,rim);
    for(const y of [.098,1.515]){
      const u=loc(0,deck+y,y<1?1.015:.938);
      strut(add(u,q,-.416),add(u,q,.416),.024,al);
    }
    if(j%2===1){
      const t=loc(0,deck+1.16,.971);
      box(t,[.401,.315,.201],foil,frame);
      box(add(t,p,.102),[.346,.249,.021],dark,frame);
      for(let k=-2;k<=2;k++)box(add(add(t,p,.123),Y,k*.041),[.29,.016,.025],al,frame);
    }else{
      box(loc(0,deck+.84,1.187),[.418,.94,.022],shell,frame);
      for(const y of [.33,.48,1.24,1.38])box(loc(0,deck+y,1.197),[.48,.033,.023],joint,frame);
      box(loc(0,deck+.841,1.21),[.336,.23,.02],foil,frame);
      box(loc(0,deck+.85,1.225),[.284,.151,.014],white,frame);
    }
  }
  for(const sign of [-1,1]){
    const p=[sign*.92,deck+.04,.725];
    box(p,[.299,.12,.21],joint);
    strut(p,add(p,Y,.362),.022,rim);
    const q=add(p,Y,.35);
    box(q,[.18,.11,.16],foil);
    tube(add(q,Z,.083),add(q,Z,.147),.04,dark);
  }
}

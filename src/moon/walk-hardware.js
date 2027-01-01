'use strict';
// Interpretive reconstructions in local meters. Only the central lander is
// placed at survey coordinates. Secondary hardware is positioned for study.
function walkHardware(s,includeRover=true){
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
function walkRover(s,kit,template){
  const {X,Y,Z,box,tube,face,strut,dish,cells,rim,foil,gold,al,ink,dark,shell,glass,joint}=kit;
  const tiny=s.index===2,p=s.spots[1],scale=tiny?.31:1;
  const c=template?[0,.54,0]:[p.x,walkFloor(s.mesh,p.x,p.z)+.54*scale,p.z];
  const at=(x,y,z)=>add(c,[x,y,z],scale);
  const unit=(x,y,z,w,h,d,m)=>box(at(x,y,z),mul([w,h,d],scale),m);
  unit(0,0,0,.96,.41,1.34,gold);
  unit(0,.22,0,1,.036,1.4,foil);
  if(!tiny){
    for(const k of [-1,1]){
      unit(0,.165,.679*k,.98,.026,.032,al);
      unit(0,-.159,.679*k,.98,.032,.031,joint);
      unit(0,.013,.685*k,.35,.189,.052,foil);
      for(const side of [-1,1]){
        unit(.36*side,.047,.69*k,.146,.124,.072,dark);
        tube(at(.36*side,.047,.726*k),at(.36*side,.047,.764*k),.048,al);
        tube(at(.36*side,.047,.765*k),at(.36*side,.047,.769*k),.036,glass);
        strut(at(.45*side,-.14,.69*k),at(.208*side,.152,.69*k),.011,rim);
      }
    }
    for(let j=-4;j<=4;j++)unit(.05*j,.25,-.064,.021,.023,.376,joint);
    unit(.286,.28,.425,.24,.107,.132,shell);
    unit(.286,.303,.501,.194,.055,.022,ink);
    unit(-.37,.26,-.438,.133,.08,.32,gold);
  }
  for(const sign of [-1,1]){
    for(const j of tiny?[-1,1]:[-1,0,1]){
      const wheel=at(.62*sign,0,j*.604);
      wheel[1]=template?.182:walkFloor(s.mesh,wheel[0],wheel[2])+.182*scale;
      const start=kit.vtx.length;
      const a=add(wheel,X,-.065*scale),b=add(wheel,X,.065*scale);
      tube(a,b,.182*scale,joint,.182*scale,18);
      tube(add(a,X,-.014*scale),add(b,X,.014*scale),.135*scale,ink,.135*scale,18);
      tube(add(a,X,-.028*scale),add(b,X,.028*scale),.077*scale,al,.077*scale,12);
      for(let i=0;i<16;i++){
        const radial=[0,cos(TAU*i/16),sin(TAU*i/16)];
        strut(add(a,radial,.18*scale),add(b,radial,.18*scale),.012*scale,al);
      }
      if(template){
        template.wheels.push({start,end:kit.vtx.length,wheel});
        strut(at(.49*sign,-.05,.29*j),wheel,.038,shell);
        strut(at(.52*sign,-.071,.29*j-.14),wheel,.019,joint);
      }else strut(at(.49*sign,-.05,.29*j),wheel,.038*scale,shell);
    }
    if(tiny)continue;
    const q=at(.83*sign,.255,0),v=norm([-.22*sign,.98,0]),u=cross(v,Z);
    box(q,[.69,.029,1.23],rim,[u,v,Z]);
    face(add(q,v,.016),mul(u,.648),mul(Z,1.18),cells,v);
    strut(at(.44*sign,.18,.48),at(1.12*sign,.308,.48),.012,al);
  }
  if(!tiny)dish(at(.22,.32,-.39),[.32,.86,-.38],.252);
  if(template)template.mast=kit.vtx.length;
  const t=tiny?.49:.84;
  tube(at(-.18,.21,.44),at(-.18,t,.44),.047*scale,shell);
  if(!tiny){
    tube(at(-.18,.28,.44),at(-.18,.44,.44),.066,foil);
    tube(at(-.18,.69,.44),at(-.18,.78,.44),.062,joint);
    unit(-.18,.793,.455,.347,.068,.147,shell);
    unit(-.18,.972,.47,.465,.029,.215,foil);
  }
  unit(-.18,t+.045,.45,.43,.176,.17,dark);
  for(const u of [-.292,-.068]){
    tube(at(u,t+.05,.52),at(u,t+.05,.637),.071*scale,al);
    tube(at(u,t+.05,.64),at(u,t+.05,.65),.055*scale,glass);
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
  if(s.index===2){
    if(s.cameraModel?.mesh===s.mesh)return s.cameraModel.data;
    const kit=craftKit(),p=s.spots[1],yaw=Math.atan2(-p.x,p.z),a=cos(yaw),b=sin(yaw);
    walkRover(s,kit);
    const data=new Float32Array(kit.vtx);
    for(let i=0;i<data.length;i+=12)for(let j=i;j<=i+3;j+=3){
      const cx=j===i?p.x:0,cz=j===i?p.z:0,x=data[j]-cx,z=data[j+2]-cz;
      data[j]=cx-x*a+z*b;data[j+2]=cz-x*b-z*a;
    }
    s.cameraModel={mesh:s.mesh,data};return data;
  }
  const r=s.rover;
  if(!r)return null;
  if(!r.model){
    const kit=craftKit(),t=r.model={wheels:[]};
    walkRover(s,kit,t);
    t.src=new Float32Array(kit.vtx);t.dst=t.src.slice();
  }
  const t=r.model;
  if(t.rev===r.revision&&t.mesh===s.mesh)return t.dst;
  t.rev=r.revision;t.mesh=s.mesh;
  const {feet,origin,X,Y,Z}=roverPose(s);
  const c=cos(r.roll),d=sin(r.roll),{src,dst}=t;
  let wheel=0;
  for(let i=0;i<src.length;i+=12){
    if(i===t.wheels[wheel]?.end)wheel++;
    const part=t.wheels[wheel],mobile=part&&i>=part.start;
    const base=mobile?feet[wheel]:origin;
    for(let j=i;j<=i+3;j+=3){
      let x=src[j],y=src[j+1],z=src[j+2];
      if(mobile){
        if(j===i){x-=part.wheel[0];y-=part.wheel[1];z-=part.wheel[2]}
        const q=y*c-z*d;z=y*d+z*c;y=q;
      }
      for(let k=0;k<3;k++)dst[j+k]=(j===i?base[k]:0)+X[k]*x+Y[k]*y+Z[k]*z;
    }
  }
  return dst;
}
// Coarse basalt-like fragments. Small-scale scatter is a seeded illustration.
// A coarse field of outcrops is visible at all distances. Smaller stones
// are generated in world-space tiles with a repeatable seed per site.
function walkStone(s,kit,rand,x,z,w,local){
  const y=walkFloor(s.mesh,x,z),a=rand()*TAU,c=cos(a),d=sin(a);
  const h=w*(.27+rand()*.63),depth=.44+rand()*.53,shoulder=.45+.38*rand();
  const sides=w>.24?7:5,k=101+rand()*88,m=[k,k*.975,k*.956,7],rim=[],base=[];
  const lean=(rand()-.5)*.42,cut=(rand()-.5)*.31;
  function point(u,v,t,top){
    const dx=(w*u+t*lean*h),dz=w*v*depth;
    const p=x+dx*c-dz*d,q=z+dz*c+dx*d;
    const floor=walkFloor(s.mesh,p,q);
    const py=top?max(floor+.012*w,y+h*t):floor-.24*w;
    return {p:[p,py,q],n:norm([p-x,top?h*t*.64:-.19*w,q-z]),
      sink:local?max(0,py-floor+.024):0,tone:top?m:[k*.57,k*.551,k*.55,7]};
  }
  const crown=point(rand()*.32-.16,rand()*.29-.145,1,true);
  for(let j=0;j<sides;j++){
    const angle=(j+rand()*.36)*TAU/sides,r=.73+.31*rand();
    const u=cos(angle)*r,v=sin(angle)*r,l=shoulder+rand()*.14;
    base.push(point(u,v,0,false));
    rim.push(point(u*l,v*l,.44+.37*rand()+cut*u,true));
  }
  const mix=.18+.68*rand();
  function tri(a,b,c){
    const n=norm(cross(add(b.p,a.p,-1),add(c.p,a.p,-1)));
    for(const v of [a,b,c])kit.vertex(v.p,norm(add(n,v.n,mix)),v.sink,0,v.tone);
  }
  for(let j=0;j<sides;j++){
    const k=(j+1)%sides;
    tri(rim[j],crown,rim[k]);tri(base[j],rim[j],rim[k]);tri(base[j],rim[k],base[k]);
  }
}
function walkRocks(s){
  const kit=craftKit(),rand=rng(492+s.index*71);
  for(let i=0;i<1080;i++){
    const a=rand()*TAU,r=i<330?4.3+121*rand()**1.43:45+453*sqrt(rand());
    const x=cos(a)*r,z=sin(a)*r;
    if(r<8&&abs(x)<4&&z>0||r<17&&abs(x+5.36)<1.2&&abs(z-12.93)<1.2)continue;
    const w=(.127+.53*rand()**2.3)*min(1,r*.045);
    walkStone(s,kit,rand,x,z,w,false);
  }
  return new Float32Array(kit.vtx);
}
function walkRockTile(s,i,j){
  if(s.world&&(s.wild||hypot(i+.5,j+.5)>22)){
    const kit=craftKit();
    moonStones(s.world.origin,i,j,(x,z,w,seed)=>walkStone(s,kit,rng(seed^0xa37261fd),x,z,w,true));
    return new Float32Array(kit.vtx);
  }
  const seed=walkSeed(i+s.index*6127,j-3931)*4294967296;
  const kit=craftKit(),rand=rng(seed),count=29+floor(rand()*36);
  for(let n=0;n<count;n++){
    const x=20*(i+rand()),z=20*(j+rand());
    if(abs(x)<3.2&&z>0&&z<6.1)continue;
    walkStone(s,kit,rand,x,z,.024+.16*rand()**3.26,true);
  }
  return new Float32Array(kit.vtx);
}
function walkRockField(s){
  const p=walkCenter(s),cx=floor(p.x/20),cz=floor(p.z/20),old=s.stones;
  const cache=old?.mesh===s.mesh?old:null;
  if(cache?.cx===cx&&cache.cz===cz)return cache.data;
  const tiles=new Map();
  let size=0;
  for(let j=cz-2;j<=cz+2;j++)for(let i=cx-2;i<=cx+2;i++){
    const k=i+','+j,tile=cache?.tiles.get(k)??walkRockTile(s,i,j);
    tiles.set(k,tile);size+=tile.length;
  }
  const data=new Float32Array(size);
  let offset=0;
  for(const tile of tiles.values()){data.set(tile,offset);offset+=tile.length}
  s.stones={mesh:s.mesh,tiles,cx,cz,data};
  return data;
}
function walkTracks(s){
  const {vertex,vtx}=craftKit(),n=[0,1,0];
  const ink=[73,68,65,8],edge=[184,177,165,8];
  function tread(x,z,yaw,w,d,m,off=0){
    const a=cos(yaw),b=sin(yaw);
    function v(i,j){
      const u=x+i*w*a/2-(j*d/2+off)*b,t=z+i*w*b/2+(j*d/2+off)*a;
      vertex([u,walkFloor(s.mesh,u,t)+.007,t],n,i,j,m);
    }
    v(-1,-1);v(-1,1);v(1,1);v(-1,-1);v(1,1);v(1,-1);
  }
  if(!s.wild&&s.index===1)for(let i=0;i<54;i++){
    const t=i/53;
    const a=Math.atan2(2.65*6*t*(1-t),1.57),x=2.65*smooth(t),z=3.38+t*1.57;
    const axle=lerp(.51,.62,t);
    for(const sign of [-1,1])tread(x+axle*sign*cos(a),z-axle*sign*sin(a),-a,.15,.029,ink);
  }
  if(s.rover)for(const {x,z,heading:a} of s.rover.track){
    for(const sign of [-1,1]){
      const u=x+.62*sign*cos(a),v=z+.62*sign*sin(a);
      tread(u,v,a,.154,.051,ink);
      tread(u,v,a,.147,.009,edge,.034);
    }
  }
  for(const {x,z,yaw} of s.prints){
    for(let i=-4;i<=4;i++){
      const w=abs(i)===4?.113:i>1?.136:.164;
      tread(x,z,yaw,w,.029,ink,i*.036);
      tread(x,z,yaw,w,.005,edge,i*.036+.016);
    }
  }
  return new Float32Array(vtx);
}

// Use one skeleton for the shadow and the close-up first-person suit.
// Feet on opposite sides of a slope need separate ground samples.
function walkPose(s){
  const step=still?0:sin(s.distance*PI/.69)*min(1,s.pace*.65);
  const tuck=min(1,s.air),ground=walkFloor(s.mesh,s.x,s.z);
  return [-1,1].map(side=>{
    const phase=side*step*(s.forward??1),lateral=side*step*(s.strafe??0);
    const hip=[side*.134,.89,0],shoulder=[.26*side,1.322,.012];
    const elbow=[(.36+.25*tuck)*side,1.085,-.09-.122*phase];
    const glove=[(.39+.37*tuck)*side,.91+.15*tuck,-.225*phase-.22];
    const x=side*.164-.065*lateral,z=.26*phase+.17*tuck;
    const yaw=moonGroundYaw(s);
    const grade=walkFloor(s.mesh,s.x+x*cos(yaw)-z*sin(yaw),s.z+x*sin(yaw)+z*cos(yaw))-ground;
    const lift=still?0:.095*max(0,side*cos(s.distance*PI/.69))*min(1,s.pace*.65);
    const foot=[x,.115+.205*tuck+lift+grade*(1-tuck),z];
    const knee=[x*.59+side*.066,.476+.14*tuck+.45*(foot[1]-.115),.12*phase-.076-.26*tuck-lift];
    return {side,hip,knee,foot,shoulder,elbow,glove};
  });
}

// Only build the detailed lower suit when the visitor looks down.
function walkBoots(s){
  const yaw=moonGroundYaw(s);
  const key=[s.x,s.z,yaw,s.air,s.pace,s.distance,s.forward,s.strafe,still].join();
  if(s.gear?.key===key&&s.gear.mesh===s.mesh)return s.gear.data;
  const {vtx,box,tube,Y,joint,al,dark}=craftKit(),c=cos(yaw),d=sin(yaw);
  const x=[c,0,d],z=[-d,0,c],axes=[x,Y,z],base=walkFloor(s.mesh,s.x,s.z)+s.air;
  const at=p=>[s.x+p[0]*c-p[2]*d,base+p[1],s.z+p[0]*d+p[2]*c];
  const fabric=[224,219,211,10],seam=[178,176,174,10],dust=[119,113,108,10];
  const band=[171,48,33,10],sole=[61,57,56,10],pad=[131,132,131,10];
  const piece=(o,u,v,w,a,b,h,m)=>box(at(add(o,[u,v,w])),[a,b,h],m,axes);
  const link=(a,b,r,m,q=r,n=14,open=false)=>tube(at(a),at(b),r,m,q,n,open);
  function fold(a,b,r,q,n){
    const span=add(b,a,-1);
    let last=a,w=r;
    for(let i=1;i<=n;i++){
      const t=i/n,p=add(a,span,t),v=lerp(r,q,t)+(i%2?.008:-.005);
      link(last,p,w,i===n-1?seam:fabric,v,14,true);
      last=p;w=v;
    }
  }
  link([0,.769,.029],[0,.96,.022],.188,fabric,.212,20);
  link([0,.923,.022],[0,.986,.025],.223,seam,.229,20);
  piece([0,.945,-.205],0,0,0,.114,.066,.019,joint);
  // Carry the chest and its front pack beyond the lower edge, even in
  // the tall field of view of a phone. The lit side faces the astronaut.
  link([0,.969,.025],[0,1.278,.036],.224,fabric,.24,26);
  link([0,1.278,.036],[0,1.403,.04],.24,seam,.209,26);
  const chest=[0,1.287,-.17];
  piece(chest,0,0,0,.325,.162,.127,seam);
  piece(chest,0,.008,-.069,.276,.109,.015,fabric);
  for(const k of [-1,1]){
    piece(chest,.113*k,.005,-.08,.021,.086,.009,seam);
    piece(chest,.113*k,-.012,-.085,.024,.026,.007,joint);
    piece(chest,.113*k,-.012,-.089,.017,.017,.003,al);
  }
  piece(chest,0,.076,-.006,.344,.034,.138,fabric);
  piece(chest,0,.098,-.021,.268,.014,.088,dark);
  for(const side of [-1,1]){
    piece(chest,side*.147,.095,-.013,.016,.009,.068,joint);
    piece(chest,side*.147,.1,-.013,.009,.004,.06,al);
    const a=[side*.167,1.24,-.19],b=[side*.248,1.128,-.092];
    for(let j=0;j<13;j++){
      const point=f=>add(add(a,add(b,a,-1),f),[side*.015,-.021,-.049],sin(PI*f));
      link(point(j/13),point((j+1)/13),j%2?.021:.023,j%2?seam:fabric,j%2?.023:.021,9,true);
    }
  }
  for(let j=-2;j<=2;j++){
    const x=j*.047;
    piece(chest,x,.107,-.02,.039,.004,.063,joint);
    piece(chest,x,.112,-.017,.032,.006,.043,j===-2?band:seam);
    piece(chest,x,.116,-.025,.022,.003,.007,j===-2?fabric:dark);
  }
  for(const {side,hip,knee,foot,shoulder,elbow,glove} of walkPose(s)){
    fold(hip,knee,.137,.102,10);fold(knee,foot,.105,.086,9);
    const mid=add(knee,add(hip,knee,-1),.48),thigh=norm(add(hip,knee,-1));
    link(mid,add(mid,thigh,.047),.132,band,.134,18);
    link(add(knee,[0,-.07,-.023]),add(knee,[0,.019,-.03]),.099,pad,.113,18);
    link(add(knee,[0,.019,-.03]),add(knee,[0,.076,-.013]),.113,seam,.101,18);
    link(add(knee,[0,.006,-.03]),add(knee,[0,.013,-.03]),.114,dust,.115,18);
    link(add(mid,thigh,.061),add(mid,thigh,.068),.134,band,.133,18);
    // Rounded overshoe with a stepped rubber sole and two woven straps.
    const boot=(y,a,b,r,m,q=r)=>link(add(foot,[0,y,a]),add(foot,[0,y,b]),r,m,q,14);
    piece(foot,0,-.084,-.052,.188,.055,.306,sole);
    piece(foot,0,-.059,-.059,.193,.031,.297,dust);
    boot(-.018,.083,-.171,.091,dust,.099);
    boot(-.018,-.171,-.21,.099,pad,.079);
    boot(-.018,-.21,-.222,.079,dust,.018);
    boot(-.018,-.106,-.126,.102,sole);
    piece(foot,.06*side,.063,-.116,.029,.011,.035,al);
    link(add(foot,[0,-.034,0]),add(foot,[0,.113,0]),.099,dust,.107,14);
    link(add(foot,[0,.079,0]),add(foot,[0,.097,0]),.109,sole,.11,14);
    fold(shoulder,elbow,.113,.092,7);fold(elbow,glove,.09,.062,7);
    const axis=norm(add(glove,elbow,-1));
    link(add(glove,axis,-.046),glove,.077,joint,.075,14);
    link(add(glove,axis,-.028),add(glove,axis,-.012),.078,band,.078,14);
    const palm=add(glove,[side*.006,-.061,-.062]);
    link(glove,palm,.069,fabric,.062,16);
    const thumb=add(palm,[-side*.066,.04,-.026]);
    link(add(glove,[-side*.031,0,-.026]),thumb,.029,fabric,.022,10);
    link(thumb,add(thumb,[-side*.009,-.011,-.042]),.022,pad,.013,10);
    for(let j=0;j<4;j++){
      const a=add(palm,[side*(j-1.5)*.023,(j-1.5)*.013,-.002]);
      const b=add(a,[side*.005,-.024,-.046+.007*abs(j-2)]);
      const tip=add(b,[-side*.017,-.03,-.025]);
      link(a,b,.019,fabric,.017,10);link(b,tip,.017,pad,.014,10);
      link(tip,add(tip,[-side*.012,-.009,-.004]),.014,pad,.007,8);
    }
  }
  const data=new Float32Array(vtx);
  s.gear={key,mesh:s.mesh,data};return data;
}

// Shadow caster for the first-person observer. The torso stays vertical
// while the legs articulate about the hips and knees. Never draw it over
// the visor. Its separation from the terrain follows the jump trajectory.
function walkSuit(s){
  if(walkRemote(s))return walkExplorer(s);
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

// Visible only from the mobile camera. This is the virtual visitor,
// not a crew member of the uncrewed Chang’e missions.
function walkExplorer(s){
  const yaw=s.bootView.yaw,key=[s.x,s.z,yaw].join();
  if(s.explorer?.mesh===s.mesh&&s.explorer.key===key)return s.explorer.data;
  const {vtx,vertex,box,tube,ink,al,rim,white,joint,dark,shell}=craftKit();
  const fabric=[221,218,210,10],seam=[159,156,148,10],dust=[119,117,115,10];
  const stripe=[190,54,36,10],valve=[39,82,126,1],visor=[186,123,38,9];
  const c=cos(yaw),d=sin(yaw),base=walkFloor(s.mesh,s.x,s.z);
  const X=[c,0,d],Y=[0,1,0],Z=[-d,0,c],axes=[X,Y,Z];
  const at=(x,y,z)=>[s.x+x*c-z*d,base+y,s.z+x*d+z*c];
  const panel=(x,y,z,w,h,b,m)=>box(at(x,y,z),[w,h,b],m,axes);
  const limb=(a,b,r,m=fabric,q=r,n=12)=>tube(at(...a),at(...b),r,m,q,n);
  const line=(pts,r,m)=>{for(let j=1;j<pts.length;j++)limb(pts[j-1],pts[j],r,m,r,7)};
  function shellPart(x,y,z,w,h,b,m,left=-PI,right=PI,low=-PI/2,high=PI/2,segments=14,rows=9){
    const ring=[];
    for(let j=0;j<=rows;j++){
      const t=lerp(low,high,j/rows),prior=ring.slice();
      for(let i=0;i<=segments;i++){
        const a=lerp(left,right,i/segments),u=sin(a)*cos(t),v=sin(t),q=-cos(a)*cos(t);
        const n=norm(add(add(mul(X,u/w),Y,v/h),Z,q/b));
        ring[i]=[at(x+w*u,y+h*v,z+b*q),n,i/segments,j/rows,m];
        if(i&&j)for(const p of [prior[i-1],ring[i-1],ring[i],ring[i],prior[i],prior[i-1]])vertex(...p);
      }
    }
  }
  function sleeve(a,b,r,q,folds){
    let last=a,h=r;
    for(let j=1;j<=folds;j++){
      const t=j/folds,p=a.map((value,i)=>lerp(value,b[i],t));
      const size=lerp(r,q,t)+(j%2?.009:-.004);
      limb(last,p,h,j===folds?seam:fabric,size);
      last=p;h=size;
    }
  }
  panel(0,1.15,.237,.49,.66,.268,fabric);
  panel(0,1.478,.239,.49,.028,.274,joint);
  panel(0,1.565,.239,.46,.15,.258,fabric);
  panel(0,1.16,.372,.404,.543,.014,seam);
  panel(0,1.19,.383,.361,.429,.014,fabric);
  limb([-.153,1.59,.269],[-.167,1.94,.28],.005,al);
  shellPart(0,1.075,0,.264,.376,.207,fabric);
  limb([0,.87,0],[0,1.34,0],.225,fabric,.265);
  limb([0,.926,0],[0,.969,0],.247,seam);
  // Pressure collar, helmet, gasket and gold visor.
  limb([0,1.364,0],[0,1.456,0],.247,fabric,.202,20);
  limb([0,1.432,0],[0,1.494,0],.195,joint,.197,24);
  limb([0,1.462,0],[0,1.478,0],.204,rim,.204,24);
  shellPart(0,1.635,-.019,.218,.211,.227,fabric,-PI,PI,-PI/2,PI/2,24,14);
  shellPart(0,1.633,-.028,.225,.217,.23,dark,-1.26,1.26,-.77,.76,26,14);
  shellPart(0,1.633,-.031,.227,.22,.233,visor,-1.17,1.17,-.682,.67,26,14);
  shellPart(0,1.633,-.027,.231,.224,.258,shell,-1.26,1.26,.635,.76,26,2);
  panel(0,1.272,-.254,.342,.187,.124,fabric);
  panel(0,1.285,-.322,.303,.124,.017,dark);
  panel(0,1.301,-.333,.144,.05,.009,joint);
  for(let j=-3;j<=3;j++)panel(.035*j,1.251,-.335,.018,.013,.009,j<0?rim:shell);
  for(const k of [-1,1]){
    limb([k*.191,1.64,-.071],[k*.237,1.64,-.071],.065,seam);
    limb([k*.229,1.64,-.071],[k*.24,1.64,-.071],.041,shell);
    panel(.179*k,1.15,.379,.035,.64,.025,seam);
    panel(.18*k,1.405,.013,.061,.043,.476,fabric);
    panel(.176*k,1.344,-.226,.051,.151,.026,joint);
    const port=[.1*k,1.076,-.241];
    limb([.1*k,1.076,-.14],port,.05,joint);
    limb(port,[.1*k,1.076,-.27],.039,k===1?stripe:valve);
    line([[k*.1,1.074,-.27],[k*.129,1.01,-.298],[k*.21,.944,-.262],
      [k*.259,.928,-.121],[k*.244,.975,.176]],.018,seam);
    const shoulder=[k*.273,1.319,0],elbow=[k*.373,1.086,-.07],wrist=[k*.305,.952,-.29];
    shellPart(...shoulder,.121,.124,.127,fabric);
    sleeve(shoulder,elbow,.114,.091,8);
    const lerpArm=t=>shoulder.map((v,j)=>lerp(v,elbow[j],t));
    limb(lerpArm(.27),lerpArm(.41),.121,stripe,.117);
    sleeve(elbow,wrist,.094,.079,8);
    limb(wrist,[k*.295,.939,-.32],.075,joint);
    shellPart(k*.285,.926,-.349,.065,.069,.085,fabric);
    for(let j=0;j<4;j++){
      const u=k*(.248+.023*j);
      limb([u,.909,-.381],[u,.87,-.421+j*.006],.016,seam,.014,7);
    }
    limb([k*.248,.967,-.346],[k*.218,.94,-.403],.022,seam,.017,7);
    const foot=[k*.181,.123,.042*k],contact=at(...foot);
    const ground=walkFloor(s.mesh,contact[0],contact[2])-base;
    foot[1]+=ground;
    const knee=[k*.181,.493,-.064+.016*k],hip=[k*.134,.909,0];
    sleeve(hip,knee,.13,.106,10);
    sleeve(knee,foot,.104,.089,10);
    shellPart(knee[0],knee[1],knee[2]-.062,.097,.107,.062,seam);
    panel(k*.239,.716,-.021,.088,.191,.175,fabric);
    panel(k*.254,.791,-.021,.075,.046,.189,seam);
    panel(foot[0],ground+.059,foot[2]-.054,.199,.079,.322,dust);
    panel(foot[0],ground+.028,foot[2]-.054,.205,.033,.339,dark);
    shellPart(foot[0],ground+.098,foot[2]-.076,.103,.087,.151,seam);
    limb(foot,[foot[0],ground+.211,foot[2]],.106,seam,.101);
  }
  const data=new Float32Array(vtx);
  s.explorer={key,mesh:s.mesh,data};
  return data;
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

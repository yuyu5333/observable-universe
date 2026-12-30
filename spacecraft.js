'use strict';
// Original, schematic meshes. Axes, equipment and wing angles are for
// inspection, independent of the observed orbital elements. Build on demand.
function craftMesh(o){
  if(o.mesh)return o.mesh;
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],axes=[X,Y,Z],vtx=[];
  // RGB and surface finish. Panels use local coordinates for the cell grid.
  const shell=[229,232,240,1],al=[171,186,201,1],joint=[97,111,131,1],
    dark=[29,36,49,0],rim=[225,204,159,1],gold=[230,159,64,2],ink=[8,16,27,0],
    cells=[36,73,139,3],copper=[129,71,42,4],white=[245,243,230,5],blue=[64,114,170,1],
    amber=[216,90,37,1],glass=[29,69,89,6],foil=[205,207,210,2];
  function vertex(p,n,u,v,m){
    vtx.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m[0]/255,m[1]/255,m[2]/255,m[3]);
  }
  function face(c,x,y,m,n=norm(cross(x,y))){
    const a=add(add(c,x,-.5),y,-.5),b=add(a,x),d=add(a,y),e=add(b,y);
    vertex(a,n,0,0,m);vertex(b,n,1,0,m);vertex(e,n,1,1,m);
    vertex(e,n,1,1,m);vertex(d,n,0,1,m);vertex(a,n,0,0,m);
  }
  function box(c,d,m,basis=axes){
    const half=basis.map((v,i)=>mul(v,d[i]));
    for(let k=0;k<3;k++)for(const s of [-1,1])
      face(add(c,half[k],s/2),half[(k+1)%3],half[(k+2)%3],m,mul(basis[k],s));
  }
  function tube(a,b,r,m,end=r,n=16,open=false){
    const vec=add(b,a,-1),axis=norm(vec),u=norm(cross(axis,abs(axis[2])<.92?Z:Y)),v=cross(axis,u);
    const slope=(r-end)/hypot(...vec);
    const radial=j=>add(mul(u,cos(TAU*j/n)),v,sin(TAU*j/n));
    for(let i=0;i<n;i++){
      const l=radial(i),h=radial(i+1);
      const p=add(a,l,r),q=add(a,h,r),s=add(b,l,end),t=add(b,h,end);
      const z=norm(add(l,axis,slope)),w=norm(add(h,axis,slope));
      vertex(p,z,i/n,0,m);vertex(q,w,(i+1)/n,0,m);vertex(t,w,(i+1)/n,1,m);
      vertex(p,z,i/n,0,m);vertex(t,w,(i+1)/n,1,m);vertex(s,z,i/n,1,m);
      if(!open){
        const neg=mul(axis,-1);
        vertex(a,neg,.5,.5,m);vertex(q,neg,1,1,m);vertex(p,neg,0,1,m);
        vertex(b,axis,.5,.5,m);vertex(s,axis,1,1,m);vertex(t,axis,0,1,m);
      }
    }
  }
  const strut=(a,b,r,m=al)=>tube(a,b,r,m,r,5,true);
  function collar(a,b,r,m,at,length=.055){
    const axis=add(b,a,-1);
    tube(add(a,axis,at-length*.5),add(a,axis,at+length*.5),r,m,r,18,true);
  }
  function module(a,b,r,m=shell){
    const dir=norm(add(b,a,-1));
    tube(a,b,r,m,r,20);
    for(const t of [.08,.92])collar(a,b,r*1.035,joint,t,.065);
    for(const t of [.2,.78])collar(a,b,r*1.014,al,t,.025);
    for(const [p,s] of [[a,-1],[b,1]]){
      tube(p,add(p,dir,s*r*.32),r,al,r*.62);
      tube(add(p,dir,s*r*.32),add(p,dir,s*r*.47),r*.61,dark);
      tube(add(p,dir,s*r*.45),add(p,dir,s*r*.54),r*.48,rim);
    }
  }
  function wingFrame(angle){
    const x=[cos(angle),0,-sin(angle)];
    return [x,Y,cross(x,Y)];
  }
  function panel(c,w,h,angle=0,m=cells){
    const base=wingFrame(angle),[x,y,z]=base;
    const t=min(w,h)*.022;
    box(c,[w,h,2*t],m===copper?gold:rim,base);
    for(const sign of [-1,1])face(add(c,z,sign*t*1.05),mul(x,w-2*t),mul(y,h-2*t),m,mul(z,sign));
    for(const n of [-.5,.5])strut(add(add(c,x,w*n),y,-h/2),add(add(c,x,w*n),y,h/2),t*.7,rim);
  }
  function dish(p,v,r){
    const d=norm(v),q=add(p,d,.42*r);
    tube(p,q,.22*r,shell,r,22,true);
    tube(q,add(q,d,.048*r),r,al,r,22);
    const tip=add(q,d,.59*r);
    strut(q,tip,.042*r,joint);tube(tip,add(tip,d,.14*r),.082*r,gold);
  }
  function arm(points,r){
    for(let i=1;i<points.length;i++){
      strut(points[i-1],points[i],r,shell);
      const p=points[i],axis=norm(add(p,points[i-1],-1));
      tube(add(p,axis,-1.4*r),add(p,axis,1.4*r),r*1.65,joint,r*1.65,8);
    }
  }
  if(o.id==='iss'){
    // Integrated truss, eight twin blankets, rollout panels and radiator banks.
    box([0,0,0],[94,1.85,1.72],al);
    for(const s of [-1,1]){
      for(const j of [-1,1])strut([-47,1.45*s,1.28*j],[47,1.45*s,1.28*j],.17,shell);
      for(let i=-23;i<23;i++){
        const t=(i%2===0?1:-1);
        strut([2*i,t*1.45,s*1.28],[2*i+2,-t*1.45,s*1.28],.112,al);
        if(i%2===0)strut([2*i,s*1.45,-1.28],[2*i,s*1.45,1.28],.13,al);
      }
      box([s*11,0,0],[11.6,3.4,2.85],joint);
      for(let k=0;k<5;k++)box([s*(6.6+2.2*k),0,1.53],[2,3,.3],k===3?gold:al);
      tube([s*23,0,0],[s*25,0,0],2.15,foil);
      for(const i of [0,1]){
        const x=s*(32+15*i),angle=-.27+s*.06;
        box([x,0,0],[8.1,3.8,2.6],joint);
        for(const j of [-1,1]){
          box([x+2*j,0,1.7],[3.8,3.72,.9],white);
          strut([x,j*1.7,0],[x,j*38.4,0],.29,gold);
          box([x,j*4.45,0],[12.7,1.15,1.05],al,wingFrame(angle));
          box([x,j*38.52,0],[12.9,.34,.4],rim,wingFrame(angle));
          box([x,j*3.34,.2],[8.9,.65,1.57],foil);
          for(const h of [-1,1]){
            const a=3.4*h;
            panel([x+a*cos(angle),j*21.6,-a*sin(angle)],5.98,33.8,angle,copper);
          }
          if(i===1||s===j){
            const d=[cos(angle),0,-sin(angle)];
            panel(add([x,j*14.35,1.35],d,-s*1.6),5.95,18,.04+angle,cells);
            strut([x,j*4.2,1.1],[x-2*s,j*5.6,1.4],.23);
          }
        }
      }
      for(let i=0;i<3;i++){
        const x=s*(7.6+3.6*i);
        strut([x,0,0],[x,-15,-11],.135);
        const basis=[X,norm([0,.81,.586]),norm([0,-.586,.81])];
        for(let j=0;j<8;j++){
          const z=j*2.29+3.26;
          box([x,-z*.81,-.586*z],[3.35,2.12,.19],white,basis);
        }
      }
      // Hinged radiator sections share a pair of rails rooted in the truss.
      for(const j of [-1,1]){
        const x=s*25.3+1.72*j;
        strut([x,-.58,-.7],[x,-2.5,-1.88],.23,joint);
        box([x,-6.46,-1.88],[.17,8.47,.2],al);
      }
      for(let i=0;i<7;i++)box([s*25.3,-2.9-1.25*i,-2],[4.28,1.15,.25],white);
    }
    // Pressurized spine, laboratories and docking nodes.
    module([0,-6,-3],[0,2,-3],2.16);
    module([0,4,-3],[0,11,-3],2.15,foil);
    module([0,13,-3],[0,17.2,-3],2.22);
    module([-11.8,15,-3],[-3,15,-3],2.13);
    module([3,15,-3],[8.6,15,-3],2.04);
    module([0,-13,-3],[0,-8,-3],1.98,al);
    module([0,-24.7,-3],[0,-15,-3],2.08,foil);
    module([0,-34,-3],[0,-26.5,-3],1.87);
    module([-8.2,-5,-3],[-2.9,-5,-3],2.02);
    module([2.7,-7,-3],[10,-7,-3],1.82,al);
    // Cupola on the Earth-facing side of Tranquility. Set six windows
    // into the inclined facets, surrounding the round nadir window.
    const port=[-6.4,-5,-5.31];
    tube([-6.4,-5,-4.46],port,1.42,foil,1.47,18);
    tube(port,add(port,Z,-.81),1.42,shell,.72,6);
    for(let k=0;k<6;k++){
      const a=(k+.5)*PI/3,tangent=[-sin(a),cos(a),0],radial=[cos(a),sin(a),0];
      const slope=norm(add(mul(radial,-.61),Z,-.81));
      const n=cross(slope,tangent),center=add(add(port,radial,.935),Z,-.4);
      face(add(center,n,.016),mul(tangent,.82),mul(slope,.81),joint,n);
      face(add(center,n,.026),mul(tangent,.66),mul(slope,.64),glass,n);
    }
    tube(add(port,Z,-.81),add(port,Z,-.9),.55,joint,.55,18);
    tube(add(port,Z,-.9),add(port,Z,-.93),.46,glass,.46,18);
    module([0,-19,-.3],[0,-19,2.8],1.12);
    module([0,15.4,0],[0,15.4,2.8],1.28);
    tube([0,-19,-1.36],[0,-19,-.19],1.16,al);
    tube([0,15.4,-1.27],[0,15.4,.2],1.29,al);
    for(const s of [-1,1]){
      for(const y of [4.9,10.1,13.5,16.5]){
        strut([s*1.24,y,-1.32],[s*1.52,y,-1.01],.066,rim);
      }
      for(const [a,b] of [[4.9,10.1],[13.5,16.5]])
        strut([s*1.52,a,-1.01],[s*1.52,b,-1.01],.076,gold);
      strut([0,-31,-3],[s*12,-31,-3],.18);
      for(let i=0;i<3;i++)panel([s*(4+3.2*i),-31,-3],3.05,3.3,-.34,cells);
      dish([s*5,2.2,2.15],[s,.35,1],1.46);
      strut([s*5,0,0],[s*5,2.2,2.15],.13);
    }
    arm([[-8,1,1.4],[-9,4,5.1],[-16,10,5.7],[-12,16,2.2],[-10,16,.4]],.31);
    box([-14.7,15,-3],[4.4,4.5,2.3],joint);
    for(let i=0;i<3;i++)box([-16+1.3*i,15,-1.5],[1.14,4.1,1.1],i===1?gold:shell);
    tube([0,18.2,-3],[0,20.6,-3],1.6,al,.86);
    strut([0,-5.3,-1.4],[0,-5.3,1.3],.19);
    dish([0,-5.3,1.2],[0,-.5,1],1.38);
  }else if(o.id==='tiangong'){
    // Three main modules in a T, with the long flexible arrays on the labs.
    module([0,-5,0],[0,-.2,0],2.1,foil);
    module([0,-13.6,0],[0,-6.7,0],1.72);
    tube([0,-7.7,0],[0,-5.5,0],1.74,al,2.11);
    collar([0,-5,0],[0,0,0],2.2,blue,.54,.14);
    tube([0,-16.5,0],[0,-14.35,0],1.78,foil,1.18);
    box([0,1.2,0],[3.6,3.5,3.45],shell);
    for(const s of [-1,1]){
      module([s*3,1.3,0],[s*10.3,1.3,0],2.05);
      module([s*12.1,1.3,0],[s*16.5,1.3,0],1.49,foil);
      tube([s*17,1.3,0],[s*19.8,1.3,0],1.62,al,1.3);
      tube([s*19.8,1.3,0],[s*21,1.3,0],1.28,gold,.94);
      for(let k=0;k<5;k++){
        const x=s*(3.76+k*1.46);
        box([x,1.3,2],[1.22,2.35,.43],k===1||k===4?al:white);
        box([x,3.37,.1],[1.28,.35,1.95],k===3?gold:foil);
      }
      for(const j of [-1,1]){
        const x=18.58*s,a=.23*s-.25,base=wingFrame(a);
        strut([x,1.3,0],[x,1.3+26.5*j,0],.13,rim);
        box([x,1.3+3.55*j,0],[6.74,.72,.86],al,base);
        for(const side of [-1,1])
          panel(add([x,1.3+15.02*j,0],base[0],1.75*side),3.28,22.54,a,cells);
        box([x,1.3+26.37*j,0],[6.94,.31,.28],al,base);
      }
      strut([0,-11.6,0],[s*8.5,-11.6,0],.115,al);
      for(let j=0;j<3;j++)panel([s*(3.24+j*2.14),-11.6,0],2.07,3.38,.38,cells);
      collar([s*3,1.3,0],[s*10,1.3,0],2.1,blue,.22,.033);
      dish([s*.7,-3.1,2.1],[s,.6,1],.8);
    }
    arm([[0,-9,1.65],[1.6,-10,3.6],[5,-6,3.98],[8,-1.5,3.15],[7,1,2.7]],.19);
    tube([0,1.2,1.7],[0,1.2,2.55],1.14,joint);
    tube([0,1.2,2.55],[0,1.2,2.69],.89,ink);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      const lock=[.992*cos(a),1.2+.992*sin(a),2.56];
      tube(lock,add(lock,Z,.16),.103,al,.089,7);
    }
    for(let i=0;i<3;i++)box([0,-7.8-i*1.68,1.69],[1.35,1.26,.34],i?al:amber);
    tube([0,2.7,0],[0,4,0],1.2,joint);
    module([0,4.52,0],[0,6.9,0],1.05);
    tube([0,7.2,0],[0,9.5,0],1.25,foil,1.01);
    tube([0,9.5,0],[0,11.3,0],1.27,al,1.22);
    for(const s of [-1,1])panel([s*3.8,10.5,0],5.16,2.06,.11,cells);
  }else if(o.id==='hubble'){
    // Optical tube with external equipment bays, open door and HGA booms.
    const barrel=(a,b,r,m,t=r)=>tube([0,a,0],[0,b,0],r,m,t,42);
    barrel(-6.5,-6.05,1.34,joint,2.08);
    barrel(-6.05,-1.2,2.08,foil);
    barrel(-1.2,-.1,2.08,shell,1.62);
    barrel(-.11,5.29,1.61,foil);
    const ring=(a,b,r,m,t=r)=>tube([0,a,0],[0,b,0],r,m,t,42,true);
    ring(5.27,6.12,1.61,foil);
    for(let j=0;j<12;j++){
      const a=TAU*j/12,x=[cos(a),0,-sin(a)],z=cross(x,Y);
      const basis=[x,Y,z];
      box(add([0,-4.15,0],z,2.06),[1.02,3.55,.17],j%3===0?foil:al,basis);
      box(add([0,-4.15,0],z,2.162),[.92,3.34,.045],j%4===1?white:foil,basis);
      box(add([0,-1.78,0],z,2.09),[.95,1.04,.16],j%3===1?gold:shell,basis);
      strut(add([0,-.1,0],z,1.61),add([0,6,0],z,1.61),.024,al);
    }
    for(const y of [-5.95,-4.27,-2.28,-1.18,-.08,1.75,3.29,5.89]){
      const r=y<-1?2.23:1.65;
      ring(y-.012,y,r-.18,al,r);
      ring(y,y+.07,r,joint);
      ring(y+.07,y+.082,r,al,r-.18);
    }
    for(const s of [-1,1]){
      strut([0,-1.6,0],[s*8.26,-1.6,0],.082,rim);
      for(let j=0;j<3;j++)panel([s*(3.56+j*1.94),-1.6,0],1.91,3.31,-.16,cells);
      arm([[s*1.71,-3.15,.7],[s*2.66,-3.2,.95],[s*3.35,-4.87,1.4]],.061);
      dish([s*3.35,-4.87,1.4],[s*.46,-.22,1],.7);
      strut([0,1,.8],[s*1.74,1,.8],.08,al);
      box([s*1.7,1,.8],[.4,.61,.64],gold);
    }
    // Recess the aperture with an open rim, shade vanes and a spider.
    ring(6.04,6.31,1.63,rim);
    ring(6.31,6.34,1.63,al,1.49);
    ring(6.34,5.3,1.49,ink);
    for(let j=0;j<5;j++)ring(5.4+.19*j,5.42+.19*j,1.5,dark,1.39);
    barrel(5.29,5.3,1.51,glass);
    barrel(5.3,5.35,1.28,ink);
    barrel(5.87,6.07,.37,joint);
    barrel(6.07,6.09,.31,foil);
    for(let j=0;j<4;j++)strut([0,6,0],[1.52*cos(j*PI/2),6,1.52*sin(j*PI/2)],.033,al);
    // Rotate both the disk center and normal about the same hinge.
    const a=1.92,d=[0,cos(a),-sin(a)],c=[0,6.3+1.62*sin(a),-1.62*(1-cos(a))];
    tube([-.75,6.3,-1.62],[.75,6.3,-1.62],.16,al);
    tube(c,add(c,d,.125),1.64,al,1.6,40);
    tube(add(c,d,.125),add(c,d,.14),1.5,white,1.5,40);
    for(const s of [-1,1]){
      box([s*.47,6.32,-1.61],[.34,.48,.38],joint);
      strut([s*.46,6.3,-1.62],add(add(c,X,s*.46),d,-.025),.054,joint);
    }
  }else{
    // Landsat 9, one solar wing and the two Earth-facing instruments.
    box([0,0,0],[2.42,2.62,1.78],gold);
    box([0,.16,.87],[2.38,2.22,.16],foil);
    for(const s of [-1,1]){
      box([0,1.25*s,0],[2.55,.12,1.99],al);
      box([1.24*s,0,-.1],[.15,2.24,1.6],white);
      for(let j=0;j<4;j++)box([s*.58,-.8+j*.54,-.93],[1.07,.5,.14],j===2?joint:gold);
      // Equipment bays and the gold perimeter of the thermal blankets.
      for(const z of [-.94,.94])box([0,1.335*s,z],[2.56,.06,.09],rim);
      for(let j=0;j<4;j++){
        const x=-.927+j*.618;
        box([x,s*1.33,-.04],[.589,.065,1.61],j===1?white:foil);
        box([x,s*1.375,.33],[.47,.038,.71],j===2?gold:joint);
        for(let k=0;k<5;k++)box([x,s*1.408,.075+k*.126],[.405,.033,.061],al);
      }
      for(const y of [-1.12,0,1.12])box([1.327*s,y,-.08],[.045,.054,1.68],al);
      for(const z of [-.86,.695])box([1.327*s,0,z],[.052,2.24,.05],joint);
    }
    box([-.46,.26,1.37],[1.26,1.48,.84],gold);
    box([-.47,.28,1.87],[1.34,1.43,.26],joint);
    box([-.47,.28,2.01],[1.26,1.35,.05],ink);
    const lens=(x,y,a,b,r,m,end=r)=>tube([x,y,a],[x,y,b],r,m,end,40);
    lens(-.46,.25,2.01,2.24,.51,al);
    lens(-.46,.25,2.24,2.29,.46,glass);
    lens(-.46,.25,2.29,2.3,.31,ink);
    lens(-.46,.25,2.3,2.312,.19,glass);
    for(let k=0;k<8;k++){
      const a=k*PI/4,p=[-.46+.578*cos(a),.25+.578*sin(a),2.02];
      tube(p,add(p,Z,.065),.038,rim,.036,6);
    }
    for(const s of [-1,1]){
      const x=-.47+s*.642;
      strut([x,-.48,.92],[x,.88,1.77],.043,shell);
      strut([x,.95,.92],[x,-.38,1.77],.043,shell);
      strut([x,.92,.98],[x,.92,1.8],.047,joint);
    }
    box([.75,.08,1.38],[.96,1.64,.74],foil);
    lens(.75,.26,1.75,2.14,.4,gold,.29);
    for(let j=0;j<3;j++)lens(.75,.26,1.79+j*.134,1.82+j*.134,.41-j*.037,al);
    lens(.75,.26,2.14,2.24,.27,ink);
    lens(.75,.26,2.24,2.26,.17,glass);
    box([.75,-.4,1.77],[.86,.38,.15],joint);
    for(let i=0;i<7;i++)box([.421+i*.11,-.4,1.86],[.063,.34,.076],al);
    box([0,-.89,1.24],[1.8,.44,.6],white);
    strut([0,0,0],[-2.5,0,0],.073,joint);
    for(const s of [-1,1])strut([-1.51,0,0],[-2.34,s*1.02,0],.048,al);
    // Keep all three leaves coplanar when the solar wing is tilted.
    const tilt=-.13,span=[-cos(tilt),0,sin(tilt)];
    const wing=(u,v)=>add([-2.32,v,0],span,u);
    for(let i=0;i<3;i++)panel(wing(.87+1.77*i,0),1.74,2.8,tilt,cells);
    for(const s of [-1,1]){
      strut(wing(0,s*1.39),wing(5.3,s*1.39),.027,rim);
      for(let i=1;i<=2;i++){
        const u=i*1.77-.015;
        tube(wing(u,s*.81),wing(u,s*1.18),.056,al);
      }
    }
    strut([1.21,.54,.52],[1.55,.6,.95],.053);
    dish([1.55,.6,.95],[.26,.52,.83],.44);
    for(const s of [-1,1])tube([s*.65,-1.3,-.25],[s*.65,-1.63,-.25],.095,joint,.17);
  }
  // Fit the entire hull to a unit sphere once, even when a single wing
  // puts the center of the bounding box well away from the instrument.
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(let i=0;i<vtx.length;i+=12)for(let k=0;k<3;k++){
    lo[k]=min(lo[k],vtx[i+k]);hi[k]=max(hi[k],vtx[i+k]);
  }
  const offset=mul(add(lo,hi),.5);
  let extent=0;
  for(let i=0;i<vtx.length;i+=12){
    for(let k=0;k<3;k++)vtx[i+k]-=offset[k];
    extent=max(extent,hypot(vtx[i],vtx[i+1],vtx[i+2]));
  }
  for(let i=0;i<vtx.length;i+=12)for(let k=0;k<3;k++)vtx[i+k]/=extent;
  // Center the deployed span at first. At higher magnification aim for
  // the payload, especially on the asymmetric Landsat spacecraft.
  const target={iss:[0,0,-2.7],tiangong:[0,-2,0],hubble:[0,1.25,0],'landsat-9':[0,.08,1.24]}[o.id];
  return o.mesh={vertices:new Float32Array(vtx),pivot:mul(add(target,offset,-1),1/extent)};
}
function craftBasis(o,yaw,pitch){
  const [h,v,r]=({iss:[-.39,.54,.52],tiangong:[.18,.64,-.48],hubble:[.52,.66,-.78],'landsat-9':[-.5,.46,.49]})[o.id];
  const a=yaw+h,b=pitch+v;
  const back=[sin(a)*cos(b),sin(b),cos(a)*cos(b)],right0=[cos(a),0,-sin(a)];
  const right=orbitTurn(right0,back,r);
  return {back,right,up:cross(back,right)};
}
function craftSunlight(xyz,sun){
  if(dot(xyz,sun)>0)return 1;
  const miss=hypot(...cross(xyz,sun));
  return smooth((miss-orbitEarthRadius+32)/64);
}

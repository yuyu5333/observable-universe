'use strict';
// Illustrative Philae in metres. Local +X points out through the front
// solar panel, +Z out of the roof. The drawing origin is the body center.
function philaeCraft(cheap=false){
  const v=[];
  const gold=[.98,.62,.22,.73],foil=[1,.78,.35,.5],copper=[.67,.29,.09,.45];
  const aluminum=[.87,.91,.97,.86],white=[1,.975,.88,.3],steel=[.37,.43,.53,.74];
  const black=[.09,.105,.135,.7],cell=[.1,.22,.44,.58],lens=[.035,.073,.11,1];
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const shift=(p,u,x,w,y)=>add(add(p,u,x),w,y);
  function tri(a,b,c,t,u=[0,0],w=u,j=u){
    const n=norm(cross(add(b,a,-1),add(c,a,-1)));
    v.push(...a,...n,...t,...u,...b,...n,...t,...w,...c,...n,...t,...j);
  }
  function quad(a,b,c,d,t){tri(a,b,c,t);tri(a,c,d,t)}
  function panel(p,x,y){
    const a=shift(p,x,-.5,y,-.5),b=add(a,x),c=add(b,y),d=add(a,y);
    const cols=round(hypot(...x)*16),rows=round(hypot(...y)*15);
    tri(a,b,c,cell,[0,0],[cols,0],[cols,rows]);
    tri(a,c,d,cell,[0,0],[cols,rows],[0,rows]);
  }
  function tube(a,b,r,t,R=r,N=cheap?4:8){
    const axis=norm(add(b,a,-1));
    const u=norm(cross(axis,abs(axis[2])>.89?X:Z)),w=cross(axis,u);
    let first=add(a,u,r),second=add(b,u,R);
    for(let i=1;i<=N;i++){
      const angle=TAU*i/N,d=add(mul(u,cos(angle)),w,sin(angle));
      const p=add(a,d,r),q=add(b,d,R);
      quad(first,p,q,second,t);
      if(!cheap||r>.04){tri(a,p,first,t);tri(b,second,q,t)}
      first=p;second=q;
    }
  }
  function box(p,x,y,z,t){
    const a=add(p,add(add(x,y),z),-.5),b=add(a,x),c=add(b,y),d=add(a,y);
    const e=add(a,z),f=add(b,z),g=add(c,z),h=add(d,z);
    quad(a,d,c,b,t);quad(e,f,g,h,t);quad(a,b,f,e,t);
    quad(c,d,h,g,t);quad(b,c,g,f,t);quad(d,a,e,h,t);
  }
  // Five solar faces around a plated instrument balcony.
  const hull=[[.485,-.255],[.485,.255],[.19,.46],[-.39,.46],[-.39,-.46],[.19,-.46]];
  for(let i=0;i<hull.length;i++){
    const a=[...hull[i],-.34],b=[...hull[(i+1)%6],-.34];
    const c=add(b,Z,.705),d=add(a,Z,.705),u=norm(add(b,a,-1)),n=cross(u,Z);
    const mid=mul(add(a,c),.5),len=hypot(...add(b,a,-1));
    quad(a,b,c,d,i===3?black:copper);
    tri([0,0,.365],d,c,gold);
    tri([0,0,-.34],b,a,black);
    if(i!==3){
      panel(shift(mid,n,.009,Z,.026),mul(u,len-.042),mul(Z,.57));
      const hole=shift(mid,n,.008,Z,.154);
      tube(hole,add(hole,n,.032),.062,white);
      tube(add(hole,n,.032),add(hole,n,.047),.045,black);
      if(!cheap)tube(add(hole,n,.047),add(hole,n,.049),.029,lens);
    }
    tube(a,d,.012,aluminum);tube(c,d,.013,white);tube(a,b,.019,gold);
    if(!cheap){
      tube(add(a,Z,.049),add(b,Z,.049),.009,aluminum);
      for(const j of [.12,.36,.64,.88]){
        const p=add(a,u,j*len);
        tube(p,add(p,n,.027),.012,black);
      }
    }
  }
  for(const sign of [-1,1]){
    panel([-.043,sign*.22,.371],mul(X,.614),mul(Y,.402));
    panel([.375,sign*.129,.371],mul(X,.162),mul(Y,.229));
    box([-.419,sign*.222,-.025],[.09,0,0],[0,.402,0],[0,0,.52],gold);
    for(const z of [-.2,-.015,.176]){
      box([-.476,sign*.237,z],[.032,0,0],[0,.313,0],[0,0,.133],z<0?foil:steel);
    }
    if(!cheap){
      for(const z of [-.275,.28]){
        tube([-.49,0,z],[-.49,.46*sign,z],.012,aluminum);
        tube([-.49,.46*sign,z],[-.4,.46*sign,z],.017,white);
      }
      for(const x of [-.35,.276])tube([x,.416*sign,.383],[x,0,.383],.01,aluminum);
    }
  }
  tube([-.275,.303,-.57],[-.275,.303,.537],.046,white);
  tube([-.275,.303,.49],[-.275,.303,.562],.063,steel);
  tube([.09,-.06,.36],[.09,-.06,.48],.061,foil,.032);
  tube([-.439,.31,.09],[-.78,.36,.36],.014,steel);
  tube([-.78,.36,.36],[-1.37,.48,.74],.006,aluminum);
  tube([-.45,-.25,.05],[-.87,-.55,.094],.012,white);
  tube([0,0,-.34],[0,0,-.53],.127,aluminum,.097);
  tube([0,0,-.53],[0,0,-.651],.082,gold);
  for(let i=0;i<3;i++){
    const theta=i*TAU/3,f=[cos(theta),sin(theta),0],r=cross(Z,f);
    const at=(x,y,z)=>shift([0,0,z],f,x,r,y);
    const ankle=at(1.093,0,-.737),hinge=at(.209,0,-.583);
    tube(at(.05,0,-.575),hinge,.052,black);
    tube(hinge,ankle,.03,gold,.022);
    tube(at(.27,0,-.595),at(.79,0,-.687),.036,white,.028);
    tube(at(.65,0,-.655),at(.735,0,-.673),.044,black);
    tube(ankle,at(1.09,0,-.875),.026,steel);
    tube(at(1.093,0,-.828),at(1.093,0,-.953),.056,foil,.119);
    tube(at(1.093,0,-.943),at(1.093,0,-.972),.128,black);
    for(const sign of [-1,1]){
      tube(at(.133,sign*.131,-.398),ankle,.015,aluminum,.012);
      tube(at(.133,sign*.131,-.398),at(.38,sign*.094,-.49),.022,black);
      if(!cheap){
        tube(at(.983,.096*sign,-.948),at(1.218,.096*sign,-.948),.017,white);
        tube(at(1.093,.073*sign,-.737),at(1.093,0,-.737),.038,steel);
        tube(at(.24,.048*sign,-.563),at(.959,.022*sign,-.69),.006,copper);
        tube(at(.478,.052*sign,-.526),at(.605,0,-.65),.008,black);
      }
    }
  }
  return new Float32Array(v);
}

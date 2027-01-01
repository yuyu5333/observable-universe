'use strict';
// Firefly Blue Ghost Mission 1. The 2 m height and 3.5 m span and three
// solar arrays follow the mission description. The geometry, azimuth,
// camera station and positions of individual instruments are illustrative.
function blueGhostHardware(s){
  const kit=craftKit();
  const {vtx,vertex,face,box,tube,collar,strut,X,Y,Z,al,joint,white,gold,dark,shell,rim,foil,glass,ink}=kit;
  const gilt=[242,187,77,2],ochre=[182,118,50,2],cell=[24,38,73,3],gap=[22,23,31,1];
  const deck=1.425,base=.565;
  // Tapered octagonal bus. Let the blanket ripple slightly so it catches
  // the changing Sun direction on a walk around the vehicle.
  const jig=rng(142025);
  function blanket(a,b,c,d,m){
    const u=add(b,a,-1),v=add(d,a,-1),n=norm(cross(u,v));
    const tri=(p,q,r)=>{
      const h=norm(cross(add(q,p,-1),add(r,p,-1)));
      for(const w of [p,q,r])vertex(w,h,dot(w,u),dot(w,v),m);
    };
    const rows=7,cols=12;
    let last;
    for(let j=0;j<=rows;j++){
      const t=j/rows,from=add(a,v,t),to=add(b,add(c,b,-1),t);
      const row=[];
      for(let i=0;i<=cols;i++){
        const edge=!j||!i||j===rows||i===cols;
        const p=add(from,add(to,from,-1),(i+(edge?0:(jig()-.5)*.52))/cols);
        row.push(add(p,n,edge?0:(jig()-.4)*.015));
        if(j&&i){
          tri(last[i-1],last[i],row[i]);tri(last[i-1],row[i],row[i-1]);
        }
      }
      last=row;
    }
  }
  function cells(center,u,v,n,w,h){
    box(center,[w,h,.036],al,[u,v,n]);
    face(add(center,n,.019),mul(u,w-.04),mul(v,h-.045),gap,n);
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const p=add(add(center,u,(i-1.5)*(w-.065)/4),v,(j-.5)*(h-.073)/2);
      face(add(p,n,.021),mul(u,(w-.08)/4),mul(v,(h-.089)/2),cell,n);
    }
    for(const side of [-1,1])for(const t of [-1,0,1]){
      const p=add(add(center,n,.022),v,side*(h*.5-.02));
      box(add(p,u,t*w*.38),[.038,.023,.01],rim,[u,v,n]);
    }
  }
  box([0,base-.024,0],[1.34,.068,1.34],dark);
  box([0,deck,0],[1.17,.036,1.17],rim);
  for(const p of [X,Z,mul(X,-1),mul(Z,-1)]){
    const q=cross(Y,p);
    const at=(x,y,z)=>add(add([0,y,0],q,x),p,z);
    const a=at(-.565,base,.837),b=at(.565,base,.837),c=at(.48,deck,.642),d=at(-.48,deck,.642);
    blanket(a,b,c,d,gilt);
    blanket(b,at(.837,base,.565),at(.642,deck,.48),c,gold);
    for(const [l,r] of [[a,b],[c,d],[b,c],[a,d]])strut(l,r,.015,rim);
    for(const side of [-1,1]){
      const pa=at(side*.465,base-.024,.76);
      strut(at(side*.465,base-.024,.28),pa,.025,al);
      tube(pa,add(pa,Y,-.16),.058,gold,.098,10,true);
      tube(add(pa,Y,-.161),add(pa,Y,-.17),.094,ink);
    }
    if(abs(p[2])>.1){
      const v=norm(add(c,b,-1).map((x,i)=>i===0?0:x)),n=norm(cross(q,v));
      cells(at(0,1,.776),q,v,n,.954,.794);
    }else{
      const side=p[0];
      const optic=at(.44,1.34,.713),look=norm(add(p,Y,.38));
      box(optic,[.17,.122,.149],foil,[q,Y,p]);
      tube(optic,add(optic,look,.127),.047,dark);
      tube(add(optic,look,.126),add(optic,look,.137),.036,glass);
      strut(at(.43,1.41,.655),optic,.031,al);
      box(at(-.12,.579,.844),[.426,.055,.18],joint,[q,Y,p]);
      for(let i=0;i<3;i++){
        const m=at(i*.126-.24,.651,.85);
        tube(m,add(m,p,.064),.046,ink,.036,12);
        tube(add(m,p,.067),add(m,p,.074),.027,glass);
        strut(add(m,Y,-.058),m,.024,white);
      }
      if(side<0){
        box(at(.25,.94,.807),[.337,.42,.14],foil,[q,Y,p]);
        for(let j=-2;j<3;j++)strut(at(.13,.94+.057*j,.88),at(.37,.94+.057*j,.88),.015,al);
      }
    }
  }
  // Engine, aft skirt, braced legs, compression sleeves and dished pads.
  tube([0,.475,0],[0,.62,0],.448,joint,.52,24);
  tube([0,.144,0],[0,.53,0],.219,al,.127,28,true);
  tube([0,.143,0],[0,.165,0],.217,ink,.212,28);
  for(let k=0;k<4;k++){
    const a=PI*(k+.5)/2,p=[cos(a),0,sin(a)],q=cross(Y,p),foot=mul(p,1.565);
    foot[1]=walkFloor(s.mesh,foot[0],foot[2])-.015;
    const top=add(foot,Y,.075),hinge=add(foot,Y,.16),shoulder=add(mul(p,.844),Y,deck-.01);
    tube(foot,top,.086,gold,.184,20);
    tube(top,add(top,Y,.006),.184,ochre,.184,20);
    tube(top,hinge,.038,al);
    tube(hinge,shoulder,.038,al,.061,12);
    collar(hinge,shoulder,.063,gold,.61,.76);
    for(const f of [.13,.22,.65,.94])collar(hinge,shoulder,.067,f<.21?shell:ochre,f,.014);
    for(const sign of [-1,1]){
      const hub=add(shoulder,q,sign*.048);
      const inboard=add(add(mul(p,.657),q,.35*sign),Y,base-.041);
      strut(hinge,inboard,.021,gilt);
      strut(inboard,hub,.022,gold);
      strut(add(hinge,add(shoulder,hinge,-1),.09),inboard,.01,joint);
    }
    const cap=mul(p,.642);
    tube(add(cap,Y,1.388),add(cap,Y,1.448),.13,al,.101,8);
  }
  // A third array lies across the roof beside the elevated instruments.
  cells([-.173,1.473,-.083],X,mul(Z,-1),Y,.708,.815);
  for(const t of [-.34,.11,.38]){
    box([.364,1.485,t],[.266,.126,.16],foil);
    tube([.41,1.53,t],[.41,1.632,t],.025,al);
    tube([.41,1.632,t],[.41,1.644,t],.052,white);
  }
  const foot=[.24,1.52,.27],v=norm([.56,.82,-.12]),u=norm(cross(v,X)),n=cross(u,v),basis=[u,v,n];
  tube([.25,1.44,.28],foot,.142,joint);
  box(add(foot,v,.254),[.235,.53,.17],gilt,basis);
  box(add(foot,v,.521),[.186,.014,.124],dark,basis);
  box(add(foot,v,.532),[.144,.01,.086],glass,basis);
  for(const h of [.08,.27,.43]){
    const q=add(foot,v,h);
    box(q,[.239,.009,.177],ochre,basis);
    tube(add(q,n,.08),add(q,n,.1),.014,dark,.014,8);
  }
  for(const side of [-1,1]){
    const p=[-.51,1.47,.4*side],mast=add(p,Y,.17);
    strut(p,mast,.012,al);
    tube(mast,add(mast,Y,.035),.054,white);
    strut(mast,add(add(p,X,.09),Z,-side*.07),.01,al);
  }
  return new Float32Array(vtx);
}

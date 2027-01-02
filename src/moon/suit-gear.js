'use strict';
// Original exploration suit. It represents the user, including at the
// uncrewed landing sites. None of these parts are survey landmarks.
const suitDyes={
  cloth:[214,213,208,14],pale:[230,228,218,14],gusset:[153,154,152,14],
  piping:[179,177,167,14],red:[190,47,31,14],blue:[35,73,107,14],
  sole:[46,46,50,15],toe:[102,104,108,15],dust:[136,133,126,14],
  ceramic:[217,223,225,1],trim:[143,152,160,1],ring:[71,78,88,1],
  port:[27,33,43,0],black:[15,19,26,0],latch:[224,66,27,1],
  supply:[48,108,175,1],metal:[214,184,125,1],lens:[206,137,44,9],
  hose:[162,160,149,16],readout:[11,34,43,17],patch:[21,50,74,18],
  lamp:[217,244,254,19],led:[68,231,195,19]
};
function suitPack(k){
  const {slab,tube,hose,label,X,Y,Z}=k;
  const {cloth,ceramic,trim,ring,port,black,latch,piping,gusset,metal,blue,red,led}=suitDyes;
  slab([0,1.158,.236],[.462,.695,.275],gusset,.086);
  slab([0,1.151,.278],[.448,.669,.238],cloth,.064);
  slab([0,1.491,.278],[.447,.037,.233],ring,.018);
  slab([0,1.563,.269],[.44,.134,.238],cloth,.031);
  slab([0,1.169,.397],[.39,.527,.034],piping,.053);
  slab([0,1.17,.417],[.354,.486,.015],ceramic,.042);
  for(const side of [-1,1]){
    slab([side*.191,1.167,.415],[.029,.601,.016],gusset);
    for(const h of [.947,1.414])slab([side*.19,h,.429],[.035,.041,.015],h<1?ring:metal,.004);
    slab([side*.229,1.14,.26],[.027,.398,.157],trim);
    for(const y of [1.004,1.269]){
      tube([side*.233,y,.243],[side*.258,y,.243],.032,ring,14,.032,true);
      tube([side*.258,y,.243],[side*.267,y,.243],.024,metal);
    }
    hose([[side*.2,1.462,.34],[side*.221,1.485,.246],[side*.215,1.482,.109],
      [side*.191,1.456,-.03],[side*.18,1.395,-.143],[side*.16,1.301,-.181]],.019,piping,9);
  }
  slab([0,1.27,.43],[.278,.169,.011],ring);
  for(let i=0;i<8;i++)slab([0,1.205+i*.018,.439],[.252,.009,.013],trim,.003);
  slab([0,1.045,.43],[.27,.119,.014],port,.018);
  slab([0,1.055,.439],[.202,.057,.006],blue);
  for(let i=0;i<3;i++)slab([-.063+i*.032,1.01,.442],[.023,.008,.006],i===2?latch:led,.002);
  for(const y of [1.554,1.582])slab([0,y,.391],[.383,y>1.58?.009:.028,.008],red,.002);
  tube([-.156,1.59,.284],[-.156,1.677,.284],.019,ring,10);
  tube([-.156,1.677,.284],[-.167,1.903,.292],.005,trim,8,.003,true);
  tube([-.167,1.903,.292],[-.167,1.922,.292],.006,black,8);
  label([0,1.06,.448],.197,.058,suitDyes.readout,[X,Y,mul(Z,-1)]);
}
function suitHelmet(k){
  const {slab,tube,hose,surface,ellipsoid,profile,X,Y,Z}=k;
  const {cloth,ceramic,trim,ring,port,black,metal,lens,red,lamp,latch}=suitDyes;
  profile([[1.349,.191,.177],[1.399,.204,.18],[1.437,.186,.163],[1.478,.148,.136]],cloth,24);
  for(const [y,h,r,m] of [[1.426,.016,.179,ring],[1.442,.011,.185,trim],
    [1.453,.022,.18,black],[1.474,.009,.18,metal],[1.483,.017,.177,ceramic]]){
    tube([0,y,-.01],[0,y+h,-.01],r,m,34,r,true);
  }
  ellipsoid([0,1.643,-.008],[.205,.207,.211],cloth,32,21);
  // The visor wraps around the cheekbones. The nested curved panels
  // leave a continuous perimeter of elastomer, alloy and visor seal.
  function face(scale,offset,m,n,h){
    surface(n,h,(u,v)=>{
      const x=(u*2-1)*scale,y=(v*2-1)*scale;
      const a=1.03*x*(1-.105*abs(2*v-1)**5),b=.499*y*(1-.184*abs(2*u-1)**6)+.018-.049*x*x;
      const w=cos(b);
      return [(.211+offset)*sin(a)*w,1.643+(.206+offset)*sin(b),-.035-(.212+offset)*cos(a)*w];
    },m,false);
  }
  // Keep the highest sampling density on the reflective pane. Most
  // of each backing panel lies under the next layer in both builds.
  face(1.27,.002,ceramic,26,12);
  face(1.18,.0036,port,26,12);
  face(1.111,.005,metal,26,12);
  face(1.075,.006,black,26,12);
  face(1,.007,lens,48,28);
  const chin=(u,v)=>{
    const a=1.03*(2*u-1),b=-.982+.4*v;
    return [.214*sin(a)*cos(b),1.641+.205*sin(b),-.027-.218*cos(a)*cos(b)];
  };
  surface(30,6,chin,ceramic,false);
  hose(Array.from({length:31},(_,i)=>chin(i/30,1)),.006,port,8);
  for(const j of [-1,0,1]){
    const z=-.19+.003*abs(j);
    slab([.035*j,1.496,z],[.024,.008,.009],ring,.003);
  }
  // Padded sunshade, with a separate dark underside and curved brow.
  const brow=(u,v)=>{
    const a=(u-.5)*2.96,b=.563+.955*v-.098*abs(2*u-1)**3;
    return [.221*sin(a)*cos(b),1.641+.222*sin(b),-.026-(.273-.095*v)*cos(a)*cos(b)];
  };
  surface(36,9,brow,ceramic,false);
  hose(Array.from({length:37},(_,i)=>brow(i/36,0)),.007,ring,8);
  for(const side of [-1,1]){
    const at=(x,y,z)=>[side*x,y,z];
    tube(at(.168,1.634,-.02),at(.207,1.634,-.02),.079,port,20,.073);
    tube(at(.206,1.634,-.02),at(.219,1.634,-.02),.064,ceramic,20,.059);
    tube(at(.218,1.634,-.02),at(.222,1.634,-.02),.036,trim,18);
    tube(at(.222,1.634,-.02),at(.225,1.634,-.02),.016,ring,8);
    const frame=[norm([.868,0,-side*.496]),Y,norm([side*.496,0,.868])];
    slab(at(.177,1.755,-.085),[.069,.079,.108],trim,.021,frame);
    // Projecting lamp housings clear the visor seal at both temples.
    const pod=[norm([.961,0,-side*.274]),Y,norm([side*.274,0,.961])];
    slab(at(.196,1.749,-.129),[.061,.086,.077],ceramic,.016,pod);
    slab(at(.185,1.749,-.166),[.053,.079,.012],port,.006,pod);
    for(let j=0;j<2;j++){
      const p=at(.183,1.730+.038*j,-.171);
      tube(p,add(p,pod[2],-.006),.017,trim,12,.017,true);
      tube(add(p,pod[2],-.005),add(p,pod[2],-.009),.0151,black,12);
      tube(add(p,pod[2],-.009),add(p,pod[2],-.011),.0119,lamp,12);
    }
    slab(at(.179,1.612,-.105),[.019,.045,.029],latch,.008,frame);
    tube(at(.124,1.453,-.128),at(.124,1.469,-.128),.011,metal,8);
  }
  const crown=(u,v)=>{
    const a=(u-.5)*.29,b=.655+1.763*v;
    return [.219*sin(a),1.645+.222*sin(b)*cos(a),-.022-.226*cos(a)*cos(b)];
  };
  surface(7,19,crown,red,false);
  slab([0,1.852,-.027],[.082,.035,.099],trim,.012);
  slab([0,1.87,-.04],[.065,.039,.092],ceramic,.014);
  tube([0,1.868,-.086],[0,1.868,-.103],.019,black,16);
  tube([0,1.868,-.104],[0,1.868,-.106],.013,suitDyes.supply,14);
}
function suitConsole(k){
  const {tube,hose,slab,label,profile,X,Y,Z}=k;
  const {pale,cloth,gusset,ceramic,trim,ring,port,black,metal,red,latch,led,supply,readout}=suitDyes;
  profile([[.783,.169,.144],[.864,.231,.16],[.941,.235,.171],[1.018,.216,.165],[1.115,.224,.177],
    [1.252,.24,.189],[1.329,.242,.179],[1.372,.229,.159],[1.413,.181,.131],[1.431,.14,.112]],cloth,24,.81);
  for(const [y,w,r,m] of [[.916,.043,.242,port],[.962,.036,.236,gusset],[.977,.016,.237,pale]]){
    profile([[y,.97*r,.739*r],[y+.003,r,.753*r],[y+w,r,.753*r]],m,24,.83);
  }
  slab([0,.953,-.181],[.14,.074,.039],ring,.017);
  slab([0,.953,-.203],[.091,.043,.014],trim,.011);
  slab([0,.953,-.212],[.054,.017,.006],latch,.003);
  slab([0,1.268,-.183],[.348,.199,.119],gusset,.039);
  slab([0,1.274,-.231],[.345,.18,.083],ceramic,.032);
  slab([0,1.274,-.272],[.302,.145,.023],port,.021);
  slab([-.037,1.291,-.287],[.19,.078,.009],ring,.013);
  label([-.037,1.291,-.293],.171,.064,readout);
  slab([.094,1.29,-.288],[.049,.084,.012],ring,.011);
  for(let j=0;j<3;j++)slab([.094,1.313-j*.022,-.296],[.03,.011,.01],j===2?latch:led,.003);
  for(let i=-3;i<=3;i++){
    slab([i*.036,1.226,-.286],[.026,.019,.009],i===-3?latch:i===3?metal:trim,.004);
    slab([i*.036,1.227,-.292],[.013,.005,.007],i%3?ceramic:black,.001);
  }
  slab([0,1.362,-.202],[.26,.019,.104],pale,.009);
  slab([0,1.374,-.209],[.232,.011,.076],ring,.005);
  label([-.04,1.38,-.206],.128,.054,readout,[X,Z,mul(Y,-1)]);
  for(let i=0;i<2;i++)slab([.061+i*.033,1.381,-.21],[.023,.014,.037],i?latch:led,.005);
  for(const side of [-1,1]){
    const at=(x,y,z)=>[side*x,y,z];
    slab(at(.157,1.267,-.273),[.021,.123,.018],trim,.006);
    for(const y of [1.226,1.316])tube(at(.158,y,-.28),at(.158,y,-.288),.005,ring,8);
    const m=side===1?latch:supply;
    for(const [z,r,h,mat] of [[-.144,.055,.058,gusset],[-.201,.05,.015,ring],
      [-.216,.043,.016,m],[-.232,.034,.019,trim],[-.25,.029,.01,port]]){
      tube(at(.106,1.08,z),at(.106,1.08,z-h),r,mat,14);
    }
    tube(at(.106,1.08,-.255),at(.106,1.08,-.287),.02,m,12);
    const path=Array.from({length:25},(_,j)=>{
      const a=PI*j/24;
      return at(.106+.167*(1-cos(a))*.5+.048*sin(a),1.08-.196*sin(a)+.026*a,-.282-.14*sin(a)+.512*(1-cos(a))*.5);
    });
    hose(path,.019,suitDyes.hose,10,false,.072);
    for(const j of [3,16]){
      const p=path[j];
      tube(p,path[j+1],.022,ring,10,.022,true);
    }
    slab(at(.191,1.299,-.157),[.038,.225,.038],pale,.012);
    slab(at(.19,1.268,-.18),[.039,.076,.012],ring,.008);
    slab(at(.19,1.269,-.189),[.028,.051,.006],red,.004);
  }
}

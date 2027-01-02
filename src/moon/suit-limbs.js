'use strict';
// Folds run around the pressure garment and collect near elbows and knees.
// Their positions stay in the garment's coordinates when a limb moves.
function suitCloth(k,side,offset,length,r0,r1,wrinkles,m,seed,insignia=false){
  const steps=wrinkles*4;
  k.surface(18,steps,(u,t)=>{
    const a=TAU*u,phase=seed+side;
    const h=t*wrinkles*TAU+1.18*sin(a+phase+t*4.2)+.48*sin(3*a+phase-t*5);
    const fold=.0065*sin(h)+.0027*cos(h*2+.73)+.003*sin(4*a-1.9*t+phase);
    const spread=.35+.65*sin(t*PI);
    const y=offset+length*t;
    const stitched=insignia?smooth((cos(a-side*1.12)-.578)/.209)*smooth((.103-abs(y+.174))/.03):0;
    const r=lerp(r0,r1,t)+lerp(spread*(fold+.006),.006,stitched);
    return [r*sin(a),offset+length*t+.003*sin(2*a)*spread,-r*cos(a)*.97];
  },m);
  if(!insignia)return;
  // Turn the seam into the sleeve. A flat decal would float above the
  // edges of the sleeve and disappear behind its center.
  k.surface(14,12,(u,v)=>{
    const a=side*1.12+1.025*(u-.5)*(1-.073*(2*v-1)**8);
    const y=-.174+.108*(v-.5)*(1-.069*(2*u-1)**8);
    const seam=max(abs(u-.5),abs(v-.5));
    const r=lerp(r0,r1,(y-offset)/length)+.009-.00485*smooth((seam-.399)/.101);
    return [r*sin(a),y,-r*.97*cos(a)];
  },suitDyes.patch,false);
}
function suitGlove(k,side){
  const {tube,slab,ellipsoid}=k;
  const {ring,cloth,trim,gusset,sole,toe,piping,pale}=suitDyes;
  ellipsoid([0,-.052,-.007],[.061,.082,.044],pale,15,9);
  // A split palm leaves room for the thumb to sweep across the grip.
  ellipsoid([0,-.088,-.017],[.061,.038,.03],cloth,13,8);
  ellipsoid([0,-.077,-.038],[.056,.043,.017],gusset,12,7);
  for(let j=0;j<3;j++){
    const h=-.081-j*.012;
    const d=.046-j*.001;
    k.hose([[-.047*side,h+.005,-d+.009],[-.022*side,h,-d-.005],
      [0,h,-d-.007],[.023*side,h-.002,-d-.007],[.048*side,h,-d+.009]],
      [.004,.006,.006,.006,.004],toe,8);
  }
  ellipsoid([side*.028,-.053,-.043],[.027,.027,.016],toe,10,7);
  ellipsoid([-side*.024,-.054,-.042],[.025,.024,.012],toe,10,7);
  slab([0,-.061,.026],[.087,.077,.031],piping,.015);
  for(let i=-1;i<=1;i++)slab([i*.021,-.06,.043],[.01,.054,.008],cloth,.003);
  for(let j=0;j<4;j++){
    const x=(j-1.5)*side*.0295;
    ellipsoid([x,-.095,.009],[.014,.021,.009],piping,9,5);
  }
  suitDigits(k,side);
  tube([0,-.022,0],[0,.025,0],.062,ring,18,.064,true);
  tube([0,-.021,0],[0,-.014,0],.064,trim,18,.064,true);
  tube([0,-.013,0],[0,.004,0],.064,sole,18,.064,true);
}
function suitShoe(k,side){
  const {profile,slab,tube,hose,ellipsoid}=k;
  const {sole,dust,toe,trim,piping,cloth,ring,gusset}=suitDyes;
  profile([[-.114,.088,.159,0,-.051],[-.107,.099,.173,0,-.052],
    [-.085,.101,.171,0,-.052],[-.074,.097,.164,0,-.05]],sole,20,.54);
  profile([[-.076,.098,.167,0,-.052],[-.039,.098,.169,0,-.052],
    [-.012,.096,.16,0,-.05],[.007,.091,.148,0,-.049],[.033,.087,.115,0,-.02],
    [.068,.089,.09],[.126,.098,.097],[.144,.087,.086]],dust,20,.64);
  profile([[-.086,.102,.173,0,-.052],[-.063,.103,.176,0,-.052],
    [-.054,.099,.17,0,-.052]],toe,20,.54);
  ellipsoid([0,-.02,-.159],[.088,.036,.06],toe,16,7);
  for(let j=0;j<8;j++){
    const z=-.18+j*.038;
    slab([0,-.11,z],[.168,.01,.023],sole,.003);
    for(const d of [-1,1])slab([d*.095,-.089,z],[.015,.033,.02],sole,.005);
  }
  for(const y of [.05,.094])tube([0,y,0],[0,y+.016,0],.099,y<.07?sole:cloth,18,.099,true);
  for(const z of [-.124,-.078]){
    const h=z<-.1?.028:.053;
    hose([[-.086,-.053,z],[-.078,.004,z],[-.048,h-.003,z],[0,h,z],[.048,h-.003,z],[.078,.004,z],[.086,-.053,z]],.009,ring,8);
  }
  slab([side*.082,.012,-.088],[.023,.036,.06],trim,.004);
  slab([side*.09,.012,-.087],[.011,.018,.043],sole,.003);
  tube([0,.105,0],[0,.129,0],.102,piping,18,.106,true);
  tube([0,.132,0],[0,.145,0],.105,gusset,18,.104,true);
}
function suitLimb(k,side,bone){
  const {slab,tube,label,ellipsoid,Y}=k;
  const {cloth,pale,red,piping,port,gusset,trim,ring,latch,readout,toe,dust}=suitDyes;
  const span=(y,h,r,m,q=r)=>tube([0,y,0],[0,y+h,0],r,m,18,q,true);
  k.bind(bone);
  ellipsoid([0,0,0],[.115,.117,.121],pale,18,10);
  suitCloth(k,side,-.282,.28,.083,.107,5,cloth,1,true);
  span(-.067,.032,.112,ring,.116);
  span(-.068,.009,.115,trim);
  span(-.099,.029,.112,red,.115);
  span(-.114,.008,.111,red);
  const axis=[[-.375,0,-.927*side],Y,[.927*side,0,-.375]].map(v=>norm(v));
  ellipsoid([0,-.276,0],[.09,.087,.091],gusset,14,8);
  k.bind(bone+1);
  suitCloth(k,side,-.235,.237,.07,.09,5,pale,2.3);
  for(const [y,r,m] of [[-.232,.078,ring],[-.242,.078,trim],[-.252,.077,port],[-.262,.076,red]])span(y,.012,r,m);
  slab([0,-.13,.071],[.122,.118,.034],side<0?ring:piping,.021);
  if(side<0){
    slab([0,-.13,.091],[.108,.099,.013],trim,.013);
    label([0,-.13,.099],.092,.079,readout);
    slab([.056,-.116,.093],[.013,.028,.009],latch,.004);
  }else{
    for(let i=0;i<3;i++)slab([0,-.156+.03*i,.091],[.1,.013,.01],cloth,.003);
  }
  k.bind(bone+2);
  suitGlove(k,side);
  k.bind(bone+3);
  ellipsoid([0,0,0],[.124,.132,.126],cloth,16,10);
  suitCloth(k,side,-.408,.411,.097,.124,6,cloth,4.23);
  span(-.144,.047,.125,red,.13);
  span(-.166,.01,.125,red,.126);
  span(-.176,.008,.124,pale);
  slab([.108*side,-.238,-.034],[.168,.195,.071],piping,.033,axis);
  slab([.14*side,-.235,-.034],[.144,.151,.02],cloth,.021,axis);
  slab([.154*side,-.179,-.034],[.155,.057,.022],pale,.014,axis);
  slab([.166*side,-.206,-.034],[.047,.059,.011],gusset,.005,axis);
  ellipsoid([0,-.403,0],[.103,.101,.109],gusset,16,9);
  k.bind(bone+4);
  suitCloth(k,side,-.323,.324,.09,.096,6,cloth,6.3);
  span(-.127,.031,.107,gusset);
  span(-.274,.022,.103,piping);
  ellipsoid([0,-.011,-.068],[.099,.12,.064],toe,16,9);
  slab([0,-.021,-.114],[.155,.139,.038],dust,.055);
  for(let j=-1;j<=1;j++)slab([0,-.025+.032*j,-.134],[.113,.013,.008],piping,.005);
  slab([side*.065,-.184,-.069],[.028,.121,.025],piping,.006);
  k.bind(bone+5);
  suitShoe(k,side);
}
let visitorPatterns,suitPieces,suitQueued=false;
function* cutSuit(){
  const k=suitPatterns();
  suitConsole(k);yield;
  suitLimb(k,-1,2);yield;
  suitLimb(k,1,8);yield;
  const lower=k.size();
  k.bind(1);
  suitPack(k);yield;
  suitHelmet(k);yield;
  visitorPatterns=k.finish(lower);
}
function nextSuitPiece(){
  suitPieces??=cutSuit();
  if(suitPieces.next().done)suitPieces=null;
}
function suitModel(){
  while(!visitorPatterns)nextSuitPiece();
  return visitorPatterns;
}
// A direct link can ask for a complete suit immediately. On a normal
// landing, keep the first frame free and use one idle slot per part.
function wearSuit(s,model){
  if(visitorPatterns===model)return;
  visitorPatterns=model;suitPieces=null;
  // A visitor may already be moving when the detail mesh arrives.
  // Discard transformed vertices, never the current foot or camera pose.
  s.suitPose=s.suitSkin=s.suitFrame=s.suitScratch=null;
  if(s.art)s.art.softwareLight=null;
  dirty=true;
}
function warmSuit(s){
  if(!s.requestedSuit&&!s.reel&&!s.flight&&!s.drop&&(s.exterior||walkRemote(s)||s.tilt<-.46)){
    s.requestedSuit=true;
    const detail=surfaceModels.get('explorer');
    if(detail)wearSuit(s,detail);
    else loadSurfaceModel('explorer').then(m=>{
      if(visit.walk===s)wearSuit(s,m);
    }).catch(()=>{s.simpleSuit=true});
  }
  if(visitorPatterns||suitQueued||s.drop||s.flight||s.reel||s.restoring||!window.requestIdleCallback)return;
  suitQueued=true;
  window.requestIdleCallback(slot=>{
    suitQueued=false;
    if(visitorPatterns||visit.walk!==s||s.flight||s.reel||s.drop)return;
    if(slot.timeRemaining()>=5)nextSuitPiece();
    warmSuit(s);
  });
}

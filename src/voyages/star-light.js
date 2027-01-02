'use strict';
// The shader operates in stellar radii for surface structure, and in
// short screen dimensions for the dispersing envelope. The apparent size
// follows a compressed camera scale rather than a fixed physical distance.
const lifeSurfaceGLSL=`
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float raw(vec3 p){return texture(grain,p/64.).r;}
float octave(vec3 p){
  mat3 m=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
  float n=.48*raw(p);
  p=m*p*2.06;n+=.26*raw(p);
  p=m*p*2.12;n+=.15*raw(p);
  p=m*p*2.07;n+=.075*raw(p);
  return n+.035*raw(m*p*2.2);
}
float ridge(float n){return 1.-abs(2.*n-1.);}
vec3 photosphere(vec3 n,float mu){
  float convection=mix(1.,.44,giant);
  float drift=time*.12;
  vec3 u=n*convection;
  // Smooth latitude-dependent shear, with separate granular and magnetic
  // coordinate fields. All textures are attached to points in 3D.
  u.xz=turn(.27*n.y*n.y*sin(time*.13))*u.xz;
  vec3 p=u*5.+vec3(0.,0.,drift*.13);
  float cells=octave(p);
  float belt=raw(p*1.7);
  vec3 curl=vec3(cells-.5,belt-.5,raw(p.yzx+drift*.35)-.5);
  vec3 flow=u+curl*.112;
  float scale=mix(1.,.48,giant);
  float broad=octave(17.*flow+drift*.57);
  float network=raw(flow*44.+vec3(0.,-drift,0.));
  float tiny=raw(flow*137.+drift*.29);
  float bead=raw((flow+.0011*curl)*321.+drift*.59);
  float grainCell=smoothstep(.23,.67,tiny*.52+bead*.29+network*.19);
  float lanes=smoothstep(.70,.985,ridge(network))*(.2+.8*bead);
  float quiet=.36+grainCell*.72+lanes*.21+.18*bead;
  float turbulence=(cells-.5)*1.24+(broad-.5)*1.04+(network-.5)*.34;
  float structure=quiet+turbulence*(1.05+giant*.88);
  float flares=octave(flow*7.3+vec3(.03,0.,.007)*time);
  float activeBelt=smoothstep(.08,.24,abs(n.y))*(1.-smoothstep(.45,.81,abs(n.y)));
  float groups=smoothstep(.61,.83,flares+.09*(broad-.5))*activeBelt;
  float dark=smoothstep(.68,.85,flares+.13*(network-.5)+.08*(cells-.5))*activeBelt;
  float spots=groups*pow(max(0.,1.-ridge(network)),2.);
  float bright=smoothstep(.48,.82,cells)*smoothstep(.34,.82,broad);
  float power=clamp(.88*structure-.56*groups-.77*dark-.45*spots+1.23*bright,.05,2.43);
  power=mix(power,1.+.25*(power-1.),exposed);
  float limb=.36+.67*sqrt(mu);
  vec3 hue=mix(tint*tint,tint,clamp(power-.62,.0,1.));
  vec3 col=hue*limb*(.38+1.12*power);
  col+=pow(max(vec3(.0),tint),vec3(.32))*(.105+.14*exposed)*pow(power,2.)*limb;
  col+=tint*pow(1.-mu,5.)*(.32+.49*tiny);
  col=1.-exp(-col*1.28);
  float band=smoothstep(0.,.65,cold)*.4;
  col=mix(col,col*vec3(1.,.9,.72),band*scale);
  return col;
}
vec3 cutaway(vec2 q,float r,vec3 outer){
  // A schematic radial section. It conveys the center composition without
  // claiming that the radius of any boundary is available in the track.
  float off=q.x+.26*q.y;
  if(off<-.06)return outer;
  float k=smoothstep(-.06,-.04,off);
  float a=atan(q.y,q.x+.000001);
  vec3 plane=vec3(q*7.,time*.061);
  float cells=octave(plane*3.3);
  float streams=raw(vec3(cos(a)*21.,sin(a)*21.,r*27.-time*.7));
  float edge=abs(r-.275),second=abs(r-.695);
  float ring=exp(-edge*92.)+.77*exp(-second*129.)+.42*exp(-abs(r-.896)*143.);
  float fuzz=(cells-.5)*.1;
  vec3 heart=mix(vec3(1.,1.,.84),vec3(1.,.61,.22),smoothstep(.03,.26,r+fuzz));
  vec3 mantle=vec3(1.,.43,.086)*(.58+.61*cells+.27*streams);
  vec3 envelope=mix(vec3(.68,.086,.039),tint*.58,smoothstep(.63,.93,r));
  envelope*=.24+.86*cells+.56*streams;
  vec3 col=mix(heart,mantle,smoothstep(.257,.295,r+fuzz*.2));
  col=mix(col,envelope,smoothstep(.674,.711,r+fuzz*.24));
  col=mix(col,outer*.85,smoothstep(.90,.96,r));
  col*=1.-.42*exp(-abs(off+.035)*38.);
  col+=vec3(1.,.84,.41)*ring*.66;
  col+=tint*.26*exp(-abs(off+.05)*155.);
  return mix(outer,col,k);
}
vec3 corona(vec2 q,float r,float mu){
  float height=max(0.,r-.993),a=atan(q.y,q.x+.000001);
  vec3 d=frame*vec3(cos(a),sin(a),0.);
  float angular=raw(d*17.+time*.1);
  float radial=raw(d*49.+vec3(r*3.-time*.4,0.,0.));
  float stream=raw(d*108.+.65*angular+vec3(0.,r*8.-time*.5,0.));
  float flake=smoothstep(.18,.71,stream*.7+radial*.3);
  float cap=octave(d*6.2+time*.033);
  float haze=exp(-height*(4.3+4.*cap))*.58+exp(-height*1.51)*.126;
  float jets=pow(max(.0,angular),2.)*(.17+flake)*exp(-height*5.6);
  float small=exp(-height*(50.-39.*radial))*(.43+flake*.86);
  vec3 c=tint*tint*.68+tint*.18;
  return (c*(haze+.56*jets+small)+tint*.46*exp(-height*87.))*(1.-mu);
}
vec4 nursery(vec2 coord){
  // The inclined disk has both a front and back pass. Gas behind the
  // star is occluded. A slight warp is progressive with radius.
  vec2 p=turn(-.31-.19*sin(head.x))*coord;
  float h=.25+.45*sin(head.y);
  float puff=mix(.087,.17,smoothstep(.2,1.,abs(p.x)));
  vec2 diskPos=vec2(p.x,p.y/max(.099,abs(h)+puff));
  float r=length(diskPos),a=atan(diskPos.y,diskPos.x+.00001);
  float pattern=a+.42*time/pow(.39+r,.86)-3.2*log(.18+r);
  vec3 t=vec3(cos(pattern)*3.,sin(pattern)*3.,r*17.);
  float plume=octave(t*.56),detail=octave(t+vec3(.0,.0,r*13.));
  float stream=raw(3.2*t+detail);
  float stripe=smoothstep(.27,.73,detail*.68+stream*.32);
  float wave=1.+.34*cos(16.*r+3.*a+detail*2.);
  float fall=exp(-max(.0,r-.14)*2.5)*(1.-smoothstep(.54,1.45,r));
  vec3 hot=mix(vec3(1.,.25,.035),vec3(1.,.92,.64),exp(-8.*max(0.,r-.105)));
  vec3 coldGas=mix(vec3(.23,.14,.14),vec3(.36,.54,.74),plume);
  vec3 color=mix(hot,coldGas,smoothstep(.21,.85,r));
  float opacity=clamp((.19+stripe*1.02+detail*.32)*wave*fall,0.,1.);
  opacity*=smoothstep(.061,.14,r);
  return vec4(color*(.41+plume+.69*stripe)*opacity,opacity);
}`;

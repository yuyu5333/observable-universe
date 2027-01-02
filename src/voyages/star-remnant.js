'use strict';
// Gas, color mapping, and the possible core-collapse branch are artistic.
// Sample nested 3D shells in an expanding local frame to keep filaments
// attached to the ejecta as the observer rotates.
const lifeRemnantGLSL=`
vec3 shellLight(vec2 q,float growth){
  float size=mix(.18,.372,growth);
  vec2 p=q/size;
  if(dot(p,p)>3.35)return vec3(0.);
  vec3 total=vec3(0.);
  float sn=massive;
  // Look through an expanding, corrugated volume. The same irregular
  // structures are sampled on both sides as the observer turns.
  vec3 scale=mix(vec3(.82,1.27,1.15),vec3(.92,1.04,1.04),sn);
  vec3 dir=shellFrame[2]*scale;
  vec3 org=(shellFrame*vec3(p,0.))*scale;
  float center=dot(org,dir)/dot(dir,dir);
  vec3 axis=org-center*dir;
  float radial=length(axis);
  float fading=1.-smoothstep(1.15,1.52,radial);
  if(fading<=.0)return vec3(0.);
  float twist=.025*expansion;
  float depth=sqrt(max(0.,1.96-dot(axis,axis)))/length(dir);
  for(int i=0;i<13;i++){
    float z=(float(i)-6.)/6.5;
    vec3 pos=axis+dir*(z*depth);
    float r=length(pos);
    vec3 u=pos*2.75+vec3(.08,twist*.33,1.);
    vec3 swirl=vec3(raw(u),raw(u.yzx+3.2),raw(u.zxy+7.2))-.5;
    vec3 f=u+swirl*.75;
    float billow=octave(f*1.91);
    float fine=octave(5.3*f+billow*1.52);
    float grainy=raw(f*26.7+fine*2.);
    float disturbance=mix(.49,1.26,sn);
    float distortion=disturbance*(.41*swirl.x+.4*(billow-.47)+.18*(fine-.44));
    float h=r+distortion;
    float skin=exp(-13.*abs(h-.91))+.44*exp(-11.*abs(h-.67));
    float outer=exp(-abs(h-.94)*6.6);
    float clump=smoothstep(.25,.79,.55*fine+.29*grainy+.32*billow);
    float web=pow(ridge(.55*billow+.39*fine+.06*grainy),12.);
    float filament=pow(ridge(fine+.21*swirl.z),26.);
    float threads=web*.71+filament*(.5+clump*1.45);
    float knots=smoothstep(.39,.82,fine+.27*swirl.y)*smoothstep(.31,.92,grainy);
    float gas=(skin+.43*outer)*(.09+clump*.17+threads*(.09+.94*knots)+knots*.57);
    gas*=smoothstep(.28,.92,radial+.26*swirl.y)*.89+.11;
    float strands=exp(-abs(swirl.x+.41*swirl.z+.092*(fine-.46))*91.);
    float veins=outer*strands*(.15+1.15*clump)*smoothstep(.31,.84,radial);
    vec3 red=mix(vec3(.78,.07,.066),vec3(1.52,.63,.17),billow);
    vec3 blue=mix(vec3(.055,.21,.94),vec3(.098,1.23,.97),clump);
    float ion=mix(smoothstep(.61,1.02,h+swirl.z*.41),
                  smoothstep(.47,.75,.41*billow+.52*fine+.23*grainy+.21*swirl.x),sn);
    vec3 color=mix(blue,red,ion);
    total+=gas*(color+knots*.17);
    total+=mix(vec3(.24,.84,.76),vec3(1.28,.26,.045),sn)*veins;
    // Diffuse light and fine threads inside the shell.
    float inner=exp(-3.82*r*r)*(.26+web+.31*clump);
    total+=mix(vec3(.006,.091,.14),vec3(.047,.078,.155),sn)*inner;
  }
  return total*fading*depth*mix(.86,.59,sn);
}
vec3 windLight(vec2 q,float r){
  float a=atan(q.y,q.x+.0001);
  vec3 n=frame*vec3(cos(a),sin(a),0.);
  float path=log(1.+r);
  float w=raw(12.*n+path+time*.021);
  float d=octave(n*5.+vec3(path*8.-time*.19,w,0.));
  float trails=raw(n*62.+vec3(path*6.,time*.19,0.));
  float sweep=exp(-max(0.,r-1.)*1.69);
  return vec3(1.,.33,.074)*sweep*(.09+.39*d*d+.34*w*trails);
}
vec3 blastLight(vec2 q){
  float dt=max(.0,time-78.28),r=length(q);
  float radius=.13+min(dt,10.)*.043;
  vec3 axis=frame*normalize(vec3(q,.001));
  float variation=octave(axis*4.+vec3(r,r*.8,dt*.1));
  float spread=radius*(1.+.68*shock*(variation-.5));
  float wave=abs(r-spread);
  float ripple=raw(axis*62.+dt*.027);
  float k=smoothstep(.01,1.35,dt)*(1.-smoothstep(4.2,11.,dt));
  vec3 gas=vec3(1.,.34,.068)*k*exp(-wave*20.)*(.38+1.76*ripple);
  gas+=vec3(.93,.73,.51)*k*exp(-wave*123.)*(.12+ripple);
  // A single resolved expansion and decay, with no repeated strobes.
  gas+=vec3(1.,.74,.43)*flash*(4.*exp(-4.3*r)+.15*exp(-r)+6.*exp(-18.*r));
  gas+=vec3(.53,.82,1.)*flash*exp(-abs(q.y)*172.)*exp(-2.8*r);
  return gas;
}
vec3 pulsarLight(vec2 q){
  vec2 v=turn(.44+.15*sin(time*1.8)+head.x*.34)*q;
  float p=abs(v.y),x=abs(v.x);
  float thickness=.004+.084*p;
  float power=.54+.46*pow(.5+.5*sin(time*2.7),3.);
  float jet=exp(-x/thickness)*exp(-4.6*p)*power;
  float line=exp(-x/(.002+.022*p))*exp(-8.6*p);
  float ring=length(v*vec2(1.,3.8));
  float disc=exp(-ring*14.)*(.48+.42*cos(ring*162.+time*1.24));
  vec3 beams=vec3(.22,.65,1.)*(jet*2.52+line*1.32+disc);
  beams+=vec3(.38,.52,1.)*exp(-length(q)*8.)*.31;
  return beams;
}`;

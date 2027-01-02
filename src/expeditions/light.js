'use strict';
// Distinct surface illumination for low-altitude planetary exploration.
// Rock texture, dunes, atmosphere and material response are illustrative.
function fieldAxes(q){
  const phase=size=>q.n.map(v=>v*q.radius-size*round(v*q.radius/size));
  return {fine:phase(4096),wide:phase(262144),frame:[...q.e,...q.n,...q.s]};
}
const polarShader=`
  uniform sampler2D auroraMap;
  uniform float auroraBearing;
  vec3 polarSample(vec3 ray,float level){
    float yaw=atan(ray.x,-ray.z)+auroraBearing;
    vec2 st=vec2(.5+yaw*.159154943,asin(clamp(ray.y,0.,1.))*.636619772);
    return textureLod(auroraMap,st,level).rgb;
  }
`;
const expeditionShader=polarShader+`
  uniform vec4 environment;
  uniform vec2 solar;
  uniform vec4 groundVehicle;
  uniform mat3 worldFrame;
  uniform vec3 nearPhase,widePhase;
  uniform vec4 orbitFrame,crop0,crop1,crop2;
  uniform vec3 toneWeights;
  uniform sampler2D orbit0,orbit1,orbit2;
  // Reduce cell origins in double precision on the CPU. The periods
  // contain an integer number of repeats of every texture frequency.
  vec3 surfaceOffset(float radius){
    float a=dot(world.xz,world.xz)/(radius*radius);
    float k=1.-a/6.;
    return worldFrame*vec3(world.x*k,-.5*radius*a*(1.-a/12.),world.z*k);
  }
  vec2 sandAxis(vec3 v){return vec2(v.x-v.z,v.y);}
  vec2 flowAxis(vec3 v){return vec2(v.x+v.y,v.z-v.y);}
  float fineStep(float scale){return round(4096.*scale)/4096.;}
  float wideStep(float scale){return round(262144.*scale)/262144.;}
  float terrainNoise(vec2 p){
    return texture(grain,p/256.).w;
  }
  vec4 fieldGrain(vec3 p,float scale){
    vec3 a=worldFrame[1]*worldFrame[1];
    a*=a;a*=a;
    // Use the strongest projection alone on most of a hemisphere.
    // Cross-fade the planes at high latitudes and diagonal meridians.
    a=max(a-.00005,vec3(0.));a/=a.x+a.y+a.z;
    vec4 g=vec4(0.);
    p*=scale;
    if(a.x>0.)g+=a.x*texture(grain,p.yz);
    if(a.y>0.)g+=a.y*texture(grain,p.zx);
    if(a.z>0.)g+=a.z*texture(grain,p.xy);
    return (g-.5)*inversesqrt(dot(a,a))+.5;
  }
  float fieldAngle(vec2 point,vec2 wave){
    const float unit=6.28318531/4096.;
    return dot(point,unit*round(wave/unit));
  }
  float alienIce(){return 1.-smoothstep(-.21,.08,environment.y);}
  float alienDay(){return smoothstep(-.075,.375,environment.y);}
  vec3 alienMist(vec3 rgb,vec3 view){
    float d=length(eye-world);
    float thickness=.00029/(1.+.00275*max(0.,environment.z-110.));
    float valley=exp(-max(0.,world.y+groundVehicle.x+80.)*.011);
    float depth=1.-exp(-d*thickness*(1.+1.155*valley));
    float line=pow(max(0.,dot(-view,sun)),6.);
    vec3 twilight=mix(vec3(.531,.287,.394),vec3(1.,.568,.343),line);
    vec3 noon=mix(vec3(.823,.506,.298),vec3(1.,.832,.508),line);
    vec3 vapor=mix(mix(twilight,noon,alienDay()),vec3(.139,.251,.393),alienIce());
    vapor+=valley*mix(vec3(.071,.013,.011),vec3(-.031,.089,.065),alienIce());
    vapor=mix(vapor,vec3(.84,.874,1.),environment.w*(.31+.6*line));
    return mix(rgb,vapor,depth);
  }
  float alienDaylight(){
    float distant=smoothstep(83.,562.,length(eye-world));
    return mix(groundVehicle.z,groundVehicle.y,distant);
  }
  vec3 alienSoil(vec3 n,vec3 view,float lit,out LampSoil sampleSoil){
    vec3 relative=surfaceOffset(6371000.);
    vec2 p=sandAxis(nearPhase+relative),a=flowAxis(nearPhase+relative);
    vec4 silt=fieldGrain(nearPhase+relative,fineStep(2.84));
    vec4 gravel=fieldGrain(nearPhase+relative,fineStep(.487));
    vec4 stone=fieldGrain(nearPhase+relative,fineStep(.069));
    vec4 limb=fieldGrain(nearPhase+relative,fineStep(.008));
    float flow=terrainNoise(p*.125)+.53*terrainNoise(a*.1875);
    float ridge=terrainNoise(a*1.75+.48*flow);
    float crest=(world.y+groundVehicle.x)*.941+fieldAngle(p,vec2(.136,.246))+flow*.92+ridge*.08;
    float stratum=cos(crest*3.)*.56+sin(crest*11.)*.28+sin(crest*46.)*.16;
    float edge=1.-smoothstep(.015,.223,abs(sin(crest*3.)));
    float glass=smoothstep(.34,.845,.39*flow+.24*ridge+.24*stone.z+.13*(n.y-.7));
    float plain=1.-smoothstep(-80.,-74.,world.y+groundVehicle.x+.73*flow);
    float fracture=1.-smoothstep(.013,.036,abs(terrainNoise(a*.375+ridge*.032)-.48));
    vec2 noise=(silt.xy-.5)*.63+(gravel.xy-.5)*.713+(stone.xy-.5)*.482+(limb.xy-.5)*.349;
    vec3 facet=normalize(n+vec3(noise.x,0.,noise.y)*(.64+.43*glass));
    float light=max(0.,dot(facet,sun))*lit;
    float up=clamp(.12+.88*facet.y,0.,1.);
    float sheen=pow(clamp(1.-dot(view,facet),0.,1.),4.);
    float glint=pow(max(0.,dot(reflect(-sun,facet),view)),36.)*lit;
    float sand=dot(vec4(silt.z,gravel.z,stone.z,limb.z)-.5,vec4(.312,.273,.282,.247));
    float gain=clamp(1.+1.37*sand+.165*stratum+.098*edge,.39,1.57);
    gain=mix(gain,1.+sand*1.18+.164*fracture+.046*stratum,plain);
    vec3 dark=mix(vec3(.19,.159,.203),vec3(.594,.413,.352),.62*glass+.38*ridge);
    vec3 snow=mix(vec3(.167,.284,.419),vec3(.667,.869,.932),.73*glass+.27*up);
    float ice=alienIce(),day=alienDay(),pulse=environment.w;
    vec3 pigment=mix(dark,snow,ice);
    pigment=mix(pigment,mix(vec3(.315,.258,.288),vec3(.34,.572,.714),ice),plain*(1.-.22*glass));
    vec3 key=mix(vec3(1.52,1.025,.67),vec3(.325,.426,.578),ice);
    vec3 ambient=mix(vec3(.403,.379,.622),vec3(.169,.337,.501),ice);
    ambient+=day*vec3(.12,.043,-.078)+(1.-groundVehicle.y)*vec3(.052,.079,.116);
    vec3 reflection=mix(vec3(1.,.541,.21),vec3(.21,.7,.953),ice);
    float starward=pow(max(0.,dot(-view,sun)),8.);
    key=mix(key,vec3(2.76,2.49,2.51),pulse);
    ambient+=pulse*vec3(.21,.234,.25);
    ambient+=vec3(.099,.032,.062)*(groundVehicle.y-groundVehicle.z);
    reflection=mix(reflection,vec3(1.49,1.51,1.72),pulse);
    sampleSoil=LampSoil(.64*pigment*gain,facet);
    vec3 rgb=pigment*gain*(ambient*(.49+.53*up)+key*sqrt(light));
    rgb+=reflection*(.163*sheen*starward*lit+glint*(.135+.47*glass));
    // A broken reflective crust collects low, grazing light.
    float sheenAngle=pow(1.-clamp(dot(view,n),0.,1.),3.);
    vec3 film=normalize(n*.52+vec3(noise.x*.113,.48,noise.y*.137));
    float reflected=max(0.,dot(reflect(-sun,film),view));
    float streak=pow(max(0.,dot(view.xz/max(.001,length(view.xz)),-normalize(sun.xz))),32.);
    vec3 tide=mix(vec3(.292,.115,.136),vec3(.041,.207,.238),ice);
    float glitter=pow(reflected,94.)+pow(reflected,1446.)*1.7;
    vec3 aurora=vec3(0.);
    if(groundVehicle.w>0.&&plain>.01&&sheenAngle>.008){
      vec3 reflectedSky=reflect(-view,film);
      aurora=polarSample(reflectedSky,3.5-.9*glass)*groundVehicle.w*.86;
    }
    rgb+=plain*sheenAngle*(tide+aurora+reflection*(.257*streak+glitter)*lit)*gain;
    rgb=mix(rgb,rgb*vec3(.651,.765,.817),ice*(.55+.45*plain));
    return alienMist(rgb,view);
  }
  vec3 alienEquipment(vec3 rgb,vec3 n,vec3 view,vec3 base,float type){
    float ice=alienIce(),pulse=environment.w;
    float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
    vec3 bounce=mix(vec3(.225,.123,.109),vec3(.024,.155,.271),ice);
    if(type>6.5&&type<7.5){
      float snow=smoothstep(.37,.98,n.y);
      rgb*=mix(vec3(.76,.532,.511),vec3(.435,.609,.813)+snow*.33,ice);
      rgb+=bounce*(.21+.19*rim);
    }else{
      rgb*=mix(vec3(1.,.818,.762),vec3(.43,.712,1.),ice);
      rgb+=base*bounce+rim*mix(vec3(.27,.087,.027),vec3(.11,.36,.51),ice);
    }
    // Diffuse skylight has no preferred azimuth on the night side.
    float sky=(1.-groundVehicle.y)*(.5+.5*max(0.,n.y));
    rgb+=sky*base*vec3(.22,.37,.52);
    rgb+=(groundVehicle.y-groundVehicle.z)*base*vec3(.17,.126,.16)*(.74+.26*n.y);
    return alienMist(rgb+pulse*vec3(.43,.482,.61)*rgb,view);
  }
  float marsContact(vec2 p){
    if(dot(groundVehicle.zw,groundVehicle.zw)<.1)return 1.;
    vec2 d=p-groundVehicle.xy;
    if(dot(d,d)>14.)return 1.;
    float side=abs(dot(d,groundVehicle.zw));
    float row=dot(d,vec2(-groundVehicle.w,groundVehicle.z));
    float under=exp(-1.28*side*side-.67*row*row);
    float flank=max(0.,abs(side-1.06)-.144);
    float foot=min(abs(row+1.095),abs(row-1.165));
    float middle=max(0.,abs(side-1.185)-.144);
    float contact=min(flank*flank+foot*foot,middle*middle+(row-.09)*(row-.09));
    return (1.-.44*under)*(1.-.74*exp(-56.*contact));
  }
  vec3 marsMist(vec3 rgb,vec3 view){
    float d=length(eye-world);
    float thin=mix(1.,.41,smoothstep(1000.,16900.,environment.w));
    float column=d*.000168*thin/(1.+.00248*max(0.,environment.z-140.));
    float amount=1.-exp(-column);
    vec3 dust=vec3(.954,.701,.51);
    if(environment.y>1.5){
      float line=max(0.,dot(-view,sun));
      dust=mix(vec3(.715,.416,.351),vec3(.506,.641,.762),pow(line,13.));
    }
    vec3 afterglow=vec3(.325,.215,.253);
    dust=mix(dust,afterglow,solar.y);
    return mix(rgb,dust,amount);
  }
  // A second-order tangent projection into the co-registered orthoimage.
  // Original illumination is part of the measured digital number. Treat
  // it as a gentle texture cue, never as an albedo or height measurement.
  vec2 orbitalLayer(vec2 data,vec2 grid,vec4 crop,sampler2D survey,float strength){
    if(crop.z==0.)return data;
    vec2 uv=(grid-crop.xy)*crop.zw;
    vec2 edge=min(uv,1.-uv);
    float weight=strength*smoothstep(.002,.030,min(edge.x,edge.y));
    float dn=texture(survey,uv).r;
    return mix(data,vec2(dn,1.),weight);
  }
  vec2 marsTone(){
    if(orbitFrame.z==0.)return vec2(0.);
    float k=orbitFrame.w;
    vec2 grid=orbitFrame.xy+vec2(world.x*orbitFrame.z*(1.-world.z*k),world.z+.5*world.x*world.x*k);
    vec2 data=orbitalLayer(vec2(0.),grid,crop0,orbit0,toneWeights.x);
    data=orbitalLayer(data,grid,crop1,orbit1,toneWeights.y);
    data=orbitalLayer(data,grid,crop2,orbit2,toneWeights.z);
    return vec2(data.x/max(.0001,data.y),data.y*(1.-smoothstep(650.,4400.,environment.z)));
  }
  vec3 marsSoil(vec3 n,vec3 view,float lit,out LampSoil sampleSoil){
    vec3 relative=surfaceOffset(3396190.);
    vec2 p=sandAxis(nearPhase+relative),a=flowAxis(nearPhase+relative);
    vec2 plates=sandAxis(widePhase+relative),folds=flowAxis(widePhase+relative);
    float ridge=terrainNoise(p*.4375);
    float trough=terrainNoise(a*.0625+ridge*.165);
    float spots=terrainNoise(p*3.6875+a*.125);
    float variation=.41*ridge+.32*trough+.27*spots;
    vec4 fine=fieldGrain(nearPhase+relative,fineStep(2.81));
    vec4 dust=fieldGrain(nearPhase+relative,fineStep(.61));
    vec4 grit=fieldGrain(nearPhase+relative,fineStep(.127));
    vec4 bed=fieldGrain(nearPhase+relative,fineStep(.0141));
    float sand=smoothstep(.28,.66,.53*variation+.47*bed.z);
    float line=fieldAngle(a,vec2(.0,18.7))+3.2*ridge+1.3*sin(fieldAngle(a,vec2(2.2,.8)))+.65*sin(fieldAngle(a,vec2(8.2,0.)));
    float wave=(sin(line)+.42*sin(2.*line))*(1.-smoothstep(1.,3.1,fwidth(line)))*sand;
    vec2 rough=(fine.xy-.5)*.79+(dust.xy-.5)*.65+(grit.xy-.5)*.47+(bed.xy-.5)*.23;
    float speck=1.;
    if(shadowSpan<1.){
      // Resolve sub-millimeter highlights without moving the DEM.
      vec4 chips=fieldGrain(nearPhase+relative,fineStep(9.8));
      vec4 sandGrain=fieldGrain(nearPhase+relative,fineStep(24.4));
      rough+=(chips.xy-.5)*.61+(sandGrain.xy-.5)*.37;
      speck=clamp(1.+.69*(chips.z-.50)+.34*(sandGrain.w-.5),.56,1.37);
      vec3 tube=world-shadowCenter;
      float along=clamp(dot(tube,sampleAxis),-.086,.086);
      float dist=length(tube-along*sampleAxis);
      float radius=mix(.011,.014,smoothstep(.06,.08,abs(along)));
      speck*=.56+.44*smoothstep(radius,.036,dist);
    }
    vec3 micro=normalize(n+vec3(rough.x-.078*wave,0.,rough.y+.112*wave));
    float upper=smoothstep(75.,3400.,environment.z);
    vec3 normal=normalize(vec3(n.x*(1.+3.6*upper),n.y,n.z*(1.+3.6*upper)));
    float dotSun=max(0.,dot(mix(micro,normal,upper),sun));
    float light=sqrt(dotSun)*lit;
    float grains=dot(vec4(fine.z,dust.z,grit.z,bed.z)-.5,vec4(.38,.39,.33,.232));
    float tone=clamp(1.+grains*.73+.034*wave,.52,1.37)*speck;
    vec3 ochre=mix(vec3(.651,.385,.237),vec3(.887,.605,.409),sand);
    vec3 stone=mix(vec3(.443,.301,.237),vec3(.708,.476,.329),variation);
    float bedrock=smoothstep(.54,.92,1.-sand+.155*(grit.z-.44)+.17*(spots-.6));
    vec3 base=mix(ochre,stone,.404*bedrock);
    float elevation=world.y+environment.w+dot(world.xz,world.xz)*(.5/3396190.);
    if(upper>0.){
      float dust=texture(grain,plates*wideStep(.000004)+.007*texture(grain,folds*wideStep(.000009)).z).w;
      float beds=texture(grain,folds*wideStep(.000011)+dust*.0009).w;
      float drift=texture(grain,plates*wideStep(.00005)+.000117*elevation).w;
      float shadows=.148*sin(elevation*.0035)+.052*sin(elevation*.032)+.031*sin(elevation*.0708);
      float feature=.52*(dust-.5)+.31*(beds-.5)+.19*(drift-.5);
      vec3 plateau=mix(vec3(.604,.287,.19),vec3(.833,.52,.342),smoothstep(-.42,.55,feature-shadows));
      vec3 wash=plateau*clamp(.92+.27*feature+.38*shadows,.64,1.21);
      base=mix(base,wash,upper);
    }
    // Synthetic strata and talus only influence material response,
    // never the elevation, landing normal or measurement readout.
    float slope=1.-smoothstep(.914,.998,n.y);
    float rugged=fieldGrain(widePhase+relative,wideStep(.000098)).w;
    float joint=fieldGrain(widePhase+relative,wideStep(.00036)).w;
    float flake=texture(grain,folds*wideStep(.000056)+.00018*elevation).z;
    float width=fwidth(elevation);
    float stratum=elevation+.31*ridge+2.23*joint+21.4*rugged;
    float crust=.078*sin(.187*stratum+.88*joint)*(1.-smoothstep(6.,23.,width));
    crust+=.074*sin(1.754*stratum+.482*trough)*(1.-smoothstep(.65,2.1,width));
    crust+=.050*sin(.061*stratum+joint)*(1.-smoothstep(18.,55.,width));
    float ledge=fieldGrain(widePhase+relative,wideStep(.000023)).w;
    float plateside=clamp(.49*rugged+.32*joint+.18*flake+.59*ledge+crust-.32,0.,1.);
    vec3 outcrop=mix(vec3(.217,.106,.079),vec3(.61,.363,.231),plateside);
    float bare=clamp(slope*(1.23-.61*joint)+.88*max(0.,.97-n.y),0.,1.);
    base=mix(base,outcrop,bare);
    tone*=1.+.34*crust*bare;
    base*=1.+.12*(rugged-.5)+.095*(joint-.5);
    vec2 orbital=marsTone();
    float dn=orbital.x;
    float range=length(eye-world);
    float distanceMix=smoothstep(3.,90.,range);
    // The ochre hue and sub-meter material are illustrative. At long
    // range the measured pattern dominates the procedural variation.
    float wash=smoothstep(.278,.676,dn);
    float gain=clamp(1.+(dn-.45)*(.56+.76*distanceMix),.47,1.39);
    vec3 observed=mix(vec3(.518,.345,.255),vec3(.716,.503,.362),wash);
    observed=mix(observed,base*.91,.26-.15*distanceMix);
    base=mix(base*(.926-.059*light),observed*gain,orbital.y);
    tone=mix(tone,1.,orbital.y*(.19+.57*distanceMix));
    float haze=.92+.08*n.y;
    vec3 bounce=vec3(.386,.364,.375)*haze;
    vec3 direct=vec3(1.015,.947,.833)*light;
    if(environment.y>1.5){
      bounce=vec3(.45,.41,.416)*haze;
      direct=vec3(1.02,.84,.66)*light;
    }
    bounce+=solar.y*vec3(-.11,.03,.18);
    sampleSoil=LampSoil(.64*base*tone,micro);
    return marsMist(base*(bounce+direct)*tone*marsContact(world.xz),view);
  }
  vec3 marsEquipment(vec3 rgb,vec3 n,vec3 view,vec3 base,float type,float shadowing){
    if(type>6.5&&type<7.5){
      float tilt=n.y*.5+.5;
      float layers=terrainNoise(sandAxis(nearPhase+surfaceOffset(3396190.))*12.);
      vec3 dust=mix(vec3(.39,.278,.235),vec3(1.04,.711,.509),tilt*.68+layers*.32);
      rgb=rgb*dust+vec3(.056,.034,.027)*tilt;
    }else{
      float fill=.14+.092*max(0.,-n.y);
      rgb=rgb*vec3(.964,.936,.892)+base*fill*vec3(1.,.78,.64);
      if(environment.y>1.5)rgb=rgb*vec3(.894,.869,.881)+base*vec3(.006,.032,.055);
      rgb+=base*solar.y*vec3(.093,.21,.36)*(.7+.3*max(0.,n.y));
    }
    return marsMist(rgb,view);
  }
`;
function setExpeditionUniforms(gl,u,s){
  const p=s.planet,o=p&&s.spots[0];
  if(p){
    const a=p.axes?.q===p.origin?p.axes:p.axes={q:p.origin,...fieldAxes(p.origin)};
    gl.uniform3fv(u.nearPhase,a.fine);gl.uniform3fv(u.widePhase,a.wide);
    gl.uniformMatrix3fv(u.worldFrame,false,a.frame);
  }
  if(p?.id==='mars')paintMarsTones(gl,u,s);
  else gl.uniform4f(u.orbitFrame,0,0,0,0);
  gl.uniform2f(u.solar,s.solar?.daylight??1,s.solar?.night||0);
  const study=s.solar?(s.solar.altitude<.174?2:0):s.light;
  if(p?.beacon)gl.uniform4f(u.environment,2,p.beacon[1],s.flight?.height||0,p.burst);
  else gl.uniform4f(u.environment,p?1:0,study,s.flight?.height||0,s.ground?.ref||0);
  if(p?.beacon)gl.uniform4f(u.groundVehicle,s.ground.ref,p.daylight,bRidgeLight(s),p.lights?.gain||0);
  else if(o)gl.uniform4f(u.groundVehicle,o.x,o.z,cos(p.heading),sin(p.heading));
  else gl.uniform4f(u.groundVehicle,0,0,0,0);
}

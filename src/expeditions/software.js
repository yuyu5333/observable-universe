'use strict';
// The software rasterizer uses the same camera, elevations, stone
// geometry and directional light. Mix simpler pigments per visible pixel.
function fieldPalette(s,c){
  const p=s.planet,alien=!!p.beacon,ice=p.night||0,day=p.day||0,pulse=p.burst||0;
  const sky=s.solar?.night??(1-(p.daylight??1));
  const [lx,ly,lz]=s.sun;
  const warm=s.solar?s.solar.altitude>=.174:s.light!==2;
  const h=s.flight?.height||0;
  const haze=(alien?.000325:.000164)/(1+.0026*max(0,h-125));
  const vapor=alien?[lerp(152+51*day,35,ice),lerp(73+47*day,64,ice),lerp(98-32*day,99,ice)]:
    warm?[243,180,134]:[182,106,89];
  if(s.solar?.night){
    for(let i=0;i<3;i++)vapor[i]=lerp(vapor[i],[84,57,68][i],sky);
  }
  const [r0,g0,b0]=vapor;
  const flareR=alien?93*(1-day*.54)*(1-ice)+pulse*18:warm?0:-54;
  const flareG=alien?73*(1-day*.53)*(1-ice)+pulse*64:warm?0:57;
  const flareB=alien?12*(1-ice)+pulse*102:warm?0:107;
  const [x0,y0,z0]=c.eye,spot=s.spots[0];
  const lead=spot?sin(p.heading):0,left=spot?cos(p.heading):0;
  // A single scratch value can be reused for terrain and equipment.
  const out=new Float64Array(3);
  function shade(x,y,z,r,g,b,brightness,light,shadow,grain,bed,type){
    let red,green,blue;
    const a=x-x0,d=y-y0,e=z-z0,dist2=a*a+d*d+e*e;
    const dist=sqrt(dist2),q=clamp((a*lx+d*ly+e*lz)/max(.001,dist));
    if(type===-1||type===8){
      const random=(grain-128)*.00221+(bed-128)*.00164;
      const incidence=light-1.13*random;
      const sun=sqrt(max(0,incidence))*(1-shadow);
      const factor=brightness/max(.145,.145+1.22*sqrt(max(0,light))*(1-shadow));
      if(alien){
        const glass=1-smooth((y+s.ground.ref+80)/6);
        const stone=walkNoise(x*.7,z*.7);
        const lith=clamp(.87+.48*stone+.31*random,.49,1.4)*factor;
        const reflection=glass*q**24*(1-shadow)*clamp(1-abs(d)/max(dist,.1));
        const sparkle=reflection*clamp(.56+grain*.004+stone*.33+random);
        const key=sun+.18*pulse;
        red=lerp((39+153*key+day*9)*lith+154*sparkle,(13+23*key+5*sky)*lith,ice);
        green=lerp((28+83*key)*lith+92*sparkle,(46+48*key+10*sky)*lith,ice);
        blue=lerp((43+48*key)*lith+56*sparkle,(85+89*key+13*sky)*lith,ice);
        red+=pulse*(42+36*key);
        green+=pulse*(46+103*key);
        blue+=pulse*(54+172*key);
      }else{
        let gain=clamp(1+.18*walkNoise(x*.41,z*.41)+.11*walkNoise(x*.045,z*.045),.82,1.21)*factor;
        if(spot&&abs(x-spot.x)<3&&abs(z-spot.z)<3){
          const u=(x-spot.x)*left+(z-spot.z)*lead,v=(z-spot.z)*left-(x-spot.x)*lead;
          gain*=1-.49*exp(-1.28*u*u-.67*v*v);
          const wheel=min(abs(v+1.095),abs(v-1.165),abs(v-.09));
          const side=max(0,abs(abs(u)-1.11)-.19);
          gain*=1-.72*exp(-56*(side*side+wheel*wheel));
        }
        red=(warm?75+196*sun:94+200*sun)*gain;
        green=(warm?47+124*sun:54+107*sun)*gain;
        blue=(warm?32+72*sun:38+66*sun)*gain;
      }
    }else if(type===7){
      const k=brightness+.14+.17*sky;
      red=r*k*(alien?.61-.19*ice:.95);
      green=g*k*(alien?.46+.19*ice:.66);
      blue=b*k*(alien?.47+.49*ice:.495);
    }else{
      brightness+=.21*sky;
      red=r*(brightness*(alien?1-.61*ice:1)+.172);
      green=g*(brightness*(alien?.86-.19*ice:.95)+.126);
      blue=b*(brightness*(alien?.78+.22*ice:.87)+.113+.15*ice);
    }
    if(dist>36){
      const amount=1-exp((36-dist)*haze),t=q*q*q*q*q*q*(s.solar?.daylight??1);
      red=lerp(red,r0+flareR*t,amount);
      green=lerp(green,g0+flareG*t,amount);
      blue=lerp(blue,b0+flareB*t,amount);
    }
    out[0]=red;out[1]=green;out[2]=blue;
    return out;
  }
  return shade;
}

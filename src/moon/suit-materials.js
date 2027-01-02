'use strict';
// The suit is neutral in sunlight. Filter the fabric and stitching by
// pixel footprint so thin threads disappear smoothly during a walk.
const suitSurfaceShader=`
    float thread(float phase){
      return cos(phase)*(1.-smoothstep(.72,3.26,fwidth(phase)));
    }
    float rectangle(vec2 p,vec2 halfSize){
      vec2 d=abs(p)-halfSize;
      return 1.-smoothstep(-.004,.004,max(d.x,d.y));
    }
    vec3 lifeSupport(vec2 p){
      vec3 color=vec3(.032,.089,.111)+p.y*.033;
      float ticks=step(.18,fract(p.x*18.));
      color+=vec3(.18,.76,.68)*ticks*rectangle(p-vec2(.385,.82),vec2(.33,.05));
      color+=vec3(.85,.72,.3)*rectangle(p-vec2(.861,.814),vec2(.068,.052));
      vec2 q=p*vec2(14.,7.);
      float grid=max(step(.968,fract(q.x)),step(.916,fract(q.y)));
      color+=vec3(.03,.103,.12)*grid;
      float f=fract(p.x*2.46);
      float wave=.407+.064*sin(6.28*f)+.225*exp(-760.*(f-.48)*(f-.48))-.155*exp(-335.*(f-.56)*(f-.56));
      color+=vec3(.23,.88,.94)*(1.-smoothstep(.01,.032,abs(wave-p.y)));
      color+=vec3(.54,.77,.87)*ticks*rectangle(p-vec2(.36,.134),vec2(.303,.02));
      return color;
    }
    vec3 orbitBadge(vec2 p){
      vec2 q=(p-.5)*2.;
      float d=length(q);
      float aa=max(fwidth(d),.013);
      vec3 paint=mix(vec3(.03,.1,.17),vec3(.05,.16,.21),q.y+.4);
      float arc=length(q-vec2(.02,-.73));
      paint=mix(paint,vec3(.45,.63,.68),1.-smoothstep(.74-aa,.74+aa,arc));
      paint+=vec3(.31,.51,.4)*(1.-smoothstep(0.,aa+.04,abs(arc-.79)));
      vec2 orb=mat2(.84,.54,-.54,.84)*q;
      float path=abs(length(orb*vec2(1.,3.2))-.697);
      paint=mix(paint,vec3(.24,.8,.79),1.-smoothstep(.034,.057+aa,path));
      vec2 a=abs(q-vec2(.22,.381));
      float star=sqrt(a.x)+sqrt(a.y);
      paint=mix(paint,vec3(.99,.87,.62),1.-smoothstep(.39,.49,star));
      paint=mix(paint,vec3(.73,.78,.79),1.-smoothstep(.021,.04+aa,abs(d-.884)));
      return mix(paint,vec3(.12,.21,.36),smoothstep(.93,.93+aa,d));
    }`;

'use strict';
// Sub-grid variation for the altitude camera. Sample a volume in Earth-fixed
// coordinates so that the pattern crosses both poles and the date line.
function orbitCloudTexture(){
  const rand=rng(938438),noise=new Uint8Array(64**3);
  for(let i=0;i<noise.length;i++)noise[i]=floor(rand()*256);
  return noise;
}
// Earth uses three independent source grids and one simulated atmosphere.
function makeEarthGPU(contextChanged){
  const fragment=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform float inverseDistance;
    uniform sampler2D daylight,lamps,weather;
    uniform highp sampler3D turbulence;
    uniform int mode;
    const float pi=3.14159265359;
    vec2 coord(vec3 n){
      float e=dot(n,east);
      float f=dot(n,front);
      float lon=abs(e)+abs(f)<1.e-7?0.:atan(e,f);
      return vec2(lon/(2.*pi),.5-asin(clamp(dot(n,north),-1.,1.))/pi);
    }
    vec2 cell(vec2 uv){
      return vec2(uv.x+.5/1440.,(uv.y*720.+.5)/721.);
    }
    // A wrapped longitude may jump by a full turn at a texture edge.
    // Remove that turn before choosing mip levels for the globe.
    vec2 wrap(vec2 d){return vec2(d.x-round(d.x),d.y);}
    float clouds(vec2 uv,vec2 dx,vec2 dy){
      return textureGrad(weather,cell(uv),dx,dy).r;
    }
    float detail(vec3 normal){
      vec3 p=vec3(dot(normal,front),dot(normal,east),dot(normal,north));
      float a=texture(turbulence,p*3.13).r-.5;
      vec3 q=p*7.61+a*vec3(.007,.013,-.004);
      float b=texture(turbulence,q).r-.5;
      float c=texture(turbulence,q.yzx*2.36+b*vec3(.011,-.018,.007)).r-.5;
      float d=texture(turbulence,p.zxy*43.).r-.5;
      return .57*a+.48*b+.36*c+.27*d;
    }
    void main(){
      float r=length(point);
      float pixel=max(fwidth(r),.0001);
      float z=sqrt(max(0.,1.-r*r));
      float q=inverseDistance;
      vec3 n=normalize(vec3(point*sqrt(1.-q*q),z+q));
      float light=dot(n,sun);
      float sky=smoothstep(-.24,.34,light);
      float limb=pow(max(0.,1.-z),2.35);
      vec2 geo=coord(n);
      vec2 uv=geo+vec2(.5,0.);
      vec2 dx=wrap(dFdx(uv)),dy=wrap(dFdy(uv));
      float edge=1.-smoothstep(1.-.5*pixel,1.+.5*pixel,r);
      float outer=max(0.,r-1.);
      float glow=(.10+.90*sky)*(.69*exp(-168.*outer)+.32*exp(-48.*outer));
      vec3 horizon=mix(vec3(.037,.18,.57),vec3(.51,.84,1.),exp(-139.*outer));
      float halo=mode==0?glow:0.;
      if(edge<=0.){
        finalColor=vec4(horizon*halo,halo);
        return;
      }
      // Expose night radiance in warm false color. A coarser sample of
      // the same VIIRS field gives each cluster its small surrounding glow.
      float city=textureGrad(lamps,uv,dx*.77,dy*.77).r;
      float pool=textureGrad(lamps,uv,dx*3.2,dy*3.2).r;
      float hot=pow(max(0.,city-.021),.91);
      vec3 lightMap=vec3(1.96,1.33,.58)*hot+vec3(.76,.34,.10)*max(0.,pool-.02);
      lightMap+=vec3(.0,.13,.28)*smoothstep(.43,.88,city);
      vec3 color;
      if(mode==2){
        color=vec3(.011,.029,.079)+lightMap+vec3(.024,.092,.20)*limb;
      }else{
        vec3 land=textureGrad(daylight,uv,dx*.81,dy*.81).rgb;
        float ocean=smoothstep(.017,.105,land.b-max(land.r,land.g))*(1.-smoothstep(.23,.61,land.r));
        land+=vec3(.002,.133,.261)*ocean;
        if(mode==1){
          color=land*(.83+.19*z)+vec3(.023,.07,.13)*limb;
        }else{
          // Intersect a second, slightly raised shell twice. The shadow
          // samples the layer toward the Sun. The observer looks through
          // a different point on the shell, especially near the limb.
          const float height=.004;
          vec3 eye=normalize(vec3(0.,0.,1.)-q*n);
          vec3 shell=normalize(n+eye*height/max(.22,z));
          vec2 cloudUV=coord(shell);
          vec2 shadowUV=coord(normalize(n+sun*height/max(.18,light)));
          float c=clouds(cloudUV,dx*.80,dy*.80);
          float shadow=clouds(shadowUV,dx,dy);
          float thick=clouds(geo,dx*3.3,dy*3.3);
          float cover=clamp(c*1.04+(c-thick)*.19,0.,.97);
          float relief=clamp(.91+.40*(c-shadow)+.14*(c-thick),.63,1.14);
          if(q>.52){
            // Keep cloud-free cells clear. The larger shapes and the
            // position of their shadows still come from the forecast.
            float grain=detail(shell)*smoothstep(.52,.92,q)*smoothstep(.0,.35,c);
            cover=clamp(cover+grain*min(.79,2.7*cover*(1.-cover)),0.,.98);
            relief=clamp(relief+grain*.32,.6,1.17);
          }
          float day=smoothstep(-.085,.16,light);
          float diffuse=.16+.92*sqrt(max(0.,light));
          vec3 halfDir=sun+eye;
          float spec=max(0.,dot(n,halfDir/max(.001,length(halfDir))));
          float shine=(.46*pow(spec,130.)+.25*pow(spec,26.))*ocean;
          vec3 waterLight=vec3(.98,.96,.88)*shine;
          vec3 ground=land*(1.-.43*shadow)+waterLight;
          vec3 air=vec3(.063,.227,.51);
          ground=mix(ground,air,.085+.58*limb);
          vec3 cloudColor=vec3(.984,.993,1.)*relief;
          vec3 lit=mix(ground,cloudColor,cover)*diffuse;
          vec3 night=vec3(.006,.016,.05)+land*vec3(.041,.060,.11);
          night+=lightMap*(1.-.49*cover)+vec3(.023,.040,.085)*cover;
          color=mix(night,lit,day);
          color+=vec3(.11,.054,.025)*exp(-abs(light)*13.)*(.47+cover);
          color+=vec3(.007,.045,.125)*limb;
          color=mix(color,vec3(.045,.40,1.),limb*sky*.68);
          color+=vec3(.56,.67,.66)*pow(limb,2.8)*sky;
        }
      }
      float a=edge+(1.-edge)*halo;
      finalColor=vec4(clamp(color,0.,1.)*edge+horizon*(1.-edge)*halo,a);
    }`;
  return makeGlobeGPU(fragment,[
    ['daylight',earthMaps.day,'color'],['lamps',earthMaps.night],['weather',earthMaps.cover]
  ],earthLayers,contextChanged,globeExtent,(gl,loc)=>{
    const inv=loc('inverseDistance'),target=gl.TEXTURE_3D;
    gl.uniform1i(loc('turbulence'),3);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(target,gl.createTexture());
    gl.texImage3D(target,0,gl.R8,1,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128]));
    let ready=false;
    return view=>{
      const q=view.inverseDistance||0;
      gl.uniform1f(inv,q);
      if(!ready&&q>.52){
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage3D(target,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,orbitCloudTexture());
        gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(target);
        ready=true;
      }
    };
  });
}

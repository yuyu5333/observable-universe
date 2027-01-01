'use strict';
// Local axes have units of Saturn's equatorial radius. The figure uses
// the 1-bar polar radius. The ring plane intersects its equator.
const saturnExtent=2.385,saturnRadius=60268,saturnRatio=54364/saturnRadius;
const oblate=1/(saturnRatio*saturnRatio)-1;
function saturnRay(view,x,y,out={}){
  const n=view.north,d=x*n[0]+y*n[1],r2=x*x+y*y;
  const a=1+oblate*n[2]*n[2],b=oblate*n[2]*d;
  const det=b*b-a*(r2+oblate*d*d-1);
  out.hit=det>=0;
  out.z=out.hit?(sqrt(det)-b)/a:-10;
  const z=out.plane=abs(n[2])>.00001?-d/n[2]:-10;
  out.km=sqrt(r2+z*z)*saturnRadius;
  out.ring=z>out.z&&out.km>=ringMin&&out.km<=ringMax;
  return out;
}
// As the rings tilt, one pixel can cover hundreds of samples. Mirror the
// GPU's mip levels in Canvas to integrate narrow bands over that footprint.
function ringPyramid(field){
  if(field.levels)return field.levels;
  const levels=[field];
  while(levels.at(-1).w>1){
    const previous=levels.at(-1),w=previous.w/2,data=new Float32Array(4*w);
    for(let i=0;i<w;i++)for(let c=0;c<3;c++){
      data[4*i+c]=(previous.data[8*i+c]+previous.data[8*i+4+c])*.5;
    }
    levels.push({w,data});
  }
  field.levels=levels;
  return levels;
}
function ringFilter(levels,km,width,out){
  out.fill(0);
  const u=(km-ringMin)/(ringMax-ringMin);
  if(u<0||u>1)return;
  const span=max(.00001,width*saturnRadius/(ringMax-ringMin));
  const lod=clamp(Math.log2(span*levels[0].w),0,levels.length-1);
  const i=floor(lod),t=lod-i;
  const edge=smooth(.5+min(u,1-u)/span);
  for(let j=i;j<=i+1;j++){
    const weight=(j===i?1-t:t)*edge/255;
    if(!weight)continue;
    const {w,data}=levels[j];
    const x=clamp(w*u-.5,0,w-1),a=floor(x),b=min(w-1,a+1);
    for(let k=0;k<3;k++)out[k]+=weight*lerp(data[4*a+k],data[4*b+k],x-a);
  }
}
function saturnSampler(view,gas,rings,pixel=0){
  const {north:n,east:e,front:f,sun:s}=view;
  const tilt=dot(n,s),k=oblate;
  const color=new Uint8ClampedArray(4),ray={};
  const levels=ringPyramid(rings),signal=new Float64Array(3);
  const opacity=mu=>mu>.4?lerp(signal[0],signal[1],(1-mu)/.6):
    lerp(signal[1],signal[2],clamp((.4-mu)/.275));
  return (x,y)=>{
    saturnRay(view,x,y,ray);
    color.fill(0);
    if(ray.hit){
      const z=ray.z;
      const pole=x*n[0]+y*n[1]+z*n[2];
      const a=x*e[0]+y*e[1]+z*e[2],b=x*f[0]+y*f[1]+z*f[2];
      const u=.5+Math.atan2(a,b)/TAU;
      const v=.5-Math.asin(clamp(pole/saturnRatio,-1,1))/PI;
      const norm=1/sqrt(1+k*(1+k)*pole*pole);
      const light=(x*s[0]+y*s[1]+z*s[2]+k*pole*tilt)*norm;
      const limb=pow(1-clamp((z+k*pole*n[2])*norm),2.6);
      const t=-pole/tilt;
      let shadow=0;
      if(t>0){
        // Differentiate the distance from the shadow point in the ring
        // plane through the line of sight on the oblate surface.
        const u=x+t*s[0],v=y+t*s[1],w=z+t*s[2],r=sqrt(u*u+v*v+w*w);
        const g=(u*s[0]+v*s[1]+w*s[2])/tilt;
        const h=(w-g*n[2])/max(.0001,z+k*pole*n[2]);
        const dx=u-g*n[0]-h*(x+k*pole*n[0]),dy=v-g*n[1]-h*(y+k*pole*n[1]);
        const width=clamp(.65*pixel*(abs(dx)+abs(dy))/max(r,.0001),0,.07);
        ringFilter(levels,r*saturnRadius,width,signal);
        shadow=opacity(abs(tilt));
      }
      const day=smooth((light+.09)/.29);
      const intensity=(.19+.86*sqrt(max(light,0)))*(1-.77*shadow);
      for(let j=0;j<3;j++){
        const base=globeSample(gas,u,v,j,4);
        const haze=j===0?235:j===1?196:138;
        color[j]=lerp(.042*base+(j===2?9:3),base*intensity,day)+limb*haze*(.055+.32*day);
      }
      color[3]=255;
    }
    if(ray.ring){
      const km=ray.km,r=km/saturnRadius,z=ray.plane;
      const dx=x-z*n[0]/n[2],dy=y-z*n[1]/n[2];
      const width=min(.12,.69*pixel*sqrt(dx*dx+dy*dy)/r);
      ringFilter(levels,km,width,signal);
      const density=signal[0],alpha=opacity(abs(n[2]));
      const hit=x*s[0]+y*s[1]+z*s[2];
      const shade=hit<0?smooth((1.018-r*r+hit*hit/(1+k*tilt*tilt))/.036):0;
      const bright=(.59+.44*sqrt(density))*(1-.90*shade)*(n[2]*tilt<0?.52:1);
      const probe=view.probe?1-smooth((abs(r-view.probe)/max(pixel*1.85,.004)-.18)/.73):0;
      const a=lerp(alpha,.95,probe);
      const ice=smooth((density-.015)/.705);
      for(let j=0;j<3;j++){
        const albedo=255*lerp(j===0?.83:.82,j===0?.96:j===1?.87:.73,ice);
        const ring=lerp(albedo*bright,j===0?98:j===1?255:233,probe);
        color[j]=ray.hit?lerp(color[j],ring,a):ring;
      }
      if(!ray.hit)color[3]=a*255;
    }
    return color;
  };
}

function makeSaturnGPU(contextChanged){
  const shader=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform sampler2D gas,bands;
    uniform float probe;
    const float k=${oblate.toFixed(10)},polar=${saturnRatio.toFixed(10)};
    const float radius=60268.,lo=72000.,hi=142500.;
    const float pi=3.14159265359;
    vec3 optical(float r,float width){
      float u=(r*radius-lo)/(hi-lo);
      float w=max(.00001,width*radius/(hi-lo));
      float l=max(0.,log2(w*4096.));
      float edge=smoothstep(-w*.5,w*.5,u)*(1.-smoothstep(1.-w*.5,1.+w*.5,u));
      return textureLod(bands,vec2(u,.5),l).rgb*edge;
    }
    float blocking(vec3 signal,float mu){
      return mu>.4?mix(signal.r,signal.g,(1.-mu)/.6):mix(signal.g,signal.b,clamp((.4-mu)/.275,0.,1.));
    }
    void main(){
      float px=length(dFdx(point));
      float c=dot(north.xy,point);
      float r2=dot(point,point);
      float a=1.+k*north.z*north.z;
      float b=k*north.z*c;
      float disc=b*b-a*(r2+k*c*c-1.);
      float edge=smoothstep(-px,px,disc/a);
      float z=(sqrt(max(0.,disc))-b)/a;
      vec3 p=vec3(point,z);
      float h=dot(north,p);
      vec3 normal=normalize(p+k*h*north);
      float light=dot(normal,sun);
      float tilt=dot(sun,north);
      float t=-h/tilt;
      float intercept=length(p+t*sun);
      float blur=clamp(fwidth(intercept)*.65,.0005,.07);
      float shade=t>0.?blocking(optical(intercept,blur),abs(tilt)):0.;
      float u=.5+atan(dot(p,east),dot(p,front))/(2.*pi);
      float v=.5-asin(clamp(h/polar,-1.,1.))/pi;
      vec2 uv=vec2(u,v);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x);dy.x-=round(dy.x);
      vec3 color=textureGrad(gas,uv,dx,dy).rgb;
      float rim=pow(max(0.,1.-clamp(normal.z,0.,1.)),2.6);
      float day=smoothstep(-.09,.2,light);
      float diffuse=(.19+.86*sqrt(max(light,0.)))*(1.-.77*shade);
      vec3 lit=mix(.042*color+vec3(.012,.012,.035),color*diffuse,day);
      vec3 haze=vec3(.92,.77,.54);
      lit+=rim*haze*(.055+.32*day);
      float halo=(.09+.4*day)*exp(-49.*max(0.,-disc/a));
      float alpha=edge+(1.-edge)*halo;
      vec3 outRGB=lit*edge+haze*halo*(1.-edge);

      // The planet blocks the rear parts of its ring plane. Use the same
      // oblate figure a second time to test lines from the rings to the Sun.
      float rz=abs(north.z)>.00001?-c/north.z:-10.;
      vec3 plane=vec3(point,rz);
      float r=length(plane);
      float width=clamp(length(vec2(dFdx(r),dFdy(r)))*.69,.00005,.12);
      vec3 signal=optical(r,width);
      float opacity=blocking(signal,abs(north.z));
      float ray=dot(plane,sun);
      float closest=dot(plane,plane)-ray*ray/(1.+k*tilt*tilt);
      float dark=ray<0.?1.-smoothstep(.982,1.018,closest):0.;
      float dim=tilt*north.z<0.?.52:1.;
      float strength=(.59+.44*sqrt(signal.r))*(1.-.90*dark)*dim;
      vec3 ice=mix(vec3(.83,.82,.82),vec3(.96,.87,.73),smoothstep(.015,.72,signal.r));
      float mark=probe>0.?1.-smoothstep(.18,.91,abs(r-probe)/max(px*1.85,.004)):0.;
      vec3 band=mix(ice*strength,vec3(.38,1.,.92),mark);
      float cover=mix(opacity,.95,mark)*(rz>z?1.:1.-edge);
      finalColor=vec4(band*cover+outRGB*(1.-cover),cover+alpha*(1.-cover));
    }`;
  return makeGlobeGPU(shader,[
    ['gas',ringMaps.gas,'packed'],['bands',ringMaps.bands,'packed']
  ],['saturn'],contextChanged,saturnExtent);
}

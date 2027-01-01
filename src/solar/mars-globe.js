'use strict';
// False colors encode elevation above the Martian areoid in km.
// Heights remain separate from the gradients used for hillshading.
const marsScale=[
  [-8.2,34,24,86],[-5,34,96,174],[-2,46,169,170],[0,203,200,121],
  [3,225,146,74],[8,173,63,57],[15,243,172,160],[21.2,255,247,218]
];
function marsTint(h,out){
  let i=1;
  while(i<marsScale.length-1&&h>marsScale[i][0])i++;
  const a=marsScale[i-1],b=marsScale[i];
  const f=clamp((h-a[0])/(b[0]-a[0]));
  for(let j=0;j<3;j++)out[j]=lerp(a[j+1],b[j+1],f);
}
function marsSampler(view,layer,maps){
  const {sun,east,north,front}=view,{topography,base}=maps;
  const rgba=new Uint8ClampedArray(4);
  return (x,y)=>{
    const r2=x*x+y*y,z=sqrt(max(0,1-r2));
    const sunDot=x*sun[0]+y*sun[1]+z*sun[2];
    const sky=smooth((sunDot+.15)/.55);
    if(r2>=1){
      rgba[0]=255;rgba[1]=171;rgba[2]=114;
      rgba[3]=layer==='relief'?147*sky*exp(-98*(r2-1)):0;
      return rgba;
    }
    const a=x*east[0]+y*east[1]+z*east[2],b=x*north[0]+y*north[1]+z*north[2];
    const f=x*front[0]+y*front[1]+z*front[2];
    const u=Math.atan2(a,f)/TAU,v=.5-Math.asin(clamp(b,-1,1))/PI;
    rgba[3]=255;
    if(layer!=='viking'){
      const h=globeSample(topography,u,v,2,4)*128+globeSample(topography,u,v,3,4)-8192;
      const e=(globeSample(topography,u,v,0,4)-128)/127;
      const n=(globeSample(topography,u,v,1,4)-128)/127;
      if(layer==='height'||layer==='flat'){
        marsTint(h/1000,rgba);
        const shade=layer==='height'?clamp(1+.67*(e-n),.54,1.27):1;
        for(let j=0;j<3;j++)rgba[j]*=shade;
        return rgba;
      }
      const scale=1/max(.003,sqrt(max(0,1-b*b)));
      const de=(f*dot(east,sun)-a*dot(front,sun))*scale;
      const dn=(dot(north,sun)-b*sunDot)*scale;
      const incidence=e*de+n*dn;
      const hill=clamp(1-1.34*incidence,.32,1.52);
      const slope=clamp(sunDot-.46*incidence,-1,1);
      const diffuse=(.19+.97*sqrt(max(0,slope)))*hill;
      const lit=smooth((sunDot+.095)/.25);
      const limb=pow(1-z,2.2);
      const polar=smooth((globeSample(base,u+.5,v,2,4)/255-.47)/.36);
      for(let j=0;j<3;j++){
        const surface=globeSample(base,u+.5,v,j,4);
        const gain=j===0?1.31:j===1?.95:.73;
        const warm=j===0?12:j===1?5:2;
        const dark=j===0?6:j===1?5:13;
        const haze=j===0?255:j===1?164:102;
        const land=lerp(surface*gain+warm,surface*1.02,polar);
        const day=lerp(land*diffuse,haze,.48*limb);
        rgba[j]=lerp(dark+.035*land,day,lit)+.52*limb*sky*haze;
      }
      return rgba;
    }
    for(let j=0;j<3;j++)rgba[j]=globeSample(base,u+.5,v,j,4);
    return rgba;
  };
}

function makeMarsGPU(contextChanged){
  // Share the exact palette stops with the numeric legend and Canvas.
  const scale=marsScale.map(([h,r,g,b],i)=>{
    const color='vec3('+[r,g,b].map(v=>(v/255).toFixed(6)).join(',')+')';
    if(!i)return 'vec3 c='+color+';';
    const start=marsScale[i-1][0],width=h-start;
    return 'c=mix(c,'+color+',clamp((h-('+start.toFixed(2)+'))/'+width.toFixed(2)+',0.,1.));';
  }).join('\n');
  const fragment=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform sampler2D base,terrain;
    uniform int mode;
    const float pi=3.14159265359;
    vec2 wrap(vec2 d){return vec2(d.x-round(d.x),d.y);}
    vec3 heightTint(float h){
      ${scale}
      return c;
    }
    void main(){
      float radius=length(point);
      float px=max(fwidth(radius),.00001);
      float z=sqrt(max(0.,1.-radius*radius));
      vec3 p=normalize(vec3(point,z));
      float light=dot(p,sun);
      float sky=smoothstep(-.15,.4,light);
      float longitude=atan(dot(p,east),dot(p,front));
      vec2 uv=vec2(longitude/(2.*pi),.5-asin(clamp(dot(p,north),-1.,1.))/pi);
      vec2 dx=wrap(dFdx(uv)),dy=wrap(dFdy(uv));
      float edge=1.-smoothstep(1.-.5*px,1.+.5*px,radius);
      float halo=mode==0?.58*sky*exp(-188.*max(0.,radius-1.)):0.;
      vec3 haze=vec3(1.,.647,.416);
      if(edge<=0.){
        finalColor=vec4(haze*halo,halo);
        return;
      }
      vec3 image=textureGrad(base,uv+vec2(.5,0.),dx*.85,dy*.85).rgb;
      vec4 grid=textureGrad(terrain,uv,dx*.69,dy*.69)*255.;
      vec2 slope=(grid.rg-128.)/127.;
      vec3 color;
      if(mode==1){
        color=image;
      }else if(mode>=2){
        float h=(grid.b*128.+grid.a-8192.)*.001;
        float shade=mode==2?clamp(1.+.67*(slope.x-slope.y),.54,1.27):1.;
        color=heightTint(h)*shade;
      }else{
        vec3 tang=cross(north,p);
        vec3 along=tang/max(length(tang),.003);
        vec3 up=cross(p,along);
        float incidence=dot(sun,slope.x*along+slope.y*up);
        float hill=clamp(1.-1.34*incidence,.32,1.52);
        float diffuse=(.19+.97*sqrt(max(0.,light-.46*incidence)))*hill;
        float lit=smoothstep(-.095,.155,light);
        float limb=pow(1.-z,2.2);
        float polar=smoothstep(.47,.83,image.b);
        vec3 land=mix(image*vec3(1.31,.95,.73)+vec3(.047,.020,.008),image*1.02,polar);
        vec3 day=mix(land*diffuse,haze,.48*limb);
        vec3 night=vec3(.024,.020,.051)+.035*land;
        color=mix(night,day,lit)+.52*limb*sky*haze;
      }
      float a=edge+(1.-edge)*halo;
      finalColor=vec4(clamp(color,0.,1.)*edge+haze*halo*(1.-edge),a);
    }`;
  return makeGlobeGPU(fragment,[
    ['base',marsMaps.base,'color'],['terrain',marsMaps.topography,'packed']
  ],['relief','viking','height','flat'],contextChanged);
}

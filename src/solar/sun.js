'use strict';
// An illustrative photosphere attached to the Sun's frame. A volume
// sampled at the surface avoids seams at the meridian and the poles.
const sunFrame={
  east:[cos(1.03),0,-sin(1.03)],north:[0,1,0],front:[sin(1.03),0,cos(1.03)]
};
// Unlike a latitude map, both lattice axes wrap from one tile to the next.
const sunCells={repeatY:true};
function solarLattice(){
  if(sunCells.field)return sunCells.field;
  const w=256,data=new Uint8Array(w*w*4),rand=rng(80204);
  for(let k=0;k<data.length;k+=4)data[k]=floor(rand()*256);
  // A single filtered RG lookup gives values from the two adjacent
  // slices of the noise volume. Both rendering paths use this lattice.
  for(let v=0;v<w;v++)for(let u=0;u<w;u++){
    data[4*(v*w+u)+1]=data[4*(((v+17)&255)*w+((u+37)&255))];
  }
  return sunCells.field={w,h:w,data};
}
function sunSampler(view){
  const {data}=solarLattice(),out=new Uint8ClampedArray(4);
  const {east:e,north:n,front:f}=view;
  const volume=(x,y,z)=>{
    const a=floor(x),b=floor(y),c=floor(z);
    const i=(a+c*37)&255,j=(b+c*17)&255;
    const left=i*4,right=((i+1)&255)*4,top=j*1024,bottom=((j+1)&255)*1024;
    const t=smooth(x-a),s=smooth(y-b);
    const p=lerp(lerp(data[top+left],data[top+right],t),lerp(data[bottom+left],data[bottom+right],t),s);
    const q=lerp(lerp(data[top+left+1],data[top+right+1],t),lerp(data[bottom+left+1],data[bottom+right+1],t),s);
    return lerp(p,q,smooth(z-c))/255-.5;
  };
  return (x,y)=>{
    const d=1-x*x-y*y;
    if(d<=0){out.fill(0);return out}
    const z=sqrt(d),a=x*e[0]+y*e[1]+z*e[2],b=x*n[0]+y*n[1]+z*n[2],c=x*f[0]+y*f[1]+z*f[2];
    const m=volume(a*5,b*5,c*5),h=volume(b*9,c*9,a*9);
    const u=a+.085*h,v=b+.074*m,w=c+.092*h-.04*m;
    const g=volume(17*u,17*v,17*w),filament=volume(48*u+g,48*v+m,48*w+h);
    const cell=volume(139*u,139*v,139*w+filament),grain=volume(316*a,316*b,316*c);
    const lane=1-smooth(abs(filament+.68*cell)*6);
    const active=volume(8*u,8*v,8*w)+.27*g+.11*filament-.63*abs(b);
    const spot=smooth((active+.043*cell-.315)*14);
    const penumbra=smooth((active+.097*cell-.24)*11);
    const light=216+58*m+53*h+64*g+53*filament+58*cell+40*grain+24*lane;
    const t=light*(.58+.42*sqrt(z))*(1-.58*spot-.24*penumbra);
    out[0]=54+t*1.09;out[1]=t*.99-15;out[2]=max(0,t*1.15-152);
    out[3]=255*clamp(d*270);
    return out;
  };
}

function makeSunGPU(contextChanged){
  solarLattice();
  const shader=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front;
    uniform sampler2D lattice;
    float volume(vec3 p){
      vec3 a=floor(p),f=smoothstep(vec3(0.),vec3(1.),fract(p));
      vec2 uv=a.xy+a.z*vec2(37.,17.)+f.xy+.5;
      vec2 slices=textureLod(lattice,uv/256.,0.).rg;
      return mix(slices.x,slices.y,f.z)-.5;
    }
    void main(){
      float d=1.-dot(point,point),px=length(dFdx(point));
      if(d<=0.){finalColor=vec4(0.);return;}
      vec3 normal=vec3(point,sqrt(d));
      vec3 p=vec3(dot(normal,east),dot(normal,north),dot(normal,front));
      float m=volume(5.*p),h=volume(9.*p.yzx);
      vec3 q=p+vec3(.085*h,.074*m,.092*h-.04*m);
      float g=volume(17.*q),filament=volume(48.*q+vec3(g,m,h));
      float cell=volume(139.*q+vec3(0.,0.,filament)),grain=volume(316.*p);
      float lane=1.-smoothstep(0.,1.,abs(filament+.68*cell)*6.);
      float activity=volume(8.*q)+.27*g+.11*filament-.63*abs(p.y);
      float spot=smoothstep(0.,1.,(activity+.043*cell-.315)*14.);
      float penumbra=smoothstep(0.,1.,(activity+.097*cell-.24)*11.);
      float light=216.+58.*m+53.*h+64.*g+53.*filament+58.*cell+40.*grain+24.*lane;
      float t=light*(.58+.42*sqrt(normal.z))*(1.-.58*spot-.24*penumbra);
      vec3 color=clamp(vec3(54.+t*1.09,t*.99-15.,t*1.15-152.)/255.,0.,1.);
      float alpha=clamp(d/px,0.,1.);
      finalColor=vec4(color*alpha,alpha);
    }`;
  return makeGlobeGPU(shader,[['lattice',sunCells,'packed']],['surface'],contextChanged);
}
const sunRaster={hardware:makeSunGPU,software:sunSampler};
function solarDisk(c,radius){
  if(sunRaster.failed)return false;
  const view=globeView(c,sunFrame,c.back);
  try{paintGlobe(sunRaster,{x:0,y:0,size:radius},view,'surface',1)}
  catch{sunRaster.failed=true;return false}
  return true;
}

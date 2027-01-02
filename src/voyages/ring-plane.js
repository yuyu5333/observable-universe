'use strict';
// Filter transmitted light, not the optical depths. Exponentiating an
// average tau would fill narrow gaps between opaque parts of the scan.
function makeRingBins(){
  const {depth}=vimsProfile();
  const levels=[Float32Array.from(depth,n=>ringOpacity(n/1e4))];
  while(levels.at(-1).length>1){
    const a=levels.at(-1),b=new Float32Array(Math.ceil(a.length/2));
    for(let k=0;k<b.length;k++)b[k]=(a[k*2]+(a[k*2+1]||0))*.5;
    levels.push(b);
  }
  return levels;
}
function sampleRingBin(levels,km,footprint){
  if(km<ringMin||km>ringMax)return 0;
  const lod=clamp(Math.log2(max(1,footprint)),0,levels.length-1);
  const i=floor(lod),u=(km-ringMin+.5)/(1<<i);
  let a=levels[i],x=max(0,u-.5),j=floor(x);
  const b=lerp(a[j]||0,a[j+1]||0,x-j);
  if(lod===i)return b;
  a=levels[i+1];x=max(0,u*.5-.5);j=floor(x);
  return lerp(b,lerp(a[j]||0,a[j+1]||0,x-j),lod-i);
}
// Distances in km. Solve once for the first oblate surface, once for
// the plane, and discard any samples hidden behind the planet.
function traceRing(eye,ray,out={}){
  const ox=eye[0],oy=eye[1],oz=eye[2],x=ray[0],y=ray[1],z=ray[2],k=1+oblate;
  const a=x*x+k*y*y+z*z,b=ox*x+oy*k*y+oz*z;
  const c=ox*ox+k*oy*oy+oz*oz-saturnRadius*saturnRadius;
  const disc=b*b-a*c;
  const hit=disc>=0&&b<0?(-b-sqrt(disc))/a:Infinity;
  const d=abs(y)>1e-12?-oy/y:-1;
  let km=null;
  if(d>0&&d<hit){
    const u=ox+d*x,v=oz+d*z;
    const r=sqrt(u*u+v*v);
    if(r>=ringMin&&r<=ringMax)km=r;
  }
  out.planet=hit===Infinity?null:hit;
  out.radius=km;out.plane=d;out.disc=disc;
  return out;
}
function shadeRingPixel(scene,dx,dy,dz,pixel,out,i,inverseDepth=0){
  const {profile,gas,eye,sun}=scene;
  const dl=1/sqrt(dx*dx+dy*dy+dz*dz);
  const ray=scene.ray||=(new Float64Array(3));
  ray[0]=dx*=dl;ray[1]=dy*=dl;ray[2]=dz*=dl;
  const hit=traceRing(eye,ray,scene.intersection||={});
  const sx=sun[0],sy=sun[1],sz=sun[2];
  let r=0,g=0,b=0,a=0;
  if(inverseDepth){
    // Both moon encounters stay well in front of Saturn. Read the body
    // color first and composite only a nearer portion of the ring plane.
    r=out[i];g=out[i+1];b=out[i+2];a=1;
  }else if(hit.planet!==null){
    const d=hit.planet;
    const x=eye[0]+dx*d,y=eye[1]+dy*d,z=eye[2]+dz*d;
    const ny=y*(1+oblate),n=1/sqrt(x*x+ny*ny+z*z);
    const mu=(x*sx+ny*sy+z*sz)*n,limb=clamp(-(x*dx+ny*dy+z*dz)*n);
    const u=.5+(Math.atan2(x,z)+scene.az)/TAU;
    const v=clamp(.5-Math.asin(clamp(y/54364,-1,1))/PI);
    const k=4*(min(gas.h-1,floor(v*gas.h))*gas.w+floor((u-floor(u))*gas.w));
    const t=-y/sy;
    let shade=0;
    if(t>0){
      const xx=x+t*sx,zz=z+t*sz;
      const f=sampleRingBin(profile,sqrt(xx*xx+zz*zz),pixel*d/max(.065,limb));
      shade=1-pow(1-f,1/abs(sy));
    }
    const daylight=smooth((mu+.11)/.32),glow=pow(1-limb,2.9);
    const light=(.205+.86*sqrt(max(0,mu)))*(.85+.16*limb)*(1-.77*shade);
    const intensity=lerp(.029,light,daylight);
    const haze=.045+.37*daylight;
    r=gas.data[k]*intensity+glow*250*haze;
    g=gas.data[k+1]*intensity+glow*202*haze+2;
    b=gas.data[k+2]*intensity+glow*142*haze+9-5*daylight;
    a=1;
  }
  if(hit.radius!==null&&hit.plane*inverseDepth*dl<1){
    const d=hit.plane,km=hit.radius;
    const x=eye[0]+dx*d,z=eye[2]+dz*d;
    const mu=max(.001,abs(dy));
    const slope=(dx*x+dz*z)/km;
    const width=pixel*d*sqrt(1+slope*slope/(mu*mu));
    const shift=scene.wake?gapDeflection(scene.wake,x,km-scene.bodyRadius):0;
    const alpha=sampleRingBin(profile,km-shift,width);
    const edges=smooth(.5+min(km-ringMin,ringMax-km)/max(1,width));
    const coverage=(1-pow(1-alpha,1/max(.11,mu)))*edges;
    const center=x*sx+z*sz;
    const eclipse=center<0?smooth((1.015-(km*km-center*center/(1+oblate*sy*sy))/(saturnRadius*saturnRadius))/.03):0;
    // Resolve the local sheet into moving solids as their angular
    // size increases. Distant material still occludes the planet.
    const blend=smooth((d-.025)/.29)*smooth(abs(eye[1])*200);
    const cover=coverage*blend;
    const ice=smooth((alpha-.08)/.58);
    const shade=scene.body?gapShade(scene,x,z):1;
    const bright=(.55+.46*sqrt(alpha))*(1-.905*eclipse)*(eye[1]*sy<0?.58:1)*shade;
    const op=a+(1-a)*cover;
    const factor=op?cover/op:0;
    r=lerp(r,(197+54*ice)*bright,factor);
    g=lerp(g,(188+37*ice)*bright,factor);
    b=lerp(b,(189+3*ice)*bright,factor);
    a=op;
  }
  out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=255*a;
}
function softwareRings(ctx,c,scene,stillFrame){
  const buf=scene.canvas||=document.createElement('canvas');
  const layer=scene.ctx||=buf.getContext('2d');
  const scale=min(1,sqrt((stillFrame?560000:103000)/(c.w*c.h)));
  const w=round(c.w*scale),h=round(c.h*scale);
  if(!scene.buffer||buf.width!==w||buf.height!==h){
    buf.width=w;buf.height=h;scene.buffer=layer.createImageData(w,h);
  }
  const {right:r,up:u,forward:f}=c;
  const px=c.w/w/c.focal,py=c.h/h/c.focal,img=scene.buffer;
  let depth=null;
  if(c.body){
    if(scene.bodyDepth?.length!==w*h)scene.bodyDepth=new Float32Array(w*h);
    depth=scene.bodyDepth;
    paintGapBody(c,w,h,img.data,depth);
  }
  for(let j=0,i=0;j<h;j++){
    const y=c.cy/c.focal-(j+.5)*py,x=.5*px-c.cx/c.focal;
    let dx=f[0]+y*u[0]+x*r[0],dy=f[1]+y*u[1]+x*r[1],dz=f[2]+y*u[2]+x*r[2];
    for(let k=0;k<w;k++,i+=4){
      shadeRingPixel(scene,dx,dy,dz,px,img.data,i,depth?depth[i/4]:0);
      dx+=r[0]*px;dy+=r[1]*px;dz+=r[2]*px;
    }
  }
  layer.putImageData(img,0,0);
  ctx.drawImage(buf,0,0,c.w,c.h);
}

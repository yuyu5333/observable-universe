'use strict';
// Normalized ray/sphere intersection. Use the product of the two
// roots to avoid cancellation on near-vertical rays at low altitude.
function passDepression(s){
  const h=s.flight?.height;
  return h?Math.acos(1/(1+h/s.planet.origin.radius)):0;
}
function passFrame(s){
  const q=expeditionPoint(s),h=((s.flight?.height||0)+1.66)/q.radius;
  const k=h*(2+h),r=1+h,dip=sqrt(k)/r;
  const mars=s.planet.id==='mars';
  const local=mars?marsSkyRay(s):s.sun;
  const sun=mars?add(add(mul(q.e,local[0]),q.n,local[1]),q.s,local[2]):[0,0,1];
  const ortho=s.flight?.ortho||0;
  // Width is in ray cosine, not pixels. At a distant limb the change
  // in ray cosine for a fixed fraction of disk radius falls as 1/r².
  const width=clamp((mars?.0032:.0021)/dip,.004,.036)*(mars?1:min(1,(bEyeDistance/r)**2));
  return {q,r,k,dip,sun,mars,ortho,width};
}
function passHit({q,r,k,ortho},x,y,z,out){
  const a=-r*y,b=a*a-k;
  if(a<=0||b<0)return false;
  if(ortho){
    // The Mars atlas starts as an orthographic map. Vary inverse
    // camera distance while keeping the apparent limb fixed.
    const t=min(1,k*(x*x+z*z)/(y*y)),inv=(1-ortho)/r;
    const l=1-inv*inv,denom=l+inv*inv*t;
    const normal=(inv*t+l*sqrt(1-t))/denom;
    const d=sqrt(k/l)*(1-inv*normal)/(-y);
    for(let i=0;i<3;i++)out[i]=(q.e[i]*x+q.s[i]*z)*d+q.n[i]*normal;
    out[3]=sqrt((1-t)*l/denom);
    return true;
  }
  const incidence=sqrt(b),d=k/(a+incidence);
  for(let i=0;i<3;i++)out[i]=(q.e[i]*x+q.s[i]*z)*d+q.n[i]*(r+d*y);
  out[3]=incidence;
  return true;
}
let passOverview;
function passRelief(){
  if(marsMaps.topography.field)return marsMaps.topography.field;
  const data=surfaceRegions.get(marsPreview.id);
  if(!data)return null;
  if(data!==passOverview?.source){
    passOverview={source:data,w:360,h:180,data:marsSlopes(data,1)};
  }
  return passOverview;
}
function passLabel(s){
  if((s.flight?.height||0)<fieldBlend)return '';
  const grid=passRelief();
  const layers=[];
  if(marsMaps.base.image)layers.push('Viking');
  if(grid)layers.push('MOLA');
  return layers.join(' · ')||'Simulated globe';
}

// Two independent, periodic fractal fields for the imagined ice and
// dust. RGB stores a height and its two derivatives. Alpha is a warp.
let passWeather;
function passTexture(){
  if(passWeather)return passWeather;
  const w=256,h=w,n=w*w,rand=rng(81377),data=new Uint8Array(n*4);
  const field=new Float32Array(n),cloud=new Float32Array(n);
  for(let m=4;m<=256;m*=2){
    const a=Float32Array.from({length:m*m},()=>rand()-.5);
    const b=Float32Array.from({length:m*m},()=>rand()-.5);
    const amp=(4/m)**.64;
    for(let j=0,k=0;j<w;j++){
      const v=j*m/w,y=floor(v),z=smooth(v-y);
      const row=y*m,next=(y+1)%m*m;
      for(let i=0;i<w;i++,k++){
        const u=i*m/w,x=floor(u),t=smooth(u-x),right=(x+1)%m;
        field[k]+=lerp(lerp(a[row+x],a[row+right],t),lerp(a[next+x],a[next+right],t),z)*amp;
        cloud[k]+=lerp(lerp(b[row+x],b[row+right],t),lerp(b[next+x],b[next+right],t),z)*amp;
      }
    }
  }
  for(let k=0;k<n;k++){
    const i=k%w;
    data[4*k]=clamp(128+139*field[k],0,255);
    data[4*k+1]=clamp(128+1170*(field[k+(i===0?255:-1)]-field[k+(i===255?-255:1)]),0,255);
    data[4*k+2]=clamp(128+1170*(field[(k+n-w)%n]-field[(k+w)%n]),0,255);
    data[4*k+3]=clamp(128+147*cloud[k],0,255);
  }
  return passWeather={w,h,data};
}
// Unlike a latitude map, weather tiles wrap vertically as well.
function passTexel(map,u,v,c){
  const {data,w,h}=map,x=u*w-.5,y=v*h-.5;
  const i=floor(x),j=floor(y),tx=x-i,ty=y-j;
  const l=(i&(w-1))*4+c,r=((i+1)&(w-1))*4+c;
  const top=(j&(h-1))*w*4,below=((j+1)&(h-1))*w*4;
  return lerp(lerp(data[top+l],data[top+r],tx),lerp(data[below+l],data[below+r],tx),ty);
}
// Low bandwidth software path. The sphere, horizon, illumination,
// color mosaic and elevation grid match the WebGL pass. Keep the
// invented surface detail sparse while a flight is in motion.
function orbitPixels(s,c,w,h){
  const out=new Uint8ClampedArray(4*w*h),p=passFrame(s),{mars,sun}=p;
  const base=mars&&globeField(marsMaps.base,true),relief=mars&&passRelief();
  const maps=flightWindows(s,c,p).filter(Boolean),xy=new Float64Array(2);
  const weather=passTexture(),n=new Float64Array(4),a=c.w/(w*c.focal),b=c.h/(h*c.focal);
  const f=c.forward,u=c.up,r=c.right;
  const cx=w*(.5+(c.offX||0)/c.w),cy=h*(.5+(c.offY||0)/c.h);
  for(let j=0,k=0;j<h;j++){
    const ty=(cy-j-.5)*b,fx=f[0]+ty*u[0],fy=f[1]+ty*u[1],fz=f[2]+ty*u[2];
    for(let i=0;i<w;i++,k+=4){
      const tx=(i+.5-cx)*a,t=1/sqrt(1+tx*tx+ty*ty);
      const x=(fx+tx*r[0])*t,y=(fy+tx*r[1])*t,z=(fz+tx*r[2])*t;
      const hit=passHit(p,x,y,z,n);
      if(!hit&&(y+p.dip)>p.width*6)continue;
      if(!hit){
        const span=p.r*p.dip;
        for(let l=0;l<3;l++)n[l]=(x*p.q.e[l]+z*p.q.s[l])*span+p.q.n[l]/p.r;
        n[3]=0;
      }
      const light=n[0]*sun[0]+n[1]*sun[1]+n[2]*sun[2];
      const blue=smooth((light+.05)/-.23);
      const warmth=exp(-abs(light)*14);
      const haze=mars?[255,172,113]:[lerp(255,48,blue),lerp(94+43*warmth,196,blue),lerp(71,230,blue)];
      const daylight=mars?.25+.75*smooth((light+.16)/.31):1-.39*blue;
      if(!hit){
        for(let l=0;l<3;l++)out[k+l]=haze[l];
        out[k+3]=243*daylight*exp(-(y+p.dip)/p.width);continue;
      }
      const pu=n[0]*3.1+n[2]*3.87,pv=n[1]*4.1-n[2]*2.73;
      const dust=passTexel(weather,pu,pv,0)/255-.5;
      const rock=passTexel(weather,pu*11.1,pv*11.1,1)/255-.5;
      const veil=.69*exp(-n[3]*5.74)*daylight;
      const law=.19+.91*sqrt(max(0,light))+.16*smooth((light+.04)/.44);
      if(mars){
        const lon=Math.atan2(n[0],n[2])/TAU,lat=.5-Math.asin(clamp(n[1],-1,1))/PI;
        let slope=relief?(globeSample(relief,lon,lat,1,4)-globeSample(relief,lon,lat,0,4))/255:0;
        for(const map of maps){
          const weight=localPassUV(map,lon,lat,xy);
          if(weight)slope=lerp(slope,(globeSample(map,xy[0],xy[1],1,4)-globeSample(map,xy[0],xy[1],0,4))/255,weight);
        }
        const tone=law*clamp(1+.21*dust+.15*rock+.94*slope,.52,1.45);
        for(let l=0;l<3;l++){
          const ch=base?globeSample(base,lon+.5,lat,l,4):[188,108,65][l];
          out[k+l]=lerp(ch*tone,haze[l],veil);
        }
      }else{
        const ice=smooth((.08-light+.29*dust+.18*rock)/.43);
        const tone=(1+.65*dust+.4*rock)*(.48+.6*sqrt(max(0,light)));
        for(let l=0;l<3;l++){
          const col=lerp([184,85,53][l],[42,118,155][l],ice)*tone+[55,20,7][l]*warmth;
          out[k+l]=lerp(col,haze[l],veil);
        }
      }
      out[k+3]=255;
    }
  }
  return out;
}

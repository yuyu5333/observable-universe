'use strict';
// A small luminance cube gives the software path the same geography as
// the hardware visor. The tint of the glass is applied at the last step.
function suitProbeKey(s,p,sun){
  const r=s.rover,near=r&&hypot(r.x-s.x,r.z-s.z)<38;
  if(s.wild||s.planet&&!s.spots.length||hypot(s.x,s.z)>45&&!near)return '';
  const mark=[s.index,s.planet?.sol,s.planet&&surfaceModels.has('perseverance'),...p.map(v=>round(v*13)),...sun.map(v=>round(v*750))];
  if(near)mark.push(round(r.x*20),round(r.z*20),round(r.heading*36));
  return mark.join(',');
}
function suitMirrorSoftware(s,lander,rover){
  const n=96,count=n*n*6;
  const origin=suitTransforms(s).visor,sun=moonGroundVector(s,s.sun);
  const key=suitProbeKey(s,origin,sun);
  if(!key)return null;
  const m=s.probe??={n,field:new Uint8ClampedArray(count),depth:new Float32Array(count)};
  if(m.key===key)return m;
  m.key=key;
  // When the mast moves, only the rover changes in the visor. Retain
  // depth as well as color so its hull can pass in front of the lander.
  if(s.driving&&lander?.length){
    const fixed=m.fixed??={n,field:new Uint8ClampedArray(count),depth:new Float32Array(count)};
    const stamp=[...origin,...sun].join();
    if(fixed.stamp!==stamp||fixed.hardware!==lander){
      fixed.stamp=stamp;fixed.hardware=lander;fixed.field.fill(0);fixed.depth.fill(0);
      suitProjectHardware(lander,fixed,origin,sun);
    }
    m.field.set(fixed.field);m.depth.set(fixed.depth);
  }else{
    m.field.fill(0);m.depth.fill(0);
    if(lander?.length)suitProjectHardware(lander,m,origin,sun);
  }
  if(rover?.length)suitProjectHardware(rover,m,origin,sun);
  return m;
}
function suitProjectHardware(data,{n,field,depth},p,sun){
  const tmp=new Float64Array(9),half=n*.5;
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=0;i<data.length;i+=12){
    x0=min(x0,data[i]);x1=max(x1,data[i]);y0=min(y0,data[i+1]);y1=max(y1,data[i+1]);
    z0=min(z0,data[i+2]);z1=max(z1,data[i+2]);
  }
  // Project an assembly only into cube faces its bounds can touch.
  const far=[x1-p[0],p[0]-x0,y1-p[1],p[1]-y0,z1-p[2],p[2]-z0];
  const near=[0,2,4].map(i=>max(0,-far[i],-far[i+1]));
  for(let f=0;f<6;f++){
    if(far[f]<max(.04,near[(floor(f/2)+1)%3],near[(floor(f/2)+2)%3]))continue;
    const [u,v,w]=suitCubeFaces[f],base=f*n*n;
    for(let b=0;b<data.length;b+=36){
      let mask=15;
      for(let j=0;j<3;j++){
        const k=b+12*j,x=data[k]-p[0],y=data[k+1]-p[1],z=data[k+2]-p[2];
        const d=x*w[0]+y*w[1]+z*w[2];
        if(d<.04){mask=16;break}
        const a=(x*u[0]+y*u[1]+z*u[2])/d,t=(x*v[0]+y*v[1]+z*v[2])/d;
        mask&=(a< -1?1:a>1?2:0)|(t< -1?4:t>1?8:0);
        tmp[j*3]=half*(a+1);tmp[j*3+1]=half*(t+1);tmp[j*3+2]=1/d;
      }
      if(mask)continue;
      const x=tmp[0],y=tmp[1],u1=tmp[3]-x,v1=tmp[4]-y,u2=tmp[6]-x,v2=tmp[7]-y;
      const det=u1*v2-u2*v1;
      if(abs(det)<.008)continue;
      const x0=max(0,Math.ceil(min(x,tmp[3],tmp[6])-.5)),x1=min(n-1,floor(max(x,tmp[3],tmp[6])-.5));
      const y0=max(0,Math.ceil(min(y,tmp[4],tmp[7])-.5)),y1=min(n-1,floor(max(y,tmp[4],tmp[7])-.5));
      if(x0>x1||y0>y1)continue;
      const bright=max(0,sun[0]*data[b+3]+sun[1]*data[b+4]+sun[2]*data[b+5]);
      const tone=9+(.19+.85*sqrt(bright))*(data[b+8]*96+data[b+9]*123+data[b+10]*36);
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const a=((i+.5-x)*v2-(j+.5-y)*u2)/det,h=((j+.5-y)*u1-(i+.5-x)*v1)/det;
        if(a<0||h<0||a+h>1)continue;
        const k=base+j*n+i,d=(1-a-h)*tmp[2]+a*tmp[5]+h*tmp[8];
        if(d>depth[k]){depth[k]=d;field[k]=tone}
      }
    }
  }
}
function suitMirrorRead(m,x,y,z){
  if(!m)return 0;
  const a=abs(x),b=abs(y),c=abs(z),f=a>=b&&a>=c?(x>0?0:1):b>=c?(y>0?2:3):(z>0?4:5);
  const [u,v]=suitCubeFaces[f],scale=1/max(a,b,c),n=m.n;
  const col=clamp(floor(n*.5*(1+(u[0]*x+u[1]*y+u[2]*z)*scale)),0,n-1);
  const row=clamp(floor(n*.5*(1+(v[0]*x+v[1]*y+v[2]*z)*scale)),0,n-1);
  return m.field[f*n*n+row*n+col];
}
function suitReflection(c,probe,x,y,z,pixels,j,sun,{visor:p,ridge},daylight=1){
  const dx=x-c.eye[0],dy=y-c.eye[1],dz=z-c.eye[2];
  const a=(x-p[0])*.996,b=(y-p[1])*1.047,d=z-p[2];
  const k=2*(dx*a+dy*b+dz*d)/(a*a+b*b+d*d);
  const l=1/sqrt(dx*dx+dy*dy+dz*dz);
  const rx=(dx-k*a)*l,ry=(dy-k*b)*l,rz=(dz-k*d)*l;
  const reflect=suitMirrorRead(probe,rx,ry,rz);
  const q=clamp(sun[0]*rx+sun[1]*ry+sun[2]*rz);
  const sky=12+63*(1-abs(ry))**5+57*q**5*daylight;
  const soil=(175+58*q*daylight)*(.78+.34*walkSeed(floor(rx*122),floor(rz*90)));
  const a0=(Math.atan2(rx,-rz)/TAU+1)%1;
  const horizon=ridge?(ridge[floor(a0*ridge.length)%ridge.length]-128)/127:0;
  const level=reflect||lerp(soil*(ry>.021?.51:1),sky,smooth((ry-horizon+.014)/.028));
  const flare=(101*q**74+255*q**2150)*daylight;
  pixels[j]=level*1.08+flare;pixels[j+1]=level*.642+flare*.78;
  pixels[j+2]=level*.226+flare*.49+6;pixels[j+3]=255;
}
function suitBadgePixel(m,u,v,b,pixels,k){
  if(m===17){
    const s=(u*2.46)%1,line=.407+.064*sin(s*TAU)+.225*exp(-760*(s-.48)**2)-.155*exp(-335*(s-.56)**2);
    const on=abs(v-line)<.031||abs(v-.82)<.054&&u>.06&&u<.71||abs(v-.13)<.025;
    pixels[k]=on?42:11;pixels[k+1]=on?210:26;pixels[k+2]=on?202:37;
  }else{
    const x=2*u-1,y=2*v-1,d=x*x+y*y;
    const orbit=abs((.84*x-.54*y)**2+10*(.54*x+.84*y)**2-.49)<.11;
    const arc=abs(x*x+(y+.73)**2-.55)<.15;
    const outline=abs(d-.79)<.07;
    pixels[k]=b*(outline?204:orbit?56:arc?138:14);
    pixels[k+1]=b*(outline||orbit?211:arc?156:39);
    pixels[k+2]=b*(outline||orbit?205:arc?172:57);
  }
  pixels[k+3]=255;
}

// A conservative sphere encloses the antenna, backpack, gloves and boots
// through a jump. A tall close-up can still cut through the near plane.
function suitFrustum(s,c){
  const center=add(suitMount(suitTransforms(s),.96),c.eye,-1),r=1.27;
  const depth=dot(center,c.forward);
  const inPlane=(v,k)=>abs(dot(center,v))<=depth*k+r*sqrt(1+k*k);
  const visible=depth+r>.044&&inPlane(c.right,c.w/(2*c.focal))&&inPlane(c.up,c.h/(2*c.focal));
  return {visible,clear:depth>r+.044};
}
function suitProjectIndexed(s,c,sun,w,h,lens){
  const data=suitVertices(s),{right,up,forward,eye}=c;
  const frame=s.suitFrame??=new Float32Array(data.length/12*9);
  for(let i=0,k=0;i<data.length;i+=12,k+=9){
    const x=data[i]-eye[0],y=data[i+1]-eye[1],z=data[i+2]-eye[2];
    const inv=1/(x*forward[0]+y*forward[1]+z*forward[2]);
    frame[k]=w*.5-.5+lens*(x*right[0]+y*right[1]+z*right[2])*inv;
    frame[k+1]=h*.5-.5-lens*(x*up[0]+y*up[1]+z*up[2])*inv;
    frame[k+2]=inv;
    frame[k+3]=data[i]*inv;frame[k+4]=data[i+1]*inv;frame[k+5]=data[i+2]*inv;
    frame[k+6]=(data[i+3]*sun[0]+data[i+4]*sun[1]+data[i+5]*sun[2])*inv;
    frame[k+7]=data[i+6]*inv;frame[k+8]=data[i+7]*inv;
  }
  return frame;
}

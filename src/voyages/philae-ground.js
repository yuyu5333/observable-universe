'use strict';
// A periodic height field with compact rocks and shallow pits. Bake the
// slope in texture space once. Differentiating 8-bit interpolated heights
// at millimetre screen footprints would reveal their quantization grid.
function philaeStoneField(size){
  const n=size,m=n-1,r=rng(839248);
  const h=new Float32Array(n*n),color=new Float32Array(n*n);
  const id=(x,y)=>(x&m)+(y&m)*n;
  for(let k=4;k<=n;k*=2){
    const lattice=Float32Array.from({length:k*k},()=>r()-.5);
    const amp=.66*pow(n/k,.63);
    for(let y=0;y<n;y++){
      const v=y*k/n,b=floor(v),j=(b+1)%k,t=smooth(v-b);
      for(let x=0;x<n;x++){
        const u=x*k/n,a=floor(u),i=(a+1)%k,s=smooth(u-a);
        const f=lerp(lerp(lattice[b*k+a],lattice[b*k+i],s),lerp(lattice[j*k+a],lattice[j*k+i],s),t);
        h[x+n*y]+=amp*f;
        color[x+n*y]+=.063*f;
      }
    }
  }
  for(let i=0;i<n*n*.017;i++){
    const x=r()*n,y=r()*n,rad=.9+8.8*pow(r(),7),dark=r()<.34;
    const a=r()*TAU,c=cos(a),s=sin(a),u=1+1.14*r();
    const height=rad*(dark?-.64:.77),tint=(r()-.45)*.49;
    const edge=Math.ceil(rad*1.4);
    for(let j=-edge;j<=edge;j++)for(let k=-edge;k<=edge;k++){
      const l=floor(x)+j,b=floor(y)+k;
      const dx=l-x,dy=b-y,p=(dx*c-dy*s)/rad,q=(dx*s+dy*c)*u/rad;
      const d=max(abs(p),abs(q),.73*abs(p+q),.81*abs(p-q));
      if(d>=1.11)continue;
      const z=id(l,b),inside=smooth(1.11-d);
      h[z]+=height*inside;
      color[z]+=(tint+(dark?-.16:.067))*inside;
    }
  }
  const out=new Uint8ClampedArray(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=id(x,y),a=h[id(x-1,y)],b=h[id(x+1,y)],c=h[id(x,y-1)],d=h[id(x,y+1)];
    const concavity=(h[j]-(a+b+c+d)*.25);
    out[4*j]=128+(a-b)*39;
    out[4*j+1]=128+(c-d)*39;
    out[4*j+2]=128+color[j]*255+concavity*50;
    out[4*j+3]=255;
  }
  return new Uint8Array(out.buffer);
}
// Scatter simulated small fragments around the four landing encounters.
// The surface is reconstructed. None of the individual stones are.
function philaeStones(f){
  const v=[],r=rng(339174);
  for(const site of f.sites){
    const [,cy,cz]=site.point;
    for(let i=0;i<2280;i++){
      const d=.0024+.093*pow(r(),2.17);
      const bearing=r()*TAU,y=cy+d*cos(bearing),z=cz+d*sin(bearing);
      const radius=min(.0011,(.000014+.018*d)*(.14+1.63*pow(r(),5)));
      if(f.sites.some(({point})=>hypot(y-point[1],z-point[2])<.0023+radius*2))continue;
      const x=f.ground(y,z);
      if(!Number.isFinite(x)||abs(x-f.ground(y+radius,z))>radius*2.8)continue;
      const a=TAU*r(),b=TAU*r(),k=r();
      v.push(x,y,z,radius,sqrt(k)*cos(a),sqrt(k)*sin(a),sqrt(1-k)*cos(b),sqrt(1-k)*sin(b));
    }
  }
  return new Float32Array(v);
}

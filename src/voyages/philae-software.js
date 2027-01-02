'use strict';
// The software view shares the surface's inverse-depth buffer. Ordering
// whole triangles by distance would let the body cut through the panels.
function paintPhilae(p,c,w,h,pixels,depth){
  const f=p.philae,v=f.simple||=philaeCraft(true);
  const {front,left,up}=p.pose;
  const world=i=>add(add(mul(front,v[i]),left,v[i+1]),up,v[i+2]);
  const [x,y,z]=p.center;
  const reference=f.ground(y,z),e=.00074;
  const n=p.time>31?norm([2*e,f.ground(y-e,z)-f.ground(y+e,z),f.ground(y,z-e)-f.ground(y,z+e)]):[1,0,0];
  const incidence=dot(p.sun,n);
  const cast=p.time>31&&x-reference<.024&&incidence>.08;
  const shadow=f.silhouette||=new Float32Array(v.length/4);
  const model=f.projected||=new Float32Array(v.length/4);
  function project(field,i,point){
    const q=voyagePoint(c,add(point,c.eye,-1));
    if(!q){field[i+2]=0;return}
    field[i]=q.x*w/c.w;field[i+1]=q.y*h/c.h;field[i+2]=1/q.z;
  }
  const origin=[reference,y,z];
  for(let i=0;i<v.length;i+=12){
    const point=add(p.center,world(i),.001);
    project(model,i/4,point);
    if(cast){
      const d=dot(add(point,origin,-1),n)/incidence;
      project(shadow,i/4,add(point,p.sun,-d));
    }
  }
  const offset=add(p.center,c.eye,-1);
  for(let pass=cast?0:1;pass<2;pass++){
    const t=pass?model:shadow;
    for(let i=0;i<t.length;i+=9){
      const a=t[i],b=t[i+1],x1=t[i+3]-a,y1=t[i+4]-b,x2=t[i+6]-a,y2=t[i+7]-b;
      const det=x1*y2-x2*y1;
      if(abs(det)<1e-6||!t[i+2]||!t[i+5]||!t[i+8])continue;
      const lo=max(0,Math.ceil(a+min(0,x1,x2))),hi=min(w-1,floor(a+max(0,x1,x2)));
      const start=max(0,Math.ceil(b+min(0,y1,y2))),end=min(h-1,floor(b+max(0,y1,y2)));
      const m=i*4,normal=world(m+3);
      const incidence=dot(normal,p.sun)*(dot(normal,offset)<0?1:-1);
      const light=255*(.255+.86*sqrt(max(0,incidence)));
      const panel=v[m+10]+v[m+22]+v[m+34]>0;
      for(let py=start;py<=end;py++)for(let px=lo;px<=hi;px++){
        const q=((px-a)*y2-(py-b)*x2)/det,r=(x1*(py-b)-y1*(px-a))/det;
        if(q<0||r<0||q+r>1)continue;
        const d0=(1-q-r)*t[i+2],d1=q*t[i+5],d2=r*t[i+8],inv=d0+d1+d2;
        const j=py*w+px,k=4*j;
        if(!pass){
          if(depth[j]&&abs(1/depth[j]-1/inv)<.00043){
            pixels[k]=min(pixels[k],21);
            pixels[k+1]=min(pixels[k+1],24);
            pixels[k+2]=min(pixels[k+2],30);
          }
          continue;
        }
        if(inv<=depth[j])continue;
        depth[j]=inv;
        let line=0;
        if(panel){
          const u=(d0*v[m+10]+d1*v[m+22]+d2*v[m+34])/inv;
          const wv=(d0*v[m+11]+d1*v[m+23]+d2*v[m+35])/inv;
          line=clamp(1-min(abs(u-round(u)),abs(wv-round(wv)))*15)*64;
        }
        for(let ch=0;ch<3;ch++)pixels[k+ch]=v[m+6+ch]*light+line;
        pixels[k+3]=255;
      }
    }
  }
}

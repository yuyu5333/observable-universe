'use strict';
// Each point stands for a small group of grains. Individual paths
// depend on the simulation's local gravity and the visible terrain.
const grainLimit=1024;
function dustFrame(s){return s.planet?.origin||s.world?.origin||s.site}
function kickDust(s,x,z,yaw,side,force,jump){
  if(still||force<=0||s.flight||s.drop||walkRemote(s))return;
  const d=s.dust??={count:0,points:new Float32Array(grainLimit*12)};
  const frame=dustFrame(s);
  if(frame!==d.frame){d.frame=frame;d.count=0}
  const rand=rng(((s.printVersion||0)+1)*89327+7541*side);
  const color=s.planet?.id==='mars'?[.865,.535,.357]:s.planet?[.67,.535,.497]:[.69,.668,.655];
  const scale=clamp(force,.12,1),spokes=round(6+scale*14);
  const ca=cos(yaw),sa=sin(yaw),v=d.points;
  for(let i=0;i<spokes;i++){
    // Neighboring grains leave the rim of the same tread together.
    const angle=(jump?1.41:.94)+(rand()-.5)*(jump?3.57:2.17);
    const front=cos(angle),out=side*sin(angle);
    const px=x+ca*.089*out+sa*.147*front,pz=z+sa*.089*out-ca*.147*front;
    const climb=(.16+.73*rand()**1.62)*scale;
    const speed=(.27+.86*rand())*(.43+.57*scale);
    for(let j=0;j<14&&d.count<grainLimit;j++){
      const arc=yaw+side*(angle+.48*(rand()-.5));
      const k=d.count++*12;
      const u=px+.02*(rand()-.5),w=pz+.02*(rand()-.5);
      const kick=speed*(.74+rand()*.46);
      v[k]=u;v[k+1]=walkFloor(s.mesh,u,w)+.006;v[k+2]=w;
      v[k+3]=sin(arc)*kick;v[k+4]=climb*(.66+.52*rand());v[k+5]=-cos(arc)*kick;
      // Wider, fainter groups suggest a veil of fines. A few smaller,
      // more contrasting points are the coarser fragments.
      const fines=rand()<.77;
      v[k+6]=fines?.023+.035*rand():.0032+.006*rand();
      v[k+7]=(fines?.095+.193*rand():.52+.44*rand())*(.55+.45*scale);
      const tone=fines?.78+.63*rand():.32+1.49*rand();
      for(let m=0;m<3;m++)v[k+8+m]=color[m]*tone;
      v[k+11]=-2;
    }
  }
}
function settleDust(s,dt){
  const d=s.dust;
  if(!d?.count)return;
  if(still||s.flight||s.drop||!s.mesh||d.frame!==dustFrame(s)){
    d.count=0;dirty=true;return;
  }
  if(s.info)return;
  const v=d.points,dv=(s.planet?.gravity??1.62)*dt;
  let alive=0;
  for(let k=0;k<d.count*12;k+=12){
    const x=v[k]+v[k+3]*dt,y=v[k+1]+(v[k+4]-.5*dv)*dt,z=v[k+2]+v[k+5]*dt;
    if(y<=walkFloor(s.mesh,x,z)||v[k+4]<-3.2)continue;
    const j=alive++*12;
    if(k!==j)v.copyWithin(j,k,k+12);
    v[j]=x;v[j+1]=y;v[j+2]=z;v[j+4]-=dv;
  }
  d.count=alive;dirty=true;
}
function dustVisible(s,c){
  return !!s.dust?.count&&!still&&!s.flight&&!s.drop&&!s.reel&&s.info!=='sample'&&
    (s.exterior||walkRemote(s)||c.gear)&&s.dust.frame===dustFrame(s);
}
// The software path uses the same point positions. Test against the
// inverse depth image, including the legs, before applying exposure.
function dustPixels(s,c,pixels,depth,w,h,lens,illumination){
  const v=s.dust.points,{eye,forward:f,right:r,up:u}=c;
  for(let k=0;k<s.dust.count*12;k+=12){
    const x=v[k]-eye[0],y=v[k+1]-eye[1],z=v[k+2]-eye[2];
    const d=x*f[0]+y*f[1]+z*f[2];
    if(d<.062)continue;
    const scale=lens/d,cx=w*.5+scale*(x*r[0]+y*r[1]+z*r[2]);
    const cy=h*.5-scale*(x*u[0]+y*u[1]+z*u[2]);
    const size=scale*v[k+6],radius=clamp(size*.5,.625,16);
    if(cx<-radius||cx>w+radius||cy<-radius||cy>h+radius)continue;
    const gain=illumination(v[k],v[k+1],v[k+2])*255;
    const opacity=v[k+7]*min(1,size*size*.64);
    for(let j=max(0,floor(cy-radius));j<=min(h-1,cy+radius);j++){
      for(let i=max(0,floor(cx-radius));i<=min(w-1,cx+radius);i++){
        const index=j*w+i;
        if(d*depth[index]>=1)continue;
        const r2=((i+.5-cx)**2+(j+.5-cy)**2)/(radius*radius);
        if(r2>=1)continue;
        const a=opacity*(1-smooth((r2-.05)/.95));
        for(let m=0;m<3;m++){
          const p=index*4+m;
          pixels[p]=lerp(pixels[p],gain*v[k+8+m],a);
        }
        const alpha=index*4+3;
        pixels[alpha]=lerp(pixels[alpha],255,a);
      }
    }
  }
}

// Let the hips follow through after the soles stop, then stand up again.
// The helmet camera stays steady. This changes only the worn suit.
function settleSuit(s,dt){
  const contact=s.touchdown;
  if(still||s.air||s.vy||s.drop||s.flight||walkRemote(s)){
    s.touchdown=null;dirty=true;return;
  }
  if(s.info)return;
  contact.t+=dt;
  const t=contact.t/.135;
  contact.bend=contact.force*(t<=1?t*(2-t):1-smooth((contact.t-.135)/.34));
  if(contact.t>=.475)s.touchdown=null;
  dirty=true;
}

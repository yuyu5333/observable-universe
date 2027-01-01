'use strict';
// Mean J2000 pole and meridian terms from JPL D-32296, without the
// periodic terms. This sky is fixed to the Moon for a simulated trip.
// X is east at the meridian, Y is north and Z points to (0° N, 0° E).
function moonEquatorial(ra,dec){
  const a=(ra-269.9949)*RAD,b=dec*RAD,d=66.5392*RAD,w=38.3213*RAD;
  const node=cos(b)*sin(a),across=sin(b)*cos(d)-cos(b)*cos(a)*sin(d);
  return [across*cos(w)-node*sin(w),sin(b)*sin(d)+cos(b)*cos(a)*cos(d),node*cos(w)+across*sin(w)];
}
let moonCatalog;
function moonStars(){
  const data=window.STARS;
  if(!data)return [];
  if(moonCatalog?.data===data)return moonCatalog.rows;
  const rows=[];
  for(let i=0;i<data.length;i+=5){
    const mag=data[i+3],bv=data[i+4];
    if(mag>6.3)continue;
    const direction=moonEquatorial(data[i],data[i+1]);
    const tint=bv<.08?'#accfff':bv<.58?'#e3eeff':bv<1.1?'#fff5e3':'#ffd1ab';
    rows.push({direction,tint,gain:clamp((6.65-mag)/6.1)});
  }
  moonCatalog={data,rows};
  return rows;
}
function paintMoonStars(s,c,ctx){
  const {w,h,focal}=c,frame=s.world?.point||moonSite(s.index);
  const global=d=>add(add(mul(frame.e,d[0]),frame.n,d[1]),frame.s,d[2]);
  const f=global(c.forward),u=global(c.up),r=global(c.right);
  const cutoff=focal/hypot(focal,w*.5+5,h*.5+5);
  ctx.save();
  for(const star of moonStars()){
    const {direction:v,tint,gain:t}=star;
    const depth=dot(v,f);
    if(depth<cutoff)continue;
    const scale=focal/depth;
    const x=w*.5+scale*dot(v,r),y=h*.5-scale*dot(v,u);
    if(x< -5||x>w+5||y< -5||y>h+5)continue;
    const a=.16+.84*sqrt(t),size=.77+t*t*1.78;
    ctx.fillStyle=tint;
    if(t>.47){
      const extent=2.6*size;
      const glow=ctx.createRadialGradient(x,y,0,x,y,extent);
      glow.addColorStop(0,tint);glow.addColorStop(1,tint+'00');
      ctx.globalAlpha=.38*t*t;ctx.fillStyle=glow;
      ctx.fillRect(x-extent,y-extent,extent*2,extent*2);
      ctx.fillStyle=tint;
    }
    ctx.globalAlpha=a;
    ctx.fillRect(x-size*.5,y-size*.5,size,size);
  }
  ctx.restore();
}

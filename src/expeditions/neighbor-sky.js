'use strict';
// A fixed-epoch sky. The observer moves from the Sun to Proxima.
// The planet's pole and orbital phase are unknown. Choose one rotation
// of the whole celestial sphere, including the Sun, for this scenario.
const neighborSolarFrame=moonFrame(-5,158);
const proximaOrigin=sky(proxima.ra,proxima.dec,proxima.ly);
const sunward=mul(norm(proximaOrigin),-1);
const proximaEast=norm(cross([0,1,0],sunward));
const proximaSouth=cross(proximaEast,sunward);
function rotateSky(v){
  const frame=neighborSolarFrame;
  return add(add(mul(frame.e,dot(v,proximaEast)),frame.n,dot(v,sunward)),frame.s,dot(v,proximaSouth));
}
function neighborTint(bv){
  return bv<.11?'#bbd8ff':bv<.5?'#e4f1ff':bv<1.08?'#ffefd7':'#ffc396';
}
let neighborRows;
function neighborStars(){
  const data=window.STARS||window.FLIGHT_STARS;
  if(neighborRows&&neighborRows.data===data)return neighborRows.rows;
  const observer=proximaOrigin,frame=neighborSolarFrame;
  const rows=[];
  // Willmer (2018), M_V = 4.81 in the Vega system.
  const sunV=4.81+5*Math.log10(proxima.ly/32.61563777);
  rows.push({v:frame.n,tint:'#fff6df',mag:sunV});
  if(data){
    for(let i=0;i<data.length;i+=5){
      const d=data[i+2],bv=data[i+4];
      const a=add(sky(data[i],data[i+1],d),observer,-1);
      const range=hypot(...a);
      if(range<.05)continue; // Proxima's own HYG entry
      const mag=data[i+3]+5*Math.log10(range/d);
      if(mag>6.55)continue;
      const v=norm(rotateSky(a));
      const tint=neighborTint(bv);
      rows.push({v,tint,mag});
    }
  }
  neighborRows={data,rows};
  return rows;
}
function neighborBearing(q){
  const v=neighborSolarFrame.n;
  return [dot(v,q.e),dot(v,q.n),dot(v,q.s)];
}
let marsRows;
function marsBackground(){
  // Use a fixed sky orientation for this lighting study.
  const data=window.STARS||window.LUNAR_STARS;
  if(marsRows&&marsRows.data===data)return marsRows.rows;
  const rows=[];
  if(data){
    for(let i=0;i<data.length;i+=5){
      const mag=data[i+3],bv=data[i+4];
      if(mag>6.55)continue;
      const v=sky(data[i],data[i+1],1);
      const tint=bv<.11?'#bbd8ff':bv<.5?'#e4f1ff':bv<1.08?'#ffefd7':'#ffc396';
      rows.push({v,tint,mag});
    }
  }
  marsRows={data,rows};
  return rows;
}
function neighborVault(s,c,ctx){
  if(!flags.stars)return;
  const p=s.planet;
  const upper=airClear(s),red=p.id==='mars';
  const frame=expeditionPoint(s),brightness=red?lerp(.84*(s.solar?.night||0),1,upper):lerp(1-.97*p.day,.98,upper)*(1-p.burst*.91);
  if(brightness<.08)return;
  if(red&&!window.STARS&&!window.LUNAR_STARS){
    p.waitingForStars=true;
    return;
  }
  let exposure=1;
  if(p.waitingForStars&&!still){
    const now=performance.now();
    p.starStart??=now;
    exposure=smooth((now-p.starStart)/520);
    if(exposure<1)dirty=true;
    else p.waitingForStars=false;
  }
  const globe=s.solar&&marsFrame(visit.time);
  const global=d=>{
    const a=add(add(mul(frame.e,d[0]),frame.n,d[1]),frame.s,d[2]);
    return globe?add(add(mul(globe.east,a[0]),globe.north,a[1]),globe.front,a[2]):a;
  };
  const f=global(c.forward),u=global(c.up),r=global(c.right),zenith=global([0,1,0]);
  const dx=c.offX||0,dy=c.offY||0;
  const cutoff=c.focal/hypot(c.focal,.5*c.w+8+abs(dx),.5*c.h+8+abs(dy));
  ctx.save();
  for(const {v,tint,mag} of red?marsBackground():neighborStars()){
    const depth=dot(v,f);
    if(depth<cutoff)continue;
    const x=c.w*.5+dx+c.focal*dot(v,r)/depth,y=c.h*.5+dy-c.focal*dot(v,u)/depth;
    if(x< -7||x>c.w+7||y< -7||y>c.h+7)continue;
    const fade=red?lerp(smooth((dot(v,zenith)-.034)/.245),1,upper):lerp(smooth((dot(v,frame.n)-.042)/(.39-.252*p.night)),1,upper);
    if(!fade)continue;
    const gain=clamp((6.8-mag)/6.6,0,1.38),a=brightness*exposure*(.23+.77*sqrt(gain))*fade;
    const radius=.36+gain*gain*.91;
    if(gain>.38){
      ctx.globalAlpha=clamp(a*gain*.63);
      skyBloom(ctx,x,y,4.8*radius,[[0,tint],[1,tint+'00']]);
    }
    ctx.globalAlpha=clamp(a);
    circle(ctx,x,y,radius,tint);
  }
  ctx.restore();
}
function neighborLabel(s,c,ctx){
  const home=neighborBearing(expeditionPoint(s));
  if(!s.planet.findSun||s.exterior||home[1]<=0||s.info||!flags.stars||s.clean)return;
  const t=c.project(add(c.eye,home));
  if(t.depth<.35||t.x<0||t.y<0||t.x>c.w||t.y>c.h)return;
  ctx.save();
  ctx.strokeStyle='#fff0c6cd';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.arc(t.x,t.y,9,0,TAU);ctx.stroke();
  const x=clamp(t.x,83,c.w-83);
  const y=t.y>156?t.y-39:t.y+38;
  ctx.textAlign='center';ctx.font='600 13px system-ui';
  ctx.fillStyle='#080e20df';ctx.beginPath();
  ctx.roundRect(x-69,y-16,138,32,12);ctx.fill();
  ctx.fillStyle='#fff5d9';ctx.fillText('Our Sun · '+proxima.ly.toFixed(2)+' ly',x,y+4);
  ctx.restore();
}

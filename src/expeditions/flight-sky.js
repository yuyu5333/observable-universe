'use strict';
// All star coordinates below use the planet axes, with Proxima at zero.
// Keep positions in light-years to resolve parallax along the moving line
// of sight. Use the same photometry and extinction-free sky as the walk.
function flightCatalog(path){
  const data=window.STARS||window.FLIGHT_STARS;
  if(path.sky&&path.sky.data===data)return path.sky;
  const rows=[];
  const full=path.sky&&!still&&!!window.STARS;
  const start=full?performance.now():null;
  const home=mul(neighborSolarFrame.n,proxima.ly);
  rows.push({name:'Sun',v:home,tint:'#fff5d9',m:4.81-5*Math.log10(32.61563777)});
  let mag=11;
  if(data)for(let i=0;i<data.length;i+=5){
    const d=data[i+2],v=rotateSky(add(sky(data[i],data[i+1],d),proximaOrigin,-1));
    if(hypot(...v)<.05){mag=data[i+3];continue}
    const m=data[i+3]-5*Math.log10(d);
    const name=d<4.6&&data[i+3]<1?'Alpha Centauri A + B':'';
    const late=full&&data[i+3]>4.75&&d>=9;
    rows.push({v,tint:neighborTint(data[i+4]),m,name,late});
  }
  return path.sky={data,rows,mag,start};
}
function crossPoint(c,p){
  const v=add(p,c.eye,-1),z=-dot(v,c.back);
  if(z<=0)return null;
  return {x:c.cx+c.focal*dot(c.right,v)/z,y:c.cy-c.focal*dot(c.up,v)/z,z};
}
function flightLabel(x,y,r,title,gain,dir,up=false){
  if(immersive||journey.chart||!flags.names||gain<.01||x<9||x>W-9||y<27||y>H*.72)return;
  const sign=up?-1:1;
  pen.save();
  pen.font='540 '+(W<540?'12':'14')+'px system-ui';
  const w=pen.measureText(title).width;
  const dx=r+17,dy=r+23;
  if((dir===1?W-x:x)<w+dx+24)dir*=-1;
  const h=clamp(x+dir*dx,dir===1?12:w+15,dir===1?W-w-15:W-12);
  const v=clamp(y+sign*dy,33,H*.68);
  const a=Math.atan2(v-y,h-x);
  if(hypot(h-x,v-y)<r+5){pen.restore();return}
  const fade=smooth(min(x-8,W-x-8,y-24,H*.72-y)/38);
  pen.globalAlpha*=clamp(gain)*fade;
  pen.lineWidth=1;pen.strokeStyle='#a8efee91';
  pen.beginPath();pen.moveTo(x+cos(a)*(r+3),y+sin(a)*(r+3));
  pen.lineTo(h,v);pen.lineTo(h+dir*9,v);pen.stroke();
  pen.shadowColor='#040817';pen.shadowBlur=7;
  pen.fillStyle='#d7f2ff';pen.textAlign=dir===1?'left':'right';
  pen.textBaseline='middle';
  pen.fillText(title,h+dir*14,v);
  pen.restore();
}
function flightField(c,path){
  const catalog=flightCatalog(path);
  const ox=c.eye[0]*AU,oy=c.eye[1]*AU,oz=c.eye[2]*AU;
  const clip=c.focal/hypot(c.focal,max(c.cx,W-c.cx)+8,max(c.cy,H-c.cy)+8);
  const gain=pen.globalAlpha;
  const exposure=.98-.38*smooth((c.t-23)/2)*(1-smooth((c.t-28)/2));
  const labels=[];
  const shade=1-smooth((c.t-33)/5);
  const ready=catalog.start===null?1:smooth((performance.now()-catalog.start)/410);
  if(ready<1)dirty=true;
  if(flags.stars)for(const {v,tint,m,name,late} of catalog.rows){
    const a=v[0]-ox,b=v[1]-oy,d=v[2]-oz;
    const z=-(a*c.back[0]+b*c.back[1]+d*c.back[2]);
    const r2=a*a+b*b+d*d;
    if(z<=0||z*z<clip*clip*r2)continue;
    const k=c.focal/z,x=c.cx+(a*c.right[0]+b*c.right[1]+d*c.right[2])*k;
    const y=c.cy-(a*c.up[0]+b*c.up[1]+d*c.up[2])*k;
    if(x< -7||x>W+7||y< -7||y>H+7)continue;
    const mag=m+2.5*Math.log10(r2);
    if(mag>6.55)continue;
    const g=clamp((6.8-mag)/6.6,0,1.38);
    const alpha=exposure*(.23+.77*sqrt(g))*(late?ready:1);
    const radius=.36+g*g*.91+shade*max(0,-mag)*.12;
    if(g>.38){
      pen.globalAlpha=gain*clamp(alpha*g*.63);
      skyBloom(pen,x,y,4.8*radius,[[0,tint],[1,tint+'00']]);
    }
    if(mag<.5&&shade){
      pen.globalAlpha=gain*clamp(-mag*.115+.21)*shade;
      skyBloom(pen,x,y,radius*16,[[0,tint],[.25,tint+'35'],[1,tint+'00']]);
    }
    pen.globalAlpha=gain*clamp(alpha);
    circle(pen,x,y,radius,tint);
    if(name){
      const home=name==='Sun';
      const weight=home?1-smooth((c.t-36.5)/.7):smooth((c.t-14.82)/.75);
      labels.push([x,y,6,name,weight,home?-1:1,!home||c.t<16]);
    }
  }
  pen.globalAlpha=gain;
  return labels;
}
function flightTargetSpot(p,strength,tint,r){
  const {x,y}=p;
  pen.save();
  pen.globalCompositeOperation='lighter';
  pen.globalAlpha*=strength;
  skyBloom(pen,x,y,r*6,[[0,tint],[.063,tint+'c4'],[.22,tint+'4e'],[.45,tint+'18'],[1,tint+'00']]);
  circle(pen,x,y,max(.74,r*.29),'#fff5e6');
  pen.restore();
}
function flightDwarf(c,path){
  const center=crossPoint(c,O);
  if(!center)return;
  const r=c.focal*bMetric.star/sqrt(c.starRange*c.starRange-bMetric.star*bMetric.star);
  const {x,y}=center;
  if(y+r*6<0||y-r*6>H||x+r*6<0||x-r*6>W)return;
  const magnitude=path.sky.mag+5*Math.log10(c.starRange*AU/proxima.ly);
  const approach=smooth((c.t-15.1)/1.6);
  const appear=clamp((7-magnitude)/13);
  if(r<13){
    const radius=lerp(1.7,12.4,smooth((8-magnitude)/26));
    flightTargetSpot(center,(.11*approach+.89*appear)*(1-smooth((r-3)/10)),'#ff9961',radius);
  }
  if(r>.52)paintDwarf(c,center,r);
  const beacon=approach*(1-smooth((c.t-23.64)/.64));
  if(!immersive&&flags.names&&beacon>.001){
    const ring=12+max(0,r-1)+4*smooth((c.t-19)/3);
    pen.save();
    pen.globalAlpha*=beacon;
    pen.strokeStyle='#ffd1abca';pen.lineWidth=1.05;
    for(let i=0;i<4;i++){
      pen.beginPath();pen.arc(x,y,ring,i*PI/2-.33,i*PI/2+.33);pen.stroke();
    }
    flightLabel(x,y,ring,'Proxima',1,1);
    pen.restore();
  }
}
function flightPlanet(c){
  const p=crossPoint(c,bCenter);
  if(!p)return;
  const weight=smooth((c.t-28.25)/.75);
  if(!weight)return;
  const distance=c.planetRange/bMetric.radius;
  const size=c.focal/sqrt(distance*distance-1);
  const fade=1-smooth((size-4)/6);
  if(fade)flightTargetSpot(p,fade*weight,'#aadeff',2+size*.84);
  if(c.t>=bMetric.inbound&&size>=3){
    pen.save();
    pen.globalAlpha*=smooth((size-3)/2.8);
    drawBGlobe(c,{x:p.x,y:p.y,size},distance,bMetric.axes);
    pen.restore();
  }
  if(immersive||journey.chart||!flags.names)return;
  const alpha=weight*(1-smooth((c.t-36.15)/1.18));
  if(alpha<.01)return;
  pen.save();
  pen.globalAlpha*=alpha;
  const r=clamp(size+10,13,68);
  circle(pen,p.x,p.y,r,null,'#92ffed8a',1.05);
  flightLabel(p.x,p.y,r,'Proxima b',1,1,true);
  pen.restore();
}
function paintInterstellar(t,path=journey){
  const c=path.chart?flightChartCamera(path):interstellarCamera(t,path.stops,path.legs);
  pen.save();
  pen.globalAlpha=c.blend;
  pen.fillStyle='#030610';pen.fillRect(0,0,W,H);
  const k=smooth((t-10)/3)*(1-smooth((t-33)/6));
  if(k){
    pen.globalAlpha=k*c.blend;
    skyBloom(pen,.57*W,.25*H,min(W,H)*.95,[[0,'#18253a70'],[.56,'#19193133'],[1,'#09091e00']]);
  }
  pen.globalAlpha=c.blend;
  const labels=flightField(c,path);
  flightDwarf(c,path);flightPlanet(c);
  if(path.chart)paintFlightSite(c,path.chart);
  for(const label of labels)flightLabel(...label);
  pen.restore();
}

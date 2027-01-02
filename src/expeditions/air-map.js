'use strict';
// North-up charts share the digital image coordinates of the on-foot
// survey. A mid-latitude scale correction keeps local distances legible.
function rotorIndex(w,h){
  const cell=jezeroOverview,cosine=cos(18.46*RAD);
  const meters=cell.w*cell.step*cosine/w;
  const box={x:cell.left,z:12164-h*meters/2,scale:meters,cosine};
  const lines=ingenuityFlights.map(leg=>{
    const line=new Float32Array(leg.track.length);
    const start=jezeroPixel({lon:leg.start[0],lat:leg.start[1]});
    let x=0,y=0;
    for(let j=0;j<line.length;j+=2){
      x+=leg.track[j];y+=leg.track[j+1];
      line[j]=(start.x-box.x+x*1e-7*jezeroMeter)*cosine/meters;
      line[j+1]=(start.z-box.z-y*1e-7*jezeroMeter)/meters;
    }
    return line;
  });
  return {box,lines};
}
function pickRotorFlight(book,x,y){
  let best=Infinity,index=0;
  for(let i=0;i<book.lines.length;i++){
    const points=book.lines[i];
    for(let j=0;j<points.length;j+=2){
      const a=points[j]-x,b=points[j+1]-y,d=a*a+b*b;
      if(d<best){best=d;index=i}
    }
  }
  return index+1;
}
function rotorInset(path,w,h){
  const xs=path.raw.map(q=>q[0]),zs=path.raw.map(q=>q[1]);
  const a=min(...xs),b=max(...xs),c=min(...zs),d=max(...zs);
  const scale=max(64,(b-a)/.737,(d-c)*w/(h*.648))/w;
  const u=.5*(a+b)-.5*w*scale,v=.5*(c+d)-.5*h*scale;
  const start=jezeroPixel(path.origin),cosine=cos(path.origin.lat*RAD);
  const box={x:start.x+u/cosine,z:start.z+v,scale,cosine};
  return {box,pos:(x,z)=>[(x-u)/scale,(z-v)/scale]};
}
function sortieGraph(path,w,h){
  const {leg}=path;
  const extent=w-157;
  return {time:x=>leg.seconds*clamp((x-104)/extent),
    point:t=>[104+extent*t/leg.seconds,h-95-(h-201)*rotorSample(path,t).h/leg.peak]};
}
function airBackground(p,box,w,h,overview){
  p.fillStyle='#302128';p.fillRect(0,0,w,h);
  // Inset charts use any decoded one-meter map under the flight.
  // Browsing the log alone only requests the 8 m overview.
  for(const key of new Set(['basin',...toneFields.keys()])){
    if(!toneFields.has(key))continue;
    const {cell,img}=toneFields.get(key);
    if(overview&&key!=='basin')continue;
    p.drawImage(img,(cell.left-box.x)*box.cosine/box.scale,(cell.top-box.z)/box.scale,
      cell.w*cell.step*box.cosine/box.scale,cell.h*cell.step/box.scale);
  }
  const g=p.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#26120fc9');g.addColorStop(.24,'#47241956');
  g.addColorStop(.7,'#28160e4d');g.addColorStop(1,'#160f14de');
  p.fillStyle=g;p.fillRect(0,0,w,h);
}
function airScale(p,scale,w,h,caption,overview=false){
  const unit=10**Math.floor(Math.log10(scale*w*.26));
  const length=[5,2,1].find(n=>unit*n/scale<=w*.26)*unit;
  p.fillStyle='#ffffff';p.textAlign='left';p.font='600 27px system-ui';
  p.fillText('N ↑',overview?w-82:26,43);
  p.fillText(length>=1000?length/1000+' km':length+' m',26,h-38);
  p.fillRect(26,h-25,length/scale,4);
  p.textAlign='right';p.font='500 25px system-ui';
  p.fillText(caption,overview?w-212:w-25,h-23);
}
function traceAir(p,line){
  let u=-99,v=-99;
  for(let i=0;i<line.length;i+=2){
    const x=line[i],y=line[i+1];
    if(!i)p.moveTo(x,y);
    else if(i===line.length-2||abs(x-u)+abs(y-v)>.8)p.lineTo(x,y);
    else continue;
    u=x;v=y;
  }
}
function inkFlight(p,back,fore,color){
  p.strokeStyle='#040d19db';p.lineWidth=back;p.stroke();
  p.strokeStyle=color;p.lineWidth=fore;p.stroke();
}
function drawRotorRoute(p,book,w,h,leg){
  airBackground(p,book.box,w,h,true);
  p.beginPath();
  for(const line of book.lines)traceAir(p,line);
  inkFlight(p,9,4,'#7bf5e8');
  for(const line of book.lines)circle(p,line[0],line[1],4.2,'#dafff9','#052524',2.1);
  p.beginPath();
  const line=book.lines[leg.number-1];
  traceAir(p,line);
  inkFlight(p,14,8,'#ffc373');
  const i=floor(line.length/4)*2,x=line[i],y=line[i+1];
  circle(p,x,y,17,'#ffb95738','#09141c',7);
  circle(p,x,y,17,'#ffb95738','#ffe0ae',4);
  circle(p,x,y,6,'#ffdb9e','#231a12',2);
  const tx=x>590?x-82:x+82,ty=y>270?y-59:y+59;
  p.beginPath();p.moveTo(x,y+(ty>y?18:-18));p.lineTo(tx,ty);inkFlight(p,6,2,'#ffda9e');
  p.fillStyle='#10212e';p.beginPath();
  p.roundRect(tx-54,ty-23,108,46,20);p.fill();
  p.fillStyle='#ffdfad';p.font='600 28px system-ui';p.textAlign='center';
  p.fillText('#'+leg.number,tx,ty+10);
  airScale(p,book.box.scale,w,h,'NASA · 72 flights',true);
}
function drawSingleFlight(p,path,w,h,time){
  const {pos,box}=rotorInset(path,w,h);
  airBackground(p,box,w,h,false);
  const start=pos(...path.raw[0]),end=pos(...path.raw.at(-1));
  p.beginPath();p.moveTo(...start);
  for(const q of path.raw)p.lineTo(...pos(...q));
  inkFlight(p,14,6,'#87ffed');
  circle(p,...start,16,'#112e39','#c1fff6',6);
  circle(p,...end,10,'#ffda9b','#1e1b1b',3);
  if(time!==null){
    const q=rotorSample(path,time);
    circle(p,...pos(q.x,q.z),9,'white','#08202a',3);
  }
  p.textAlign='right';p.font='600 26px system-ui';p.fillStyle='#ffffff';
  p.fillText(path.leg.speed?'Ground track':'Hover area',w-26,42);
  airScale(p,box.scale,w,h,'NASA · Flight '+path.leg.number);
}
function drawSortieGraph(p,path,w,h,t){
  const {leg}=path,graph=sortieGraph(path,w,h);
  p.fillStyle='#0c1926';p.fillRect(0,0,w,h);
  p.strokeStyle='#b2e1f232';p.lineWidth=2;
  p.textAlign='right';p.font='500 26px system-ui';p.fillStyle='#d4e8fa';
  p.beginPath();
  for(const f of [0,.5,1]){
    const y=h-95-f*(h-201);
    p.fillText(f*leg.peak+' m',89,y+8);
    p.moveTo(103,y);p.lineTo(w-52,y);
  }
  p.stroke();
  p.textAlign='left';p.fillText('0 s',102,h-37);
  p.textAlign='right';p.fillText(leg.seconds+' s',w-52,h-37);
  p.beginPath();
  for(let i=0;i<=360;i++)p.lineTo(...graph.point(leg.seconds*i/360));
  const fill=p.createLinearGradient(0,105,0,h-95);
  fill.addColorStop(0,'#69dfc35c');fill.addColorStop(1,'#4e8fc707');
  p.fillStyle=fill;p.fill();
  p.strokeStyle='#77e9dc';p.lineWidth=6;p.stroke();
  const [x,y]=graph.point(t);
  p.beginPath();p.moveTo(x,80);p.lineTo(x,h-81);
  p.strokeStyle='#fcd6a7';p.lineWidth=3;p.stroke();
  circle(p,x,y,12,'#ffe3af','#14212a',4);
  p.fillStyle='#acbecd';p.textAlign='left';
  p.fillText('Simulated altitude',30,52);
  p.fillStyle='#ffdcaa';p.font='600 31px system-ui';p.textAlign='right';
  p.fillText(t.toFixed(1)+' s   ·   '+rotorSample(path,t).h.toFixed(1)+' m',w-34,53);
}

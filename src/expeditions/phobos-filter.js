'use strict';
// A filtered solar view. The orbit uses the time-dependent sky
// direction on the ground and exactly the same projection at full zoom.
function readMastcam(s){
  const q=s.transit,image=$('#phobos-frames'),status=$('#phobos-message');
  const reset=msg=>{
    if(visit.walk!==s||s.transit!==q||q.mode!=='compare')return;
    status.textContent=msg;status.hidden=!msg;dirty=true;
  };
  if(image.naturalWidth===2048&&image.complete){q.detector=image;reset('');return}
  if(!image.dataset?.map)return;
  reset('Loading 160 Mastcam-Z frames…');
  image.onload=()=>{
    if(image.naturalWidth!==2048||image.naturalHeight!==1280){image.onerror();return}
    q.detector=image;reset('');
  };
  image.onerror=()=>reset('Frames unavailable. Select Compare to retry.');
  image.src=image.dataset.map;
}
function mastcamIndex(time){
  const ms=round(time*1000)-mastcamOffset;
  let lo=0,hi=mastcamTimes.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(ms>=mastcamTimes[mid])lo=mid;
    else hi=mid;
  }
  return ms-mastcamTimes[lo]<=mastcamTimes[hi]-ms?lo:hi;
}
function mastcamFilm(q,index){
  if(!q.tile){
    q.tile=document.createElement('canvas');
    q.tile.width=q.tile.height=128;
  }
  if(q.mark===index)return q.tile;
  const pen=q.tile.getContext('2d',{willReadFrequently:true});
  pen.drawImage(q.detector,(index%16)*128,floor(index/16)*128,128,128,0,0,128,128);
  // Original 8-bit detector grid. Normalize each Bayer site with the
  // same fixed black level and gains for the whole observation.
  const frame=pen.getImageData(0,0,128,128),a=frame.data;
  const levels=[79,54,54,36],samples=q.pixels??=new Float32Array(128*128);
  for(let j=0,k=0;j<128;j++)for(let i=0;i<128;i++,k++){
    samples[k]=(a[4*k]-40)/levels[(i&1)+2*(j&1)];
  }
  // Equal total weight for each Bayer site. The 3-by-3 reconstruction
  // keeps the same pixel centers without a magnified checkerboard.
  for(let j=0,k=0;j<128;j++)for(let i=0;i<128;i++,k++){
    const v=i&&j&&i<127&&j<127?(4*samples[k]+2*(samples[k-1]+samples[k+1]+samples[k-128]+samples[k+128])+
      samples[k-129]+samples[k-127]+samples[k+127]+samples[k+129])/16:samples[k];
    a[4*k]=a[4*k+1]=a[4*k+2]=clamp((v-.046)*1.04)*255;
  }
  pen.putImageData(frame,0,0);
  q.mark=index;
  return q.tile;
}
let phobosSurface;
function filteredPhotosphere(){
  if(phobosSurface)return phobosSurface;
  const cv=document.createElement('canvas'),n=704;
  cv.width=cv.height=n;
  const ctx=cv.getContext('2d'),data=ctx.createImageData(n,n),raw=data.data;
  const random=rng(4397);
  // Simulated limb darkening and granulation. Keep the photosphere
  // fixed as Phobos moves so its outline can be compared frame by frame.
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const dx=2*(x+.5)/n-1,dy=2*(y+.5)/n-1;
    const mu=sqrt(max(0,1-dx*dx-dy*dy));
    const grains=(random()+random()-1)*.043+.018*sin(92*dx+11*sin(44*dy))*sin(121*dy+8*sin(39*dx));
    const v=clamp(.056+.944*mu+grains);
    raw[k]=240+24*v+75*grains;
    raw[k+1]=98+131*v**.69;
    raw[k+2]=26+125*v**.91;
    raw[k+3]=255;
  }
  ctx.putImageData(data,0,0);
  return phobosSurface=cv;
}
function phobosDisk(frame,ctx,x,y,r,filter){
  const {limb}=frame;
  if(filter>.02){
    ctx.save();ctx.globalAlpha=filter;
    skyBloom(ctx,x,y,2.18*r,[[0,'#ffc66838'],[.46,'#fa974427'],[.61,'#ea5c1812'],[1,'#ae522300']]);
    skyBloom(ctx,x,y,1.114*r,[[0,'#ff8c2900'],[.9,'#ffb44457'],[.94,'#f1722916'],[1,'#c6532700']]);
    ctx.restore();
  }
  ctx.save();
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.clip();
  ctx.fillStyle='#fff9e2';ctx.fillRect(x-r,y-r,2*r,2*r);
  if(filter>0){
    ctx.globalAlpha=filter;
    ctx.drawImage(filteredPhotosphere(),x-r,y-r,2*r,2*r);
  }
  ctx.beginPath();ctx.moveTo(x+limb[0]*r,y+limb[1]*r);
  for(let k=2;k<limb.length;k+=2)ctx.lineTo(x+limb[k]*r,y+limb[k+1]*r);
  ctx.closePath();
  ctx.globalAlpha=.78+.22*filter;ctx.fillStyle='#060708';
  ctx.fill();ctx.restore();
}
function comparePhobos(q,c,ctx,layout){
  const stack=c.w<c.h*.9;
  const gap=stack?layout.height/2:c.w/2;
  const pitch=stack?gap:layout.height;
  const span=stack?c.w:gap;
  const r=max(1,min((pitch-36)*.46,max(span*.279,span*.5-61)));
  const x=stack?c.w/2:c.w*.25,y=layout.y-(stack?gap*.5:0)-14;
  const u=x+(stack?0:gap),v=y+(stack?gap:0);
  if(q.filmW!==c.w||q.filmH!==c.h){
    const control=$('#phobos-steps');
    control.style.left=u+'px';control.style.top=v+'px';
    control.style.width=min(span-12,2*r+146)+'px';
    q.filmW=c.w;q.filmH=c.h;
  }
  phobosDisk(q.frame,ctx,x,y,r,1);
  const index=mastcamIndex(q.time),tile=mastcamFilm(q,index);
  const width=r*128/48;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.drawImage(tile,u-width*.5,v-width*.5,width,width);
  ctx.restore();
  ctx.fillStyle='#ffd7a6';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='550 '+(c.w<520||layout.low?'12':'14')+'px system-ui';
  ctx.fillText('Orbit model',x,y+r+21);
  ctx.fillStyle='#dce9f0';
  ctx.fillText('Mastcam-Z · '+(index+1)+' / 160',u,v+r+21);
}
function paintPhobos(s,c,ctx){
  const q=s.transit||s.sunWatch,{frame,zoom}=q;
  const layout=phobosLayout(c.w,c.h);
  const filter=smooth((zoom-.44)/.49);
  ctx.save();
  if(filter>0){
    ctx.globalAlpha=filter;ctx.fillStyle='#060708';ctx.fillRect(0,0,c.w,c.h);ctx.globalAlpha=1;
  }
  if(zoom===1&&q.mode==='compare'&&q.detector){
    comparePhobos(q,c,ctx,layout);
  }else{
    const p=c.project(add(c.eye,frame.sun));
    if(p.depth<.12){ctx.restore();return}
    const r=frame.radius*c.focal/p.depth;
    if(filter<1){
      ctx.globalAlpha=1-filter;
      skyBloom(ctx,p.x,p.y,min(c.h,c.focal*.54),[[0,'#fffdf6'],[.062,'#fffbdad9'],[.26,'#ffdca471'],[1,'#ffd08700']]);
      skyBloom(ctx,p.x,p.y,9*r,[[0,'#fffcee'],[.23,'#ffffeb98'],[1,'#fffdda00']]);
      ctx.globalAlpha=1;
    }
    phobosDisk(frame,ctx,p.x,p.y,r,filter);
  }
  ctx.restore();
}
let transitShadow;
function phobosCurve(q){
  const canvas=$('#phobos-curve');
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  transitShadow??=Array.from({length:4*phobosDuration+1},(_,k)=>phobosFrame(k*.25).covered);
  ctx.clearRect(0,0,w,h);ctx.beginPath();ctx.moveTo(0,h);
  for(let i=0;i<transitShadow.length;i++)ctx.lineTo(i*w/(transitShadow.length-1),h-5-transitShadow[i]*h*3.82);
  ctx.lineTo(w,h);
  ctx.fillStyle='#f3c49225';ctx.fill();
  ctx.strokeStyle='#fad29d97';ctx.lineWidth=2.4;ctx.stroke();
  const x=q.time*w/phobosDuration;
  ctx.fillStyle='#8febdd2d';ctx.save();ctx.clip();ctx.fillRect(0,0,x,h);ctx.restore();
  ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);
  ctx.lineWidth=3;ctx.strokeStyle='#95faeb';ctx.stroke();
}

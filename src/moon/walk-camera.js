'use strict';
function walkPhotoSize(w,h){
  const scale=min(w<640?3:2,2560/max(w,h),sqrt(4080000/(w*h)));
  return {w:round(w*scale),h:round(h*scale)};
}
function skyPhotoDetails(s){
  if(s.planet)return expeditionPhoto(s);
  if(!s.reel&&!s.epoch)return null;
  const e=s.reel||{t:s.epoch.t,rise:s.epoch.name==='as8',custom:true,point:s.world.point};
  const place=e.remote?'From Earth':e.custom?moonCoords(e.point):'Mare Crisium';
  const time=skyTime(e);
  if(e.rise)return {title:s.reel?'Earthrise':'Lunar flight',
    place:s.reel?'Apollo 8 · '+time:place,stamp:'24 DEC 1968',
    file:'COSMOS-Earthrise-'+round(e.t)+'.png'};
  const title=e.remote?'Lunar eclipse':'Solar eclipse';
  return {title,place,stamp:'14 MAR 2025 · '+time,file:'COSMOS-'+title.replace(' ','-')+'-'+time.slice(0,8).replaceAll(':','')+'Z.png'};
}
function takeWalkPhoto(s){
  if(s.info||s.drop)return;
  if(s.reel?.remote&&s.reel.rise)return;
  releaseWalk(s);s.clean=false;s.info='photo';
  const {w,h}=walkPhotoSize(W,H);
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  const c=walkCamera(s,W,H);
  const sky=image.getContext('2d');
  sky.setTransform(w/W,0,0,h/H,0,0);
  if(s.reel?.remote)drawSkyAlternate(s,c,sky);
  else{
    paintWalkSky(s,c,sky);
    // Read WebGL before it releases the drawing buffer.
    const world=walkCanvas('#walk-world',w,h,1);
    paintWalkWorld(s,c,sky,world);
    if(!world.hidden)sky.drawImage(world,0,0,W,H);
    if(s.sunWatch)shadePhobos(s.sunWatch,sky);
  }
  s.photoCard={image,caption:true,version:0};
  $('#walk-card').hidden=false;
  writeWalkPhoto(s);
  $('#walk-retake').focus({preventScroll:true});
  dirty=true;
}
function writeWalkPhoto(s){
  const card=s.photoCard,{image,caption}=card;
  const label=skyPhotoDetails(s);
  const cv=$('#walk-print'),w=cv.width=image.width,h=cv.height=image.height;
  const p=cv.getContext('2d');
  p.drawImage(image,0,0);
  if(caption){
    const unit=min(w/480,h/720),pad=34*unit;
    const g=p.createLinearGradient(0,h-unit*154,0,h);
    g.addColorStop(0,'#02050a00');g.addColorStop(1,'#020812d9');
    p.fillStyle=g;p.fillRect(0,h-154*unit,w,154*unit);
    p.fillStyle='#a5f5ec';
    p.font='600 '+(14*unit)+'px system-ui';
    p.fillText(label?'COSMOS    /    SIMULATION':'C O S M O S    /    SIMULATED VIEW',pad,h-73*unit);
    p.font='600 '+(30*unit)+'px system-ui';p.fillStyle='#f7f9fa';
    const open=s.flight||s.world?.outside;
    p.fillText(label?label.title:open?s.flight?'Lunar flight':'Lunar traverse':s.site.name,pad,h-pad);
    p.textAlign='right';p.font='500 '+(18*unit)+'px system-ui';
    p.fillText(label?label.place:open?moonCoords(s.world.point):s.driving?'Yutu 2':s.portrait?'Camera rover':s.site.en.split(' · ')[0],w-pad,h-pad);
    p.font='500 '+(14*unit)+'px system-ui';p.fillStyle='#c4d2db';
    p.fillText(label?label.stamp:moonSource(s)+' TERRAIN',w-pad,h-73*unit);
  }
  $('#walk-caption').setAttribute('aria-pressed',caption);
  const download=$('#walk-download'),note=$('#walk-file'),version=++card.version;
  if(card.href)URL.revokeObjectURL(card.href);
  download.removeAttribute('href');
  note.textContent='Preparing image…';
  const finish=blob=>{
    if(card!==s.photoCard||version!==card.version)return;
    if(!blob){note.textContent='This view cannot be saved. Try a different viewpoint.';return}
    download.download=label?label.file:s.flight||s.world?.outside?'COSMOS-Moon.png':
      'COSMOS-'+s.site.id+(s.driving?'-yutu-2':s.portrait?'-rover':'-moonwalk')+'.png';
    download.href=card.href=URL.createObjectURL(blob);
    note.textContent=w+' × '+h+' px · PNG · Local only';
  };
  try{cv.toBlob(finish,'image/png')}catch{finish(null)}
}
function closeWalkPhoto(s){
  if(s.photoCard.href)URL.revokeObjectURL(s.photoCard.href);
  s.photoCard=null;
  $('#walk-download').removeAttribute('href');
  $('#walk-card').hidden=true;
  const print=$('#walk-print');print.width=print.height=1;
}

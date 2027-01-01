'use strict';
function walkPhotoSize(w,h){
  const scale=min(w<640?3:2,2560/max(w,h),sqrt(4080000/(w*h)));
  return {w:round(w*scale),h:round(h*scale)};
}
function takeWalkPhoto(s){
  if(s.info||s.drop)return;
  releaseWalk(s);s.clean=false;s.info='photo';
  const {w,h}=walkPhotoSize(W,H);
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  const c=walkCamera(s,W,H);
  const sky=image.getContext('2d');
  sky.setTransform(w/W,0,0,h/H,0,0);
  paintWalkSky(s,c,sky);
  // Render a fresh frame and read it before WebGL releases the drawing
  // buffer. The screen overlays never enter the image.
  const world=walkCanvas('#walk-world',w,h,1);
  paintWalkWorld(s,c,sky,world);
  if(!world.hidden)sky.drawImage(world,0,0,W,H);
  s.photoCard={image,caption:true,version:0};
  $('#walk-card').hidden=false;
  writeWalkPhoto(s);
  $('#walk-retake').focus({preventScroll:true});
  dirty=true;
}
function writeWalkPhoto(s){
  const card=s.photoCard,{image,caption}=card;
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
    p.fillText('C O S M O S    /    SIMULATED VIEW',pad,h-73*unit);
    p.font='600 '+(30*unit)+'px system-ui';p.fillStyle='#f7f9fa';
    const open=s.flight||s.world?.outside;
    p.fillText(open?s.flight?'Lunar flight':'Lunar traverse':s.site.name,pad,h-pad);
    p.textAlign='right';p.font='500 '+(18*unit)+'px system-ui';
    p.fillText(open?moonCoords(s.world.point):s.driving?'Yutu 2':s.portrait?'Camera rover':s.site.en.split(' · ')[0],w-pad,h-pad);
    p.font='500 '+(14*unit)+'px system-ui';p.fillStyle='#c4d2db';
    p.fillText(moonSource(s)+' TERRAIN',w-pad,h-73*unit);
  }
  $('#walk-caption').setAttribute('aria-pressed',caption);
  const download=$('#walk-download'),note=$('#walk-file'),version=++card.version;
  if(card.href)URL.revokeObjectURL(card.href);
  download.removeAttribute('href');
  note.textContent='Preparing image…';
  const finish=blob=>{
    if(card!==s.photoCard||version!==card.version)return;
    if(!blob){note.textContent='This view cannot be saved. Try a different viewpoint.';return}
    download.download=s.flight||s.world?.outside?'COSMOS-Moon.png':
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

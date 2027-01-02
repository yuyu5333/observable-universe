'use strict';
// The black holes inherit their host catalog directions. The theoretical
// demonstration has no sky coordinates and never appears among sky markers.
const blackHoles=[
  {id:'sgr-a',host:'galactic-center',name:'Sagittarius A*',en:'Sgr A* · Milky Way',
    aliases:['Sgr A','Sgr A*','Black hole','Supermassive black hole','Sagittarius A'],
    desc:'Stars orbit an unseen mass near the center of the Milky Way. The Event Horizon Telescope combined radio measurements from 2017 to reconstruct a ring of emission around its shadow.',
    mass:'≈ 4 million M☉',year:2022,credit:'eso2208-eht-mwa',image:'eht-sgr-a',tilt:-.145,latitude:.214},
  {id:'m87-star',host:'m87',name:'M87*',en:'Messier 87 · Virgo A',
    aliases:['Black hole','Supermassive black hole','M87 black hole','Messier 87*'],
    desc:'The nucleus of the giant galaxy M87 contains a black hole billions of times more massive than the Sun. In 2019 the Event Horizon Telescope released its first image of the surrounding emission and shadow.',
    mass:'≈ 6.5 billion M☉',year:2019,credit:'eso1907a',image:'eht-m87',tilt:.32,latitude:.72}
];
const wormhole={id:'wormhole',name:'Wormhole',en:'Hypothetical geometry',kind:'Hypothesis',
  stage:2,metric:'No known location',aliases:['Einstein Rosen bridge','Ellis throat','Portal','Wormholes'],
  desc:'A wormhole is a hypothetical link between regions of spacetime. No traversable wormhole has been observed. Cross the throat to see light from two imagined skies bend around you. The camera turns to look back after passing through. This model has no position in the astronomical catalog.'};
const gravity={wormhole};
catalog.push(wormhole);
for(const o of blackHoles){
  const host=byId(o.host);
  o.kind='Black hole';o.stage=host.stage;o.ly=host.ly;
  gravity[o.host]=o;catalog.push(o);
  const initial=camera(0,0,1,1.38,.43,3.2,O,-.12);
  const east=add(mul(initial.right,cos(o.tilt)),initial.up,-sin(o.tilt));
  const pole=add(mul(cross(initial.back,east),cos(o.latitude)),initial.back,sin(o.latitude));
  o.axes={east,pole,prime:cross(east,pole)};
}
function gravityDetails(o){
  const hole=gravity[o.host||o.id];
  if(!hole)return;
  const notes=document.createElement('section');
  if(hole===wormhole){
    notes.innerHTML='<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://www.einstein-online.info/en/explandict/Wormhole/">Einstein Online · Wormholes ↗</a>';
  }else{
    notes.innerHTML=m31Row('Inferred mass',hole.mass)+
      '<p><b class="ev-obs">Observed</b> · EHT radio image. <b class="ev-sim">Simulated</b> · Non-spinning lens with an illustrative thin disk. The two views have independent scales.</p>';
    const button=document.createElement('button');
    button.className='companion';
    button.textContent=o===hole?'View EHT image':'Explore '+hole.name;
    button.onclick=()=>openVisit(hole.id,o===hole);
    notes.append(button);
  }
  detail.append(notes);
}
function setObservation(observed){
  haltFlight();
  setSpin(false);
  visit.observation=observed||!flags.model;
  lastHud=-1;dirty=true;save();
}
function lensHud(model,panel){
  const tunnel=model===wormhole,observed=!tunnel&&visit.observation;
  const key=[model.id,observed,flags.model,visit.otherSky].join('|');
  if(panel.view!==key){
    panel.view=key;
    $('#orbit-track').hidden=!tunnel;
    $('#orbit-play').hidden=observed||tunnel;
    const options=$('#visit-destinations');
    options.replaceChildren();
    function option(text,active,action){
      const button=document.createElement('button');
      button.textContent=text;
      button.setAttribute('aria-pressed',active);
      button.onclick=action;options.append(button);
      return button;
    }
    if(tunnel){
      option('Amber sky',!visit.otherSky,()=>setSky(false));
      option('Blue sky',visit.otherSky,()=>setSky(true));
      $('#track-title').textContent='Transit';
      $('#orbit-phase').setAttribute('aria-label','Throat crossing');
    }else{
      option('3D model',!observed,()=>setObservation(false)).disabled=!flags.model;
      option('EHT image',observed,()=>setObservation(true));
      if(flags.model)option('Fall in',false,()=>launchInfall(model));
      setVisitPlaying(visit.playing);
    }
    $('#orbit-note').hidden=false;
    $('#orbit-note').textContent=tunnel?'Hypothesis · Two simulated skies':observed?
      'Radio reconstruction · Released '+model.year:'Light bending · Simulated disk';
  }
  if(tunnel){
    const progress=round(100*visit.time)+'%';
    $('#orbit-clock').textContent=progress;
    $('#orbit-phase').value=round(visit.time*10000);
    $('#orbit-phase').setAttribute('aria-valuetext',progress);
    $('#orbit-note').textContent='Hypothesis · '+(visit.time===0?'Two simulated skies':visit.time<.39?'Approaching the throat':visit.time<.49?'Through the throat':'Looking back');
  }
  return {name:model.name,en:tunnel?'Hypothetical':observed?'EHT · Observed':'Simulated lens',
    source:tunnel?'No known location':model.mass,note:tunnel?'Ellis geometry':model.en};
}
// The reconstruction has its own field of view. Keep it upright with
// its credit, clear of the camera controls even on a short display.
function observationBox(model,w,h,clean){
  const aspect=model.id==='m87-star'?1280/746:1;
  const short=h<=540,narrow=w<=570;
  let left=12,top=12,bottom=12;
  if(!clean){
    if(short){
      top=61;bottom=124;
      if(w>=490)left=212;else top=144;
    }else{
      top=narrow?198:clamp(h*.099,78,108);
      bottom=narrow?190:clamp(h*.134,95,142)+124;
      if(!narrow){
        if(w<800&&h>630)top=185;
        else left=clamp(w*.03,24,60)+318;
      }
    }
  }
  const available=w-12-left;
  const caption=available<260?45:29;
  const height=max(28,min(h-top-bottom-caption,available/aspect,1280/aspect));
  const width=min(available,max(274,height*aspect));
  return {left:max(left,(w-width)*.5),top:max(top,(h+top-bottom-height-caption)*.5),
    width,height:height+caption,imageWidth:height*aspect};
}
function updateObservation(model){
  const panel=$('#eht-figure');
  if(panel.tunnel!==(model===wormhole)){
    panel.tunnel=model===wormhole;
    $('main').classList.toggle('worm-mode',panel.tunnel);
    displayFlight(cruise);
  }
  const on=!!model&&model!==wormhole&&visit.observation;
  if(panel.hidden===on)panel.hidden=!on;
  $('main').classList.toggle('eht-mode',on);
  if(!on)return;
  const img=$('#'+model.image);
  if(panel.source!==model.id){
    panel.source=model.id;
    for(const hole of blackHoles)$('#'+hole.image).hidden=hole!==model;
    $('#eht-credit').href='https://www.eso.org/public/images/'+model.credit+'/';
    $('#eht-credit').textContent=model.name+' · EHT Collaboration ↗';
    if(!img.getAttribute('src')){
      img.onerror=()=>{img.alt='Image unavailable. Open the EHT source below.';dirty=true};
      img.src=img.dataset.map;
    }
  }
  const box=observationBox(model,W,H,immersive);
  img.style.width=box.imageWidth+'px';
  panel.style.width=box.width+'px';
  panel.style.left=box.left+'px';panel.style.top=box.top+'px';
}
function lensPose(c,o){
  const worm=o===wormhole;
  const {pole,east,prime}=o.axes||{pole:O,east:c.right,prime:c.back};
  const tilt=worm?0:Math.atan2(dot(pole,c.right),dot(pole,c.up));
  const right=add(mul(c.right,cos(tilt)),c.up,-sin(tilt));
  return {right,up:cross(c.back,right),back:c.back,tilt,opening:clamp(dot(pole,c.back),-1,1),
    spin:Math.atan2(-dot(right,prime),dot(right,east)),stars:Number(flags.stars),
    worm:Number(worm),otherSky:Number(worm&&visit.otherSky),time:visit.time};
}
let lensFrame;
function lensVisibility(model){
  if(!model)return 0;
  return fadeLog(detailPower(),model===wormhole?1.45:closeZoom(focus),arrivalZoom(focus,model.id));
}
function drawGravity(c,model){
  const tunnel=model===wormhole;
  const center=tunnel?{x:CX,y:CY,z:3.2}:c.projectWorld(worldPosition(focus));
  if(!immersive&&center.z>.04)hot=[{o:model,p:{...center,size:R*.28}}];else hot=[];
  if(visit.observation&&!tunnel||center.z<=.04)return;
  const power=detailPower(),zoom=arrivalZoom(focus,model.id);
  const reach=lensVisibility(model);
  const radius=(tunnel?.63:.307)*R*reach*clamp(3.2/center.z,.4,1.9)*clamp(power/zoom,.5,1.6);
  if(radius<2)return;
  const px=radius/shadowImpact;
  const sx=tunnel?max(CX,W-CX):min(.71*W,px*35),sy=tunnel?max(CY,H-CY):min(.78*H,px*35);
  if(abs(center.x-CX)>W/2+sx||abs(center.y-CY)>H/2+sy)return;
  const pose=lensPose(c,model);
  pose.extent=[sx/px,sy/px];
  if(lensRenderer==null){
    try{lensRenderer=startLensRenderer()||false}catch{lensRenderer=false}
  }
  const moving=visitInMotion();
  const res=lensRenderer?min(DPR,moving?1:1.65,1680/max(sx,sy)/2):min(1,(moving?390:880)/max(sx,sy)/2);
  const w=max(16,2*round(sx*res)),h=max(16,2*round(sy*res));
  const key=[model.id,w,h,pose.stars,pose.otherSky,...pose.back,...pose.right,pose.time,...pose.extent,!!lensRenderer].join(',');
  if(lensFrame?.key!==key){
    const canvas=(lensRenderer||renderLensCanvas)(pose,w,h);
    lensFrame={key,canvas};
  }
  pen.save();pen.globalAlpha=reach;
  pen.drawImage(lensFrame.canvas,center.x-sx,center.y-sy,2*sx,2*sy);
  pen.restore();
}

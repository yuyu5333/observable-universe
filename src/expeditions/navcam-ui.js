'use strict';
// Reuse the ordinary Jezero surface and sunlight. The photograph stays
// on its own canvas and never supplies texture for simulated terrain.
function navTerrain(s,n,lens,dpr){
  let scene=n.scene;
  const p=s.spots[0];
  if(!scene||scene.mesh!==s.mesh){
    scene=n.scene={...s,planet:{...s.planet,twist:0},x:p.x,z:p.z,navcam:null,
      wild:true,spots:[],instrument:null,exterior:null,prints:[],art:null,
      trackMesh:null,dust:null,lamp:false,flight:null,gear:null,portrait:null,
      software:null,softwareGround:null,softwareTarget:null};
    expeditionLight(scene,1);
  }
  const eye=add([p.x,walkFloor(s.mesh,p.x,p.z),p.z],navOrigin);
  const c={...lens,eye,height:0,offX:0,offY:0,gear:false};
  c.project=v=>navProject(c,v);
  scene.yaw=n.yaw;scene.tilt=n.tilt;scene.zoom=n.zoom;
  const sky=walkCanvas('#walk-sky',W,H,dpr).getContext('2d');
  const world=walkCanvas('#walk-world',W,H,dpr);
  const key=[W,H,dpr,n.yaw,n.tilt,n.zoom];
  if(scene.lastView?.every((x,i)=>x===key[i]))return;
  sky.setTransform(dpr,0,0,dpr,0,0);
  paintWalkSky(scene,c,sky);
  paintWalkWorld(scene,c,sky,world);
  scene.lastView=key;
}
let navDevice;
function navRelease(){
  if(navDevice){navDevice.release();navDevice=undefined}
  for(const id of ['#nav-scope','#nav-flat','#nav-ink']){
    const canvas=$(id);
    canvas.width=canvas.height=1;
  }
}
function navPhoto(n,c,dpr){
  const canvas=walkCanvas('#nav-scope',W,H,dpr);
  const flat=$('#nav-flat');
  if(navDevice===undefined){
    canvas.onwebglcontextlost=e=>{e.preventDefault();navDevice=null;dirty=true};
    canvas.onwebglcontextrestored=()=>{navDevice=undefined;dirty=true};
    try{navDevice=makeNavDevice(canvas)}catch{navDevice=null}
  }
  const cloud=n.mode==='stereo'?n.cloud:null;
  const tint=n.height&&n.grid&&n.mode!=='compare'?(n.tint??=navElevation(n.grid)):null;
  const reveal=cloud?n.transition?smooth(n.transition.time/.28):1:0;
  if(navDevice){
    try{navDevice(c,n.colors,cloud,tint,reveal)}catch{navDevice.release();navDevice=null}
  }
  if(!navDevice){
    const scale=min(dpr,(n.drag.size||n.transition||n.spinning||n.demo?630:1100)/max(W,H));
    walkCanvas('#nav-flat',W,H,scale);
    const {width:w,height:h}=flat,ctx=flat.getContext('2d');
    const frame=ctx.createImageData(w,h);
    frame.data.set(navSoftware(c,n.colors,cloud,w,h,tint));
    ctx.putImageData(frame,0,0);
  }
  flat.hidden=!!navDevice;canvas.hidden=!navDevice;
  (navDevice?canvas:flat).style.clipPath=n.mode==='compare'?'inset(0 '+(1-n.split)*100+'% 0 0)':'';
}
function navBadge(g,x,y,label,tone='#fff4e2'){
  g.save();
  g.font='600 13px system-ui,sans-serif';
  g.textAlign='center';g.textBaseline='middle';
  const w=Math.ceil(g.measureText(label).width*.5)+10;
  x=clamp(x,w+4,W-w-4);
  g.beginPath();g.roundRect(x-w,y-13,2*w,26,8);
  g.fillStyle='#07101ee6';g.fill();
  g.fillStyle=tone;g.fillText(label,x,y);
  g.restore();
}
function navLabel(a,b,w,h,stereo){
  const x=clamp((a.x+b.x)*.5,48,w-48),mid=(a.y+b.y)*.5;
  const low=max(a.y,b.y)+33,high=min(a.y,b.y)-59;
  // The projected length contracts as the pair turns edge-on.
  // Keep the ruler below both marks during rotation.
  const order=stereo?[low,mid,high]:[mid,low,high];
  for(const y of order){
    if(y<29||y>h-32)continue;
    if([a,b].some(p=>abs(p.x-x)<58&&y>p.y-55&&y<p.y+29))continue;
    return {x,y};
  }
  return null;
}
function navOverlay(n,c){
  const dpr=min(DPR,2);
  const g=walkCanvas('#nav-ink',W,H,dpr).getContext('2d');
  g.setTransform(dpr,0,0,dpr,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);
  if(!n.colors||!n.grid)return;
  const x=navAimX(n,W),y=H*.5;
  const marks=n.pins.map(id=>navMark(n,c,id));
  if(n.demo)g.globalAlpha=smooth((n.demo.time-.63)/.44);
  const visible=p=>p.depth>.08&&p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H;
  const nearMark=marks.some(p=>visible(p)&&hypot(p.x-x,p.y-y)<39);
  const compare=n.mode==='compare';
  if(marks.length!==2&&!nearMark&&x>28){
    const id=n.mode==='stereo'?null:navLookup(n,c,x,y);
    g.save();
    g.lineWidth=1.55;g.strokeStyle=id!==null?'#fff9e7':'#ffffff9b';
    g.shadowBlur=4;g.shadowColor='#030709';g.translate(x,y);
    g.beginPath();
    for(let i=0;i<4;i++){
      g.rotate(PI/2);g.moveTo(6,0);g.lineTo(14,0);
    }
    g.stroke();g.restore();
    if(id!==null&&x>46){
      const d=navGap(navOrigin,navPoint(n.grid,id));
      navBadge(g,x,y+38,'≈ '+d.toFixed(2)+' m');
    }
  }
  if(!marks.length)return;
  if(compare){g.save();g.beginPath();g.rect(0,0,W*n.split,H);g.clip()}
  const [a,b]=marks;
  if(b&&a.depth>.08&&b.depth>.08){
    g.save();
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
    g.setLineDash([5,4]);g.lineWidth=2;g.strokeStyle='#fff1be';
    g.shadowBlur=4;g.shadowColor='#020508';g.stroke();g.restore();
    if(visible(a)&&visible(b)&&(!compare||max(a.x,b.x)<n.split*W-30)){
      const label=navLabel(a,b,W,H,n.mode==='stereo');
      if(label&&(!compare||label.x+60<n.split*W))navBadge(g,label.x,label.y,'≈ '+navMeasure(n),'#ffdea1');
    }
  }
  marks.forEach((p,i)=>{
    if(!visible(p))return;
    const color=i?'#92fff6':'#ffdea1';
    g.save();g.translate(p.x,p.y);
    g.shadowColor='#010610';g.shadowBlur=4;
    g.beginPath();g.arc(0,0,9,0,TAU);
    g.lineWidth=2;g.strokeStyle=color;g.stroke();
    g.fillStyle=color;g.beginPath();g.arc(0,0,2.4,0,TAU);g.fill();
    g.beginPath();g.arc(0,-26,11,0,TAU);g.fill();
    g.shadowBlur=0;g.textAlign='center';g.textBaseline='middle';
    g.font='bold 13px system-ui,sans-serif';g.fillStyle='#101824';g.fillText(i?'B':'A',0,-26);
    g.restore();
  });
  if(compare)g.restore();
}
function navReadout(n,c){
  const live=!!n.grid,stereo=n.mode==='stereo',count=live?n.pins.length:0;
  const put=(id,text)=>{const node=$('#nav-'+id);if(node.textContent!==text)node.textContent=text};
  $('#nav-split').hidden=n.mode!=='compare';
  const spin=$('#nav-spin');
  spin.hidden=!stereo||!live;
  if(!spin.hidden){
    const text=n.spinning?'Pause':'Orbit';
    if(spin.textContent.trim()!==text)spin.innerHTML=icon(n.spinning?'pause':'play')+text;
    spin.setAttribute('aria-pressed',String(!!n.spinning));
  }
  $('#nav-height').hidden=!live||n.mode==='compare';
  $('#nav-height').setAttribute('aria-pressed',String(n.height));
  if(n.mode==='compare'){
    $('#nav-bar').style.left=n.split*100+'%';
    $('#nav-left').style.visibility=W*n.split<112?'hidden':'';
    $('#nav-right').style.visibility=W*(1-n.split)<133?'hidden':'';
    $('#nav-bar').setAttribute('aria-valuenow',round(n.split*100));
  }
  for(const key of navModes)$('#nav-'+key).setAttribute('aria-pressed',String(n.mode===key));
  $('#nav-stereo').disabled=$('#nav-pin').disabled=$('#nav-example').disabled=!live;
  $('#nav-loading').hidden=live;
  $('#nav-again').hidden=!n.error;
  if(!live)put('loading span',n.error||(n.colors?'Reading stereo points…':'Opening Navcam…'));
  const bearing=((c.yaw/RAD)%360+360)%360;
  put('state b',bearing.toFixed(1)+'°  ·  '+(c.tilt<0?'−':'+')+abs(c.tilt/RAD).toFixed(1)+'°');
  put('source small',stereo?'Stereo reconstruction':n.mode==='compare'?'Photo + simulation':n.height?'Stereo heights':'Observation');
  const separation=n.height&&n.mode!=='compare'?'Rise B − A · '+navRise(n):'3D separation';
  put('action',count===2?separation:count?'Range to A':stereo?'Drag to orbit':'Tap to measure');
  const line=count===2?'≈ '+navMeasure(n):count?'≈ '+navGap(navOrigin,navPoint(n.grid,n.pins[0])).toFixed(2)+' m':'Pick two points';
  put('value',n.hint?.msg||(n.demo?.time<.68?'Finding the rocks…':line));
  put('pin',['Mark A','Mark B','Clear'][count]);
}
function renderNavcam(s){
  const n=s.navcam;
  navLimit(n,W,H);
  const dpr=min(DPR,1.75,sqrt(2600000/(W*H)));
  const c=navLens(n,W,H);
  if(n.colors){
    if(n.mode==='compare')navTerrain(s,n,c,dpr);
    navPhoto(n,c,dpr);
  }else $('#nav-scope').hidden=$('#nav-flat').hidden=true;
  navOverlay(n,c);navReadout(n,c);
}

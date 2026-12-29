'use strict';
function circle(ctx,x,y,r,fill,stroke,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
}
function glow(ctx,x,y,r,color,alpha){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+color+','+alpha+')');
  g.addColorStop(.18,'rgba('+color+','+(alpha*.48)+')');
  g.addColorStop(1,'rgba('+color+',0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function background(){
  const ctx=$('#sky').getContext('2d'),rand=rng(617);
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  glow(ctx,CX,CY,R*2.65,'18,46,95',.43);
  if(!flags.stars)return;
  for(let i=0;i<W*H/315;i++){
    const x=rand()*W,y=rand()*H,m=rand()**5,bright=rand();
    const c=bright<.14?'250,205,170':bright<.57?'153,193,255':'220,232,255';
    if(m>.92)glow(ctx,x,y,rand()*5+3,c,.19);
    circle(ctx,x,y,.27+rand()*.38+m*.41,'rgba('+c+','+(.14+rand()*.36+m*.45)+')');
    if(m>.994){
      ctx.fillStyle='#93c9ff88';ctx.fillRect(x-3.5,y-.28,7,.56);ctx.fillRect(x-.28,y-3.5,.56,7);
    }
  }
}
function resize(){
  W=innerWidth;H=innerHeight;DPR=min(2,devicePixelRatio||1);
  for(const c of $$('canvas')){c.width=round(W*DPR);c.height=round(H*DPR)}
  pen.setTransform(DPR,0,0,DPR,0,0);
  const top=mobile()?119:H<=540?58:clamp(.099*H,66,100);
  const bottom=mobile()?H-245:H<=540?H-61:H-clamp(.188*H,108,195);
  CX=W/2;CY=(top+bottom)/2;
  R=max(68,min(W*(mobile()?.391:.312),.475*(bottom-top)));
  background();dirty=true;
}
function path3(c,fn,color,width=1,dash=[],segments=160){
  pen.beginPath();let live=false;
  for(let i=0;i<=segments;i++){
    const p=c.project(fn(TAU*i/segments));
    if(p.z<.09){live=false;continue}
    if(!live){pen.moveTo(p.x,p.y);live=true}
    else pen.lineTo(p.x,p.y);
  }
  pen.strokeStyle=color;pen.lineWidth=width;pen.setLineDash(dash);pen.stroke();pen.setLineDash([]);
}
function grid(i,c){
  const ring=(r,a)=>[r*cos(a),0,r*sin(a)];
  if(!i){
    for(const o of bodies.slice(1))path3(c,a=>ring(orbitR(o.au),a),'#abcfff59',.85);
    return;
  }
  if(i===2){
    const z=sky(192.86,27.13),u=norm(cross(z,centers[2])),v=cross(z,u);
    for(const r of [.53,1.07])path3(c,a=>add(add(centers[2],u,r*cos(a)),v,r*sin(a)),'#a6cbee59',.85,[3,5]);
    return;
  }
  const scale=i===6?1.31:1.09;
  for(const r of i===6?[1,scale]:[.25,.5,.75,1])path3(c,a=>ring(r,a),r===scale?'#8fc2f57d':'#83bffc5c',.9,r===1||r===scale?[]:[2,5]);
  if(i===6){
    for(let j=0;j<6;j++){
      const theta=j*PI/6;
      path3(c,a=>[cos(theta)*cos(a),sin(a),sin(theta)*cos(a)],'#7cc4f954',.7);
    }
    for(const phi of [PI/6,-PI/6,PI/3,-PI/3]){
      path3(c,a=>[cos(phi)*cos(a),sin(phi),cos(phi)*sin(a)],'#7cc4f94d',.68,[3,4]);
    }
    path3(c,a=>ring(1.385,a),'#86add055',.74,[2,5]);
  }
  for(let n=0;n<144;n++){
    const t=TAU*n/144;
    const a=c.project(ring(scale,t)),b=c.project(ring(scale+(n%6===0?.033:.012),t));
    if(a.z<.15||b.z<.15)continue;
    pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(b.x,b.y);
    pen.strokeStyle=n%6===0?'#a5d0fcb8':'#a5d0fc66';pen.lineWidth=.84;pen.stroke();
  }
}
function shell(c){
  const origin=c.project(O),r0=hypot(...c.eye);
  if(origin.z<=1.01||r0<1.01)return;
  // Orthogonal viewing axes about the line from the sphere centre to the eye.
  const axis=norm(c.eye),x=norm(cross(axis,c.up)),y=cross(x,axis);
  const rim=(r,a)=>c.project(add(add(mul(axis,r*r/r0),x,cos(a)*r*sqrt(1-r*r/r0/r0)),y,sin(a)*r*sqrt(1-r*r/r0/r0)));
  const rr=c.focal/sqrt(origin.z**2-1);
  if(!Number.isFinite(rr)||rr>W*4)return;
  if(hypot(...c.target)<.01&&flags.model){
    const g=pen.createRadialGradient(origin.x,origin.y,0,origin.x,origin.y,1.22*rr);
    for(const [t,a] of [[0,0],[.65,.01],[.75,.052],[.8,.19],[.814,.29],[.82,.07],[.86,.04],[1,0]])g.addColorStop(t,'rgba(52,152,255,'+a+')');
    circle(pen,origin.x,origin.y,1.22*rr,g);
  }
  function outline(r,color,width){
    pen.beginPath();
    for(let i=0;i<=240;i++){
      const p=rim(r,TAU*i/240);
      if(!i)pen.moveTo(p.x,p.y);else pen.lineTo(p.x,p.y);
    }
    pen.lineWidth=width;pen.strokeStyle=color;pen.stroke();
  }
  pen.save();pen.shadowColor='#409fff';pen.shadowBlur=9;
  outline(1,'#9ad5ffab',.95);
  pen.shadowBlur=4;outline(45.2/46.1,'#7ea7ff94',1.2);
  pen.restore();
  if(flags.grid&&rr>105){
    for(let k=0;k<180;k++){
      const a=TAU*k/180,first=rim(1,a),last=rim(.997,a);
      const v=norm([first.x-last.x,first.y-last.y]);
      pen.beginPath();pen.moveTo(first.x+v[0]*5,first.y+v[1]*5);
      const d=k%5===0?10:6.6;
      pen.lineTo(first.x+v[0]*d,first.y+v[1]*d);
      pen.strokeStyle=k%5===0?'#aedbfc82':'#aedbf94d';pen.lineWidth=.7;pen.stroke();
    }
  }
  // Shell callouts follow the limb, not a fixed sky coordinate.
  return [rim(45.2/46.1,PI*.78),rim(1,-.137*PI)];
}
const labelNodes=new Map();
function tagNode(o){
  if(!labelNodes.has(o.id)){
    const el=document.createElement('button');el.className='tag';el.textContent=o.name;
    el.onclick=()=>selectObject(o);
    el.onpointerenter=()=>showHover(o);
    el.onpointerleave=()=>showHover(null);
    $('#labels').append(el);labelNodes.set(o.id,el);
  }
  return labelNodes.get(o.id);
}
function marker(o,p,emphasis,home){
  const {x,y}=p, col=home?'79,255,232':o.kind==='Quasar'?'255,195,124':'179,221,255';
  const r=emphasis?10:home?7:4.7;
  glow(pen,x,y,r*3.6,col,emphasis?.9:.64);
  circle(pen,x,y,r,'#050d20a1','rgba('+col+','+(emphasis||home?1:.84)+')',home?1.7:1.2);
  circle(pen,x,y,home?2.6:2.1,'#ffffff');
  if(emphasis||home)circle(pen,x,y,r+4,null,'rgba('+col+',.48)',1);
}
function placeTags(i,c,ends,visible){
  const priorities=namesByScene[i].map(byId);
  if(ends)priorities.unshift(...shells);
  const home=namesByScene[i][0];
  const picked=selected&&priorities.includes(selected)?selected:null;
  if(picked)priorities.unshift(...priorities.splice(priorities.indexOf(picked),1));
  const records=priorities.map(o=>{
    const isShell=shells.includes(o);
    const p=isShell?ends[shells.indexOf(o)]:c.project(position(o,i));
    return {o,p,isShell,origin:o.id===home,selected:o===picked};
  }).filter(({p})=>p&&p.z>.04&&p.x>-110&&p.x<W+110&&p.y>-90&&p.y<H+90);
  if(!i){
    const sunXY=c.project(O);
    [...records].sort((a,b)=>b.p.z-a.p.z).forEach(({p,o})=>{
      p.size=clamp(o.size*(mobile()?.78:1)*pow(3.2/p.z,.72),3,o.id==='sun'?78:52);
      drawBody(pen,o.id,p.x,p.y,p.size,Math.atan2(sunXY.y-p.y,sunXY.x-p.x));
    });
  }
  // Cull only overlapping, low-priority markers. Their objects stay searchable.
  for(let j=records.length-1;j>0&&i!==0;j--){
    const {p}=records[j];
    if(records.slice(0,j).some(k=>hypot(p.x-k.p.x,p.y-k.p.y)<(mobile()?17:13)))records.splice(j,1);
  }
  for(const rec of [...records].reverse()){
    const {p,o,origin}=rec;
    const emphasis=rec.selected||o===hover;
    if(i)marker(o,p,emphasis,origin);
    else if(emphasis)circle(pen,p.x,p.y,p.size+6,null,'#87f5e5',1.4);
  }
  hot=records.map(({p,o})=>({p,o}));
  const rects=[],limit=mobile()?5:compact()?6:i===6?6:i===2?6:10;
  const fontSize=mobile()||W<=760?12:W<=1050?13:14;
  pen.font='500 '+fontSize+'px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  for(const {p,o,isShell,origin,selected:chosen} of records){
    if(!flags.names&&!(chosen||o===hover))continue;
    if(rects.length>=limit&&!chosen)continue;
    const label=tagNode(o);
    const labelText=compact()&&o.id==='cmb'?'CMB':o.name;
    if(label.textContent!==labelText)label.textContent=labelText;
    label.setAttribute('aria-label',o.name);
    const width=pen.measureText(labelText).width+labelText.length*.6+2;
    const right=p.x>CX+3||origin;
    const size=p.size||5;
    const first=isShell&&!compact()?clamp(.31*R,50,126):origin&&i?27:max(13,(o.id==="saturn"?size*2.15:size)+7);
    const directions=right?[1,-1]:[-1,1];
    let spot=null;
    const heights=isShell?[p.y<CY?-first*.53:first*.53,0,26,-26]:origin&&i?[22,-22,0,37]:[0,-18,20,-36,36];
    for(const dy of heights){
      for(const d of directions){
        const offset=first+(abs(dy)>28&&!isShell?15:0);
        const x=p.x+d*offset-(d<0?width:0),y=p.y+dy;
        if(x<10||x+width>W-10||y<(mobile()?126:73)||y>H-(mobile()?242:129))continue;
        if(!mobile()&&y>H-max(169,H*.22))continue;
        if(!mobile()&&y>H-max(238,H*.265)&&x<min(W*.46,465))continue;
        if(!mobile()&&x+width>W-105&&abs(y-H*.46)<115)continue;
        if(rects.some(r=>abs(y-r.y)<29&&x<r.x+r.width+17&&x+width>r.x-17))continue;
        if(records.some(other=>other.o!==o&&abs(other.p.y-y)<(other.p.size||6)+8&&other.p.x>x-7&&other.p.x<x+width+7))continue;
        spot={x,y,d,width};break;
      }
      if(spot)break;
    }
    if(!spot)continue;
    rects.push(spot);visible.add(o.id);
    const {x,y,d}=spot;
    if(abs(y-p.y)>4||isShell){
      const end=x-(d===1?6:-width-6);
      const start=norm([d*(abs(y-p.y)||1),p.y-y]);
      const sign=isShell?1:.62;
      pen.beginPath();pen.moveTo(p.x+start[0]*(size+2),p.y-start[1]*(size+2));
      pen.lineTo(p.x+d*abs(y-p.y)*sign,y);pen.lineTo(end,y);
      pen.lineWidth=.9;pen.strokeStyle=origin?'#72edddbf':'#b3cff2a8';pen.stroke();
    }
    label.style.left=round(x)+'px';label.style.top=round(y)+'px';label.hidden=false;
    label.classList.toggle('origin',origin);label.classList.toggle('focus',chosen);
  }
}
function render(){
  dirty=false;gpu.begin(W,H,DPR);pen.clearRect(0,0,W,H);
  const current=active(),visible=new Set();
  for(let i=max(0,floor(level));i<=min(6,Math.ceil(level));i++){
    const alpha=smooth(1-abs(i-level)),c=getCam(i);
    const opacity=(level<0&&i===0)||(level>6&&i===6)?1:alpha;
    if((flags.model||[1,4,5].includes(i))&&opacity>.01){
      gpu.draw(getBuffer(i),c,opacity*(i===6?clamp((R/277)**1.4,.33,2.4):i===5?clamp((R/400)**1.5,.24,1.05):i===1?clamp((R/290)**1.35,.32,1.2):i===2?clamp((R/238)**1.5,.42,2.8):1));
    }
  }
  const c=getCam(current);
  pen.save();
  if(flags.grid)grid(current,c);
  const ends=current===6?shell(c):null;
  placeTags(current,c,ends,visible);
  pen.restore();
  labelNodes.forEach((el,id)=>{if(!visible.has(id))el.hidden=true});
  if(hover)showHover(hover);
  updateHud(current);
}

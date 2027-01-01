'use strict';
// Use a larger coordinate unit for distant stars as we approach the host.
// This keeps parallax while allowing parts of the field to stay in view.
function m31Layers(c){
  if(!M31_COUNT)return [];
  const {wide,hst,far}=m31Stars(),s=c.span,unit=max(68,s),eye=mul(add(c.aim,c.eye,s),1/unit);
  const layer={...c,eye,ratio:1/unit,project:p=>{
    const q=c.fromDisk(p);q.z*=s/unit;return q;
  }};
  const field=fadeLog(s,3,160),brightness=.21+.79*field;
  const exposure=clamp((R/320)**1.35,.48,1.9);
  const w=clamp(.023*(M31_DISK/s)**1.57,.0001,1.48)*exposure*brightness;
  const distant=fadeLog(s,8500,38000);
  const h=clamp(.28*(680/s)**1.38,.0001,1.22)*exposure*brightness;
  return [{layer,buf:far,first:0,gain:w*distant*(flags.model?1:5)},{layer,buf:wide,first:0,gain:w*(1-distant)},{layer,buf:hst,first:M31_W,gain:h}];
}
function m31Disk(c,center,alpha=1,band=0,scale=1){
  if(!M31_COUNT)return;
  const gain=alpha*fadeLog(c.span,440,9600);
  if((!flags.model&&!band)||gain<.002)return;
  if(m31.infrared&&gpu.volume!==false){
    try{
      gpu.volume??=createDiskRenderer();
      const sole=band?fadeLog(c.span,5900,8800):0;
      const radius=localRadii.andromeda*scale;
      if(sole>0)gpu.volume.paint(c,center,radius,M31_MAJOR,M31_NORMAL,gain*sole,'infrared',band);
      if(flags.model&&sole<1)gpu.volume.paint(c,center,radius,M31_MAJOR,M31_NORMAL,gain*(1-sole),'m31');
      return;
    }catch(err){gpu.volume=false;console.warn('Disk lighting unavailable',err)}
  }
  const p=c.projectWorld(center);
  if(p.z>.1){
    const size=min(W,p.k*65000*scale/c.span);
    glow(pen,p.x,p.y,size,'110,158,240',.36*gain);
    glow(pen,p.x,p.y,size*.38,'255,185,115',.63*gain);
  }
}
const m31Sources=new Map();
function m31CatalogObject(i){
  if(m31Sources.has(i))return m31Sources.get(i);
  if(m31Sources.size>256)m31Sources.delete(m31Sources.keys().next().value);
  const a=catalogOf(i),k=rowOf(i);
  const source={id:'m31-source-'+i,source:i,name:m31Name(i),kind:i<M31_W?'LGGS':'HST · PHAT',
    en:i===M31_ANCHOR?'M31 · Red supergiant':'Andromeda field',metric:(i<M31_W?'V ':'F475W ')+a[k+2].toFixed(3)+' mag'};
  m31Sources.set(i,source);return source;
}
// Perspective hit test on the actual catalog points. Avoid allocating one
// JS object per source per frame. Only the nearest visible hit needs an ID.
function m31Pick(x,y){
  if(fieldRadius()<1||!m31.layers)return null;
  let best=mobile()?17:8,at=-1,pt;
  for(const {layer:c,buf:b,first,gain} of m31.layers){
    if(gain<.002)continue;
    const [ex,ey,ez]=c.eye,[rx,ry,rz]=c.right,[ux,uy,uz]=c.up,[bx,by,bz]=c.back;
    for(let j=0;j<b.length;j+=8){
      const dx=b[j]*c.ratio-ex,dy=b[j+1]*c.ratio-ey,dz=b[j+2]*c.ratio-ez;
      const z=-bx*dx-by*dy-bz*dz;
      if(z<.055||z>13)continue;
      const flux=b[j+6]*gain*clamp(3.1/z,.32,1.8);
      if(flux<.018)continue;
      const px=c.cx+(rx*dx+ry*dy+rz*dz)*c.focal/z;
      if(abs(px-x)>best)continue;
      const py=c.cy-(ux*dx+uy*dy+uz*dz)*c.focal/z;
      const d=sqrt((x-px)**2+(y-py)**2)/(1+.38*min(flux,2));
      if(d<best){at=first+j/8;best=d;pt={x:px,y:py,z}}
    }
  }
  if(at<0)return null;
  const o=m31CatalogObject(at);
  m31.point={o,p:pt};return o;
}
function m31Labels(records){
  hot=immersive?[]:records;
  const visible=new Set(),used=[];
  if(flags.names&&!immersive)for(const {o,p,label,main,skip} of records){
    if(skip||p.z<.04)continue;
    const text=label||o.name;
    pen.font='500 13px -apple-system, BlinkMacSystemFont, sans-serif';
    const w=pen.measureText(text).width+6;
    const gap=max(12,(p.size||4)+10);
    let spot;
    for(const off of [0,23,-23,38,-38]){
      for(const side of (p.x<CX-5?[-1,1]:[1,-1])){
        const x=p.x+side*(gap+abs(off)*.55)-(side<0?w:0),y=p.y+off;
        const portrait=mobile()&&H>540;
        const bottom=H<=540?(journey.active?154:118):portrait?250:journey.active?190:150;
        if(x<11||x+w>W-14||y<(portrait?132:72)||y>H-bottom)continue;
        if(m31PickerVisible()&&y<(H<=540?167:portrait?231:223)&&x<(portrait?W:339))continue;
        if(!journey.active&&x<(portrait?248:276)&&y<(H<=540?165:portrait&&H<790?176:218))continue;
        if(!journey.active&&!portrait&&x+w>W-90&&abs(y-H*.46)<119)continue;
        if(used.some(r=>abs(y-r.y)<25&&x<r.x+r.w+9&&x+w>r.x-9))continue;
        if(records.some(r=>r.o!==o&&abs(r.p.y-y)<(r.p.size||4)+8&&r.p.x>x-10&&r.p.x<x+w+10))continue;
        spot={x,y,w,side};break;
      }
      if(spot)break;
    }
    if(!spot)continue;
    used.push(spot);
    const el=tagNode(o);
    el.textContent=text;el.setAttribute('aria-label',o.name);el.hidden=false;
    el.classList.toggle('origin',!!main);
    el.style.left=round(spot.x)+'px';el.style.top=round(spot.y)+'px';
    visible.add(o.id);
    if(abs(spot.y-p.y)>1){
      pen.beginPath();pen.moveTo(p.x+spot.side*(gap-6),p.y);
      pen.lineTo(spot.x+(spot.side<0?w+3:-3),spot.y);
      pen.lineWidth=.8;pen.strokeStyle='#aaceef99';pen.stroke();
    }
  }
  labelNodes.forEach((el,id)=>{
    if(visible.has(id))return;
    el.hidden=true;
    if(id.startsWith('m31-')){el.remove();labelNodes.delete(id)}
  });
}
function m31Reticle(p,rad=10,color='#8cf5e5'){
  if(immersive||!flags.names||p.z<=.05)return;
  pen.save();pen.strokeStyle=color;pen.lineWidth=1;
  pen.shadowBlur=3;pen.shadowColor='#061121';
  for(let i=0;i<4;i++){
    const a=i*PI*.5;
    pen.beginPath();pen.arc(p.x,p.y,rad,a+.21,a+PI*.5-.21);pen.stroke();
  }
  pen.restore();
}
function m31FieldStars(c,records){
  const s=c.span,chosen=m31.source;
  const p=c.project(c.star);
  const host=m31CatalogObject(chosen);
  if(s>=1&&p.z>.04){
    const color=m31Index(chosen)>.95?'255,173,103':'142,208,255';
    const size=1.9+(1-fadeLog(s,1,250))*3.8;
    if(!m31.band){
      glow(pen,p.x,p.y,size*9,color,.77);circle(pen,p.x,p.y,size,'#fffaf2');
    }
    p.size=max(9,size+3);m31Reticle(p,p.size+2);
    records.push({o:host,p,main:true,label:s>7000&&chosen===M31_ANCHOR?'Hubble field':m31Short(chosen)});
  }
  // Guideposts are real survey entries and stay attached to their sky rays.
  if(m31.band||s>14000||s<3||immersive||!flags.names||journey.active&&!journey.paused)return;
  const guides=[];
  const consider=(i,pos)=>{
    if(i===chosen)return;
    const q=c.fromDisk(pos);
    if(q.z<.33||q.z>6||q.x<60||q.x>W-90||q.y<(mobile()?170:111)||q.y>H-(mobile()?235:199))return;
    if(hypot(q.x-p.x,q.y-p.y)<max(60,R*.29))return;
    if(guides.some(g=>hypot(q.x-g.p.x,q.y-g.p.y)<max(92,.49*R)))return;
    guides.push({i,p:q});
  };
  for(const {buf,first,gain} of m31.layers.slice().reverse()){
    if(gain<.003)continue;
    const len=min(buf.length/8,first?2400:1900);
    for(let i=0;i<len&&guides.length<(mobile()?2:5);i++){
      const j=i*8;
      consider(first+i,[buf[j],buf[j+1],buf[j+2]]);
    }
  }
  for(const {i,p:q} of guides){
    const color=m31Index(i)>.88?'255,179,129':'158,211,255';
    glow(pen,q.x,q.y,14,color,.56);circle(pen,q.x,q.y,1.85,'#fffbf1');
    records.push({o:m31CatalogObject(i),p:q,label:m31Short(i)});
  }
}
// Resolve light and the planet's fixed axis in a frame facing the observer.
// The light still has a direction when the host is behind the camera.
function m31Lighting(c,w){
  const {pole,east,prime}=w.axes;
  const view=norm(add(add(c.eye,c.star,-1),w.pos,-1/c.span));
  const right=norm(cross(c.up,view)),up=cross(view,right);
  const a=dot(pole,right),b=dot(pole,up);
  const tilt=hypot(a,b)<1e-8?Math.atan2(-dot(east,up),dot(east,right)):Math.atan2(a,b);
  const x=add(mul(right,cos(tilt)),up,-sin(tilt));
  const star=norm(mul(w.pos,-1));
  return {tilt,opening:clamp(dot(pole,view),-1,1),
    spin:Math.atan2(-dot(x,prime),dot(x,east)),
    light:[dot(star,x),-dot(star,cross(view,x)),dot(star,view)]};
}
function m31Planets(c,records){
  const sys=m31Sys(),s=c.span,scale=sys.span/s,show=1-fadeLog(s,sys.span*1.8,sys.span*8);
  const p=c.project(c.star);
  const host=m31CatalogObject(sys.i);
  const projected=pos=>add(c.star,pos,1/s);
  const items=[];
  const approach=1-fadeLog(s,sys.span,1);
  if(p.z>.05&&s<1){
    const close=1-fadeLog(s,m31Limit(),sys.span*.93);
    const base=min(R*.093,29);
    p.size=(5.7+approach*(base-5.7))*(1-c.zoom*.35);
    if(!m31World())p.size=lerp(p.size,R*.50,close);
    if(flags.model&&flags.grid&&show>.001&&!immersive&&c.zoom<.98){
      pen.save();pen.globalAlpha=show*(1-c.zoom)*(1-smooth((close-.45)/.45));
      for(const w of sys.worlds)path3(c,t=>projected(w.orbit(t)),'#a8cbed70',.92);
      pen.restore();
    }
    items.push({p,o:host,main:true,label:m31Short(sys.i),skip:close>.43||c.zoom>.25});
  }
  if(show>.001&&flags.model)for(const w of sys.worlds){
    const q=c.project(projected(w.pos)),chosen=w.k===m31.planet;
    if(q.z<=.075)continue;
    q.size=w.size*clamp(R/308,.59,1.32)*clamp((scale*3.2/q.z)**.61,.15,1.45);
    if(chosen)q.size=lerp(q.size,R*(w.type==='ringed'?.369:.60),1-fadeLog(s,m31Limit(),sys.span*.78));
    const o=w.object??={id:'m31-planet-'+sys.i+'-'+w.k,planet:w.k,name:w.name,kind:'Simulated orbit',metric:(w.a/AU).toFixed(1)+' AU'};
    items.push({o,p:q,w,skip:show<.56||c.zoom>.52});
  }
  items.sort((a,b)=>b.p.z-a.p.z);
  for(const item of items){
    const {p:q,w}=item;
    if(q.x<-3*q.size||q.x>W+3*q.size||q.y<-3*q.size||q.y>H+3*q.size)continue;
    if(w){
      pen.save();pen.globalAlpha=show;
      drawExoworld(pen,w.seed,w.type,q.x,q.y,q.size,m31Lighting(c,w),
        w.k===m31.planet&&!m31.motion&&!journey.active&&!visitInMotion());
      pen.restore();
      if(w.type==='ringed')q.size*=1.82;
    }else if(flags.model){
      glow(pen,q.x,q.y,R*.82,m31Index(sys.i)>.89?'248,119,47':'92,159,226',.13+.1*approach);
      drawExostar(pen,sys.seed,m31Index(sys.i),q.x,q.y,q.size,c);
    }else{
      q.size=4;circle(pen,q.x,q.y,q.size,'#fffcec');
    }
    if(item.o===hover&&q.size<75)m31Reticle(q,q.size+5);
    if(!w||show>.25)records.push(item);
  }
}
function renderM31(){
  const c=m31Camera(),s=c.span;
  if(!m31.infrared||gpu.volume===false)m31.band=0;
  const overlay=m31.band?1-fadeLog(s,5900,8800):1;
  if(flags.stars&&gpu.gl)gpu.draw(starBackdrop(),{...c,eye:O},.65*overlay);
  const disk={...c,eye:add(c.eye,c.aim,1/s),projectWorld:c.fromDisk};
  m31Disk(disk,O,1,m31.band);
  const records=[];
  m31.layers=overlay?m31Layers(c):[];
  for(const {layer,buf,gain} of m31.layers)gpu.draw(buf,layer,gain*overlay);
  pen.save();
  m31FieldStars(c,records);m31Planets(c,records);
  m31Labels(records);pen.restore();
  if(hover)showHover(hot.some(h=>h.o===hover)||m31.point?.o===hover?hover:null);
  if(!journey.active)m31Hud(c);
}

// Reproject the aligned WISE W1 and W3 TAN grids onto the tilted plane. The existing volume
// shader looks along -major for texture x and +minor for texture y. Smooth
// blue LGGS sources into a separate false-color channel. Brightness, opacity
// and diffuse shading are display choices, not measurements of extinction.
let m31Texture,m31Infrared;
function m31Surface(){
  if(m31Texture)return m31Texture;
  const f=window.M31_FLUX,n=1024,side=localRadii.andromeda*2.24,step=side/n;
  const bytes=new Uint8Array(n*n*4),blue=new Float32Array(n*n);
  // Temper isolated foreground peaks before stretching the sky projection
  // into a disk. The original flux arrays are never modified.
  const diffuse=grid=>{
    const a=grid.data,out=a.slice();
    for(let j=n+1;j<a.length-n-1;j++){
      const h=.5*(a[j-1]+a[j+1]),v=.5*(a[j-n]+a[j+n]);
      const base=.5*(h+v);
      out[j]=.36*base+.64*min(a[j],max(0,1.6*base+.022));
    }
    return out;
  };
  const w1=diffuse(f),w3=diffuse(window.M31_DUST);
  // Single-band projections use the original signed grids, independent of
  // the composite's foreground suppression and artificial lighting.
  m31Infrared=new Uint8Array(n*n*4);
  const sample=(a,j,u,v)=>lerp(lerp(a[j],a[j+1],u),lerp(a[j+n],a[j+n+1],u),v);
  const forward=sky(f.ra,f.dec),east=sky(f.ra+90,0),north=cross(forward,east);
  const basis=v=>[dot(v,east),dot(v,north),dot(v,forward)];
  const base=basis(M31_CENTER),u=basis(mul(M31_MAJOR,-step)),v=basis(mul(M31_MINOR,step));
  const buf=m31Stars().wide;
  for(let i=0;i<buf.length;i+=8){
    if(buf[i+5]<.88)continue;
    const pos=m31Point(i/8,false);
    const x=round(511.5-dot(pos,M31_MAJOR)/step),y=round(511.5+dot(pos,M31_MINOR)/step);
    if(x<5||y<5||x>1018||y>1018)continue;
    const lum=buf[i+6]**.55;
    for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++)blue[(y+a)*n+x+b]+=lum/(1+(.5*a*a+.5*b*b)**1.5);
  }
  const k=1/(RAD*f.degPerPixel);
  for(let y=0,j=0;y<n;y++){
    const row=add(add(base,u,-511.5),v,y-511.5);
    for(let x=0;x<n;x++,j++){
      const r2=((x-511.5)**2+(y-511.5)**2)/209000;
      if(r2>1.15)continue;
      const m=k/(row[2]+x*u[2]);
      const px=f.x0-m*(row[0]+x*u[0]),py=f.y0+m*(row[1]+x*u[1]);
      const col=floor(px),line=floor(py);
      if(col<0||col>=1023||line<0||line>=1023)continue;
      const start=col+line*n,t=px-col;
      const flux=sample(w1,start,t,py-line);
      const emission=sample(w3,start,t,py-line);
      const stretch=1-smooth((r2-.96)/.18);
      const raw1=sample(f.data,start,t,py-line),raw3=sample(window.M31_DUST.data,start,t,py-line);
      m31Infrared[4*j]=255*stretch*clamp(Math.asinh(max(0,raw1-.01)*5)/6.5);
      m31Infrared[4*j+1]=255*stretch*clamp(Math.asinh(max(0,raw3-.055)*5)/4.2);
      const edge=smooth((1.10-r2)/.66);
      const a=clamp(Math.asinh(max(0,flux-.019)*4.2)*.205);
      const young=1-exp(-blue[j]*.155);
      const filaments=clamp(Math.asinh(max(0,emission-.08)*2.6)*.40);
      const knots=smooth((filaments-.25)/.61)*smooth(young*1.95);
      bytes[4*j]=255*edge*young;
      bytes[4*j+1]=255*edge*filaments;
      bytes[4*j+2]=255*edge*knots;
      bytes[4*j+3]=255*edge*a;
    }
  }
  return m31Texture=bytes;
}
function m31BandTexture(){
  m31Surface();return m31Infrared;
}

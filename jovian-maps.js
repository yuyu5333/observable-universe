'use strict';
// Keep isolated dark terrain. Only flag near-black pixels connected to
// the poleward image edges, inside the outer sixth of the overview.
function maskMoonGaps({w,h,data}){
  const count=w*h,band=floor(h/6)*w;
  const stack=[];
  const test=i=>{
    if(i<0||i>=count||i>=band&&i<count-band)return;
    const k=i*4;
    if(data[k+3]&&max(data[k],data[k+1],data[k+2])<16){
      data[k+3]=0;
      stack.push(i);
    }
  };
  for(let x=0;x<w;x++){test(x);test(count-1-x)}
  while(stack.length){
    const i=stack.pop(),x=i%w;
    test(i-w);test(i+w);test(x?i-1:i+w-1);test(x===w-1?i-w+1:i+1);
  }
}
// Only the selected moon receives a larger field. Keep a smaller
// overview for its orbit marker and as a fallback on a failed request.
const moonDetail={target:null,field:null,failed:false};
function satelliteField(o){
  return moonDetail.target===o&&moonDetail.field||o.map.field;
}
function requestMoonDetail(o){
  if(!o||moonDetail.target===o)return;
  const img=$('#globe-'+o.id);
  if(!img?.dataset?.map)return;
  const previous=moonDetail.request;
  if(previous){
    previous.img.onload=previous.img.onerror=null;
    previous.img.removeAttribute('src');
  }
  const request={img};
  Object.assign(moonDetail,{target:o,request,field:null,failed:false});
  const finish=field=>{
    if(moonDetail.request!==request)return;
    img.onload=img.onerror=null;img.removeAttribute('src');
    Object.assign(moonDetail,{request:null,field,failed:!field});
    lastHud=-1;dirty=true;
  };
  img.decoding='async';
  img.onerror=()=>finish(null);
  img.onload=()=>{
    if(moonDetail.request!==request)return;
    if(img.naturalWidth!==3072||img.naturalHeight!==1536){finish(null);return}
    try{
      const map={width:3072,height:1536,image:img};
      const field=globeField(map,true,mobile()?2048:3072);
      maskMoonGaps(field);
      finish(field);
    }catch{finish(null)}
  };
  img.src=img.dataset.map;
}
function loadGalileans(){
  const moon=galileanBody(visit.body);
  const previous=moonDetail.target;
  // Keep the departing full-size texture until the camera pulls away.
  if(!previous||previous===moon||!(visit.jove?.layout[3+previous.index]>.3))requestMoonDetail(moon);
  if(moon?.tile&&(galileanSite(visit.body)||visit.mag>3.25)){
    requestMoonTile(moon.tile,'site-'+moon.site.id);
    if(moon===galileans[1])requestMoonTile(pwyllPass,pwyllPass.id);
  }
  for(const {map} of galileans){
    const img=$('#'+map.id);
    if(map.requested||!img?.dataset?.map)continue;
    map.requested=true;
    const finish=ok=>{
      img.onload=img.onerror=null;
      img.removeAttribute('src');
      delete map.image;
      if(!ok){delete map.field;map.failed=true}
      lastHud=-1;dirty=true;
    };
    img.decoding='async';
    img.onerror=()=>finish(false);
    img.onload=()=>{
      if(img.naturalWidth!==map.width||img.naturalHeight!==map.height){finish(false);return}
      try{
        map.image=img;
        const field=globeField(map,true);
        maskMoonGaps(field);
        finish(true);
      }catch{finish(false)}
    };
    img.src=img.dataset.map;
  }
}
function requestMoonTile(tile,id){
  const img=$('#'+id);
  if(tile.requested||!img?.dataset?.map)return;
  tile.requested=true;
  img.decoding='async';
  img.onerror=img.onload=()=>{
    const {width=1024,height=1024}=tile;
    if(img.naturalWidth===width&&img.naturalHeight===height){
      try{
        const field=globeField({image:img,width,height},true);
        if(tile===pwyllPass)maskGalileoFrame(field);
        tile.field=field;
      }catch{}
    }
    tile.failed=!tile.field;
    img.onload=img.onerror=null;img.removeAttribute('src');
    lastHud=-1;dirty=true;
  };
  img.src=img.dataset.map;
}
// The dark corners of the observation are missing data. Taper its
// edge over 12 grid cells without adjusting any interior intensities.
function maskGalileoFrame({data,w,h}){
  const d=new Uint8Array(w*h);
  for(let i=0;i<d.length;i++)if(data[i*4])
    d[i]=1+min(11,i%w?d[i-1]:0,i>=w?d[i-w]:0);
  for(let i=d.length-1;i>=0;i--){
    d[i]=min(d[i],1+(i%w===w-1?0:d[i+1]),1+(i+w<d.length?d[i+w]:0));
    data[i*4+3]=round(255*smooth(d[i]/12));
  }
}
const galileoBlend=()=>pwyllPass.field&&visit.jove.pass?smooth((visit.mag-4.25)/9):0;
function passOpacity(u,v){
  const [left,top,width,height]=pwyllPass.uv;
  const x=(u-left)/width,y=(v-top)/height;
  return pwyllPass.field&&x>0&&y>0&&x<1&&y<1?globeSample(pwyllPass.field,x,y,3,4)/255:0;
}
// Blend the original pixels into the overview across the outer 10%.
// Both the native tile and the global texture use west longitude.
const tileMix=(u,v)=>smooth(10*min(u,v,1-u,1-v));
function moonExtent(p){
  // At high magnification most of the moon is outside the viewport.
  // Spend the offscreen raster on the part actually visible.
  return clamp((max(p.x,W-p.x,p.y,H-p.y)+3)/p.size,.05,globeExtent);
}
const galileanLayers=galileans.map(o=>o.id).concat(galileans.map(o=>o.id+'-flat'));
function galileanSampler(view,layer,field,pixel){
  const mode=galileanLayers.indexOf(layer),lit=mode<4;
  const offset=mode%4===0?.5:0;
  const {east,north,front,sun,tile,pass}=view,out=new Uint8ClampedArray(4);
  const [left,top,width,height]=pwyllPass.uv;
  return (x,y)=>{
    const det=1-x*x-y*y;
    if(det<=0){out.fill(0);return out}
    const z=sqrt(det),project=a=>x*a[0]+y*a[1]+z*a[2];
    const u=offset+Math.atan2(project(east),project(front))/TAU;
    const v=.5-Math.asin(clamp(project(north),-1,1))/PI;
    if(globeSample(field,u,v,3,4)<127.5){
      const stripe=sin((x+y)*166)>0?12:0;
      out[0]=22+stripe;out[1]=29+stripe;out[2]=43+stripe;
    }else{
      const light=project(sun);
      const gain=.043+(.18+.86*sqrt(max(0,light)))*(.68+.32*sqrt(z))*smooth((light+.05)/.13);
      const boost=(mode===3?.92:.27)*z;
      const tx=tile?(u-floor(u)-tile.uv[0])/tile.uv[2]:0;
      const ty=tile?(v-tile.uv[1])/(2*tile.uv[2]):0;
      const weight=tile?tileMix(tx,ty):0;
      const px=(u-floor(u)-left)/width,py=(v-top)/height;
      const amount=pass&&px>0&&py>0&&px<1&&py<1?pass*globeSample(pwyllPass.field,px,py,3,4)/255:0;
      const image=amount>0?globeSample(pwyllPass.field,px,py,0,4):0;
      for(let c=0;c<3;c++){
        let level=globeSample(field,u,v,c,4);
        if(weight>0)level=lerp(level,globeSample(tile.field,tx,ty,c,4),weight);
        if(amount>0)level=lerp(level,image,amount);
        out[c]=lit?lerp(level*(1+boost*(1-level/255))*gain,level,view.mosaic||0):level;
      }
    }
    out[3]=255*clamp(det/(2*pixel));
    return out;
  };
}
function makeGalileanGPU(contextChanged){
  const shader=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform int mode;
    uniform sampler2D surface,localMap,observation;
    uniform vec3 footprint;
    uniform float mosaic;
    uniform vec4 region;
    uniform float opacity;
    const float pi=3.14159265359;
    void main(){
      float det=1.-dot(point,point);
      vec3 p=vec3(point,sqrt(max(0.,det)));
      int i=mode%4;
      float u=(i==0?.5:0.)+atan(dot(p,east),dot(p,front))/(2.*pi);
      float v=.5-asin(clamp(dot(p,north),-1.,1.))/pi;
      vec2 uv=vec2(u,v);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x);dy.x-=round(dy.x);
      vec4 value=textureGrad(surface,uv,dx,dy);
      vec3 color=value.rgb;
      if(footprint.z>0.){
        vec2 invSpan=vec2(1.,.5)/footprint.z;
        vec2 at=(vec2(fract(u),v)-footprint.xy)*invSpan;
        float edge=min(min(at.x,at.y),min(1.-at.x,1.-at.y));
        if(edge>0.)color=mix(color,textureGrad(localMap,at,dx*invSpan,dy*invSpan).rgb,smoothstep(0.,.1,edge));
      }
      if(opacity>0.){
        vec2 at=(vec2(fract(u),v)-region.xy)/region.zw;
        if(min(min(at.x,at.y),min(1.-at.x,1.-at.y))>0.){
          vec4 raw=textureGrad(observation,at,dx/region.zw,dy/region.zw);
          color=mix(color,raw.rrr,opacity*raw.a);
        }
      }
      if(value.a<.5){
        float stripe=sin((point.x+point.y)*166.)>0.?12.:0.;
        color=(vec3(22.,29.,43.)+stripe)/255.;
      }else if(mode<4){
        float light=dot(p,sun);
        float gain=.043+(.18+.86*sqrt(max(0.,light)))*(.68+.32*sqrt(p.z))*smoothstep(-.05,.08,light);
        vec3 shaded=color*(1.+(i==3?.92:.27)*p.z*(1.-color))*gain;
        color=mix(shaded,color,mosaic);
      }
      float alpha=clamp(det/(2.*length(dFdx(point))),0.,1.);
      finalColor=vec4(min(color,vec3(1.))*alpha,alpha);
    }`;
  const maps=[['surface',moonMaterial,'packed'],['localMap',localMaterial,'packed'],['observation',pwyllPass,'packed']];
  return makeGlobeGPU(shader,maps,galileanLayers,contextChanged,globeExtent,(gl,loc)=>{
    const area=loc('footprint'),light=loc('mosaic');
    const region=loc('region'),opacity=loc('opacity');
    gl.uniform4fv(region,pwyllPass.uv);
    return view=>{
      gl.uniform3fv(area,view.tile?.uv||O);
      gl.uniform1f(light,view.mosaic||0);
      gl.uniform1f(opacity,view.pass||0);
    };
  });
}
// Four maps share one WebGL context. Tiny orbit markers use a much
// smaller CPU buffer so they never displace the full-size cached disk.
const moonMaterial={id:'galilean',version:0};
const localMaterial={id:'landmark',version:0,clamp:true};
const galileanRaster={
  hardware:makeGalileanGPU,
  software:(view,layer,pixel)=>galileanSampler(view,layer,moonMaterial.field,pixel)
};
function paintGalilean(c,p,m,mosaic){
  const {o}=m,map=o.map,frame=displayMoonFrame(m);
  const field=satelliteField(o);
  if(!field||map.renderFailed){
    circle(pen,p.x,p.y,p.size,'#111e32','#afc3d682',1);
    return;
  }
  const view=globeView(c,frame,frame.sun),layer=o.id+(mosaic>=1?'-flat':'');
  view.mosaic=mosaic;
  try{
    if(p.size<26){
      map.thumb??=makeGlobeCanvas((v,l,d)=>galileanSampler(v,l,map.field||satelliteField(o),d));
      const r=p.size*globeExtent;
      const icon=map.thumb(view,layer,clamp(round(2*r*(DPR||1)),16,88));
      pen.drawImage(icon,p.x-r,p.y-r,r*2,r*2);
    }else{
      if(moonMaterial.field!==field){moonMaterial.field=field;moonMaterial.version++}
      view.extent=moonExtent(p);
      if(o.tile?.field&&p.size>100){
        view.tile=o.tile;
        if(localMaterial.field!==o.tile.field){localMaterial.field=o.tile.field;localMaterial.version++}
      }
      view.pass=o===galileans[1]&&p.size>100?galileoBlend():0;
      const revision=moonMaterial.version+':'+(view.tile?localMaterial.version:0)+':'+mosaic+':'+view.pass;
      paintGlobe(galileanRaster,p,view,layer,revision);
    }
  }catch{
    map.renderFailed=true;lastHud=-1;dirty=true;
  }
}

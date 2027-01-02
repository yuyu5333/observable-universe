'use strict';
// Regional relief is opt-in. Keep a single decoded grid in the walk,
// in the same signed half-meter units as the global surface.
const moonInsets=[
  {id:'tranquility',site:'apollo-11',name:'Sea of Tranquility',source:'SLDEM2015',w:1024,h:1024,rows:516,west:22.625,north:1.25,ppd:512,half:true},
  {id:'von-karman',site:'change-4',name:'Von Kármán crater',source:'SLDEM2015',w:1024,h:1024,rows:475,west:176.625,north:-44.5,ppd:512,half:true},
  {id:'crisium',site:'blue-ghost',name:'Mare Crisium',source:'SLDEM2015',w:1024,h:1024,rows:535,west:61.125,north:19.75,ppd:512,half:true},
  {id:'apollo-basin',site:'change-6',name:'Apollo basin',source:'SLDEM2015',w:1024,h:1024,rows:501,west:-155,north:-40.875,ppd:512,half:true},
  {id:'tycho',name:'Tycho',source:'SLDEM2015',w:1536,h:1152,rows:656,band:228,west:-14.25,north:-41},
  {id:'copernicus',name:'Copernicus',source:'SLDEM2015',w:1152,h:1152,rows:710,band:171,west:-22.375,north:11.875},
  {id:'south-pole',name:'South pole',source:'LOLA 80 m',w:1536,h:1536,rows:592,pole:true}
];
function decodeMoonInset(def,bytes){
  const cells=readMoonRegion(bytes,def.w,def.h,1);
  for(let i=0;i<cells.length;i++){
    if(abs(cells[i])>(def.half?24000:12000))throw Error('Invalid regional relief');
    if(!def.half)cells[i]*=2;
  }
  return cells;
}
function decodeInsetReflectance(def,bytes){
  if(!def.band)return null;
  const first=new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)+4;
  const size=def.band*171;
  if(first+size>bytes.length)throw Error('Missing reflectance samples');
  const pixels=bytes.slice(first,first+size);
  for(let i=0;i<size;i++)if(i%def.band)pixels[i]+=pixels[i-1];
  return pixels;
}
function moonInsetXY(a,lat,lon){
  if(a.pole){
    if(lat>-87)return null;
    // South polar stereographic, true scale at the pole. +Y points
    // toward 0 E. Image rows increase in the opposite direction.
    const r=2*moonRadius*Math.tan((90+lat)*RAD/2)/80;
    return [a.w/2+r*sin(lon*RAD),a.h/2-r*cos(lon*RAD)];
  }
  const ppd=a.ppd||256;
  if(lat>a.north||lat<a.north-a.h/ppd||lon<a.west||lon>a.west+a.w/ppd)return null;
  return [(lon-a.west)*ppd,(a.north-lat)*ppd];
}
function moonInsetWeight(a,p){
  if(!p)return 0;
  const distance=min(p[0],p[1],a.w-p[0],a.h-p[1]);
  return smooth((distance-.5)/72);
}
function moonInsetAt(p){
  if(p)for(const a of moonInsets){
    if(moonInsetWeight(a,moonInsetXY(a,p.lat,p.lon))>.01)return a;
  }
  return null;
}
function moonActiveInset(s=visit.walk){
  const layer=s?.inset;
  return layer?.enabled&&layer.grid&&!s.reel?layer:null;
}
function moonInsetHeight(layer,lat,lon,fallback,p=moonInsetXY(layer.def,lat,lon),w=moonInsetWeight(layer.def,p)){
  const {def:a,grid:g}=layer;
  if(!w)return fallback;
  const u=p[0]-.5,v=p[1]-.5;
  const x=min(a.w-2,floor(u)),y=min(a.h-2,floor(v)),i=x+y*a.w;
  const h=lerp(lerp(g[i],g[i+1],u-x),lerp(g[i+a.w],g[i+a.w+1],u-x),v-y)*.5;
  return w===1?h:lerp(fallback,h,w);
}
function moonElevation(lat,lon){
  const layer=moonActiveInset();
  const base=moonWorldElevation(lat,lon);
  return layer?moonInsetHeight(layer,lat,lon,base):base;
}
function moonInsetForView(s){
  const f=s.flight;
  return moonInsetAt(f?.sweep?.center||(f?.mode==='route'&&f.leg?.q)||s.world?.point);
}
function moonInsetRefresh(s,rebuild){
  if(visit.walk!==s)return;
  s.world.chartKey=s.backdrop=null;
  if(s.chart)s.chart.wall=null;
  if(rebuild&&moonField.grid)moonRefreshGround();
  if(s.info==='moon')moonPlanHud(s);
  else if(!s.reel&&s.world.outside)moonUpdateSite(s);
  dirty=true;save();
}
function moonLoadInset(s,def){
  if(!def||s.reel||visit.walk!==s)return;
  const prior=s.inset;
  if(prior?.def===def&&(prior.pending||prior.grid)){
    prior.enabled=true;
    moonInsetRefresh(s,!!prior.grid);
    return;
  }
  const image=document.createElement('img'),asset=$('#inset-'+def.id);
  const layer=s.inset={def,pending:true,enabled:true};
  const finish=grid=>{
    image.onload=image.onerror=null;
    image.removeAttribute('src');
    if(s.inset!==layer||visit.walk!==s)return;
    Object.assign(layer,{pending:false,failed:!grid,grid});
    if(s.deferColor){s.deferColor=false;loadLunarMaps()}
    moonInsetRefresh(s,!!grid&&layer.enabled);
  };
  image.onerror=()=>finish(null);
  image.onload=()=>{
    let grid=null;
    if(visit.walk===s&&s.inset===layer&&image.naturalWidth===def.w&&image.naturalHeight===def.rows){
      try{
        const bytes=moonImageChannel(image);
        layer.band=decodeInsetReflectance(def,bytes);
        grid=decodeMoonInset(def,bytes);
      }
      catch{/* Keep the standard terrain available for a retry. */}
    }
    finish(grid);
  };
  moonInsetRefresh(s,!!prior?.grid);
  image.decoding='async';image.fetchPriority='high';
  image.src=asset.dataset.map;
  loadLandingInset(s,layer);
}
function moonToggleInset(s,def){
  if(!def)return;
  const layer=s.inset;
  if(layer?.def===def&&layer.grid){
    layer.automatic=false;layer.enabled=!layer.enabled;
    moonInsetRefresh(s,true);
  }else if(layer?.def!==def||!layer.pending)moonLoadInset(s,def);
}
function moonInsetLink(s,h){
  const id=h?.get('hd');
  if(!id)return;
  if(id!=='1'){
    moonLoadInset(s,moonInsets.find(a=>a.id===id));
    return;
  }
  const place=h.get('place')||h.get('atlas');
  const d=moonFeatured.find(t=>t.id===+place);
  if(d){moonLoadInset(s,moonInsetAt(d));return}
  if(place)needMoonNames(ok=>{
    const q=ok&&moonPlaceById(place);
    if(q&&!s.inset)moonLoadInset(s,moonInsetAt(q));
  });
}
function moonInsetButton(s,button,def){
  button.hidden=!def;
  if(!def)return;
  const layer=s.inset?.def===def?s.inset:null;
  const active=!!layer?.grid&&layer.enabled;
  const extra=def.site?Number($('#inset-nac-'+def.site)?.dataset?.bytes)||0:0;
  const size=round((extra+Number($('#inset-'+def.id).dataset?.bytes||0))/1000);
  const text=layer?.pending?'HD…':layer?.failed?'Retry HD':active?'HD on':layer?.grid?'HD off':'HD · '+size+' KB';
  const note=def.name+' · '+def.source+(def.pole?' grid':' · '+(def.ppd||256)+' samples/°');
  if(button.textContent!==text)button.textContent=text;
  if(button.title!==note)button.title=note;
  button.disabled=!!layer?.pending;
  button.setAttribute('aria-pressed',active);
  button.setAttribute('aria-label',text+' · '+note);
}
// Both the vertex displacement and the lighting use the source projection.
// Evaluate the polar normal directly in the stereographic plane. Headings
// based on a longitude derivative are singular at the pole.
const moonInsetShader=`
  uniform vec4 cropRegion;
  vec2 patchUV(vec3 n,vec2 uv){
    if(cropRegion.z<0.){
      vec2 size=vec2(textureSize(area,0));
      return .5+vec2(n.x,-n.z)*(2.*R/(80.*max(.1,1.-n.y)))/size;
    }
    return (uv*vec2(360.,180.)-cropRegion.xy)/cropRegion.zw;
  }
  float patchStrength(vec2 p){
    vec2 margin=min(p,1.-p)*vec2(textureSize(area,0));
    return smoothstep(.5,72.5,min(margin.x,margin.y));
  }
  float patchHeight(vec2 p){
    return unpackHeight(textureLod(area,p,0.).rg);
  }
  float mappedHeight(vec3 n){
    vec2 uv=address(n);
    if(cropRegion.z!=0.){
      vec2 p=patchUV(n,uv);
      float w=patchStrength(p);
      if(w>=1.)return patchHeight(p);
      if(w>0.)return mix(elevation(uv),patchHeight(p),w);
    }
    return elevation(uv);
  }
  float patchSpacing(){
    return cropRegion.z<0.?80.:R*pi*cropRegion.w/(180.*float(textureSize(area,0).y));
  }
  vec3 patchSlope(vec3 n,vec3 eastward,vec3 southward,vec2 p,float stepSize){
    vec2 delta=vec2(stepSize)/vec2(textureSize(area,0));
    float u=patchHeight(p+vec2(delta.x,0.))-patchHeight(p-vec2(delta.x,0.));
    float v=patchHeight(p+vec2(0.,delta.y))-patchHeight(p-vec2(0.,delta.y));
    if(cropRegion.z<0.){
      float d=1.-n.y;
      vec3 g=vec3(u,(u*n.x-v*n.z)/d,-v);
      return (g-n*dot(g,n))/(stepSize*80.*d);
    }
    return (eastward*(u/length(n.xz))+southward*v)/(2.*stepSize*patchSpacing());
  }`;

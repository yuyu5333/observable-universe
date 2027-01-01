'use strict';
// The overview puts all four surveyed sites on one plate carrée chart.
// At higher magnification the local chart preserves great-circle range
// and bearing from its center, even at a pole.
const moonChartMax=64;
function moonChartView(point,zoom,yaw=0){
  if(zoom<2)return null;
  zoom=min(zoom,moonChartMax);
  const {n,e,s}=point;
  return {point,zoom,yaw,width:TAU*moonRadius/zoom,
    basis:{n,e:add(mul(e,cos(yaw)),s,sin(yaw)),s:add(mul(s,cos(yaw)),e,-sin(yaw)),lat:point.lat,lon:point.lon}};
}
function moonChartPoint(map,u,v){
  if(!map)return moonFrame(90-180*clamp(v),((360*clamp(u)+90)%360)-180);
  return u===.5&&v===.5?map.point:moonFrom(map.basis,(u-.5)*map.width,(v-.5)*map.width*.5);
}
function moonChartProject(map,p){
  if(!map)return moonChartUV(p);
  const [x,y]=moonLocal(map.basis,p.n?p:moonFrame(p.lat,p.lon));
  return [.5+x/map.width,.5+2*y/map.width];
}
function moonShiftChart(map,x,y){
  const {point,yaw}=moonAdvance(map.point,map.yaw,x*map.width,-y*map.width);
  return moonChartView(point,map.zoom,yaw);
}
function moonZoomChart(map,center,zoom,u=.5,v=.5){
  if(zoom<2)return null;
  zoom=min(zoom,moonChartMax);
  if(!map)return moonChartView(center,zoom);
  const k=1-map.zoom/zoom;
  const {point,yaw}=moonShiftChart(map,(u-.5)*k,.5*(v-.5)*k);
  return moonChartView(point,zoom,yaw);
}
function moonFeatureZoom(d){
  return clamp(2**floor(Math.log2(TAU*moonRadius/max(165000,(d.km||50)*2880))),2,moonChartMax);
}
function moonSection(q){
  // The section follows a great circle tangent to local east. Longitude
  // alone would give almost no usable baseline at polar destinations.
  const span=clamp((q.feature?.km||80)*1550,54000,2800000);
  const active=moonActiveInset(),detail=active&&moonInsetAt(q)===active.def;
  const half=detail?280:clamp(Math.ceil(span/2500),32,190),samples=[],coarse=[];
  for(let i=-half;i<=half;i++){
    const p=moonFrom(q,i*span/(2*half),0);
    samples.push(moonElevation(p.lat,p.lon));coarse.push(!moonNativeAt(p)&&!(detail&&moonInsetAt(p)===active.def));
  }
  return {span,samples,coarse};
}
// Interpolate chart coordinates along a scanline, never the heights.
// Keep the exact inverse near a pole or longitude discontinuity. Picking,
// navigation and section measurements always use the spherical inverse.
function moonChartFill(values,i,n){
  const base=values[i],a=values[i+n]-base;
  const b=(a-base+values[i-n])*.5;
  const c=(values[i+2*n]-values[i+n]-a-2*b)/6;
  for(let j=1;j<n;j++){
    const t=j/n;
    values[i+j]=base+t*(a+(t-1)*(b+(t+1)*c));
  }
}
function moonChartRow({n,e,s},step,v,lon,lat){
  const w=lon.length,stride=clamp(floor(.009/step),1,abs(n[1])>.92?3:12);
  const exact=i=>{
    const u=(i+.5-w*.5)*step,a=Math.sqrt(u*u+v*v);
    const r=a?sin(a)/a:1,b=cos(a),ru=u*r,rv=v*r;
    const x=n[0]*b+e[0]*ru+s[0]*rv,y=n[1]*b+e[1]*ru+s[1]*rv,z=n[2]*b+e[2]*ru+s[2]*rv;
    lon[i]=Math.atan2(x,z)/RAD;lat[i]=Math.asin(clamp(y,-1,1))/RAD;
  };
  for(let i=0;i<w;i+=stride)exact(i);
  if(stride<2)return;
  const limit=90-45*step*stride/RAD;
  for(let i=0;i<w;i+=stride){
    if(i>=stride&&i+2*stride<w&&abs(lat[i])<limit&&
      abs(lon[i-stride]-lon[i])<1.4&&abs(lon[i+stride]-lon[i])<1.4&&abs(lon[i+2*stride]-lon[i])<2.8){
      moonChartFill(lon,i,stride);moonChartFill(lat,i,stride);
    }else for(let j=1;j<stride&&i+j<w;j++)exact(i+j);
  }
}
function moonInsetContrast(a,p){
  const u=2*p[0]/a.w-1,v=2*p[1]/a.h-1;
  return smooth((1.13-u*u-v*v)/.74);
}
function moonDetailImage(ctx,map,w,h){
  const g=moonField.grid,color=lunarMaps.color;
  const cache=map.wall,stream=moonStreaming(),layer=moonActiveInset();
  if(cache&&cache.grid===g&&cache.color===color&&cache.layer===layer&&cache.w===w&&cache.h===h){
    if(!stream||!moonPatchNear(stream,cache.seen,map.point,.56*map.width/moonRadius/RAD)){
      cache.seen=stream?.changes.length;
      return cache.image;
    }
  }
  const image=ctx.createImageData(w,h),rgba=image.data;
  const longitude=new Float64Array(w),latitude=new Float64Array(w);
  const pitch=map.width/w;
  const elevation=new Float32Array(w*h);
  // Invert the chart in-place. Shading uses slopes in the displayed
  // directions so craters keep their shape across the polar meridians.
  for(let j=0,k=0;j<h;j++){
    const v=(j+.5-h*.5)*pitch/moonRadius;
    moonChartRow(map.basis,pitch/moonRadius,v,longitude,latitude);
    for(let i=0;i<w;i++,k++){
      const lon=longitude[i],lat=latitude[i];
      const p=layer&&moonInsetXY(layer.def,lat,lon);
      const weight=p?moonInsetWeight(layer.def,p):0;
      const base=g&&weight<1?moonWorldElevation(lat,lon):0;
      elevation[k]=weight?moonInsetHeight(layer,lat,lon,base,p,weight):base;
      // Only the hillshade contrast fades radially. Elevations, labels
      // and profile measurements still use the whole projected field.
      const detail=weight?weight*moonInsetContrast(layer.def,p):0;
      rgba[4*k+1]=detail*255;
      if(color){
        const col=(lon+180)*(2048/360)-.5,row=clamp((90-lat)*(1024/180)-.5,0,1022.999);
        const l=floor(col),m=floor(row),f=col-l;
        const p=4*(m*2048+(l&2047)),q=4*(m*2048+((l+1)&2047));
        rgba[k*4]=lerp(lerp(color[p],color[q],f),lerp(color[p+8192],color[q+8192],f),row-m);
      }else rgba[k*4]=156;
      if(detail&&layer.band){
        const a=layer.def;
        const albedo=moonInsetCell(layer.band,a.band,clamp(p[0]*a.band/a.w-.5,0,a.band-1.001),
          clamp(p[1]*171/a.h-.5,0,169.999));
        rgba[4*k]=lerp(rgba[4*k],albedo+72,detail);
      }
    }
  }
  const baseline=clamp(round(1600/pitch),1,6);
  const strength=min(1,Math.sqrt(pitch*baseline/1200))*245/(max(2300,pitch*baseline)*2);
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    const left=k-min(i,baseline),right=k+min(w-1-i,baseline);
    const up=k-min(j,baseline)*w,down=k+min(h-1-j,baseline)*w;
    const slope=elevation[right]-elevation[left]+.68*(elevation[down]-elevation[up]);
    const albedo=(rgba[4*k]-72)*.92;
    // Preserve sharp inner walls in the closeups. Fade the shorter
    // baseline gradually into the broad strokes of the global chart.
    const mix=rgba[k*4+1]/255;
    let relief=strength*slope;
    if(mix){
      const dx=elevation[k+min(1,w-1-i)]-elevation[k-min(i,1)];
      const dy=elevation[k+min(1,h-1-j)*w]-elevation[k-min(j,1)*w];
      relief=lerp(relief,115*(dx+.68*dy)/pitch,mix);
    }
    const light=clamp(albedo+relief,7,226);
    rgba[k*4]=10+light*.92;rgba[k*4+1]=17+light*.98;rgba[k*4+2]=28+light;rgba[k*4+3]=255;
  }
  map.wall={w,h,grid:g,color,image,layer,seen:stream?.changes.length};
  return image;
}

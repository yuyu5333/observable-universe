'use strict';
// A local, simulated horizon scan. Parallel sunlight travels across a
// tangent plane containing the curvature of the reference sphere. Each
// pass carries forward the height reached by the intervening skyline.
function moonInsetPlane(def){
  const w=def.w/2,h=def.h/2;
  const ppd=def.ppd||256;
  const frame=def.pole?moonFrame(-90,0):moonFrame(def.north-h/ppd,def.west+w/ppd);
  const dy=def.pole?160:2*moonRadius*RAD/ppd,dx=def.pole?160:dy*cos(frame.lat*RAD);
  const bend=(n,d)=>Float32Array.from({length:n},(_,i)=>((i+.5-n*.5)*d)**2/(2*moonRadius));
  return {w,h,dx,dy,frame,x:bend(w,dx),y:bend(h,dy),
    mask:new Uint8Array(w*h),line:new Float32Array(max(w,h)),revision:0};
}
function moonInsetShade(layer,sun){
  const a=layer.shade??=moonInsetPlane(layer.def);
  // Camera motion around the same point does not move the Sun.
  if(a.sun&&dot(a.sun,sun)>1-2e-6)return a;
  a.revision++;a.sun=sun.slice();
  const {w,h,dx,dy,frame,mask,line}=a;
  const x=dot(sun,frame.e)/dx,y=dot(sun,frame.s)/dy,z=dot(sun,frame.n);
  if(abs(z)>.94){mask.fill(z>0?255:0);return a}
  const across=abs(x)>abs(y);
  const major=across?x:y,minor=across?y:x;
  const columns=across?w:h,rows=across?h:w;
  const step=major>0?-1:1,dir=minor>0?1:-1;
  const weight=abs(minor/major),rise=z/abs(major);
  const grid=layer.grid,stride=w*2;
  for(let j=0,col=step<0?columns-1:0;j<columns;j++,col+=step){
    // Update away from the upstream neighbor so both horizon samples
    // always refer to the preceding scanline.
    for(let i=0,row=dir>0?0:rows-1;i<rows;i++,row+=dir){
      const u=across?col:row,v=across?row:col;
      const at=2*(v*stride+u);
      const ground=(grid[at]+grid[at+1]+grid[at+stride]+grid[at+stride+1])*.125-a.x[u]-a.y[v];
      const head=j===0?ground:lerp(line[row],i===rows-1?line[row]:line[row+dir],weight)-rise;
      line[row]=max(ground,head);
      // Finite cell spacing and unresolved ridges soften the transition.
      mask[v*w+u]=round(255*(1-smooth((head-ground-4)/54)));
    }
  }
  return a;
}
// Bilinear read on the inside of a rectangular patch. The caller checks
// margins so the four neighbors are always present.
function moonInsetCell(grid,width,x,y){
  const u=floor(x),v=floor(y),k=u+v*width;
  return lerp(lerp(grid[k],grid[k+1],x-u),lerp(grid[k+width],grid[k+width+1],x-u),y-v);
}
// Return coverage and write brightness and relief into a reused pair.
// The fallback retains spherical ray intersections at the selected height.
function moonInsetPixel(layer,shade,S,lat,lon,x,y,z,pixel,span=1){
  const {grid,def:a}=layer,d=1-y;
  if(a.pole&&lat>-87)return 0;
  const ppd=a.ppd||256;
  const u=a.pole?a.w/2+2*moonRadius*x/(80*d):(lon-a.west)*ppd;
  const v=a.pole?a.h/2-2*moonRadius*z/(80*d):(a.north-lat)*ppd;
  const edge=min(u,v,a.w-u,a.h-v);
  if(!(edge>=span+1))return 0;
  const i=u-.5,j=v-.5;
  const gx=.25*(moonInsetCell(grid,a.w,i+span,j)-moonInsetCell(grid,a.w,i-span,j))/span;
  const gy=.25*(moonInsetCell(grid,a.w,i,j+span)-moonInsetCell(grid,a.w,i,j-span))/span;
  const sun=x*S[0]+y*S[1]+z*S[2];
  let sx,sy,tx,ty;
  if(a.pole){
    const k=(S[1]-sun)/d;
    sx=S[0]+x*k;sy=-S[2]-z*k;
    tx=gx/(40*d);ty=gy/(40*d);
  }else{
    const pitch=moonRadius*RAD/ppd,ct=sqrt(x*x+z*z);
    sx=(z*S[0]-x*S[2])/ct;sy=y*(x*S[0]+z*S[2])/ct-ct*S[1];
    tx=gx/(pitch*ct);ty=gy/pitch;
  }
  const l=(sun-sx*tx-sy*ty)/sqrt(1+tx*tx+ty*ty);
  const ridge=clamp(sun-l,-.54,.54);
  const light=.12+.89*sqrt(max(0,l))-.64*ridge;
  const visible=moonInsetCell(shade.mask,shade.w,u*.5-.5,v*.5-.5)/255;
  if(a.site){
    // A landing inset supplies slopes, with no separate reflectance.
    // Keep the surrounding map's color, exposure and shadow floor.
    pixel[2]=lerp(.16,clamp(.18+sqrt(max(0,l))-.62*ridge,.16,1.42),visible);
  }
  let albedo=166;
  if(layer.band){
    const value=moonInsetCell(layer.band,a.band,clamp(u*a.band/a.w-.5,0,a.band-1.001),
      clamp(v*171/a.h-.5,0,169.999));
    albedo=171*(value/97)**.81;
  }
  const direct=10+albedo*max(.056,light);
  const tone=lerp(min(direct,3+albedo*(.097-.098*ridge)),direct,visible);
  pixel[0]=tone>173?173+79*(1-Math.exp((173-tone)/79)):tone;
  pixel[1]=ridge;
  return smooth((edge-1-span)/(a.site?148:90));
}

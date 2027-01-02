'use strict';
// Lower tessellation for devices without a WebGL 2 context. The grid,
// the eye and the two brightness fields are identical. UV interpolation
// is perspective correct, including at the duplicate longitude column.
function phobosTriangles(step){
  const stash=phobosSurvey.meshes??=new Map();
  if(stash.has(step))return stash.get(step);
  const cols=720/step,rows=360/step,n=(cols+1)*(rows+1);
  const points=new Float32Array(n*8),projected=new Float32Array(n*6);
  const dr=Math.PI/360,map=phobosSurvey.radii;
  const r=(i,j)=>map[clamp(j,0,360)*720+(i+720)%720]*.001;
  for(let j=0,k=0;j<=360;j+=step){
    const lat=dr*(180-j),sb=sin(lat),cb=cos(lat),d=clamp(round(1/max(.001,cb)),1,24);
    for(let i=0;i<=720;i+=step){
      const lon=dr*(i-360),sa=sin(lon),ca=cos(lon),a=r(i,j);
      const east=(r(i+d,j)-r(i-d,j))/(2*d*dr*a*max(.003,cb));
      const north=(r(i,j-1)-r(i,j+1))/(2*dr*a);
      const v=norm([ca*cb+sa*east+ca*sb*north,sa*cb-ca*east+sa*sb*north,sb-cb*north]);
      points[k++]=ca*cb*a;points[k++]=sa*cb*a;points[k++]=sb*a;
      points[k++]=v[0];points[k++]=v[1];points[k++]=v[2];
      points[k++]=i/720;points[k++]=j/360;
    }
  }
  const mesh={cols,rows,points,projected};
  stash.set(step,mesh);
  return mesh;
}
function drawSoftwarePhobos(pixels,c,w,h){
  const m=c.satellite;
  if(!m)return;
  const scale=w/c.w,size=m.px*scale;
  const {cols,rows,points:p,projected:v}=phobosTriangles(size<24?12:size<72?6:size<205?4:2);
  const {eye,right,up,back,sun}=m;
  const ox=(c.w*.5+c.offX)*scale-.5,oy=(c.h*.5+c.offY)*h/c.h-.5;
  const light=phobosSurvey.contrast,image=phobosSurvey.brightness;
  const tex=image&&{w:1440,h:720,data:m.photo?image:light};
  const depth=new Float32Array(w*h);
  for(let i=0,k=0;i<p.length;i+=8){
    const x=p[i]-eye[0],y=p[i+1]-eye[1],z=p[i+2]-eye[2];
    const d=-1/(x*back[0]+y*back[1]+z*back[2]);
    const a=p[i+3],b=p[i+4],e=p[i+5];
    const incidence=max(0,a*sun[0]+b*sun[1]+e*sun[2]);
    const mu=max(0,-(a*x+b*y+e*z)/sqrt(x*x+y*y+z*z));
    const glow=.037+.047*max(0,a)+.462*incidence+.318*incidence/(incidence+mu+.055);
    v[k++]=ox+(x*right[0]+y*right[1]+z*right[2])*c.focal*scale*d;
    v[k++]=oy-(x*up[0]+y*up[1]+z*up[2])*c.focal*h/c.h*d;
    v[k++]=d;v[k++]=glow*d;v[k++]=p[i+6]*d;v[k++]=p[i+7]*d;
  }
  const palette=[[38,34,76],[53,122,155],[113,207,196],[235,198,124],[233,119,84]];
  function triangle(a,b,d){
    if(v[a+2]<=0||v[b+2]<=0||v[d+2]<=0)return;
    const x=v[a],y=v[a+1],dx=v[b]-x,dy=v[b+1]-y,ex=v[d]-x,ey=v[d+1]-y;
    const area=dx*ey-dy*ex;
    if(abs(area)<1e-10)return;
    const x0=max(0,Math.ceil(min(x,v[b],v[d]))),x1=min(w-1,floor(max(x,v[b],v[d])));
    const y0=max(0,Math.ceil(min(y,v[b+1],v[d+1]))),y1=min(h-1,floor(max(y,v[b+1],v[d+1])));
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const t=((i-x)*ey-(j-y)*ex)/area,u=((j-y)*dx-(i-x)*dy)/area,r=1-t-u;
      if(t<-.00001||u<-.00001||r<-.00001)continue;
      const z=v[a+2]*r+v[b+2]*t+v[d+2]*u,k=j*w+i;
      if(z<=depth[k])continue;
      depth[k]=z;
      const s=(v[a+4]*r+v[b+4]*t+v[d+4]*u)/z;
      const l=(v[a+5]*r+v[b+5]*t+v[d+5]*u)/z;
      const tone=tex?globeSample(tex,s,l):128;
      if(m.radial){
        const radius=phobosDistance(phobosSurvey.radii,(s-.5)*TAU,(.5-l)*PI);
        const band=clamp((radius-8)/1.5,0,4),i=min(floor(band),3);
        for(let ch=0;ch<3;ch++)pixels[4*k+ch]=lerp(palette[i][ch],palette[i+1][ch],band-i);
      }else if(m.photo&&tex){
        pixels[4*k]=tone||14;pixels[4*k+1]=tone||20;pixels[4*k+2]=tone||27;
      }else{
        const intensity=(v[a+3]*r+v[b+3]*t+v[d+3]*u)*255/z*clamp(1+(tone-128)*.0096,.35,1.59);
        pixels[4*k]=intensity*.979;pixels[4*k+1]=intensity*.875;pixels[4*k+2]=intensity*.786;
      }
      pixels[4*k+3]=255;
    }
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=(j*(cols+1)+i)*6,b=a+6*(cols+1);
    triangle(a,b,a+6);triangle(a+6,b,b+6);
  }
}

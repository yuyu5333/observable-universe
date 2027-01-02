'use strict';
// A small depth buffer keeps the two lobes, surface and dust in the correct
// order when WebGL2 is unavailable. The depth value is inverse distance.
function cometGravel(){
  const out=new Float32Array(65536).fill(1),r=rng(732013);
  for(let n=8;n<=256;n*=2){
    const noise=Float32Array.from({length:n*n},()=>r()-.5);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=x*n/256,b=y*n/256,i=floor(a),j=floor(b);
      const k=(i+1)%n,l=(j+1)%n;
      const top=lerp(noise[j*n+i],noise[j*n+k],smooth(a-i));
      const base=lerp(noise[l*n+i],noise[l*n+k],smooth(a-i));
      out[256*y+x]+=(n===256?.22:.156)*lerp(top,base,smooth(b-j));
    }
  }
  return out;
}
function paintCometSurface(mesh,p,c,w,h,pixels,depth){
  const {vertices:v,faces:f}=mesh;
  const data=mesh.screen||(mesh.screen=new Float64Array(v.length/7*4+8));
  const [ex,ey,ez]=c.eye,r=c.right,u=c.up,b=c.forward,s=p.sun;
  const W=w/c.w,H=h/c.h,near=.0012;
  // Evaluate fixed body coordinates at each visible fragment, so the
  // fine texture remains on the ground when the viewer turns.
  const gravel=mesh.gravel||=cometGravel();
  const a1=[.93,.18,.32],a2=[-.15,.82,.55];
  const A=dot(a1,c.eye),B=dot(a2,c.eye);
  const xr=dot(a1,c.right)/c.focal,yr=dot(a2,c.right)/c.focal;
  const xu=dot(a1,c.up)/c.focal,yu=dot(a2,c.up)/c.focal;
  const xf=dot(a1,c.forward),yf=dot(a2,c.forward);
  pixels.fill(0);depth.fill(0);
  for(let i=0,j=0;i<v.length;i+=7,j+=4){
    const x=v[i]-ex,y=v[i+1]-ey,z=v[i+2]-ez;
    const distance=x*b[0]+y*b[1]+z*b[2];
    const inv=distance>=near?1/distance:1;
    data[j]=W*(c.cx*distance+c.focal*(r[0]*x+r[1]*y+r[2]*z))*inv;
    data[j+1]=H*(c.cy*distance-c.focal*(u[0]*x+u[1]*y+u[2]*z))*inv;
    // Behind the near plane retain homogeneous x,y and signed depth.
    data[j+2]=distance>=near?inv:distance-near;
    const nx=v[i+3],ny=v[i+4],nz=v[i+5],ao=v[i+6];
    const sun=clamp(nx*s[0]+ny*s[1]+nz*s[2]);
    const view=clamp(-(nx*x+ny*y+nz*z)/sqrt(x*x+y*y+z*z));
    data[j+3]=ao*(.079+pow(sun,.62)*.69+.34*sun/(sun+view+.1)+.08*(1-view)*(1-view));
  }
  function boundary(i,j,k){
    const vertex=data.length-8+4*k,zi=1/data[i+2],zj=data[j+2]+near;
    const t=(zi-near)/(zi-zj);
    data[vertex]=lerp(data[i]*zi,data[j],t)/near;
    data[vertex+1]=lerp(data[i+1]*zi,data[j+1],t)/near;
    data[vertex+2]=1/near;
    data[vertex+3]=lerp(data[i+3],data[j+3],t);
    return vertex;
  }
  let facet;
  for(let i=0;i<f.length;i+=3){
    let a=4*f[i],b=4*f[i+1],d=4*f[i+2];
    facet=.955+.09*((i*1321%613)/613);
    const visible=+(data[a+2]>0)+ +(data[b+2]>0)+ +(data[d+2]>0);
    if(visible===3){triangle(a,b,d);continue}
    if(!visible)continue;
    if(visible===1){
      if(data[a+2]<=0)[a,b,d]=data[b+2]>0?[b,d,a]:[d,a,b];
      triangle(a,boundary(a,b,0),boundary(a,d,1));
    }else{
      if(data[d+2]>0)[a,b,d]=data[a+2]<=0?[b,d,a]:[d,a,b];
      const right=boundary(b,d,0),left=boundary(a,d,1);
      triangle(a,b,right);triangle(a,right,left);
    }
  }
  function triangle(a,b,d){
    const x=data[a],y=data[a+1],bx=data[b]-x,by=data[b+1]-y,dx=data[d]-x,dy=data[d+1]-y;
    const det=bx*dy-by*dx;
    if(det>=-.0001)return;
    const x0=max(0,Math.ceil(x+min(0,bx,dx))),x1=min(w-1,floor(x+max(0,bx,dx)));
    const y0=max(0,Math.ceil(y+min(0,by,dy))),y1=min(h-1,floor(y+max(0,by,dy)));
    if(x0>x1||y0>y1)return;
    const za=data[a+2],zb=data[b+2],zd=data[d+2];
    const la=data[a+3],lb=data[b+3],ld=data[d+3];
    for(let row=y0;row<=y1;row++){
      const yrel=row-y;
      for(let col=x0;col<=x1;col++){
        const xrel=col-x;
        const q=(xrel*dy-yrel*dx)/det,m=(bx*yrel-by*xrel)/det;
        if(q<0||m<0||q+m>1)continue;
        const j=row*w+col,iv=(1-q-m)*za+q*zb+m*zd;
        if(iv<=depth[j])continue;
        depth[j]=iv;
        const albedo=facet*(la+(lb-la)*q+(ld-la)*m);
        const sx=col/W-c.cx,sy=c.cy-row/H;
        const gx=A+(xf+sx*xr+sy*xu)/iv,gy=B+(yf+sx*yr+sy*yu)/iv;
        const coarse=gravel[(floor(gx*97)&255)+(floor(gy*97)&255)*256];
        const fine=gravel[(floor(gy*569)&255)+(floor(gx*569)&255)*256];
        const grain=coarse*(1+(fine-1)*min(1,.38*iv));
        const light=albedo*grain;
        pixels[j*4]=2+209*light;
        pixels[j*4+1]=6+191*light;
        pixels[j*4+2]=12+172*light;
        pixels[j*4+3]=255;
      }
    }
  }
}
function renderCometCPU(scene,ctx,p,c,still){
  const scale=min(still?1:.84,sqrt((still?860000:294000)/(c.w*c.h)));
  const w=max(2,round(c.w*scale)),h=max(2,round(c.h*scale));
  if(scene.cpu?.w!==w||scene.cpu?.h!==h){
    const board=document.createElement('canvas');board.width=w;board.height=h;
    const paint=board.getContext('2d');
    scene.cpu={board,w,h,paint,image:paint.createImageData(w,h),z:new Float32Array(w*h)};
  }
  const {z,image,paint,board}=scene.cpu;
  paintCometSurface(scene.mesh,p,c,w,h,image.data,z);
  paint.putImageData(image,0,0);
  ctx.drawImage(board,0,0,c.w,c.h);
  if(!scene.jets)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffe4c3';
  for(let i=0;i<min(scene.dust.length,4200*12);i+=12){
    const q=cometDustAt(scene.dust,i,p);
    if(q.light<.014)continue;
    const v=voyagePoint(c,add(q.position,c.eye,-1));
    if(!v||v.x<0||v.x>=c.w||v.y<0||v.y>=c.h||1/v.z<z[floor(v.y*h/c.h)*w+floor(v.x*w/c.w)])continue;
    if(q.kind<2){
      ctx.globalAlpha=q.light;
      ctx.fillRect(v.x,v.y,q.size*.7,q.size*.7);
    }else{
      ctx.globalAlpha=1;
      voyageGlow(ctx,v.x,v.y,min(108,c.focal*(.038+q.dist*.14)/v.z),'209,211,241',q.light*.25);
    }
  }
  ctx.restore();
}

'use strict';
// Red stores periodic gas structure. Green and blue give diffuse sky
// fields. Augment the faint synthetic points with bright HYG directions
// in the alpha channel of a separate copy of the atlas lens texture.
function infallField(base,stars){
  const {w,h}=base,pixels=base.pixels.slice();
  for(const {dir,mag} of stars){
    const x=round(w*(.5+Math.atan2(dir[0],dir[2])/TAU));
    const y=round(h*(.5+Math.asin(clamp(dir[1],-1,1))/PI));
    const amount=clamp(1.23-.15*mag);
    const reach=mag<2?5:1;
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
      if(y+j<0||y+j>=h)continue;
      const k=((y+j)*w+((x+i)&(w-1)))*4+3;
      pixels[k]=max(pixels[k],round(255*amount/(1+(i*i+j*j)*(2-.82*amount))));
    }
  }
  return {pixels,w,h};
}
function softwareInfall(data,w,h,c,p,tab,field,stars){
  const {pixels,w:cols,h:rows}=field;
  const si=sin(infallTilt),co=cos(infallTilt);
  const {right,up,forward}=c;
  const scaleX=c.w/(w*2*c.focal),scaleY=c.h/(h*2*c.focal);
  const originX=c.cx/(2*c.focal),originY=c.cy/(2*c.focal);
  const mask=cols-1;
  const tex=(x,y)=>4*((floor(x*cols)&mask)+clamp(floor(y*rows),0,rows-1)*cols);
  const disk=(x,y)=>{
    x=x*cols-.5;y=clamp(y*rows-.5,0,rows-1.001);
    const a=floor(x),b=floor(y),fx=x-a,fy=y-b;
    const i=4*(b*cols+(a&mask)),j=4*(b*cols+((a+1)&mask)),stride=cols*4;
    return lerp(lerp(pixels[i],pixels[j],fx),lerp(pixels[i+stride],pixels[j+stride],fx),fy)/255;
  };
  for(let row=0;row<h;row++){
    const b=originY-(row+.5)*scaleY;
    for(let i=0;i<w;i++){
      const a=(i+.5)*scaleX-originX,q=a*a+b*b;
      const X=forward[0]*(1-q)+2*(a*right[0]+b*up[0]);
      const Y=forward[1]*(1-q)+2*(a*right[1]+b*up[1]);
      const Z=forward[2]*(1-q)+2*(a*right[2]+b*up[2]);
      const d=sqrt(X*X+Y*Y),psi=Math.atan2(d,-Z);
      const x=X/(d||1),y=Y/(d||1);
      const energy=1+p.speed*Z/(1+q);
      const Lz=p.r*X*co/(1+q);
      const col=infallColumn(tab,psi);
      let red=.001,green=.002,blue=.005;
      if(psi>tab.cone&&stars){
        const angle=infallRow(tab,max(tab.half+1,col),tab.height-1);
        const sx=x*sin(angle),sy=y*sin(angle),sz=cos(angle);
        const k=tex(.5+Math.atan2(sx,sz)/TAU,.5+Math.asin(clamp(sy,-1,1))/PI);
        const band=sy*.91+sx*.34-sz*.2;
        const point=pixels[k+3]/255;
        const gas=pixels[k+1]/255;
        const cloud=gas*gas*(.054+.46*exp(-18*band*band));
        const flux=clamp(.93/energy,.49,2.46);
        const speck=point*point*flux*1.84;
        red+=.007+cloud*.52+speck;
        green+=.011+cloud*.66+speck;
        blue+=.026+cloud+speck*1.09;
      }
      if(psi>tab.cone||p.r>6){
        const phi=Math.atan2(si,-y*co);
        const lon=Math.atan2(x*sin(phi),cos(phi)*co-y*sin(phi)*si);
        for(let j=0;j<3;j++){
          const at=tab.bins*(phi/PI+j),k=floor(at);
          const u=lerp(infallRow(tab,col,k),infallRow(tab,col,k+1),at-k);
          const light=infallDiskLight(u);
          if(!light)continue;
          const g=infallDiskShift(u,energy,Lz);
          const offset=(1/u-6)/26;
          const t=(lon-p.time*4.5*u*sqrt(u))/TAU+j*.5+offset*.134;
          const z=disk(t,offset),wake=disk(1.27-t,offset*.72+.12*z);
          const color=clamp((g-1.03)*.69+.58-offset*.78);
          const exposure=light*(.085+4.7*z*z*z*(.35+wake*1.65))*clamp(g*g,.09,5.6);
          red+=exposure*(1.14-.49*color);
          green+=exposure*(.26+.48*color);
          blue+=exposure*(.036+.91*color*color);
        }
      }
      const k=(row*w+i)*4;
      data[k]=255*(1-exp(-red));
      data[k+1]=255*(1-exp(-green));
      data[k+2]=255*(1-exp(-blue));
      data[k+3]=255;
    }
  }
}

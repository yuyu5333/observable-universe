'use strict';
// A small continuous 3D noise field, sampled on the rotating sphere. The
// software path needs no extra network requests or hardware extensions.
function stellarNoise(){
  if(stellarNoise.sample)return stellarNoise.sample;
  const grain=voyageGrain(512,8169);
  return stellarNoise.sample=(x,y,z)=>{
    const u=floor(x),k=floor(y),l=floor(z);
    const i=u&63,j=k&63,h=l&63,a=(i+1)&63,b=(j+1)&63,d=(h+1)&63;
    const f=x-u,g=y-k,p=z-l,near=h<<12,far=d<<12,low=j<<6,high=b<<6;
    const row=near+low,next=near+high,row2=far+low,next2=far+high;
    return lerp(lerp(lerp(grain[row+i],grain[row+a],f),lerp(grain[next+i],grain[next+a],f),g),
      lerp(lerp(grain[row2+i],grain[row2+a],f),lerp(grain[next2+i],grain[next2+a],f),g),p)/255;
  };
}
function softwareStarDisk(buffer,size,c,v){
  const m=stellarFrameMatrix(c,v),noise=stellarNoise();
  const freq=1-.59*v.giant;
  for(let row=0;row<size;row++){
    const y=1-(row+.5)*2/size;
    for(let i=0;i<size;i++){
      const j=(row*size+i)*4;
      const x=(i+.5)*2/size-1,r2=x*x+y*y;
      if(r2>=1){buffer[j]=buffer[j+1]=buffer[j+2]=buffer[j+3]=0;continue}
      const z=sqrt(1-r2);
      const a=(m[0]*x+m[3]*y+m[6]*z)*freq;
      const b=(m[1]*x+m[4]*y+m[7]*z)*freq;
      const d=(m[2]*x+m[5]*y+m[8]*z)*freq;
      const body=noise(a*6,b*6,d*6+v.time*.035);
      const curl=body*1.8+v.time*.067;
      const small=noise(a*24+curl,b*24,d*24+curl);
      const fleck=noise(a*117+2*small,b*117+curl,d*117);
      const power=clamp(.36+.87*fleck+.95*(small-.47)+.81*(body-.39),.18,2.1);
      const limb=.42+.58*sqrt(z);
      if(c.core&&x+.26*y>-.052){
        const r=sqrt(r2);
        const arc=exp(-abs(r-.275)*60)+.66*exp(-abs(r-.695)*79)+.42*exp(-abs(r-.896)*123);
        const glow=exp(-r*4);
        buffer[j]=161+96*(glow+arc)+.41*power*130;
        buffer[j+1]=49+122*glow+51*power+arc*138;
        buffer[j+2]=12+206*glow+26*power+arc*61;
      }else for(let k=0;k<3;k++){
        const color=lerp(v.tint[k],.8+.095*k,v.exposed);
        const flux=color*limb*(.28+1.56*power)*lerp(color,1,clamp(power-.56));
        buffer[j+k]=255*(1-exp(-flux*1.35))+v.flash*164;
      }
      buffer[j+3]=255*clamp((1-r2)*size*.34);
    }
  }
}
// Project the same broad shapes on a coarser lattice and cache the gas
// between camera moves. Its scale and opacity continue to evolve.
function softwareGasImage(buffer,n,c,v){
  const m=stellarShellFrame(c),noise=stellarNoise();
  const scales=v.heavy?[.92,1.04,1.04]:[.82,1.27,1.15];
  const [u,e,f,i,j,k,l,p,q]=m.map((t,a)=>t*scales[a%3]);
  buffer.fill(0);
  for(let row=0;row<n;row++)for(let column=0;column<n;column++){
    const x=3.8*((column+.5)/n-.5),y=3.8*(.5-(row+.5)/n);
    const ax=u*x+i*y,ay=e*x+j*y,az=f*x+k*y;
    const center=(ax*l+ay*p+az*q)/(l*l+p*p+q*q);
    const a=ax-center*l,b=ay-center*p,d=az-center*q;
    const r2=a*a+b*b+d*d;
    if(r2>=1.96)continue;
    const depth=sqrt((1.96-r2)/(l*l+p*p+q*q));
    let red=0,blue=0;
    for(let h=-3;h<=3;h++){
      const offset=h*depth/3.45;
      const X=a+offset*l,Y=b+offset*p,Z=d+offset*q;
      const r=sqrt(X*X+Y*Y+Z*Z);
      const billow=noise(X*4,Y*4+2,Z*4+.7);
      const curl=noise(X*13+billow,Y*13,Z*13+2*billow);
      const fine=noise(X*47+2*curl,Y*47+2*billow,Z*47);
      const surface=r+(v.heavy?.77:.31)*(billow+.57*curl-.74);
      const structure=exp(-abs(surface-.89)*8.1);
      const bright=.13+.38*fine+.92*exp(-abs(curl-.5+.11*billow)*26);
      const value=structure*bright*(.32+.8*fine);
      const hot=v.heavy?smooth((curl+billow*.46-.51)*2.6):smooth((surface-.7)*3.6);
      red+=hot*value;blue+=(1-hot)*value;
    }
    const tone=depth*.86;
    blue+=.46*exp(-r2*2.96);
    const index=(row*n+column)*4;
    buffer[index]=255*(1-exp(-tone*(red*1.34+blue*.11)));
    buffer[index+1]=255*(1-exp(-tone*(red*.36+blue*.74)));
    buffer[index+2]=255*(1-exp(-tone*(red*.096+blue*1.17)));
    buffer[index+3]=255;
  }
}
function softwareShell(scene,ctx,c,v){
  const n=c.compact?247:378;
  const key=[n,c.yaw,c.pitch,v.heavy].join('|');
  if(!scene.shellBoard||scene.shellBoard.key!==key){
    const board=scene.shellBoard?.board||document.createElement('canvas');
    board.width=board.height=n;
    const brush=board.getContext('2d'),img=brush.createImageData(n,n);
    softwareGasImage(img.data,n,c,v);
    brush.putImageData(img,0,0);
    scene.shellBoard={key,board};
  }
  const r=c.unit*(.18+.192*smooth(v.expansion/(v.heavy?21:25)))*1.9;
  ctx.globalAlpha=v.shell;ctx.drawImage(scene.shellBoard.board,-r,-r,r*2,r*2);
  ctx.globalAlpha=1;
}
function softwareLife(scene,ctx,c,v){
  const n=clamp(Math.ceil(c.r/32)*64,90,302);
  if(!scene.low){
    const canvas=document.createElement('canvas');
    scene.low=canvas.getContext('2d');
  }
  const low=scene.low;
  if(low.canvas.width!==n||!scene.pixels){
    low.canvas.width=low.canvas.height=n;
    scene.pixels=low.createImageData(n,n);
  }
  softwareStarDisk(scene.pixels.data,n,c,v);
  low.putImageData(scene.pixels,0,0);
  const rgb=v.tint.map(a=>round(a*255)).join(',');
  const r=c.r;
  ctx.save();
  ctx.translate(c.cx,c.cy);ctx.globalCompositeOperation='lighter';
  if(!c.core){
    if(v.shell>.01)softwareShell(scene,ctx,c,v);
    if(v.disk>.01){
      const rand=rng(1842);
      ctx.save();ctx.rotate(-.31-.19*sin(c.yaw));ctx.scale(1,.34+.19*sin(c.pitch));
      for(let i=0;i<950;i++){
        const orbit=.13+.76*rand(),a=rand()*TAU+v.time*.27/orbit;
        ctx.strokeStyle=orbit>.44?'#8c9dcc':'#ffb872';
        ctx.globalAlpha=v.disk*(.17*rand())*(1-orbit);
        ctx.lineWidth=(.001+.042*rand()**3)*c.unit;
        ctx.beginPath();ctx.arc(0,0,c.unit*orbit,a,a+.94*rand());ctx.stroke();
      }
      ctx.restore();
    }
    if(v.flash>.0001)voyageGlow(ctx,0,0,1.7*c.unit,'255,192,112',v.flash*3.5);
    if(v.remnant>.01){
      ctx.save();ctx.rotate(.44+.15*sin(v.time*1.8)+c.yaw*.34);
      ctx.scale(.055,1);
      voyageGlow(ctx,0,0,.61*c.unit,'116,202,255',v.remnant*2);
      ctx.restore();
    }
  }
  voyageGlow(ctx,0,0,r*3.69,rgb,1.47+v.wind);
  const rand=rng(7493);
  for(let i=0;i<950;i++){
    const a=rand()*TAU+v.spin,d=r*(1+.4*rand()**3);
    ctx.globalAlpha=.025+rand()*.08;ctx.strokeStyle=`rgb(${rgb})`;
    ctx.beginPath();ctx.moveTo(.92*r*cos(a),.92*r*sin(a));
    ctx.lineTo(d*cos(a+.056),d*sin(a+.056));ctx.stroke();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.drawImage(low.canvas,-r,-r,r*2,r*2);
  ctx.restore();
}

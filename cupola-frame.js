'use strict';
// Draw original brushed metal, gasket, glazing and fastener materials
// at a fixed millimetre scale. These wrap seven planes in the 3D dome.
function cupolaMaterial(roundPane){
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=mobile()?1280:1792;
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),scale=size/1280;
  ctx.setTransform(scale,0,0,scale,size/2,size/2);
  const random=rng(roundPane?711:481);
  const gradient=(a,b,c,d,colors)=>{
    const gr=ctx.createLinearGradient(a,b,c,d);
    colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v));return gr;
  };
  const silvers=['#273141','#676e78','#acabad','#38404e','#848284','#464955','#8e949d','#30333c'];
  const top=-144,bottom=600;
  const width=y=>(780-.4*y)/sqrt(3);
  function path(inset){
    ctx.beginPath();
    if(roundPane){ctx.arc(0,0,482-inset,0,TAU);return}
    const a=top+inset,b=bottom-inset;
    const w=width(a)-inset*1.026,v=width(b)-inset*1.026,r=122-inset*.77;
    ctx.moveTo(0,a);ctx.arcTo(w,a,v,b,r);
    ctx.arcTo(v,b,-v,b,r);ctx.arcTo(-v,b,-w,a,r);
    ctx.arcTo(-w,a,w,a,r);ctx.closePath();
  }
  const plate=(n,color,rim,line=1)=>{
    path(n);ctx.fillStyle=color;ctx.fill();
    if(rim){ctx.strokeStyle=rim;ctx.lineWidth=line;ctx.stroke()}
  };
  function recess(x,y,r,angle){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    circle(ctx,0,0,r+2,'#10141c','#848690',.9);
    circle(ctx,0,0,r,gradient(0,-r,0,r,['#161b22','#646775','#2d2c32']));
    const g=gradient(-r,-r,r,r,['#464755','#c8c6bd','#565967','#333945']);
    circle(ctx,0,-.6,r*.82,g,'#070b11',.9);
    ctx.beginPath();
    for(let i=0;i<6;i++)ctx.lineTo(.43*r*cos(i*PI/3),.43*r*sin(i*PI/3));
    ctx.closePath();ctx.fillStyle='#10111a';ctx.fill();
    ctx.strokeStyle='#ced2dc70';ctx.lineWidth=.65;ctx.stroke();
    ctx.restore();
  }
  function plaque(x,y,angle,caption){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.fillStyle='#080d15';ctx.fillRect(-53,-8.3,106,16.6);
    ctx.fillStyle='#aaa898';ctx.fillRect(-51,-7.4,102,14.8);
    ctx.fillStyle='#151822';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 9px monospace';ctx.fillText(caption,0,.7);
    ctx.restore();
  }
  ctx.fillStyle=gradient(0,-600,0,640,['#0e141e','#353e4c','#171923','#242b38','#090d13']);ctx.fillRect(-640,-640,1280,1280);
  if(!roundPane){
    // The skirt above the glass holds two rails and shutter latches.
    for(const y of [-439,-278,-191]){
      ctx.fillStyle=gradient(0,y,0,y+50,['#0b0f14','#5b6166','#3b404a','#212632','#0a0c12']);
      ctx.fillRect(-640,y,1280,50);
      for(let x=-440;x<=440;x+=110)recess(x,y+24,8,random());
    }
    for(const dir of [-1,1]){
      ctx.save();ctx.translate(236*dir,-186);
      ctx.fillStyle='#0a0d15';ctx.fillRect(-68,-58,136,85);
      ctx.fillStyle=gradient(0,-46,0,10,silvers);ctx.fillRect(-54,-48,108,50);
      for(const x of [-47,32]){
        ctx.fillStyle='#262c3b';ctx.fillRect(x,-52,15,62);
      }
      ctx.fillStyle='#612f1e';ctx.fillRect(-29,-43,58,39);
      ctx.restore();
    }
    for(const dir of [-1,1]){
      ctx.save();ctx.rotate(dir*Math.atan(.4/sqrt(3)));ctx.scale(dir,1);
      ctx.fillStyle=gradient(405,0,449,0,['#04060d','#313743','#060911','#06060b','#3b3c41','#161a23']);
      ctx.fillRect(405,-640,50,1300);
      ctx.restore();
    }
  }
  const steel=gradient(-420,-303,420,530,silvers);
  const anodized=gradient(380,-20,-316,501,['#313946','#151d29','#555865','#29323f','#434855','#161e27']);
  const edge=gradient(-385,-12,369,218,['#383e48','#d2d1c9','#525665','#232935','#bec1bf','#686f77']);
  plate(6,'#090e16','#333a45',2.5);
  plate(14,'#0d131e','#03070d',4);
  plate(18,anodized,steel,2);
  plate(25,'#141922','#171b23',5);
  plate(27,gradient(185,-420,-405,305,['#757573','#3d424a','#8e9192','#373c47','#54545b']),edge,2.2);
  plate(52,'#161921','#090b13',3);
  plate(55,steel,'#5a6069',.75);
  plate(58,'#292f3a','#121a24',2);
  plate(63,'#15181e','#060912',6);
  plate(67,edge,'#394552',1.3);
  plate(70,'#121821','#010409',2.5);
  plate(74,'#060b10','#0a0d15',3.2);
  plate(80,'#050810','#242b30',.8);
  if(roundPane){
    for(let i=0;i<60;i++){
      const a=TAU*i/60;recess(cos(a)*442,sin(a)*442,6.2,a);
    }
    plaque(0,-505,0,'NADIR  •  07');
  }else{
    for(const dir of [-1,1]){
      for(let j=0;j<=11;j++){
        const y=-20+42*j;
        recess(dir*(width(y)-41),y,6.6,random());
      }
      for(const y of [-104,560])for(let j=0;j<=6;j++){
        const x=(width(y)-142)*(j+.5)/7;
        recess(dir*x,y,6.3,random());
      }
      for(const y of [-78,529])recess(dir*(width(y)-73),y,6.3,random());
      for(const y of [18,335]){
        const x=dir*(width(y)-14);ctx.save();
        ctx.translate(x,y);ctx.rotate(dir*.225);
        ctx.fillStyle=gradient(-11,0,11,0,['#1f2430','#61636b','#181d27','#080c13','#565d64']);
        ctx.fillRect(-11,-37,22,74);
        for(const dy of [-29,29])recess(0,dy,4.1,random());
        ctx.restore();
      }
    }
    plaque(0,-104,0,'CUPOLA  •  ISS');
    for(const x of [-145,145])recess(x,581,6.4,.42);
  }
  // Clear the aperture after painting, retaining antialiased edges.
  ctx.globalCompositeOperation='destination-out';plate(82,'#000');
  ctx.globalCompositeOperation='source-over';
  const bytes=ctx.getImageData(0,0,size,size),data=bytes.data;
  for(let y=0,i=0;y<size;y++){
    const stripe=(random()-.5)*3;
    for(let x=0;x<size;x++,i+=4){
      if(!data[i+3])continue;
      const n=stripe+(random()-.5)*12;
      data[i]+=n;data[i+1]+=n;data[i+2]+=n;
    }
  }
  ctx.putImageData(bytes,0,0);
  return {image:canvas,width:size,height:size,clamp:true};
}

// Draw the small route icon without downloading any Earth maps.
function dawnPreview(){
  const ctx=$('#sunrise-preview').getContext('2d');
  if(!ctx)return;
  ctx.save();
  ctx.translate(96,77);
  ctx.rotate(-.145);
  const sky=ctx.createRadialGradient(0,0,0,0,0,94);
  sky.addColorStop(0,'#ff9b50');sky.addColorStop(.28,'#79465e');
  sky.addColorStop(.56,'#273659ac');sky.addColorStop(1,'#11234c00');
  ctx.fillStyle=sky;ctx.fillRect(-96,-76,192,152);
  const random=rng(418);
  for(let i=0;i<46;i++)circle(ctx,random()*160-80,-random()*54-9,.35+random(),i%4?'#cce0ff8a':'#ffffff');
  const disk=ctx.createRadialGradient(0,184,120,0,184,184);
  for(const [at,color] of [[0,'#07102400'],[.58,'#0d1c38'],[.8,'#183b75'],[.9,'#326abd'],[.958,'#89c2ff'],[.977,'#ffc697'],[1,'#f27429']])
    disk.addColorStop(at,color);
  const mask=ctx.createLinearGradient(-96,0,96,0);
  for(const [k,t] of [[0,0],[.16,1],[.84,1],[1,0]])mask.addColorStop(k,'rgba(0,0,0,'+t+')');
  circle(ctx,0,184,184,disk);
  for(let i=0;i<140;i++){
    const x=150*random()-75;
    circle(ctx,x,15+x*x/355+random()**2*25,.4+random(),i%5?'#ffcb827a':'#ffedc2');
  }
  ctx.globalCompositeOperation='lighter';
  ctx.scale(1,.28);glow(ctx,0,0,90,'255,142,48',.97);
  ctx.scale(1,1/.28);glow(ctx,0,0,55,'255,168,60',.88);glow(ctx,0,0,24,'255,210,90',1);
  for(let j=0;j<4;j++){
    ctx.rotate(PI/4);ctx.scale(.048,1);glow(ctx,0,0,j%2?46:34,'255,206,117',.8);ctx.scale(1/.048,1);
  }
  circle(ctx,0,0,7.5,'#fffef7');
  ctx.globalCompositeOperation='destination-in';
  ctx.fillStyle=mask;ctx.fillRect(-130,-120,260,240);
  ctx.restore();
}
requestAnimationFrame(dawnPreview);

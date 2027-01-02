// Procedural planet illustrations. Large planets use a spherical coordinate lookup.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const cache = new Map();
  const colors = {
    sun: '#ffac44', mercury: '#c6bcad', venus: '#ffdb9e', earth: '#60cfff',
    mars: '#ff9360', jupiter: '#ffd8af', saturn: '#ffdfa0', uranus: '#93faff', neptune: '#74a4ff'
  };
  const tilt = { earth: -.29, mars: -.34, jupiter: -.11, saturn: -.36, uranus: 1.33, neptune: -.25 };
  function surface(size) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    return canvas.getContext('2d');
  }
  let seed = 824771;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const field = Float32Array.from({length: 256*256}, rand);
  const lerp = (a,b,t) => a+(b-a)*t;
  const clamp = t => Math.max(0, Math.min(1,t));
  const ease = t => t*t*(3-2*t);
  function noise(x,y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = ease(x-i), v = ease(y-j);
    const a = i&255, b = (i+1)&255, c = (j&255)*256, d = ((j+1)&255)*256;
    return lerp(lerp(field[c+a],field[c+b],u),lerp(field[d+a],field[d+b],u),v);
  }
  function terrain(x,y) {
    return noise(x,y)*.5 + noise(x*2.1+7,y*2.1)*.27 + noise(x*4.2,y*4.2)*.15 + noise(x*9,y*9)*.08;
  }

  // Hand-drawn geographic silhouettes on a 2 px per degree longitude/latitude mask.
  function continents() {
    const c = surface(720);
    c.setTransform(2,0,0,-2,360,180);
    c.fillStyle = 'white';
    function land(p) {
      c.beginPath();
      for(let i=0;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
      c.fill();
    }
    land([-17,15,-12,24,-9,31,-6,36,10,37,10,34,21,32,32,31,35,23,43,12,51,12,42,-2,39,-7,40,-15,35,-19,33,-27,27,-34,18,-35,12,-18,13,-7,9,-1,9,4,2,6,-8,5,-15,10]);
    land([43,-13,50,-12,49,-20,45,-26,43,-24]);
    land([-9,36,-9,43,-2,44,-5,49,7,54,9,58,12,54,23,54,28,61,16,65,24,71,34,66,47,69,68,71,85,78,127,70,161,59,122,44,121,31,108,21,106,10,100,14,104,2,94,17,89,22,82,17,77,7,72,19,61,25,54,26,49,30,55,23,57,22,51,15,43,13,35,29,33,37,26,38,29,41,24,41,23,36,18,41,12,45,17,38,15,37,8,44,2,42,0,38]);
    land([5,58,7,62,15,68,25,71,27,68,21,65,17,60,14,56,12,59]);
    land([-6,50,-4,54,-7,58,-2,59,2,52]);
    land([-11,51,-10,55,-6,55,-6,51]);
    land([-24,64,-20,67,-13,66,-15,63]);
    land([-73,78,-45,83,-14,81,-23,70,-41,59,-51,65,-55,74]);
    land([-84,11,-72,12,-60,8,-50,1,-35,-6,-40,-17,-49,-26,-57,-38,-66,-54,-72,-55,-74,-40,-71,-19,-81,-6,-77,5]);
    land([-145,69,-100,73,-67,58,-53,53,-66,45,-79,36,-83,24,-99,24,-88,14,-75,9,-77,6,-107,16,-120,33]);
    land([109,21,111,30,120,41,126,42,130,52,113,56,100,70,130,73,144,71,161,68,175,69,180,65,180,61,163,60,162,56,157,51,154,58,146,59,139,56,136,48,132,43,127,35,122,30,120,22]);
    land([130,32,134,35,140,41,144,44,145,41,140,36,136,33]);
    land([113,-22,118,-19,124,-14,130,-12,139,-16,143,-10,147,-18,153,-27,151,-34,144,-39,136,-34,129,-32,116,-35]);
    land([145,-41,149,-42,147,-44,145,-43]);
    land([166,-46,174,-40,178,-37,175,-42,169,-47]);
    land([95,5,104,0,106,-6,99,-2]);land([105,-6,115,-7,114,-9,106,-8]);
    land([108,1,116,7,119,3,116,-4,110,-3]);land([132,-1,142,-2,149,-6,151,-10,137,-7]);
    land([-168,66,-162,71,-140,70,-130,62,-120,54,-127,48,-140,60,-153,58,-157,55,-160,64]);
    land([-126,69,-115,76,-98,74,-96,68,-88,65,-80,69,-76,74,-68,71,-66,61,-81,58,-89,50,-110,48]);
    land([-180,-72,-161,-77,-130,-74,-92,-73,-67,-64,-58,-76,-29,-73,12,-70,51,-67,111,-66,153,-70,180,-72,180,-90,-180,-90]);
    c.globalCompositeOperation = 'destination-out';
    land([28,43,33,47,40,45,39,42,31,41]);
    land([47,45,51,48,54,39,53,36,49,37]);
    return c.getImageData(0,0,720,360).data;
  }

  function textureRows(id,size,panorama,mask,data,first,limit) {
    const half = size/2;
    for (let j=first; j<limit; j++) for(let i=0; i<size; i++) {
      const x = (i+.5)/half-1, y = (j+.5)/half-1;
      const rr = panorama?0:x*x+y*y;
      if (rr>1) continue;
      const z = Math.sqrt(1-rr), k = 4*(j*size+i);
      const lat = panorama?y*Math.PI*.5:Math.asin(.988*y-.15*z);
      const lon = panorama?x*Math.PI:Math.atan2(x,.988*z+.15*y);
      const u = lon*4+28, v = lat*4+65;
      // Continue the cloud patterns past the first meridian. Overlap
      // their ends before using them to displace the narrower bands.
      const seam=panorama?ease(clamp(1+(lon-Math.PI)/.53)):0;
      const west=u-4*TAU;
      let f=terrain(u,v)-.5, grain=noise(17*u,17*v)-.5;
      if(seam){
        f=lerp(f,terrain(west,v)-.5,seam);
        grain=lerp(grain,noise(17*west,17*v)-.5,seam);
      }
      let r,g,b;
      if (id === 'sun') {
        // Warped granulation, bright magnetic lanes and small sunspot groups.
        const warp=terrain(u*1.6+8,v*1.6)-.5;
        const cloud=terrain(u*2+warp*3,v*2+f*4)-.5;
        const cell=noise(u*29+warp*6,v*29+cloud*5);
        const threads=1-Math.abs(2*noise(u*6+cloud*4,v*6+warp*5)-1);
        const spots=clamp((-.27-f+cloud*.28+grain*.025)*29)*clamp((.55-Math.abs(lat))*8);
        const lane=threads**4*clamp(.24+cloud*2-f);
        const heat=74*f+101*cloud+grain*44+cell*42+lane*67+90*z;
        r=252+12*z+cloud*24-117*spots;
        g=72+heat-108*spots;
        b=6+Math.max(0,heat-34)*.86+lane*33-38*spots;
      } else if (id === 'earth') {
        const a = Math.round((180+18+lon*57.296+f*6+grain*.65)*2)%720;
        const h = Math.round((90+lat*57.296+terrain(u*5,v*5)*2-1+f*3)*2);
        const index = 4*(h*720+a)+3;
        if (mask[index]>120) {
          const desert = clamp(1.4-Math.abs(lat+.39+f*.52)*5);
          const dry = clamp(.19+desert+f*1.8+grain*.3);
          const relief = grain*27+f*42;
          r=49+173*dry+relief; g=103+78*dry+relief; b=65+53*dry+relief;
        } else {
          const shallow = (mask[index-8]+mask[index+8]+mask[index-5760]+mask[index+5760]) > 0;
          r=5; g=60+f*58+(shallow?56:0); b=150+f*68+(shallow?39:0);
        }
        const cloud = terrain(u*1.7+f*3,v*3.1+3*f+Math.sin(u*1.3)*.52);
        const cirrus=terrain(u*4.4+f*6,v*13+11*cloud);
        const cover = clamp(Math.max((cloud-.48)*3.3+grain*.18+(cirrus-.5)*.56, (Math.abs(lat)+.45*f-1.15)*9));
        r=lerp(r,249,cover); g=lerp(g,252,cover); b=lerp(b,255,cover);
        const air = (1-z)**3;
        r+=77*air; g+=140*air; b+=159*air;
      } else if (id === 'mars') {
        const dark = clamp((f+.15*grain+noise(u*.55,v*.65)*.25-.22)*4);
        const canyon = Math.exp(-Math.abs(lat-.13-.05*Math.sin(u*1.9)-.17*f)*58) * clamp(1.3-Math.abs(lon+.15)*2);
        const tone = f*42+grain*32-84*dark-68*canyon;
        const cap = clamp((Math.abs(lat)+f*.28-1.24)*10);
        r=lerp(222+tone,255,cap); g=lerp(116+tone*.7,238,cap); b=lerp(66+tone*.43,221,cap);
      } else if (id === 'mercury') {
        const tone = 163+f*139+grain*51;
        r=tone+8; g=tone; b=tone-8;
      } else if (id === 'venus') {
        let veil=terrain(u*.65+f*2,v*2.3+Math.cos(u*.63)*1.7+f*2);
        if(seam)veil=lerp(veil,terrain(west*.65+f*2,v*2.3+Math.cos(west*.63)*1.7+f*2),seam);
        const tone = (veil-.5)*110+grain*12+f*37;
        r=250+tone*.55; g=210+tone; b=141+tone;
      } else {
        const gas = id==='jupiter', ice = id==='neptune';
        const dx = (lon-.33)/(gas ? .26 : .18), dy=(lat-.37)/(gas ? .13 : .09);
        const eye = Math.sqrt(dx*dx+dy*dy)+f*.28;
        const q = lat+f*(gas ? .089 : .026)+(gas ? .075 : 0)*dx*Math.exp(-eye*eye);
        const band = noise(32,q*9+44)*.65 + noise(93,q*36)*.35;
        let fine=noise(u*.4,q*72+f);
        if(seam)fine=lerp(fine,noise(west*.4,q*72+f),seam);
        const wisps=(fine-.5)*25+grain*8;
        if (gas) {
          const belt = clamp(1.65-Math.abs(Math.abs(q)-.255)*14);
          const rust = clamp((band-.36)*1.22+belt*.59+f*.35);
          const swirl = wisps+Math.sin(eye*23)*clamp(1.9-eye)*9;
          const spot = clamp(10*(1-eye));
          const rim = clamp(1-Math.abs(eye-1)*6);
          r=lerp(253-77*rust,207,spot)+swirl+rim*40;
          g=lerp(235-124*rust,93,spot)+swirl+rim*58;
          b=lerp(205-126*rust,53,spot)+swirl+rim*65;
        } else if (id==='saturn') {
          let streak=noise(q*150,17+lon*.65);
          if(seam)streak=lerp(streak,noise(q*150,17+(lon-TAU)*.65),seam);
          const streaks=(streak-.5)*16;
          const gold=clamp(1.2-3*Math.abs(q));
          const tone = (band-.5)*74+wisps*.56-Math.abs(lat)*27+streaks;
          r=224+tone+28*gold; g=192+tone+24*gold; b=152+tone+9*gold;
        } else if (ice) {
          let haze=noise(u*.7,q*62);
          if(seam)haze=lerp(haze,noise(west*.7,q*62),seam);
          const cloud=clamp((haze+band*.4-1.06)*8)*clamp(.88-Math.abs(q));
          const tone = (band-.5)*85+wisps*.6-53*clamp((1-eye)*4)+cloud*144;
          r=54+tone*.9; g=111+tone; b=225+tone*.6;
        } else {
          const tone = (band-.5)*30+wisps*.28+21*Math.abs(q);
          r=126+tone; g=220+tone; b=228+tone;
        }
      }
      data[k]=r; data[k+1]=g; data[k+2]=b; data[k+3]=255*clamp((1-rr)*half*.5);
    }
  }
  // Flight entry can prepare rows between input tasks. Publish only a
  // complete atlas, using the same pixels as a synchronous planet visit.
  window.saturnBandsJob = () => {
    const size=768,key='saturn-map';
    if(cache.has(key))return null;
    const data=new Uint8ClampedArray(size*size*4);
    let first=0;
    return ()=>{
      if(cache.has(key))return true;
      const limit=Math.min(first+12,size);
      textureRows('saturn',size,true,null,data,first,limit);
      first=limit;
      if(limit<size)return false;
      cache.set(key,new Uint32Array(data.buffer));
      return true;
    };
  };
  function texture(id, size, panorama=false) {
    const c = surface(size), image = c.createImageData(size,size);
    const mask = id === 'earth' ? continents() : null;
    const half = size/2;
    textureRows(id,size,panorama,mask,image.data,0,size);
    if(panorama)return new Uint32Array(image.data.buffer);
    c.putImageData(image,0,0);
    if (id==='mercury') {
      seed=23981;
      c.translate(half,half);
      c.scale(half,half);
      for (let n=0;n<430;n++) {
        const a=rand()*TAU, d=Math.sqrt(rand())*.92, radius=.009+.068*rand()**5;
        c.save();
        c.rotate(a);
        c.translate(d,0);
        c.scale(Math.sqrt(1-d*d),1);
        const g=c.createRadialGradient(0,0,0,0,0,radius);
        g.addColorStop(0,'#2c21182c'); g.addColorStop(.67,'#30292283');
        g.addColorStop(.78,'#fffbe457'); g.addColorStop(1,'#fffbec00');
        c.fillStyle=g; c.fillRect(-radius,-radius,radius*2,radius*2);
        c.restore();
      }
    }
    return c.canvas;
  }

  // Inverse-project every visible surface normal into a cylindrical atlas.
  // Cache the latitude lookup for horizontal drags and auto-rotation.
  window.bodyAtlas = id => {
    const width=768,key=id+'-map';
    if(!cache.has(key))cache.set(key,texture(id,width,true));
    return {w:width,h:width,data:new Uint8Array(cache.get(key).buffer)};
  };
  let basis;
  function globe(id,yaw,pitch){
    const n=384, width=768;
    if(!basis){
      const c=surface(n),img=c.createImageData(n,n);
      basis={c,img,pixels:new Uint32Array(img.data.buffer),lon:new Int16Array(n*n),row:new Int32Array(n*n),alpha:new Uint8Array(n*n)};
    }
    const {c,img,pixels,lon,row,alpha}=basis;
    if(basis.pitch!==pitch){
      const a=.15+pitch, co=Math.cos(a),si=Math.sin(a);
      for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
        const x=(2*i+1)/n-1,y=(2*j+1)/n-1,r=x*x+y*y;
        alpha[k]=255*clamp((1-r)*n*.18);
        if(r>1){row[k]=-1;continue}
        const z=Math.sqrt(1-r);
        lon[k]=Math.floor((.5+Math.atan2(x,co*z+si*y)/TAU)*width);
        row[k]=Math.min(width-1,Math.floor((.5+Math.asin(co*y-si*z)/Math.PI)*width))*width;
      }
      basis.pitch=pitch;
    }
    const map=new Uint32Array(window.bodyAtlas(id).data.buffer),off=(Math.round(yaw*width/TAU)%width+width)%width;
    for(let i=0;i<row.length;i++){
      pixels[i]=row[i]<0?0:map[row[i]+(lon[i]+off)%width];
      img.data[4*i+3]=alpha[i];
    }
    c.putImageData(img,0,0);
    return c.canvas;
  }

  // A reusable Lambert-like shading mask rotates without rotating the planet texture.
  function shade(phase=.56,layer=null) {
    const n=layer?320:512, c=layer||surface(n), image=c.image||=c.createImageData(n,n);
    const horizontal=Math.sqrt(Math.max(0,1-phase*phase));
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const x=(i+.5)*2/n-1, y=(j+.5)*2/n-1;
      const rr=x*x+y*y;
      if(rr>1) continue;
      const z=Math.sqrt(1-rr), k=(j*n+i)*4;
      const dot=horizontal*x+phase*z;
      const lit=clamp(dot+.04)*ease(clamp(5*(dot+.12)));
      const glow=(1-z)**3*clamp(1+x*1.3);
      image.data[k]=2+185*glow; image.data[k+1]=5+211*glow; image.data[k+2]=13+228*glow;
      image.data[k+3]=255*(.935-.935*Math.sqrt(lit)*(.69+.31*z)+.2*glow)*clamp(128*(1-rr));
    }
    c.putImageData(image,0,0);
    return c.canvas;
  }

  function ringTexture() {
    const c=surface(1280);
    c.translate(640,640);
    const g=c.createRadialGradient(0,0,0,0,0,640);
    for(let i=0;i<=640;i++){
      const s=i/640, density=.52*noise(3,i*.41)+.48*noise(6,i*.097);
      const a=s<.52 ? 0 : s<.655 ? .35 : s<.84 ? .99 : s<.87 ? .07 : s<.968 ? .79 : s<.974 ? .13 : s<.984 ? .65 : s<.997 ? 0 : .35;
      const b=151+Math.floor(density*114);
      g.addColorStop(s,'rgba('+b+','+(b-15)+','+(b-44)+','+(a*(.68+density*.37))+')');
    }
    c.beginPath(); c.arc(0,0,640,0,TAU); c.fillStyle=g; c.fill();
    return c.canvas;
  }

  function rings(ctx, radius, front, angle) {
    ctx.save();
    ctx.rotate(tilt.saturn);
    const w=2.31*radius;
    ctx.scale(1,.34);
    ctx.beginPath(); ctx.rect(-w,front?0:-w,2*w,w); ctx.clip();
    if(!cache.has('rings')) cache.set('rings',ringTexture());
    ctx.drawImage(cache.get('rings'),-w,-w,2*w,2*w);
    // The section directly behind the planet lies in shadow.
    ctx.rotate(Math.atan2(Math.sin(angle-tilt.saturn)/.34,Math.cos(angle-tilt.saturn)));
    ctx.beginPath(); ctx.arc(0,0,w*.988,0,TAU); ctx.arc(0,0,w*.52,TAU,0,true); ctx.clip();
    const shadow=ctx.createLinearGradient(0,-radius,0,radius);
    shadow.addColorStop(0,'#03051000'); shadow.addColorStop(.5,'#03051085'); shadow.addColorStop(1,'#03051000');
    ctx.fillStyle=shadow; ctx.fillRect(-w,-radius,w,2*radius);
    ctx.restore();
  }

  // The corona is a separate transparent layer, with radial streamers that
  // fan out from the photosphere, plus thin bundles of looping prominences.
  function corona(size) {
    const c=surface(size), pix=c.createImageData(size,size), data=pix.data;
    const unit=size/4;
    for(let j=0; j<size; j++) for(let i=0; i<size; i++) {
      const x=(i+.5)/unit-2, y=(j+.5)/unit-2, d=Math.sqrt(x*x+y*y)-1;
      if (d<-.005 || d>1) continue;
      const a=Math.atan2(y,x);
      const bend=d*(noise(x*1.3,y*1.3)-.5)*.52;
      const p=Math.cos(a+bend), q=Math.sin(a+bend);
      const streamer=terrain(6*p,6*q);
      const coronaRay=noise(74*p+streamer*3,74*q+d*6);
      const filament=noise(241*p+d*7,241*q+d*11);
      const plume=clamp((streamer-.3)*2.4);
      const reach=.015+.065*plume+.08*coronaRay;
      const near=Math.exp(-d*41);
      const jet=Math.exp(-d/reach)*plume*(.38+filament*.8);
      const far=plume**2*(.15+coronaRay)*Math.exp(-d*3.9);
      const k=4*(j*size+i);
      data[k]=255; data[k+1]=124+76*near+37*jet; data[k+2]=42+72*near+24*jet;
      data[k+3]=(119*near+163*jet+83*far)*ease(clamp((1-d)*4));
    }
    c.putImageData(pix,0,0);
    c.translate(size/2,size/2);
    c.scale(unit,unit);
    for(const [a,w,h] of [[-.72,.19,.23],[.49,.09,.12],[1.94,.12,.16],[3.36,.16,.2],[4.2,.07,.09]]) {
      c.save();
      c.rotate(a);
      for(let j=0;j<13;j++){
        const z=noise(a,j), k=h*(.5+z*.61), span=w*(.62+noise(j,a)*.52);
        c.beginPath();
        c.moveTo(.97,-span*.54);
        c.bezierCurveTo(1+k*.57,-span*(1.5-z*.63),1+k,-span*.29,1+k*.75,span*.07);
        c.bezierCurveTo(1+k*.55,span*.57,1+k*.21,span*.39,.97,span*.66);
        c.strokeStyle=j%3===0?'#ffe79862':'#ff772e36';
        c.lineWidth=.002+z*.004;
        c.stroke();
        c.strokeStyle='#ff6b1e0d'; c.lineWidth=.022; c.stroke();
      }
      c.restore();
    }
    return c.canvas;
  }

  function sunlight(ctx,r) {
    const n=r>52 ? 960 : 256, key='corona'+n;
    if(!cache.has(key)) cache.set(key,corona(n));
    ctx.drawImage(cache.get(key),-2*r,-2*r,4*r,4*r);
    ctx.save();
    ctx.scale(r,r);
    for(const width of [.017,.105]) {
      ctx.save();
      ctx.scale(1,width);
      const beam=ctx.createRadialGradient(0,0,.9,0,0,3.52);
      beam.addColorStop(0,width<.02?'#ffe4ae58':'#ff9a281d');
      beam.addColorStop(.32,width<.02?'#ffbc5816':'#f7821f0a');
      beam.addColorStop(1,'#ffb14700');
      ctx.fillStyle=beam;
      ctx.fillRect(-3.52,-3.52,7.04,7.04);
      ctx.restore();
    }
    ctx.restore();
  }

  function atmosphere(ctx,id,radius) {
    const earth=id==='earth';
    ctx.save();
    ctx.scale(radius,radius);
    ctx.globalCompositeOperation='screen';
    const key=id+'-rim';
    if(!cache.has(key)){
    const layer=surface(448);layer.translate(224,224);layer.scale(200,200);
    const edge=layer.createRadialGradient(0,0,.81,0,0,1.105);
    const tint=earth?'#1787ff':colors[id];
    edge.addColorStop(0,tint+'00');
    edge.addColorStop(.46,tint+(earth?'32':'0a'));
    edge.addColorStop(.6,tint+(earth?'94':'24'));
    edge.addColorStop(.643,earth?'#a4eeffef':tint+'68');
    edge.addColorStop(.675,tint+(earth?'8c':'22'));
    edge.addColorStop(.78,tint+(earth?'30':'08'));
    edge.addColorStop(1,tint+'00');
    layer.fillStyle=edge;
    layer.fillRect(-1.12,-1.12,2.24,2.24);
    const fade=layer.createLinearGradient(-.62,0,.63,0);
    fade.addColorStop(0,'#fff0');fade.addColorStop(.57,'#fff9');fade.addColorStop(1,'#fff');
    layer.globalCompositeOperation='destination-in';layer.fillStyle=fade;
    layer.fillRect(-1.12,-1.12,2.24,2.24);
    cache.set(key,layer.canvas);
    }
    ctx.drawImage(cache.get(key),-1.12,-1.12,2.24,2.24);
    const gloss=ctx.createRadialGradient(.51,0,0,.51,0,.56);
    gloss.addColorStop(0,earth?'#c6ecff58':'#fffbef22');
    gloss.addColorStop(.48,earth?'#65c4ff15':'#fff4ea0a');
    gloss.addColorStop(1,'#fffdef00');
    ctx.fillStyle=gloss;
    ctx.beginPath(); ctx.arc(0,0,1,0,TAU); ctx.fill();
    ctx.restore();
  }

  let phaseShade,lastPhase;
  window.drawBody = function(ctx,id,x,y,radius,lightAngle=0,pose=null,phase=.56,solarView=null) {
    if (!(radius>0) || !Object.hasOwn(colors,id)) return;
    const sun = id==='sun';
    const size = radius>52 ? 512 : radius>24 ? 224 : 96;
    const key = id+size;
    const spin=pose&&radius>37&&!sun&&id!=='mercury';
    const outer=radius*(sun?4.35:1.55);
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.translate(x,y);
    const halo=ctx.createRadialGradient(0,0,radius*.87,0,0,outer);
    const color=colors[id];
    halo.addColorStop(0,color+(sun?'bf':'42'));
    halo.addColorStop(.07,color+(sun?'58':'21'));
    halo.addColorStop(.33,color+(sun?'19':'09'));
    halo.addColorStop(1,color+'00');
    ctx.fillStyle=halo; ctx.fillRect(-outer,-outer,2*outer,2*outer);
    if(sun) sunlight(ctx,radius);
    if(id==='saturn') rings(ctx,radius,false,lightAngle);
    ctx.save();
    ctx.rotate(tilt[id]||0);
    if(!solarView||radius<=33||!solarDisk(solarView,radius)){
      if(!spin&&!cache.has(key))cache.set(key,texture(id,size));
      ctx.drawImage(spin?globe(id,pose.yaw,pose.pitch):cache.get(key),-radius,-radius,2*radius,2*radius);
    }
    ctx.restore();
    if(!sun) {
      if(!cache.has('shade')) cache.set('shade',shade());
      let mask=cache.get('shade');
      if(pose){
        const bin=Math.round(phase*192)/192;
        if(lastPhase!==bin){
          phaseShade||=surface(320);
          shade(bin,phaseShade);lastPhase=bin;
        }
        mask=phaseShade.canvas;
      }
      ctx.save();
      ctx.rotate(lightAngle);
      ctx.drawImage(mask,-radius,-radius,2*radius,2*radius);
      atmosphere(ctx,id,radius);
      ctx.restore();
    }
    if(id==='saturn') rings(ctx,radius,true,lightAngle);
    ctx.restore();
  };
})();

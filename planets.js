// Procedural illustrations, with fixed viewing orientations and a variable sunward limb.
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
    c.globalCompositeOperation = 'destination-out';
    land([28,43,33,47,40,45,39,42,31,41]);
    land([47,45,51,48,54,39,53,36,49,37]);
    return c.getImageData(0,0,720,360).data;
  }

  function texture(id, size) {
    const c = surface(size), image = c.createImageData(size,size), data = image.data;
    const mask = id === 'earth' ? continents() : null;
    const half = size/2;
    for (let j=0; j<size; j++) for(let i=0; i<size; i++) {
      const x = (i+.5)/half-1, y = (j+.5)/half-1;
      const rr = x*x+y*y;
      if (rr>1) continue;
      const z = Math.sqrt(1-rr), k = 4*(j*size+i);
      const lat = Math.asin(.988*y-.15*z), lon = Math.atan2(x,.988*z+.15*y);
      const u = lon*4+28, v = lat*4+65;
      const f = terrain(u,v)-.5, grain = noise(17*u,17*v)-.5;
      let r,g,b;
      if (id === 'sun') {
        const plume = noise(u*3+2*f,v*3+f);
        const heat = 56*f + grain*41 + plume*48 + z*84;
        const spots = clamp((-f-.22)*12) * clamp((.55-Math.abs(lat)) * 7);
        r = 255 - 115*spots; g = 106+heat - 138*spots; b = 2 + heat*1.1 - 90*spots;
      } else if (id === 'earth') {
        const a = Math.round((180+18+lon*57.296+f*6+grain*.65)*2);
        const h = Math.round((90+lat*57.296+terrain(u*5,v*5)*2-1+f*3)*2);
        const index = 4*(h*720+a)+3;
        if (mask[index]>120) {
          const desert = clamp(1.4-Math.abs(lat+.39+f*.52)*5);
          const dry = clamp(.19+desert+f*1.8+grain*.3);
          const relief = grain*27+f*42;
          r=49+173*dry+relief; g=103+78*dry+relief; b=65+53*dry+relief;
        } else {
          const shallow = (mask[index-8]+mask[index+8]+mask[index-5760]+mask[index+5760]) > 0;
          r=10; g=66+f*54+(shallow?56:0); b=143+f*54+(shallow?39:0);
        }
        const cloud = terrain(u*1.7+f*3,v*3.1+3*f+Math.sin(u*1.3)*.52);
        const cover = clamp(Math.max((cloud-.48)*3.1+grain*.18, (Math.abs(lat)+.45*f-1.15)*9));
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
        const veil = terrain(u*.65+f*2,v*2.3+Math.cos(u*.63)*1.7+f*2);
        const tone = (veil-.5)*110+grain*12+f*37;
        r=250+tone*.55; g=210+tone; b=141+tone;
      } else {
        const gas = id==='jupiter', ice = id==='neptune';
        const dx = (lon-.33)/(gas ? .26 : .18), dy=(lat-.37)/(gas ? .13 : .09);
        const eye = Math.sqrt(dx*dx+dy*dy)+f*.28;
        const q = lat+f*(gas ? .089 : .026)+(gas ? .075 : 0)*dx*Math.exp(-eye*eye);
        const band = noise(32,q*9+44)*.65 + noise(93,q*36)*.35;
        const wisps = (noise(u*.4,q*72+f)-.5)*25+grain*8;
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
          const tone = (band-.5)*61+wisps*.63-Math.abs(lat)*21;
          r=240+tone; g=210+tone; b=148+tone;
        } else if (ice) {
          const cloud = clamp((noise(u*.7,q*62)+band*.4-1.06)*8)*clamp(.88-Math.abs(q));
          const tone = (band-.5)*85+wisps*.6-53*clamp((1-eye)*4)+cloud*144;
          r=54+tone*.9; g=111+tone; b=225+tone*.6;
        } else {
          const tone = (band-.5)*30+wisps*.28+21*Math.abs(q);
          r=126+tone; g=220+tone; b=228+tone;
        }
      }
      data[k]=r; data[k+1]=g; data[k+2]=b; data[k+3]=255*clamp((1-rr)*half*.5);
    }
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

  // A reusable Lambert-like shading mask rotates without rotating the planet texture.
  function shade() {
    const n=256, c=surface(n), image=c.createImageData(n,n);
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const x=(i+.5)/128-1, y=(j+.5)/128-1;
      const rr=x*x+y*y;
      if(rr>1) continue;
      const z=Math.sqrt(1-rr), k=(j*n+i)*4;
      const lit=clamp(.83*x+.56*z);
      const glow=Math.pow(1-z,4)*clamp(1+x*1.6);
      image.data[k]=5+185*glow; image.data[k+1]=10+211*glow; image.data[k+2]=24+228*glow;
      image.data[k+3]=255*(.85-.85*Math.sqrt(lit)*(.75+.25*z)+.25*glow)*clamp(64*(1-rr));
    }
    c.putImageData(image,0,0);
    return c.canvas;
  }

  function ringTexture() {
    const c=surface(512);
    c.translate(256,256);
    const g=c.createRadialGradient(0,0,0,0,0,256);
    for(let i=0;i<=240;i++){
      const s=i/240, density=noise(3,i*.4);
      const a=s<.52 ? 0 : s<.655 ? .14 : s<.84 ? .89 : s<.87 ? .04 : s<.982 ? .65 : s<.99 ? .1 : 0;
      const b=170+Math.floor(density*79);
      g.addColorStop(s,'rgba('+b+','+(b-18)+','+(b-52)+','+(a*(.69+density*.31))+')');
    }
    c.fillStyle=g; c.fillRect(-256,-256,512,512);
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

  window.drawBody = function(ctx,id,x,y,radius,lightAngle=0) {
    if (!(radius>0) || !Object.hasOwn(colors,id)) return;
    const sun = id==='sun';
    const size = radius>24 ? 224 : 96;
    const key = id+size;
    if (!cache.has(key)) cache.set(key,texture(id,size));
    const outer=radius*(sun?4.35:1.55);
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.translate(x,y);
    const halo=ctx.createRadialGradient(0,0,radius*.87,0,0,outer);
    const color=colors[id];
    halo.addColorStop(0,color+(sun?'fc':'65'));
    halo.addColorStop(.07,color+(sun?'99':'36'));
    halo.addColorStop(.33,color+(sun?'36':'0d'));
    halo.addColorStop(1,color+'00');
    ctx.fillStyle=halo; ctx.fillRect(-outer,-outer,2*outer,2*outer);
    if(id==='saturn') rings(ctx,radius,false,lightAngle);
    ctx.save();
    ctx.rotate(tilt[id]||0);
    ctx.drawImage(cache.get(key),-radius,-radius,2*radius,2*radius);
    ctx.restore();
    if(!sun) {
      if(!cache.has('shade')) cache.set('shade',shade());
      ctx.save();
      ctx.rotate(lightAngle);
      ctx.drawImage(cache.get('shade'),-radius,-radius,2*radius,2*radius);
      ctx.restore();
    }
    if(id==='saturn') rings(ctx,radius,true,lightAngle);
    ctx.restore();
  };
})();

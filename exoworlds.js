// Fictional worlds and an illustrated photosphere for the Andromeda fly-through.
// No texture assets, catalog IDs or stellar measurements are inferred here.
(() => {
  'use strict';
  const {abs, floor, max, min, sin, cos, sqrt, exp, PI, imul} = Math;
  const TAU = 2 * PI, clamp = v => max(0, min(1, v));
  const mix = (a, b, w) => a + w * (b - a);
  const smooth = t => t * t * (3 - 2 * t);
  const ramp = (a, b, x) => smooth(clamp((x - a) / (b - a)));
  function hash(seed) {
    let h = imul(seed ^ (seed >>> 16), 0x7feb352d);
    h = imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Wrap the first lattice coordinate at each octave for a seamless meridian.
  let lattice;
  function noise(x, y, period = 256) {
    const i = floor(x), j = floor(y), u = smooth(x-i), v = smooth(y-j);
    const l = i & (period-1), r = (i+1) & (period-1);
    const t = (j & 255) << 8, b = ((j+1) & 255) << 8;
    return mix(mix(lattice[t+l],lattice[t+r],u),mix(lattice[b+l],lattice[b+r],u),v);
  }
  const byte = n => max(0, min(255, n)) | 0;
  // The high byte encodes water coverage or emissive heat. Zero means uncached.
  const pack = (r,g,b,mask=0) => ((1+254*clamp(mask))<<24) | (byte(r)<<16) | (byte(g)<<8) | byte(b);
  const air = {
    rocky:[255,175,106], ocean:[76,190,255], gas:[200,160,255],
    ringed:[138,220,254], ice:[142,248,251], lava:[255,90,35]
  };

  function material(seed,type) {
    const a=hash(seed+1)*32, b=hash(seed+2)*193, tint=hash(seed+3)-.5;
    const eyeX=.5+.18*(hash(seed+4)-.5), eyeY=.49+.3*(hash(seed+5)-.5);
    const gas=type==='gas', bands=gas||type==='ringed';
    return (u,v) => {
      // Broad warping bends the finer weather systems and geological strata.
      const x=u*8+a, y=v*4+b;
      const p=noise(x*.5,y*.67,4)-.5, q=noise(x+4.3,y+9.1,8)-.5;
      const s=x+.72*q+.87*p, t=y-.58*p+.43*q;
      const f=noise(s*2,t*2,16)-.5, g=noise(s*4+f,t*4,32)-.5;
      const h=noise(s*16,t*16+g,128)-.5, grit=noise(x*32,y*32)-.5;
      const relief=.46*p+.32*q+.24*f+.14*g+.08*h+.044*grit;
      const pole=abs(v*2-1);
      if (bands) {
        const dx=(u-eyeX)*21, dy=(v-eyeY)*30, d=sqrt(dx*dx+dy*dy);
        const swirl=clamp(1.28-d*.64);
        const belt=v*24+b+.79*relief+.24*f+.094*g+.55*swirl*dx;
        const jet=noise(44,belt)*.7+noise(13,belt*3)*.3;
        const cloud=noise(s+f,belt*8+f*1.4+g,8)-.5;
        const curl=swirl*sin(16*d+4*f+dx*3);
        const eye=1-ramp(.28,.94,d+f*.36);
        const high=ramp(.28,.81,jet+cloud*.17+.09*curl);
        const veil=clamp(.32+2.7*relief+cloud*1.5-pole*.6);
        const detail=cloud*40+curl*25+grit*9+g*16+veil*25;
        if (gas) {
          const wine=1-ramp(.09,.37,abs(v-.53+q*.07));
          return pack(66+142*high+wine*34+detail+eye*105,
            44+120*high+wine*19+detail+eye*42+tint*27,
            122+91*high-wine*42+detail-eye*60-tint*40);
        }
        return pack(43+153*high+detail+eye*65+tint*44,
          95+122*high+detail+eye*39,146+78*high+detail+eye*13-tint*38);
      }
      if (type==='ocean') {
        const shoal=ramp(.054,.177,relief), land=ramp(.16,.18,relief);
        const sky=noise(x+q,y*2+2*f,8)*.6+noise(s*4+g,y*15+f*5,32)*.4;
        const cloud=ramp(.49,.79,sky+h*.23+grit*.09);
        const vapor=max(cloud,ramp(.7,.86,pole+.39*relief));
        const dust=38*g+34*h+23*grit;
        return pack(mix(mix(7+shoal*14,143+dust,land),237,vapor),
          mix(mix(49+shoal*128,136+dust,land),252,vapor),
          mix(mix(116+shoal*83,79+dust,land),255,vapor),(1-vapor)*(1-land));
      }
      if (type==='ice') {
        const fracture=abs(f+.11*g+.045*h)+.012*grit;
        const fault=ramp(.083,0,fracture)+.48*ramp(.05,0,abs(q+.12*h));
        const frost=ramp(-.16,.18,relief+pole*.14);
        const snow=grit*19+h*32+g*22-102*fault;
        return pack(104+127*frost+snow,184+64*frost+snow*.82,
          214+39*frost+snow*.42+tint*17);
      }
      if (type==='lava') {
        const crack=abs(f+.18*g+.075*h+.04*grit);
        const flow=ramp(.123,0,crack)*ramp(-.22,.18,q+.3*g);
        const lake=ramp(.138,.258,relief);
        const heat=clamp(max(flow,lake)+.29*ramp(.045,0,abs(g+.1*grit)));
        const ash=39+92*relief+31*h+19*grit;
        return pack(ash*1.37+39*heat,ash*.91,ash*.96,heat);
      }
      const ridge=abs(q+.32*g+.11*h);
      const strata=sin(119*relief+3*g)*13+grit*45+h*62;
      const rust=ramp(-.16,.155,relief);
      const mineral=ramp(.088,0,ridge)*(.7+.5*f);
      return pack(91+140*rust+strata-56*mineral,
        77+90*rust+strata*.86+18*mineral+tint*42,
        76+41*rust+strata*.74+43*mineral+tint*39);
    };
  }

  // Only texels seen by the camera are generated. Keep both texture and frame
  // storage bounded, even after visiting many different stars in one session.
  const cache=new Map();
  let bytes=0;
  function sprite(key,side,width=0) {
    let sprite=cache.get(key);
    if (sprite) cache.delete(key);
    else {
      if (!lattice) lattice=Float32Array.from({length:65536},(_,i)=>hash(i+1));
      const cost=side*side*8+width*width*2;
      while (cache.size && (bytes+cost>12*1024*1024 || cache.size>=36)) {
        const first=cache.keys().next().value;
        bytes-=cache.get(first).cost;
        cache.delete(first);
      }
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=side;
      const ctx=canvas.getContext('2d');
      sprite={canvas,ctx,cost,frame:ctx.createImageData(side,side),
        map:width?new Uint32Array(width*width/2):null};
      bytes+=cost;
    }
    cache.set(key,sprite);
    return sprite;
  }

  // Optical depth in the equatorial plane. Gaps are transparent all the way
  // through the image, including the view of the globe through the near arc.
  function density(r) {
    if (r<1.19||r>=2.29) return 0;
    const grit=.79+.17*noise(r*154,73)+.09*sin(r*316);
    if (r<1.46) return ramp(1.19,1.46,r)*.56*grit;
    if (r<1.84) return (.88+.12*sin(32*r))*grit;
    if (r<1.93) return .06*grit;
    if (r<2.17) return (.67+.15*sin(48*r))*grit;
    if (r<2.21) return .015;
    return .44*ramp(2.29,2.215,r)*grit;
  }

  function renderWorld(obj,seed,type,r,light,yaw,pitch) {
    const {frame,map}=obj, data=frame.data, size=frame.width, half=size/2;
    const ringed=type==='ringed', water=type==='ocean', lava=type==='lava';
    const w=4*r, h=w/2, shader=obj.shader ||= material(seed,type);
    const lt=.83*cos(light), lv=.83*sin(light), lz=.558;
    const angle=pitch+.16+(ringed?.23:0)+.18*(hash(seed+8)-.5);
    const si=sin(angle), co=cos(angle), sunElevation=lv*co-lz*si;
    const opening=abs(si)<.009?(si<0?-.009:.009):si;
    const tint=air[type], depth=type==='rocky'?.36:lava?.68:1;
    const spin=.5+yaw/TAU, glint=1/sqrt(2+2*lz);
    data.fill(0);
    for (let j=0;j<size;j++) {
      const y=(j+.5-half)/r, yy=y*y, ry=y/opening, rz=ry*co;
      const ringRow=ringed&&abs(ry)<2.29;
      const limit=r*sqrt(max(0,1.18-yy,ringRow?5.245-ry*ry:0));
      for (let i=floor(half-limit);i<half+limit;i++) {
        const x=(i+.5-half)/r, rr=x*x+yy, k=4*(j*size+i);
        let red=0, green=0, blue=0, alpha=0;
        if (rr<1.18) {
          const z=sqrt(max(0,1-rr)), sun=x*lt+y*lv+z*lz;
          const day=ramp(-.13,.65,sun);
          if (rr<1) {
            const u=spin+Math.atan2(x,co*z+si*y)/TAU;
            const v=.5+Math.asin(max(-1,min(1,co*y-si*z)))/PI;
            const col=floor((u-floor(u))*w), row=min(h-1,floor(v*h));
            const idx=row*w+col;
            const tex=map[idx] || (map[idx]=shader((col+.5)/w,(row+.5)/h));
            let direct=sqrt(clamp(sun+.054))*ramp(-.09,.12,sun);
            if (ringed&&sun>0&&abs(sunElevation)>.001) {
              const hit=(si*z-co*y)/sunElevation;
              if (hit>0&&hit<2.3) direct*=1-.73*density(sqrt(1+hit*(2*sun+hit)));
            }
            const edge=1-z, airLight=depth*edge*edge*(.09+.69*day);
            const diffuse=.053+direct*(.76+.27*z);
            red=((tex>>>16)&255)*diffuse+tint[0]*airLight+2;
            green=((tex>>>8)&255)*diffuse+tint[1]*airLight+4;
            blue=(tex&255)*diffuse+tint[2]*airLight+10;
            const mask=((tex>>>24)-1)/254;
            if (water) {
              const highlight=clamp((sun+z)*glint);
              const shine=mask*(98*highlight**42+98*highlight**240);
              red+=shine;green+=shine;blue+=shine;
            }
            if (lava) {
              red+=335*mask;green+=161*mask*mask;blue+=39*mask**4;
            }
            alpha=clamp((1-rr)*r*.5+.14);
          }
          if (rr>.91) {
            const glow=depth*(.07+.58*day)*exp(-abs(1-rr)*34);
            const a=alpha+glow*(1-alpha);
            if (a>0) {
              red=(red*alpha+tint[0]*glow*(1-alpha))/a;
              green=(green*alpha+tint[1]*glow*(1-alpha))/a;
              blue=(blue*alpha+tint[2]*glow*(1-alpha))/a;
              alpha=a;
            }
          }
        }
        if (ringRow&&(rz>=0||alpha<1)) {
          const d2=x*x+ry*ry, radial=sqrt(d2);
          const opacity=density(radial);
          if (opacity>0) {
            const along=min(0,x*lt+y*lv+rz*lz);
            const shadow=ramp(.88,1.1,d2-along*along);
            const lum=(.17+.83*shadow)*(.84+.19*noise(radial*44,23));
            const a=opacity*(rz<0?1-alpha:1), out=alpha+a*(1-alpha);
            const f=rz<0?a/(alpha+a):a/out;
            red=mix(red,lum*245,f);
            green=mix(green,lum*(209+18*(radial-1)),f);
            blue=mix(blue,lum*(161+49*(radial-1)),f);
            alpha=rz<0?alpha+a:out;
          }
        }
        data[k]=red;data[k+1]=green;data[k+2]=blue;data[k+3]=255*alpha;
      }
    }
    obj.ctx.putImageData(frame,0,0);
  }

  function resolution(radius) {
    return radius<=9?12:radius<=19?24:radius<=38?48:radius<=80?96:184;
  }
  window.drawExoworld=function(ctx,seed,type,x,y,radius,lightAngle=0,yaw=0,pitch=0) {
    if (!(radius>0)||!Object.hasOwn(air,type)) return;
    const r=resolution(radius), side=2*Math.ceil(r*(type==='ringed'?2.32:1.1));
    const obj=sprite(type+':'+seed+':'+r,side,4*r);
    const tilt=(hash(seed+9)<.5?-1:1)*(.18+.29*hash(seed+10));
    if (obj.light!==lightAngle||obj.yaw!==yaw||obj.pitch!==pitch) {
      renderWorld(obj,seed,type,r,lightAngle-tilt,yaw,pitch);
      obj.light=lightAngle;obj.yaw=yaw;obj.pitch=pitch;
    }
    const w=side*radius/r;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.translate(x,y);
    ctx.rotate(tilt);
    ctx.drawImage(obj.canvas,-w/2,-w/2,w,w);
    ctx.restore();
  };

  // An artistic B-V ramp. The display palette deliberately keeps visible
  // contrast in the photosphere even for a hot blue-white star.
  function starColor(bv) {
    const stops=[[-.35,112,170,255],[.22,193,224,255],[.52,255,244,203],
      [.89,255,181,82],[1.48,255,107,48],[2.3,255,70,38]];
    const v=Number.isFinite(bv)?bv:.6;
    let i=1;
    while (i<stops.length-1&&v>stops[i][0]) i++;
    const a=stops[i-1], b=stops[i], t=clamp((v-a[0])/(b[0]-a[0]));
    return [1,2,3].map(j=>Math.round(mix(a[j],b[j],t)));
  }

  function renderStar(obj,seed,color,r) {
    const {frame}=obj, data=frame.data, size=frame.width, half=size/2;
    const a=hash(seed+17)*63, b=hash(seed+18)*87;
    for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
      const x=(i+.5-half)/r, y=(j+.5-half)/r, rr=x*x+y*y;
      if (rr>2.72) continue;
      const d=sqrt(rr), k=4*(j*size+i);
      let light,white,alpha;
      if (d<=1) {
        const z=sqrt(1-rr), u=x*(1.4-.4*z)*5+a, v=y*(1.4-.4*z)*5+b;
        const f=noise(u,v)-.5, g=noise(3*u+f,3*v-f)-.5;
        const tu=12*u+3*f+2*g, tv=12*v-4*f+3*g;
        const grain=noise(tu*2,tv*2)-.5;
        const cell=noise(tu+g,tv+f);
        const line=1-abs(noise(u*5+g,v*5+f)*2-1);
        const spot=ramp(-.27,-.46,f+.34*g+.08*grain)*ramp(.79,.2,abs(y-.22*x));
        const heat=.25*f+.32*g+.18*grain+.32*cell+.19*line**5;
        light=.67+.34*z+heat-.76*spot;
        white=max(0,(z*.29+heat-.21)*120);
        alpha=1;
      } else {
        // Curved radial streamers, rooted in larger magnetic regions.
        const h=d-1, u=x/d, v=y/d;
        const fan=noise(a+u*5,b+v*5);
        const curl=h*(fan-.5)*.78;
        const px=u-v*curl, py=v+u*curl;
        const streamer=noise(px*31+a,py*31+b);
        const filament=noise(px*119+b+h*2,py*119+a-h*2);
        const jet=fan*fan*(.33+streamer)*(.5+.82*filament);
        alpha=(.83*exp(-h*50)+jet*exp(-h*(11-6*streamer)))*ramp(.65,.35,h);
        light=1.06;white=36*exp(-h*24);
      }
      data[k]=light*color[0]+white;
      data[k+1]=light*color[1]+white;
      data[k+2]=light*color[2]+white;
      data[k+3]=255*alpha;
    }
    obj.ctx.putImageData(frame,0,0);
  }

  window.drawExostar=function(ctx,seed,colorIndex,x,y,radius) {
    if (!(radius>0)) return;
    const color=starColor(colorIndex), r=resolution(radius), side=2*Math.ceil(r*1.66);
    const obj=sprite('star:'+seed+':'+color+':'+r,side);
    if (!obj.ready) {
      renderStar(obj,seed,color,r);
      obj.ready=true;
    }
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.translate(x,y);
    const w=side*radius/r, outer=4.1*radius;
    const halo=ctx.createRadialGradient(0,0,.9*radius,0,0,outer);
    for (const [p,a] of [[0,.57],[.055,.29],[.19,.11],[.48,.039],[1,0]]) {
      halo.addColorStop(p,'rgba('+color+','+a+')');
    }
    ctx.fillStyle=halo;
    ctx.fillRect(-outer,-outer,2*outer,2*outer);
    ctx.drawImage(obj.canvas,-w/2,-w/2,w,w);
    ctx.restore();
  };
})();

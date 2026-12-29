// Illustrated planets and stellar photospheres. The same material system
// serves both catalog-derived orbits and fictional planetary systems.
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
  // High byte = rock height, water coverage or emissive heat. Zero means uncached.
  const pack = (r,g,b,mask=0) => ((1+254*clamp(mask))<<24) | (byte(r)<<16) | (byte(g)<<8) | byte(b);
  const air = {
    rocky:[255,175,106], basalt:[114,185,235], ocean:[76,190,255], gas:[200,160,255],
    ringed:[138,220,254], ice:[142,248,251], lava:[255,90,35]
  };

  // Scatter impacts in latitude bands. Shorter parallels need fewer cells
  // for the bowls to project as circles. Jitter each row and keep a margin
  // around the full rim so adjacent cells and the seam agree at the edges.
  function impactLayer(seed,count,coverage) {
    const rows=Array.from({length:count},(_,j)=>{
      const n=max(1,Math.round(2*count*sin(PI*(j+.5)/count)));
      const key=seed+imul(j+1,15485863),offset=hash(key);
      const cells=new Float32Array(4*n);
      for(let i=0;i<n;i++){
        const k=key+i*31;
        if(hash(k+1)>coverage)continue;
        const r=.09+.174*hash(k+2)**2;
        cells[4*i]=1/r;
        cells[4*i+1]=.5+(hash(k+3)-.5)*(.97-2.78*r);
        cells[4*i+2]=.5+(hash(k+4)-.5)*(.97-2.78*r);
        cells[4*i+3]=(.47+.53*hash(k+5))*sqrt(r*24/count);
      }
      return {n,offset,cells};
    });
    return (u,v)=>{
      const y=v*count,j=min(count-1,floor(y));
      const {cells,n,offset}=rows[j],x=u*n+offset,i=floor(x),k=4*(i===n?0:i);
      const scale=cells[k];
      if(!scale)return 0;
      const dx=(x-i-cells[k+1])*scale,dy=(y-j-cells[k+2])*scale,d2=dx*dx+dy*dy;
      if(d2>1.9)return 0;
      const d=sqrt(d2),lip=ramp(.72,.97,d)*ramp(1.36,.97,d);
      const bowl=ramp(.9,.45,d),peak=ramp(.24,0,d);
      return cells[k+3]*(.32*lip-.78*bowl+.19*peak);
    };
  }
  function material(seed,type) {
    const a=hash(seed+1)*32, b=hash(seed+2)*193, tint=hash(seed+3)-.5;
    const eyeX=.5+.18*(hash(seed+4)-.5), eyeY=.49+.3*(hash(seed+5)-.5);
    const gas=type==='gas', bands=gas||type==='ringed';
    const stone=type==='rocky'||type==='basalt';
    const density=type==='rocky'?.98:.56;
    const impacts=stone&&[impactLayer(seed,8,density*.47),impactLayer(seed+97,21,density*.69),
      impactLayer(seed+193,55,density)];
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
      const shard=noise(64*s+4*g,63*t+2*h)-.5;
      const grain=noise(128*x+2*h,128*y+3*shard)-.5;
      const scar=impacts[0](u,v)+impacts[1](u,v)+impacts[2](u,v);
      const strata=sin(106*relief+3*g+.38*shard)*11+grit*24+h*43+shard*17+grain*16;
      const rust=ramp(-.16,.155,relief);
      const mineral=ramp(.088,0,ridge)*(.7+.5*f);
      const height=.44+.32*relief+.09*g+.043*h+.015*grit+.007*shard+.008*grain+.67*scar;
      if(type==='basalt'){
        const plateau=ramp(-.067,.02,relief+.18*g+.014*shard);
        const bed=ramp(.13,.0,abs(p-f*.42-.08*h))*plateau;
        const fleck=grit*11+g*13+h*23+shard*10+grain*9+scar*37;
        const silver=plateau*(106+strata)-bed*49;
        return pack(46+silver*1.22+fleck+mineral*40,
          52+silver*.96+fleck+mineral*18,65+silver*.63+fleck+18*(1-rust),
          height+.091*plateau-.041*bed);
      }
      return pack(97+144*rust+strata-51*mineral+41*scar,
        74+88*rust+strata*.86+12*mineral+tint*42+33*scar,
        59+39*rust+strata*.74+36*mineral+tint*39+26*scar,height+.028*mineral);
    };
  }

  // Only texels seen by the camera are generated. Keep both texture and frame
  // storage bounded, even after visiting many different stars in one session.
  const cache=new Map();
  let bytes=0;
  function sprite(key,side,width=0,ArrayType=Uint32Array) {
    let sprite=cache.get(key);
    if (sprite) cache.delete(key);
    else {
      if (!lattice) lattice=Float32Array.from({length:65536},(_,i)=>hash(i+1));
      const cost=side*side*8+width*width*ArrayType.BYTES_PER_ELEMENT/2;
      while (cache.size && (bytes+cost>12*1024*1024 || cache.size>=36)) {
        const first=cache.keys().next().value;
        bytes-=cache.get(first).cost;
        cache.delete(first);
      }
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=side;
      const ctx=canvas.getContext('2d');
      sprite={canvas,ctx,cost,frame:ctx.createImageData(side,side),
        map:width?new ArrayType(width*width/2):null};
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

  const bilinear=(a,b,c,d,x,y)=>mix(mix(a,b,x),mix(c,d,x),y);
  function renderWorld(obj,seed,type,r,{light,opening:si,spin:longitude}) {
    const {frame,map}=obj, data=frame.data, size=frame.width, half=size/2;
    const ringed=type==='ringed', water=type==='ocean', lava=type==='lava';
    const stone=type==='rocky'||type==='basalt';
    const w=obj.width, h=w/2, shader=obj.shader ||= material(seed,type);
    const fetch=(x,y)=>{
      const i=y*w+x;
      return map[i]||(map[i]=shader((x+.5)/w,(y+.5)/h));
    };
    const [lt,lv,lz]=light;
    const co=sqrt(max(0,1-si*si)), sunElevation=lv*co-lz*si;
    const alongPrime=lv*si+lz*co;
    const opening=abs(si)<.009?(si<0?-.009:.009):si;
    const tint=air[type], depth=type==='rocky'||type==='basalt'?.36:lava?.68:1;
    const spin=.5+longitude/TAU, glint=1/sqrt(max(.0001,2+2*lz));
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
            const prime=co*z+si*y,south=co*y-si*z;
            const u=spin+Math.atan2(x,prime)/TAU;
            const v=.5+Math.asin(max(-1,min(1,south)))/PI;
            const tx=(u-floor(u))*w-.5,ty=max(0,min(h-1,v*h-.5));
            const col=floor(tx),row=floor(ty),fx=tx-col,fy=ty-row;
            const l=col<0?w-1:col,m=l===w-1?0:l+1,b=min(h-1,row+1);
            const A=fetch(l,row),B=fetch(m,row),C=fetch(l,b),D=fetch(m,b);
            let incidence=sun;
            if(stone&&r>=48&&sun>-.1){
              // Bilinear central differences in the surface tangent plane.
              // The shorter east-west arc needs a latitude correction.
              const west=l===0?w-1:l-1,east=m===w-1?0:m+1;
              const top=max(0,row-1),bottom=min(h-1,b+1);
              const a0=A>>>24,a1=B>>>24,a2=C>>>24,a3=D>>>24;
              const dx=bilinear(a1-(fetch(west,row)>>>24),(fetch(east,row)>>>24)-a0,
                a3-(fetch(west,b)>>>24),(fetch(east,b)>>>24)-a2,fx,fy);
              const dy=bilinear(a2-(fetch(l,top)>>>24),a3-(fetch(m,top)>>>24),
                (fetch(l,bottom)>>>24)-a0,(fetch(m,bottom)>>>24)-a1,fx,fy);
              const cosLat=sqrt(max(.018,1-south*south)),scale=.018*w/(2*TAU*254);
              const eastSlope=dx*scale/cosLat,southSlope=dy*scale;
              const delta=(eastSlope*(prime*lt-x*alongPrime)+southSlope*(sunElevation-south*sun))/cosLat;
              incidence=(sun-delta)/sqrt(1+eastSlope*eastSlope+southSlope*southSlope);
            }
            let direct=sqrt(clamp(incidence+.054))*ramp(-.09,.12,sun);
            if (ringed&&sun>0&&abs(sunElevation)>.001) {
              const hit=(si*z-co*y)/sunElevation;
              if (hit>0&&hit<2.3) direct*=1-.73*density(sqrt(1+hit*(2*sun+hit)));
            }
            const edge=1-z, airLight=depth*edge*edge*(.09+.69*day);
            const diffuse=.053+direct*(.76+.27*z);
            red=bilinear(A>>>16&255,B>>>16&255,C>>>16&255,D>>>16&255,fx,fy)*diffuse+tint[0]*airLight+2;
            green=bilinear(A>>>8&255,B>>>8&255,C>>>8&255,D>>>8&255,fx,fy)*diffuse+tint[1]*airLight+4;
            blue=bilinear(A&255,B&255,C&255,D&255,fx,fy)*diffuse+tint[2]*airLight+10;
            const mask=(bilinear(A>>>24,B>>>24,C>>>24,D>>>24,fx,fy)-1)/254;
            if (water) {
              const highlight=clamp((sun+z)*glint);
              const shine=day*mask*(98*highlight**42+98*highlight**240);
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
  window.drawExoworld=function(ctx,seed,type,x,y,radius,pose,settled=false) {
    if (!(radius>0)||!Object.hasOwn(air,type)) return;
    const fine=settled&&radius>122&&type!=='ringed';
    const r=fine?(radius>226?320:232):resolution(radius), side=2*Math.ceil(r*(type==='ringed'?2.32:1.1));
    // Reserve room for the 184 px interactive radius alongside the
    // largest settled frame within the same 12 MiB pixel budget.
    const width=fine?min(1728,6*r):4*r;
    const obj=sprite(type+':'+seed+':'+r,side,width);
    obj.width=width;
    const frame=[...pose.light,pose.opening,pose.spin];
    if(!obj.frameKey||frame.some((n,i)=>abs(n-obj.frameKey[i])>1e-5)) {
      renderWorld(obj,seed,type,r,pose);
      obj.frameKey=frame;
    }
    const w=side*radius/r;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    ctx.translate(x,y);
    ctx.rotate(pose.tilt);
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

  // Evaluate a noise volume in the star's own frame. Neighboring directions
  // agree across the longitude seam and converge at each pole.
  function volume(x,y,z) {
    const i=floor(z), u=x+37*i, v=y+23*i;
    return mix(noise(u,v),noise(u+37,v+23),smooth(z-i));
  }
  function photosphere(seed,width) {
    const a=hash(seed+17)*63, b=hash(seed+18)*87, c=hash(seed+19)*173;
    const step=TAU/width, half=width/2;
    // Cache coordinates as well as heat. Only generate the visible hemisphere.
    const lon=Array.from({length:width},(_,i)=>(i+.5)*step-PI);
    const lat=Array.from({length:half},(_,i)=>(i+.5)*step-PI/2);
    const sx=lon.map(sin), sz=lon.map(cos), sy=lat.map(sin), r=lat.map(cos);
    return (col,row)=>{
      const x=sx[col]*r[row], y=sy[row], z=sz[col]*r[row];
      const f=volume(x*2+a,y*2+b,z*2+c)-.5;
      const g=volume(y*4.7+b,z*4.7+c,x*4.7+a)-.5;
      const u=x+g*.065+f*.17, v=y+f*.12-g*.08, w=z+g*.13-f*.09;
      const cell=volume(u*10+a,v*10+b,w*10+c)-.5;
      const veil=volume(u*23+c+cell*.9,v*23+a+g,w*23+b)-.5;
      const line=volume(v*47+g*3,w*47+veil,u*47+cell)-.5;
      const grain=volume(u*117+veil*2,v*117+cell,w*117+line*2)-.5;
      const thread=ramp(.095,0,abs(veil+.34*line+.21*grain));
      const heat=.46+f*.76+g*.48+cell*.42+veil*.32+line*.29+grain*.33+.14*thread;
      return 1+floor(254*clamp(heat));
    };
  }

  function renderStar(obj,seed,color,r,view) {
    const {frame,map}=obj, data=frame.data, size=frame.width, half=size/2;
    const {right:X,up:Y,back:Z}=view;
    const width=r*6, height=width/2;
    const pale=ramp(105,214,color[1]);
    const texel=obj.shader ||= photosphere(seed,width);
    const heat=(i,j)=>{
      const index=j*width+i;
      return map[index] || (map[index]=texel(i,j));
    };
    // Linear filtering keeps fine granulation attached to the sphere in motion.
    const sample=(a,b,c)=>{
      const s=width*(.5+Math.atan2(a,c)/TAU)-.5;
      const t=max(0,min(height-1,height*(.5+Math.asin(max(-1,min(1,b)))/PI)-.5));
      const u=floor(s), v=floor(t), n=min(v+1,height-1);
      const l=u<0?width-1:u, h=u+1===width?0:u+1;
      return mix(mix(heat(l,v),heat(h,v),s-u),mix(heat(l,n),heat(h,n),s-u),t-v)/255;
    };
    const rim=obj.rim ||= new Float32Array(8*r);
    for(let i=0;i<rim.length;i++) {
      const angle=TAU*i/rim.length-PI, x=cos(angle), y=sin(angle);
      const a=x*X[0]-y*Y[0],b=x*X[1]-y*Y[1],c=x*X[2]-y*Y[2];
      rim[i]=.6*sample(a,b,c)+.4*volume(7*a,7*b,7*c);
    }
    for(let j=0;j<size;j++) {
      const y=(j+.5-half)/r;
      const edge=r*sqrt(max(0,2.72-y*y));
      for(let i=floor(half-edge);i<half+edge;i++) {
        const x=(i+.5-half)/r, rr=x*x+y*y, k=4*(j*size+i);
        let light,white,alpha;
        if(rr<=1) {
          const z=sqrt(1-rr);
          const heat=sample(x*X[0]-y*Y[0]+z*Z[0],x*X[1]-y*Y[1]+z*Z[1],x*X[2]-y*Y[2]+z*Z[2]);
          const limb=.55+.45*sqrt(z);
          light=(.61+.98*heat)*limb*(1-.18*pale);
          white=(12+184*heat*heat)*limb*(1-.52*pale);
          alpha=1;
        } else {
          const h=sqrt(rr)-1;
          const angle=(.5+Math.atan2(y,x)/TAU)*rim.length;
          const l=floor(angle), f=mix(rim[l],rim[(l+1)%rim.length],angle-l);
          const flare=f*f*exp(-h*(18-11*f));
          alpha=(.87*exp(-h*49)+flare)*ramp(.65,.26,h);
          light=1;white=33*exp(-h*24);
        }
        data[k]=light*color[0]+white;
        data[k+1]=light*color[1]+white;
        data[k+2]=light*color[2]+white*.69;
        data[k+3]=255*alpha;
      }
    }
    obj.ctx.putImageData(frame,0,0);
  }

  window.drawExostar=function(ctx,seed,colorIndex,x,y,radius,view) {
    if (!(radius>0)) return;
    const color=starColor(colorIndex), r=resolution(radius), side=2*Math.ceil(r*1.66);
    const obj=sprite('star:'+seed+':'+color+':'+r,side,6*r,Uint8Array);
    const frame=[...view.back,...view.right];
    if(!obj.frameKey||frame.some((n,i)=>abs(n-obj.frameKey[i])>1e-5)) {
      renderStar(obj,seed,color,r,view);
      obj.frameKey=frame;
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

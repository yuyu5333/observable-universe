// Deterministic density maps in the plane of each simulated galaxy.
// R: young stars, G: absorbing dust, B: emission knots, A: old stellar disk.
// An illustrative logarithmic curve shared by the luminous volume, the
// point clusters and the inter-arm spur. X points from the center to us.
function galacticCurve(r){return .38+4*Math.log((r+.08)/.345)}
function diskMap(size,seed,barred){
  const milky=barred==='milky';
  const random=rng(seed),noise=Float32Array.from({length:65536},random);
  const field=(x,y)=>{
    const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
    const l=i&255,r=(i+1)&255,t=(j&255)<<8,u=((j+1)&255)<<8;
    return lerp(lerp(noise[t+l],noise[t+r],a),lerp(noise[u+l],noise[u+r],a),b)-.5;
  };
  const bytes=new Uint8Array(size*size*4);
  for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k+=4){
    const X=(x+.5-size/2)*2.24/size,Y=(y+.5-size/2)*2.24/size;
    const r=sqrt(X*X+Y*Y);
    if(r>1.1)continue;
    const a=Math.atan2(Y,X);
    const lobe=field(5*X,5*Y);
    const w=r+.055*lobe+.018*field(X*18+9,Y*18);
    const twist=a-(milky?galacticCurve(w):3.45*Math.log(w+.20));
    const shear=milky?a-1.22*r-.045*lobe:a+1.65*w;
    const u=cos(shear)*r,v=sin(shear)*r;
    if(milky){
      // Stretch correlated wisps across two main arms, two lighter branches
      // and a short local spur. No individual star positions are inferred.
      const cloud=field(14*u,14*v),mid=field(41*u+8,41*v-2);
      const fine=field(93*u,93*v),grain=field(220*u,220*v),speck=field(440*u,440*v);
      const turbulent=.72*cloud+.54*mid+.46*fine+.39*grain+.32*speck;
      const wave=twist+.24*lobe+.115*sin(5*a+11*r)+.18*cloud+.11*mid;
      const main=pow(.5+.5*cos(2*wave),7);
      const spur=a-3.4*Math.log((r+.09)/.604)+.07*mid;
      const local=exp(-101*(r-.514)**2)*pow(.5+.5*cos(spur),108);
      const branch=pow(.5+.5*cos(4*wave+.48*sin(6*a+16*r)),5);
      const strand=.61*main+.30*branch+.37*local;
      const edge=smooth((1.08-w+.06*cloud)/.33),mask=edge*smooth((r-.14)/.14);
      const arms=mask*(.10+strand)*(.91-.26*r);
      const blue=arms*exp(2.68*turbulent)*(.44+.64*random());
      const vein=field(21*u-4,21*v+7)+.48*fine+.38*grain;
      const lane=pow(.5+.5*cos(4*wave+1.13+1.45*vein+.17*sin(9*a)),7);
      const xbar=.929*X+.371*Y,ybar=.929*Y-.371*X;
      const bar=exp(-((xbar/.24)**4+(ybar/.069)**2));
      const ridge=ybar+.36*xbar-.102*Math.tanh(10*xbar)+.019*cloud+.008*mid;
      const filaments=smooth((abs(xbar)-.046)/.12)*exp(-((ridge/.013)**2+(xbar/.25)**4));
      const dust=(.064+.54*lane+.19*main+.16*local)*mask+.14*filaments;
      const hii=arms*pow(max(0,.31+mid*.93+grain*.77+fine*.65),7)*4.3;
      const old=edge*(.097+.38*exp(-3.9*r)+.14*main+.035*branch+.57*bar);
      bytes[k]=255*clamp(blue);
      bytes[k+1]=255*clamp(dust*exp(1.88*vein+.38*speck));
      bytes[k+2]=255*clamp(hii);
      bytes[k+3]=255*clamp(old*(1-.62*r)*exp(.5*turbulent));
      continue;
    }
    const spiral=cos(2*twist+.25*sin(a*5+r*9)+lobe*.72);
    const branch=cos(4*twist+lobe+sin(a*3+r*17)*.52);
    const strands=barred?pow((branch+1)*.5,3)*(.65+.38*spiral)+.26*pow((spiral+1)*.5,4):
      .65*pow((spiral+1)*.5,4)+.32*pow((branch+1)*.5,3)+.3*exp(-600*(w-.56)**2);
    const coarse=field(u*12,v*12),mid=field(u*34,v*34),fine=field(u*95,v*95);
    const grain=field(u*206,v*206),powder=field(u*380,v*380);
    const f=coarse*.68+mid*.58+fine*.45+grain*.35+powder*.29;
    const veil=field(u*9-15,v*9+22)+field(u*48+7,v*48)*.69+fine*.45+grain*.31;
    const cutoff=smooth((1.075-w+.08*coarse)/.34);
    const mask=cutoff*smooth((r-.09)/.2);
    const arms=mask*(.113+strands)*(.98-.49*r);
    const blue=arms*exp(2.3*f)*(.4+random()*.74);
    const dustLane=pow(.5+.5*cos(4*twist+.96+.68*veil+.25*sin(7*a)),3);
    const dust=(.12+dustLane+.1*strands)*mask*exp(1.88*veil)*.63;
    const hii=arms*pow(max(0,.39+mid*.84+grain*.65+fine*.98),8)*2.9;
    const old=(.13+.44*exp(-r*3.7)+.17*strands)*cutoff*(1-.68*r)*exp(.61*f);
    bytes[k]=255*clamp(blue);bytes[k+1]=255*clamp(dust);
    bytes[k+2]=255*clamp(hii);bytes[k+3]=255*clamp(old);
  }
  return bytes;
}
class DiskVolume {
  constructor(gl){
    this.gl=gl;
    const program=gl.createProgram();
    const vertex=`attribute vec2 corner;
      varying highp vec2 unit;
      void main(){ unit=corner;gl_Position=vec4(corner,0.,1.); }`;
    const fragment=`precision highp float;
      varying highp vec2 unit;
      uniform sampler2D density;
      uniform vec2 frame,center;
      uniform float focal,alpha,bar;
      uniform vec3 origin,right,up,back;
      void main(){
        vec2 d=((unit*vec2(.5,-.5)+.5)*frame-center)/focal;
        vec3 ray=normalize(-back+d.x*right-d.y*up);
        float off=dot(origin,ray);
        float det=off*off-dot(origin,origin)+1.25;
        if(det<=0.)discard;
        float front=max(0.,-off-sqrt(det)),end=-off+sqrt(det);
        float slope=abs(ray.z)<.0001?.0001:ray.z;
        float t=-origin.z/slope, halfWidth=.132/abs(slope);
        front=max(front,t-halfWidth);
        end=min(end,t+halfWidth);
        if(end<=front)discard;
        if(bar< -1.5){
          if(t<=0.)discard;
          vec2 coords=.5+(origin+ray*t).xy/2.24;
          vec2 flux=texture2D(density,coords).rg;
          vec3 cold=vec3(.48,.80,1.12)*flux.r+vec3(.56,.26,.06)*pow(flux.r,2.);
          vec3 warm=vec3(1.23,.47,.18)*flux.g+vec3(.10,.60,.84)*pow(flux.g,2.4);
          gl_FragColor=vec4(alpha*(bar< -2.5?warm:cold),0.);
          return;
        }
        float stepSize=(end-front)/14.;
        vec3 pos=origin+ray*(front+stepSize*.5);
        vec3 light=vec3(0.);
        float trans=1.;
        // A grazing ray spans many texels per sample. Integrate a broader
        // footprint there to prevent spurious parallel bands at the limb.
        float bias=bar<0.?3.25:bar>1.5?3.8*(1.-smoothstep(.04,.39,abs(slope))):0.;
        for(int i=0;i<14;i++){
          float h=abs(pos.z);
          vec4 g=texture2D(density,.5+pos.xy/2.24,bias);
          if(bar<0.){
            // Integrate a soft stellar volume. Resolve high-frequency
            // structures at the disk intersection to avoid layered ghosts.
            float r=length(pos*vec3(1.,1.,1.7));
            float core=exp(-13.*r)+3.2*exp(-75.*r);
            vec3 bulge=vec3(1.2,.77,.42)*core;
            vec3 disk=g.a*vec3(.75,.56,.48)*exp(-h*26.);
            vec3 scatter=g.r*vec3(.10,.30,.62)*exp(-h*33.);
            light+=stepSize*(6.5*disk+9.*bulge+7.5*scatter);
            pos+=stepSize*ray;
            continue;
          }
          float layer=exp(-h*29.);
          float dust=exp(-h*52.)*g.g*stepSize*62.;
          vec3 p=pos*vec3(mix(1.,.65,clamp(bar,0.,1.)),1.05,1.38);
          if(bar>1.5)p=vec3(dot(vec2(.929,.371),pos.xy)*.71,dot(vec2(-.371,.929),pos.xy)*1.32,pos.z*1.65);
          float r=length(p);
          float bulge=exp(-14.*r)*1.15+4.1*exp(-64.*length(pos));
          vec3 gas=g.r*vec3(.33,.64,1.1)+g.b*vec3(1.1,.23,.48);
          vec3 disk=g.a*vec3(1.,.82,.69);
          vec3 stars=layer*gas*.31+exp(-h*20.)*disk*.82;
          vec3 core=bulge*vec3(1.,.71,.42)+exp(-9.*r)*vec3(.13,.09,.065);
          if(bar>1.5){
            stars*=vec3(1.,.91,.82)*(1.-smoothstep(.079,.132,h));
            core*=vec3(1.06,.88,.71);
          }
          light+=trans*stepSize*(13.*stars+8.*core)*exp(-.5*dust);
          trans*=exp(-dust);
          pos+=stepSize*ray;
        }
        // The cold dust lanes and emission knots are much thinner than
        // the old stellar disk. Resolve their intersections analytically.
        vec3 plane=origin+ray*t;
        vec2 uv=.5+plane.xy/2.24;
        vec4 young=texture2D(density,uv);
        float aspect=smoothstep(.018,.21,abs(ray.z));
        if(t>0.&&length(plane.xy)<1.12){
          float mass=aspect*min(1.28,.87/abs(slope));
          vec2 offset=ray.xy*(.0035/abs(slope));
          vec4 frontLayer=texture2D(density,uv-offset);
          vec4 backLayer=texture2D(density,uv+offset);
          if(bar<0.){
            vec4 wide=texture2D(density,uv,2.45);
            float center=1.-smoothstep(.035,.31,length(plane.xy));
            float contrast=max(0.,young.g-wide.g);
            float filament=(young.g+1.85*contrast)*(1.-.83*center);
            float depth=filament+frontLayer.g*(1.-center)*.26;
            vec3 blue=vec3(.20,.57,1.28)*young.r*(.55+young.r);
            vec3 rose=vec3(1.23,.26,.29)*young.b;
            vec3 gas=vec3(.28,.115,.074)*filament;
            vec3 hot=vec3(.72,.85,1.)*pow(young.r,4.);
            vec3 grain=vec3(.93,.71,.53)*max(0.,young.a-wide.a);
            light*=mix(vec3(1.),exp(-depth*vec3(1.42,1.67,1.95)),aspect);
            light+=mass*((blue+hot)*exp(-.91*depth)+.63*rose+.62*gas+.085*grain);
          }else if(bar>1.5){
            vec4 wide=texture2D(density,uv,2.1);
            float edge=max(0.,young.g-wide.g);
            float depth=aspect*(.41*backLayer.g+.90*young.g+.80*frontLayer.g+1.3*edge);
            vec3 shade=exp(-depth*vec3(.94,1.16,1.35));
            float massBlue=young.r+.17*backLayer.r;
            vec3 cold=vec3(.095,.45,1.19)*massBlue;
            vec3 knots=vec3(1.32,.09,.38)*young.b;
            vec3 hot=vec3(.49,.69,1.)*pow(young.r,3.);
            light*=mix(vec3(1.),shade,.89);
            light+=mass*((cold+hot)*exp(-depth*.94)+knots*exp(-.58*depth));
            light+=mass*vec3(.12,.23,.43)*frontLayer.r*exp(-frontLayer.g*2.);
          }else{
            vec3 cold=vec3(.27,.54,1.)*(.79*young.r+.11*backLayer.r);
            vec3 knots=vec3(1.1,.16,.36)*young.b;
            vec3 hot=vec3(.71,.78,1.)*pow(young.r,3.);
            float depth=.21*backLayer.g+.81*young.g+1.04*frontLayer.g;
            float shade=1.-.8*aspect*(1.-exp(-depth*1.15));
            light=light*shade+(cold+knots+hot)*mass*exp(-depth*1.23);
            light+=mass*vec3(.22,.32,.48)*frontLayer.r*exp(-frontLayer.g*2.);
          }
        }
        float b=length(origin-ray*off);
        if(off<0.)light+=vec3(1.,.82,.63)*(.23*exp(-b*13.)+3.*exp(-b*117.));
        gl_FragColor=vec4((1.-exp(-1.25*light))*alpha,0.);
      }`;
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    this.program=program;
    this.attr=gl.getAttribLocation(program,'corner');
    this.quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    this.u={};
    for(const n of ['origin','right','up','back','frame','center','focal','alpha','bar','density'])this.u[n]=gl.getUniformLocation(program,n);
    this.textures=new Map();
  }
  texture(barred){
    const gl=this.gl;
    if(this.textures.has(barred))return this.textures.get(barred);
    const tex=gl.createTexture(),size=pendingMaps.has(barred)?512:1024;
    gl.bindTexture(gl.TEXTURE_2D,tex);
    const pixels=barred==='infrared'?m31BandTexture():barred==='m31'?m31Surface():
      preparedMaps.get(barred)||diskMap(size,barred?345:712,barred);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    preparedMaps.delete(barred);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.textures.set(barred,tex);return tex;
  }
  paint(c,world,radius,axis,normal,opacity,barred,band=0){
    const gl=this.gl,u=this.u;
    const z=norm(normal),y=norm(cross(z,axis)),x=cross(z,y);
    const local=p=>[dot(x,p),dot(y,p),dot(z,p)];
    const pos=c.projectWorld(world),size=radius/c.span;
    if(pos.z<=-size*1.12)return;
    const r=c.focal*size/max(.01,pos.z);
    if(r<3)return;
    const bound=pos.z<1.6*size?Infinity:1.45*r*(1+hypot(pos.x-CX,pos.y-CY)/c.focal);
    const l=max(0,floor(pos.x-bound)),b=max(0,floor(H-pos.y-bound));
    const w=min(W,Math.ceil(pos.x+bound))-l,h=min(H,Math.ceil(H-pos.y+bound))-b;
    if(w<1||h<1)return;
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad);
    gl.enableVertexAttribArray(this.attr);gl.vertexAttribPointer(this.attr,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture(barred));
    gl.uniform1i(u.density,0);
    gl.uniform3fv(u.origin,local(mul(add(mul(c.eye,c.span),world,-1),1/radius)));
    for(const n of ['right','up','back'])gl.uniform3fv(u[n],local(c[n]));
    gl.uniform2f(u.frame,W,H);gl.uniform2f(u.center,CX,CY);
    gl.uniform1f(u.focal,c.focal);gl.uniform1f(u.alpha,opacity*smooth((r-3)/8));gl.uniform1f(u.bar,band===1?-2:band===3?-3:barred==='m31'?-1:barred==='milky'?2:barred?1:0);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(l*DPR,b*DPR,Math.ceil(w*DPR),Math.ceil(h*DPR));
    gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);
  }
}

// Canvas fallback. The camera is the same as the WebGL volume's. Project
// a thin luminous layer along each viewing ray, retaining the 3D point
// field for thickness, parallax and views close to the disk plane.
function diskPlane(c,world,radius,axis,normal){
  const n=norm(normal),v=norm(cross(n,axis)),u=cross(n,v);
  const local=p=>[dot(u,p),dot(v,p),dot(n,p)];
  const origin=local(mul(add(mul(c.eye,c.span),world,-1),1/radius));
  const dx=local(mul(c.right,1/c.focal)),dy=local(mul(c.up,-1/c.focal));
  const base=add(add(local(mul(c.back,-1)),dx,-c.cx),dy,-c.cy);
  return {origin,dx,dy,base};
}
function luminousDisk(bytes,size,mode,band){
  const image=new Uint8ClampedArray(bytes.length);
  const m31=mode==='m31';
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=4){
    const a=bytes[k]/255,b=bytes[k+1]/255;
    if(band){
      const t=band===1?a:b,q=band===1?t*t:t**2.4;
      image[k]=255*(band===1?.48*t+.56*q:1.23*t+.1*q);
      image[k+1]=255*(band===1?.8*t+.26*q:.47*t+.60*q);
      image[k+2]=255*(band===1?1.12*t+.06*q:.18*t+.84*q);
      continue;
    }
    const x=((i+.5)/size-.5)*2.24,y=((j+.5)/size-.5)*2.24;
    const r2=x*x+y*y;
    if(r2>1.22)continue;
    const r=sqrt(r2);
    const d=mode==='milky'?sqrt(.51*(.929*x+.371*y)**2+1.62*(.929*y-.371*x)**2):r;
    const core=.94*exp(-12*d)+2.6*exp(-63*r);
    const shade=exp(-(m31?1.55:2.14)*b);
    const warm=bytes[k+3]/255*(m31?1.35:1.04)*(.34+.66*shade);
    const blue=a*(.69+.58*a)*shade,hot=a*a*a*shade;
    const knots=bytes[k+2]/255*(.56+.44*shade);
    image[k]=255*(1-exp(-(1.44*core+warm+.20*blue+.58*hot+1.12*knots)));
    image[k+1]=255*(1-exp(-(1.10*core+.81*warm+.67*blue+.72*hot+.20*knots)));
    image[k+2]=255*(1-exp(-(.68*core+.72*warm+1.42*blue+.94*hot+.44*knots)));
  }
  return image;
}
class CanvasDisk {
  constructor(ctx){
    this.ctx=ctx;
    this.maps=new Map();
    this.canvas=document.createElement('canvas');
    this.canvas.width=this.canvas.height=672;
    this.surface=this.canvas.getContext('2d');
    this.frame=this.surface.createImageData(672,672);
  }
  texture(mode,band){
    const key=band||mode;
    if(this.maps.has(key))return this.maps.get(key);
    const size=mode==='m31'||band?1024:mode==='milky'?512:256;
    const raw=band?m31BandTexture():mode==='m31'?m31Surface():diskMap(size,mode?345:712,mode);
    const map={size,pixels:luminousDisk(raw,size,mode,band)};
    this.maps.set(key,map);
    return map;
  }
  paint(c,world,radius,axis,normal,opacity,mode,band=0){
    const pos=c.projectWorld(world),unit=radius/c.span;
    if(pos.z<=-unit*1.12)return;
    const r=c.focal*unit/max(.01,pos.z);
    if(r<3)return;
    const bound=pos.z<1.6*unit?Infinity:1.45*r*(1+hypot(pos.x-CX,pos.y-CY)/c.focal);
    const left=max(0,floor(pos.x-bound)),top=max(0,floor(pos.y-bound));
    const width=min(W,Math.ceil(pos.x+bound))-left,height=min(H,Math.ceil(pos.y+bound))-top;
    if(width<1||height<1)return;
    const {origin,base,dx,dy}=diskPlane(c,world,radius,axis,normal);
    const slope=abs(origin[2])/max(.001,hypot(...origin));
    const alpha=opacity*smooth((r-3)/8)*(band?1:smooth(slope/.15));
    if(alpha<.002)return;
    const {size,pixels}=this.texture(mode,band);
    const side=this.frame.width,res=min(2,side/max(width,height));
    const w=min(side,Math.ceil(width*res)),h=min(side,Math.ceil(height*res));
    const step=width/w,stride=size*4,out=this.frame.data;
    for(let j=0;j<h;j++){
      const start=add(add(base,dy,top+(j+.5)*height/h),dx,left+.5*step);
      let [x,y,z]=start;
      for(let i=0,k=4*side*j;i<w;i++,k+=4,x+=dx[0]*step,y+=dx[1]*step,z+=dx[2]*step){
        const t=-origin[2]/z;
        const a=(origin[0]+t*x)*(size/2.24)+(size-1)*.5;
        const b=(origin[1]+t*y)*(size/2.24)+(size-1)*.5;
        if(!(t>0&&a>=0&&b>=0&&a<size-1&&b<size-1)){out[k+3]=0;continue}
        const u=floor(a),v=floor(b),s=a-u,f=b-v;
        const offset=4*u+stride*v;
        for(let m=0;m<3;m++){
          const l=offset+m;
          out[k+m]=lerp(lerp(pixels[l],pixels[l+4],s),lerp(pixels[l+stride],pixels[l+stride+4],s),f);
        }
        out[k+3]=255;
      }
    }
    this.surface.putImageData(this.frame,0,0,0,0,w,h);
    const ctx=this.ctx;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
    ctx.drawImage(this.canvas,0,0,w,h,left,top,width,height);
    ctx.restore();
  }
}
function createDiskRenderer(){
  return gpu.gl?new DiskVolume(gpu.gl):new CanvasDisk(gpu.ctx);
}

// Start with a half-resolution mip if a worker is still preparing the full
// volume. Replace only its texture, preserving the current camera and input.
const preparedMaps=new Map(),pendingMaps=new Set();
function diskWorkerSource(){
  return `const {min,max,abs,floor,sin,cos,sqrt,exp,pow}=Math;
    const lerp=${lerp},clamp=${clamp},smooth=${smooth};
    ${rng}
    ${galacticCurve}
    ${diskMap}
    onmessage=({data:{bar,size}})=>{
      const bytes=diskMap(size,bar?345:712,bar);
      postMessage({bar,bytes},[bytes.buffer]);
    };`;
}
function prepareDisks(){
  if(!gpu.gl||typeof Worker==='undefined')return;
  const next=['milky',false,true].filter(bar=>!gpu.volume?.textures?.has(bar)&&!pendingMaps.has(bar));
  if(!next.length)return;
  const source=diskWorkerSource();
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try{
    const worker=new Worker(url);
    const complete=(bar,bytes)=>{
      pendingMaps.delete(bar);
      if(bytes)preparedMaps.set(bar,bytes);
      const cache=gpu.volume?.textures;
      if(cache?.has(bar)){
        gpu.gl.deleteTexture(cache.get(bar));cache.delete(bar);dirty=true;
      }
    };
    worker.onmessage=({data:{bar,bytes}})=>{
      complete(bar,bytes);
      if(!pendingMaps.size)worker.terminate();
    };
    worker.onerror=()=>{
      worker.terminate();
      for(const bar of pendingMaps)complete(bar,null);
    };
    next.forEach(bar=>{worker.postMessage({bar,size:1024});pendingMaps.add(bar)});
  }catch{/* A restricted context can always generate the same maps locally. */}
  finally{URL.revokeObjectURL(url)}
}

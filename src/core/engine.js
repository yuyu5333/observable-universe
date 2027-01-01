// A perspective camera shared by the point renderer, grid and hit testing.
// +Y is north, +X is the vernal equinox, -Z is RA 90 degrees.
const PI = Math.PI, TAU = 2*PI, RAD = PI/180;
const {sin,cos,sqrt,pow,exp,abs,round,floor,min,max,hypot} = Math;
const clamp = (v,a=0,b=1) => min(b,max(a,v));
const lerp = (a,b,t) => a+(b-a)*t;
const smooth = t => (t=clamp(t), t*t*(3-2*t));
const add = (a,b,k=1) => a.map((v,i)=>v+b[i]*k);
const mul = (a,k) => a.map(v=>v*k);
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm = a => mul(a,1/(hypot(...a)||1));
const cross = ([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const sky = (a,d,r=1)=>[cos(a*RAD)*cos(d*RAD)*r,sin(d*RAD)*r,-sin(a*RAD)*cos(d*RAD)*r];
const O = [0,0,0];
function rng(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function camera(cx,cy,radius,yaw,pitch,dist,target,roll=0,orient=null) {
  const focal = radius*sqrt(3.2*3.2-1);
  let back=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
  const side=[cos(yaw),0,-sin(yaw)],up0=cross(back,side);
  let right=add(mul(side,cos(roll)),up0,sin(roll));
  if(orient){back=orient(back);right=orient(right)}
  const up=cross(back,right);
  const eye=add(target,back,dist);
  const project = p=>{
    const diff=add(p,eye,-1), z=-dot(diff,back), k=focal/max(.001,z);
    return {x:cx+dot(diff,right)*k, y:cy-dot(diff,up)*k, z, k};
  };
  return {cx,cy,radius,right,up,back,eye,project,focal,dist,target};
}

class ParticleRenderer {
  constructor(canvas) {
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl',{alpha:false, antialias:false, premultipliedAlpha:true,depth:false});
    if(!this.gl) { this.ctx=canvas.getContext('2d'); return; }
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{this.init();dirty=true});
    this.init();
  }
  init(){
    const gl=this.gl;
    const vs=`
      attribute vec3 pos;
      attribute vec4 tint;
      attribute float size;
      uniform vec3 right,up,back,eye;
      uniform vec2 frame,center;
      uniform float focal,pixel,strength,ratio,innerFade,web;
      varying vec4 light;
      void main(){
        vec3 v=pos*ratio-eye;
        float z=-dot(back,v);
        float scale=focal/max(0.01,z);
        vec2 p=center+vec2(dot(v,right),-dot(v,up))*scale;
        gl_Position=vec4((p*2.0/frame-1.0)*vec2(1.,-1.),z<0.035?2.:0.,1.);
        float a=clamp(3.1/max(0.01,z),0.14,4.);
        float gain=(1.-smoothstep(5.,15.,z))*mix(1.,smoothstep(.008,.13,length(pos)*ratio),innerFade);
        gain*=1.-web*.64*smoothstep(2.52,4.05,z);
        float s=size*pixel*clamp(sqrt(a),0.68,2.0);
        gl_PointSize=clamp(s,1.0,pixel*120.);
        light=vec4(tint.rgb,tint.a*strength*gain*smoothstep(0.035,0.21,z)*min(1.,s*s)*clamp(a,0.32,1.8));
      }`;
    const fs=`
      precision mediump float;
      varying vec4 light;
      void main(){
        vec2 d=gl_PointCoord-0.5;
        float r=dot(d,d);
        float a=(exp(-r*18.)-0.011)*light.a;
        gl_FragColor=vec4(light.rgb*max(a,0.),0.);
      }`;
    const program=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    this.program=program;this.volume=null;gl.useProgram(program);
    this.attrib=['pos','tint','size'].map(n=>gl.getAttribLocation(program,n));
    this.uniform={};
    for(const name of ['right','up','back','eye','frame','center','focal','pixel','strength','ratio','innerFade','web'])this.uniform[name]=gl.getUniformLocation(program,name);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    gl.clearColor(0,0,0,0);
    this.cache=new WeakMap();
  }
  begin(w,h,dpr){
    this.w=w;this.h=h;this.dpr=dpr;
    const gl=this.gl;
    if(gl){
      gl.useProgram(this.program);gl.viewport(0,0,this.canvas.width,this.canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(this.uniform.frame,w,h); gl.uniform1f(this.uniform.pixel,dpr);
    }else{
      this.ctx.setTransform(dpr,0,0,dpr,0,0);
      this.ctx.clearRect(0,0,w,h);
    }
  }
  draw(data,c,opacity=1){
    if(!data?.length||opacity<.002)return;
    const gl=this.gl;
    if(!gl){ this.software(data,c,opacity);return }
    gl.useProgram(this.program);
    if(!this.cache.has(data)){
      const buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);this.cache.set(data,buf);
    }else gl.bindBuffer(gl.ARRAY_BUFFER,this.cache.get(data));
    this.attrib.forEach((attr,i)=>{
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr,[3,4,1][i],gl.FLOAT,false,32,[0,12,28][i]);
    });
    const u=this.uniform;
    gl.uniform1f(u.ratio,c.ratio||1);
    gl.uniform1f(u.innerFade,c.innerFade||0);
    gl.uniform1f(u.web,c.web||0);
    for(const n of ['right','up','back','eye'])gl.uniform3fv(u[n],c[n]);
    gl.uniform2f(u.center,c.cx,c.cy);gl.uniform1f(u.focal,c.focal);gl.uniform1f(u.strength,opacity);
    gl.drawArrays(gl.POINTS,0,data.length/8);
  }
  software(data,c,opacity){
    const ctx=this.ctx;
    ctx.save();ctx.globalCompositeOperation='lighter';
    // Reuse the shader's linear camera transform. Avoid making an array,
    // a projected point and a CSS color string per star on every frame.
    const {eye,right,up,back,focal}=c,unit=c.ratio||1;
    const palette=this.palette??=new Map();
    const stride=8*max(1,Math.ceil(data.length/(8*81920)));
    for(let i=0;i<data.length;i+=stride){
      const a=data[i]*unit-eye[0],b=data[i+1]*unit-eye[1],d=data[i+2]*unit-eye[2];
      const z=-(a*back[0]+b*back[1]+d*back[2]);
      if(z<.035||z>=15)continue;
      const x=c.cx+(a*right[0]+b*right[1]+d*right[2])*focal/z;
      const y=c.cy-(a*up[0]+b*up[1]+d*up[2])*focal/z;
      if(x<0||y<0||x>this.w||y>this.h)continue;
      const s=clamp(data[i+7]*.37*sqrt(3/z),.7,6);
      const r=round(clamp(data[i+3])*255),g=round(clamp(data[i+4])*255),blue=round(clamp(data[i+5])*255);
      const color=(r<<16)|(g<<8)|blue;
      let css=palette.get(color);
      if(!css){
        css='rgb('+r+','+g+','+blue+')';
        if(palette.size<8192)palette.set(color,css);
      }
      ctx.fillStyle=css;
      const inner=c.innerFade?smooth((hypot(data[i],data[i+1],data[i+2])*unit-.008)/.122):1;
      const depth=c.web?1-c.web*.64*smooth((z-2.52)/1.53):1;
      ctx.globalAlpha=clamp(data[i+6]*opacity*stride/8*inner*depth*smooth((15-z)/10)*clamp(3/z,.14,1.7));
      ctx.fillRect(x-s/2,y-s/2,s,s);
    }
    ctx.restore();
  }
}

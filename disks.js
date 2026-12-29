// Deterministic density maps in the plane of each simulated galaxy.
// R: young stars, G: absorbing dust, B: emission knots, A: old stellar disk.
function diskMap(size,seed,barred){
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
    const twist=a-3.45*Math.log(w+.20);
    const u=cos(a+1.65*w)*r,v=sin(a+1.65*w)*r;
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
        float stepSize=(end-front)/14.;
        vec3 pos=origin+ray*(front+stepSize*.5);
        vec3 light=vec3(0.);
        float trans=1.;
        for(int i=0;i<14;i++){
          float h=abs(pos.z);
          vec4 g=texture2D(density,.5+pos.xy/2.24,bar<0.?2.1:0.);
          float layer=exp(-h*29.);
          float dust=exp(-h*52.)*g.g*stepSize*62.;
          vec3 p=pos*vec3(mix(1.,.65,max(bar,0.)),1.05,1.38);
          float r=length(p);
          float bulge=exp(-14.*r)*1.15+4.1*exp(-64.*length(pos));
          vec3 gas=g.r*vec3(.33,.64,1.1)+g.b*vec3(1.1,.23,.48);
          vec3 disk=g.a*vec3(1.,.82,.69);
          vec3 stars=layer*gas*.31+exp(-h*20.)*disk*.82;
          vec3 core=bulge*vec3(1.,.71,.42)+exp(-9.*r)*vec3(.13,.09,.065);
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
          vec3 cold=vec3(.27,.54,1.)*(.79*young.r+.11*backLayer.r);
          vec3 knots=vec3(1.1,.16,.36)*young.b;
          vec3 hot=vec3(.71,.78,1.)*pow(young.r,3.);
          float depth=.21*backLayer.g+.81*young.g+1.04*frontLayer.g;
          float shade=1.-.8*aspect*(1.-exp(-depth*1.15));
          light=light*shade+(cold+knots+hot)*mass*exp(-depth*1.23);
          light+=mass*vec3(.22,.32,.48)*frontLayer.r*exp(-frontLayer.g*2.);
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
    const tex=gl.createTexture(),size=1024;
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,barred==='m31'?m31Surface():preparedMaps.get(barred)||diskMap(size,barred?345:712,barred));
    preparedMaps.delete(barred);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.textures.set(barred,tex);return tex;
  }
  paint(c,world,radius,axis,normal,opacity,barred){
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
    gl.uniform1f(u.focal,c.focal);gl.uniform1f(u.alpha,opacity*smooth((r-3)/8));gl.uniform1f(u.bar,barred==='m31'?-1:barred?1:0);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(l*DPR,b*DPR,Math.ceil(w*DPR),Math.ceil(h*DPR));
    gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);
  }
}

// Prepare the density maps in the background so the first flight past the
// Milky Way does not need to synthesize a million texels on the UI thread.
const preparedMaps=new Map();
function prepareDisks(){
  if(!gpu.gl||typeof Worker==='undefined')return;
  const next=[true,false].filter(bar=>!gpu.volume?.textures?.has(bar));
  if(!next.length)return;
  const source=`const {min,max,floor,sin,cos,sqrt,exp,pow}=Math;
    const lerp=${lerp},clamp=${clamp},smooth=${smooth};
    ${rng}
    ${diskMap}
    onmessage=({data:bar})=>{
      const bytes=diskMap(1024,bar?345:712,bar);
      postMessage({bar,bytes},[bytes.buffer]);
    };`;
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  try{
    const worker=new Worker(url);
    let left=next.length;
    worker.onmessage=({data:{bar,bytes}})=>{
      if(!gpu.volume?.textures?.has(bar))preparedMaps.set(bar,bytes);
      if(!--left)worker.terminate();
    };
    worker.onerror=()=>worker.terminate();
    next.forEach(bar=>worker.postMessage(bar));
  }catch{/* A restricted context can always generate the same maps locally. */}
  finally{URL.revokeObjectURL(url)}
}

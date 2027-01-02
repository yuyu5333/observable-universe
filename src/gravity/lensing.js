'use strict';
// Schwarzschild null geodesics for a distant observer. Radii and screen
// impact parameters use GM/c². Integrate u = 1/r, d²u/dφ² = 3u² − u.
function traceLight(b,step=PI/192,limit=5*PI){
  const u=[0],accel=r=>r*(3*r-1);
  let r=0,v=1/b;
  for(let i=1;i<=Math.ceil(limit/step);i++){
    const k1=accel(r);
    const v2=v+.5*step*k1,k2=accel(r+.5*step*v);
    const v3=v+.5*step*k2,k3=accel(r+.5*step*v2);
    const v4=v+step*k3,k4=accel(r+step*v3);
    const next=r+(v+2*v2+2*v3+v4)*step/6;
    if(next<=0||next>=.5){
      const boundary=next<=0?0:.5;
      return {u,step,escaped:next<=0,angle:(i-1+(boundary-r)/(next-r))*step};
    }
    r=next;v+=(k1+2*k2+2*k3+k4)*step/6;
    u.push(r);
  }
  return {u,step,escaped:false,angle:limit};
}

// Ideal, static Ellis geometry with two asymptotically flat skies. The
// arithmetic-geometric mean evaluates the complete elliptic integral.
// At the critical radius the path winds indefinitely.
function throatAngle(b){
  if(b===1)return Infinity;
  const k=b<1?b:1/b;
  let a=1,d=sqrt(1-k*k);
  for(let i=0;i<8;i++) [a,d]=[(a+d)*.5,sqrt(a*d)];
  return PI*min(b,1)/a;
}

const shadowImpact=3*sqrt(3);
let lensCache;
function lensTable(){
  if(lensCache)return lensCache;
  // Red and green store a 16-bit reciprocal radius at successive angles.
  // Blue and alpha store the exit direction for escaping rays.
  const w=2048,h=385,range=40,pixels=new Uint8Array(4*w*h);
  for(let i=0;i<w;i++){
    const b=(i+.5)*range/w;
    const ray=traceLight(b,PI/128);
    const exitX=round(127.5*(1+cos(ray.angle))),exitY=round(127.5*(1+sin(ray.angle)));
    for(let j=0;j<h;j++){
      const u=ray.u[j]??(ray.escaped?0:.5);
      const value=round(65535*clamp(u*4));
      const k=4*(j*w+i);
      pixels[k]=value>>8;pixels[k+1]=value&255;
      pixels[k+2]=exitX;pixels[k+3]=exitY;
    }
  }
  function read(i,j){
    const k=(j*w+i)*4;
    return (pixels[k]*256+pixels[k+1])/(4*65535);
  }
  function inverseRadius(b,phi){
    const x=clamp(b*w/range-.5,0,w-1.000001),y=clamp(phi*128/PI,0,h-1.000001);
    const i=floor(x),j=floor(y);
    return lerp(lerp(read(i,j),read(i+1,j),x-i),lerp(read(i,j+1),read(i+1,j+1),x-i),y-j);
  }
  return lensCache={w,h,range,pixels,inverseRadius};
}

let lensTexture;
function lensField(){
  const build=lensFieldJob();
  if(build)while(!build()){}
  return lensTexture;
}
function lensFieldJob(){
  if(lensTexture)return null;
  const random=rng(481133);
  const lut=Float32Array.from({length:65536},random);
  function grain(x,y,n=256){
    const i=floor(x),j=floor(y),a=i&(n-1),b=(i+1)&(n-1),c=(j&255)*256,d=((j+1)&255)*256;
    const dx=smooth(x-i),dy=smooth(y-j);
    return lerp(lerp(lut[c+a],lut[c+b],dx),lerp(lut[d+a],lut[d+b],dx),dy);
  }
  // Four periodic fields keep the polar seams closed. The channels encode
  // gas streaks, diffuse emission, dust and synthetic background stars.
  const w=1024,h=512,pixels=new Uint8Array(4*w*h);
  function fill(first,limit){
    for(let j=first;j<limit;j++)for(let i=0;i<w;i++){
      const k=4*(j*w+i),x=i/w,y=j/h;
      // Broad eddies shear the small bright filaments. A fixed radial cut
      // through the texture should never read as concentric circular rings.
      const drift=grain(x*8+3*y,y*17,8)-.5;
      const curl=grain(x*16+drift+y*3,42*y+drift*2,16)-.5;
      const a=x+y*.38+curl*.019,b=y+drift*.061+curl*.012;
      const band=grain(a*8,b*32,8),wake=grain(a*16,b*83+band,16);
      const jet=grain(a*32,182*b+wake*.85,32);
      const fine=grain(a*64,398*b+jet,64);
      pixels[k]=round(255*clamp(.34*band+.25*wake+.26*jet+.15*fine+.22*drift));
      const gas=grain(x*8,y*4,8)-.5;
      const u=x*16+gas*2.7,v=y*8+gas*1.9;
      const body=grain(u,v,16),cloud=grain(4*u+body,v*4+body,64);
      const haze=grain(8*u,8*v+cloud,128);
      pixels[k+1]=round(255*(.34*(gas+.5)+body*.35+cloud*.19+haze*.12));
      pixels[k+2]=round(255*(.42*cloud+.34*haze+.24*grain(u*16+cloud,v*16)));
    }
  }
  function stars(){
    for(let i=0;i<7200;i++){
      const x=floor(random()*w),y=floor(random()*h),f=random()**5;
      const value=.12+f*.88;
      const extent=f>.63?4:0;
      for(let dy=-extent;dy<=extent;dy++)for(let dx=-extent;dx<=extent;dx++){
        const k=4*((y+dy)*w+((x+dx)&(w-1)))+3;
        if(k<0||k>=pixels.length)continue;
        pixels[k]=max(pixels[k],round(255*value/(1+3*(dx*dx+dy*dy))));
      }
    }
  }
  let first=0;
  return ()=>{
    if(lensTexture)return true;
    const limit=min(h,first+8);
    fill(first,limit);first=limit;
    if(limit<h)return false;
    stars();lensTexture={w,h,pixels};
    return true;
  };
}

// Canvas counterpart of the lens shader. Screen x points right, y up.
// Intersections separated by π trace successive images of the same disk.
function makeLensSampler(c,opening,spin,time,tunnel,swap,stars=true){
  const table=lensTable(),field=lensField(),pixels=field.pixels;
  const path=tunnel?passageTable(time):null;
  const si=opening>=0?max(.021,opening):min(-.021,opening),co=sqrt(1-si*si),side=si<0?-1:1;
  const {back,right,up}=c;
  const out=[0,0,0,0];
  // Advect two copies of the gas at the local Keplerian rate. Each resets
  // only while invisible, so a full playback loop has no visible cut.
  const t=time-floor(time),lag=t-floor(t+.5),mix=sin(PI*t)**2;
  function streak(x,y){
    x=x*field.w-.5;
    const i=floor(x),j=floor(y),a=x-i,b=y-j;
    const p=4*(field.w*j+(i&1023)),q=4*(field.w*j+((i+1)&1023));
    return lerp(lerp(pixels[p],pixels[q],a),lerp(pixels[p+4096],pixels[q+4096],a),b)/255;
  }
  function channel(p,q,dx,dy){
    return lerp(lerp(pixels[p],pixels[q],dx),lerp(pixels[p+4096],pixels[q+4096],dx),dy)/255;
  }
  function disk(b,x,phi,longitude){
    const u=table.inverseRadius(b,phi);
    if(u<1/34||u>1/5.94)return 0;
    const r=1/u,rate=u*sqrt(u),theta=(longitude-spin)/TAU;
    const row=(r-5.9)*18-.5;
    const pattern=lerp(streak(theta-lag*rate*57,row),streak(theta+.39-(t-.5)*rate*57,row),mix);
    const shift=sqrt(1-3*u)/(1+x*co*rate);
    const gas=.25+4.3*pattern*pattern*pattern;
    return 88*gas*u*u*shift*shift*smooth((r-5.94)/1.2)*smooth((34-r)/14);
  }
  return (x,y)=>{
    const b=sqrt(x*x+y*y);
    let xr=x,yr=y,d=b,ct,st,rim=abs(b-shadowImpact),other=false;
    if(tunnel){
      const f=shadowImpact*throatDistance;
      const forward=f*path.cosine-x*path.sine;
      xr=(f*path.sine+x*path.cosine)*(swap?-1:1);
      d=sqrt(xr*xr+y*y);
      const angle=Math.atan2(d,forward);
      const a=angle*(path.w-1)/PI,i=min(path.w-2,floor(a));
      const p=path.pixels,k=4*i;
      ct=lerp(p[k]*256+p[k+1],p[k+4]*256+p[k+5],a-i)/32767.5-1;
      st=lerp(p[k+2]*256+p[k+3],p[k+6]*256+p[k+7],a-i)/32767.5-1;
      rim=abs(angle-path.aperture)*path.rimScale;
      other=(angle<path.aperture)!==swap;
    }else{
      const a=clamp(b/table.range*table.w-.5,0,table.w-1.000001),i=floor(a);
      const k=i*4;
      ct=lerp(table.pixels[k+2],table.pixels[k+6],a-i)/127.5-1;
      st=lerp(table.pixels[k+3],table.pixels[k+7],a-i)/127.5-1;
    }
    d=max(.00001,d);xr/=d;yr/=d;
    const norm=1/sqrt(ct*ct+st*st);
    ct*=norm;st*=norm;
    const X=ct*back[0]+st*(xr*right[0]+yr*up[0]);
    const Y=ct*back[1]+st*(xr*right[1]+yr*up[1]);
    const Z=ct*back[2]+st*(xr*right[2]+yr*up[2]);
    const u=.53+Math.atan2(X,Z)/TAU+(other?.41:0),v=.5-Math.asin(clamp(Y,-1,1))/PI;
    const x0=u*1024-.5,y0=clamp(v*512-.5,0,510.99999),col=floor(x0),row=floor(y0);
    const j=4*((col&1023)+row*1024),q=4*(((col+1)&1023)+row*1024);
    const dx=x0-col,dy=y0-row;
    const gas=channel(j+1,q+1,dx,dy);
    const star=stars?channel(j+3,q+3,dx,dy):0;
    if(tunnel){
      const dust=channel(j+2,q+2,dx,dy);
      const arc=abs(Y+.32*X+.23*Z+.34*(gas-.5));
      const veil=exp(-arc*arc*15);
      const lane=Y-.35*X-.46*Z+.47*(gas-.52)+.14*(dust-.5);
      const glow=exp(-lane*lane*24)*(.37+.62*dust)*(.48+gas);
      const light=max(0,(gas-.25)*1.07+dust*.2)*(.13+1.65*veil);
      const shine=light*light+glow*glow*.73;
      const core=star+.67*exp(-rim*11);
      const haze=glow*(1-gas)*.19;
      out[0]=clamp(core+(other?.019+shine*.31+haze:.042+shine));
      out[1]=clamp(core+(other?.027+shine*.71:.021+shine*.47));
      out[2]=clamp(core+(other?.071+shine:.032+shine*.23+haze));
      out[3]=1-smooth((b-13)/8)*(1-path.fade);
      return out;
    }
    const phi=Math.atan2(abs(si),-side*yr*co);
    const lon=Math.atan2(-side*yr,xr*abs(si));
    let heat=disk(b,x,phi,lon)+.91*disk(b,x,phi+PI,lon+PI);
    heat+=.29*exp(-rim*2.3)+.54*exp(-rim*17);
    const base=b<shadowImpact?0:.015+star*.52+gas*.024;
    out[0]=1-exp(-heat*3.9-base);
    out[1]=1-exp(-heat*1.29-base);
    out[2]=1-exp(-heat*(.36+.095*heat)-base*1.55);
    out[3]=1-smooth((b-6.5)/4.5)*(1-clamp(heat*12));
    return out;
  };
}

// The WebGL path samples the same ray table and gas fields as Canvas.
// Keep the lens in a separate transparent layer to preserve atlas picking.
function startLensRenderer(){
  const canvas=document.createElement('canvas');
  const gl=gpu.gl&&canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:true});
  if(!gl)return null;
  const vertex=`
    attribute vec2 pos;
    varying vec2 at;
    void main(){at=pos;gl_Position=vec4(pos,0.,1.);}
  `;
  const fragment=`
    precision highp float;
    varying vec2 at;
    uniform sampler2D paths,field,passage;
    uniform vec2 extent,tilt,turn;
    uniform vec3 right,up,back;
    uniform vec4 throat;
    uniform float opening,spin,time,stars,otherSky,worm;
    const float pi=3.14159265,critical=5.19615242;
    float disk(float b,float x,float phi,float lon,float co){
      vec2 uv=vec2(b/40.,(.5+phi*(128./pi))/385.);
      vec2 packedU=texture2D(paths,uv).rg;
      float u=dot(packedU,vec2(256.,1.))/(4.*257.);
      if(u<1./34.||u>1./5.94)return 0.;
      float r=1./u,rate=u*sqrt(u);
      float a=(lon-spin)/(2.*pi),row=(r-5.9)*(18./512.);
      float t=fract(time),lag=t-floor(t+.5),f=sin(pi*t);
      float p=texture2D(field,vec2(a-lag*rate*57.,row)).r;
      float q=texture2D(field,vec2(a+.39-(t-.5)*rate*57.,row)).r;
      float pattern=mix(p,q,f*f);
      float shift=sqrt(1.-3.*u)/(1.+x*co*rate);
      float gas=.25+4.3*pattern*pattern*pattern;
      return 88.*gas*u*u*shift*shift*smoothstep(5.94,7.14,r)*(1.-smoothstep(20.,34.,r));
    }
    void main(){
      vec2 pt=at*extent;
      vec2 p=vec2(dot(pt,vec2(tilt.x,-tilt.y)),dot(pt,tilt.yx));
      float b=length(p),side=opening<0.?-1.:1.;
      float si=side*max(.021,abs(opening)),co=sqrt(max(0.,1.-si*si));
      vec2 radial=p/max(.00001,b);
      vec2 route;
      float rim=abs(b-critical);
      bool other=false;
      if(worm>.5){
        float forward=throat.x*turn.x-p.x*turn.y;
        radial=vec2((throat.x*turn.y+p.x*turn.x)*(1.-2.*otherSky),p.y);
        float t=length(radial);
        radial/=max(.00001,t);
        float angle=atan(t,forward);
        vec4 rayData=texture2D(passage,vec2((angle/pi*2047.+.5)/2048.,.5));
        route=(rayData.rb*256.+rayData.ga)*(2./257.)-1.;
        other=(angle<throat.y)!=(otherSky>.5);
        rim=abs(angle-throat.y)*throat.z;
      }else{
        route=texture2D(paths,vec2(b/40.,1.5/385.)).ba*2.-1.;
      }
      vec3 ray=normalize(back*route.x+(right*radial.x+up*radial.y)*route.y);
      vec2 sky=vec2(.53+atan(ray.x,ray.z)/(2.*pi)+(other?.41:0.),.5-asin(clamp(ray.y,-1.,1.))/pi);
      vec4 sampleData=texture2D(field,sky);
      float gas=sampleData.g,star=stars*sampleData.a;
      if(worm>.5){
        float arc=ray.y+.32*ray.x+.23*ray.z+.34*(gas-.5);
        float dust=sampleData.b;
        float lane=ray.y-.35*ray.x-.46*ray.z+.47*(gas-.52)+.14*(dust-.5);
        float glow=exp(-lane*lane*24.)*(.37+.62*dust)*(.48+gas);
        float light=max(0.,(gas-.25)*1.07+dust*.2)*(.13+1.65*exp(-arc*arc*15.));
        float shine=light*light+glow*glow*.73;
        float haze=glow*(1.-gas)*.19;
        vec3 color=other?vec3(.019+haze,.027,.071)+shine*vec3(.31,.71,1.):
          vec3(.042,.021,.032+haze)+shine*vec3(1.,.47,.23);
        gl_FragColor=vec4(color+star+.67*exp(-rim*11.),1.-smoothstep(13.,21.,b)*(1.-throat.w));
        return;
      }
      float phi=atan(abs(si),-side*radial.y*co);
      float lon=atan(-side*radial.y,radial.x*abs(si));
      float heat=disk(b,p.x,phi,lon,co)+.91*disk(b,p.x,phi+pi,lon+pi,co);
      heat+=.29*exp(-rim*2.3)+.54*exp(-rim*17.);
      float base=b<critical?0.:.015+star*.52+gas*.024;
      vec3 rgb=1.-exp(-heat*vec3(3.9,1.29,.36+.095*heat)-base*vec3(1.,1.,1.55));
      float alpha=1.-smoothstep(6.5,11.,b)*(1.-min(1.,heat*12.));
      gl_FragColor=vec4(rgb,alpha);
    }
  `;
  const program=gl.createProgram();
  for(const [key,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(key);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'pos');
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  const names=['paths','field','passage','right','up','back','extent','tilt','opening','spin','time','worm','otherSky','stars','turn','throat'];
  const u=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
  const tex=gl.TEXTURE_2D;
  let passage=passageTable(0);
  [lensTable(),lensField(),{...passage,h:1}].forEach(({w,h,pixels},i)=>{
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(tex,gl.createTexture());
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,i===1?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(tex,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    gl.uniform1i(u[names[i]],i);
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lensRenderer=false;dirty=true});
  canvas.addEventListener('webglcontextrestored',()=>{lensRenderer=null;dirty=true});
  return (pose,w,h)=>{
    const {tilt,extent}=pose;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.viewport(0,0,w,h);
    gl.uniform2f(u.tilt,cos(tilt),sin(tilt));
    gl.uniform2f(u.extent,...extent);
    if(pose.worm){
      const path=passageTable(pose.time);
      if(path!==passage){
        gl.activeTexture(gl.TEXTURE2);
        gl.texSubImage2D(tex,0,0,0,path.w,1,gl.RGBA,gl.UNSIGNED_BYTE,path.pixels);
        passage=path;
      }
      gl.uniform2f(u.turn,path.cosine,path.sine);
      gl.uniform4f(u.throat,shadowImpact*throatDistance,path.aperture,path.rimScale,path.fade);
    }
    for(const name of ['right','up','back'])gl.uniform3fv(u[name],pose[name]);
    for(const name of ['opening','spin','time','worm','otherSky','stars'])gl.uniform1f(u[name],pose[name]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return canvas;
  };
}
let lensRenderer,softwareLens;
function renderLensCanvas(pose,w,h){
  const {opening,spin,time,worm,otherSky,stars,extent,tilt}=pose;
  const sampler=makeLensSampler(pose,opening,spin,time,!!worm,!!otherSky,stars);
  const canvas=softwareLens??=document.createElement('canvas');
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ink=canvas.getContext('2d'),img=ink.createImageData(w,h);
  const co=cos(tilt),si=sin(tilt);
  for(let j=0,k=0;j<h;j++){
    const y=(1-2*(j+.5)/h)*extent[1];
    for(let i=0;i<w;i++){
      const x=(2*(i+.5)/w-1)*extent[0];
      const result=sampler(x*co-y*si,x*si+y*co);
      for(let m=0;m<4;m++)img.data[k++]=result[m]*255;
    }
  }
  ink.putImageData(img,0,0);
  return canvas;
}

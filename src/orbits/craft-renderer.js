'use strict';
// Reflect a sightline in camera space, then transform it through the
// station model into the Cupola frame. Local -Y is the nadir direction.
function mirrorRay(basis,normal,x,y){
  const incident=norm([x,y,-basis.focal]);
  const v=add(incident,normal,-2*dot(incident,normal));
  const d=add(add(mul(basis.right,v[0]),basis.up,v[1]),basis.back,v[2]);
  return [-d[0],d[2],d[1]];
}
// Both paths use the same triangle mesh and projection. A depth buffer
// keeps the far panels behind the truss as the viewer turns the model.
function rasterCraft(mesh,basis,light,sunlit,n,pixels,depth){
  const v=mesh.vertices,{right,up,back}=basis;
  const origin=basis.origin||O;
  const [lx,ly,lz]=light;
  const half=norm(add(light,[0,0,1]));
  const r=n/2,screen=new Float32Array(9);
  pixels.fill(0);depth.fill(-2);
  for(let j=0;j<v.length;j+=36){
    let clipped=false;
    for(let i=0;i<3;i++){
      const k=j+12*i,x=v[k]-origin[0],y=v[k+1]-origin[1],z=v[k+2]-origin[2];
      const d=back[0]*x+back[1]*y+back[2]*z;
      const ahead=basis.distance-d;
      if(basis.origin&&ahead<min(.03,basis.distance*.22)){clipped=true;break}
      const w=basis.origin?basis.focal*r/ahead:.97*r/(1-.19*d);
      screen[i*3]=r-.5+w*(x*right[0]+y*right[1]+z*right[2]);
      screen[i*3+1]=r-.5-w*(x*up[0]+y*up[1]+z*up[2]);
      screen[i*3+2]=basis.origin?1/ahead:d;
    }
    if(clipped)continue;
    const [ax,ay,az,bx,by,bz,cx,cy,cz]=screen;
    const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
    if(abs(det)<.005)continue;
    const left=max(0,Math.ceil(min(ax,bx,cx))),last=min(n-1,floor(max(ax,bx,cx)));
    const top=max(0,Math.ceil(min(ay,by,cy))),bottom=min(n-1,floor(max(ay,by,cy)));
    if(last<left||bottom<top)continue;
    const i=j+3,x=(v[i]+v[i+12]+v[i+24])/3,y=(v[i+1]+v[i+13]+v[i+25])/3,z=(v[i+2]+v[i+14]+v[i+26])/3;
    const nz=back[0]*x+back[1]*y+back[2]*z,sign=nz>=0?1:-1;
    const nx=sign*(x*right[0]+y*right[1]+z*right[2]),ny=sign*(x*up[0]+y*up[1]+z*up[2]);
    const diffuse=sunlit*sqrt(max(0,nx*lx+ny*ly+abs(nz)*lz));
    const kind=v[j+11],solar=kind===3||kind===4;
    const mirror=kind===6&&basis.reflection&&norm([nx,ny,abs(nz)]);
    const fill=.38+.59*max(0,.65*ny-.46*nx+.61*abs(nz))+.63*diffuse;
    const spec=sunlit*max(0,half[0]*nx+half[1]*ny+half[2]*abs(nz))**26;
    const red=v[j+8]*fill*234+145*spec,green=v[j+9]*fill*248+139*spec,blue=v[j+10]*fill*269+137*spec;
    const du=v[j+18]-v[j+6],dv=v[j+30]-v[j+6],eu=v[j+19]-v[j+7],ev=v[j+31]-v[j+7];
    for(let row=top;row<=bottom;row++){
      for(let col=left;col<=last;col++){
        const s=((col-ax)*vy-(row-ay)*vx)/det,t=((row-ay)*ux-(col-ax)*uy)/det;
        if(s<-.00001||t<-.00001||s+t>1.00001)continue;
        const d=az+(bz-az)*s+(cz-az)*t,index=col+row*n;
        if(d<depth[index])continue;
        depth[index]=d;
        let stripe=0;
        if(solar||kind===5||kind===7){
          const u=(v[j+6]+s*du+t*dv)*(kind===7?9:4),w=(v[j+7]+s*eu+t*ev)*(kind===5?7:kind===7?8:12);
          if(abs(w-round(w))<.055||abs(u-round(u))<.027)stripe=solar?54:kind===7?45:-32;
        }
        const k=index*4;
        if(mirror){
          const ray=mirrorRay(basis,mirror,(col+.5)/r-1,1-(row+.5)/r);
          const light=basis.reflection(...ray);
          pixels[k]=red*.29+light[0]*.62;
          pixels[k+1]=green*.33+light[1]*.66;
          pixels[k+2]=blue*.49+light[2]*.8;
          pixels[k+3]=255;
          continue;
        }
        pixels[k]=red+stripe;pixels[k+1]=green+stripe;pixels[k+2]=blue+stripe;pixels[k+3]=255;
      }
    }
  }
}

let craftGPU,craftCPU;
function makeCraftGPU(){
  if(!gpu.gl)return null;
  const tile=document.createElement('canvas');
  const gl=tile.getContext('webgl2',{antialias:true,alpha:true,depth:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const size=1024;
  const vertex=`#version 300 es
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec2 tex;
    layout(location=3) in vec4 mat;
    uniform mat3 view,solar;
    uniform vec3 origin;
    uniform vec2 lens;
    uniform bool shadowPass;
    out vec3 N,P,projected;
    out vec2 uv;
    flat out vec4 surface;
    void main(){
      P=view*pos;
      N=view*normal;
      uv=tex;
      surface=mat;
      projected=solar*P;
      projected.z*=-1.;
      if(shadowPass)gl_Position=vec4(projected,1.);
      else if(lens.x>0.){
        vec3 q=P-view*origin;
        float w=lens.x-q.z;
        gl_Position=vec4(q.xy*lens.y,w-2.*min(.03,.22*lens.x),w);
      }else gl_Position=vec4(P.xy*.97,-P.z*.65,1.-.19*P.z);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 N,P,projected;
    in vec2 uv;
    flat in vec4 surface;
    uniform vec3 light;
    uniform float direct;
    uniform bool shadowPass;
    uniform sampler2DShadow shade;
    uniform mat3 view,planet;
    uniform vec3 origin;
    uniform vec2 lens,station;
    uniform sampler2D night;
    out vec4 color;
    vec3 glass(vec3 v){
      // Ray / sphere intersection in Earth radii. The panel is flat,
      // so its reflection moves with the approaching eye.
      vec3 d=vec3(-v.x,v.z,v.y);
      float D=station.x,disc=1.-(1.-d.y*d.y)*D*D;
      vec3 tint=vec3(.014,.032,.068);
      if(d.y>=0.)return tint;
      float band=exp(-abs(disc)*11.);
      tint+=vec3(.13,.36,.76)*band;
      if(disc<=0.)return tint;
      vec3 p=planet*(vec3(0.,D,0.)-d*(d.y*D+sqrt(disc)));
      float u=atan(p.y,p.x)/6.28318531;
      float a=asin(clamp(p.z,-1.,1.))/3.14159265;
      vec2 uv=vec2(fract(u-station.y)*15.,(51.-a*180.)/16.);
      float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      if(station.y>-2.&&edge>0.){
        float lamp=textureLod(night,uv,0.).r;
        float bloom=textureLod(night,uv,3.).r;
        tint+=vec3(1.28,.82,.41)*smoothstep(.0,.11,edge)*(max(.0,lamp-.016)+.49*bloom);
      }
      return tint+vec3(.025,.047,.091)*(.65+.35*d.z);
    }
    float meshLine(vec2 t,vec2 width){
      vec2 d=abs(fract(t+.5)-.5);
      vec2 stepSize=max(vec2(.0001),fwidth(t));
      vec2 a=1.-smoothstep(width-stepSize*.5,width+stepSize*.5,d);
      a*=min(vec2(1.),width*2./stepSize);
      return max(a.x,a.y);
    }
    float exposure(float n){
      if(n<=0.||direct<.001)return 0.;
      vec3 st=projected*.5+.5;
      st.z-=.00035+.00075*(1.-n);
      vec2 d=vec2(.00047,.00047);
      return direct*.25*(texture(shade,st+vec3(d,0.))+texture(shade,st-vec3(d,0.))+
        texture(shade,st+vec3(d.x,-d.y,0.))+texture(shade,st+vec3(-d.x,d.y,0.)));
    }
    void main(){
      if(shadowPass){color=vec4(1.);return;}
      vec3 eye=normalize((lens.x>0.?view*origin+vec3(0.,0.,lens.x):vec3(0.,0.,5.263))-P);
      vec3 n=normalize(N);
      if(dot(eye,n)<0.)n=-n;
      vec3 base=surface.rgb;
      float type=surface.a;
      bool cells=type==3.||type==4.;
      float sheen=type==0.?.1:type==5.?.19:cells?.28:.56;
      float gloss=type==2.?32.:cells?100.:48.;
      if(type==2.){
        // Uneven highlights on thermal blankets, kept in panel coordinates.
        float x=dot(uv,vec2(127.,36.)),y=dot(uv,vec2(-71.,97.));
        float fold=sin(x+2.8*sin(y*.36))*cos(y+.5*cos(x*.21));
        float w=1.-smoothstep(.7,5.,fwidth(x)+fwidth(y));
        n=normalize(n+w*.16*vec3(fold,sin(y+3.*cos(x)),cos(y)));
        base*=1.+.125*fold*w;
      }
      if(cells){
        bool amber=type==4.;
        vec2 count=vec2(4.,amber?16.:10.);
        float coarse=meshLine(uv*count,vec2(.022,.041));
        float fine=meshLine(uv*count*vec2(3.,4.),vec2(.035,.024));
        vec3 wire=amber?vec3(1.,.71,.38):vec3(.80,.86,.94);
        base*=.87+.16*sin(floor(uv.x*count.x)*1.5+floor(uv.y*count.y)*.38);
        base=mix(base,wire,clamp(.58*coarse+.19*fine,0.,1.));
        float side=smoothstep(.485,.496,max(abs(uv.y-.5),abs(uv.x-.5)));
        base=mix(base,wire,side);
      }
      if(type==5.)base*=1.-.32*meshLine(uv*vec2(2.,7.),vec2(.018,.033));
      if(type==7.)base+=.29*meshLine(uv*vec2(9.,8.),vec2(.053));
      float nl=dot(n,light),sun=exposure(nl);
      float sky=max(0.,dot(n,normalize(vec3(-.48,.69,.66))));
      float earth=max(0.,dot(n,normalize(vec3(.1,-1.,.45))));
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      vec3 bounce=vec3(.145,.18,.25)+sky*vec3(.40,.425,.465)+earth*vec3(.155,.235,.38);
      vec3 rgb=base*(bounce+sun*sqrt(max(0.,nl))*vec3(.98,.88,.76));
      float glint=pow(max(0.,dot(n,normalize(light+eye))),gloss);
      float studio=pow(sky,12.);
      rgb+=sheen*(sun*glint*vec3(1.3,1.1,.85)+studio*vec3(.21,.26,.34));
      rgb+=rim*vec3(.17,.235,.32);
      if(cells){
        vec3 v=reflect(-eye,n);
        float flash=pow(max(0.,dot(v,normalize(vec3(-.66,.16,.78)))),8.);
        rgb+=flash*vec3(.07,.18,.37)+vec3(.01,.03,.07);
      }
      if(type==6.){
        if(lens.x>0.){
          vec3 direction=transpose(view)*reflect(-eye,n);
          rgb=rgb*.29+glass(direction)*(.72+.24*rim);
        }else rgb+=vec3(.018,.11,.18)*pow(max(0.,dot(n,eye)),4.);
      }
      // Protect panel color and thermal blanket seams in direct sunlight.
      vec3 hot=max(rgb-.64,vec3(0.));
      color=vec4(min(rgb,vec3(.64))+.36*(1.-exp(-hot*2.75)),1.);
    }`;
  const prog=gl.createProgram();
  for(const [source,type] of [[vertex,gl.VERTEX_SHADER],[fragment,gl.FRAGMENT_SHADER]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(prog,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const fields=['view','solar','shadowPass','direct','light','shade','origin','lens','planet','station','night'];
  const uniform=Object.fromEntries(fields.map(k=>[k,gl.getUniformLocation(prog,k)]));
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [id,offset,k] of [[0,0,3],[1,3,3],[2,6,2],[3,8,4]]){
    gl.enableVertexAttribArray(id);
    gl.vertexAttribPointer(id,k,gl.FLOAT,false,48,offset*4);
  }
  const frame=gl.createFramebuffer(),tex=gl.createTexture(),target=gl.TEXTURE_2D;
  gl.bindTexture(target,tex);
  gl.texStorage2D(target,1,gl.DEPTH_COMPONENT24,size,size);
  for(const [field,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]]){
    gl.texParameteri(target,field,value);
  }
  gl.uniform1i(uniform.shade,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,target,tex,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Unavailable shadow map');
  gl.uniform1i(uniform.night,1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(target,gl.createTexture());
  gl.texImage2D(target,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(1));
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.DEPTH_TEST);
  const matrix=(a,b,c)=>[a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2]];
  let current,lightsVersion;
  tile.addEventListener('webglcontextlost',e=>{e.preventDefault();craftGPU=false;dirty=true});
  tile.addEventListener('webglcontextrestored',()=>{craftGPU=undefined;dirty=true});
  return (mesh,basis,light,sunlit,n)=>{
    if(tile.width!==n)tile.width=tile.height=n;
    if(mesh!==current){
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
      current=mesh;
    }
    const x=norm(cross(abs(light[1])>.95?[1,0,0]:[0,1,0],light));
    gl.uniformMatrix3fv(uniform.view,false,matrix(basis.right,basis.up,basis.back));
    gl.uniformMatrix3fv(uniform.solar,false,matrix(x,cross(light,x),light));
    gl.uniform3fv(uniform.light,light);
    gl.uniform3fv(uniform.origin,basis.origin||O);
    gl.uniform2f(uniform.lens,basis.distance||0,basis.focal||0);
    const sky=basis.sky;
    if(sky){
      if(dawnGrid.image&&lightsVersion!==dawnGrid.version){
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(target,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,dawnGrid.image);
        gl.generateMipmap(target);
        gl.activeTexture(gl.TEXTURE0);
        lightsVersion=dawnGrid.version;
      }
      gl.uniformMatrix3fv(uniform.planet,false,matrix(sky.front,sky.east,sky.north));
      gl.uniform2f(uniform.station,sky.distance/orbitEarthRadius,dawnGrid.image?dawnGrid.west/360:-2);
    }
    gl.uniform1f(uniform.direct,sunlit);
    if(sunlit>.001){
      gl.bindTexture(target,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
      gl.viewport(0,0,size,size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(uniform.shadowPass,1);
      gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/12);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(target,tex);
    gl.viewport(0,0,n,n);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniform.shadowPass,0);
    gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/12);
    return tile;
  };
}
function craftOffset({pivot},basis,mag){
  const k=.97*smooth((mag-1)/1.75)/(1-.19*dot(basis.back,pivot));
  return {x:-k*dot(pivot,basis.right),y:k*dot(pivot,basis.up)};
}
function paintCraft(o,p,r,source,sunlit,boarding){
  const initial=orbitPose(),basis=boarding||craftBasis(o,state.yaw-initial.yaw,state.pitch-initial.pitch);
  const mesh=craftMesh(o);
  if(craftGPU===undefined){
    try{craftGPU=makeCraftGPU()||false}
    catch(err){console.warn('Using Canvas for the spacecraft',err);craftGPU=false}
  }
  const n=clamp(Math.ceil(r*max(1.5,DPR)*2/64)*64,128,craftGPU?1408:visitInMotion()?448:896);
  let raster;
  if(craftGPU)raster=craftGPU(mesh,basis,source,sunlit,n);
  else{
    if(!craftCPU||craftCPU.n!==n){
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=n;
      const ctx=canvas.getContext('2d');
      craftCPU={n,canvas,ctx,buffer:ctx.createImageData(n,n),depth:new Float32Array(n*n)};
    }
    const {canvas,ctx,buffer,depth}=craftCPU;
    if(basis.sky){
      const near=dawnGrid.image&&{...globeField(dawnGrid),west:dawnGrid.west};
      basis.reflection=cupolaSurface(basis.sky,{near});
    }
    rasterCraft(mesh,basis,source,sunlit,n,buffer.data,depth);
    ctx.putImageData(buffer,0,0);raster=canvas;
  }
  const offset=craftOffset(mesh,basis,boarding?lerp(visit.mag,1,boarding.centered):visit.mag);
  pen.drawImage(raster,p.x+r*(offset.x-1),p.y+r*(offset.y-1),r*2,r*2);
}

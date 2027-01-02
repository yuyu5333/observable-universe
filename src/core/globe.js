'use strict';
// Inverse orthographic projection for local globes. The basis is shared by
// the map shaders, the software path, landing markers and the altimeter.
function globeView(c,frame,sun){
  const local=v=>[dot(c.right,v),dot(c.up,v),dot(c.back,v)];
  return {east:local(frame.east),north:local(frame.north),front:local(frame.front),sun:local(sun)};
}
function globeRay(c,x,y){
  const z2=1-x*x-y*y;
  return z2<0?null:add(add(mul(c.right,x),c.up,y),c.back,sqrt(z2));
}
function globePose(front){
  return {yaw:shortAngle(Math.atan2(front[0],front[2])-1.38),pitch:Math.atan2(front[1],hypot(front[0],front[2]))-.43,orbit:0};
}
function planetReticle(p){
  const draw=()=>{
    pen.beginPath();
    for(let j=0;j<4;j++){
      const a=cos(j*PI/2),b=sin(j*PI/2);
      pen.moveTo(p.x+4*a,p.y+4*b);pen.lineTo(p.x+9*a,p.y+9*b);
    }
    pen.stroke();
  };
  pen.lineCap='round';
  pen.lineWidth=3;pen.strokeStyle='#090f1ec9';draw();
  pen.lineWidth=1.25;pen.strokeStyle='#edfffb';draw();
}
function surfaceNormal(frame,site){
  if(!site)return frame.front;
  const a=site.lon*RAD,b=site.lat*RAD;
  const equator=add(mul(frame.front,cos(a)),frame.east,sin(a));
  return add(mul(equator,cos(b)),frame.north,sin(b));
}

// Bilinear filtering wraps around longitude and clamps at both poles.
function globeSample(map,u,v,channel=0,stride=1){
  const {data,w,h}=map;
  const x=(u-floor(u))*w-.5,y=clamp(v*h-.5,0,h-1);
  const i=floor(x),j=floor(y),a=(j*w+(i+w)%w)*stride+channel;
  const b=(j*w+(i+1)%w)*stride+channel,r=j===h-1?0:w*stride;
  return lerp(lerp(data[a],data[b],x-i),lerp(data[a+r],data[b+r],x-i),y-j);
}

// Work in a polar disk so both sides of the meridian and all longitudes
// at the pole are neighbors. Interpolate only display colors. OPAL keeps
// its measurements separately and the moons keep coverage in alpha.
function extendPolarColors({w,h,data},[northRows,southRows],channels=4){
  const size=128;
  for(const south of [false,true]){
    const rows=south?southRows:northRows;
    if(!rows)continue;
    const span=rows+8;
    const grid={w:size,h:size,data:new Float32Array(size*size*4)};
    const weight=new Uint32Array(size*size);
    const missing=(i,d)=>channels===4?d<rows:!data[i+3];
    for(const fill of [false,true]){
      for(let x=0;x<w;x++){
        const angle=(x+.5)*TAU/w,dx=cos(angle)/(2*span),dy=sin(angle)/(2*span);
        for(let d=0;d<(fill?rows:span);d++){
          const y=south?h-1-d:d,i=4*(y*w+x);
          if(missing(i,d)!==fill)continue;
          const u=.5+d*dx,v=.5+d*dy;
          if(fill){
            for(let c=0;c<channels;c++)data[i+c]=round(globeSample(grid,u,v,c,4));
          }else{
            // Keep JPEG edge ringing out of the inferred colors.
            if(channels===3&&(
              d<2||!data[i-8*w+3]||!data[i+8*w+3]||
              !data[4*(y*w+(x+w-2)%w)+3]||!data[4*(y*w+(x+2)%w)+3]
            ))continue;
            const j=floor(v*size)*size+floor(u*size);
            for(let c=0;c<channels;c++)grid.data[j*4+c]+=data[i+c];
            weight[j]++;
          }
        }
      }
      if(!fill)fillPolarGrid(grid,weight);
    }
  }
}

// Seed holes from a progressively coarser grid, then diffuse local
// colors inward. Known cells stay fixed through all relaxation steps.
function fillPolarGrid(grid,weight){
  const {w,data}=grid;
  const n=w/2,coarse={w:n,h:n,data:new Float32Array(w*w)},count=new Uint32Array(n*n);
  for(let i=0;i<w*w;i++)if(weight[i]){
    const j=(floor(i/w)>>1)*n+((i%w)>>1);
    for(let c=0;c<4;c++){
      data[4*i+c]/=weight[i];
      coarse.data[4*j+c]+=data[4*i+c];
    }
    count[j]++;
  }
  if(w<=2){
    if(count[0])for(let i=0;i<4;i++)if(!weight[i]){
      for(let c=0;c<4;c++)data[4*i+c]=coarse.data[c]/count[0];
    }
    return;
  }
  fillPolarGrid(coarse,count);
  for(let i=0;i<w*w;i++)if(!weight[i]){
    for(let c=0;c<4;c++)data[4*i+c]=globeSample(coarse,(i%w+.5)/w,(floor(i/w)+.5)/w,c,4);
  }
  for(let pass=0;pass<6;pass++){
    for(let i=w+1;i<w*(w-1)-1;i++)if(!weight[i]&&i%w&&i%w!==w-1){
      for(let j=4*i;j<4*i+4;j++)data[j]=.25*(data[j-4]+data[j+4]+data[j-4*w]+data[j+4*w]);
    }
  }
}

function globeSource(map,limit){
  if(map.width<=limit)return map.image;
  const c=document.createElement('canvas');
  c.width=limit;c.height=limit/2;
  const ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(map.image,0,0,c.width,c.height);
  return c;
}
function globeField(map,color=false,limit=2048){
  if(!map.image)return null;
  if(map.field)return map.field;
  const canvas=document.createElement('canvas');
  const w=canvas.width=min(map.width,limit);
  const h=canvas.height=map.width===w?map.height:w/2;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(map.image,0,0,w,h);
  const rgba=ctx.getImageData(0,0,w,h).data;
  const data=color?rgba:Uint8Array.from({length:w*h},(_,i)=>rgba[i*4]);
  return map.field={w,h,data};
}
const globeExtent=1.085;
function globeTextureSize(radius,hardware){
  const d=2*radius*globeExtent*(DPR||1);
  if(!hardware&&visitInMotion())return radius<90?154:radius<225?260:350;
  return (hardware?[208,352,544,768,1024,1344]:[208,352,544,768]).find(x=>d<=x)||(hardware?1536:892);
}
function makeGlobeCanvas(sampler,extent=globeExtent){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  let buffer;
  return (view,layer,n)=>{
    if(canvas.width!==n||!buffer){
      canvas.width=canvas.height=n;buffer=ctx.createImageData(n,n);
    }
    const data=buffer.data;
    const span=view.extent||extent;
    const sample=sampler(view,layer,2*span/n);
    for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
      data.set(sample(((i+.5)*2/n-1)*span,(1-(j+.5)*2/n)*span),k);
    }
    ctx.putImageData(buffer,0,0);
    return canvas;
  };
}


function makeGlobeGPU(fragment,entries,layers,contextChanged,extent=globeExtent,extraUniforms){
  if(!gpu.gl)return null;
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,
    premultipliedAlpha:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const vertex=`#version 300 es
    out vec2 point;
    uniform float extent;
    void main(){
      vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;
      point=q*extent;
      gl_Position=vec4(q,0.,1.);
    }`;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const span=loc('extent');
  const size=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const limit=min(size,mobile()?2560:4096);
  const textures=entries.map(([name,map,format],i)=>{
    gl.uniform1i(loc(name),i);
    gl.activeTexture(gl.TEXTURE0+i);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,map.clamp?gl.CLAMP_TO_EDGE:gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,map.repeatY?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([0]));
    return {tex,map,format,unit:gl.TEXTURE0+i};
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();contextChanged(false);
  });
  canvas.addEventListener('webglcontextrestored',()=>{contextChanged(undefined)});
  const axes=['east','north','front','sun'].map(name=>[name,loc(name)]);
  const mode=loc('mode'),probe=loc('probe');
  const applyExtra=extraUniforms?.(gl,loc);
  return (view,layer,n)=>{
    const target=gl.TEXTURE_2D;
    for(const record of textures){
      const {map,format,unit,tex}=record;
      const version=map.version||1;
      if(record.ready===version)continue;
      gl.activeTexture(unit);gl.bindTexture(target,tex);
      if(format==='packed'){
        if(!map.field)continue;
        const {w,h,data}=map.field;
        if(w>size||h>size)throw Error('Grid exceeds the texture limit');
        gl.texImage2D(target,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      }else{
        if(!map.image)continue;
        const color=format==='color';
        const source=globeSource(map,limit);
        gl.texImage2D(target,0,color?gl.RGBA8:gl.R8,color?gl.RGBA:gl.RED,gl.UNSIGNED_BYTE,source);
      }
      gl.generateMipmap(target);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Could not upload '+map.id);
      record.ready=version;
    }
    const height=view.screenHeight||n;
    if(canvas.width!==n)canvas.width=n;
    if(canvas.height!==height)canvas.height=height;
    gl.viewport(0,0,n,height);
    gl.uniform1f(span,view.extent||extent);
    for(const [name,location] of axes)gl.uniform3fv(location,view[name]);
    gl.uniform1i(mode,layers.indexOf(layer));
    if(probe)gl.uniform1f(probe,view.probe||0);
    applyExtra?.(view);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return canvas;
  };
}

// One cached offscreen surface per planet. If WebGL is unavailable or a
// context is lost, the Canvas path uses the same angles and source data.
function paintGlobe(cache,p,view,layer,version,ctx=pen){
  if(cache.gpu===undefined){
    const contextChanged=renderer=>{cache.gpu=renderer;cache.key=null;dirty=true};
    try{cache.gpu=cache.hardware(contextChanged)||false}
    catch(error){console.warn('Using the Canvas globe',error);cache.gpu=false}
  }
  const extent=view.extent||cache.extent||globeExtent;
  const scale=p.size*extent/globeExtent;
  const n=globeTextureSize(scale,!!cache.gpu);
  const key=[layer,version,n,extent,...view.front,...view.north,...view.sun,view.probe||0,view.inverseDistance||0,!!cache.gpu].join('|');
  if(cache.key!==key){
    if(cache.gpu){
      try{cache.raster=cache.gpu(view,layer,n)}
      catch(error){console.warn('Using the Canvas globe',error);cache.gpu=false;dirty=true}
    }
    if(!cache.gpu){
      cache.cpu||=makeGlobeCanvas(cache.software,extent);
      cache.raster=cache.cpu(view,layer,globeTextureSize(scale,false));
    }
    cache.key=key;
  }
  const r=p.size*extent;
  ctx.drawImage(cache.raster,p.x-r,p.y-r,2*r,2*r);
}

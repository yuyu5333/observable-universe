'use strict';
// Short-lived WebGL2 surface. Drawing into the same 2D composition surface
// lets the software renderer take over without replacing any controls.
function voyageGrain(size,seed){
  const rand=rng(seed);
  return Uint8Array.from({length:size*size},()=>floor(rand()*256));
}
const voyageQuad=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
function voyageGPU(aa=false){
  const surface=document.createElement('canvas');
  const gl=surface.getContext('webgl2',{alpha:true,antialias:aa,premultipliedAlpha:true,preserveDrawingBuffer:false});
  if(!gl)return null;
  const tracked=[];
  const keep=(name,value)=>{tracked.push([name,value]);return value};
  const release=()=>{
    for(const [name,obj] of tracked)gl['delete'+name](obj);
    tracked.length=0;surface.width=surface.height=1;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  function program(vertex,fragment){
    const id=keep('Program',gl.createProgram());
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
        const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);release();throw Error(message);
      }
      gl.attachShader(id,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)){
      const message=gl.getProgramInfoLog(id);release();throw Error(message);
    }
    gl.useProgram(id);
    const loc={};
    for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(id,i).name;
      loc[name.replace('[0]','')]=gl.getUniformLocation(id,name);
    }
    return {id,loc};
  }
  function texture(index,w,h,pixels,mono=false,tile=false,nearest=false){
    const tex=keep('Texture',gl.createTexture());
    gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,mono?gl.R8:gl.RGBA8,w,h,0,mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,tile?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,nearest?gl.NEAREST:gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,nearest?gl.NEAREST:gl.LINEAR);
    if(!nearest)gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  function start(w,h,ratio=1){
    const width=max(1,round(w*ratio)),height=max(1,round(h*ratio));
    if(surface.width!==width||surface.height!==height){surface.width=width;surface.height=height}
    gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  function buffer(data,mode=gl.STATIC_DRAW){
    const b=keep('Buffer',gl.createBuffer());
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,mode);
    return b;
  }
  function attribute(slot,count,stride,offset,divisor=0){
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,count,gl.FLOAT,false,stride*4,offset*4);
    gl.vertexAttribDivisor(slot,divisor);
  }
  return {gl,keep,start,surface,program,texture,buffer,attribute,dispose:release,lost:()=>gl.isContextLost()};
}

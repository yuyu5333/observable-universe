'use strict';
// A second shadow map covers just 3.6 m. Mapping the whole comet into
// the same texture would lose the lander and its three thin struts.
function philaeGPU(kit,f){
  const mesh=f.craft;
  const {gl,program,keep}=kit;
  const lander=program(`#version 300 es
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 color;
    layout(location=3) in vec2 uv;
    uniform vec3 offset;
    uniform mat3 pose,frame;
    uniform vec4 clip;
    out vec3 n,v,local,raw;
    out vec4 material;
    out vec2 panel;
    void main(){
      vec3 p=pose*vertex;
      n=pose*normal;local=p;raw=vertex;
      v=p+offset;
      material=color;panel=uv;
      vec3 t=(v*frame)*.001;
      gl_Position=vec4(t.xy*clip.xy+clip.zw*t.z,1.00004*t.z-.0024,t.z);
    }`,`#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 n,v,local,raw;
    in vec4 material;
    in vec2 panel;
    uniform vec3 sun,origin;
    uniform mat3 solar;
    uniform sampler2DShadow shade,selfDepth;
    uniform bool shadowed;
    out vec4 frag;
    void main(){
      vec3 eye=normalize(-v),base=normalize(n);
      vec3 normal=dot(eye,base)<0.?-base:base;
      float rough=material.a;
      vec3 albedo=material.rgb;
      vec2 a=abs(fract(panel)-.5);
      vec2 delta=clamp(fwidth(panel),vec2(.001),vec2(.43));
      vec2 grid=smoothstep(.44-delta,.495+delta,a);
      float grazing=pow(1.-max(0.,dot(normal,eye)),3.);
      if(panel.x>0.){
        float bus=1.-smoothstep(.0,.012+delta.x,a.x);
        albedo+=vec3(.035,.061,.155)*grazing;
        albedo+=vec3(.29,.28,.245)*max(max(grid.x,grid.y),bus*.43);
        albedo+=vec3(.025,.036,.1)*cos(7.*panel.x);
      }
      if(albedo.r>albedo.b*1.2){
        float foil=sin(dot(raw,vec3(177.,219.,120.))+.83*sin(raw.z*342.))*
                   sin(dot(raw,vec3(143.,-50.,289.)));
        albedo*=.98+.12*foil;
        normal=normalize(normal+vec3(foil*.16,foil*.09,foil*.04));
      }
      float d=max(0.,dot(normal,sun));
      vec3 halfDir=normalize(eye+sun);
      float specular=pow(max(0.,dot(halfDir,normal)),mix(13.,105.,rough))*rough;
      vec3 occlusion=(origin*solar)*vec3(1.,1.,-1.)/6.4+.5;
      float lit=texture(shade,occlusion-vec3(0.,0.,.00013));
      if(shadowed){
        vec3 pos=local*solar;
        lit*=.13+.87*texture(selfDepth,vec3(pos.xy/3.6+.5,.5-.25*pos.z-.003-.005*(1.-d)));
      }
      vec3 day=albedo*vec3(.95,.864,.817)*sqrt(d)+vec3(1.,.91,.78)*specular;
      vec3 fill=albedo*vec3(.19,.226,.29)+vec3(.064,.083,.116)*grazing;
      vec3 hdr=day*lit+fill;
      frag=vec4(hdr/(1.+max(vec3(0.),hdr-.74)*.79),1.);
    }`);
  const shadow=program(`#version 300 es
    layout(location=0) in vec3 vertex;
    uniform mat3 pose,solar;
    void main(){
      vec3 p=(pose*vertex)*solar;
      gl_Position=vec4(p.xy/1.8,-p.z*.5,1.);
    }`,`#version 300 es
    precision highp float;
    void main(){}`);
  const vao=keep('VertexArray',gl.createVertexArray());
  gl.bindVertexArray(vao);kit.buffer(mesh);
  kit.attribute(0,3,12,0);kit.attribute(1,3,12,3);
  kit.attribute(2,4,12,6);kit.attribute(3,2,12,10);
  kit.texture(3,256,256,philaeStoneField(256),false,true);
  function shadowTarget(unit,size){
    const depth=keep('Texture',gl.createTexture());
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,depth);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const fb=keep('Framebuffer',gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return ready?fb:null;
  }
  const size=384,fb=shadowTarget(2,size),tile=shadowTarget(4,768),ready=!!(fb&&tile);
  function use(pass,p,light){
    const {front,left,up}=p.pose;
    gl.disable(gl.CULL_FACE);
    gl.useProgram(pass.id);gl.bindVertexArray(vao);
    gl.uniformMatrix3fv(pass.loc.pose,false,[...front,...left,...up]);
    gl.uniformMatrix3fv(pass.loc.solar,false,light);
  }
  return {rocks:philaeStones(f),tile,
    cast(p,light){
      if(!ready)return false;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);
      use(shadow,p,light);
      gl.drawArrays(gl.TRIANGLES,0,mesh.length/12);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      return true;
    },
    draw(p,c,light){
      if(p.cam!=='chase')return;
      use(lander,p,light);
      const u=lander.loc;
      gl.uniformMatrix3fv(u.frame,false,[...c.right,...c.up,...c.forward]);
      gl.uniform4fv(u.clip,cometClip(c));gl.uniform3fv(u.sun,p.sun);
      gl.uniform3fv(u.origin,p.center);gl.uniform1i(u.shade,1);
      const shadows=ready&&p.time>26;
      gl.uniform1i(u.selfDepth,shadows?2:1);gl.uniform1i(u.shadowed,shadows?1:0);
      gl.uniform3fv(u.offset,mul(add(p.center,c.eye,-1),1000));
      gl.drawArrays(gl.TRIANGLES,0,mesh.length/12);
    }
  };
}

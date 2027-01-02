'use strict';
// Draw the solid body over the planet, then submit the translucent sheet
// with the same depth projection. The sheet may cross in front of the body.
function gapNear(distance){return .15*distance}
function gapShaderStages(){
  const shadow=`
uniform highp sampler2DShadow terrainShadow;
uniform mat3 lightFrame;
uniform float extent;
float sunlight(vec3 p,float bias){
  vec3 uvw=vec3(.5)+p*lightFrame*vec3(.5,.5,-.5)/extent;
  if(any(lessThan(uvw.xy,vec2(.0)))||any(greaterThan(uvw.xy,vec2(1.))))return 1.;
  uvw.z=clamp(uvw.z-bias,0.,.99999);
  vec3 off=vec3(.00091,0.,0.);
  float lit=texture(terrainShadow,uvw)*2.;
  lit+=texture(terrainShadow,uvw+off)+texture(terrainShadow,uvw-off);
  lit+=texture(terrainShadow,uvw+off.yxz)+texture(terrainShadow,uvw-off.yxz);
  return lit/6.;
}`;
  return {
    shadow:`#version 300 es
layout(location=0) in vec3 vertex;
uniform mat3 lightFrame;
uniform float extent;
void main(){gl_Position=vec4(vertex*lightFrame*vec3(1.,1.,-1.)/extent,1.);}`,
    empty:`#version 300 es
precision highp float;
void main(){}`,
    geometry:`#version 300 es
layout(location=0) in vec3 vertex;
layout(location=1) in vec3 normal;
layout(location=2) in float fill;
uniform mat3 frame;
uniform vec4 projection;
uniform vec3 origin;
uniform float nearPlane;
out vec3 ground,ns;
out float ao;
void main(){
  vec3 v=vertex*frame+origin;
  gl_Position=vec4(v.xy*projection.xy+v.z*projection.zw,v.z-2.*nearPlane,v.z);
  ground=vertex;ns=normal;ao=fill;
}`,
    surface:`#version 300 es
precision highp float;
uniform highp sampler3D relief;
uniform vec3 sun,center;
in vec3 ground,ns;
in float ao;
out vec4 color;
${shadow}
float grit(vec3 p){return texture(relief,p).r-.5;}
void main(){
  vec3 n=normalize(ns),v=normalize(-center-ground);
  vec3 coord=ground/extent;
  // This is a material, not additional shape data. Break up the dust
  // with sparse shallow seams. Keep the equatorial deposits smoother.
  float hills=grit(coord*.21);
  float dust=grit(coord*1.45);
  float fine=grit(coord*5.27);
  float ridge=1.-smoothstep(.052,.2,abs(coord.y));
  float plate=grit(coord*.058);
  vec3 q=coord+.011*hills+.057*plate;
  float l=dot(q,vec3(1.11,.41,.77))+.38*plate;
  float w=dot(q,vec3(-.42,.83,.06))-.18*plate;
  float seam=smoothstep(.12,.37,abs(plate))*(1.-smoothstep(.001,.019,abs(fract(l*2.8+.5)-.5)*.357));
  float scrape=smoothstep(-.23,.24,plate)*(1.-smoothstep(.0,.011,abs(fract(w*5.6+.5)-.5)*.1786));
  float chip=(extent<8.?.22:.68)*mix(.94,.28,ridge)*(seam+.68*scrape);
  float layer=grit(q*vec3(.15,1.5,.24));
  float t=plate*.79+hills*.38+dust*.11+fine*.032+layer*.083-chip*.30;
  vec3 dp=dFdx(coord),dq=dFdy(coord);
  vec3 b=cross(dq,n),a=cross(n,dp);
  float det=dot(dp,b);
  vec3 slope=(b*dFdx(t)+a*dFdy(t))*sign(det)/max(.0000001,abs(det));
  float mu0=abs(dot(normalize(cross(dp,dq)),sun));
  n=normalize(n-slope*mix(.0084,.004,ridge));
  float mu=max(0.,dot(n,sun)),view=clamp(dot(v,n),0.,1.);
  // Filtered shadow samples cover a wider depth range at grazing angles.
  float lit=sunlight(ground,.00075+.00186*sqrt(max(0.,1.-mu0*mu0))/max(.074,mu0));
  float diffuse=(.56*sqrt(mu)+.48*mu/(mu+view+.12))*lit;
  vec3 rock=mix(vec3(.79,.765,.73),vec3(1.017,1.,.962),clamp(.52+plate*.34+ridge*.25,.0,1.));
  float patina=clamp(.985+hills*.042+dust*.046+fine*.068+layer*.018-chip*.09,.75,1.2);
  vec3 sky=vec3(.071,.09,.125)+.078*max(-n.z,0.)*vec3(1.,.86,.67)+.033*abs(n.y);
  float edge=pow(1.-view,3.)*(.063+.105*lit*mu);
  vec3 rgb=rock*patina*(vec3(1.02,.988,.938)*diffuse+sky)*mix(.47,1.06,ao);
  rgb+=vec3(.74,.82,1.)*edge;
  color=vec4(rgb,1.);
}`,
    rings:`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 result;
uniform mat3 frame;
uniform vec4 screen;
uniform vec3 eye,sun,center;
uniform float nearPlane,halfGap;
uniform sampler2D bands,grain;
uniform highp sampler2D stream;
uniform int starts[18];
const float k=${oblate.toFixed(10)},r0=60268.;
${ringSampling}
${shadow}
float radialOffset(float x,float z){
  if(halfGap<=0.)return 0.;
  float edge=abs(z)/halfGap;
  vec2 pos=vec2(x,z)/halfGap;
  if(edge<.23||edge>3.||abs(pos.x)>=40.)return 0.;
  float width=float(textureSize(stream,0).x-1);
  float u=(.5-sign(z)*pos.x/80.)*width;
  int i=min(int(width)-1,int(u));
  float shift=mix(texelFetch(stream,ivec2(i,0),0).r,texelFetch(stream,ivec2(i+1,0),0).r,fract(u));
  return shift*sign(z)*smoothstep(.23,.62,edge)*(1.-smoothstep(1.45,3.,edge));
}
void main(){
  vec2 q=(uv-screen.xy)*screen.zw;
  vec3 ray=normalize(frame*vec3(q,1.));
  float d=-eye.y/(abs(ray.y)<1e-9?1e-9:ray.y);
  vec3 hit=eye+ray*d,relative=ray*d-center;
  float r=length(hit.xz);
  float rad=r-radialOffset(hit.x,r-eye.z-center.z);
  float width=min(7300.,.65*fwidth(rad));
  float depth=opacity(rad,width);
  vec2 texturePos=relative.xz;
  float clumps=texture(grain,texturePos*vec2(.08,.21)).r-.5;
  float fine=texture(grain,texturePos*vec2(.52,1.15)).r-.5;
  float stripes=texture(grain,texturePos*vec2(.0007,.018)).r-.5;
  if(d<=.0||r<72000.||r>142500.)discard;
  vec3 o=eye/r0;
  float a=1.+k*ray.y*ray.y,b=dot(o,ray)+k*o.y*ray.y;
  float disc=b*b-a*(dot(o,o)+k*o.y*o.y-1.);
  if(b<0.&&disc>0.&&d/r0>(-b-sqrt(disc))/a)discard;
  float angle=max(.055,abs(ray.y));
  float alpha=(1.-pow(max(.0,1.-depth),1./angle))*smoothstep(.0,.004,abs(eye.y));
  float sunlightDot=dot(hit,sun);
  float sep=r*r-sunlightDot*sunlightDot/(1.+k*sun.y*sun.y);
  float dark=sunlightDot<0.?1.-smoothstep(.982,1.018,sep/(r0*r0)):0.;
  float lit=sunlight(relative,.0008);
  float light=(.42+.51*sqrt(depth))*(eye.y>0.?1.:.5)*mix(.19,1.,lit)*(1.-.91*dark);
  float structure=clamp(.991+.25*clumps+.39*fine+.22*stripes,.51,1.33);
  vec3 ice=mix(vec3(.77,.79,.87),vec3(.97,.898,.806),smoothstep(.06,.7,depth));
  gl_FragDepth=clamp(1.-nearPlane/(d*dot(ray,frame[2])),0.,1.);
  result=vec4(ice*alpha*light*structure,alpha);
}`
  };
}

function makeGapGPU(kit,starts){
  const {gl,program,keep}=kit,sources=gapShaderStages();
  const cast=program(sources.shadow,sources.empty);
  const solid=program(sources.geometry,sources.surface);
  const film=program(voyageQuad,sources.rings);
  const vao=keep('VertexArray',gl.createVertexArray());
  gl.bindVertexArray(vao);
  const vertices=kit.buffer(0);
  kit.attribute(0,3,7,0);kit.attribute(1,3,7,3);kit.attribute(2,1,7,6);
  const indices=keep('Buffer',gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  const surface=keep('Texture',gl.createTexture());
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_3D,surface);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,voyageGrain(512,9075));
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const map=keep('Texture',gl.createTexture()),size=1024;
  gl.activeTexture(gl.TEXTURE4);
  gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const target=keep('Framebuffer',gl.createFramebuffer());
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth target not available');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const stream=keep('Texture',gl.createTexture());
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,stream);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const flat=new Float32Array(2);
  gl.useProgram(solid.id);gl.uniform1i(solid.loc.relief,3);gl.uniform1i(solid.loc.terrainShadow,4);
  gl.useProgram(film.id);gl.uniform1i(film.loc.bands,1);gl.uniform1i(film.loc.grain,2);
  gl.uniform1i(film.loc.terrainShadow,4);gl.uniform1i(film.loc.stream,5);
  gl.uniform1iv(film.loc.starts,starts);
  let current=null,profile=null;
  return (c,basis,wake)=>{
    const {mesh,center,range}=c.body,nearPlane=gapNear(range);
    const {x,y}=bodyShadowFrame(c.sun);
    const lightFrame=[...x,...y,...c.sun];
    const extent=mesh.limit*1.04;
    const samples=wake?.samples||flat;
    if(profile!==samples){
      gl.activeTexture(gl.TEXTURE5);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,samples.length,1,0,gl.RED,gl.FLOAT,samples);
      profile=samples;
    }
    gl.bindVertexArray(vao);
    if(current!==mesh){
      gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.faces,gl.STATIC_DRAW);
      current=mesh;
    }
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
    function uniforms(pass){
      gl.useProgram(pass.id);
      const u=pass.loc;
      gl.uniformMatrix3fv(u.lightFrame,false,lightFrame);gl.uniform1f(u.extent,extent);
      if(pass!==cast){
        gl.uniform3fv(u.sun,c.sun);gl.uniform3fv(u.center,center);
        gl.uniformMatrix3fv(u.frame,false,basis);
        gl.uniform1f(u.nearPlane,nearPlane);
      }
      return u;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,size,size);
    gl.clear(gl.DEPTH_BUFFER_BIT);uniforms(cast);
    gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_SHORT,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,kit.surface.width,kit.surface.height);
    const m=uniforms(solid);
    gl.uniform3f(m.origin,dot(center,c.right),dot(center,c.up),dot(center,c.forward));
    gl.uniform4f(m.projection,2*c.focal/c.w,2*c.focal/c.h,2*c.cx/c.w-1,1-2*c.cy/c.h);
    gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    const u=uniforms(film);
    gl.uniform1f(u.halfGap,wake?.half||0);gl.uniform3fv(u.eye,c.eye);
    gl.uniform4f(u.screen,c.cx/c.w,1-c.cy/c.h,c.w/c.focal,c.h/c.focal);
    gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.BLEND);
  };
}

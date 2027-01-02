'use strict';
function stellarFrameMatrix(c,v){
  const axes=voyageAxes({yaw:c.yaw+v.spin,pitch:c.pitch+.07*sin(.3*v.spin),roll:.16});
  return [...axes.right,...axes.up,...mul(axes.forward,-1)];
}
function starLoops(){
  const rand=rng(148910);
  const rows=new Float32Array(72*8);
  for(let i=0;i<72;i++){
    const a=rand()*TAU,y=(rand()<.5?-1:1)*(.08+rand()*.7),r=sqrt(1-y*y);
    rows.set([r*cos(a),y,r*sin(a),.025+pow(rand(),2.05)*.34,rand()*TAU,.02+rand()*.047,rand(),rand()],i*8);
  }
  return rows;
}
function stellarPixelShader(){
  return `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 screen,center,head;
uniform float radius,time,giant,cold,disk,wind,shell,flash,shock,remnant,massive,exposed,expansion;
uniform vec3 tint;
uniform mat3 frame,shellFrame;
uniform sampler3D grain;
uniform bool core;
in vec2 uv;
out vec4 result;
${lifeSurfaceGLSL}
${lifeRemnantGLSL}
void main(){
  vec2 q=(uv-center)*screen,local=q/radius;
  float r=length(local),d=length(q);
  vec3 sky=vec3(0.);
  vec4 disc=vec4(0.);
  float cover=0.;
  if(disk>.001&&!core){
    disc=nursery(q)*disk;
    vec2 swirl=turn(head.x*.21)*q;
    vec3 field=vec3(swirl*3.51,time*.029);
    float clouds=octave(field)*.65+octave(field*1.8)*.35;
    float billows=octave(field*3.+vec3(.2,clouds,clouds*.1));
    vec3 hue=mix(vec3(.18,.15,.37),vec3(.89,.32,.115),smoothstep(-.42,.44,q.x));
    sky+=hue*disk*pow(max(0.,clouds-.21),1.72)*(.15+1.47*billows)*exp(-d*.95);
    sky+=disc.rgb;
    cover=disc.a;
  }
  if(r<3.8){
    float mu=sqrt(max(.0,1.-r*r));
    sky+=corona(local,r,mu)*mix(1.,.54,exposed);
    if(wind>.001&&!core)sky+=wind*windLight(q,r);
  }
  float halo=exp(-r*1.29)+.4*exp(-r*6.);
  sky+=tint*.13*halo;
  if(shell>.001&&!core){
    float growth=smoothstep(0.,massive>.5?21.:25.,expansion);
    sky+=shell*shellLight(q,growth);
  }
  if(massive>.5&&time>78.25)sky+=blastLight(q);
  if(remnant>.001)sky+=pulsarLight(q)*remnant;
  if(exposed>.0&&core==false){
    sky+=exposed*vec3(.67,.91,1.)*(.42*exp(-d*13.)+.79*exp(-d*35.));
    sky+=exposed*vec3(.24,.57,.98)*exp(-abs(q.y)*324.)*exp(-d*9.);
  }
  sky=1.-exp(-sky);
  float fade=max(cover,max(sky.r,max(sky.g,sky.b)));
  result=vec4(sky,fade);
  float width=max(fwidth(r),.0005);
  if(r<1.+width){
    float mu=sqrt(max(.0,1.-r*r));
    vec3 n=frame*vec3(local,mu);
    vec3 surf=photosphere(n,mu);
    if(core)surf=cutaway(local,r,surf);
    if(!core&&disk>.0){
      float front=1.-smoothstep(-.018,.017,(turn(-.31-.19*sin(head.x))*q).y);
      surf=mix(surf,surf*.27+disc.rgb,front*disc.a);
    }
    surf+=vec3(1.,1.,.99)*flash;
    surf=mix(surf,vec3(.86,.975,1.),remnant*.88);
    result=mix(vec4(min(surf,vec3(1.)),1.),result,smoothstep(1.-width,1.+width,r));
  }
}`;
}
const loopVertex=`#version 300 es
layout(location=0) in vec4 origin;
layout(location=1) in vec4 sequence;
uniform mat3 frame;
uniform float time,power;
uniform vec2 center,scale;
out vec3 pos;
out float brightness;
out float edge;
void main(){
  float u=float(gl_VertexID/2)/31.;
  edge=float(gl_VertexID%2)*2.-1.;
  float age=fract(time*sequence.y+sequence.z);
  float size=origin.w*(.43+age);
  float spin=sequence.x;
  vec3 side=normalize(cross(origin.xyz,vec3(0.,1.,0.)));
  vec3 north=cross(origin.xyz,side);
  vec3 span=side*cos(spin)+north*sin(spin);
  vec3 axis=cross(span,origin.xyz);
  float arc=3.14159265*u;
  float width=(.0014+.006*sequence.w)*(.53+sin(arc));
  float wave=.036*size*sin(u*21.+time*.58)*sin(arc);
  vec3 surface=normalize(origin.xyz+span*size*cos(arc)*.72);
  vec3 n=surface*(.994+size*sin(arc)+edge*width)+axis*wave;
  n+=span*edge*width*(u-.5)*1.86;
  pos=n*frame;
  gl_Position=vec4(center+pos.xy*scale,0.,1.);
  brightness=power*(.46+sequence.w)*smoothstep(.02,.32,age)*(1.-smoothstep(.7,1.,age))*(.65+.35*sin(arc));
}`;
const loopFragment=`#version 300 es
precision highp float;
uniform vec3 tint;
in vec3 pos;
in float brightness;
in float edge;
out vec4 result;
void main(){
  if(pos.z<0.&&dot(pos.xy,pos.xy)<1.)discard;
  float k=brightness*exp(-abs(edge)*2.3);
  result=vec4(tint*k,min(1.,k));
}`;
function makeLifeGPU(){
  const kit=voyageGPU();
  if(!kit)return null;
  const {gl}=kit;
  const main=kit.program(voyageQuad,stellarPixelShader()),loops=kit.program(loopVertex,loopFragment);
  const tex=kit.keep('Texture',gl.createTexture());
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,tex);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,voyageGrain(512,352510));
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const strands=kit.keep('VertexArray',gl.createVertexArray());
  gl.bindVertexArray(strands);
  const loopsData=starLoops();
  kit.buffer(loopsData);
  kit.attribute(0,4,8,0,1);kit.attribute(1,4,8,4,1);
  gl.bindVertexArray(null);
  return {...kit,draw(ctx,c,v,frozen){
    const limit=frozen?2490000:v.shell>.05?960000:1410000;
    const ratio=min(devicePixelRatio||1,frozen?1.8:1.37,sqrt(limit/(c.w*c.h)));
    kit.start(c.w,c.h,ratio);
    const basis=stellarFrameMatrix(c,v),cx=c.cx/c.w,cy=1-c.cy/c.h;
    gl.useProgram(main.id);
    const u=main.loc;
    gl.uniformMatrix3fv(u.frame,false,basis);
    gl.uniformMatrix3fv(u.shellFrame,false,stellarShellFrame(c));
    gl.uniform2f(u.screen,c.w/c.unit,c.h/c.unit);gl.uniform2f(u.center,cx,cy);
    gl.uniform2f(u.head,c.yaw,c.pitch);
    gl.uniform1f(u.radius,c.r/c.unit);
    gl.uniform1i(u.grain,0);gl.uniform3fv(u.tint,v.tint);
    gl.uniform1f(u.massive,+v.heavy);
    gl.uniform1i(u.core,+c.core);
    for(const key of ['time','cold','giant','disk','wind','shell','flash','shock','remnant','exposed','expansion'])
      gl.uniform1f(u[key],v[key]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(!c.core&&v.exposed<1){
      gl.useProgram(loops.id);
      const b=loops.loc;
      gl.uniformMatrix3fv(b.frame,false,basis);
      gl.uniform2f(b.center,2*cx-1,2*cy-1);
      gl.uniform2f(b.scale,2*c.r/c.w,2*c.r/c.h);
      gl.uniform1f(b.time,v.time);
      gl.uniform1f(b.power,(1-v.exposed)*.83);gl.uniform3fv(b.tint,v.tint);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(strands);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,64,loopsData.length/8);
      gl.bindVertexArray(null);gl.disable(gl.BLEND);
    }
    ctx.drawImage(kit.surface,0,0,c.w,c.h);
  }};
}

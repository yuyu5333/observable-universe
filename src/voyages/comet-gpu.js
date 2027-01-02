'use strict';
function cometClip(c){return [2*c.focal/c.w,2*c.focal/c.h,2*c.cx/c.w-1,1-2*c.cy/c.h]}
const cometProjection=`
uniform vec3 eye;
uniform mat3 frame;
uniform vec4 clip;
vec4 project(vec3 p){
  vec3 t=(p-eye)*frame;
  return vec4(t.xy*clip.xy+clip.zw*t.z,1.00004*t.z-.0024,t.z);
}`;
const cometPlacement=`
layout(location=0) in vec3 position;
layout(location=3) in vec4 anchor;
layout(location=4) in vec4 orientation;
vec3 rotateBlock(vec3 p){
  vec3 u=orientation.xyz;
  return p+2.*cross(u,cross(u,p)+orientation.w*p);
}
vec3 placed(){
  return anchor.w==0.?position:anchor.xyz+rotateBlock(position)*anchor.w;
}`;
const cometRockVertex=`#version 300 es
${cometPlacement}
layout(location=1) in vec3 direction;
layout(location=2) in float fill;
out vec3 v,n;
out float light;
${cometProjection}
void main(){
  v=placed();
  n=anchor.w==0.?direction:rotateBlock(direction);
  light=anchor.w==0.?fill:.69;
  gl_Position=project(v);
}`;
const cometRockFragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
precision highp sampler3D;
uniform sampler3D grain;
uniform sampler2DShadow shade,landerDepth,nearDepth;
uniform sampler2D gravel;
uniform bool closeSurface;
uniform bool castLander;
uniform vec3 landerCenter;
uniform vec3 eye,sun;
uniform mat3 solar;
uniform float activity;
in vec3 v,n;
in float light;
out vec4 result;
float field(vec3 p){return texture(grain,p/64.).r;}
float shadow(vec3 p,float noL){
  vec3 q=(p*solar)*vec3(1.,1.,-1.)/6.4+.5;
  q.z-=.00004+.0001*(1.-noL);
  vec2 s=vec2(.00069,0.);
  return .25*(texture(shade,q+s.xyy)+texture(shade,q-s.xyy)
            +texture(shade,q+s.yxy)+texture(shade,q-s.yxy));
}
void main(){
  vec3 view=normalize(eye-v),base=normalize(n);
  vec3 dpdx=dFdx(v),dpdy=dFdy(v);
  vec3 face=normalize(cross(dpdx,dpdy));
  vec3 normal=normalize(mix(base,face,.29));
  // Wavy strata and dry crust add light on scales below the plates.
  // Every feature below the mesh resolution is illustrative.
  float region=field(v*2.25);
  vec3 p=v+vec3(region*.069,field(v*4.)*.043,0.);
  float lo=field(p*8.7),mid=field(p*23.),hi=field(p*64.);
  float fleck=field(p*162.),micro=field(p*405.),fine=field(p*1024.);
  vec3 center=mix(vec3(-.89,.37,-.29),vec3(1.48,-.51,.28),smoothstep(.29,.72,v.x));
  float elevation=length((v-center)*vec3(.9,1.,1.12));
  vec3 bed=vec3((elevation+lo*.033+mid*.014)*42.,p.z*11.,p.y*14.);
  float layer=1.-abs(2.*field(bed)-1.);
  float split=smoothstep(.74,1.,layer)*(1.-smoothstep(.25,.68,lo));
  float ridge=1.-abs(hi*2.-1.);
  float grit=smoothstep(.27,.89,region*.6+lo*.4);
  float height=.010*(lo-.5)+.0049*(mid-.5)+.00145*(layer-.5)-.00132*split
    +(.63+grit)*(.00167*(ridge-.5)+.00101*(fleck-.5)+.0004*(micro-.5)+.00019*(fine-.5));
  vec3 tx=cross(dpdy,normal),ty=cross(normal,dpdx);
  float det=dot(dpdx,tx);
  vec3 gradient=sign(det)*(dFdx(height)*tx+dFdy(height)*ty)/max(abs(det),1e-11);
  vec3 detail=normalize(normal-gradient*(.69+region*.58)*smoothstep(.018,.11,length(v-eye)));
  float tint=1.;
  if(closeSurface){
    // Continuous, mipmapped slopes at three scales. The optical detail
    // here is illustrative and stays registered to the comet.
    vec2 uv=v.yz+v.x*vec2(.162,.074);
    mat2 rotate=mat2(.8,-.6,.6,.8);
    vec3 bulk=texture(gravel,uv*52.).rgb-.5;
    vec3 soil=texture(gravel,rotate*uv*181.).rgb-.5;
    vec3 sand=texture(gravel,uv*835.).rgb-.5;
    float gain=1.-smoothstep(.047,.165,length(eye-v));
    vec2 slope=bulk.xy*.95+soil.xy*rotate*1.32+sand.xy*1.14;
    vec3 perturb=vec3(dot(slope,vec2(.162,.074)),slope);
    detail=normalize(detail+gain*(perturb-normal*dot(perturb,normal)));
    tint=mix(1.,clamp(.91+.55*bulk.z+.61*soil.z+.5*sand.z,.45,1.32),gain);
  }
  float angle=max(dot(normal,sun),0.);
  float vis=shadow(v,angle);
  if(castLander){
    vec3 pos=((v-landerCenter)*solar)*1000.;
    float edge=max(abs(pos.x),abs(pos.y));
    if(edge<26.){
      vec3 tile=vec3(pos.xy/54.+.5,.5-pos.z/6400.-.000002);
      vis=mix(texture(nearDepth,tile),vis,smoothstep(20.,26.,edge));
    }
    if(edge<1.74&&pos.z<1.8){
      vec3 coord=vec3(pos.xy/3.6+.5,clamp(.5-.25*pos.z,.001,.999));
      vis*=texture(landerDepth,coord);
    }
  }
  float l=max(dot(detail,sun),0.);
  float m=max(.05,dot(detail,view));
  float rim=pow(1.-max(dot(normal,view),0.),3.);
  float response=mix(sqrt(l),l/(.44*m+l+.13),.46)*smoothstep(-.21,.08,dot(normal,sun));
  float albedo=(.86+.27*(region-.5)+.14*(lo+mid-1.)+.12*(hi-.5)+.14*(fleck-.5)
    +.16*(micro-.5)+.15*(fine-.5)-.15*split)*light*tint;
  vec3 baseColor=mix(vec3(.72,.735,.76),vec3(1.,.87,.73),.43+.46*lo);
  vec3 direct=baseColor*1.13*albedo*response*vis;
  vec3 ambient=vec3(.093,.126,.17)*albedo*(.39+.54*light+.39*rim);
  vec3 edge=vec3(.91,.74,.52)*rim*vis*(l+.06)*.26;
  vec3 haze=vec3(.032,.062,.103)*smoothstep(.5,6.,length(eye-v))*sqrt(activity);
  result=vec4(direct+ambient+edge+haze,1.);
}`;
const cometDustVertex=`#version 300 es
layout(location=0) in vec3 source;
layout(location=1) in vec3 dir;
layout(location=2) in vec4 params;
layout(location=3) in vec2 strength;
uniform vec3 sun;
uniform float time,activity,scale,focal;
out vec4 particle;
out float kind;
${cometProjection}
void main(){
  float age=fract(params.x+time*params.y),dist=params.z*age;
  vec3 pos=source+dir*dist-sun*dist*dist*.061;
  gl_Position=project(pos);
  float z=max(.001,gl_Position.w);
  kind=strength.y;
  float direct=clamp((dot(dir,sun)+.14)*1.6,0.,1.);
  float opacity=pow(activity,.37)*strength.x*smoothstep(0.,.04,age)*(1.-age)*(.09+.91*direct);
  vec3 tone=mix(vec3(.56,.71,1.),vec3(1.,.85,.62),direct);
  float range=clamp(focal/z,12.,4200.);
  float size;
  if(kind<1.5){
    size=clamp(params.w*range*.0055,1.09,19.);
    opacity*=mix(.48,1.35,step(.5,kind))*min(1.,range*.0088);
    opacity*=.87+.13*cos(17.*time+dist*22.);
  }else{
    size=clamp((.081+dist*(kind>2.5?.41:.21))*params.w*range,1.,119.);
    opacity*=kind>2.5?.043:.168;
    tone=mix(tone,vec3(.75,.87,1.),.54);
  }
  gl_PointSize=size*scale;
  particle=vec4(tone*opacity,opacity*.89)*smoothstep(.009,.17,z);
}`;
const cometDustFragment=`#version 300 es
precision highp float;
in vec4 particle;
in float kind;
out vec4 result;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float fall=max(0.,1.-dot(d,d));
  result=particle*(kind<1.5?smoothstep(.01,.89,fall):fall*fall*fall);
}`;
// SHAP5 casts its own shadows in an orthographic pass from the Sun.
function makeCometGPU(scene){
  const kit=voyageGPU(true);
  if(!kit)return null;
  const {gl,keep,program}=kit;
  const shade=program(`#version 300 es
    ${cometPlacement}
    uniform mat3 solar;
    uniform vec3 origin;
    uniform float width;
    void main(){gl_Position=vec4(((placed()-origin)*solar)*vec3(1./width,1./width,-.3125),1.);}`,
    `#version 300 es
    precision highp float;
    void main(){}`);
  const rock=program(cometRockVertex,cometRockFragment);
  const gas=program(voyageQuad,cometGasFragment);
  const dust=program(cometDustVertex,cometDustFragment);
  const vao=()=>{
    const v=keep('VertexArray',gl.createVertexArray());
    gl.bindVertexArray(v);return v;
  };
  const solid=vao();
  let uploaded=scene.mesh,lander;
  const solidData=kit.buffer(scene.mesh.vertices);
  kit.attribute(0,3,7,0);kit.attribute(1,3,7,3);kit.attribute(2,1,7,6);
  const indices=keep('Buffer',gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,scene.mesh.faces,gl.STATIC_DRAW);
  const blocks=vao(),geometry=iceMesh(1);
  kit.buffer(geometry);
  kit.attribute(0,3,6,0);kit.attribute(1,3,6,3);
  const sources=cometBlocks(scene.mesh);
  const visible=new Float32Array(sources.length);
  const anchors=kit.buffer(sources.byteLength,gl.DYNAMIC_DRAW);
  kit.attribute(3,4,8,0,1);kit.attribute(4,4,8,4,1);
  let count=0;
  const sortBlocks=(c,set=sources)=>{
    const [x,y,z]=c.eye;
    const minSize=min(c.w,c.h)<550?1.58:1.28;
    const density=(c.focal/minSize)**2;
    count=0;
    for(let i=0;i<set.length;i+=8){
      const dx=set[i]-x,dy=set[i+1]-y,dz=set[i+2]-z;
      if(set[i+3]**2*density<dx*dx+dy*dy+dz*dz)continue;
      for(let j=0;j<8;j++)visible[count*8+j]=set[i+j];
      count++;
    }
    if(count){
      gl.bindBuffer(gl.ARRAY_BUFFER,anchors);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,visible,0,8*count);
    }
  };
  const motes=vao();
  kit.buffer(scene.dust);
  kit.attribute(0,3,12,0);kit.attribute(1,3,12,3);kit.attribute(2,4,12,6);kit.attribute(3,2,12,10);
  const grain=keep('Texture',gl.createTexture());
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,grain);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,voyageGrain(512,1533));
  gl.generateMipmap(gl.TEXTURE_3D);
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const map=keep('Texture',gl.createTexture());
  const size=1024;
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const target=keep('Framebuffer',gl.createFramebuffer());
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){kit.dispose();return null}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.useProgram(rock.id);gl.uniform1i(rock.loc.grain,0);gl.uniform1i(rock.loc.shade,1);
  gl.uniform1i(rock.loc.landerDepth,1);
  gl.uniform1i(rock.loc.nearDepth,1);gl.uniform1i(rock.loc.gravel,3);
  kit.texture(3,1,1,new Uint8Array([128,128,128,255]));
  function triangles(){
    gl.bindVertexArray(solid);
    gl.drawElements(gl.TRIANGLES,scene.mesh.faces.length,gl.UNSIGNED_SHORT,0);
    if(count){
      gl.bindVertexArray(blocks);
      gl.drawArraysInstanced(gl.TRIANGLES,0,geometry.length/6,count);
    }
  }
  function setup(pass,c,p){
    const u=pass.loc;
    gl.useProgram(pass.id);
    gl.uniform3fv(u.eye,c.eye);gl.uniform3fv(u.sun,p.sun);
    gl.uniform1f(u.activity,p.activity);
    gl.uniformMatrix3fv(u.frame,false,[...c.right,...c.up,...c.forward]);
    gl.uniform4fv(u.clip,cometClip(c));
  }
  return {...kit,draw(ctx,p,c,settled){
    const ratio=min(settled?1.8:1.44,devicePixelRatio||1,sqrt((settled?2550000:1440000)/(c.w*c.h)));
    kit.start(c.w,c.h,ratio);
    const plane=scene.jets&&cometTailPlane(c,p);
    if(plane){
      const {o,away,l,bend,strength}=plane,u=gas.loc;
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(null);gl.useProgram(gas.id);gl.uniform1i(u.grain,0);
      gl.uniform2f(u.scale,c.w*o.z/c.focal,c.h*o.z/c.focal);
      gl.uniform2f(u.center,o.x/c.w,1-o.y/c.h);
      gl.uniform2fv(u.away,away);gl.uniform1f(u.foreshortening,l);
      gl.uniform1f(u.bend,bend);gl.uniform1f(u.power,strength);gl.uniform1f(u.time,p.time);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const r=bodyShadowFrame(p.sun),light=[...r.x,...r.y,...p.sun];
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    if(scene.mesh!==uploaded){
      gl.bindVertexArray(solid);
      gl.bindBuffer(gl.ARRAY_BUFFER,solidData);
      gl.bufferData(gl.ARRAY_BUFFER,scene.mesh.vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,scene.mesh.faces,gl.STATIC_DRAW);
      uploaded=scene.mesh;
    }
    if(p.philae){
      lander||=philaeGPU(kit,p.philae);
      if(p.cam!=='map'&&p.time>22)sortBlocks(c,lander.rocks);else count=0;
    }else sortBlocks(c);
    const cast=p.philae&&p.time>26&&p.cam!=='map'&&lander.cast(p,light);
    gl.useProgram(shade.id);gl.uniformMatrix3fv(shade.loc.solar,false,light);
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
    if(cast){
      gl.uniform3fv(shade.loc.origin,p.center);gl.uniform1f(shade.loc.width,.027);
      gl.bindFramebuffer(gl.FRAMEBUFFER,lander.tile);
      gl.viewport(0,0,768,768);gl.clear(gl.DEPTH_BUFFER_BIT);
      triangles();
    }
    gl.uniform3f(shade.loc.origin,0,0,0);gl.uniform1f(shade.loc.width,3.2);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);
    // With a closed mesh the back side gives a second depth surface.
    // This keeps grazing sunlight from casting a grid on the lit face.
    triangles();
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,kit.surface.width,kit.surface.height);
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
    setup(rock,c,p);gl.uniformMatrix3fv(rock.loc.solar,false,light);
    gl.uniform1i(rock.loc.castLander,cast?1:0);
    gl.uniform1i(rock.loc.landerDepth,cast?2:1);
    gl.uniform1i(rock.loc.nearDepth,cast?4:1);
    gl.uniform1i(rock.loc.closeSurface,!!p.philae&&p.cam!=='map'?1:0);
    if(cast)gl.uniform3fv(rock.loc.landerCenter,p.center);
    triangles();
    if(p.philae)lander.draw(p,c,light);
    if(scene.jets){
      gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(motes);
      setup(dust,c,p);
      gl.uniform1f(dust.loc.scale,ratio);gl.uniform1f(dust.loc.focal,c.focal);
      gl.uniform1f(dust.loc.time,p.time);
      gl.drawArrays(gl.POINTS,0,scene.dust.length/12);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    ctx.drawImage(kit.surface,0,0,c.w,c.h);
  }};
}
// Project the direction of travel separately from the direction away from
// the Sun. The dust fan trails the motion while the ion tail stays radial.
function cometTailPlane(c,p){
  const d=hypot(...c.eye);
  if(d<=2.65)return null;
  const v=mul(c.eye,-1),o=voyagePoint(c,v);
  if(!o||o.z<d*.36)return null;
  const vec=a=>[dot(a,c.right)-(o.x-c.cx)*dot(a,c.forward)/c.focal,
    dot(a,c.up)+(o.y-c.cy)*dot(a,c.forward)/c.focal];
  const tail=vec(p.tail),l=hypot(...tail);
  if(l<.0001)return null;
  const away=mul(tail,1/l),vel=vec(p.velocity);
  const bend=clamp(vel[0]*away[1]-vel[1]*away[0],-1,1);
  return {o,away,l,bend,strength:pow(p.activity,.34)*smooth((d-2.65)/1.3)*smooth((o.z/d-.36)/.6)};
}
const cometGasFragment=`#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D grain;
uniform vec2 scale,center,away;
uniform float bend,foreshortening,time,power;
in vec2 uv;
out vec4 result;
float turbulence(vec3 p){
  return texture(grain,p/64.).r;
}
void main(){
  vec2 offset=(uv-center)*scale;
  float r=length(offset);
  float x=dot(offset,away);
  float y=dot(offset,vec2(-away.y,away.x));
  float lengthwise=max(.01,x)/max(.11,foreshortening);
  float dist=lengthwise*.07;
  float crosswind=y/(.5+.094*x*x/(x*x+1.)+.16*max(0.,x));
  float tail=smoothstep(.22,1.7,x)*exp(-1.05*dist);
  float d=crosswind-bend*1.32*(1.-exp(-dist*2.2));
  float waviness=.14*sin(8.*dist-time*1.2)+.09*sin(lengthwise*.76-time*.8);
  vec3 coord=vec3(crosswind*13.,dist*6.-time*.84,time*.31);
  float features=turbulence(coord)*.7+turbulence(coord*2.67)*.3;
  float ion=exp(-pow(abs(crosswind+waviness)*2.5,1.43))*(.41+1.25*features);
  float fan=exp(-d*d*.48)*(.41+.62*turbulence(coord*vec3(.6,.31,.4)));
  float narrow=exp(-abs(crosswind+waviness)*9.)*max(0.,features-.18);
  float coma=exp(-r*r*.103)*.78+.22*exp(-r*r*.034);
  float scatter=turbulence(vec3(offset*.94,time*.12));
  vec3 haze=vec3(.22,.54,.61)*coma*(.48+.49*scatter);
  vec3 streams=vec3(.31,.56,.93)*(ion*.79+narrow*.53)+vec3(.75,.53,.29)*fan*.49;
  vec3 rgb=(streams*tail+haze)*power;
  rgb=1.-exp(-rgb*1.58);
  float alpha=max(max(rgb.r,rgb.g),rgb.b);
  result=vec4(rgb,alpha);
}`;

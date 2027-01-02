'use strict';
// A local, imagined auroral oval on the modeled nightside. No magnetic
// field, atmosphere or auroral measurements are assumed for Proxima b.
function polarClock(h){
  const n=Number(h?.get('aurora'));
  const saved=h?.has('aurora')&&Number.isFinite(n)&&n>=0&&n<120;
  return {time:saved?n:0,paused:!!saved,carry:0};
}
function auroraStrength(s){
  if(!s.planet?.lights)return 0;
  return smooth((s.planet.night-.23)/.68)*(1-smooth(((s.flight?.height||0)-5800)/16400));
}
function polarControl(s){
  return !s.planet.flare&&s.planet.altitude+passDepression(s)<=-proximaRadius()&&auroraStrength(s)>.02;
}
function advanceLights(s,dt){
  const clock=s.planet.lights;
  if(s.flight?.approach||s.info||clock.paused||still||!auroraStrength(s)||s.flight?.paused||document.hidden)return;
  // Incidental motion can update more slowly than walking or looking.
  const interval=walkDevice?(min(W,H)<530?1/12:1/18):1/7;
  clock.carry+=dt;
  if(clock.carry<interval&&!dirty)return;
  clock.time=(clock.time+clock.carry)%120;
  clock.carry=0;dirty=true;
}
function toggleLights(s){
  if(still)return;
  const clock=s.planet.lights;
  clock.paused=!clock.paused;
  if(!clock.paused&&s.flight?.approach)s.flight.approach.skyOffset=clock.time-s.flight.time;
  clock.carry=0;dirty=true;save();
}
function polarHash(s){
  const clock=s.planet?.lights;
  return clock?.paused?'&aurora='+(round(clock.time*1000)%120000)/1000:'';
}
// Render folded sheets into one periodic angular texture. The sky,
// the frozen surface and the visor sample the same instant and direction.
function makeAurora(gl,program){
  // Split the height as well as the azimuth. A single diagonal over
  // the full curtain leaves a zipper of bright slivers at each fold.
  const strips=2048,rows=5;
  const vertex=`#version 300 es
    precision highp float;
    uniform float phase,height;
    uniform int sheet;
    out vec4 ray;
    const float pi=3.141592653589793;
    void main(){
      float i=float(gl_VertexID/2),top=float(gl_InstanceID+gl_VertexID%2)/${rows}.;
      float a=(i/${strips}.-.5)*(2.*pi+.94),s=float(sheet);
      float w=phase;
      float drift=a+.04*sin(4.*w+s+.45*sin(2.*a))+.013*sin(5.*a-7.*w);
      float u=drift+2.23*s;
      float bend=.107*sin(5.*u+2.*w)+.043*sin(12.*u-3.*w+.8*sin(5.*u))+
        .013*cos(22.*u+5.*w)+.004*sin(67.*u-4.*w);
      // A small change in azimuth can fold a distant sheet over itself.
      float bearing=a+bend;
      float sweep=.87*sin(u*4.-w)+.61*cos(9.*u+2.*w)+.33*sin(14.*u-3.*w);
      float arc=(sheet==0?320.:sheet==1?212.:482.)+sweep*59.+16.*sin(20.*u-3.*w);
      float delta=arc/6371.;
      float bottom=87.+4.8*sin(3.*u+2.*w)+2.13*sin(16.*u-w);
      float high=bottom+189.+32.*cos(11.*u-w);
      float h=mix(bottom-20.,high,top);
      // Position on a shell above the adopted Earth-size planet, in km.
      float d=(6371.+h)*sin(delta);
      float y=h-height-2.*(6371.+h)*pow(sin(delta*.5),2.);
      float lean=(h-bottom)*(.17*cos(bearing+.34)+.067*sin(3.*a+4.*w));
      float elevation=atan(y,length(vec2(d,lean)));
      float az=bearing+atan(lean,d);
      float gain=.59+.21*sin(4.*u-5.*w)+.14*sin(13.*u+4.*w)+.06*cos(25.*u-3.*w);
      ray=vec4(u,(h-bottom)/128.,max(.08,gain),s);
      gl_Position=vec4(az/pi,elevation*(4./pi)-1.,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    in vec4 ray;
    uniform float phase;
    out vec4 color;
    void main(){
      float a=ray.x,z=ray.y;
      float pulse=sin(18.*a+3.*sin(11.*a)+phase*4.);
      float flare=sin(79.*a+2.7*sin(15.*a)+phase*5.);
      float rays=sin(a*177.+2.2*flare-9.*phase)*.5+.5;
      float fine=sin(a*533.+1.7*rays+phase*4.)*.5+.5;
      float across=.72+.21*flare+.22*rays+.105*fine+.085*pulse;
      float width=.69+.24*rays+.21*flare+.17*pulse;
      float height=max(z,0.)/max(.13,width);
      float edge=smoothstep(-.063,.052,z);
      float base=exp(-3.62*height)*edge;
      float rayLight=exp(-2.2*height)*smoothstep(.01,.28,z)*(1.-smoothstep(.95,1.6,z));
      vec3 body=mix(vec3(.105,.86,.53),vec3(.078,.62,.87),smoothstep(0.,.52,z));
      if(ray.w>.5&&ray.w<1.5)body=mix(vec3(.115,.5,.71),vec3(.418,.147,.867),smoothstep(.01,.59,z));
      if(ray.w>1.5)body=vec3(.12,.62,.55);
      vec3 violet=vec3(.47,.154,.58);
      float low=exp(-28.*abs(z+.012));
      float intensity=ray.z*(ray.w<.5?.9:ray.w<1.5?.44:.53);
      vec3 energy=body*base+mix(body,violet,smoothstep(.04,.98,z))*rayLight;
      energy+=low*(vec3(.194,.044,.078)+body*.086);
      color=vec4(energy*intensity*across,1.);
    }`;
  const fill=program(vertex,fragment,['phase','sheet','height']);
  const screen=program(`#version 300 es
    uniform mat3 field;
    out vec3 sight;
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
      sight=field*vec3(p,1.);
    }`,`#version 300 es
    precision highp float;
    uniform float brightness;
    in vec3 sight;
    out vec4 color;
    `+polarShader+`
    void main(){
      if(sight.y<=0.){color=vec4(0.);return;}
      vec3 ray=normalize(sight);
      vec3 light=polarSample(ray,.64)+.43*polarSample(ray,3.33);
      light*=brightness*smoothstep(.0,.092,ray.y);
      color=vec4(light,.61*max(light.r,max(light.g,light.b)));
    }`,['field','brightness','auroraMap','auroraBearing']);
  const tex=gl.createTexture(),fb=gl.createFramebuffer(),target=gl.TEXTURE_2D;
  const w=2048,h=384;
  gl.activeTexture(gl.TEXTURE8);gl.bindTexture(target,tex);
  gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(target,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,target,tex,0);
  const available=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  if(!available)throw Error('Aurora texture unavailable');
  let key;
  return function paintLights(s,c,gain){
    const altitude=(s.flight?.height||0)/1000;
    const t=s.planet.lights.time;
    const stamp=t+'|'+altitude.toFixed(2);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE8);gl.bindTexture(target,tex);
    if(key!==stamp){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(fill.p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.uniform1f(fill.phase,t*TAU/120);
      gl.uniform1f(fill.height,altitude);
      for(let i=0;i<3;i++){
        gl.uniform1i(fill.sheet,i);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(strips+1)*2,rows);
      }
      gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.generateMipmap(target);key=stamp;
    }
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.useProgram(screen.p);
    gl.uniform1f(screen.brightness,gain);
    gl.uniform1i(screen.auroraMap,8);
    gl.uniform1f(screen.auroraBearing,groundTwist(s));
    gl.uniformMatrix3fv(screen.field,false,[...mul(c.right,c.w/(2*c.focal)),...mul(c.up,c.h/(2*c.focal)),...orbitAxis(c)]);
    gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
  };
}

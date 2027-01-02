'use strict';
// WebGL cube coordinates. Each face uses right, up and forward in
// the same local frame as the lander, the rover and the astronaut.
const suitCubeFaces=[
  [[0,0,-1],[0,-1,0],[1,0,0]],[[0,0,1],[0,-1,0],[-1,0,0]],
  [[1,0,0],[0,0,1],[0,1,0]],[[1,0,0],[0,0,-1],[0,-1,0]],
  [[1,0,0],[0,-1,0],[0,0,1]],[[-1,0,0],[0,-1,0],[0,0,-1]]
];
function suitMirror(gl,program,rig,bones){
  const cube=gl.TEXTURE_CUBE_MAP,fb=gl.FRAMEBUFFER,side=gl.TEXTURE_CUBE_MAP_POSITIVE_X;
  const texture=gl.createTexture();
  gl.bindTexture(cube,texture);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(cube,p,gl.CLAMP_TO_EDGE);
  for(const p of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(cube,p,gl.LINEAR);
  for(let i=0;i<6;i++)gl.texImage2D(side+i,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  let camera,target,key,broken=false;
  const n=160;
  function setup(){
    camera=program(`#version 300 es
      precision highp float;
      `+rig+`
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=3) in vec4 surface;
      uniform vec3 right,up,forward,probe;
      out vec3 face,tint;
      void main(){
        vec3 p=posed(position,true,position)-probe;
        face=posed(normal,false,position);tint=surface.rgb;
        float z=dot(p,forward);
        gl_Position=vec4(dot(p,right),dot(p,up),z-.078,z);
      }`,`#version 300 es
      precision highp float;
      in vec3 face,tint;
      uniform vec3 sun;
      out vec4 color;
      void main(){
        float light=max(0.,dot(normalize(face),sun));
        color=vec4(tint*(.18+.87*sqrt(light)),1.);
      }`,['probe','right','up','forward',...bones]);
    gl.bindTexture(cube,texture);
    for(let i=0;i<6;i++)gl.texImage2D(side+i,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    target=gl.createFramebuffer();gl.bindFramebuffer(fb,target);
    const depth=gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n);
    gl.framebufferRenderbuffer(fb,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,side,texture,0);
    if(gl.checkFramebufferStatus(fb)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete visor probe');
    gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  }
  // Only nearby hardware needs a cube pass. Shade the distant regolith,
  // the sky and the Sun analytically. A change of view alone is free.
  function update(s,pose,sun,draw){
    if(s.wild||broken||!pose)return false;
    const origin=pose.visor;
    const next=suitProbeKey(s,origin,sun);
    if(!next)return false;
    if(next===key)return true;
    try{
      if(!camera)setup();
      const u=camera;
      gl.bindFramebuffer(fb,target);gl.viewport(0,0,n,n);
      gl.useProgram(u.p);gl.uniform3fv(u.sun,sun);gl.uniform3fv(u.probe,origin);
      for(let i=0;i<6;i++){
        const [right,up,forward]=suitCubeFaces[i];
        gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.forward,forward);
        gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,side+i,texture,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        draw(u,i);
      }
      key=next;return true;
    }catch{
      broken=true;return false;
    }finally{gl.bindFramebuffer(fb,null)}
  }
  return {texture,update};
}
// Sample the actual skyline at the head, independently of camera yaw.
// Encode the sine of the elevation in a small cyclic profile. The six
// cube faces above add nearby vehicles over this terrain reflection.
const levelHorizon=new Uint8Array(384).fill(128);
function suitHorizon(s,pose){
  if(!pose||!s.mesh)return levelHorizon;
  const [x,y,z]=pose.visor;
  const last=s.ridge;
  if(last?.mesh===s.mesh&&abs(last.x-x)+abs(last.z-z)<.84&&abs(last.y-y)<.65)return last.data;
  const data=new Uint8Array(levelHorizon.length);
  const far=min(23000,s.mesh.rings.at(-1).extent*.76);
  for(let i=0;i<data.length;i++){
    const az=TAU*(i+.5)/data.length,dx=sin(az),dz=-cos(az);
    let slope=-3;
    for(let d=2;d<far;d*=1.124){
      slope=max(slope,(walkFloor(s.mesh,x+dx*d,z+dz*d)-y)/d);
    }
    data[i]=round(128+127*slope/sqrt(1+slope*slope));
  }
  s.ridge={mesh:s.mesh,x,y,z,data};return data;
}
const suitVisorShader=`
    uniform samplerCube visorScene;
    uniform sampler2D skyline;
    uniform bool reflectedGear;
    uniform float footLevel;
    vec3 visor(vec3 view,vec3 n){
      vec3 ray=reflect(-view,n);
      float grazing=1.-clamp(dot(view,n),0.,1.);
      float azimuth=atan(ray.x,-ray.z)/6.2831853;
      float level=(textureLod(skyline,vec2(azimuth,.5),0.).r*255.-128.)/127.;
      float horizon=smoothstep(-.011,.013,ray.y-level);
      float daylight=environment.x>1.5?groundVehicle.z:solar.x;
      float q=clamp(dot(sun,ray),0.,1.);
      float rim=pow(1.-abs(ray.y),5.);
      vec3 sky=vec3(.039,.025,.022)+vec3(.275,.134,.032)*rim;
      sky+=vec3(.24,.096,.022)*pow(q,5.);
      float ice=environment.x>1.5?alienIce():0.;
      if(environment.x>1.5){
        vec3 dusk=mix(vec3(.092,.032,.084),vec3(.97,.43,.174),rim);
        vec3 aurora=groundVehicle.w>0.?polarSample(ray,1.8)*groundVehicle.w:vec3(0.);
        vec3 night=vec3(.014,.049,.11)+rim*vec3(.037,.138,.22)+aurora;
        sky=mix(dusk,night,ice)+environment.w*vec3(.62,.74,.89)*rim;
      }else if(environment.x>.5){
        float horizonDust=pow(1.-max(0.,ray.y),2.);
        sky=mix(vec3(.201,.083,.039),vec3(.941,.565,.23),horizonDust);
        if(environment.y>1.5)sky=mix(sky*vec3(.72,.69,.77),vec3(.709,.658,.551),pow(q,17.)*daylight);
        sky=mix(sky,vec3(.032,.051,.125)+rim*vec3(.42,.218,.142),solar.y);
      }
      // Sample real local shadows at the reflected ground coordinate.
      float range=min(120.,max(.1,world.y-footLevel)/max(.002,-ray.y));
      vec3 p=world+ray*range;
      vec3 uv=shadowPoint(p);
      float shade=1.;
      if(max(abs(uv.x),max(abs(uv.y),abs(uv.z)))<.994){
        shade=mix(1.,.21+.79*texture(shadow,uv*.5+.5-vec3(0.,0.,.00079)),daylight);
      }
      float dust=textureLod(grain,p.xz*.073,clamp(log2(1.+range*.53),0.,7.)).b;
      float light=(.69+.22*q*daylight)*(.62+.78*dust)*sqrt(shade);
      vec3 ground=vec3(.99,.625,.239)*light;
      if(environment.x>1.5){
        ground*=mix(vec3(.702,.512,.769),vec3(.186,.464,1.127),ice);
        ground+=rim*mix(vec3(.061,.017,.052),vec3(.026,.076,.138),ice);
      }else if(environment.x>.5)ground*=vec3(.78,.68,.58);
      float peak=smoothstep(-.025,.04,ray.y)*(1.-horizon);
      ground=mix(ground,ground*.38+.136*sky,peak);
      vec3 film=mix(ground,sky,horizon);
      if(reflectedGear){
        vec4 gear=textureLod(visorScene,ray,0.);
        vec3 gold=gear.rgb*vec3(1.27,.82,.41)+vec3(.063,.036,.012);
        film=mix(film,gold,gear.a);
      }
      vec2 edge=abs(2.*st-1.);
      film=mix(film,vec3(.62,.339,.103),.42*pow(grazing,1.6));
      film*=1.-.4*smoothstep(.79,1.02,max(edge.x,edge.y));
      float bevel=smoothstep(.77,.943,max(edge.x,edge.y));
      float seal=1.-smoothstep(.002,.03,abs(max(edge.x,edge.y)-.953));
      film+=vec3(.349,.186,.049)*seal*(.3+.7*edge.y);
      film*=1.-.112*bevel;
      film+=vec3(.36,.176,.054)*pow(q,74.)*daylight;
      film+=vec3(1.19,1.07,.81)*pow(q,3100.)*horizon*daylight;
      return film;
    }`;

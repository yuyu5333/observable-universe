'use strict';
// A combined beam for the two banks of lights next to the visor.
// The wearer aims it in helmet view. An external camera can orbit
// without dragging the lights behind the astronaut.
function helmetLampAllowed(s){
  return !s.flight&&!s.reel&&!s.drop&&!walkRemote(s)&&!s.restoring&&!s.echo&&s.info!=='sample';
}
function toggleHelmet(s){
  if(!helmetLampAllowed(s)||s.info)return;
  s.lamp=!s.lamp;dirty=true;save();
}
function helmetBeam(s,c){
  if(!s.lamp||!helmetLampAllowed(s))return null;
  const exterior=!!s.exterior;
  const weight=exterior?suitWeight(s):null;
  const yaw=suitYaw(s)+(weight?.angle||0);
  const angle=exterior?-.393-weight.pitch:clamp(Math.asin(clamp(c.forward[1],-1,1))-.168,-1.558,1.44);
  const ray=[sin(yaw)*cos(angle),sin(angle),-cos(yaw)*cos(angle)];
  const side=[cos(yaw),0,sin(yaw)],up=cross(side,ray);
  const origin=exterior?suitMount(suitTransforms(s),1.809):c.eye;
  const at=add(origin,ray,exterior?.193:.156);
  if(!exterior)at[1]+=.103;
  return {at,ray,basis:[...side,...up,...ray]};
}
// On the software renderer, recover visible positions from inverse
// depth. This approximation does not render a second shadow map.
function helmetSoftware(beam,c,pixels,depth,w,h,lens){
  const {at,ray}=beam,{forward:f,up:u,right:r,eye}=c;
  const ox=eye[0]-at[0],oy=eye[1]-at[1],oz=eye[2]-at[2];
  for(let j=0,k=0;j<h;j++){
    const high=(h*.5-.5-j)/lens;
    for(let i=0;i<w;i++,k++){
      if(depth[k]<1/25)continue;
      const dx=(i+.5-w*.5)/lens,d=1/depth[k];
      const x=ox+d*(f[0]+dx*r[0]+high*u[0]);
      const y=oy+d*(f[1]+dx*r[1]+high*u[1]);
      const z=oz+d*(f[2]+dx*r[2]+high*u[2]);
      const a=x*ray[0]+y*ray[1]+z*ray[2],len=x*x+y*y+z*z;
      if(a<.15||a>22||len>1.56*a*a)continue;
      const cone=1-smooth((Math.sqrt(max(0,len/(a*a)-1))-.095)/.655);
      const amount=cone*(1-smooth((a-14)*.125))/(1+len*.069);
      for(let m=0;m<3;m++){
        const l=k*4+m,value=pixels[l];
        pixels[l]=value+amount*(.446+.039*m)*(246-value);
      }
    }
  }
}
const beamSpace=`
  uniform vec4 lamp;
  uniform mat3 beamAxes;
  vec4 beamPoint(vec3 point){
    vec3 q=(point-lamp.xyz)*beamAxes;
    // Near 0.12 m, far 24 m. The comparison texture is perspective.
    return vec4(q.xy*1.25,1.01005025*q.z-.24120603,q.z);
  }
`;
const beamMaterial=`
  uniform sampler2DShadow lampDepth;
  struct LampSoil { vec3 paint; vec3 normal; };
  vec3 helmetFill(vec3 rgb,vec3 pigment,vec3 n){
    if(lamp.w==0.)return rgb;
    vec3 v=lamp.xyz-world;
    vec4 a=beamPoint(world+n*.006);
    if(a.w<.13||a.w>22.)return rgb;
    vec3 b=a.xyz/a.w;
    float r=length(b.xy);
    if(r>.94)return rgb;
    vec3 uv=b*.5+.5;
    uv.z-=.000019+.00015/a.w;
    vec2 texel=.88/vec2(textureSize(lampDepth,0));
    float vis=.36*texture(lampDepth,uv);
    for(int i=0;i<4;i++){
      vec2 corner=vec2(i<2?-1.:1.,i%2==0?-1.:1.);
      vis+=.16*texture(lampDepth,uv+vec3(texel*corner,0.));
    }
    float d=dot(v,v);
    vec3 toward=normalize(v);
    float direct=max(0.,dot(n,toward));
    float spread=(1.-smoothstep(.153,.818,r))*(1.-smoothstep(14.,22.,a.w));
    float amount=spread*vis*(.11+.89*sqrt(direct))/(1.24+.047*d);
    vec3 fill=vec3(.819,.922,1.)*pigment*(1.64+.661*exp(-7.*r*r));
    return rgb+amount*fill*max(.0,1.-.82*max(rgb.x,max(rgb.y,rgb.z)));
  }
`;

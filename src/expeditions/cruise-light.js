'use strict';
// A second pass in the existing WebGL context. It uses the same
// geographic basis and camera as the local terrain, with no far plane.
function makePlanetCruise(gl,program){
  const vertex=`#version 300 es
    out vec2 position;
    void main(){
      position=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(position,0.,1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    in vec2 position;
    out vec4 color;
    uniform mat3 rays,frame;
    uniform vec4 lens;
    uniform vec3 sun;
    uniform sampler2D weather,viking,mola,below,ahead,nearby,regional;
    uniform vec4 footprint,advance,district,windowBox;
    uniform bool red,hasImage,hasGrid;
    uniform float burst,ortho;
    const float pi=3.141592654;
    // The weather field is periodic. Blend its three projections with
    // continuous weights so neither pole has a visible seam.
    vec4 band(vec3 v,vec3 a,float f){
      v*=f;
      return a.x*texture(weather,v.yz)+a.y*texture(weather,v.zx)+a.z*texture(weather,v.xy);
    }
    vec4 insertMap(vec4 grid,sampler2D tile,vec4 box,vec2 uv,vec2 dx,vec2 dy){
      if(box.z==0.)return grid;
      vec2 q=uv-box.xy;
      q.x-=round(q.x);q=q*box.zw+.5;
      vec2 scene=vec2(textureSize(tile,0));
      vec2 edge=min(q,1.-q)*scene;
      // Blend both axes independently. The transition is wide around
      // the four high resolution areas, and narrow at global seams.
      vec2 fade=smoothstep(vec2(0.),vec2(1.),min(q,1.-q)*3.55);
      float border=box.z>32.?fade.x*fade.y:smoothstep(1.,31.,min(edge.x,edge.y));
      if(border==0.)return grid;
      vec4 sampleAt=textureGrad(tile,q,dx*box.zw,dy*box.zw)*255.;
      return mix(grid,sampleAt,border);
    }
    vec3 dusty(vec3 n,float mu,float d,vec3 a){
      vec2 uv=vec2(atan(n.x,n.z)*(.5/pi),.5-asin(clamp(n.y,-1.,1.))/pi);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x);dy.x-=round(dy.x);
      vec3 base=hasImage?textureGrad(viking,uv+vec2(.5,0.),dx,dy).rgb:vec3(.74,.427,.267);
      vec4 grid=hasGrid?textureGrad(mola,uv,dx,dy)*255.:vec4(128.,128.,64.,0.);
      grid=insertMap(grid,below,footprint,uv,dx,dy);
      grid=insertMap(grid,ahead,advance,uv,dx,dy);
      grid=insertMap(grid,nearby,district,uv,dx,dy);
      grid=insertMap(grid,regional,windowBox,uv,dx,dy);
      float height=(dot(grid.ba,vec2(128.,1.))-8192.)/10000.;
      vec2 slope=(grid.rg-128.)/127.;
      vec2 light=vec2(n.z*sun.x-n.x*sun.z,sun.y-n.y*d)/max(length(n.xz),.015);
      float amount=-dot(slope,light);
      float relief=1.88*amount/(1.+2.63*abs(amount));
      vec4 dunes=band(n,a,3.73);
      vec4 high=band(n+.0019*dunes.abg,a,23.81);
      vec4 low=band(n+.00023*high.gba,a,212.37);
      float grit=.26*(dunes.r-.5)+.24*(high.a-.5)+.142*(low.r-.5)+.081*(low.g-.5);
      float law=.16+.88*sqrt(max(0.,d))+.17*smoothstep(-.14,.37,d);
      float shade=1.+(grit+relief)*smoothstep(.01,.32,mu);
      float frost=smoothstep(.96,.997,abs(n.y)+grit*.028);
      base=mix(base,vec3(.97,.86,.77),frost*.52);
      base*=mix(vec3(1.09,.821,.685),vec3(.948,.824,.78),smoothstep(-.46,1.15,height));
      base*=1.+.36*(base.r-.65);
      // Thin dust over low valleys and the far limb.
      float veil=clamp((dunes.a*.34-.17)+.52*exp(-7.4*mu)-height*.087,0.,.63);
      vec3 col=mix(base*shade,vec3(.96,.60,.36),veil)*law+vec3(.028,.013,.024);
      float bright=max(0.,col.r-.79);
      return col*((min(.79,col.r)+bright/(1.+3.85*bright))/max(.001,col.r));
    }
    vec3 alien(vec3 n,float mu,float d,vec3 a){
      vec4 wide=band(n,a,1.071);
      vec3 t=n+.081*(wide.abr-.5);
      vec4 breaks=band(t,a,4.93),small=band(n+.0038*breaks.gba,a,37.91);
      vec4 frost=band(n+.0004*small.arb,a,323.9);
      float veins=abs(2.*breaks.r-1.)+.31*(small.r-.5);
      float body=.53*wide.r+.35*breaks.a+.12*small.r;
      float ice=smoothstep(-.02,.42,-d+.26*(body-.32)+.075*veins);
      float cracks=smoothstep(.04,.29,veins);
      float rough=smoothstep(.27,.69,body+.122*cracks);
      vec3 basalt=mix(vec3(.28,.109,.09),vec3(.94,.498,.209),rough);
      vec3 pack=mix(vec3(.036,.089,.21),vec3(.35,.73,.87),.22*cracks+.71*rough);
      vec3 base=mix(basalt,pack,ice);
      float rock=dot(breaks.gb+small.gb+frost.gb-1.5,vec2(.24,-.32));
      base*=.89+rock+.31*(frost.a-.5)+.28*(small.a-.5);
      float dawn=exp(-abs(d)*19.);
      float lit=smoothstep(-.061,.227,d);
      float light=.45+(sqrt(max(d,0.))*.59+.16)*lit;
      vec3 shade=base*light+vec3(.21,.078,.028)*dawn;
      vec3 flow=vec3(n.x*1.2,n.y*4.3,n.z)+.115*(wide.arg-.5);
      float stream=band(flow,a,1.37).a+.32*breaks.r+.14*small.r;
      float high=smoothstep(.64,1.13,stream);
      vec3 haze=mix(vec3(.24,.43,.7),vec3(.94,.52,.27),smoothstep(-.14,.18,d));
      shade=mix(shade,haze+vec3(.27,.14,.044)*dawn,high*(.31+.28*lit));
      return shade*(1.+burst*.41)+vec3(.028,.043,.091)*burst;
    }
    void main(){
      vec3 ray=normalize(rays*vec3(position,1.));
      float r=lens.x,nearPlane=-r*ray.y,b=nearPlane*nearPlane-lens.y;
      float mu=sqrt(max(b,0.)),miss=ray.y+lens.z;
      float distanceToBody=lens.y/(max(r*lens.z,nearPlane)+mu);
      vec3 n=normalize(frame*(vec3(0.,r,0.)+ray*distanceToBody));
      if(ortho>0.&&b>=0.&&nearPlane>0.){
        float t=min(1.,lens.y*dot(ray.xz,ray.xz)/(ray.y*ray.y)),inv=(1.-ortho)/r;
        float l=1.-inv*inv,div=l+inv*inv*t;
        float front=(inv*t+l*sqrt(1.-t))/div;
        vec2 xz=sqrt(lens.y/l)*(1.-inv*front)*ray.xz/(-ray.y);
        n=frame*vec3(xz.x,front,xz.y);
        mu=sqrt((1.-t)*l/div);
      }
      float d=dot(sun,n),twilight=exp(-abs(d)*13.);
      float facing=max(0.,dot(ray,transpose(frame)*sun));
      float forward=pow(facing,19.);
      float edge=exp(-max(0.,miss)/lens.w);
      float coverage=1.-smoothstep(-.5*fwidth(miss),.5*fwidth(miss),miss);
      vec3 a=n*n;a*=a;a/=a.x+a.y+a.z;
      vec3 ground=red?dusty(n,mu,d,a):alien(n,mu,d,a);
      float night=1.-smoothstep(-.31,-.048,d);
      vec3 vapor=red?mix(vec3(.99,.573,.31),vec3(.96,.75,.59),forward):
        mix(vec3(1.,.315,.143)+vec3(0.,.254,.138)*twilight,vec3(.18,.74,.98),night);
      float daylight=red?.19+.81*smoothstep(-.18,.28,d):.95-.54*night;
      float depth=exp(-mu*6.7);
      float air=daylight*(.72*depth+.084*exp(-mu*1.57));
      vec3 rim=mix(ground,vapor,air);
      rim+=(.067+.43*forward)*depth*daylight*vec3(1.,.89,.76);
      vec3 scatter=vapor+vec3(.26,.21,.12)*edge+vec3(.35,.34,.32)*forward;
      float alpha=daylight*(.73*edge+.26*sqrt(edge));
      if(!red){
        float belt=pow(clamp(1.-abs(abs(n.y)-.78),0.,1.),18.);
        float arc=exp(-abs(miss/lens.w-1.93)*1.64)*night*belt;
        scatter+=vec3(.08,.75,.55)*arc;
        alpha=min(.99,alpha+.38*arc);
      }
      color=mix(vec4(scatter*alpha,alpha),vec4(rim,1.),coverage);
    }`;
  const u=program(vertex,fragment,['rays','frame','lens','weather','viking','mola','red','hasImage','hasGrid','burst','ortho',
    'below','ahead','nearby','regional','footprint','advance','district','windowBox']);
  const texture=gl.TEXTURE_2D,channels=[];
  function bind(unit,id,source){
    const entry=channels[unit]??={map:gl.createTexture()};
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(texture,entry.map);
    gl.uniform1i(u[id],unit);
    if(entry.ready&&entry.source===source)return;
    entry.ready=true;entry.source=source;
    if(!source)gl.texImage2D(texture,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    else if(source.data)gl.texImage2D(texture,0,gl.RGBA,source.w,source.h,0,gl.RGBA,gl.UNSIGNED_BYTE,source.data);
    else gl.texImage2D(texture,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    if(unit)gl.texParameteri(texture,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(unit>=3)gl.texParameteri(texture,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(texture);
    gl.texParameteri(texture,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  return function planetFly(s,c){
    const frame=passFrame(s),{q,r,k,dip,sun,mars,width}=frame;
    const maps=flightWindows(s,c,frame);
    const image=mars&&marsMaps.base.image,grid=mars&&passRelief();
    gl.useProgram(u.p);gl.bindVertexArray(null);
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.disable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    bind(0,'weather',passTexture());bind(1,'viking',image);bind(2,'mola',grid);
    for(let i=0;i<4;i++){
      bind(i+3,['below','ahead','nearby','regional'][i],maps[i]);
      const box=[u.footprint,u.advance,u.district,u.windowBox][i];
      if(maps[i])gl.uniform4fv(box,maps[i].span);
      else gl.uniform4f(box,0,0,0,0);
    }
    gl.uniform1i(u.red,mars);gl.uniform1i(u.hasImage,!!image);gl.uniform1i(u.hasGrid,!!grid);
    gl.uniform1f(u.burst,s.planet.burst||0);gl.uniform1f(u.ortho,frame.ortho);
    gl.uniform3fv(u.sun,sun);
    gl.uniformMatrix3fv(u.frame,false,[...q.e,...q.n,...q.s]);
    gl.uniformMatrix3fv(u.rays,false,[...mul(c.right,c.w/(2*c.focal)),...mul(c.up,c.h/(2*c.focal)),...orbitAxis(c)]);
    gl.uniform4f(u.lens,r,k,dip,width);
    gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);
    return true;
  };
}

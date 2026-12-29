'use strict';
// OPAL maps use System III west longitude and planetographic latitude.
// Inverse projection intersects an oblate ellipsoid. The radial direction
// sets the camera while the surface normal supplies latitude and light.
const jupiter=byId('jupiter'),jupiterRatio=66854/71492;
const jupiterK=1/(jupiterRatio*jupiterRatio)-1;
const jovianHours=9.925;
const redSpot={
  id:'great-red-spot',name:'Great Red Spot',kind:'Storm',stage:0,host:'jupiter',
  en:'Jupiter · OPAL 2015',aliases:['GRS','Jupiter storm','Red spot','Hubble OPAL'],
  west:127.5,lat:-22.4,metric:'≈ 22.4° S · 127.5° W',
  desc:'This storm appears red in the color composite and bright in the methane band. Methane absorbs light at 889 nm. High clouds and haze can reflect light before it passes through much of that gas.'
};
catalog.push(redSpot);
const jupiterAxis=(()=>{
  const sun=norm(mul(jupiter.p,-1)),tilt=3.13*RAD;
  const north=add([0,cos(tilt),0],sun,sin(tilt));
  const east=norm(cross(north,sun)),midday=cross(east,north);
  return {north,sun,midday,east};
})();
function jupiterFrame(turn){
  const {north,sun,midday,east}=jupiterAxis;
  const a=114*RAD+TAU*turn;
  const front=add(mul(midday,cos(a)),east,sin(a));
  return {north,front,sun,east:cross(north,front)};
}
function jupiterAim(site,frame){
  const a=-site.west*RAD,b=site.lat*RAD;
  const equator=add(mul(frame.front,cos(a)),frame.east,sin(a));
  return norm(add(mul(equator,cos(b)),frame.north,sin(b)/(1+jupiterK)));
}
function jupiterPose(id,turn){
  const spot=id===redSpot.id;
  return globePose(jupiterAim(spot?redSpot:{west:150,lat:-4},jupiterFrame(spot?turn:0)));
}
function jupiterRay(view,x,y,out={}){
  const {north:n,east:e,front:f,sun:s}=view;
  const k=jupiterK,d=x*n[0]+y*n[1];
  const a=1+k*n[2]*n[2],b=k*n[2]*d;
  const det=b*b-a*(x*x+y*y+k*d*d-1);
  if(det<0)return null;
  const z=(sqrt(det)-b)/a,pole=d+n[2]*z;
  const inv=1/sqrt(1+k*(1+k)*pole*pole);
  const u=x*e[0]+y*e[1]+z*e[2],v=x*f[0]+y*f[1]+z*f[2];
  out.lat=Math.asin(clamp((1+k)*pole*inv,-1,1))/RAD;
  out.west=(360-Math.atan2(u,v)/RAD)%360;
  out.light=(x*s[0]+y*s[1]+z*s[2]+k*pole*dot(n,s))*inv;
  out.facing=(z+k*pole*n[2])*inv;
  out.z=z;out.det=det;
  return out;
}

const opalLayers=['color','methane','compare'];
const opalModes=[...opalLayers,...opalLayers.map(layer=>layer+'-flat')];
function jupiterSampler(view,layer,field,pixel){
  const mode=opalModes.indexOf(layer),lit=mode<3;
  const out=new Uint8ClampedArray(4),q={};
  return (x,y)=>{
    if(!jupiterRay(view,x,y,q)){out.fill(0);return out}
    if(abs(q.lat)>=79.8){
      const hatch=sin((x+y)*166)>0?12:0;
      out[0]=22+hatch;out[1]=29+hatch;out[2]=43+hatch;
    }else{
      const u=1-q.west/360,v=clamp(.5-q.lat/180,51.5/900,848.5/900);
      const day=lit?smooth((q.light+.055)/.18):1;
      const flux=lit&&view.occluders?transitLight(view,x,y,q.z):1;
      const intensity=lit?(.028+(.15+.90*sqrt(max(0,q.light))*pow(max(.001,q.facing),.115))*day)*flux:1;
      const haze=lit?pow(1-clamp(q.facing),2.9)*(.03+.26*day)*flux:0;
      const methane=mode%3===1||mode%3===2&&x>=view.probe;
      if(methane){
        const v889=globeSample(field,u,v,3,4)*intensity;
        out[0]=out[1]=out[2]=v889;
      }else{
        out[0]=globeSample(field,u,v,0,4)*intensity+206*haze;
        out[1]=globeSample(field,u,v,1,4)*intensity+220*haze;
        out[2]=globeSample(field,u,v,2,4)*intensity+248*haze;
      }
    }
    out[3]=255*clamp(q.det/(2*pixel));
    return out;
  };
}

function makeJupiterGPU(contextChanged){
  const shader=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    in vec2 point;
    out vec4 finalColor;
    uniform vec3 east,north,front,sun;
    uniform sampler2D opal;
    uniform int mode;
    uniform float probe;
    uniform int moonCount;
    uniform vec4 disks[4];
    uniform float solarRadius,invDistance;
    const float k=${jupiterK};
    const float pi=3.14159265359;
    float blocked(float d,float a,float b){
      if(d>=a+b||a<=0.)return 0.;
      if(d<=abs(a-b))return min(1.,b*b/(a*a));
      float x=(d*d+a*a-b*b)/(2.*d);
      float area=a*a*acos(clamp(x/a,-1.,1.))+b*b*acos(clamp((d-x)/b,-1.,1.))-d*sqrt(max(0.,a*a-x*x));
      return clamp(area/(pi*a*a),0.,1.);
    }
    float sunlight(vec3 p){
      vec3 s=sun-p*invDistance;
      float coeff=inversesqrt(dot(s,s));
      vec3 ray=s*coeff;
      float light=1.;
      for(int i=0;i<4;i++){
        if(i>=moonCount)break;
        vec3 offset=disks[i].xyz-p;
        float h=dot(offset,ray);
        if(h>0.)light*=1.-blocked(length(offset-h*ray),h*solarRadius*coeff,disks[i].w);
      }
      return .035+.965*light;
    }
    void main(){
      float d=dot(point,north.xy);
      float a=1.+k*north.z*north.z,b=k*north.z*d;
      float det=b*b-a*(dot(point,point)+k*d*d-1.);
      vec3 p=vec3(point,(sqrt(max(0.,det))-b)/a);
      vec3 normal=normalize(p+k*dot(p,north)*north);
      float u=atan(dot(p,east),dot(p,front))/(2.*pi);
      float v=.5-asin(clamp(dot(normal,north),-1.,1.))/pi;
      vec2 uv=vec2(u,clamp(v,51.5/900.,848.5/900.));
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=round(dx.x);dy.x-=round(dy.x);
      vec4 bands=textureGrad(opal,uv,dx,dy);
      bool gas=mode%3==1||(mode%3==2&&point.x>=probe);
      vec3 color=gas?bands.aaa:bands.rgb;
      if(mode<3){
        float light=dot(normal,sun);
        float day=smoothstep(-.055,.125,light);
        float mu=clamp(normal.z,0.,1.);
        color*=.028+(.15+.90*sqrt(max(0.,light))*pow(max(.001,mu),.115))*day;
        if(!gas)color+=vec3(206.,220.,248.)/255.*pow(1.-mu,2.9)*(.03+.26*day);
        if(moonCount>0)color*=sunlight(p);
      }
      if(v<=51./900.||v>=849./900.){
        float hatch=sin((point.x+point.y)*166.)>0.?12.:0.;
        color=(vec3(22.,29.,43.)+hatch)/255.;
      }
      float alpha=clamp(det/(2.*length(dFdx(point))),0.,1.);
      finalColor=vec4(min(color,vec3(1.))*alpha,alpha);
    }`;
  return makeGlobeGPU(shader,[['opal',opalMap,'packed']],opalModes,contextChanged,globeExtent,eclipseUniforms);
}
const jupiterRaster={
  hardware:makeJupiterGPU,software:(view,layer,pixel)=>jupiterSampler(view,layer,opalMap.field,pixel)
};

// Limit the wipe to the visible part of the disk at high magnification.
// Solve the projected ellipse for the ends of the vertical line.
function opalLine(p,north){
  const span=min(p.size,W*.43);
  const x=(visit.split*.02-1)*span/p.size;
  const [nx,ny,nz]=north,k=jupiterK,h=1+k*nz*nz;
  const a=h+k*ny*ny,b=k*x*nx*ny,c=h*(x*x-1)+k*x*x*nx*nx;
  const d=sqrt(max(0,b*b-a*c));
  return {x:p.x+x*p.size,span,probe:x,top:p.y+(b-d)*p.size/a,bottom:p.y+(b+d)*p.size/a};
}
function opalGrab(x,y){
  if(immersive||visitHost()!==jupiter||!jovianDisk(visit.body)||visit.map!=='compare'||!opalReady())return null;
  const p=hot.find(r=>r.o===jupiter)?.p;
  if(!p)return null;
  const frame=jupiterFrame(visit.time);
  const line=opalLine(p,globeView(getCam(),frame,frame.sun).north);
  if(y<line.top||y>line.bottom||abs(x-line.x)>14)return null;
  return {span:line.span,split:visit.split};
}
function opalHandleY({top,bottom},center){
  const limit=H<=540?68:mobile()?H<=740?268:313:85;
  return max(top+min(22,(bottom-top)*.2),min(center-20,max(limit,center-min(.23*H,(bottom-top)*.27))));
}
function paintOpalLine(line,p){
  const {x,top,bottom}=line;
  pen.save();
  pen.beginPath();pen.moveTo(x,top);pen.lineTo(x,bottom);
  pen.lineWidth=3;pen.strokeStyle='#0714235c';pen.stroke();
  pen.lineWidth=1;pen.strokeStyle='#ecfffaeb';pen.stroke();
  const y=opalHandleY(line,p.y);
  pen.translate(x,y);
  circle(pen,0,0,11,'#09141fd4','#eafffa9e',1);
  pen.beginPath();
  for(const sign of [-1,1]){
    pen.moveTo(sign*3.2,-3.1);pen.lineTo(sign*6,0);pen.lineTo(sign*3.2,3.1);
  }
  pen.lineCap=pen.lineJoin='round';pen.lineWidth=1.4;pen.strokeStyle='#ddfff7';pen.stroke();
  pen.restore();
}
function drawJupiter(c,p){
  const power=fadeLog(detailPower(),1.6,17);
  p.size=lerp(p.size,R*.78,power);
  if(p.size<12)return false;
  loadOpal();
  if(!opalReady())return false;
  return paintOpal(c,p,power);
}
function paintOpal(c,p,power){
  const frame=jupiterFrame(visit.time),view=globeView(c,frame,frame.sun);
  const layer=opalLayers.includes(visit.map)?visit.map:'color';
  const line=layer==='compare'?opalLine(p,view.north):null;
  if(line)view.probe=line.probe;
  try{paintGlobe(jupiterRaster,p,view,layer+(opalLighting()?'':'-flat'),1)}
  catch{jupiterRaster.failed=true;lastHud=-1;return false}
  if(!immersive&&power>.25){
    pen.save();
    pen.globalAlpha*=power;
    if(line)paintOpalLine(line,p);
    if(visit.inspect){
      circle(pen,p.x,p.y,6,null,'#0a111cbf',3.1);
      circle(pen,p.x,p.y,6,null,'#eafff7',1.3);
    }
    pen.restore();
  }
  return true;
}
function centerJupiter(x,y){
  const p=hot.find(r=>r.o===jupiter)?.p;
  if(!p||!opalReady()){selectObject(jupiter);return}
  const frame=jupiterFrame(visit.time),view=globeView(getCam(),frame,frame.sun);
  const q=jupiterRay(view,(x-p.x)/p.size,(p.y-y)/p.size);
  if(!q)return;
  visit.body=jupiter.id;visit.inspect=true;dismiss();showHover(null);
  travel({...state,...globePose(jupiterAim(q,frame))},level,640);
}

function jupiterIllustration(){
  const site=jupiterPose(redSpot.id,visit.time);
  return {yaw:state.yaw-site.yaw+.33,pitch:state.pitch-site.pitch-.52};
}

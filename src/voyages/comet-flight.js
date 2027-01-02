'use strict';
// Time is TDB. The latter columns author a virtual view, including a
// deliberately slow spin for a legible day/night cycle during the passage.
//     s    JD         Sun lon  azimuth latitude  km    focal
const cometRoad=[
  [ 0,2456069.5,-151, -82,   18,  6.15, .91],
  [12,2456875.5,-211,-112,   33,  5.28, .85],
  [23,2456973.5,-296,-157,   60,  3.43, .72],
  [34,2457152.5,-408,-245,   21,  7.36, .82],
  [40,2457214.5,-450,-302,   12,  6.76, .88],
  [47,2457247.5,-494,-403,  -18,  7.9, .83],
  [55,2457268.5,-540,-436,   -2, 10.4, .85],
  [63,2457330.5,-586,-472,  -32,  4.7, .81],
  [70,2457466.5,-598,-526,   14,  8.9, .87],
  [80,2457661.5,-669,-618,   48,  3.7, .75],
  [89,2458045.5,-738,-677,   38,  7.4, .95],
  [96,2458396.5,-779,-716,   23, 14.6, 1.04]
];
const cometDuration=96;
function cometTimeAt(jd){
  let lo=0,hi=cometDuration;
  for(let i=0;i<25;i++){
    const t=(lo+hi)*.5;
    if(voyageCurve(cometRoad,t)<jd)lo=t;else hi=t;
  }
  return (lo+hi)*.5;
}
function cometPolar(az,el){return [cos(az)*cos(el),sin(az)*cos(el),sin(el)]}
function cometFlightAt(time){
  const column=i=>voyageCurve(cometRoad,time,i);
  const st=cometState(column(1)),sun=norm(mul(st.pos,-1));
  const e=23.4392911*RAD;
  const [a,b,c]=cometPolar(69.54*RAD,64.11*RAD);
  const north=[a,b*cos(e)+c*sin(e),c*cos(e)-b*sin(e)];
  const side=norm(cross(north,sun)),meridian=cross(side,north);
  const phase=column(2)*RAD;
  const x=add(mul(meridian,cos(phase)),side,-sin(phase));
  const y=cross(north,x);
  const body=p=>[dot(p,x),dot(p,y),dot(p,north)];
  const local=body(sun),latitude=Math.asin(local[2])/RAD;
  // A relative visual envelope guided by Hansen et al. (2016). A 21-day
  // lag puts peak activity after perihelion. No absolute production claim.
  const lag=cometState(st.jd-21);
  const activity=clamp(pow(1.243259/lag.au,lag.jd<2457247.5?5.3:7.1));
  return {...st,time,latitude,sun:local,tail:mul(local,-1),velocity:body(norm(st.vel)),
    az:column(3)*RAD,alt:column(4)*RAD,range:column(5),lens:column(6),activity,x,y,north};
}
function cometToSky(c,p){
  const convert=v=>{
    const [x,y,z]=add(add(mul(p.x,v[0]),p.y,v[1]),p.north,v[2]);
    const e=23.4392911*RAD;
    return [x,y*sin(e)+z*cos(e),z*sin(e)-y*cos(e)];
  };
  return {...c,forward:convert(c.forward),right:convert(c.right),up:convert(c.up)};
}
function cometFrame(eye,forward,vertical,lens,w,h){
  const right=norm(cross(forward,vertical));
  return {eye,forward,right,up:cross(right,forward),w,h,
    cx:w*.5,cy:h*(w<h?.473:.445),focal:min(w,h)*lens};
}
function cometFollow(p,s,w,h){
  const direction=cometPolar(p.az-s.yaw,clamp(p.alt-s.pitch,-1.55,1.55));
  const eye=mul(direction,p.range);
  const portrait=w<h?lerp(.79,1.37,smooth((p.range-3.6)/5.7)):1;
  return cometFrame(eye,mul(direction,-1),[0,0,1],p.lens*s.zoom*portrait,w,h);
}
// Closest intersection against the actual irregular surface, including
// the reentrant neck. Only used on pointer selection and boarding.
function cometImpact({points:v,faces:f},eye,ray){
  let best=Infinity,index=-1;
  const [dx,dy,dz]=ray;
  for(let i=0;i<f.length;i+=3){
    const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
    const x=v[a],y=v[a+1],z=v[a+2];
    const ax=v[b]-x,ay=v[b+1]-y,az=v[b+2]-z;
    const bx=v[c]-x,by=v[c+1]-y,bz=v[c+2]-z;
    const px=dy*bz-dz*by,py=dz*bx-dx*bz,pz=dx*by-dy*bx;
    const det=px*ax+py*ay+pz*az;
    if(abs(det)<1e-13)continue;
    const tx=eye[0]-x,ty=eye[1]-y,tz=eye[2]-z;
    const u=(tx*px+ty*py+tz*pz)/det;
    if(u<0||u>1)continue;
    const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax;
    const m=(dx*qx+dy*qy+dz*qz)/det;
    if(m<0||u+m>1)continue;
    const t=(bx*qx+by*qy+bz*qz)/det;
    if(t>1e-6&&t<best){best=t;index=i/3}
  }
  return index<0?null:{index,distance:best,point:add(eye,ray,best)};
}
function cometPerch(model,index){
  if(!Number.isInteger(index)||index<0||index>=model.faces.length/3){
    index=cometImpact(model,[-1.27,-.09,4],[0,0,-1]).index;
  }
  const corner=i=>{
    const a=3*model.faces[3*index+i];
    return [model.points[a],model.points[a+1],model.points[a+2]];
  };
  const a=corner(0),b=corner(1),c=corner(2);
  const point=mul(add(add(a,b),c),1/3);
  const normal=norm(cross(add(b,a,-1),add(c,a,-1)));
  const up=norm(add(normal,norm(point),.27));
  const hit=cometImpact(model,point,up);
  const height=hit?min(.085,hit.distance*.35):.085;
  const eye=add(point,up,height);
  const aim=point[0]<.4?[1.44,-.46,1.23]:[-1.16,.3,1.45];
  const tangent=cross(up,cross(add(aim,point,-1),up));
  const front=norm(hypot(...tangent)>.001?tangent:cross(up,[0,1,0]));
  // Aim at the skyline seen from this plate. Using the tangent alone
  // can leave the camera staring at rock on the steep walls of the neck.
  const horizon=new Float32Array(27).fill(-1.52),right=cross(front,up),v=model.points;
  for(let i=0;i<v.length;i+=3){
    const x=v[i]-eye[0],y=v[i+1]-eye[1],z=v[i+2]-eye[2];
    const d=x*front[0]+y*front[1]+z*front[2];
    if(d<=0)continue;
    const offset=x*right[0]+y*right[1]+z*right[2];
    if(abs(offset)>.77*d)continue;
    const j=clamp(round(offset/d*17)+13,0,26);
    const h=x*up[0]+y*up[1]+z*up[2];
    horizon[j]=max(horizon[j],Math.atan2(h,sqrt(d*d+offset*offset)));
  }
  horizon.sort();
  const pitch=clamp(horizon[13]-.04,-1.12,1.06);
  return {point,eye,index,up,front,height,pitch};
}
function cometRide(site,s,w,h){
  const {eye,up,front}=site;
  const across=cross(front,up);
  const bearing=add(mul(front,cos(s.yaw)),across,sin(s.yaw));
  const pitch=clamp(s.pitch+site.pitch,-1.55,1.55);
  const forward=add(mul(bearing,cos(pitch)),up,sin(pitch));
  return cometFrame(eye,forward,up,.77*s.zoom,w,h);
}

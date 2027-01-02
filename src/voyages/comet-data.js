/* Body-fixed positions are in km. The compressed mesh is decoded once
   per flight. The parallel-plate prediction is inverted with integers. */
'use strict';
function cometShape(){
  const {count,triangles,scale,data}=window.CG67.shape,bytes=atob(data);
  const raw=new Int32Array(count*3),faces=new Uint16Array(triangles*3);
  const stack=new Uint16Array(triangles*3+6);
  let offset=0,n=0,j=0,top=0;
  function read(){
    let b,v=0,shift=0;
    do{
      if(offset>=bytes.length||shift>28)throw Error('Invalid SHAP5 bitstream');
      b=bytes.charCodeAt(offset++);
      v|=(b&127)<<shift;shift+=7;
    }while(b&128);
    return v;
  }
  function point(x,y,z){
    for(let k=0;k<3;k++){
      const d=read();
      const prediction=x===undefined?0:raw[3*x+k]+raw[3*y+k]-raw[3*z+k];
      raw[3*n+k]=prediction+((d>>>1)^-(d&1));
    }
    return n++;
  }
  function push(a,b,c){
    stack[top++]=b;stack[top++]=a;stack[top++]=c;
  }
  point();point();point();
  faces[j++]=0;faces[j++]=1;faces[j++]=2;
  push(0,1,2);push(1,2,0);push(2,0,1);
  while(top){
    const z=stack[--top],y=stack[--top],x=stack[--top],code=read();
    if(!code)continue;
    const v=code===1?point(x,y,z):n+1-code;
    if(v<0||v>=n||j>=faces.length)throw Error('Invalid SHAP5 triangle');
    faces[j++]=x;faces[j++]=y;faces[j++]=v;
    push(y,v,x);push(v,x,y);
  }
  point(); // Original vertex 4815 is isolated.
  if(n!==count||j!==faces.length||offset!==bytes.length)throw Error('Incomplete SHAP5 model');
  const points=new Float32Array(raw.length);
  for(let i=0;i<points.length;i++)points[i]=raw[i]/scale;
  return {points,faces};
}
// Cubic interpolation of Sun-centered geometric states in the mean ecliptic
// of J2000. The derivative supplies the velocity in AU per TDB day.
function cometState(jd){
  const {start,end,delta}=window.CG67;
  if(!window.CG67.knots){
    for(let i=3;i<delta.length;i++){
      for(let k=0;k<6;k++)delta[i][k]+=3*delta[i-1][k]-3*delta[i-2][k]+delta[i-3][k];
    }
    window.CG67.knots=delta;
  }
  const {knots}=window.CG67;
  jd=clamp(jd,start,end);
  const stride=window.CG67.step,i=min(knots.length-2,floor((jd-start)/stride));
  const t0=start+i*stride,step=min(end-t0,stride),u=(jd-t0)/step,u2=u*u;
  const a=knots[i],b=knots[i+1],pos=[],vel=[];
  for(let k=0;k<3;k++){
    const x=a[k]*1e-10,dx=(b[k]-a[k])*1e-10;
    const v=a[k+3]*1e-12*step,w=b[k+3]*1e-12*step;
    const t=3*dx-2*v-w,j=v+w-2*dx;
    pos.push(x+v*u+t*u2+j*u2*u);
    vel.push((v+2*t*u+3*j*u2)/step);
  }
  const day=new Date(floor(jd-2440587.5)*86400000);
  const date=day.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][day.getUTCMonth()]+' '+day.getUTCFullYear();
  return {jd,pos,vel,date,au:hypot(...pos),kms:hypot(...vel)*149597870.7/86400};
}

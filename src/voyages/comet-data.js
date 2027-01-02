'use strict';
function cometShape(){
  // Original SHAP5 vertex 4815 is isolated.
  return decodeBodyShape(window.CG67.shape,1);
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

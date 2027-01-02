'use strict';
// A planar Hill encounter. Distances are scaled by the half-width of
// the gap, and time by inverse orbital angular frequency. The outer
// edge starts with circular shear. Reflect it to get the leading edge.
function gapWake(radius,half,mass,step=.016){
  const strength=(mass*6.67430e-20/ringGM)*(radius/half)**3;
  const length=40,resolution=20;
  const samples=new Float32Array(length*resolution*2+1);
  function derivative([x,z,v,w]){
    const r2=x*x+z*z,g=strength/(r2*sqrt(r2));
    return [v,w,-2*w-g*x,2*v+(3-g)*z];
  }
  const delta=(v,w,k)=>[v[0]+k*w[0],v[1]+k*w[1],v[2]+k*w[2],v[3]+k*w[3]];
  let state=[length,1,-1.5,0],index=1;
  for(let n=0;index<samples.length;n++){
    if(n>200/step)throw Error('Gap edge escaped the local model');
    const a=derivative(state),b=derivative(delta(state,a,step*.5));
    const c=derivative(delta(state,b,step*.5)),d=derivative(delta(state,c,step));
    const next=state.map((v,j)=>v+step*(a[j]+2*b[j]+2*c[j]+d[j])/6);
    while(index<samples.length&&next[0]<=length-index/resolution){
      const x=length-index/resolution;
      const k=(state[0]-x)/(state[0]-next[0]);
      const offset=(lerp(state[1],next[1],k)-1)*half;
      samples[index++]=offset*smooth((length-abs(x))/8);
    }
    state=next;
  }
  return {half,length,resolution,samples};
}
function gapDeflection(wake,along,radial){
  if(!wake)return 0;
  const {samples,half,length,resolution}=wake;
  const r=abs(radial)/half;
  if(r>=3||r<=.23||abs(along)>=length*half)return 0;
  const sign=radial<0?-1:1;
  const u=(length-sign*along/half)*resolution,i=floor(u);
  const displacement=lerp(samples[i],samples[i+1],u-i);
  return sign*displacement*smooth((r-.23)/.39)*smooth((3-r)/1.55);
}

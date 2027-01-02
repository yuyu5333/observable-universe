'use strict';
// NASA's public map contains ordered ground positions, not a timestamp
// or height for every fix. Estimate the timing from spacing, speed and
// duration. Ease the vertical profile and interpolate the endpoint yaws.
// The unfiltered map line stays available in the log.
function sortiePath(leg){
  const origin=groundFrame(leg.start[1],leg.start[0],marsDatum);
  const raw=[],tiles=new Set();
  let x=0,y=0;
  for(let j=0;j<leg.track.length;j+=2){
    x+=leg.track[j];y+=leg.track[j+1];
    const q={lon:leg.start[0]+x*1e-7,lat:leg.start[1]+y*1e-7};
    tiles.add(jezeroWindow(jezeroPixel(q)));
    raw.push(surfaceXZ(origin,q));
  }
  // Return to the exact map anchor without the path's storage rounding.
  const last=raw.length-1;
  raw[0]=[0,0];
  raw[last]=surfaceXZ(origin,{lon:leg.end[0],lat:leg.end[1]});
  const freq=last/leg.seconds;
  // The first 17 legs have a much denser cadence. Suppress rapid
  // navigation jitter visually, including the excursion on flight 6.
  const width=max(2,Math.ceil(freq*(leg.number===6?2.4:1.36)));
  const kernel=Array.from({length:width},(_,i)=>(1-(i/width)**2)**2);
  const line=raw.map((v,i)=>{
    let u=0,w=0,total=0;
    for(let k=1-width;k<width;k++){
      const d=kernel[abs(k)],q=raw[clamp(i+k,0,last)];
      u+=d*q[0];w+=d*q[1];total+=d;
    }
    const blend=smooth(min(i,last-i)/width);
    return [lerp(v[0],u/total,blend),lerp(v[1],w/total,blend)];
  });
  // Some 1 Hz tracks skip samples. Allow more time for long intervals
  // without losing the hovers at repeated positions. The motion of a
  // stationary flight in map coordinates is mostly navigation noise.
  const gaps=[];
  for(let i=1;i<=last;i++){
    const span=hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);
    const dt=span/max(.5,leg.speed);
    gaps.push(dt);
  }
  let lo=0,hi=1/freq;
  for(let k=0;k<18;k++){
    const mid=.5*(lo+hi);
    let total=0;
    for(const dt of gaps)total+=max(dt,mid);
    if(total>leg.seconds)hi=mid;else lo=mid;
  }
  const times=[0];
  let clock=0;
  for(const dt of gaps)times.push(clock+=max(dt,hi));
  for(let i=1;i<=last;i++)times[i]*=leg.seconds/clock;
  const rise=leg.number===1?3.1:min(.31*leg.seconds,max(3.5,leg.peak*.85));
  const fall=leg.number===1?6:min(.34*leg.seconds,max(5,leg.peak*1.1));
  return {leg,origin,raw,line,last,times,tiles:[...tiles],rise,fall};
}
function rotorSample(path,t){
  const {leg,line,last,times,rise,fall}=path;
  let i=0,j=last;
  while(i+1<j){
    const k=(i+j)>>1;
    if(times[k]>t)j=k;else i=k;
  }
  const dt=times[j]-times[i],u=clamp((t-times[i])/dt);
  const a=line[max(0,i-1)],b=line[i],c=line[i+1],d=line[min(last,i+2)];
  const interp=k=>{
    const p=c[k]-b[k],l=i?dt*(c[k]-a[k])/(times[j]-times[i-1]):0;
    const r=j<last?dt*(d[k]-b[k])/(times[j+1]-times[i]):0;
    return b[k]+u*(l+u*(3*p-2*l-r+u*(l+r-2*p)));
  };
  const h=leg.peak*min(smooth(t/rise),smooth((leg.seconds-t)/fall));
  const yaw=leg.start[2]*RAD+shortAngle((leg.end[2]-leg.start[2])*RAD)*smooth((t/leg.seconds-.16)/.68);
  return {x:interp(0),z:interp(1),h,yaw};
}

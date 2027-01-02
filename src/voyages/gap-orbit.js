'use strict';
// Geometric position (km) and velocity (km/s) in the ICRF. The table
// contains one-minute knots. Evaluate position and its derivative together.
function gapVector(track,seconds,column){
  const phase=clamp(seconds/60,0,track.length-1);
  const i=min(track.length-2,floor(phase)),t=phase-i;
  const a=track[i],b=track[i+1],v=[];
  for(let j=0;j<3;j++){
    const k=column+j,delta=b[k]-a[k],p=a[k+3]*60,q=b[k+3]*60;
    const c=3*delta-2*p-q,d=p+q-2*delta;
    v[j]=a[k]+t*(p+t*(c+t*d));
    v[j+3]=(p+t*(2*c+3*d*t))/60;
  }
  return v;
}
function closestGapTime(data){
  let lo=0,hi=(data.track.length-1)*60;
  for(let i=0;i<36;i++){
    const t=(lo+hi)/2,a=gapVector(data.track,t,0);
    if(a[0]*a[3]+a[1]*a[4]+a[2]*a[5]<0)lo=t;
    else hi=t;
  }
  return (lo+hi)/2;
}
// Both flybys occur after the leap second at the end of 2016.
// NAIF naif0012.tls gives TDB minus UTC for these two 2017 intervals.
function gapUTC(tdb){
  const t=(tdb-Date.UTC(2000,0,1,12))*.001;
  const m=6.239996+1.99096871e-7*t;
  const delta=37+32.184+.001657*sin(m+.01671*sin(m));
  return new Date(round(tdb-1000*delta)).toISOString().slice(0,-1);
}
// Local axes are prograde, north and outward.
function gapState(data,seconds){
  seconds=clamp(seconds,0,2160);
  const {track,begin}=data;
  const elapsed=Date.parse(begin+'Z')+seconds*1000;
  const T=(elapsed/86400000-10957.5)/36525;
  const north=sky(40.589-.036*T,83.537-.004*T);
  // sky(ra, dec) uses the atlas Y-up convention. The vectors here are
  // equatorial XYZ, with positive Z toward the north celestial pole.
  const pole=[north[0],-north[2],north[1]];
  const orbit=gapVector(track,seconds,6);
  const east=norm(cross(pole,orbit));
  const out=cross(east,pole),local=v=>[dot(v,east),dot(v,pole),dot(v,out)];
  const ship=local(gapVector(track,seconds,0)),sun=norm(local(gapVector(track,seconds,12)));
  const clock=new Date(elapsed).toISOString().slice(11,19)+' TDB';
  return {east,north:pole,out,sun,ship,range:hypot(...ship),r:dot(out,orbit),h:dot(pole,orbit),
    kms:hypot(...orbit.slice(3)),clock,utc:gapUTC(elapsed),seconds};
}

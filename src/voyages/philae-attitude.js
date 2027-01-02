'use strict';
// Spacecraft basis in the rotating comet frame. Inside a data gap only
// the boundary orientations are constrained. The camera stays stabilized
// even when the lander spins during the time-compressed descent.
function philaeAttitude(sec){
  const ms=sec*1000;
  let i=0,j=philaePoses.length-1;
  while(j-i>1){
    const m=(i+j)>>1;
    if(philaePoses[m][0]>ms)j=m;else i=m;
  }
  const a=philaePoses[i],b=philaePoses[j],span=b[0]-a[0];
  const u=clamp((ms-a[0])/span),gap=span>30000;
  const reconstructed=!gap||u===0||u===1;
  const {x,y,north}=philaeBasis(a,b,gap?smooth(u):u,1);
  // The number of turns between these solutions is unknown. Suggest
  // slow tumbling after first contact without inventing an angular rate.
  const roll=gap&&a[0]===25143980?TAU*2*smooth(u):0;
  const front=add(mul(x,cos(roll)),y,sin(roll));
  return {front,left:cross(north,front),up:north,reconstructed};
}

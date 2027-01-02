'use strict';
function gapInfo(name){
  // Reference radii are volume equivalents of the meshes. Use these for
  // framing only. The geometry keeps its dimensions in kilometers.
  if(name==='pan')return {name,title:'Pan',gap:'Encke Gap',radius:13.696,orbit:133584,width:322,mass:4.95e15,day:'7 Mar 2017',photo:'PIA21436',fov:.27};
  if(name==='daphnis')return {name,title:'Daphnis',gap:'Keeler Gap',radius:3.893,orbit:136504,width:35,mass:7.70e13,day:'16 Jan 2017',photo:'PIA21056',fov:.073};
  return null;
}
// Start Daphnis high over its wakes. Pan's ridge is easier to trace near
// the plane. Neither camera substitutes for the spacecraft ephemeris.
// Seconds, radii, longitude from outward, elevation, roll, lens.
const gapTrips={
  pan:[
    [0,101,-.34,.63,-.23,1.17],
    [10,32,-.86,.49,-.08,1.06],
    [16,13,-1.18,.34,.05,.98],
    [24,6.3,-1.31,.19,.08,.95],
    [31,4.9,-1.02,.032,.025,.98],
    [37,4.15,-.25,-.15,-.06,.94],
    [43,3.69,.58,.13,-.105,.91],
    [51,4.24,1.11,.32,.09,.97],
    [58,5.46,1.32,.18,.14,.98],
    [65,7.32,1.61,-.23,.005,1.06],
    [74,13.2,2.22,-.49,-.18,1.23],
    [80,24,2.81,-.39,-.23,1.42],
    [86,48,3.3,-.19,-.12,1.76]
  ],
  daphnis:[
    [0,89,.26,1.12,-.08,1.48],
    [8,48,.14,.67,.03,1.35],
    [16,21,.44,.28,.09,1.12],
    [24,8,.95,.19,.11,1.04],
    [31,5.2,.76,.018,.05,1.03],
    [37,4.08,-.36,-.13,.01,.92],
    [43,3.62,-1.53,.24,-.12,.86],
    [53,4.6,-1.96,.06,-.07,.93],
    [60,5.6,-2.12,.34,.04,.97],
    [65,7.5,-2.27,-.22,.13,1.06],
    [73,16,-2.73,-.53,.16,1.33],
    [86,79,-3.28,-.38,-.14,1.84]
  ]
};
for(const route of Object.values(gapTrips))for(const a of route)a[1]=Math.log(a[1]);
function gapPose(s,route){
  const {product,options,track}=route;
  const epoch=gapState(product,s.time*2160/ringDuration);
  const f=i=>voyageCurve(gapTrips[options.name],s.time,i);
  let direction,roll,lens,range,elev,az,dx=0,dy=0;
  if(track){
    // Cassini and the simulated tracking lens have independent geometry.
    // Panning the lens must never move the spacecraft off the trajectory.
    direction=epoch.ship;
    range=epoch.range;
    elev=Math.asin(direction[1]/range);
    az=Math.atan2(direction[0],direction[2]);
    lens=.5/Math.tan(options.fov*RAD/2);
    dx=s.yaw/lens;dy=s.pitch/lens;roll=0;
  }else{
    range=exp(f(1))*options.radius;
    az=f(2)-s.yaw;
    elev=clamp(f(3)-s.pitch,-1.53,1.53);
    roll=f(4);lens=f(5);
  }
  lens*=s.zoom;
  if(route.from){
    const from=route.from,k=smooth(route.blend);
    range=exp(lerp(Math.log(from.range),Math.log(range),k));
    lens=exp(lerp(Math.log(from.lens),Math.log(lens),k));
    elev=lerp(from.elev,elev,k);
    const turn=az-from.az;
    az=from.az+Math.atan2(sin(turn),cos(turn))*k;
    dx=lerp(from.dx,dx,k);dy=lerp(from.dy,dy,k);
    roll=lerp(from.roll,roll,k);
    direction=null;
  }
  if(!direction)direction=mul([sin(az)*cos(elev),sin(elev),cos(az)*cos(elev)],range);
  const eye=add([0,epoch.h,epoch.r],direction);
  return {eye,tracking:track||!!route.from,center:mul(direction,-1),range,az,elev,dx,dy,
    yaw:-az+dx,pitch:-elev+dy,roll,lens,cx:.5,cy:.465,
    x:eye[0]*1000,h:eye[1]*1000,r:hypot(eye[0],eye[2]),epoch};
}

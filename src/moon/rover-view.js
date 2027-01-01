'use strict';
// These are simulated cameras. Mast starts at the stereo camera head.
// Follow moves around the vehicle without changing its steering.
function yutuWelcome(s,camera){
  // Only the named rover destination starts here. Leave Chang'e 4 and
  // every saved walk at their original ground coordinates.
  Object.assign(s,{x:5.5,z:7.13,yaw:-.85,tilt:-.252,target:1});
  walkBound(s);s.trail=[[s.x,s.z]];
  if(camera!=='follow'&&camera!=='mast')return;
  s.bootView={yaw:s.yaw,tilt:s.tilt,zoom:1};
  Object.assign(s,{driving:true,drop:0,follow:camera==='follow',target:2});
  yutuDefaultLens(s);
}
function yutuDefaultLens(s){
  s.yaw=shortAngle(s.rover.heading+(s.follow?.58:0));
  s.tilt=s.follow?-.36:-.31;s.zoom=1;s.look=null;
}
function yutuCamera(s,follow){
  if(!s.driving||!!s.follow===follow)return;
  const saved=s.roverLenses??={};
  saved[!follow]={pan:shortAngle(s.yaw-s.rover.heading),tilt:s.tilt,zoom:s.zoom};
  s.follow=follow;s.look=null;
  const dest=saved[follow];
  if(dest){
    s.yaw=shortAngle(s.rover.heading+dest.pan);s.tilt=dest.tilt;s.zoom=dest.zoom;
  }else yutuDefaultLens(s);
  walkMode(s);dirty=true;
}
function yutuAimPoint(s){
  const {origin}=roverPose(s);
  return [origin[0],origin[1]+.73,origin[2]];
}
function yutuFollowView(s,yaw,tilt){
  const target=yutuAimPoint(s),[x,y,z]=target;
  const a=-sin(yaw),b=cos(yaw),distance=3.86;
  // Raise the boom above the surface, landing gear and stationary
  // visitor. Smooth shoulders keep small heading changes continuous.
  let grade=-Math.tan(clamp(tilt,-1.46,.13));
  for(let i=1;i<=20;i++){
    const r=distance*i/20,u=x+a*r,v=z+b*r;
    const ground=walkFloor(s.mesh,u,v);
    let margin=.195;
    if(abs(u)<5.5&&abs(v)<5){
      for(const o of s.obstacles){
        if(o===s.rover)continue;
        const t=clamp((o.r+.39-hypot(u-o.x,v-o.z))/.43);
        const top=o===s.spots[0]?3.55:abs(o.z)<1?2.32:1.55;
        margin=max(margin,top*smooth(t));
      }
    }
    if(abs(u-s.x)<1&&abs(v-s.z)<1){
      margin=max(margin,2.18*smooth((.96-hypot(u-s.x,v-s.z))/.48));
    }
    grade=max(grade,(ground+margin-y)/r);
  }
  const pitch=-Math.atan(grade),span=distance*cos(pitch);
  return {tilt:pitch,eye:[x+span*a,y-distance*sin(pitch),z+span*b]};
}

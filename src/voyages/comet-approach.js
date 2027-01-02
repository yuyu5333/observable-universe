'use strict';
function cometRotate(v,axis,angle){
  const a=cos(angle),b=sin(angle);
  return add(add(mul(v,a),cross(axis,v),b),axis,dot(v,axis)*(1-a));
}
function cometTurn(a,b){
  const rot=cross(a,b),angle=Math.atan2(hypot(...rot),dot(a,b));
  const axis=hypot(...rot)>1e-9?norm(rot):norm(cross(a,abs(a[2])<.9?[0,0,1]:[0,1,0]));
  return v=>cometRotate(a,axis,v*angle);
}
// When the selected plate is hidden on the other lobe, climb clear of
// the model before swinging around it. All interior segments are ray
// tested. The exterior chords lie beyond the SHAP5 bounding sphere.
function cometWaypoints(mesh,start,end){
  function clear(a,b){
    const d=add(b,a,-1),hit=cometImpact(mesh,a,norm(d));
    return !hit||hit.distance>hypot(...d);
  }
  const a=start.eye,b=end.eye,r=3.3;
  if(clear(a,b))return [a,b];
  function outside(c){
    const p=c.eye,d=hypot(...p);
    if(d>=r)return p;
    const unit=norm(p);
    const tries=[unit,norm(add(c.up,unit)),c.up,c.forward,mul(c.forward,-1),c.right,mul(c.right,-1)];
    for(const dir of tries){
      const k=dot(p,dir),t=-k+sqrt(k*k+r*r-d*d);
      const q=add(p,dir,t);
      if(clear(p,q))return q;
    }
  }
  const x=outside(start),y=outside(end);
  if(!x||!y)return null;
  const u=norm(x),v=norm(y),turn=cometTurn(u,v);
  const steps=max(2,Math.ceil(Math.acos(clamp(dot(u,v),-1,1))/.36));
  const points=[a];
  if(x!==a)points.push(x);
  for(let i=1;i<steps;i++)points.push(mul(turn(i/steps),r));
  if(y!==b)points.push(y);
  points.push(b);
  return points;
}
function cometApproach(start,end,path,t){
  if(t<=0)return start;
  if(t>=1)return end;
  let length=0;
  const measures=path.map((p,i)=>{
    if(i)length+=hypot(...add(p,path[i-1],-1));
    return length;
  });
  const fraction=smooth(t),d=length*fraction;
  let k=1;
  while(k+1<measures.length&&measures[k]<d)k++;
  const weight=(d-measures[k-1])/max(1e-8,measures[k]-measures[k-1]);
  const eye=path[k].map((p,i)=>lerp(path[k-1][i],p,weight));
  const a=start.forward,b=end.forward;
  const n=cross(a,b),axis=hypot(...n)>1e-9?norm(n):start.up;
  const angle=Math.atan2(hypot(...n),dot(a,b));
  const forward=cometRotate(a,axis,angle*fraction);
  const transported=cometRotate(start.up,axis,angle);
  const roll=Math.atan2(dot(cross(transported,end.up),b),dot(transported,end.up));
  const up=cometRotate(cometRotate(start.up,axis,angle*fraction),forward,roll*fraction);
  const right=cross(forward,up);
  return {...end,eye,forward,right,up,focal:lerp(start.focal,end.focal,fraction)};
}

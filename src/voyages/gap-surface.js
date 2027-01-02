'use strict';
// The PDS shape has +X toward Saturn, +Y trailing, +Z north.
// Rotate the body frame into the prograde / north / outward local frame.
function gapSurface(product){
  const mesh=decodeBodyShape(product.shape);
  const v=mesh.points;
  let limit=0;
  for(let i=0;i<v.length;i+=3){
    const x=v[i],y=v[i+1],z=v[i+2];
    v[i]=-y;v[i+1]=z;v[i+2]=-x;
    limit=max(limit,x*x+y*y+z*z);
  }
  mesh.material='icy';
  mesh.limit=sqrt(limit);mesh.radius=gapInfo(product.name).radius;
  return bodyVertices(mesh,mesh.limit*.48);
}
function paintGapBody(c,w,h,rgba,depth){
  const {center,mesh}=c.body;
  paintBodySurface(mesh,c,{...c,eye:mul(center,-1)},w,h,rgba,depth);
}

// Software-only shadow approximation using the volume-equivalent sphere.
function gapShade(scene,x,z){
  const {body,eye,sun}=scene;
  const y=eye[1]+body.center[1],dz=z-scene.bodyRadius;
  const t=x*sun[0]-y*sun[1]+dz*sun[2];
  if(t>=0)return 1;
  const r2=x*x+y*y+dz*dz-t*t;
  return 1-.81*smooth((1.1-r2/(body.mesh.radius**2))/.16);
}

'use strict';
// Shared mesh builder. Normalize midpoint vertices before each split so
// adjoining triangles sample exactly the same displacement at a seam.
function voyageSphere(level,emit){
  const g=(1+sqrt(5))/2;
  const v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],
    [0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(norm);
  const triangles=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
    [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
    [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
    [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  function split(a,b,c,n){
    if(!n){emit(a,b,c);return}
    const ab=norm(add(a,b)),bc=norm(add(b,c)),ac=norm(add(a,c));
    split(a,ab,ac,n-1);split(b,bc,ab,n-1);split(c,ac,bc,n-1);split(ab,bc,ac,n-1);
  }
  for(const [a,b,c] of triangles)split(v[a],v[b],v[c],level);
}
function iceMesh(level){
  const deform=([x,y,z])=>{
    const d=.93+.135*sin(x*5+3*y)*cos(4*z-2*y)+.071*sin(11*z+y)*cos(8*y+7*x)+.042*cos(20*x-15*z+7*y);
    return [1.12*x*d,.82*y*d,.95*z*d];
  };
  const result=new Float32Array(20*4**level*18);
  let i=0;
  voyageSphere(level,(a,b,c)=>{
    const p=deform(a),q=deform(b),r=deform(c);
    const n=norm(cross(add(q,p,-1),add(r,p,-1)));
    for(const point of [p,q,r]){
      result.set(point,i);
      result.set(norm(add(n,norm(point),.51)),i+3);
      i+=6;
    }
  });
  return result;
}

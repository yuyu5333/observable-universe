'use strict';
// The optional patch shares the SHAP5 topology outside the landing area.
// Every split on a shared edge also splits the neighboring triangle.
function philaeRefine(base,faces){
  const inside=new Set(faces),nodes=new Set(),rest=[],points=Array.from(base.points);
  let core=[],rim=[];
  for(const index of faces){
    for(let k=0;k<3;k++){
      const i=base.faces[3*index+k];
      core.push(i);nodes.add(i);
    }
  }
  for(let i=0;i<base.faces.length;i+=3){
    if(inside.has(i/3))continue;
    const a=base.faces[i],b=base.faces[i+1],c=base.faces[i+2];
    (+nodes.has(a)+nodes.has(b)+nodes.has(c)>1?rim:rest).push(a,b,c);
  }
  for(let level=0;level<3;level++){
    const mid=new Map(),next=[],border=[];
    const edge=(a,b)=>a<b?a*65536+b:b*65536+a;
    function split(a,b){
      const id=edge(a,b);
      if(mid.has(id))return mid.get(id);
      const i=points.length/3;
      if(i>=65536)throw Error('Landing terrain too large');
      for(let k=0;k<3;k++)points.push((points[3*a+k]+points[3*b+k])*.5);
      nodes.add(i);mid.set(id,i);return i;
    }
    for(let i=0;i<core.length;i+=3){
      const a=core[i],b=core[i+1],c=core[i+2];
      const x=split(a,b),y=split(b,c),z=split(c,a);
      next.push(a,x,z,x,b,y,z,y,c,x,y,z);
    }
    function stitch(a,b,c){
      const x=mid.get(edge(a,b));
      if(x!==undefined){stitch(a,x,c);stitch(x,b,c)}
      else if(mid.has(edge(b,c)))stitch(b,c,a);
      else if(mid.has(edge(c,a)))stitch(c,a,b);
      else border.push(a,b,c);
    }
    for(let i=0;i<rim.length;i+=3)stitch(rim[i],rim[i+1],rim[i+2]);
    core=next;rim=border;
  }
  return {points,nodes,faces:new Uint16Array(rest.concat(rim,core))};
}
function philaeTerrain(base){
  const {points,nodes,faces}=philaeRefine(base,philaeRelief.faces);
  const data=atob(philaeRelief.height);
  if(data.length!==nodes.size*2)throw Error('Missing landing elevations');
  let n=0;
  for(const i of nodes){
    const d=(data.charCodeAt(n++)|data.charCodeAt(n++)<<8)<<16>>16;
    const u=norm([points[3*i]-1.1,points[3*i+1]+.42,points[3*i+2]-.06]);
    for(let j=0;j<3;j++)points[3*i+j]+=u[j]*d/32000;
  }
  return {points:new Float32Array(points),faces};
}

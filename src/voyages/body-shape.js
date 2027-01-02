/* Body-fixed positions are in km. The compressed mesh is decoded once
   on demand. The edge prediction is inverted with integers. */
'use strict';
function decodeBodyShape(shape,isolated=0){
  const {count,triangles,scale,data}=shape,bytes=atob(data);
  const raw=new Int32Array(count*3),faces=new Uint16Array(triangles*3);
  const stack=new Uint16Array(triangles*3+6);
  let offset=0,n=0,j=0,top=0;
  function read(){
    let b,v=0,shift=0;
    do{
      if(offset>=bytes.length||shift>28)throw Error('Invalid shape bitstream');
      b=bytes.charCodeAt(offset++);
      v|=(b&127)<<shift;shift+=7;
    }while(b&128);
    return v;
  }
  function point(x,y,z){
    if(n>=count)throw Error('Invalid vertex count');
    for(let k=0;k<3;k++){
      const d=read();
      const prediction=x===undefined?0:raw[3*x+k]+raw[3*y+k]-raw[3*z+k];
      raw[3*n+k]=prediction+((d>>>1)^-(d&1));
    }
    return n++;
  }
  function push(a,b,c){
    if(top+3>stack.length)throw Error('Invalid edge stack');
    stack[top++]=b;stack[top++]=a;stack[top++]=c;
  }
  point();point();point();
  faces[j++]=0;faces[j++]=1;faces[j++]=2;
  push(0,1,2);push(1,2,0);push(2,0,1);
  while(top){
    const z=stack[--top],y=stack[--top],x=stack[--top],code=read();
    if(!code)continue;
    const v=code===1?point(x,y,z):n+1-code;
    if(v<0||v>=n||j>=faces.length)throw Error('Invalid shape triangle');
    faces[j++]=x;faces[j++]=y;faces[j++]=v;
    push(y,v,x);push(v,x,y);
  }
  for(let i=0;i<isolated;i++)point();
  if(n!==count||j!==faces.length||offset!==bytes.length)throw Error('Incomplete shape model');
  const points=new Float32Array(raw.length);
  for(let i=0;i<points.length;i++)points[i]=raw[i]/scale;
  return {points,faces};
}

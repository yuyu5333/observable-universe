'use strict';
function bodyVertices(mesh,unit=1){
  const {points:v,faces:f}=mesh;
  const out=mesh.vertices=new Float32Array(v.length/3*7);
  const smooth=new Float32Array(v.length),count=new Uint16Array(v.length/3);
  function normal(i,x,y,z){
    const j=7*i;
    out[j+3]+=x;out[j+4]+=y;out[j+5]+=z;
  }
  function neighbor(a,b,field){
    for(let j=0;j<3;j++)smooth[a*3+j]+=field[b*3+j];
  }
  for(let i=0;i<f.length;i+=3){
    const a=3*f[i],b=3*f[i+1],c=3*f[i+2];
    const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
    const u=v[c]-v[a],s=v[c+1]-v[a+1],t=v[c+2]-v[a+2];
    for(let j=i;j<i+3;j++){
      normal(f[j],y*t-z*s,z*u-x*t,x*s-y*u);count[f[j]]++;
    }
  }
  for(let i=0;i<count.length;i++){
    const j=7*i;
    const len=hypot(out[j+3],out[j+4],out[j+5]);
    for(let k=0;k<3;k++){
      out[j+k]=v[i*3+k];
      out[j+3+k]=len?out[j+3+k]/len:+(k===2);
    }
    out[j+6]=.915;
  }
  // Estimate concavity across multiple neighborhoods. Coordinates for
  // rendering stay untouched. Only the ambient fill light uses this field.
  const work=v.slice();
  for(let pass=0;pass<6;pass++){
    smooth.fill(0);
    for(let i=0;i<f.length;i+=3){
      neighbor(f[i],f[i+1],work);
      neighbor(f[i+1],f[i+2],work);
      neighbor(f[i+2],f[i],work);
    }
    for(let i=0;i<count.length;i++){
      const j=i*7;
      if(!count[i])continue;
      let concavity=0;
      for(let k=0;k<3;k++){
        const a=i*3+k;
        work[a]=.36*work[a]+.64*smooth[a]/count[i];
        concavity+=(work[a]-v[a])*out[j+3+k];
      }
      if(pass===0||pass===5)out[j+6]=clamp(out[j+6]-concavity*(pass===0?20:10)/unit,.28,1);
    }
  }
  return mesh;
}
function bodyShadowFrame(sun){
  const x=norm(cross(abs(sun[2])<.94?[0,0,1]:[0,1,0],sun));
  return {x,y:cross(sun,x)};
}

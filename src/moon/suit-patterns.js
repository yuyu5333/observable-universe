'use strict';
// One indexed garment in local meters. Separate pattern pieces retain
// their own UVs and smooth normals, including the back of the helmet.
function suitPatterns(){
  let count=0,used=0,bone=1,groups=new Uint8Array(39500);
  let data=new Float32Array(12*39500),links=new Uint8Array(39500),faces=new Uint16Array(172000);
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],axes=[X,Y,Z];
  function point(p,n,u,v,m){
    if(count===links.length){
      if(count>=65535)throw Error('Suit vertex limit');
      const next=new Float32Array(2*data.length);next.set(data);data=next;
      const bones=new Uint8Array(2*links.length);bones.set(links);links=bones;
      const grip=new Uint8Array(links.length);grip.set(groups);groups=grip;
    }
    let i=count*12;
    for(let j=0;j<3;j++)data[i++]=p[j];
    for(let j=0;j<3;j++)data[i++]=n[j];
    data[i++]=u;data[i++]=v;
    for(let j=0;j<3;j++)data[i++]=m[j]/255;
    data[i]=m[3];groups[count]=m[4]||0;links[count++]=bone;
  }
  function quad(a,b,c,d){
    if(faces.length-used<6){
      const bigger=new Uint16Array(faces.length*2);bigger.set(faces);faces=bigger;
    }
    faces[used++]=a;faces[used++]=b;faces[used++]=c;
    faces[used++]=a;faces[used++]=c;faces[used++]=d;
  }
  // Smooth the tangent across the seam, retaining a duplicate column
  // for the U coordinates. V runs up a sleeve, U winds around the body.
  function surface(w,h,fn,m,loop=true,flip=false){
    const row=w+1,points=[],start=count;
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)points.push(fn(i/w,j/h,i,j));
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const k=j*row+i,p=points[k];
      const u=add(points[i<w?k+1:loop?k+1-w:k],points[i?k-1:loop?k+w-1:k],-1);
      const v=add(points[j<h?k+row:k],points[j?k-row:k],-1);
      const n=norm(flip?cross(u,v):cross(v,u));
      point(p,n,i/w,j/h,typeof m==='function'?m(i,j):m);
      if(i&&j){
        const d=start+k,a=d-1-row,b=d-1,c=d-row;
        if(flip)quad(a,c,d,b);
        else quad(a,b,d,c);
      }
    }
  }
  const local=(p,axes,x,y,z)=>[0,1,2].map(k=>p[k]+axes[0][k]*x+axes[1][k]*y+axes[2][k]*z);
  function slab(p,size,m,r=.01,frame=axes){
    // Filleted rectangular case with lips on both faces.
    const [x,y,z]=size.map(t=>t*.5),corner=min(x*.92,y*.92,r),f=min(corner*.43,z*.72);
    const steps=corner<.003?1:3;
    const path=(u,v,i,j)=>{
      const group=floor(i/(steps+1))%4,t=(i%(steps+1))/steps;
      const a=(group+t)*PI*.5,side=group===0||group===3?1:-1,up=group<2?1:-1;
      const k=j===0||j===3?corner-f:corner,h=[-z,-z+f,z-f,z][j];
      return local(p,frame,side*(x-corner)+k*cos(a),up*(y-corner)+k*sin(a),h);
    };
    const w=4*(steps+1);
    surface(w,3,path,m,true,true);
    for(const sign of [-1,1]){
      const start=count;
      point(local(p,frame,0,0,z*sign),mul(frame[2],sign),.5,.5,m);
      for(let i=0;i<=w;i++){
        const a=path(0,0,i,sign>0?3:0),d=add(a,p,-1);
        point(a,mul(frame[2],sign),.5+dot(d,frame[0])/(2*x),.5+dot(d,frame[1])/(2*y),m);
        if(i){
          if(faces.length-used<3){const next=new Uint16Array(faces.length*2);next.set(faces);faces=next}
          faces[used++]=start;faces[used++]=start+i+(sign<0?1:0);faces[used++]=start+i+(sign<0?0:1);
        }
      }
    }
  }
  function ellipsoid(p,r,m,n=14,rows=9,frame=axes){
    surface(n,rows,(u,v)=>{
      const a=TAU*u,b=(v-.5)*(PI-.004),c=cos(b);
      return local(p,frame,r[0]*sin(a)*c,r[1]*sin(b),-r[2]*cos(a)*c);
    },m);
  }
  function profile(rows,m,n=20,exponent=1){
    const arc=v=>Math.sign(v)*abs(v)**exponent;
    surface(n,rows.length-1,(u,v,i,j)=>{
      const [y,x,z=x,cx=0,cz=0]=rows[j],a=TAU*u;
      return [cx+x*arc(sin(a)),y,cz-z*arc(cos(a))];
    },m);
  }
  // Sweep a tube along a curved route. Parallel transport prevents
  // abrupt changes of the cross section at a bend in a hose.
  function hose(path,r,m,n=8,caps=false,rib=0){
    let axis;
    const rings=path.map((p,i)=>{
      const t=norm(add(path[min(path.length-1,i+1)],path[max(0,i-1)],-1));
      if(!axis)axis=abs(t[0])<.86?X:Z;
      const v=norm(cross(t,axis));axis=cross(v,t);
      const rad=(typeof r==='number'?r:r[i])*(1+(i%2?rib:-rib));
      return [p,mul(axis,rad),mul(v,rad)];
    });
    if(caps){
      for(const i of [rings.length-1,0]){
        const edge=rings[i],q=[edge[0],mul(edge[1],.004),mul(edge[2],.004)];
        if(i)rings.push(q);else rings.unshift(q);
      }
    }
    surface(n,rings.length-1,(u,v,i,j)=>{
      const [p,x,y]=rings[j];return add(add(p,x,cos(TAU*u)),y,sin(TAU*u));
    },m,true,true);
  }
  function tube(a,b,r,m,n=12,q=r,open=false){
    hose([a,b],[r,q],m,n,!open);
  }
  function label(p,w,h,m,frame=axes){
    surface(1,1,(u,v)=>local(p,frame,(u-.5)*w,(v-.5)*h,0),m,false);
  }
  function finish(lower){
    if(count>65535)throw Error('Suit index limit');
    return {src:data.slice(0,count*12),bones:links.slice(0,count),groups:groups.slice(0,count),faces:faces.slice(0,used),lower};
  }
  return {X,Y,Z,surface,ellipsoid,slab,profile,tube,hose,label,local,finish,
    bind(id){bone=id},size(){return used}};
}

// Each record is [x,y,z,r,g,b,intensity,diameter]. All generated structures
// are illustrations. Observational coordinates are kept in separate buffers.
function clouds(seed) {
  const rand=rng(seed), data=[];
  const g=()=> (rand()+rand()+rand()+rand()-2)*1.73;
  const put=(p,color,a,s)=>data.push(p[0],p[1],p[2],color[0],color[1],color[2],a,s);
  const ice=[.28,.61,1],violet=[.46,.32,1],fog=[.27,.39,.9],aqua=[.15,.81,.98],gold=[1,.53,.25],white=[.9,.96,1];
  const blend=(c1,c2,t)=>[lerp(c1[0],c2[0],t),lerp(c1[1],c2[1],t),lerp(c1[2],c2[2],t)];
  function disc(center,radius,axis,normal,total,spiral=true){
    const z=norm(normal),u=norm(cross(z,axis)),v=cross(z,u);
    const local=(x,y,h)=>[0,1,2].map(i=>center[i]+radius*(x*v[i]+y*u[i]+z[i]*h));
    const warm=[1,.68,.36], luminous=[1,.87,.68];
    for(let i=0;i<total;i++){
      const r=rand()**.84;
      const arm=floor(rand()*4);
      const a=(spiral?arm*PI/2+3.45*Math.log(r+.20)+(.07+rand()**2*.63)*g()+.04*sin(r*35+arm):rand()*TAU);
      const thick=spiral?.011:.17;
      const p=local(cos(a)*r,sin(a)*r,g()*(thick+.043*(1-r)**4));
      const q=rand(), c=r<.18?warm:q<.34?luminous:q<.79?[.48,.74,1]:q<.94?[.58,.55,1]:[1,.29,.49];
      put(p,c,(.095+rand()**4*1.05)*(1-r**5),.75+rand()**4*2.3);
      if(i%9===0)put(p,c,.032*(1-r*r),4+rand()*8);
    }
    for(let j=0;j<total*.22;j++){
      const p=local(.16*g(),.082*g(),.06*g());
      put(p,rand()>.4?warm:luminous,.063,1.42);
    }
    put(center,warm,.24,spiral?32:10);put(center,luminous,.72,spiral?9:4);
  }
  function survey(index){
    if(index===1){
      const d=window.STARS;
      for(let i=0;i<d.length;i+=5){
        const r=d[i+2]/160;
        if(r>2)continue;
        const q=sky(d[i],d[i+1],r),t=clamp(d[i+4]/1.7);
        const c=t<.4?blend(ice,white,t*2.5):blend(white,gold,(t-.4)/.6);
        const b=clamp((11-d[i+3])/10);
        put(q,c,(.43+b*.5)*clamp(2-r),1.9+b**2*4);
        if(b>.47)put(q,c,b*b*.32*clamp(2-r),6+b*10);
      }
    }else{
      const d=window.GALAXIES, scale=index===5?720:index===4?95:4;
      for(let i=0;i<d.length;i+=3){
        const r=d[i+2]/scale;
        if(r>1.95)break;
        const q=sky(d[i],d[i+1],r);
        const c=rand()<.24?gold:blend([.44,.83,1],[.44,.34,.95],clamp(r*.83));
        const b=pow(rand(),3);
        put(q,c,(.55+.55*b)*clamp(1.95-r),(2.1+2.7*b)*(index===4?1.45:1));
        if(b>.46)put(q,c,.135*clamp(1.95-r),8+5*b);
      }
    }
  }
  function belt(){
    for(let j=0;j<2000;j++){
      const r=orbitR(2.74+g()*.25),a=rand()*TAU;
      put([r*cos(a),.014*g(),r*sin(a)],[.74,.78,1],.12+rand()*.35,1.35);
    }
  }
  return {disc,survey,belt,result:()=>new Float32Array(data)};
}

const buffers=new Map();
function getBuffer(i){
  if(buffers.has(i))return buffers.get(i);
  const b=clouds(9321+i);
  if(i===6||i===7){
    const buf=i===6?makeWebField():makeOuterSystem();
    buffers.set(i,buf);return buf;
  }
  if(i===2)b.disc(centers[2],1.04,norm(centers[2]),sky(192.86,27.13),90500);
  if(i===0)b.belt();
  if(i===1||i===4||i===5)b.survey(i);
  if(i===3){

    for(const o of objects.filter(x=>x.ly>100000&&x.ly<4.6e6&&x.kind==='Galaxy')){
      const major=['andromeda','triangulum','lmc','smc'].indexOf(o.id);
      if(major===0)continue; // M31 has its own photometric map.
      b.disc(position(o,3),[.121,.055,.027,.019][major]||.012,[.3,1,.1],major===0?[.261,.878,-.397]:[-.978,.107,.162],major===0?32500:major===1?9000:major>1?1450:170,major===0||major===1);
    }
  }
  const buf=b.result();buffers.set(i,buf);return buf;
}

// A distant, decorative sky sphere responds to rotation without translation.
// The survey stars use their measured distances in a separate buffer.
let skySphere;
function starBackdrop(){
  if(skySphere)return skySphere;
  const rand=rng(28461),buf=[];
  const north=sky(192.86,27.13);
  const pole=norm(cross(north,[0,1,0])),plane=cross(north,pole);
  function light(p,c,a,r){buf.push(...p,...c,a,r)}
  for(let i=0;i<39000;i++){
    let angle=rand()*TAU,height=rand()*2-1;
    if(i%3===0)height=(rand()+rand()+rand()-1.5)*.34;
    const w=sqrt(1-height*height);
    const p=mul(add(add(mul(north,height),pole,w*cos(angle)),plane,w*sin(angle)),3.45);
    const m=rand()**14;
    const color=rand()<.17?[1,.69,.48]:rand()<.58?[.56,.72,1]:[.89,.93,1];
    light(p,color,.17+rand()*.38+m*.83,1.03+rand()*.97+m*2.3);
    if(m>.55){
      light(p,color,.19*m,9+rand()*8);
      if(m>.91)light(p,color,.048,27+rand()*11);
    }
  }
  skySphere=new Float32Array(buf);
  return skySphere;
}

// Each record is [x,y,z,r,g,b,intensity,diameter]. All generated structures
// are illustrations. Observational coordinates are kept in separate buffers.
function clouds(seed) {
  const rand=rng(seed), data=[];
  const g=()=> (rand()+rand()+rand()+rand()-2)*1.73;
  const put=(p,color,a,s)=>data.push(p[0],p[1],p[2],color[0],color[1],color[2],a,s);
  const at=(p,w)=>[p[0]+w*g(),p[1]+w*g(),p[2]+w*g()];
  const ball=()=>{let p;do p=[rand()*2-1,rand()*2-1,rand()*2-1];while(dot(p,p)>1);return p};
  const ice=[.28,.61,1],violet=[.46,.32,1],fog=[.27,.39,.9],aqua=[.15,.81,.98],gold=[1,.53,.25],white=[.9,.96,1];
  const blend=(c1,c2,t)=>[lerp(c1[0],c2[0],t),lerp(c1[1],c2[1],t),lerp(c1[2],c2[2],t)];
  function web(){
    // Distort clustered graph filaments in 3-D to hint at voids, sheets and knots.
    const nodes=[{p:O,m:1,c:ice}];
    for(let i=0;i<595;i++){
      const p=mul(ball(),.945);
      if(nodes.some(n=>dot(add(n.p,p,-1),add(n.p,p,-1))<.006))continue;
      const t=sin(p[0]*5+1.2)*cos(p[1]*6-p[2]*3);
      const c=t<0?blend(ice,violet,-t):blend(ice,aqua,t*.94);
      nodes.push({p,c,m:.12+pow(rand(),3)*.94});
    }
    for(let i=0;i<nodes.length;i++){
      const {p,c,m}=nodes[i], hot=rand()>.70, core=hot?gold:blend(c,white,.32);
      put(p,core,.68*m,4+m*2);
      put(p,core,(hot?.58:.34)*m,8+m*12);
      put(p,hot?gold:c,(hot?.13:.065)*m,38+m*65);
      for(let k=0;k<30+m*110;k++){
        const q=at(p,(rand()**3)*.028+.002);
        put(q,rand()<.32?core:c,.12+.34*rand(),.9+1.45*rand());
      }
      const neighbors=nodes.map((n,j)=>{const v=add(n.p,p,-1);return {j,d:dot(v,v)}})
        .sort((a,b)=>a.d-b.d).slice(1,7);
      for(const {j,d} of neighbors){
        if(j<i||d>.14||rand()>.8)continue;
        const n=nodes[j], vec=add(n.p,p,-1), len=sqrt(d);
        const w=.24+rand()**2*1.35;
        const curve=mul(ball(),len*.26), eddy=mul(ball(),len*.058);
        const N=floor(190*len*(1+w));
        const hairs=2+floor(rand()*4);
        for(let b=0;b<hairs;b++){
          const sub=mul(ball(),len*.095),f=rand()*TAU;
          for(let k=0;k<N;k++){
            const t=rand(), a=sin(t*PI),s=sin(2*PI*t+f),drift=sin(t*13+f);
            let q=p.map((v,h)=>v+t*vec[h]+a*(curve[h]+sub[h]*s+eddy[h]*(drift+.2*sin(29*t))));
            q=at(q,(.0014+.011*rand()**3)*(.58+.64*a));
            if(dot(q,q)>.939)continue;
            const hue=blend(c,n.c,t);
            const br=rand()**3;
            put(q,hue,(.08+.26*br)*w,.9+rand()*.97+br*.55);
            if(k%14===0)put(q,hue,.019*w,6+rand()*9);
          }
        }
      }
    }
    for(let i=0;i<29000;i++){
      const q=ball();put(q,rand()<.85?ice:gold,.11+rand()**4*.8,.95+rand()**3*1.8);
    }
    // Last-scattering shell, with stylized color variations, not a CMB survey map.
    for(let i=0;i<52500;i++){
      const q=mul(norm(ball()),.9801+.002*g());
      const t=sin(q[0]*28+sin(q[1]*13)+q[2]*30)*sin(q[1]*39+q[0]*14)*.5+.5;
      put(q,blend([.22,.38,.85],[.24,.85,1],t),.075+rand()*.18,1.25+rand()*.84);
    }
  }
  function disc(center,radius,axis,normal,total,spiral=true){
    const z=norm(normal),u=norm(cross(z,axis)),v=cross(z,u);
    const local=(x,y,h)=>[0,1,2].map(i=>center[i]+radius*(x*v[i]+y*u[i]+z[i]*h));
    const warm=[1,.68,.36], luminous=[1,.87,.68];
    for(let i=0;i<total;i++){
      const r=rand()**.84;
      const arm=floor(rand()*4);
      const a=(spiral?arm*PI/2+3.45*Math.log(r+.20)+(.11+rand()**4*.44)*g()+.04*sin(r*35+arm):rand()*TAU);
      const thick=spiral?.018:.17;
      const p=local(cos(a)*r,sin(a)*r,g()*(thick+.043*(1-r)**4));
      const q=rand(), c=r<.18?warm:q<.31?luminous:q<.75?ice:q<.94?violet:[1,.36,.58];
      put(p,c,(.14+rand()**3*.75)*(1-r**4),.88+rand()**3*2);
      if(i%9===0)put(p,c,.032*(1-r*r),4+rand()*8);
    }
    for(let j=0;j<total*.22;j++){
      const p=local(.16*g(),.082*g(),.06*g());
      put(p,rand()>.4?warm:luminous,.145,1.65);
    }
    put(center,warm,.24,72);put(center,luminous,.42,24);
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
  return {web,disc,survey,belt,result:()=>new Float32Array(data)};
}

const buffers=new Map();
function getBuffer(i){
  if(buffers.has(i))return buffers.get(i);
  const b=clouds(9321+i);
  if(i===6)b.web();
  if(i===2)b.disc(centers[2],1.04,norm(centers[2]),sky(192.86,27.13),90500);
  if(i===0)b.belt();
  if(i===1||i===4||i===5)b.survey(i);
  if(i===3){
    b.disc(O,.073,[0,0,1],sky(192.86,27.13),2600);
    for(const o of objects.filter(x=>x.ly>100000&&x.ly<4.6e6&&x.kind==='Galaxy')){
      const major=['andromeda','triangulum','lmc','smc'].indexOf(o.id);
      b.disc(position(o,3),[.121,.055,.027,.019][major]||.012,[.3,1,.1],[.61,.36,.8],major===0?3300:major>0?750:145,major===0||major===1);
    }
  }
  const buf=b.result();buffers.set(i,buf);return buf;
}

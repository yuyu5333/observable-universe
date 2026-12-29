// A stylized three-dimensional web, independent of the survey catalogs.
// A filament lies along the common edge of three expanding voids. Intersect
// their bisector planes, then clip that line against every other cell.
function makeWebField(seed=9327) {
  const random=rng(seed);
  const gaussian=()=>1.73*(random()+random()+random()+random()-2);
  const ball=()=>{
    let q;
    do q=[random()*2-1,random()*2-1,random()*2-1]; while(dot(q,q)>1);
    return q;
  };
  const sites=[];
  for(let i=0;i<88;i++){
    const p=mul(ball(),1.26);
    if(sites.every(q=>dot(add(q,p,-1),add(q,p,-1))>.085)) sites.push(p);
  }
  const edges=[], knots=new Map();
  let total=0;
  for(let i=0;i<sites.length;i++){
    const p=sites[i], offsets=sites.map(q=>add(q,p,-1));
    const radii=offsets.map(d=>dot(d,d)*.5);
    for(let j=i+1;j<sites.length;j++){
      if(radii[j]>.82)continue;
      for(let k=j+1;k<sites.length;k++){
        if(radii[k]>.82)continue;
        const a=offsets[j],b=offsets[k],axis=cross(a,b);
        const norm2=dot(axis,axis);
        if(norm2<1e-8)continue;
        const foot=add(add(p,cross(b,axis),radii[j]/norm2),cross(axis,a),radii[k]/norm2);
        const dir=mul(axis,1/sqrt(norm2)),mid=-dot(foot,dir);
        const d2=.938**2-dot(foot,foot)+mid*mid;
        if(d2<=0) continue;
        let lo=mid-sqrt(d2),hi=mid+sqrt(d2);
        const relative=add(foot,p,-1);
        for(let t=0;t<sites.length&&lo<hi;t++){
          if(t===i||t===j||t===k)continue;
          const side=dot(dir,offsets[t]);
          const cut=(radii[t]-dot(relative,offsets[t]))/side;
          if(side<0)lo=max(lo,cut);
          else hi=min(hi,cut);
        }
        if(hi-lo<.009)continue;
        const start=add(foot,dir,lo),end=add(foot,dir,hi);
        const mass=.12+random()**2*1.35;
        for(const q of [start,end]){
          if(dot(q,q)>.878)continue;
          const key=q.map(v=>round(v*1e4)).join(',');
          if(!knots.has(key))knots.set(key,{q,mass:0});
          knots.get(key).mass+=mass;
        }
        total+=(hi-lo)*(.38+mass);
        edges.push({start,end,mass,length:hi-lo});
      }
    }
  }
  const data=new Float32Array(435000*8);
  let n=0;
  function put(x,y,z,col,alpha,size) {
    if(x*x+y*y+z*z>.9649**2)return;
    data[n++]=x; data[n++]=y; data[n++]=z;
    data[n++]=col[0]; data[n++]=col[1]; data[n++]=col[2];
    // Fade distant ends individually instead of tracing a hard boundary.
    data[n++]=alpha*(1-.78*smooth((x*x+y*y+z*z-.66)/.28)); data[n++]=size;
  }
  const amber=[1,.42,.105], hot=[1,.78,.4], pearl=[.81,.95,1];
  const skyBlue=[.19,.52,1], cobalt=[.20,.32,.96], cyan=[.11,.87,1], violet=[.61,.25,.98];
  function shade([x,y,z]){
    const hue=sin(5*x+1.8*sin(5*y)-z*4)*cos(4*z+y*5)+.38*sin(z*10+x*7);
    return hue<-.51?violet:hue<-.17?cobalt:hue>.47?cyan:skyBlue;
  }
  // Smooth displacements bend adjacent strands together at junctions.
  const warp=([x,y,z])=>[
    x+.046*sin(y*8+z*5)*cos(z*8-x*4)+.011*cos(22*z+10*y),
    y+.057*cos(z*6-x*4)*sin(x*8+y*3)+.015*sin(17*x+15*z),
    z+.042*cos(y*7+x*3)*sin(x*8+z*4)+.009*sin(26*y-8*x)
  ];
  // Fine braided strands, diffuse ribbons and a faint cloud of outliers.
  for(const edge of edges){
    const {start,end,mass,length}=edge;
    const count=round(306000*length*(.38+mass)/total);
    const delta=add(end,start,-1), breadth=min(.055,length*.19);
    const phase=random()*TAU;
    const streams=3+floor(5*random());
    for(let j=0;j<streams;j++){
      const u=mul(ball(),breadth), v=mul(ball(),breadth*.5);
      const phi=TAU*random(), scale=.7+random()*.65;
      const spread=j===0?.00075:.001+random()**2*.008;
      const pieces=max(2,round(length*310));
      for(let t=0;t<pieces;t++){
        const fraction=(t+.5)/pieces,gate=sin(PI*fraction);
        const p=warp(add(start,delta,fraction));
        const a=gate*(.6*sin(fraction*8+phi)+.15*cos(fraction*19+phase));
        const b=gate*cos(fraction*6+phi);
        const x=p[0]+a*u[0]+b*v[0],y=p[1]+a*u[1]+b*v[1],z=p[2]+a*u[2]+b*v[2];
        const col=shade(p);
        const contrast=(.53+mass*.45)*scale*(.7+.52*sin(phase+fraction*12)**2);
        // Broad light traces the same bent spine as the individual points.
        if(!j&&t%4===0)put(x,y,z,col,.011*contrast,24+32*mass);
        if(j===1&&t%3===0)put(x,y,z,col,.028*contrast,10+14*gate);
        const m=floor(count/(pieces*streams)+random());
        for(let k=0;k<m;k++){
          const width=spread+.029*random()**6;
          const br=random()**4;
          const mist=random()<.057;
          put(x+gaussian()*width,y+gaussian()*width,z+gaussian()*width,
            br>.96?pearl:col,contrast*(mist?.026:.083+.21*br),
            mist?6+random()*14:.92+random()*.68+br*.81);
        }
      }
    }
  }
  // Mass-rich vertices have a diffuse envelope, satellite groups and a hot core.
  for(const {q,mass} of knots.values()){
    const p=warp(q), hue=shade(p), strength=clamp(mass*.26,.08,1.28);
    const warm=random()<.34, bright=warm?hot:pearl, halo=warm?amber:hue;
    const core=strength*(.32+random()**1.4);
    put(...p,halo,.135*core,52+62*core);
    put(...p,halo,.07*core,88+32*core);
    put(...p,halo,.44*core,13+13*core);
    put(...p,bright,.93*core,4+3.7*core);
    for(let i=0;i<4;i++){
      const center=i?add(p,ball(),.018+random()*.052):p;
      const weight=i?.23:1;
      for(let j=0;j<220*strength*weight;j++){
        const w=(.003+.044*random()**2)*sqrt(weight);
        const pixel=random()**3;
        put(center[0]+gaussian()*w,center[1]+gaussian()*w,center[2]+gaussian()*w,
          pixel>.72?bright:halo,.085+pixel*.32,.92+pixel*1.45);
      }
    }
  }
  for(let i=0;i<20500;i++){
    const q=mul(ball(),.961),spark=random()**7;
    put(...q,random()<.17?hot:skyBlue,.09+.76*spark,.85+spark*1.8);
  }

  return data.subarray(0,n);
}

// Higher spatial resolution inside the large illustrative web. Blend this
// smaller region into the same world coordinates above the survey limit.
let innerWeb;
function detailedWeb(){
  if(innerWeb)return innerWeb;
  const source=makeWebField(12839);
  const out=new Float32Array(source.length/2);
  let k=0;
  for(let i=0;i<source.length;i+=16){
    const r=hypot(source[i],source[i+1],source[i+2]);
    if(r>=.9||r<.07)continue;
    out.set(source.subarray(i,i+8),k);
    out[k+6]*=smooth((.9-r)/.36)*smooth((r-.07)/.1);
    k+=8;
  }
  innerWeb=out.slice(0,k);
  return innerWeb;
}

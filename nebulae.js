// Illustrative, object-local particle distributions. The sky positions come from
// the landmark catalog, but the shapes, colors and internal structures are models.
const getDeepField=(()=>{
  const cache=new Map();
  const models={
    orion:orion,eagle:eagle,ring:ring,crab:crab,pleiades:pleiades,
    'omega-centauri':globular,m13:globular,m87:virgoA
  };
  const kinds={'Galaxy cluster':cluster,Supercluster:supercluster,Quasar:quasar};
  const ice=[.56,.81,1], blue=[.15,.38,1], cyan=[.08,.86,1], mint=[.18,1,.73];
  const rose=[1,.14,.33], scarlet=[1,.145,.055], copper=[1,.4,.09], amber=[1,.68,.26];
  const violet=[.56,.25,1], pearl=[.95,.98,1], cream=[1,.84,.65];
  function mix(a,b,t){
    t=clamp(t);
    return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  }
  function build(o,model){
    let seed=92;
    for(const ch of o.id) seed=Math.imul(seed,31)+ch.charCodeAt(0);
    const rand=rng(seed), g=()=>1.73*(rand()+rand()+rand()+rand()-2);
    // Align the model's reference view with the initial camera, then leave all
    // particles fixed in world axes as the user flies around or through them.
    const axes=o.survey&&sourceAxes(o);
    const {right,up,back}=axes?{right:axes.major,up:axes.minor,back:axes.back}:
      camera(0,0,1,1.38,.43,3.2,O,-.12);
    const data=new Float32Array(240000*8);
    const exposure=({orion:1.54,ring:1.95,eagle:1.75,crab:1.29,pleiades:1.66})[o.id]||1;
    let n=0;
    function point(x,y,z,c,a,s){
      if(a<.001||x*x+y*y+z*z>=.99999)return;
      for(let i=0;i<3;i++)data[n++]=x*right[i]+y*up[i]+z*back[i];
      data[n++]=c[0];data[n++]=c[1];data[n++]=c[2];
      data[n++]=a;data[n++]=s;
    }
    // Narrow grains and broad, low-energy kernels form a translucent medium.
    function gas(x,y,z,c,k){
      const t=rand();
      if(t<.15)point(x,y,z,c,.014*k*exposure,7+rand()*11);
      else point(x,y,z,c,(.046+.045*rand())*k*exposure,2.1+rand()*2.6);
    }
    function star(x,y,z,c,b){
      point(x,y,z,pearl,b*.92,1.25+b*2.1);
      point(x,y,z,c,b*.52,3.5+b*4.8);
      point(x,y,z,c,b*.135,10+b*18);
      if(b<1.6)return;
      point(x,y,z,c,.13*b,38+b*27);
      for(let axis=0;axis<4;axis++)for(let k=0;k<56;k++){
        const t=k/56, d=t*b*.041, a=axis*PI*.5+.21;
        point(x+d*cos(a),y+d*sin(a),z,c,.19*(1-t)**2,1.8);
      }
    }
    const table=Float32Array.from({length:16384},rand);
    function noise(x,y){
      const ix=floor(x),iy=floor(y),u=smooth(x-ix),v=smooth(y-iy);
      const x0=ix&127,x1=(ix+1)&127,y0=(iy&127)<<7,y1=((iy+1)&127)<<7;
      return lerp(lerp(table[x0+y0],table[x1+y0],u),lerp(table[x0+y1],table[x1+y1],u),v)-.5;
    }
    const cloud=(x,y)=>noise(x*6,y*6)+.64*noise(17*x+23,17*y)+
      .43*noise(x*39,y*39)+.28*noise(x*95,y*95)+.17*noise(x*215,y*215);
    model({id:o.id,o,rand,g,point,star,gas,noise,cloud});
    if(n>data.length)throw Error('Deep field exceeded its particle budget');
    return data.slice(0,n);
  }
  function scatter({rand,g,point,star},count){
    for(let i=0;i<count;i++){
      const a=TAU*rand(),r=sqrt(rand()),x=r*cos(a),y=r*sin(a),z=.33*g();
      const c=rand()<.27?cream:ice,b=rand()**7;
      if(b>.95)star(x,y,z,c,.33+rand()*.75);
      else point(x,y,z,c,.12+.72*b,.85+rand()+1.5*b);
    }
  }
  // The cavity around the Trapezium opens into two folded wings. A narrow
  // cut in the luminous front traces the dark dust lane above the core.
  function orion(ctx){
    const {rand,g,gas,star,cloud}=ctx;
    for(let i=0;i<194000;i++){
      const a=TAU*rand(),r=sqrt(rand()),x=r*cos(a),y=.84*r*sin(a);
      const f=cloud(x,y),w=cloud(x+9,y-2);
      const Y=y+.22*abs(x)+.078*f+.05*sin(7*x);
      const d=sqrt(x*x+1.34*Y*Y);
      const mouth=abs(x+.58*Y-.09+.07*w)-max(0,Y)*.36;
      const dark=1-smooth((Y-.026)/.14)*smooth((.046-mouth)/.055);
      const arc=Y-.095-.29*sin(4*x+1.35)-.13*f;
      const wall=exp(-65*arc*arc);
      const ridge=.39+.64*sin(16*d+5*w+sin(19*Y))**2;
      const k=(.62+.42*ridge+.7*wall+1.5*exp(-19*d*d))*exp(1.46*f)*
        smooth((.99-d+.19*f)/.48)*(.034+.966*dark);
      const c=mix(mix(mint,ice,d*4),mix(rose,violet,.5+w),smooth((d+.15*f-.1)/.4));
      gas(x,y,.12*w-.27*d+.12*sin(4*x+Y*3)+g()*(.026+.06*r),mix(c,cream,.48*wall),k);
    }
    for(const [x,y,b] of [[.01,.016,1.9],[-.046,-.03,1.5],[.025,-.043,1.37],[-.053,.02,1.22],
      [.32,-.09,1.35],[-.57,.39,1.56],[.33,.45,1.3]])star(x,y,.01,ice,b);
    scatter(ctx,4900);
  }
  function eagle(ctx){
    const {rand,g,gas,star,cloud,noise}=ctx;
    const towers=[[-.10,.56,.143], [.171,.22,.11], [.441,.052,.087]];
    for(let i=0;i<210000;i++){
      const a=TAU*rand(),r=sqrt(rand()),x=r*cos(a),y=r*sin(a);
      const f=cloud(x,y),w=cloud(x+2,y-7);
      let edge=2,h=0;
      for(const [cx,tip,width] of towers){
        const t=tip-y,axis=cx-.36*y+.026*sin(16*y)+.041*w;
        const radius=width*(.73+.49*max(0,t)+.21*cos(9*t)+.72*f+.17*sin(y*36));
        const d=hypot(x-axis,max(0,-t+f*.14)*.85)-radius;
        if(d<edge){edge=d;h=t}
      }
      const rim=exp(-abs(edge)*53)*(.75+.7*exp(-h*h*6));
      const background=smooth((edge+.015)/.073);
      const glow=.48+.48*noise(4*x,3*y)+.25*y;
      const c=mix(mix(copper,cyan,glow+.34*y+.4*w),amber,1-background+rim);
      const k=(.069+.89*background+1.42*rim)*exp(1.32*f)*smooth((1-r)/.32);
      gas(x,y,.09*w+.13*sin(y*4+x*3)-.24*background+.055*g(),c,k);
    }
    for(let j=0;j<28;j++)star(g()*.31,.48+g()*.16,g()*.19,ice,.5+rand()**3*1.06);
    scatter(ctx,5200);
  }
  function ring(ctx){
    const {rand,g,gas,star,cloud}=ctx;
    for(let i=0;i<157000;i++){
      const a=rand()*TAU,u=cos(a),v=sin(a);
      const h=(rand()-.5)*2,w=cloud(u+3+h*.23,v+h*.27);
      const skin=i<126000;
      const r=skin?.606+.044*g()+.054*w+.035*cos(a*8+h*3)-.13*h*h:sqrt(rand())*.58;
      const hue=mix(mix(cyan,mint,.5+w),mix(copper,rose,.42+w),smooth((r-.505+.031*w)/.129));
      const b=skin?.96*exp(.98*w)*(1-.76*h*h):.78;
      const x=r*u,y=r*.81*v;
      gas(x*.94-y*.32,x*.32+y*.94,.37*h+.015*g(),skin?hue:blue,b);
    }
    for(let j=0;j<24000;j++){
      const a=rand()*TAU,r=.8+.074*sin(a*14)+.018*g();
      gas(r*cos(a),r*.82*sin(a),.16*g(),rose,.38);
    }
    star(0,0,0,ice,1.82);
    scatter(ctx,3300);
  }
  function crab(ctx){
    const {rand,g,gas,star,cloud}=ctx;
    // Blue diffuse interior wrapped by curving, fragmented shock filaments.
    for(let i=0;i<76000;i++){
      const x=g()*.29,y=g()*.23,z=g()*.24;
      const f=cloud(x,y);
      gas(x-.4*y,y+.35*x,z,mix(blue,mint,.4+f),.93*exp(f));
    }
    for(let j=0;j<162;j++){
      const normal=norm([g(),g(),g()]),u=norm(cross(normal,[0,1,0])),v=cross(normal,u);
      const a=rand()*TAU,span=.34+rand()*1.38,depth=.53+rand()*.27;
      const c=rand()<.21?mint:mix(copper,scarlet,rand());
      for(let k=0;k<655;k++){
        const t=rand(),b=a+t*span;
        const x=u[0]*cos(b)+v[0]*sin(b),y=u[1]*cos(b)+v[1]*sin(b),z=u[2]*cos(b)+v[2]*sin(b);
        const f=cloud(x+z*.3,y-z*.2);
        const r=depth+.09*f+g()*(.004+.019*rand()**2);
        gas(r*(x-.31*y),r*(.71*y+.4*x),z*r*.69,c,(.6+.8*rand())*sin(t*PI));
      }
    }
    star(0,0,0,ice,1.85);
    scatter(ctx,3800);
  }
  function pleiades(ctx){
    const {rand,g,gas,star,cloud}=ctx;
    const members=[[-.62,.08,.05,2.44],[-.57,.17,.13,1.57],[-.04,-.02,.09,3.05],
      [.045,.36,-.11,2.42],[.27,.29,-.16,1.83],[.38,.22,-.1,1.2],
      [.49,.02,-.08,2.26],[.26,-.34,.04,2.57],[.66,-.22,.14,1.21]];
    for(const [cx,cy,cz,b] of members){
      for(let i=0;i<12000;i++){
        const s=.18*g(),t=.22*g(),x=cx+s-.32*t,y=cy+t,z=cz+.083*g();
        const f=cloud(x*1.52,y*.45);
        const stripe=.37+.52*sin(s*131+.8*f+sin(t*17))**4;
        const k=stripe*(b/2)**2*exp(1.55*f);
        gas(x,y,z,mix(blue,ice,.21+f*.29),k);
      }
      star(cx,cy,cz,ice,b);
    }
    scatter(ctx,6400);
  }
  function globular(ctx){
    const {id,rand,g,point,star}=ctx,omega=id==='omega-centauri';
    // A broad, flattened gold cluster and a more compact blue-white one.
    for(let i=0;i<(omega?128000:87500);i++){
      const a=TAU*rand(),cosine=2*rand()-1;
      const r=rand()**(omega?1.47:1.96);
      const radius=sqrt(1-cosine*cosine)*r,x=radius*cos(a),y=radius*sin(a)*(omega?.78:1);
      const z=r*cosine;
      const c=rand()<(omega?.61:.29)?mix(copper,cream,rand()):mix(blue,pearl,rand());
      const b=rand()**8,fade=smooth((1.05-r)/.34)*(.18+.82*smooth(r/.31));
      point(x-.21*y,y+.21*x,z,c,fade*(.22+.67*b),.8+rand()*.94+b*2.25);
      if(b>.85)point(x-.21*y,y+.21*x,z,c,.09*fade*b,6+b*rand()*7);
    }
    for(let j=0;j<86;j++)star(.34*g(),(omega?.235:.34)*g(),.26*g(),rand()<.61?cream:ice,.43+rand()**2*.93);
  }
  // Miniature disks give the cluster a very different texture from a star field.
  function galaxy(ctx,x,y,z,r,elliptical=false){
    const {rand,g,point}=ctx;
    const a=TAU*rand(),u=cos(a),v=sin(a),tilt=.12+.84*rand();
    const face=elliptical?.56+.36*rand():tilt;
    const color=elliptical?mix(amber,cream,rand()):mix(blue,ice,rand());
    const count=24+round(110000*r*r);
    for(let i=0;i<count;i++){
      const d=rand()**(elliptical?1.3:.84);
      const angle=elliptical?TAU*rand():PI*(i%2)+d*4+g()*.35;
      const U=d*cos(angle),V=d*sin(angle);
      const dx=U*r,dy=V*r*face;
      const dz=r*(elliptical?.28*g():V*sqrt(1-tilt*tilt)+.04*g());
      point(x+dx*u-dy*v,y+dx*v+dy*u,z+dz,d<.23?cream:color,.13+.12*rand(),1.42+rand()*1.54);
    }
    point(x,y,z,cream,.74,1.2+47*r);
    point(x,y,z,color,.16,6+219*r);
  }
  function cluster(ctx){
    const {id,rand,g,gas,cloud}=ctx;
    const merger=id==='bullet'||id==='el-gordo';
    const double=merger||id==='coma';
    const centers=double?[[.31,.115,-.09],[-.34,-.08,.09]]:[[0,0,0]];
    const color=merger?rose:id==='perseus'?cyan:violet;
    for(const [X,Y,Z] of centers){
      galaxy(ctx,X,Y,Z,.103,true);
      const spread=merger?.195:.29;
      for(let i=0;i<(double?360:620);i++){
        const w=spread*(.43+rand()*1.25),x=X+g()*w,y=Y+g()*w*.87,z=Z+g()*w;
        if(x*x+y*y+z*z>.97)continue;
        galaxy(ctx,x,y,z,.008+.045*rand()**4,rand()<.68);
      }
      for(let i=0;i<(double?33000:66000);i++){
        const x=.87*spread*g(),y=.64*spread*g(),z=.75*spread*g();
        const voids=id==='perseus'?smooth((hypot(x-.05,abs(y)-.15)-.074)*25):1;
        gas(x+X*.64,y+Y,z+Z,mix(blue,color,.57+cloud(x,y)),(.54+.41*rand())*voids);
      }
    }
    if(id==='bullet')for(let i=0;i<13300;i++){
      const y=.2*g(),z=.18*g();
      gas(.41-2.1*(y*y+z*z)+g()*.021,.08+y,z,rose,.81);
    }
    if(id==='el-gordo')for(let j=0;j<13;j++){
      const theta=rand()*TAU,radius=.28+rand()*.52;
      for(let k=0;k<380;k++){
        const a=theta+g()*.112,r=radius+g()*.003;
        gas(r*cos(a),.79*r*sin(a),-.32+.014*g(),cyan,.93);
      }
    }
  }
  // M87 is a giant elliptical. Project a warm extended spheroid from any
  // angle. The jet and knots are exaggerated to stay legible in this field.
  function virgoA({rand,g,point,star}){
    const honey=[1,.64,.36],old=[1,.84,.66],hot=[.14,.58,1];
    for(let i=0;i<154000;i++){
      const h=rand()*2-1,a=rand()*TAU,r=.995*rand()**.92,w=sqrt(1-h*h)*r;
      const l=w*cos(a),b=.84*w*sin(a);
      const x=l*.951+b*.309,y=b*.951-l*.309,z=.84*h*r;
      const fade=(1-r*r)**1.32;
      const c=rand()<.34?honey:old;
      point(x,y,z,c,(.024+.18*rand()**4)*fade,1+1.6*rand());
      if(i%4===0)point(x,y,z,c,.021*fade,8+rand()*15);
      if(i%41===0)point(x,y,z,rand()<.72?old:ice,.17+rand()**4*.65,.8+rand()**3*1.88);
      if(i%723===0)star(x,y,z,rand()<.6?cream:ice,.14+.7*rand()**3);
    }
    // One-sided synchrotron plume. A narrow spine broadens into knots and
    // a ragged sheath, attached to the nucleus even in an oblique view.
    const knots=[.11,.19,.32,.41,.55,.62,.76,.83,.89];
    for(let i=0;i<25400;i++){
      const knot=i%3===0,core=i%4===0;
      const t=knot?knots[floor(rand()*knots.length)]+g()*.013:rand();
      const w=(.002+.021*t)*(core?.24:knot?.48:1);
      const r=.64*t,m=.004*t*sin(32*t)+.022*t*t;
      const q=m+w*g()+.005*t*sin(74*t);
      const x=.893*r-.45*q,y=.45*r+.893*q,z=.44*t+w*g();
      const gain=smooth(t*7)*smooth((1-t)*7)*(.43+.35*cos(54*t))*(knot?1.4:.73);
      const tint=core?ice:knot?cyan:hot;
      point(x,y,z,tint,gain*(core?.22:knot?.19:.075),1.1+rand()*1.9);
      if(i%5===0)point(x,y,z,hot,gain*.028,5+rand()*9);
    }
    point(0,0,0,cream,.65,40);
    point(0,0,0,pearl,1.35,14);
  }
  // A light envelope conveys the measured flattening without inventing
  // arms, a rotation axis or resolved stellar positions for unknown types.
  function envelope({o,rand,g,point,cloud}){
    const irregular=o.morph==='Irregular',early=o.morph==='Elliptical'||o.morph==='E/S0';
    const ratio=o.ratio??1,depth=sqrt(ratio);
    const warm=early?[1,.76,.51]:[.86,.88,1];
    const tint=early?[1,.92,.77]:[.76,.85,1];
    const brightness=sqrt(ratio)*.94;
    for(let i=0;i<117000;i++){
      const r=rand()**(irregular?.56:early?.99:.78);
      const h=rand()*2-1,t=rand()*TAU,d=sqrt(1-h*h)*r;
      const x=cos(t)*d,y=sin(t)*d*ratio,z=h*r*depth;
      const patch=irregular?clamp(.42+cloud(x,y),.03,1)*1.76:1;
      const light=(1-r*r)*brightness*patch;
      const color=irregular&&patch>1.15?ice:rand()<.6?warm:tint;
      point(x,y,z,color,light*(.055+.17*rand()**4),1.05+2*rand());
      if(i%3===0)point(x,y,z,color,light*.022,7+rand()*17);
      if(i%71===0)point(x,y,z,tint,.18+rand()**3*.7,1.7+rand()**3*2.2);
      if(irregular&&i%51===0&&patch>1)point(x+.014*g(),y,z,rose,.37*light,3+rand()*7);
    }
  }
  function supercluster(ctx){
    const {rand,g,gas,point}=ctx;
    for(let j=0;j<8;j++){
      const a=.32+PI*(j%2)+.23*g(),angle=.38*g();
      const branch=j>=2;
      const anchor=branch?.37*g():0;
      const length=branch?.36+.38*rand():.94;
      const u=cos(a),v=sin(a)+(branch?(j%3===0?-.67:.72):0);
      for(let i=0;i<15300;i++){
        const t=rand(),k=t*length,d=.027+.04*rand()**3;
        const bend=.086*sin(t*7+j)*sin(t*PI);
        const x=anchor+k*u-bend*v,y=.81*(k*v+bend*u)+.27*anchor,z=angle*k+.16*sin(t*4)*sin(a);
        const c=j%3===0?violet:ice;
        const X=x+g()*d,Y=y+g()*d,Z=z+g()*d;
        if(i%23===0)gas(X,Y,Z,c,.73);
        else point(X,Y,Z,rand()<.24?amber:c,.12+rand()**4*.61,1.1+rand()**2*1.66);
        if(i%3600===0)for(let h=0;h<35;h++){
          galaxy(ctx,x+g()*.062,y+g()*.062,z+g()*.055,.008+rand()**3*.016,h%4!==0);
        }
      }
    }
  }
  function quasar(ctx){
    const {id,rand,g,gas,point,noise}=ctx;
    const radio=id==='3c273'||id==='3c9';
    const angle=rand()*.92-.46, u=cos(angle),v=sin(angle);
    const sine=.23+.235*rand(),cosine=sqrt(1-sine*sine);
    function sample(x,y,z,c,b){
      const h=y*sine+z*cosine;
      gas(x*u-h*v,h*u+x*v,z*sine-y*cosine,c,b);
    }
    for(let i=0;i<128000;i++){
      const a=TAU*rand(),r=.037+.72*rand()**.94;
      const x=r*cos(a),y=r*sin(a),w=noise(x*8,y*8);
      const swirl=sin(6*a+35*Math.log(r)+w*2.8);
      const k=(.65+.58*swirl**2+.45*w)*(.25+.86*smooth((.79-r)/.54))*(1+.34*cos(a));
      const c=mix(mix(ice,cream,smooth((r-.038)/.124)),mix(copper,rose,r*r),smooth((r-.14)/.42));
      sample(x,y,g()*(.005+.064*r*r)+.006*swirl,c,k*.74);
    }
    // Prominent bipolar jets on the two radio sources, softer polar winds elsewhere.
    for(let j of [-1,1])for(let i=0;i<32000;i++){
      const t=rand(),z=t*.978*j,w=(radio?.007:.029)+t*(radio?.038:.21);
      const a=t*17+rand()*.53;
      const x=.43*w*cos(a)+w*g()*.56,y=.52*w*sin(a)+w*g();
      const k=(.5+.49*cos(14*t)**2)*smooth((1-t)*5)*(radio?1:.45);
      sample(x,y,z,mix(cyan,blue,t),k*(j===1?1:.69));
    }
    point(0,0,0,ice,.55,72);
    point(0,0,0,pearl,1,24);
  }
  return function getDeepField(o){
    if(!o?.id)return null;
    const model=o.survey==='2MRS'?envelope:
      Object.hasOwn(models,o.id)?models[o.id]:Object.hasOwn(kinds,o.kind)?kinds[o.kind]:null;
    if(!model)return null;
    if(cache.has(o.id))return cache.get(o.id);
    const data=build(o,model);
    if(cache.size===2)cache.delete(cache.keys().next().value);
    cache.set(o.id,data);
    return data;
  };
})();

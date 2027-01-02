'use strict';
function makeCometMesh(){return bodyVertices(cometShape())}
// Surface source, perturbed jet direction, cyclic age, rate, range,
// angular width, brightness and particle kind. All represent simulated
// material leaving the reduced shape, with a bias toward the neck.
function makeCometDust(mesh,total){
  const rand=rng(734818),v=mesh.vertices;
  const dust=new Float32Array(12*total);
  const sources=[];
  for(let k=0;k<52;k++){
    let j;
    do{j=7*floor(rand()*(v.length/7))}while(k<23&&!(abs(v[j]-.38)<.53&&v[j+1]<.48&&hypot(v[j+1],v[j+2])<1.21));
    sources.push(j);
  }
  for(let n=0;n<total;n++){
    const i=n*12,u=rand(),kind=u<.55?0:u<.79?1:u<.95?2:3;
    const j=(kind===0||kind===2)?sources[floor(rand()*sources.length)]:7*floor(rand()*v.length/7);
    const angle=rand()*TAU,s=rand()*2-1,r=sqrt(1-s*s);
    const dispersion=(kind===1||kind===3?.47:.027+.135*rand())*sqrt(rand());
    const d=norm(add([v[j+3],v[j+4],v[j+5]],[r*cos(angle),r*sin(angle),s],dispersion));
    dust[i]=v[j];dust[i+1]=v[j+1];dust[i+2]=v[j+2];
    dust.set(d,i+3);
    dust[i+6]=rand();dust[i+7]=.034+.148*rand();
    dust[i+8]=.7+rand()*rand()*7.6;
    dust[i+9]=.4+rand()*(kind>1?1:2.6);
    dust[i+10]=.15+.85*rand()*rand();dust[i+11]=kind;
  }
  return dust;
}
function cometDustAt(dust,i,p){
  const start=[dust[i],dust[i+1],dust[i+2]];
  const dir=[dust[i+3],dust[i+4],dust[i+5]];
  const phase=dust[i+6]+dust[i+7]*p.time;
  const age=phase-floor(phase),dist=dust[i+8]*age;
  const position=add(add(start,dir,dist),p.tail,dist*dist*.061);
  const sun=clamp((dot(dir,p.sun)+.14)*1.6);
  const light=(.09+.91*sun)*pow(p.activity,.37)*(1-age)*dust[i+10]*smooth(age*26);
  return {position,light,size:dust[i+9],kind:dust[i+11],dist};
}
// Deterministic points on actual facets, for visual scale on a close pass.
// No individual rock position or size is inferred from OSIRIS.
function cometBlocks(mesh){
  const {points:v,faces:f}=mesh,rand=rng(770130),data=[];
  for(let i=0;i<f.length;i+=3){
    const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
    if(rand()>.37+.17*cos(16*v[a+1]+13*v[b])*sin(17*v[c+2]))continue;
    const r=sqrt(rand()),s=rand();
    const scale=.0013+.012*pow(rand(),5);
    const x=TAU*rand(),y=TAU*rand(),p=rand();
    for(let j=0;j<3;j++)data.push((1-r)*v[a+j]+r*((1-s)*v[b+j]+s*v[c+j]));
    data.push(scale,sqrt(p)*cos(x),sqrt(p)*sin(x),sqrt(1-p)*cos(y),sqrt(1-p)*sin(y));
  }
  return new Float32Array(data);
}

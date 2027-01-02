'use strict';
// A pressure glove bends along padded segments. The distance between
// rings stays constant as the fingers fan out and the thumb rolls away.
const gloveRings=[0,.096,.207,.276,.318,.418,.526,.568,.608,.705,.768,.844,.903,.952,.987,1];
function suitFingerFrames(id,side,lift){
  const j=id-1,thumb=id===5,reach=[.087,.106,.116,.109,.103][j];
  const delay=thumb?0:(3-j)*.046+.062;
  lift=smooth((lift-delay)/(.808+.12*delay));
  const relax=1-lift;
  let p=thumb?[.033*side,-.034,-.019]:[(j-1.5)*side*.0304,-.089-.009*(j>0),-.009];
  return gloveRings.map((t,k)=>{
    const a=smooth((t-.184)/.244),b=smooth((t-.439)/.212),c=smooth((t-.69)/.17);
    let yaw,pitch;
    if(thumb){
      yaw=side*lerp(.985-.87*a-.95*b-.32*c,1.37-.28*a-.21*b-.14*c,lift);
      pitch=lerp(.59+.44*a-.17*b-.08*c,.46-.24*t,lift);
    }else{
      const splay=[-.302,-.092,.097,.263][j];
      yaw=side*lerp((j-1.5)*.018,splay*lerp(.31,1,a),lift);
      pitch=.096+.094*t+relax*(.053*(3-j)+.364*a+.78*b+.43*c);
    }
    const x=[cos(yaw),sin(yaw),0],y=[sin(yaw)*cos(pitch),-cos(yaw)*cos(pitch),-sin(pitch)];
    const z=cross(y,x);
    if(k)p=add(p,y,reach*(t-gloveRings[k-1]));
    return {p,x,y,z};
  });
}
function suitDigits(k,side){
  const {cloth,sole,gusset,piping}=suitDyes;
  const shape=[1.08,1.14,1.088,.954,1.02,1.082,1.039,.913,.927,.984,.926,.925,.85,.679,.422,.017];
  for(let id=1;id<=5;id++){
    const rings=suitFingerFrames(id,side,0),r=[.0133,.0143,.0148,.0149,.0198][id-1];
    const latex=[88,93,97,15],grip=[132,135,130,15];
    k.surface(12,rings.length-1,(u,v,i,j)=>{
      const {p,x,z}=rings[j],rad=shape[j]*r,angle=TAU*u;
      return add(add(p,x,rad*cos(angle)),z,rad*1.096*sin(angle));
    },(i,j)=>{
      const palm=i>6&&i<12;
      const paint=j>=11?latex:j===7||j===3?gusset:j===10?sole:palm?grip:j===5?piping:cloth;
      return [...paint,side>0?id:0];
    },true,true);
  }
}
// Rebuild just the tagged right-hand span. A single local patch feeds
// the suit, shadow pass, reflected geometry and the software rasterizer.
function glovePatch(model,lift){
  if(!model.hand){
    const first=model.groups.findIndex(n=>n>0),last=model.groups.findLastIndex(n=>n>0);
    if(first<0||last-first>1536)throw Error('Invalid glove rig');
    const start=first*12,base=model.src.subarray(start,(last+1)*12);
    const rest=Array.from({length:5},(_,j)=>suitFingerFrames(j+1,1,0));
    model.hand={start,base,data:base.slice(),lift:0,rest};
  }
  const hand=model.hand;
  if(lift===hand.lift)return hand;
  const {base,data,start,rest}=hand;
  hand.lift=lift;
  if(!lift){data.set(base);return hand}
  const flex=rest.map((_,j)=>suitFingerFrames(j+1,1,lift));
  for(let i=0;i<base.length;i+=12){
    const j=model.groups[(start+i)/12]-1;
    if(j<0)continue;
    const k=round(base[i+7]*(gloveRings.length-1));
    const a=rest[j][k],b=flex[j][k];
    for(let n=0;n<=3;n+=3){
      const m=i+n;
      const u=base[m]-(n?0:a.p[0]),v=base[m+1]-(n?0:a.p[1]),w=base[m+2]-(n?0:a.p[2]);
      const x=u*a.x[0]+v*a.x[1],y=u*a.y[0]+v*a.y[1]+w*a.y[2],z=u*a.z[0]+v*a.z[1]+w*a.z[2];
      for(let d=0;d<3;d++)data[m+d]=x*b.x[d]+y*b.y[d]+z*b.z[d]+(n?0:b.p[d]);
    }
  }
  return hand;
}

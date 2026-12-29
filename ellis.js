'use strict';
// Static Ellis throat in units of the throat radius. A single ray lies
// in a plane. Its angular change is the integral of
// b dl / (sqrt(1+l²) sqrt(1+l²-b²)) along its path to infinity.
// For an outward ray this reduces to sin(theta) RF(cos²(theta), l²/(1+l²), 1).
// Carlson duplication contracts the three arguments toward their mean.
function symmetricRF(x,y,z){
  for(let i=0;i<7;i++){
    const s=sqrt(x*y)+sqrt(y*z)+sqrt(z*x);
    x=(x+s)*.25;y=(y+s)*.25;z=(z+s)*.25;
  }
  return 1/sqrt((x+y+z)/3);
}
function ellisRay(l,theta){
  const f=cos(theta),s=sin(theta),l2=l*l;
  const outward=s*symmetricRF(f*f,l2/(1+l2),1);
  if(f*l<=0)return outward;
  const b=s*sqrt(1+l2);
  return throatAngle(b===1?1-1e-10:b)-outward;
}

// The flight is a camera demonstration, with a smooth turn to look back
// at the mouth after crossing. It has no coordinates or clock in the atlas.
const throatDistance=3.35;
let lastPassage;
function passageTable(time){
  if(lastPassage?.time===time)return lastPassage;
  const l=throatDistance*(1-2*smooth(time/.78));
  const turn=PI*smooth((time-.49)/.5);
  const aperture=Math.atan2(1,l);
  const w=2048,pixels=new Uint8Array(w*4);
  for(let i=0;i<w;i++){
    const angle=ellisRay(l,PI*i/(w-1));
    const x=round((cos(angle)+1)*32767.5),y=round((sin(angle)+1)*32767.5);
    pixels[4*i]=x>>8;pixels[4*i+1]=x&255;
    pixels[4*i+2]=y>>8;pixels[4*i+3]=y&255;
  }
  return lastPassage={time,w,pixels,aperture,cosine:cos(turn),sine:sin(turn),
    fade:smooth(time/.15)*smooth((1-time)/.15),rimScale:shadowImpact*sqrt(1+l*l)};
}
function setSky(far){
  haltFlight();stopMove();setSpin(false);
  visit.time=0;visit.otherSky=far;dirty=true;save();
}
function traverseThroat(delta){
  if(!delta)return false;
  // Signed flight distance is converted to an illustrative playback time.
  const t=still&&cruise?1:clamp(visit.time-delta/(cruiseSpeed*8.5));
  dirty=true;
  if(t>=1){
    visit.time=0;visit.otherSky=!visit.otherSky;
    haltFlight();save();
    statusMsg((visit.otherSky?'Blue':'Amber')+' sky · Hypothetical passage');
    return false;
  }
  visit.time=t;
  return true;
}

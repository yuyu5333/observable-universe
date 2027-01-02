'use strict';
// PIA06175 is a tilted mosaic. Estimate the inverse projection in its
// 5,890 × 1,000 pixel frame using named features at different heights.
// The scale is deliberately much coarser than the occultation samples.
const ringPlate={width:5890,height:1000,min:74700,max:136700};
const photoPlane=[105914.88739,32618.52715,1452.53041,11183.12755,75840.88336,.0007048027,.0419997454];
function cassiniRadius(x,y){
  const u=(x-2900)/3000,v=(y-500)/500;
  const [a,b,c,d,e,f,g]=photoPlane;
  return hypot(a+b*u+c*v,d+e*v)/(1+f*u+g*v);
}
function cassiniColumn(km,y){
  // The visible ansa is on the increasing-radius branch of this conic.
  if(!(km>=cassiniRadius(0,y)&&km<=cassiniRadius(ringPlate.width,y)))return null;
  const v=(y-500)/500,[a,b,c,d,e,f,g]=photoPlane;
  const p=a+c*v,q=d+e*v,m=km*(1+g*v),n=km*f;
  const A=b*b-n*n,B=p*b-m*n,C=p*p+q*q-m*m;
  return 2900-3000*C/(B+sqrt(max(0,B*B-A*C)));
}
function panoramaTarget(x,y){
  const {width,height,min:low,max:high}=ringPlate;
  if(!(x>=0&&x<width&&y>=0&&y<height))return null;
  const r=cassiniRadius(x,y);
  if(r<74565||r>136780)return null;
  return clamp(round(r/100)*100,low,high);
}

// Use the aspect ratio of the actual viewport. A phone shows a local
// portion, with a separate full-width track to move across the panorama.
function panoramaWindow(width,height,km,zoom){
  const aspect=width/height;
  const h=min(ringPlate.height,ringPlate.width/aspect)/zoom,w=aspect*h;
  const column=cassiniColumn(km,448);
  const x=clamp(column-w*.5,0,ringPlate.width-w);
  const y=clamp(448-h*.5,0,ringPlate.height-h);
  return {x,y,w,h};
}
function panoramaPick(f,u,v){
  if(!(u>=0&&u<=1&&v>=0&&v<=1))return null;
  return panoramaTarget(f.x+u*f.w,f.y+v*f.h);
}

function panoramaSelection(s){
  const r=s.manual?.r??s.target;
  return {km:clamp(round(r/100)*100,ringPlate.min,ringPlate.max),zoom:1};
}
// Average normal blocked-light fractions over each display column.
// The range is restricted to the part covered by the photo.
function panoramaProfile(field,width){
  const {min:low,max:high}=ringPlate,step=(high-low)/width;
  const strip=new Float32Array(width);
  for(let i=0;i<width;i++){
    const left=low+i*step,right=left+step;
    let integral=0;
    for(let j=round(left);j<=round(right);j++){
      const km=min(right,j+.5)-max(left,j-.5);
      integral+=km*field[0][j-ringMin];
    }
    strip[i]=integral/step;
  }
  return strip;
}

function panoramaBlocked(v){
  const note=v.flags&1?'Limit · ':v.flags&2?'Interp. · ':'';
  return note+(100*ringOpacity(v.tau)).toFixed(1)+'%';
}
// A radial arc can enter a crop through the top or bottom. Its horizontal
// intercept alone would understate the bounds of the visible sector.
function panoramaSpan(frame){
  const {x,y,w,h}=frame,[a,b,c,d,e,f,g]=photoPlane;
  const u=(x-2900)/3000,X=a+b*u,Z=1+f*u;
  const p=c*c+e*e,q=X*c+e*d,r=X*X+d*d;
  const vertex=500+500*(g*r-Z*q)/(Z*p-g*q);
  const left=cassiniRadius(x,clamp(vertex,y,y+h));
  const right=max(cassiniRadius(x+w,y),cassiniRadius(x+w,y+h));
  const fraction=r=>clamp((r-ringPlate.min)/(ringPlate.max-ringPlate.min));
  return [fraction(left),fraction(right)];
}

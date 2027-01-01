'use strict';
// JPL Horizons supplies the local geometry. The host stays at the atlas
// position. Local +X, +Y, +Z run east at noon, north, and toward local noon.
const jovianRadius=71492,jovianMinutes=17*1440,transitMinute=5*1440+6*60+28;
const galileanSystem={
  id:'galilean-moons',name:'Galilean moons',host:'jupiter',stage:0,kind:'Moon system',
  en:'Jupiter · JPL Horizons',metric:'19 Jan – 5 Feb 2015',
  aliases:['Jupiter moons','Jovian satellites','Galileo','Galilean satellites'],
  desc:'Follow Io, Europa, Ganymede and Callisto over 17 days. Turn the view edge-on to see how four moving moons can line up in the sky. Choose Transit to follow three shadows across Jupiter.'
};
const tripleTransit={
  id:'triple-transit',name:'Triple transit',host:'jupiter',stage:0,kind:'Shadow transit',
  en:'Jupiter · Modeled shadows',metric:'24 Jan 2015 · UT',
  aliases:['triple shadow','Jupiter transit','eclipse','Hubble transit','three shadows'],
  desc:'At 06:28 UT, the shadows of Europa, Callisto and Io fall across the clouds from left to right in the view from Earth. By 07:10, Europa has entered from the left and Io is near the opposite limb.'
};
const galileans=[
  ['Io',1821.5,421800,1.769138,'Galileo · False color','Pele',4638,-18.71,255.28,
    'Look for the reddish ring of plume deposits around the volcanic center Pele. Galileo imaged Io in violet, green and near-infrared light. The map exaggerates the color differences.'],
  ['Europa',1560.8,671100,3.551181,'Voyager + Galileo','Pwyll',4878,-25.2,271.4,
    'Dark lines cross Europa’s ice. Bright rays spread out from the impact crater Pwyll in the southern hemisphere. This mosaic combines black-and-white views with different resolutions.'],
  ['Ganymede',2631.2,1070400,7.154553,'Voyager + Galileo','Galileo Regio',2076,45,127,
    'Ganymede is the largest moon in the Solar System. Look for Galileo Regio, a broad expanse of dark terrain in the north, surrounded by lighter bands.'],
  ['Callisto',2410.3,1882700,16.689017,'Voyager + Galileo','Valhalla',6284,14.7,56,
    'Bright impact scars pepper Callisto’s dark surface. Look for the wide ringed structure of Valhalla north of the equator.']
].map(([name,radius,axis,period,credit,feature,number,lat,west,desc],i)=>{
  const id=name.toLowerCase(),en='Jupiter '+['I','II','III','IV'][i];
  const site={id:feature.toLowerCase().replace(' ','-'),name:feature,host:id,feature:number,stage:0,kind:'Landmark',
    lat,lon:-west,west,desc,en:name+' · IAU',aliases:[name+' '+feature],
    metric:abs(lat)+'° '+(lat<0?'S':'N')+' · '+west+'° W'};
  const map={id:'map-'+id,width:1024,height:512};
  return {id,name,en,stage:0,index:i,host:'jupiter',kind:'Moon',radius,axis,period,credit,site,map,desc,
    metric:axis.toLocaleString('en-US')+' km',aliases:[en,name+' moon','Galilean moon '+name]};
});
catalog.push(galileanSystem,tripleTransit,...galileans,...galileans.map(o=>o.site));
// Normalized left edge, top edge and horizontal span of 1024-square
// USGS tiles. Latitude spans twice as much of the equirectangular map.
// See catalog/jupiter/build-sites.mjs for the GeoTIFF transforms.
galileans[1].tile={uv:[.2200317868,.587821179,.0521629276],pitch:'500 m',zoom:16.5};
galileans[2].tile={uv:[.6027777766,.1611111149,.0888888879],pitch:'1.44 km',zoom:10.5};
galileans[3].tile={uv:[.8106090633,.3506407716,.0676443388],pitch:'1 km',zoom:13.25};
// The Galileo E6 observation has a different footprint and illumination
// from the global mosaic. Keep both products in their published frames.
const pwyllPass={
  id:'galileo-e6',zoom:60,width:1158,height:450,clamp:true,
  uv:[.5-2605372/(TAU*1560800),.5+619036/(PI*1560800),1158*242/(TAU*1560800),450*242/(PI*1560800)]
};
const galileanBody=id=>galileans.find(o=>o.id===id||o.site.id===id);
const galileanSite=id=>galileans.find(o=>o.site.id===id)?.site;
const jovianDisk=id=>id===jupiter.id||id===redSpot.id;
function jovianVector([x,y,z]){
  const {north,midday,east}=jupiterAxis;
  return add(add(mul(east,x),north,y),midday,z);
}
// Four-point interpolation over uniformly spaced hourly knots. The
// extra knot at either end keeps both endpoints inside the source span.
function jovianSample(minute){
  const h=clamp(minute,0,jovianMinutes)/60,i=min(jovianMinutes/60-1,floor(h)),t=h-i;
  const w=[-t*(t-1)*(t-2)/6,(t+1)*(t-1)*(t-2)/2,-(t+1)*t*(t-2)/2,(t+1)*t*(t-1)/6];
  const row=new Float64Array(17);
  for(let k=0;k<4;k++){
    const src=jovian2015[i+k];
    for(let j=0;j<17;j++)row[j]+=w[k]*src[j];
  }
  return row;
}
function jovianRay(start,dir){
  const {north}=jupiterAxis;
  const u=dot(start,north),v=dot(dir,north);
  const a=1+jupiterK*v*v,b=dot(start,dir)+jupiterK*u*v;
  const c=dot(start,start)+jupiterK*u*u-1,discriminant=b*b-a*c;
  if(discriminant<0||b>=0)return null;
  return add(start,dir,(-b-sqrt(discriminant))/a);
}
function jovianState(minute){
  const data=jovianSample(minute);
  const [meridian,solarLat,angle,earthLat,km]=data;
  const direction=(a,b)=>jovianVector([sin(a*RAD)*cos(b*RAD),sin(b*RAD),cos(a*RAD)*cos(b*RAD)]);
  const sun=direction(0,solarLat),earth=direction(angle,earthLat);
  const frame={...jupiterFrame((meridian%360-114)/360),sun};
  const sunDistance=km/jovianRadius,solarRadius=695700/km;
  const moons=galileans.map((o,i)=>{
    const position=jovianVector(data.subarray(5+3*i,8+3*i));
    const center=mul(position,1/jovianRadius);
    const front=norm(mul(center,-1)),east=norm(cross(frame.north,front)),north=cross(front,east);
    const light=norm(add(mul(sun,sunDistance),center,-1));
    const shadow=jovianRay(center,mul(light,-1));
    return {o,position,center,r:o.radius/jovianRadius,frame:{front,north,east,sun:light},shadow};
  });
  return {minute,frame,sun,earth,sunDistance,solarRadius,moons};
}
function moonMapUV(o,east,pole){
  // Io is centered on the sub-Jovian meridian. The other three maps
  // start at 360° west, decrease to the right and wrap at 0°.
  const u=(o.index===0?.5:0)+east/TAU;
  return [u-floor(u),.5-Math.asin(clamp(pole,-1,1))/PI];
}

// Fraction of the light from a uniformly bright solar disk hidden by
// a foreground sphere. Project both disks onto the moon's tangent plane.
function solarOcclusion(d,a,b){
  if(d>=a+b||a<=0||b<=0)return 0;
  if(d<=abs(a-b))return min(1,b*b/(a*a));
  const x=(d*d+a*a-b*b)/(2*d);
  const area=a*a*Math.acos(clamp(x/a,-1,1))+b*b*Math.acos(clamp((d-x)/b,-1,1))-d*sqrt(max(0,a*a-x*x));
  return clamp(area/(PI*a*a));
}
function transitView(c,epoch){
  const {frame,sun,sunDistance,solarRadius,moons}=epoch;
  const view=globeView(c,frame,sun);
  const occluders=[];
  for(const m of moons){
    const p=m.center,h=dot(p,sun);
    if(h>0&&dot(p,p)-h*h<(1.01+m.r+h*solarRadius)**2)
      occluders.push([dot(p,c.right),dot(p,c.up),dot(p,c.back),m.r]);
  }
  return {...view,occluders,solarRadius,invDistance:1/sunDistance};
}
function transitLight(view,x,y,z){
  if(!view.occluders.length)return 1;
  const inv=view.invDistance;
  const sx=view.sun[0]-x*inv,sy=view.sun[1]-y*inv,sz=view.sun[2]-z*inv;
  const scale=1/sqrt(sx*sx+sy*sy+sz*sz);
  let visible=1;
  for(const moon of view.occluders){
    const dx=moon[0]-x,dy=moon[1]-y,dz=moon[2]-z;
    const h=(dx*sx+dy*sy+dz*sz)*scale;
    if(h<=0)continue;
    const r=h*view.solarRadius*scale;
    const d2=dx*dx+dy*dy+dz*dz-h*h;
    if(d2<(r+moon[3])**2)visible*=1-solarOcclusion(sqrt(max(0,d2)),r,moon[3]);
  }
  return .035+.965*visible;
}
function eclipseUniforms(gl,loc){
  const size=loc('solarRadius'),distance=loc('invDistance');
  const count=loc('moonCount'),places=loc('disks[0]');
  const disks=new Float32Array(16);
  return view=>{
    const n=view.occluders?.length||0;
    gl.uniform1i(count,n);
    if(!n)return;
    gl.uniform1f(size,view.solarRadius);
    gl.uniform1f(distance,view.invDistance);
    view.occluders.forEach((moon,i)=>disks.set(moon,i*4));
    gl.uniform4fv(places,disks);
  };
}

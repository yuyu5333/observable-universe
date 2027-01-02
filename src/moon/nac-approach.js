'use strict';
// The wider NAC grid uses the same PDS projection and vertical datum
// as the walking grid. Its 1/16 m units are packing precision only.
// Keep a native, smaller fallback in memory when the wide crop is absent.
function nacFootprint(site,wide){
  const f=readWalkGrid(site);
  if(!f)return null;
  const frame=moonFrame(site.lat,site.lon);
  if(!wide)return {...f,frame,unit:.01};
  const stride=f.step===2?2:1,n=768;
  return {n,frame,base:f.base,unit:1/16,samples:wide,
    x:n/2+(stride===2?128:0)+(f.x-round(f.x))/stride,
    z:n/2+(f.z-round(f.z))/stride,dx:f.dx*stride,step:f.step*stride};
}
function loadLandingInset(s,layer){
  const id=layer.def.site;
  if(!id)return;
  const src=$('#inset-nac-'+id)?.dataset?.map;
  if(!src)return;
  const image=document.createElement('img'),site=siteById(id);
  // The base walk supplies the reference pixel and elevation. A remote
  // atlas view can request this detail before visiting that site.
  function open(){
    if(visit.walk!==s||s.inset!==layer||!layer.enabled)return;
    image.decoding='async';image.fetchPriority='low';
    image.onload=image.onerror=()=>{
      image.onload=image.onerror=null;
      if(visit.walk===s&&s.inset===layer&&image.naturalWidth===768){
        try{
          const wide=readMoonRegion(moonImageChannel(image),768,768,1);
          layer.nac=nacFootprint(site,wide);s.backdrop=null;dirty=true;
        }catch{/* Keep the local walking grid and the regional map. */}
      }
      image.removeAttribute('src');
    };
    image.src=src;
  }
  if(readWalkGrid(site))open();
  else loadLunarSurvey(site).then(open,()=>{});
}
function nacView(s){
  const h=s.flight?.height;
  if(!h||h<=moonHandoff*.53||h>=7200||s.reel||s.inset?.enabled===false)return null;
  const a=s.inset?.nac||s.nac;
  if(!a)return null;
  const p=s.world.point,o=a.frame;
  if(dot(o.n,p.n)<.99984)return null;
  const [x,z]=moonLocal(o,p);
  const u=a.x+x/a.dx,v=a.z+z/a.step;
  const k=smooth(1-(h-1420)/5780);
  return {a,k,u,v,cos:dot(p.e,o.e),sin:dot(p.e,o.s)};
}
function nacWeight(r,u=r.u,v=r.v){
  const n=r.a.n-1;
  return r.k*smooth((min(u,v,n-u,n-v)-1)/(.19*n));
}
function nacBase(r,level){
  const w=nacWeight(r);
  if(!w)return level;
  const {samples,n,base,unit}=r.a;
  return lerp(level,base+unit*walkCell(samples,n,r.u,r.v),w);
}
// Software mode intersects the same reference sphere as other flight
// layers. A short baseline across adjacent samples supplies the normal.
function nacPixel(r,sun,dx,dz,pixel){
  const {a}=r;
  const u=r.u+(r.cos*dx-r.sin*dz)/a.dx,v=r.v+(r.sin*dx+r.cos*dz)/a.step;
  const weight=nacWeight(r,u,v);
  if(!weight)return 0;
  const {samples:g,n,unit,frame}=a;
  const x=(moonInsetCell(g,n,u+1,v)-moonInsetCell(g,n,u-1,v))*unit/(2*a.dx);
  const z=(moonInsetCell(g,n,u,v+1)-moonInsetCell(g,n,u,v-1))*unit/(2*a.step);
  const source=dot(sun,frame.n),light=(source-x*dot(sun,frame.e)-z*dot(sun,frame.s))/sqrt(1+x*x+z*z);
  pixel[0]=clamp(.18+sqrt(max(0,light))-.62*clamp(source-light,-.54,.54),.16,1.42);
  return weight;
}

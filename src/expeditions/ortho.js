'use strict';
// The USGS mosaics use the same grid. Work in projected meters from
// its NW corner. The local second-order expansion avoids subtracting
// two planetary-scale coordinates in a mobile fragment shader.
const jezeroOverview={id:'basin',left:5248,top:8960,w:1280,h:768,step:8};
function jezeroProjection(o){
  const {x,z}=jezeroPixel(o),a=o.lat*RAD;
  return [x,z,1/cos(a),Math.tan(a)/marsDatum];
}
function jezeroToneCell(q,height){
  if(height>4500)return null;
  const a=jezeroOverview,p=jezeroPixel(q);
  if(p.x<a.left||p.x>=a.left+a.step*a.w||p.z<a.top||p.z>=a.top+a.step*a.h)return null;
  return height>460?a:jezeroWindow(p)||a;
}
// This optional texture never blocks arrival or the real terrain.
// A flight can cross a seam. Keep its two nearest detailed windows
// and the overview, independent of the elevation cache.
const toneFields=new Map(),tonePending=new Map(),toneRetry=new Map();
function readJezeroTone(cell){
  const key=cell.id;
  if(toneFields.has(key)){
    const f=toneFields.get(key);
    toneFields.delete(key);toneFields.set(key,f);
    return Promise.resolve(f);
  }
  if(tonePending.has(key))return tonePending.get(key);
  if(performance.now()<(toneRetry.get(key)||0))return Promise.resolve(null);
  const path=$('#tone-'+key)?.dataset?.map;
  if(!path)return Promise.resolve(null);
  const promise=new Promise(resolve=>{
    const img=new Image();
    img.decoding='async';img.fetchPriority='low';
    const fail=()=>{toneRetry.set(key,performance.now()+30000);resolve(null)};
    img.onload=()=>{
      if(img.naturalWidth!==cell.w||img.naturalHeight!==cell.h){fail();return}
      const field={cell,img,born:performance.now()};
      if(cell!==jezeroOverview){
        const ids=[...toneFields.keys()].filter(id=>id!=='basin');
        if(ids.length>=2)toneFields.delete(ids[0]);
      }
      toneFields.set(key,field);
      toneRetry.delete(key);
      dirty=true;resolve(field);
    };
    img.onerror=fail;img.src=path;
  }).finally(()=>tonePending.delete(key));
  tonePending.set(key,promise);
  return promise;
}
function toneWeight(item,now){
  if(still||item.born==null)return 1;
  return smooth((now-item.born)/580);
}
function paintMarsTones(gl,u,s){
  const height=s.flight?.height||0;
  const field=height<4500&&s.ground.region===marsWindows[0]&&jezeroToneCell(expeditionPoint(s),height);
  const ok=!navigator.connection?.saveData;
  if(field&&ok&&!toneFields.has(field.id)&&!tonePending.size){
    readJezeroTone(field);
  }
  // The next window can be fetched during a replay, after the first
  // has arrived. Skip speculative work on data-saving connections.
  if(field&&ok&&toneFields.has(field.id)&&s.flight?.mode==='rotor'&&!tonePending.size){
    const list=s.sortie.path.tiles;
    if(list.length===2){
      const next=list.find(t=>t!==field&&!toneFields.has(t.id));
      if(next)readJezeroTone(next);
    }
  }
  if(field&&ok&&toneFields.has(field.id)&&!toneFields.has('basin')&&!tonePending.size){
    readJezeroTone(jezeroOverview);
  }
  // The first 128 m patch has the same samples as the full field.
  // Keep it under the expanding survey while the outer ground fades in.
  const preview=field&&ok&&!toneFields.has('basin')&&s.ground.approach?.patch;
  const textures=u.tiles??=new Map();
  for(const [k,texture] of textures)if(!field||k!==preview&&!toneFields.has(k)){
    gl.deleteTexture(texture);textures.delete(k);
  }
  if(!field||!toneFields.size&&!preview){
    gl.uniform4f(u.orbitFrame,0,0,0,0);
    for(const id of ['orbit0','orbit1','orbit2'])gl.uniform1i(u[id],0);
    return;
  }
  const p=s.planet;
  const frame=p.axes.projection??=jezeroProjection(p.origin);
  gl.uniform4fv(u.orbitFrame,frame);
  const born=performance.now(),weights=[0,0,0];
  const slot=(key,i)=>{
    const id='orbit'+i,crop=u['crop'+i];
    const item=key===preview?preview:toneFields.get(key);
    if(!item){gl.uniform1i(u[id],0);gl.uniform4f(crop,0,0,0,0);return}
    weights[i]=toneWeight(item,born);
    if(weights[i]<1)dirty=true;
    const cell=item.cell,t=gl.TEXTURE_2D;
    gl.activeTexture(gl.TEXTURE4+i);
    if(!textures.has(key)){
      const texture=gl.createTexture();
      textures.set(key,texture);gl.bindTexture(t,texture);
      const bytes=item.data||moonImageChannel(item.img);
      gl.texImage2D(t,0,gl.R8,cell.w,cell.h,0,gl.RED,gl.UNSIGNED_BYTE,bytes);
      gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.generateMipmap(t);
    }else gl.bindTexture(t,textures.get(key));
    gl.uniform1i(u[id],4+i);
    gl.uniform4f(crop,cell.left,cell.top,1/(cell.step*cell.w),1/(cell.step*cell.h));
  };
  const ids=[...toneFields.keys()].filter(k=>k!=='basin');
  slot(preview||'basin',0);slot(ids[0],1);slot(ids[1],2);
  gl.uniform3fv(u.toneWeights,weights);
}

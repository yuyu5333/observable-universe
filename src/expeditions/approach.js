'use strict';
// Preserve the original interpolation at each landing site without
// transferring every elevation between the distant mesh vertices.
// These fields are deliberately separate from the complete map cache.
const approachWindows={
  'jezero-rings-flight':{index:0,samples:238040,x:432,y:416,fine:true},
  'jezero-rings':{index:0,samples:177799,x:432,y:416},
  'jezero-rings-4':{index:4,samples:166734,x:128,y:32},
  'jezero-rings-7':{index:7,samples:280007,x:768,y:896}
};
function decodeApproach(bytes,key='jezero-rings'){
  const {index,samples,x,y,fine}=approachWindows[key],tile=jezeroTiles[index];
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const head=4+data.getUint32(0,true);
  const count=data.getUint32(head,true);
  let offset=head+4,k=0;
  if(count!==samples||bytes.length<offset+98304+(fine?131072:0))throw Error('Incomplete Jezero approach');
  const values=readMoonRegion(bytes,count,1,1);
  function restore(tile,stride){
    const {w,h}=tile,n=w*h;
    const field=new Int16Array(n).fill(-32767);
    const wide=new Int16Array(n/(stride*stride));
    for(let j=0;j<n;j++){
      if(!(bytes[offset+(j>>3)]&1<<(j&7)))continue;
      const v=values[k++];
      if(v===-32768&&tile.step===16||v>=-12000&&v<=28000)field[j]=v;
      else throw Error('Invalid approach elevation');
    }
    for(let j=0,i=0;j<h;j+=stride)for(let a=0;a<w;a+=stride){
      const v=field[j*w+a];
      if(v===-32767)throw Error('Incomplete approach coverage');
      wide[i++]=v;
    }
    offset+=n/8;
    return {field,backup:{wide,stride}};
  }
  const a=restore(jezeroBasin,8),b=restore(marsWindows[0],4);
  const c=fine?restore(tile,8):null;
  if(k!==values.length)throw Error('Wrong approach sample count');
  const dataDN=bytes.slice(offset,offset+128*128);
  if(dataDN.length!==128*128||dataDN.includes(0))throw Error('Incomplete arrival brightness');
  const patch={cell:{id:'patch',left:tile.left+x,top:tile.top+y,w:128,h:128,step:1},data:dataDN};
  return {basin:a.field,coarse:b.field,near:a.backup,far:b.backup,fine:c?.field,inner:c?.backup,patch};
}
const approachRequests=new Map();
function loadApproach(key){
  if(approachRequests.has(key))return approachRequests.get(key);
  const url=$('#field-'+key)?.dataset?.map;
  if(!url)return Promise.reject(Error('Missing arrival map'));
  const request=readSurfacePNG(url,bytes=>decodeApproach(bytes,key))
    .finally(()=>approachRequests.delete(key));
  approachRequests.set(key,request);
  return request;
}

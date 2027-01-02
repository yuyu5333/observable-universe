'use strict';
// Each row has the original signed tau plus a four-bit code for the
// archive's limits and note flags. Keep the presentation separate.
let decodedVims;
function vimsProfile(){
  if(decodedVims)return decodedVims;
  const {count,data,notes,start,limits}=window.VIMS_RINGS;
  const binary=atob(data),bits=atob(notes);
  if(binary.length!==2*count||bits.length!==Math.ceil(count/2))throw Error('Incomplete VIMS profile');
  const depth=new Int32Array(count),code=new Uint8Array(count);
  for(let i=0;i<count;i++){
    depth[i]=binary.charCodeAt(2*i)+256*binary.charCodeAt(2*i+1)-2048;
    code[i]=(bits.charCodeAt(i>>1)>>((i&1)*4))&15;
  }
  return decodedVims={depth,code,start,limits};
}
function readVims(radius){
  if(!Number.isFinite(radius)||radius<ringMin||radius>ringMax)return null;
  const {depth,code,start,limits}=vimsProfile();
  const km=round(radius),i=km-start;
  const [high,low]=limits[code[i]>>2];
  return {km,tau:depth[i]/1e4,maxTau:high/1e4,minTau:low/1e4,flags:code[i]&3};
}

function ringOpticalText(v){
  return (v.flags&1?'Limit ':v.flags&2?'Interp. τ ':'τ ')+v.tau.toFixed(4);
}

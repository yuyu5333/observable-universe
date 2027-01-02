'use strict';
// Fixed glTF profile written by catalog/models/mesh_pack.py. No
// external buffers or scripts. Refuse unfamiliar layouts before drawing.
const surfaceModels=new Map(),modelRequests=new Map();
function readSurfaceModel(bytes,name){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u32=i=>view.getUint32(i,true);
  const check=value=>{if(!value)throw Error('Invalid surface model')};
  check(bytes.length>32&&bytes.length<4000000&&u32(0)===0x46546c67&&u32(4)===2&&u32(8)===bytes.length);
  const head=u32(12),start=28+head;
  check(head>0&&head<=8192&&head%4===0&&u32(16)===0x4e4f534a&&start<bytes.length);
  check(u32(start-4)===0x004e4942&&u32(start-8)===bytes.length-start);
  const doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+head)));
  const {nodes,bufferViews:r,accessors:acc}=doc;
  check(doc.asset?.version==='2.0'&&nodes.length===1&&nodes[0].name===name);
  const scale=nodes[0].scale[0],count=acc[0].count,length=acc[5].count;
  check(scale>0&&scale<=4&&nodes[0].scale.every(k=>k===scale));
  check(Number.isInteger(count)&&count>0&&count<=65535&&length>0&&length%3===0&&length<=450000);
  const end=start+24*count;
  check(r[0].byteStride===24&&r[0].byteLength===24*count&&r[1].byteOffset===24*count);
  check(r[1].byteLength===length*2&&end+length*2<=bytes.length&&end+length*2+3>=bytes.length);
  const offsets=[0,8,12,16,20,0],codes=[5122,5120,5123,5121,5121,5123];
  for(let i=0;i<6;i++){
    const a=acc[i];
    check(a.bufferView===(i===5?1:0)&&(a.byteOffset??0)===offsets[i]&&a.componentType===codes[i]);
    check(a.count===(i===5?length:count)&&!!a.normalized===(i<4));
  }
  const src=new Float32Array(count*12),faces=new Uint16Array(length);
  const groups=new Uint8Array(count),bones=new Uint8Array(count),layers=new Uint8Array(count);
  const gamma=new Float32Array(256);
  for(let i=0;i<256;i++)gamma[i]=i<=.0031308*255?i/255*12.92:1.055*(i/255)**(1/2.4)-.055;
  for(let k=0,j=0,pos=start;k<count;k++,j+=12,pos+=24){
    for(let i=0;i<3;i++){
      src[j+i]=view.getInt16(pos+2*i,true)*scale/32767;
      src[j+i+3]=view.getInt8(pos+8+i)/127;
      src[j+i+8]=gamma[bytes[pos+16+i]];
    }
    const l=src[j+3]**2+src[j+4]**2+src[j+5]**2;
    check(l>.97&&l<1.03);
    src[j+6]=view.getUint16(pos+12,true)/65535;
    src[j+7]=view.getUint16(pos+14,true)/65535;
    src[j+11]=bytes[pos+20];
    bones[k]=bytes[pos+21];groups[k]=bytes[pos+22];layers[k]=bytes[pos+23];
    check(src[j+11]<=19&&bones[k]<=13&&groups[k]<=6&&layers[k]<=13);
  }
  for(let i=0;i<length;i++){
    faces[i]=view.getUint16(end+2*i,true);
    check(faces[i]<count);
  }
  if(name==='ingenuity'){
    const hubs=doc.meshes[0].extras?.hubs;
    check(Number.isInteger(hubs)&&hubs>0&&hubs<length&&hubs%3===0);
    for(let k=0;k<length;k++){
      const i=faces[k];
      check(bones[i]>=1&&bones[i]<=3&&groups[i]<=4&&layers[i]===+(k>=hubs));
    }
    return {src,faces,bones,groups,layers,hubs};
  }
  if(name==='explorer'){
    // Store the glove, leg and torso positions in a neutral standing
    // pose in glTF. Return each part to the local frame of its joint.
    const {bind,lower}=doc.meshes[0].extras;
    check(bind.length===13&&bind.every(m=>m.length===12&&m.every(Number.isFinite)));
    check(lower>0&&lower<length&&lower%3===0);
    for(let i=0;i<count;i++){
      const k=12*i,b=bind[bones[i]-1];
      check(b&&bones[i]>0);
      const x=src[k]-b[9],y=src[k+1]-b[10],z=src[k+2]-b[11];
      const a=src[k+3],v=src[k+4],c=src[k+5];
      for(let j=0,t=0;j<3;j++,t+=3){
        src[k+j]=x*b[t]+y*b[t+1]+z*b[t+2];
        src[k+j+3]=a*b[t]+v*b[t+1]+c*b[t+2];
      }
      const scale=hypot(src[k+3],src[k+4],src[k+5]);
      check(scale>.94&&scale<1.06);
      for(let j=3;j<6;j++)src[k+j]/=scale;
    }
    const digits=new Set();
    for(let i=0;i<count;i++)if(groups[i]){
      check(bones[i]===10&&groups[i]<=5);
      digits.add(groups[i]);
    }
    check(digits.size===5&&groups.findLastIndex(n=>n)-groups.findIndex(n=>n)<1536);
    return {src,faces,bones,groups,lower};
  }
  return {src,faces,groups,bones,layers};
}
function loadSurfaceModel(name){
  if(surfaceModels.has(name))return Promise.resolve(surfaceModels.get(name));
  if(modelRequests.has(name))return modelRequests.get(name);
  const url=$('#model-'+name)?.dataset?.model;
  if(!url||typeof fetch!=='function')return Promise.reject(Error('No model link'));
  const request=(async()=>{
    const response=await fetch(url,{credentials:'omit'});
    if(!response.ok)throw Error('No model data');
    const buffer=await response.arrayBuffer();
    let bytes=new Uint8Array(buffer);
    if(bytes[0]===31&&bytes[1]===139){
      const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const model=readSurfaceModel(bytes,name);
    surfaceModels.set(name,model);
    return model;
  })().finally(()=>modelRequests.delete(name));
  modelRequests.set(name,request);
  return request;
}

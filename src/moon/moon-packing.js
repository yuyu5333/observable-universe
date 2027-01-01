'use strict';
// The largest field is 3584 × 3072. Only one of four equal color
// channels holds useful data. Limit both canvas and readback to 512 KiB
// per strip instead of holding two full RGBA copies alongside the image.
function moonImageChannel(image){
  const w=image.naturalWidth,h=image.naturalHeight;
  const rows=Math.min(h,Math.max(1,Math.floor(131072/w)));
  const data=new Uint8Array(w*h),cv=document.createElement('canvas');
  cv.width=w;cv.height=rows;
  try{
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    for(let j=0,k=0;j<h;j+=rows){
      const n=Math.min(rows,h-j);
      ctx.drawImage(image,0,j,w,n,0,0,w,n);
      const bytes=ctx.getImageData(0,0,w,n).data;
      for(let i=0;i<bytes.length;i+=4)data[k++]=bytes[i];
    }
    return data;
  }finally{cv.width=cv.height=1}
}
function decodeMoonSamples(file,n,h=n){
  const raw=atob(file.data);
  if(file.packing===undefined){
    const out=new Int16Array(n*h);
    if(raw.length!==out.length*2)throw Error('Incomplete elevation grid');
    for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1);
    return out;
  }
  if(file.packing!==1)throw Error('Unknown elevation format');
  return decodeMoonRice(raw,n,h);
}
function readMoonRegion(bytes,n,h=n,stride=4){
  const length=bytes[0]+256*bytes[stride]+65536*bytes[2*stride]+16777216*bytes[3*stride];
  if(!length||length>n*h*4+Math.ceil(n*h/128)||(length+4)*stride>bytes.length)throw Error('Bad terrain data length');
  if(stride===1)return decodeMoonRice(bytes.subarray(4,4+length),n,h);
  const raw=new Uint8Array(length);
  for(let i=0;i<length;i++)raw[i]=bytes[(i+4)*stride];
  return decodeMoonRice(raw,n,h);
}
function decodeMoonRice(raw,n,h){
  const text=typeof raw==='string',out=new Int16Array(n*h);
  let p=0,bits=0,size=0;
  function get(k){
    while(size<k){
      if(p===raw.length)throw Error('Incomplete elevation block');
      bits|=(text?raw.charCodeAt(p++):raw[p++])<<size;size+=8;
    }
    const b=bits&((1<<k)-1);
    bits>>>=k;size-=k;return b;
  }
  for(let a=0;a<out.length;a+=64){
    const k=get(4),end=Math.min(a+64,out.length);
    for(let i=a;i<end;i++){
      let q=0;
      while(q<16&&!get(1))q++;
      const d=q===16?get(16):(q<<k)|get(k);
      const delta=(d>>>1)^-(d&1);
      const x=i%n;
      out[i]=delta+(x?out[i-1]:0)+(i>=n?out[i-n]:0)-(x&&i>=n?out[i-n-1]:0);
    }
  }
  if(p!==raw.length||bits)throw Error('Trailing elevation data');
  return out;
}

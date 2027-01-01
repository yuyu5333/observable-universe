'use strict';
// Exact terrain uses 320 × 320 pages. Only an incoming field can
// allocate a page. Reading, zooming or panning over the coarse globe
// never materializes the 16.6 million cells in its address space.
const moonPage=320,moonColumns=18,moonRows=9,moonLayers=moonColumns*moonRows;
function moonOverviewGrid(file){
  const raw=decodeMoonSamples(file,720,360);
  for(let i=0;i<raw.length;i++){
    if(abs(raw[i])>3000)throw Error('Invalid lunar overview height');
    raw[i]*=8;
  }
  return {raw,pages:new Array(moonLayers),index:new Uint8Array(moonLayers),order:[]};
}
// Coordinates are in the global 5760 × 2880 grid. Pixel centers of the
// preview sit half-way between the fourth and fifth cells of each block.
function moonOverviewCell(raw,x,y){
  const m=(x+4)>>3,i=m?m-1:719,k=m===720?0:m;
  const v=clamp((y-3.5)*.125,0,359),j=min(v|0,358),a=j*720;
  return round(lerp(lerp(raw[a+i],raw[a+i+720],v-j),
    lerp(raw[a+k],raw[a+k+720],v-j),(((x+4)&7)+.5)*.125))|0;
}
function moonGridCell(g,x,y){
  if(!g.pages)return g[5760*y+x];
  const col=(x/moonPage)|0,row=(y/moonPage)|0;
  const page=g.pages[col+row*moonColumns];
  return page?page[(y-row*moonPage)*moonPage+x-col*moonPage]:moonOverviewCell(g.raw,x,y);
}
function moonGridHeight(g,x,y,right,fx,fy){
  if(g.pages){
    const col=(x/moonPage)|0,row=(y/moonPage)|0;
    const u=x-col*moonPage,v=y-row*moonPage;
    const page=g.pages[col+row*moonColumns];
    if(u<moonPage-1&&v<moonPage-1){
      if(page){
        const a=v*moonPage+u,b=a+moonPage;
        return .5*lerp(lerp(page[a],page[a+1],fx),lerp(page[b],page[b+1],fx),fy);
      }
      if((x&7)!==3&&(y&7)!==3&&y>=4&&y<2875){
        // All four corners use the same overview quad. Its weights
        // are exact sixteenths. Round only at half-meter grid nodes.
        const row=((y-4)>>3)*720,ix=(x+4)>>3;
        const i=row+(ix?ix-1:719),j=row+(ix===720?0:ix);
        const sx=((x+4)&7)*2+1,sy=((y+4)&7)*2+1;
        const r=g.raw,a=r[i],c=r[i+720],b=r[j]-a,d=r[j+720]-c;
        const top=(a<<4)+b*sx,slope=((c<<4)+d*sx)-top;
        const p=(top<<4)+slope*sy+128;
        const ex=(b<<5)+2*sy*(d-b),ey=2*slope;
        return .5*lerp(lerp(p>>8,(p+ex)>>8,fx),
          lerp((p+ey)>>8,(p+ex+ey+4*(d-b))>>8,fx),fy);
      }
    }
  }
  const a=lerp(moonGridCell(g,x,y),moonGridCell(g,right,y),fx);
  const b=lerp(moonGridCell(g,x,y+1),moonGridCell(g,right,y+1),fx);
  return lerp(a,b,fy)*.5;
}
function moonWritePage(g,id){
  if(g.pages[id])return g.pages[id];
  const page=g.pages[id]=new Int16Array(moonPage*moonPage);
  g.index[id]=g.order.push(id);
  const x=id%moonColumns*moonPage,y=floor(id/moonColumns)*moonPage;
  const line=new Float32Array(moonPage/8+2);
  for(let j=0,k=0;j<moonPage;j++){
    const v=clamp((y+j-3.5)*.125,0,359),iy=min(358,v|0);
    for(let i=0;i<line.length;i++){
      const a=720*iy+((x>>3)+719+i)%720;
      line[i]=lerp(g.raw[a],g.raw[a+720],v-iy);
    }
    for(let i=0;i<moonPage;i++){
      const q=(i+4)>>3;
      page[k++]=round(lerp(line[q],line[q+1],(((i+4)&7)+.5)*.125));
    }
  }
  return page;
}
function moonWriteRow(g,x,y,source,start,n){
  const row=(y/moonPage)|0,base=(y-row*moonPage)*moonPage;
  for(let a=0;a<n;){
    const left=(x+a)%5760,col=(left/moonPage)|0,l=left-col*moonPage;
    const size=min(moonPage-l,n-a);
    const page=moonWritePage(g,row*moonColumns+col);
    page.set(source.subarray(start+a,start+a+size),base+l);
    a+=size;
  }
}
function moonFadeCell(g,x,y,v,weight){
  const col=(x/moonPage)|0,row=(y/moonPage)|0;
  const page=moonWritePage(g,col+row*moonColumns),i=(y-row*moonPage)*moonPage+x-col*moonPage;
  page[i]=round(lerp(v,page[i],weight));
}

// A one-cell gutter lets hardware bilinear sampling cross any boundary,
// including the longitude seam. The page index is an 18 × 9 R8 texture.
// WebGL 2 supports this array even with a 4096-pixel texture limit.
function moonPageDirty(id,state,seen){
  const x=id%moonColumns*moonPage,y=floor(id/moonColumns)*moonPage;
  for(let i=seen;i<state.changes.length;i++){
    const r=state.changes[i];
    if(r.y>y+moonPage||r.y+r.h<y)continue;
    if(r.x<=x+moonPage&&r.x+r.w>=x||
      !x&&r.x+r.w===5760||!r.x&&x+moonPage===5760)return true;
  }
  return false;
}
function moonPageBytes(g,id){
  const n=moonPage+2,left=id%moonColumns*moonPage,top=floor(id/moonColumns)*moonPage;
  const page=g.pages[id],bytes=moonTransferBytes??=new Uint8Array(1024*1024);
  for(let j=-1,k=0;j<=moonPage;j++){
    const y=clamp(top+j,0,2879);
    for(let i=-1;i<=moonPage;i++){
      const v=j>=0&&j<moonPage&&i>=0&&i<moonPage?page[j*moonPage+i]:
        moonGridCell(g,(left+i+5760)%5760,y);
      bytes[k++]=v&255;bytes[k++]=(v+32768)>>8;
    }
  }
  return bytes.subarray(0,2*n*n);
}
function bindMoonPages(gl,gpu,state){
  const arr=gl.TEXTURE_2D_ARRAY,tile=gl.TEXTURE_2D;
  const create=(target,filter)=>{
    const t=gl.createTexture();gl.bindTexture(target,t);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter);
    return t;
  };
  // WebGL checks every sampler, including the inactive ones during an
  // Earthrise replay. Give them tiny complete textures before first use.
  gl.activeTexture(gl.TEXTURE6);
  if(!gpu.lookup){
    gpu.lookup=create(tile,gl.NEAREST);
    gl.texImage2D(tile,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,null);
  }else gl.bindTexture(tile,gpu.lookup);
  gl.activeTexture(gl.TEXTURE7);
  if(!gpu.array){
    gpu.array=create(arr,gl.LINEAR);
    gl.texImage3D(arr,0,gl.RG8,1,1,1,0,gl.RG,gl.UNSIGNED_BYTE,null);
  }else gl.bindTexture(arr,gpu.array);
  gl.activeTexture(gl.TEXTURE0);
  if(!state||gpu.grid===state.grid&&gpu.seen===state.changes.length)return;
  const g=state.grid,n=moonPage+2,count=g.order.length;
  const resize=!gpu.layers||gpu.layers<count||gpu.grid!==g;
  const align=gl.getParameter(gl.UNPACK_ALIGNMENT);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  try{
    gl.activeTexture(gl.TEXTURE7);
    if(resize){
      gpu.layers=[10,18,32,56,96,moonLayers].find(size=>count<=size);
      gl.texImage3D(arr,0,gl.RG8,n,n,gpu.layers,0,gl.RG,gl.UNSIGNED_BYTE,null);
    }
    for(const id of g.order){
      if(!resize&&!moonPageDirty(id,state,gpu.seen))continue;
      gl.texSubImage3D(arr,0,0,0,g.index[id]-1,n,n,1,gl.RG,gl.UNSIGNED_BYTE,moonPageBytes(g,id));
    }
    if(resize||gpu.count!==count){
      gl.activeTexture(gl.TEXTURE6);
      gl.texImage2D(tile,0,gl.R8,moonColumns,moonRows,0,gl.RED,gl.UNSIGNED_BYTE,g.index);
    }
    gpu.seen=state.changes.length;gpu.grid=g;gpu.count=count;
  }finally{
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,align);
    gl.activeTexture(gl.TEXTURE0);
  }
}

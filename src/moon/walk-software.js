'use strict';
// Center the small mesh on the active observer. Sampling the same
// triangles used by the walker keeps the lens above steep crater rims.
function walkSoftwareMesh(s){
  const {x,z}=walkCenter(s),d=max(abs(x),abs(z));
  const shift=d>88?2:d>44?1:0,step=.25*2**shift,tile=16*step;
  const ox=round(x/tile)*tile,oz=round(z/tile)*tile,old=s.softwareGround;
  if(old?.source===s.mesh&&old.ox===ox&&old.oz===oz&&old.base===step)return old;
  const floor={height:(u,v)=>walkFloor(s.mesh,u,v)};
  const mesh=walkMesh(floor,24,step,15-shift,ox,oz);
  mesh.source=s.mesh;
  return s.softwareGround=mesh;
}
// A grid vertex can occur in six faces. Test its view planes once,
// while retaining any triangle that could cross the screen boundary.
function walkClipMasks(mesh,c,w,h,lens){
  const {eye,right,up,forward}=c,v=mesh.verts;
  const masks=mesh.masks??=new Uint8Array(v.length/6);
  for(let j=0,k=0;j<v.length;j+=6,k++){
    const x=v[j]-eye[0],y=v[j+1]-eye[1],z=v[j+2]-eye[2];
    const d=x*forward[0]+y*forward[1]+z*forward[2];
    const u=2*lens*(x*right[0]+y*right[1]+z*right[2]);
    const a=2*lens*(x*up[0]+y*up[1]+z*up[2]);
    masks[k]=(u< -d*w)|((u>d*w)<<1)|((a< -d*h)<<2)|((a>d*h)<<3)|((d<.044)<<4);
  }
  return masks;
}
const walkShadeSize=640;
function walkRasterTarget(s,ctx,w,h){
  const old=s.cpuFrame;
  if(old&&old.frame.width===w&&old.frame.height===h)return old;
  return s.cpuFrame={frame:ctx.createImageData(w,h),depth:new Float32Array(w*h),
    solar:new Float32Array(walkShadeSize*walkShadeSize)};
}
// Filter the four visibility tests, not the heights of separate objects.
function walkShadowCover(shadow,n,x,y,height){
  if(x<0||y<0||x>=n-1||y>=n-1)return 0;
  const i=x|0,j=y|0,p=i+j*n,t=x-i;
  const a=+(shadow[p]>height),b=+(shadow[p+1]>height);
  const c=+(shadow[p+n]>height),d=+(shadow[p+n+1]>height);
  return lerp(lerp(a,b,t),lerp(c,d,t),y-j);
}
function walkRaster(s,c,w,h,photo=false,target){
  const art=walkGeometry(s);
  const patch=walkRockField(s);
  const mesh=photo?s.mesh:walkSoftwareMesh(s);
  const grain=art.soil??=walkGrain(),base=yutuFootprint(s);
  const light=eclipseExposure(s.skyPose).ground;
  const twilight=1-smooth((light[1]-.08)/.76);
  const pixels=target?target.frame.data.fill(0):new Uint8ClampedArray(w*h*4);
  const depth=target?target.depth.fill(0):new Float32Array(w*h);
  const [lx,ly,lz]=moonGroundVector(s,s.sun),sz=walkShadeSize,side=sz/2,plane=sz/66;
  const {center:[ox,oy,oz]}=walkShadows(s);
  const east=lx/ly,south=lz/ly,sx=ox-oy*east,sz0=oz-oy*south;
  const {eye,right,up,forward}=c,lens=c.focal*w/c.w;
  const a=new Float64Array(36),clip=new Float64Array(36);
  function paintTri(v,i,j,k,map,terrain,render,offset,solar){
    const ax=v[i],ay=v[i+1],az=v[i+2],bx=v[j],by=v[j+1],bz=v[j+2],cx=v[k],cy=v[k+1],cz=v[k+2];
    const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,det=dx*ey-ex*dy;
    if(abs(det)<.001)return;
    const left=max(0,Math.ceil(min(ax,bx,cx))),end=min((map?sz:w)-1,floor(max(ax,bx,cx)));
    const top=max(0,Math.ceil(min(ay,by,cy))),bottom=min((map?sz:h)-1,floor(max(ay,by,cy)));
    if(end<left||bottom<top)return;
    const kind=terrain?-1:render[offset+11],highlight=kind===2||kind===7;
    const soil=terrain||kind===8;
    const r=soil?183:render[offset+8]*255,g=soil?177:render[offset+9]*255,b=soil?171:render[offset+10]*255;
    for(let y=top;y<=bottom;y++){
      let u=((left-ax)*ey-(y-ay)*ex)/det,t=((y-ay)*dx-(left-ax)*dy)/det;
      for(let x=left;x<=end;x++,u+=ey/det,t-=dy/det){
        const l=1-u-t;
        if(l<-.000001||u<-.000001||t<-.000001)continue;
        const z=az*l+bz*u+cz*t;
        if(map){
          const index=y*sz+x;
          if(z>solar[index])solar[index]=z;
          continue;
        }
        const index=y*w+x;
        if(z<depth[index])continue;
        depth[index]=z;
        const wx=(v[i+3]*l+v[j+3]*u+v[k+3]*t)/z;
        const wy=(v[i+4]*l+v[j+4]*u+v[k+4]*t)/z;
        const wz=(v[i+5]*l+v[j+5]*u+v[k+5]*t)/z;
        const tx=side+plane*(wx-wy*east-sx),tz=side+plane*(wz-wy*south-sz0);
        const shade=walkShadowCover(solar,sz,tx,tz,wy+.105);
        const lambert=(v[i+6]*l+v[j+6]*u+v[k+6]*t)/z;
        let bright=(kind===3?.44:kind===2?.34:soil?.145:.219)+(1-shade)*sqrt(max(0,lambert))*(soil?1.22:.95);
        if(soil){
          const sx=wx*89+wz*57,sy=wz*89-wx*57;
          const grit=grain[4*((floor(sx)&255)+((floor(sy)&255)<<8))+2];
          const bed=grain[4*((floor(wx*18)&255)+((floor(wz*18)&255)<<8))+2];
          bright*=.39+.00291*grit+.00155*bed;
          if(base)bright*=yutuContact(base,wx,wz);
          if(kind===8){
            const u0=abs((v[i+7]*l+v[j+7]*u+v[k+7]*t)/z);
            const v0=abs((v[i+8]*l+v[j+8]*u+v[k+8]*t)/z);
            const edge=clamp((1.06-max(u0,v0)+.0017*(128-grit))*2.1);
            bright*=1+edge*(render[offset+8]>.5?.27:-.38);
          }
        }
        if(highlight)bright*=.69+.64*walkSeed(floor(88*wx+36*wy),floor(72*wz-22*wy));
        if(kind===9||kind===11)bright=max(.66,bright);
        if(kind===12){
          const su=(v[i+7]*l+v[j+7]*u+v[k+7]*t)*37/z;
          const sv=(v[i+8]*l+v[j+8]*u+v[k+8]*t)*29/z;
          bright=(bright+.141)*(1+.045*sin(su+.41*sv+1.24*sin(.61*sv-.34*su))+.021*sin(sv-.37*su));
        }
        if((kind===2||kind===12)&&bright>.7)bright=.7+.34*(bright-.7)/(bright-.36);
        if(!terrain&&(kind<6.5||kind>11))bright+=.15*twilight;
        let stripe=0;
        if(kind===3){
          const su=(v[i+7]*l+v[j+7]*u+v[k+7]*t)*9/z;
          const sv=(v[i+8]*l+v[j+8]*u+v[k+8]*t)*6/z;
          if(abs(su-round(su))<.038||abs(sv-round(sv))<.046)stripe=46;
        }
        pixels[4*index]=r*bright+stripe;pixels[4*index+1]=g*bright+stripe;
        pixels[4*index+2]=b*bright+stripe+7*shade;pixels[4*index+3]=255;
      }
    }
  }
  function draw(data,faces,map,solar){
    const terrain=!!faces,stride=terrain?6:12;
    const length=terrain?faces.length:data.length/12;
    const masks=terrain?walkClipMasks(mesh,c,w,h,lens):null;
    for(let f=0;f<length;f+=3){
      if(masks&&(masks[faces[f]]&masks[faces[f+1]]&masks[faces[f+2]]))continue;
      let behind=0;
      for(let l=0;l<3;l++){
        const k=(terrain?faces[f+l]:f+l)*stride,i=l*9;
        const x=data[k],z=data[k+2];
        let y=data[k+1];
        if(data===patch&&!map&&data[k+6]>0){
          const u=x-eye[0],v=z-eye[2],q=u*u+v*v;
          if(q>=39*39)y-=data[k+6];
          else if(q>28*28)y-=data[k+6]*smooth((sqrt(q)-28)/11);
        }
        if(map){
          a[i]=side+plane*(x-y*east-sx);a[i+1]=side+plane*(z-y*south-sz0);a[i+2]=y;
          continue;
        }
        const e=x-eye[0],b=y-eye[1],d=z-eye[2];
        a[i]=lens*(e*right[0]+b*right[1]+d*right[2]);
        a[i+1]=-lens*(e*up[0]+b*up[1]+d*up[2]);
        a[i+2]=e*forward[0]+b*forward[1]+d*forward[2];
        a[i+3]=x;a[i+4]=y;a[i+5]=z;
        a[i+6]=data[k+3]*lx+data[k+4]*ly+data[k+5]*lz;
        if(!terrain){a[i+7]=data[k+6];a[i+8]=data[k+7]}
        if(a[i+2]<.044)behind++;
      }
      if(behind===3)continue;
      let count=27,v=a;
      if(behind){
        count=0;v=clip;
        for(let l=0;l<27;l+=9){
          const next=(l+9)%27;
          if(a[l+2]>=.044){for(let k=0;k<9;k++)v[count++]=a[l+k]}
          if((a[l+2]<.044)!==(a[next+2]<.044)){
            const t=(.044-a[l+2])/(a[next+2]-a[l+2]);
            for(let k=0;k<9;k++)v[count++]=lerp(a[l+k],a[next+k],t);
          }
        }
      }
      if(!map)for(let i=0;i<count;i+=9){
        const inv=1/v[i+2];
        v[i]=w/2-.5+v[i]*inv;v[i+1]=h/2-.5+v[i+1]*inv;v[i+2]=inv;
        for(let j=i+3;j<i+9;j++)v[j]*=inv;
      }
      paintTri(v,0,9,18,map,terrain,data,f*stride,solar);
      if(count===36)paintTri(v,0,18,27,map,terrain,data,f*stride,solar);
    }
  }
  const key=[s.light,lx,ly,lz,ox,oz,s.stones.cx,s.stones.cz].join();
  if(art.softwareLight!==key){
    art.softwareLight=key;art.solar=new Float32Array(sz*sz).fill(-Infinity);
    draw(art.parts,null,true,art.solar);draw(art.rocks,null,true,art.solar);
    draw(patch,null,true,art.solar);
  }
  const solar=target?target.solar:art.solar.slice();
  if(target)solar.set(art.solar);
  const suit=!s.flight&&walkSuit(s),rover=!s.wild&&walkVehicle(s);
  if(suit)draw(suit,null,true,solar);
  if(rover)draw(rover,null,true,solar);
  draw(mesh.verts,mesh.faces,false,solar);
  draw(art.rocks,null,false,solar);draw(art.parts,null,false,solar);
  draw(patch,null,false,solar);
  if(rover&&!s.portrait)draw(s.driving&&!s.follow?rover.subarray(0,s.rover.model.mast):rover,null,false,solar);
  if(walkRemote(s))draw(suit,null,false,solar);
  if(c.gear)draw(walkBoots(s),null,false,solar);
  draw(walkTracks(s),null,false,solar);
  const marks=yutuTreads(s);
  if(marks)draw(marks.data,null,false,solar);
  if(s.skyPose?.coverage){
    const [r,g,b]=light;
    for(let i=0;i<pixels.length;i+=4){
      pixels[i]*=r;pixels[i+1]*=g;pixels[i+2]*=b;
    }
  }
  return pixels;
}

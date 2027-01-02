'use strict';
// Polar triangles reach beyond the geometric horizon. The radial spacing
// expands with altitude, keeping angular detail directly below the camera.
function moonFlightGrid(){
  const spokes=256,rings=168;
  const vertices=new Float32Array(3*(rings+1)*spokes);
  const indices=new Uint16Array(6*rings*spokes);
  for(let i=0,j=0;i<=rings;i++)for(let a=0;a<spokes;a++){
    const k=i*spokes+a,l=i*spokes+(a+1)%spokes;
    vertices[k*3]=cos(a*TAU/spokes);vertices[k*3+1]=sin(a*TAU/spokes);
    vertices[k*3+2]=i/rings;
    if(i===rings)continue;
    indices[j++]=k;indices[j++]=l;indices[j++]=l+spokes;
    indices[j++]=l+spokes;indices[j++]=k+spokes;indices[j++]=k;
  }
  return {vertices,indices};
}
function moonGlobalSun(s){
  const p=s.world.point;
  return add(add(mul(p.e,s.sun[0]),p.n,s.sun[1]),p.s,s.sun[2]);
}
function moonFlightColor(){
  const preview=lunarMaps.preview;
  if(lunarMaps.color)return {w:2048,h:1024,data:lunarMaps.color};
  if(!preview)return null;
  if(!preview.rgba){
    const out=preview.rgba=new Uint8Array(preview.data.length*4);
    for(let i=0;i<preview.data.length;i++){
      const v=preview.data[i];
      out[4*i]=v;out[4*i+1]=v-3;out[4*i+2]=v-6;out[4*i+3]=255;
    }
  }
  return {w:preview.w,h:preview.h,data:preview.rgba};
}
// Share the regolith response across the airborne and near-ground
// passes. A new set of vertices should not change exposure on approach.
const lunarSoilLight=`
    vec3 regolith(float incidence,float grazing,float phase,float lightPath,float cover){
      float light=incidence/(.65+incidence+.43*max(.045,grazing));
      float back=pow(max(0.,phase),15.);
      float crater=clamp(.65+1.6*incidence,0.,1.);
      vec3 ambient=vec3(.105,.114,.132)*(.44+.56*crater)*cover;
      return ambient+vec3(.99,.945,.89)*sqrt(light)*lightPath*(1.+.36*back);
    }`;
function makeMoonAir(gl,program,grain){
  const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const tile=gl.TEXTURE_2D;
  const common=`
    uniform highp sampler2D relief,area,pageTable;
    uniform highp sampler2DArray heights;
    uniform bool telephoto,orbitalMap,paged;
    uniform vec3 east,upward,south;
    uniform float altitude,base,region;
    const float R=1737400.;
    const float pi=3.14159265;
    vec2 address(vec3 n){
      return vec2(.5+atan(n.x,n.z)/(2.*pi),.5-atan(n.y,length(n.xz))/pi);
    }
    vec2 localDegrees(vec2 uv){
      return uv*vec2(360.,180.)-vec2(264.,95.);
    }
    float localWeight(vec2 xy){
      vec2 edge=min(xy,vec2(28.,12.)-xy);
      return smoothstep(0.,1.,min(edge.x,edge.y));
    }
    float unpackHeight(vec2 rg){
      return dot(rg,vec2(127.5,32640.))-16384.;
    }
    uniform highp sampler2D stereoMap;
    uniform vec4 footprint,datum;
    uniform vec2 alignment;
    float stereoWeight(vec2 p){
      vec2 d=min(p,1.-p);
      return datum.z*smoothstep(.003,.193,min(d.x,d.y));
    }
    float stereoHeight(vec2 p){
      return datum.x+datum.y*unpackHeight(textureLod(stereoMap,p,0.).rg);
    }
    float pageHeight(vec2 uv){
      vec2 xy=vec2(fract(uv.x),clamp(uv.y,0.,1.))*vec2(5760.,2880.);
      ivec2 block=min(ivec2(xy/320.),ivec2(17,8));
      float layer=floor(texelFetch(pageTable,block,0).r*255.+.5);
      if(layer<.5)return unpackHeight(textureLod(relief,uv,0.).rg);
      vec2 st=(xy-vec2(block)*320.+1.)/322.;
      return unpackHeight(textureLod(heights,vec3(st,layer-1.),0.).rg);
    }
    float elevation(vec2 uv){
      vec2 baseUV=orbitalMap?(uv*vec2(360.,180.)-vec2(260.,69.))/72.:uv;
      if(telephoto){
        vec2 xy=localDegrees(uv);
        float w=localWeight(xy)*region;
        if(w>0.){
          float h=unpackHeight(textureLod(area,xy/vec2(28.,12.),0.).rg);
          if(w==1.)return h;
          float origin=paged?pageHeight(uv):unpackHeight(textureLod(relief,baseUV,0.).rg);
          return mix(origin,h,w);
        }
      }
      return paged?pageHeight(uv):unpackHeight(textureLod(relief,baseUV,0.).rg);
    }`+moonInsetShader;
  const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 spoke;
    uniform vec3 right,up,forward;
    uniform vec2 lens,center;
    uniform vec2 heading;
    uniform float sweep;
    out vec3 position;
    out vec3 unitMoon;
    out vec2 landingUV;
    `+common+`
    void main(){
      vec2 az=spoke.xy;
      float a=(altitude/R)*(exp(spoke.z*sweep)-1.);
      if(telephoto){
        az=mat2(heading.x,heading.y,-heading.y,heading.x)*az;
        a=spoke.z*sweep;
      }
      float ca=cos(a),sa=sin(a);
      unitMoon=upward*ca+(east*az.x+south*az.y)*sa;
      float h=mappedHeight(unitMoon);
      landingUV=vec2(0.);
      if(datum.z>0.){
        vec2 d=mat2(alignment.x,alignment.y,-alignment.y,alignment.x)*az*(R*sa);
        landingUV=footprint.xy+d*footprint.zw;
        float w=stereoWeight(landingUV);
        if(w>0.)h=mix(h,stereoHeight(landingUV),w);
      }
      float m=sin(a*.5);
      float radius=(R+h)*sa;
      position=vec3(az.x*radius,(h-base)-2.*(R+h)*m*m,az.y*radius);
      vec3 v=position-vec3(0.,altitude,0.);
      float z=dot(forward,v);
      gl_Position=vec4(lens*vec2(dot(right,v),dot(up,v))+center*z,z-max(1.,altitude*.015),z);
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec3 position;
    in vec3 unitMoon;
    in vec2 landingUV;
    out vec4 color;
    uniform sampler2D mosaic,grain,reflectance,penumbra,skyline;
    uniform bool hasColor,hasAlbedo,eclipsed;
    uniform mat3 shadowAxes;
    uniform vec4 offset;
    uniform vec3 sun;
    `+common+lunarSoilLight+`
    // Project regolith on all three axes. One oblique projection turns
    // into streaks along an entire great circle as the ground turns.
    float grit(vec3 v,vec3 blend){
      vec3 samples=vec3(texture(grain,v.yz).b,texture(grain,v.zx).b,texture(grain,v.xy).b);
      return dot(samples,blend)-.5;
    }
    void main(){
      vec3 n=normalize(unitMoon);
      vec2 uv=address(n);
      vec2 texel=vec2(1./5760.,1./2880.);
      float detail=telephoto?localWeight(localDegrees(uv))*region:0.;
      float worldStep=orbitalMap?1152./float(textureSize(relief,0).x):1.;
      float localStep=telephoto?448./float(textureSize(area,0).x):1.;
      float spacing=mix(worldStep,localStep,detail);
      texel*=spacing;
      vec3 e=normalize(vec3(n.z,0.,-n.x)+vec3(.0000001,0.,0.));
      vec3 southward=cross(e,n);
      vec2 d=vec2(.74,0.);
      float dx=elevation(uv+d*texel)-elevation(uv-d*texel);
      float dz=elevation(uv+d.yx*texel)-elevation(uv-d.yx*texel);
      vec3 grad=e*(dx/max(.035,length(n.xz)))+southward*dz;
      vec3 slope=grad/(2804.*spacing);
      float definition=0.,visible=1.;
      if(cropRegion.z!=0.){
        vec2 p=patchUV(n,uv);
        float footprint=max(length(dFdx(position)),length(dFdy(position)));
        // Blend the lighting over a wider collar in distant views so
        // the rectangular footprint never reads as a hard border.
        float collar=smoothstep(.005,.224,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
        definition=patchStrength(p)*mix(1.,collar,smoothstep(6000.,37000.,altitude));
        if(definition>0.)visible=textureLod(skyline,p,0.).r;
        if(definition>0.){
          float pitch=patchSpacing();
          float span=clamp(footprint*.55/pitch,.84,6.);
          slope=mix(slope,patchSlope(n,e,southward,p,span),definition);
        }
      }
      if(datum.z>0.){
        float w=stereoWeight(landingUV);
        if(w>0.){
          // Adjust the finite difference to the footprint of a pixel.
          // The approaching camera reveals shorter baselines gradually.
          float m=max(length(dFdx(position)),length(dFdy(position)));
          float span=clamp(.57*m,.83*datum.w,5.*datum.w);
          vec2 u=vec2(span*footprint.z,0.),v=vec2(0.,span*footprint.w);
          float a=stereoHeight(landingUV+u)-stereoHeight(landingUV-u);
          float b=stereoHeight(landingUV+v)-stereoHeight(landingUV-v);
          vec2 local=mat2(alignment.x,-alignment.y,alignment.y,alignment.x)*vec2(a,b);
          slope=mix(slope,(east*local.x+south*local.y)/(2.*span),w);
          definition=max(definition,w);
        }
      }
      vec3 normal=normalize(n-slope);
      float L=max(0.,dot(normal,sun));
      float ridge=clamp(dot(n-normal,sun),-.54,.54);
      vec3 p=n*R;
      vec3 weights=n*n;
      weights*=weights;
      weights/=dot(weights,vec3(1.));
      float sand=grit(p*.006,weights);
      float bed=grit(p*.00068,weights);
      float dust=grit(p*.000073,weights);
      float d2=length(position-vec3(0.,altitude,0.));
      float mixColor=.2+.66*smoothstep(800.,24000.,d2);
      vec3 albedo=hasColor?textureLod(mosaic,uv,clamp(log2(max(1.,d2/3900000.)),0.,5.)).rgb:vec3(.58,.57,.56);
      albedo=mix(vec3(.76,.742,.72),albedo*1.32,mixColor);
      if(!telephoto){
        albedo=mix(albedo*.845,vec3(.636,.622,.607),.38);
        if(definition>0.&&hasAlbedo){
          float b=textureLod(reflectance,patchUV(n,uv),0.).r;
          vec3 reflectivity=vec3(.678,.67,.654)*pow(b/.38,.81);
          albedo=mix(albedo,reflectivity,definition);
        }
      }
      float grainLight=1.+.41*sand+.245*bed+.16*dust;
      grainLight=mix(grainLight,1.+.245*sand+.117*bed+.085*dust,definition);
      float illum=.12+.89*sqrt(L);
      vec3 bounce=vec3(.032,.04,.049);
      if(telephoto){
        albedo=mix(albedo,vec3(.704,.69,.676),.58*region);
        if(hasAlbedo&&detail>0.){
          vec2 cell=localDegrees(uv)/vec2(28.,12.);
          float band=textureLod(reflectance,cell,0.).r;
          vec3 tone=vec3(.69,.674,.662)*pow(band/.363,.72);
          albedo=mix(albedo,tone,detail);
        }
        grainLight=mix(grainLight,1.+.265*sand+.19*bed+.103*dust,region);
        illum=mix(illum,.095+.87*sqrt(L)-.66*ridge,region);
      }
      vec3 exposed=albedo*grainLight*max(.056,illum-.64*ridge)+bounce;
      if(definition>0.){
        vec3 shade=albedo*grainLight*(.097-.098*ridge)+vec3(.009,.012,.018);
        exposed=mix(min(exposed,shade),exposed,1.-definition*(1.-visible));
      }
      if(!telephoto){
        // Compress only the highlights. Preserve steps in very bright
        // crater walls without changing the direction of the shading.
        float peak=max(max(exposed.r,exposed.g),exposed.b);
        if(peak>.68)exposed*=(.68+.31*(1.-exp((.68-peak)/.31)))/peak;
      }
      if(telephoto)exposed=mix(exposed,min(exposed,vec3(.8))+.2*(1.-exp(-5.*max(vec3(0.),exposed-.8))),region);
      if(datum.z>0.&&altitude<4400.){
        vec3 look=normalize(vec3(0.,altitude,0.)-position);
        vec3 view=east*look.x+upward*look.y+south*look.z;
        float a=1.-smoothstep(log(340.),log(4400.),log(altitude));
        float lightPath=1.-definition*(1.-visible);
        vec3 soil=regolith(L,dot(normal,view),dot(view,sun),lightPath,1.);
        exposed=mix(exposed,soil*grainLight,a);
      }
      if(eclipsed){
        vec3 a=n*shadowAxes;
        float k=1.-offset.w*a.z;
        vec2 q=offset.xy*k+offset.z*a.xy;
        float z=offset.w*dot(vec2(offset.x,-offset.y),a.yx);
        float d=1.+(length(vec3(q,z))-1.)/k;
        exposed*=textureLod(penumbra,vec2((1024.*d+.5)/1537.,.5),0.).rgb;
      }
      color=vec4(exposed,1.);
    }`;
  const u=program(vs,fs,['east','upward','south','right','up','forward','altitude','base','sweep',
    'lens','center','relief','mosaic','grain','hasColor','area','telephoto','heading','reflectance','hasAlbedo','orbitalMap','region',
    'penumbra','eclipsed','shadowAxes','offset','pageTable','heights','paged','cropRegion','skyline',
    'stereoMap','datum','alignment','footprint']);
  function geometry({vertices,indices}){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    return {vao,count:indices.length,type:indices.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT};
  }
  const grid=geometry(moonFlightGrid());
  let sector,patch,band,shadow,lastRamp,orbitField,heightField,colorField,stereo,stereoField;
  function tex(){
    const t=gl.createTexture();gl.bindTexture(tile,t);
    gl.texParameteri(tile,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(tile,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(tile,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    return t;
  }
  function heightTexture(g,w,h,existing){
    const t=existing||tex();
    if(existing)gl.bindTexture(tile,t);
    uploadMoonGrid(gl,g,w,h);
    return t;
  }
  let heightMap,orbitalMap;
  const color=tex();
  gl.texImage2D(tile,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([152,148,143,255]));
  let painted=false,background,skyline,mask,revision;
  const pages={};
  return (s,c)=>{
    const p=s.world.point,h=c.lunarHeight??(s.flight.height+1.66);
    const horizon=Math.acos(moonRadius/(moonRadius+h));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    const orbit=riseAssets.orbit||riseAssets.preview?.orbit;
    const cropped=!!(s.reel?.rise&&orbit);
    const stream=cropped?null:moonStreaming();
    const field=stream?stream.grid.raw:moonField.grid;
    if(!cropped&&(!field||!stream&&maxTexture<5760))return false;
    if(maxTexture<3584&&riseAssets.height&&riseDetail(s))return false;
    if(cropped&&orbitField!==orbit){
      const size=riseAssets.orbit?1152:288;
      orbitalMap=heightTexture(orbit,size,size,orbitalMap);
      orbitField=orbit;
      gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    }
    if(!cropped&&field!==background){
      heightMap=heightTexture(field,stream?720:5760,stream?360:2880,heightMap);
      background=field;
    }
    const terrain=cropped?orbitalMap:heightMap;
    const region=riseDetail(s),tele=region>0;
    const layer=tele?null:moonActiveInset(s),inset=layer?.def;
    if(inset&&max(inset.w,inset.h)>maxTexture)return false;
    if(inset&&layer.grid!==heightField){
      patch=heightTexture(layer.grid,inset.w,inset.h,patch);
      gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      heightField=layer.grid;
    }
    const terrainStrip=riseAssets.height||riseAssets.preview?.height;
    const albedo=tele?(riseAssets.albedo||riseAssets.preview?.albedo):layer?.band;
    if(tele&&terrainStrip!==heightField){
      sector??=geometry(riseSectorGrid());
      const scale=riseAssets.height?128:32;
      patch=heightTexture(terrainStrip,28*scale,12*scale,patch);
      heightField=terrainStrip;
    }
    if(albedo&&albedo!==colorField){
      if(band)gl.bindTexture(tile,band);
      else band=tex();
      const scale=riseAssets.albedo?76:19;
      gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      const align=gl.getParameter(gl.UNPACK_ALIGNMENT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      try{gl.texImage2D(tile,0,gl.R8,inset?inset.band:28*scale,inset?171:12*scale,0,gl.RED,gl.UNSIGNED_BYTE,albedo)}
      finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,align)}
      colorField=albedo;
    }
    const sunlight=moonGlobalSun(s);
    if(layer){
      const shade=moonInsetShade(layer,sunlight);
      if(mask!==shade.mask||revision!==shade.revision){
        if(skyline)gl.bindTexture(tile,skyline);
        else{
          skyline=tex();
          gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        }
        if(mask!==shade.mask)gl.texImage2D(tile,0,gl.R8,shade.w,shade.h,0,gl.RED,gl.UNSIGNED_BYTE,shade.mask);
        else gl.texSubImage2D(tile,0,0,0,shade.w,shade.h,gl.RED,gl.UNSIGNED_BYTE,shade.mask);
        revision=shade.revision;mask=shade.mask;
      }
    }
    const mesh=tele?sector:grid;
    gl.useProgram(u.p);gl.bindVertexArray(mesh.vao);
    bindMoonPages(gl,pages,stream);
    gl.uniform1i(u.pageTable,6);gl.uniform1i(u.heights,7);
    gl.uniform1i(u.paged,stream?1:0);
    gl.activeTexture(gl.TEXTURE9);
    const nac=nacView(s);
    if(nac){
      const {a,u:x,v:y,k,cos,sin}=nac;
      if(stereoField!==a.samples){
        stereo=heightTexture(a.samples,a.n,a.n,stereo);
        gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        stereoField=a.samples;
      }
      gl.uniform4f(u.footprint,(x+.5)/a.n,(y+.5)/a.n,1/(a.n*a.dx),1/(a.n*a.step));
      gl.uniform4f(u.datum,a.base,a.unit*2,k,a.step);
      gl.uniform2f(u.alignment,cos,sin);
    }else gl.uniform4f(u.datum,0,0,0,0);
    gl.bindTexture(tile,nac?stereo:color);gl.uniform1i(u.stereoMap,9);
    gl.activeTexture(gl.TEXTURE8);gl.bindTexture(tile,skyline||color);gl.uniform1i(u.skyline,8);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(tile,tele||inset?patch:terrain);gl.uniform1i(u.area,3);
    if(!inset)gl.uniform4f(u.cropRegion,0,0,0,0);
    else if(inset.pole)gl.uniform4f(u.cropRegion,0,0,-1,-1);
    else gl.uniform4f(u.cropRegion,inset.west+180,90-inset.north,inset.w/(inset.ppd||256),inset.h/(inset.ppd||256));
    gl.uniform1i(u.orbitalMap,cropped?1:0);
    gl.activeTexture(gl.TEXTURE4);gl.bindTexture(tile,band||color);gl.uniform1i(u.reflectance,4);
    gl.uniform1i(u.hasAlbedo,albedo?1:0);
    gl.uniform1i(u.telephoto,tele?1:0);
    gl.uniform1f(u.region,region);
    const path=orbitalEclipse(s.skyPose);
    gl.uniform1i(u.eclipsed,path?1:0);
    gl.activeTexture(gl.TEXTURE5);gl.uniform1i(u.penumbra,5);
    if(path){
      const a=path.plane;
      gl.uniformMatrix3fv(u.shadowAxes,false,[...a.axis.e,...a.north,...a.axis.n]);
      gl.uniform4f(u.offset,a.x,a.y,a.parallax,a.scale);
      if(!shadow){
        shadow=tex();
        gl.texParameteri(tile,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      }else gl.bindTexture(tile,shadow);
      if(lastRamp!==path.lut){
        gl.texImage2D(tile,0,gl.RGBA,1537,1,0,gl.RGBA,gl.UNSIGNED_BYTE,path.lut);
        lastRamp=path.lut;
      }
    }else gl.bindTexture(tile,color);
    gl.uniform2f(u.heading,cos(s.yaw),sin(s.yaw));
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(tile,terrain);gl.uniform1i(u.relief,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(tile,color);gl.uniform1i(u.mosaic,1);
    const fieldColor=moonFlightColor();
    if(fieldColor&&painted!==fieldColor.data){
      gl.texImage2D(tile,0,gl.RGBA,fieldColor.w,fieldColor.h,0,gl.RGBA,gl.UNSIGNED_BYTE,fieldColor.data);
      gl.generateMipmap(tile);gl.texParameteri(tile,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      painted=fieldColor.data;
    }
    gl.uniform1i(u.hasColor,painted?1:0);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(tile,grain);gl.uniform1i(u.grain,2);
    for(const k of ['right','up','forward'])gl.uniform3fv(u[k],c[k]);
    gl.uniform3fv(u.sun,sunlight);gl.uniform3fv(u.east,p.e);
    gl.uniform3fv(u.upward,p.n);gl.uniform3fv(u.south,p.s);
    const base=skyElevation(p.lat,p.lon);
    gl.uniform1f(u.altitude,h);gl.uniform1f(u.base,nac?nacBase(nac,base):base);
    gl.uniform1f(u.sweep,tele?horizon*1.25+.048:Math.log1p((horizon*1.25+.048)*moonRadius/h));
    gl.uniform2f(u.lens,2*c.focal/c.w,2*c.focal/c.h);
    gl.uniform2f(u.center,2*(c.offX||0)/c.w,-2*(c.offY||0)/c.h);
    gl.drawElements(gl.TRIANGLES,mesh.count,mesh.type,0);gl.activeTexture(gl.TEXTURE0);
    return true;
  };
}

// A spherical ray intersection provides the same horizon, map registration
// and course on devices without large textures or a working WebGL context.
function moonAirPixels(s,c,w,h){
  if(riseDetail(s)===1&&s.zoom>=3&&s.tilt>-.8&&c.w<c.focal){
    return riseStripPixels(s,c,w,h);
  }
  const p=s.world.point,S=moonGlobalSun(s),e=p.e,n=p.n,v=p.s,R=moonRadius;
  const layer=moonActiveInset(s),shade=layer&&moonInsetShade(layer,S),pixel=[0,0,0];
  const nac=nacView(s),stereo=[0],landing=!!layer?.def.site||!!nac;
  const sampleWidth=layer?.def.site?moonRadius*RAD/layer.def.ppd:0;
  const target=s.flight.mode==='survey'&&s.flight.sweep?.center;
  const shift=layer&&target?moonElevation(p.lat,p.lon)-moonElevation(target.lat,target.lon):0;
  const a=max(.01,(c.lunarHeight??(s.flight.height+1.66))+shift),r=R+a,d=a*(2*R+a);
  const height=layer?moonWorldElevation:skyElevation;
  const image=new Uint8ClampedArray(w*h*4),field=moonFlightColor(),color=field?.data;
  const mw=field?.w||1,mh=field?.h||1;
  const path=orbitalEclipse(s.skyPose);
  const f=c.focal*w/c.w,step=1/16;
  const cx=w*(.5+(c.offX||0)/c.w),cy=h*(.5+(c.offY||0)/c.h);
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
    const u=(i+.5-cx)/f,b=(cy-j-.5)/f;
    const right=c.forward[0]+u*c.right[0]+b*c.up[0];
    const down=-(c.forward[1]+u*c.right[1]+b*c.up[1]);
    const ahead=c.forward[2]+u*c.right[2]+b*c.up[2];
    const disc=r*r*down*down-(1+u*u+b*b)*d;
    if(down<=0||disc<0)continue;
    const dist=d/(r*down+sqrt(disc)),dx=right*dist/R,dy=(r-down*dist)/R,dz=ahead*dist/R;
    const x=e[0]*dx+n[0]*dy+v[0]*dz,y=n[1]*dy+v[1]*dz,z=e[2]*dx+n[2]*dy+v[2]*dz;
    const lon=Math.atan2(x,z)/RAD,lat=Math.asin(clamp(y,-1,1))/RAD;
    // Ease in only the terrain a screen pixel can resolve. Relight
    // one common albedo map across both sides of the crop boundary.
    const cells=sampleWidth?dist/(sampleWidth*f):0;
    const weight=layer&&cells<4?moonInsetPixel(layer,shade,S,lat,lon,x,y,z,pixel,
      max(1,cells*.72))*(1-smooth((cells-1)/3)):0;
    const local=nac?nacPixel(nac,S,R*dx,R*dz,stereo)*(1-smooth((dist/(nac.a.step*f)-1)/4)):0;
    const grit=.953+.094*walkSeed(floor(lon*920),floor(lat*920));
    const index=path?orbitalLightIndex(path,x,y,z):0;
    if(weight===1&&!landing){
      for(let m=0;m<3;m++)image[k+m]=(pixel[0]*grit+1-m)*(path?path.lut[index+m]/255:1);
      image[k+3]=255;
      continue;
    }
    let light=pixel[2];
    if(weight<1&&local<1){
      const gx=height(lat,lon+step)-height(lat,lon-step);
      const gz=height(lat-step,lon)-height(lat+step,lon);
      const ct=max(.055,sqrt(max(0,1-y*y)));
      const slope=(gx*(z*S[0]-x*S[2])/(ct*ct)+gz*((x*S[0]+z*S[2])*y/ct-ct*S[1]))/3790;
      light=clamp(.18+sqrt(max(0,S[0]*x+S[1]*y+S[2]*z-slope))-.62*slope,.16,1.42);
      if(weight&&landing)light=lerp(light,pixel[2],weight);
    }
    if(local)light=lerp(light,stereo[0],local);
    const tx=(lon+180)*mw/360-.5,ty=clamp((90-lat)*mh/180-.5,0,mh-1);
    const ix=floor(tx),iy=floor(ty),sx=tx-ix,sy=ty-iy;
    const l=4*((ix&(mw-1))+mw*iy),r0=4*(((ix+1)&(mw-1))+mw*iy);
    const row=iy===mh-1?0:4*mw;
    for(let m=0;m<3;m++){
      const tone=color?lerp(lerp(color[l+m],color[r0+m],sx),lerp(color[l+row+m],color[r0+row+m],sx),sy):160-m*8;
      const level=10+(102+tone*.52)*light*grit;
      image[k+m]=(weight&&!landing?lerp(level,pixel[0]*grit+1-m,weight):level)*(path?path.lut[index+m]/255:1);
    }
    image[k+3]=255;
  }
  return image;
}
function moonAirLayer(s,c,sky,world){
  const height=s.flight?.height||0;
  const mix=s.planet?smooth((height-fieldBlend)/(fieldOrbit-fieldBlend)):
    smooth((height-moonHandoff*.53)/(moonHandoff*.47));
  if(!mix)return 0;
  if(s.flight?.lunarLens)c=moonOrbitCamera(s,c);
  const hardware=walkDevice&&walkDevice(s,c,true);
  world.hidden=!hardware;
  if(hardware){
    if(mix<1)sky.drawImage(world,0,0,W,H);
  }else{
    const cv=s.airCanvas??=document.createElement('canvas');
    const photo=s.info==='photo',scale=min(1,(moonInMotion(s)?492:1280)/max(W,H));
    const w=photo?world.width:round(W*scale),h=photo?world.height:round(H*scale);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const ctx=cv.getContext('2d'),image=ctx.createImageData(w,h);
    image.data.set(s.planet?orbitPixels(s,c,w,h):moonAirPixels(s,c,w,h));
    if(c.satellite)drawSoftwarePhobos(image.data,c,w,h);
    ctx.putImageData(image,0,0);
    sky.drawImage(cv,0,0,W,H);
  }
  return mix;
}

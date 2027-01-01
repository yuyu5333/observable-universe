'use strict';
function walkGrain(){
  const rand=rng(20270101),n=256;
  const h=new Float32Array(n*n),data=new Uint8Array(n*n*4);
  const off=(i,j)=>(i&255)+((j&255)<<8);
  for(let i=0;i<h.length;i++)h[i]=rand()*.45;
  for(let k=0;k<3200;k++){
    const x=rand()*n,z=rand()*n,r=.48+rand()**4*5.6;
    const sign=rand()<.44?-1:1;
    for(let j=floor(z-r);j<=z+r;j++)for(let i=floor(x-r);i<=x+r;i++){
      const d=((x-i)**2+(z-j)**2)/(r*r);
      if(d<1)h[off(i,j)]+=sign*(.35+.10*r)*(1-d);
    }
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=off(i,j),k=4*p;
    data[k]=clamp(128+(h[off(i-1,j)]-h[off(i+1,j)])*112,0,255);
    data[k+1]=clamp(128+(h[off(i,j-1)]-h[off(i,j+1)])*112,0,255);
    data[k+2]=clamp(103+h[p]*117,0,255);
    data[k+3]=rand()*255;
  }
  return data;
}
function walkShadows(s){
  const sun=moonGroundVector(s,s.sun);
  const side=norm(cross([0,1,0],sun)),up=cross(sun,side);
  const p=walkCenter(s),x=round(p.x/24)*24,z=round(p.z/24)*24;
  return {sun,side,up,center:[x,walkFloor(s.mesh,x,z),z]};
}
function walkGeometry(s){
  if(s.art?.mesh===s.mesh)return s.art;
  return s.art={mesh:s.mesh,parts:s.wild?new Float32Array():walkHardware(s,false),
    rocks:s.wild?new Float32Array():walkRocks(s)};
}
function makeWalkLight(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const common=`
    uniform vec3 sun,shadowCenter,lightX,lightY;
    vec3 shadowPoint(vec3 p){
      vec3 v=p-shadowCenter;
      return vec3(dot(v,lightX)/38.,dot(v,lightY)/38.,-dot(v,sun)/112.);
    }`;
  // The color and depth passes use the same pose. Leave static objects
  // at attribute 4's default value of zero.
  const rig=`
    layout(location=4) in float bone;
    uniform mat3 bodyBasis,spinBasis[12];
    uniform vec3 pivots[13];
    vec3 posed(vec3 v,bool point){
      if(bone<.5)return v;
      mat3 m=bone>1.5?spinBasis[int(bone)-2]:bodyBasis;
      return m*v+(point?pivots[int(bone)-1]:vec3(0.));
    }`;
  const vert=`#version 300 es
    precision highp float;
    `+rig+`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec2 uv;
    layout(location=3) in vec4 paint;
    uniform vec3 eye,right,up,forward;
    uniform vec2 lens;
    out vec3 world,face;
    out vec4 mat;
    out vec2 st;
    void main(){
      world=posed(position,true);
      // Lower the local stones into the ground before changing tiles.
      if(paint.w==7.&&uv.x>0.)world.y-=uv.x*smoothstep(28.,39.,length(position.xz-eye.xz));
      vec3 delta=world-eye;
      float z=dot(delta,forward);
      gl_Position=vec4(lens*vec2(dot(delta,right),dot(delta,up)),z*1.00000036-.086,z);
      face=posed(normal,false);
      mat=paint;
      st=uv;
    }`;
  const frag=`#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 world,face;
    in vec2 st;
    in vec4 mat;
    uniform vec3 eye;
    uniform sampler2D grain;
    uniform sampler2DShadow shadow;
    uniform vec3 exposure;
    uniform vec4 roverBase;
    out vec4 color;
    `+common+`
    float direct(vec3 n){
      vec3 p=shadowPoint(world+n*.024);
      float edge=max(abs(p.x),abs(p.y));
      if(edge>1.||abs(p.z)>1.)return 1.;
      p=p*.5+.5;
      p.z-=.000044;
      float q=texture(shadow,p)*.4;
      for(int j=0;j<4;j++){
        vec2 off=vec2(j<2?-.53:.53,j%2==0?-.53:.53);
        q+=.15*texture(shadow,p+vec3(off/vec2(textureSize(shadow,0)),0.));
      }
      return mix(q,1.,smoothstep(.77,.99,edge));
    }
    float contact(vec2 p){
      vec2 axis=roverBase.zw;
      vec2 d=p-roverBase.xy;
      if(dot(axis,axis)<.5||max(abs(d.x),abs(d.y))>1.3)return 1.;
      float side=abs(dot(d,axis)),row=abs(dot(d,vec2(-axis.y,axis.x)));
      float dx=max(0.,abs(side-.62)-.05),dz=min(row,abs(row-.604));
      float edge=max(0.,1.-126.*dx*dx-49.*dz*dz);
      return 1.-.92*edge*edge;
    }
    vec3 soil(vec3 n,vec3 view,float shadowing){
      vec2 p=world.xz;
      mat2 spin=mat2(.8,-.6,.6,.8);
      vec4 fine=texture(grain,p*1.86);
      vec4 sand=texture(grain,spin*p*.36);
      vec4 dust=texture(grain,p*.083);
      vec4 bed=texture(grain,spin*p*.0162);
      vec4 broad=texture(grain,p*.0028);
      vec2 noise=(fine.xy-.5)*.63+(sand.xy-.5)*.55+(dust.xy-.5)*.32+(bed.xy-.5)*.17;
      vec3 m=normalize(n+vec3(noise.x,0.,noise.y));
      float grainLight=dot(vec4(fine.z,sand.z,dust.z,bed.z)-.5,vec4(.44,.34,.24,.155));
      float albedo=clamp(1.+grainLight+(broad.z-.5)*.26,.42,1.48);
      float incidence=max(0.,dot(m,sun));
      float grazing=max(.045,dot(m,view));
      float light=incidence/(.65+incidence+.43*grazing);
      float back=pow(max(0.,dot(view,sun)),15.);
      float crater=clamp(.65+1.6*incidence,0.,1.);
      float cover=1.-.73*exp(-dot(p,p)*.42);
      vec3 ambient=vec3(.105,.114,.132)*(.44+.56*crater)*cover;
      vec3 soilColor=ambient+vec3(.99,.945,.89)*sqrt(light)*shadowing*(1.+.36*back);
      return soilColor*albedo*contact(p);
    }
    void main(){
      vec3 n=normalize(face),view=normalize(eye-world);
      float type=mat.w;
      float sunlit=direct(n);
      if(type<-.5||abs(type-8.)<.5){
        vec3 ground=soil(n,view,sunlit);
        if(type>0.){
          // Compact the same regolith as the surrounding terrain.
          // Let grit break up the sides and soften marks at a distance.
          float grainy=texture(grain,world.xz*1.21).z;
          float lip=smoothstep(.53,1.1,abs(st.y)+.28*(grainy-.5));
          float fade=1.-smoothstep(.54,1.06,abs(st.x)+.49*(grainy-.5));
          float width=max(fwidth(st.y),fwidth(st.x));
          float amount=fade*(1.-lip)*(1.-.71*smoothstep(.67,3.2,width));
          ground*=1.+amount*(mat.r>.5?.27:-.38);
        }
        color=vec4(exposure*ground,1.);
        return;
      }
      vec3 base=mat.rgb;
      float spec=.16;
      float rough=24.;
      // Choose the least foreshortened plane on a panel. A fixed oblique
      // projection made near-diagonal facets smear into long streaks.
      vec3 faceWeight=abs(n);
      vec2 uv=faceWeight.y>max(faceWeight.x,faceWeight.z)?world.xz:
        faceWeight.x>faceWeight.z?world.zy:world.xy;
      vec4 small=texture(grain,uv*1.38);
      vec4 medium=texture(grain,mat2(.8,.6,-.6,.8)*uv*.324);
      vec3 indirect=vec3(0.);
      if(type>12.5){
        // The open wheel rim surrounds a narrow woven tread. Filter the
        // weave away as soon as a cell is smaller than a screen pixel.
        vec2 thread=(st.x*32.+vec2(1.,-1.)*st.y*5.)*6.283185;
        vec2 mesh=cos(thread)*(1.-smoothstep(vec2(1.),vec2(3.1),fwidth(thread)));
        base*=.93+.14*(mesh.x+mesh.y);
        spec=.18;rough=36.;
      }else if(type>11.5){
        // The moving vehicle carries its own insulation coordinates.
        // Fold lines belong to a face, including on the sides of the bus.
        vec2 p=st*vec2(37.,29.);
        float scale=1.-smoothstep(.62,3.1,length(fwidth(p)));
        float a=sin(p.x+.41*p.y+1.24*sin(.61*p.y-.34*p.x));
        float b=sin(p.y-.37*p.x+1.45*sin(.79*p.x+.17*p.y));
        float folds=scale*(.68*a+.32*b);
        float glint=scale*pow(max(0.,1.-abs(a)),4.);
        vec3 reflected=reflect(-view,n);
        float facing=clamp(abs(dot(view,n)),0.,1.);
        float edge=pow(1.-facing,2.);
        float horizon=smoothstep(-.17,.19,-reflected.y+folds*.084);
        base*=1.+.059*folds;
        indirect=base*(.067+.131*horizon+.111*edge+.062*glint);
        spec=.48+.27*folds;rough=21.+13.*folds;
      }else if(type>1.5&&type<2.5){
        // Crinkled multilayer insulation, with broader creases over foil.
        vec3 wrinkle=vec3(small.x+medium.y,small.y+medium.x,small.z+medium.z)-1.;
        vec3 crinkle=texture(grain,uv*.072+vec2(.39,.15)).xyz-.5;
        n=normalize(n+wrinkle*.76+crinkle*.31);
        base*=clamp(.96+(medium.z-.5)*1.18+(small.z-.5)*.66,.49,1.34);
        vec3 r=reflect(-view,n);
        float floorLight=smoothstep(.12,.72,.42-r.y);
        indirect=base*(.032+floorLight*.22)+vec3(.025,.022,.015)*floorLight;
        spec=1.17;rough=16.;
      }else if(type>2.5&&type<3.5){
        vec2 cell=st*vec2(9.,6.);
        vec2 edge=abs(fract(cell)-.5);
        vec2 line=smoothstep(vec2(.466)-fwidth(cell)*.5,vec2(.49)+fwidth(cell)*.5,edge);
        float bus=max(line.x,line.y);
        base=mix(base*(.85+.18*sin(dot(floor(cell),vec2(8.4,-4.2)))),vec3(.46,.54,.68),bus*.82);
        base+=vec3(.017,.044,.14)*pow(1.-min(1.,abs(dot(view,n))),1.5);
        spec=.63;rough=70.;
      }else if(type>5.5&&type<6.5){
        base=mix(base,vec3(.3,.51,.69),pow(1.-min(1.,abs(dot(view,n))),1.7));
        indirect=vec3(.15,.173,.221)*smoothstep(-.05,.2,-reflect(-view,n).y);
        spec=.85;rough=91.;
      }else if(type>6.5&&type<7.5){
        base*=.81+.66*(small.z-.5)+.37*(medium.z-.5);
        n=normalize(n+(small.xyz-.5)*.46);
        spec=.036;rough=9.;
      }else if(type>8.5&&type<9.5){
        // The visor reflects a dark sky and sunlit soil across its curved face.
        vec3 r=reflect(-view,n);
        float horizon=smoothstep(-.035,.022,r.y);
        vec3 soil=vec3(.80,.49,.17)*(.84+.16*dot(r,sun));
        vec3 sky=vec3(.07,.042,.028)+vec3(.18,.10,.045)*pow(1.-abs(r.y),5.);
        vec3 lens=mix(soil,sky,horizon);
        lens+=vec3(.53,.35,.14)*pow(1.-abs(dot(view,n)),2.);
        lens+=vec3(1.,.92,.6)*pow(max(0.,dot(r,sun)),125.);
        color=vec4(lens*exposure,1.);return;
      }else if(type>10.5){
        // The facets stand in for the cube corners of the ranging array.
        float variation=fract(sin(dot(floor(world.xz*22.),vec2(17.,31.)))*2468.1);
        float rim=pow(abs(dot(view,n)),4.);
        color=vec4(exposure*(vec3(.19,.26,.32)+vec3(.56,.61,.65)*(.29+variation*.39+rim*.32)),1.);
        return;
      }else if(type>9.5){
        n=normalize(n+(small.xyz-.5)*.135);
        base*=.94+.25*(medium.z-.51)+.13*(small.z-.51);
        spec=.046;rough=5.;
      }else if(type>7.5){spec=0.;}
      float lit=max(0.,dot(n,sun)),bounce=.236+.14*max(0.,-n.y);
      if(type>6.5&&type<8.5)bounce=.12;
      float shine=spec*pow(max(0.,dot(normalize(view+sun),n)),rough)*sunlit;
      float soft=type>2.5&&type<3.5?.48:type>9.5&&type<10.5?.34:bounce;
      vec3 rgb=base*(vec3(.9,.95,1.09)*soft+vec3(1.08,1.01,.91)*sqrt(lit)*sunlit);
      rgb+=shine*mix(vec3(1.,.97,.82),base,.42)+indirect;
      if((type>1.5&&type<2.5)||(type>11.5&&type<12.5)){
        // Roll the brightest folds into the display range together.
        // Clipping the red and green channels separately bleaches the gold.
        float peak=max(rgb.r,max(rgb.g,rgb.b));
        float excess=max(0.,peak-.7);
        if(excess>0.)rgb*=(.7+.34*excess/(.34+excess))/peak;
      }
      if(type<6.5||type>11.5){
        float twilight=1.-smoothstep(.08,.84,exposure.g);
        float edge=pow(1.-min(1.,abs(dot(view,n))),2.);
        rgb+=twilight*(base*(.143+.29*edge)+.085*edge);
      }
      color=vec4(rgb*exposure,1.);
    }`;
  const depthVert=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    `+common+rig+`
    void main(){gl_Position=vec4(shadowPoint(posed(position,true)),1.);}`;
  const depthFrag=`#version 300 es
    precision highp float;
    void main(){}`;
  function program(vertex,fragment,names){
    const p=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const ids={p};
    for(const name of ['sun','lightX','lightY','shadowCenter',...names])ids[name]=gl.getUniformLocation(p,name);
    return ids;
  }
  const vehicle=['bodyBasis','spinBasis[0]','pivots[0]'];
  const main=program(vert,frag,['eye','right','up','forward','lens','shadow','grain','exposure','roverBase',...vehicle]);
  const depth=program(depthVert,depthFrag,vehicle);
  const res=min(gl.getParameter(gl.MAX_TEXTURE_SIZE),2048);
  const texture=gl.TEXTURE_2D;
  const map=gl.createTexture();
  gl.bindTexture(texture,map);
  gl.texImage2D(texture,0,gl.DEPTH_COMPONENT24,res,res,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const [p,v] of [[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(texture,p,v);
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,texture,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer incomplete');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const pattern=gl.createTexture();
  gl.bindTexture(texture,pattern);
  gl.texImage2D(texture,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,walkGrain());
  gl.generateMipmap(texture);
  gl.texParameteri(texture,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  function buffer(terrain=false){
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=terrain&&gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    let stride=0,vertices=0,links,stream,meshKey,written=0;
    for(const [i,n] of (terrain?[3,3]:[3,3,2,4]).entries()){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,terrain?24:48,stride);stride+=n*4;
    }
    if(terrain)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    return {
      set(v,f,bones){
        gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
        gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
        if(terrain)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,f,gl.STATIC_DRAW);
        if(bones){
          links??=gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER,links);
          gl.bufferData(gl.ARRAY_BUFFER,bones,gl.STATIC_DRAW);
          gl.enableVertexAttribArray(4);
          gl.vertexAttribPointer(4,1,gl.UNSIGNED_BYTE,false,0,0);
        }else if(links)gl.disableVertexAttribArray(4);
        vertices=terrain?f.length:v.length/12;
      },
      streamTreads(tape){
        if(!tape){vertices=0;return}
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
        if(stream!==tape.buffer){
          stream=tape.buffer;
          gl.bufferData(gl.ARRAY_BUFFER,stream.byteLength,gl.DYNAMIC_DRAW);
          written=0;
        }
        if(meshKey!==tape.mesh){meshKey=tape.mesh;written=0}
        yutuRanges(written,tape.count,(a,b)=>{
          const i=a*yutuStampFloats;
          gl.bufferSubData(gl.ARRAY_BUFFER,4*i,tape.data.subarray(i,b*yutuStampFloats));
        });
        written=tape.count;vertices=tape.data.length/12;
      },
      updateOuter(mesh){
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER,mesh.outer*4,mesh.verts.subarray(mesh.outer));
      },
      paint(limit){
        if(!vertices)return;
        gl.bindVertexArray(vao);
        if(terrain){
          gl.vertexAttrib4f(3,0,0,0,-1);
          gl.drawElements(gl.TRIANGLES,vertices,gl.UNSIGNED_INT,0);
        }else gl.drawArrays(gl.TRIANGLES,0,limit??vertices);
      }
    };
  }
  const soil=buffer(true),rock=buffer(),lander=buffer(),tracks=buffer(),suit=buffer();
  const rover=buffer(),boots=buffer(),stones=buffer();
  const treads=buffer();
  let pose,patch,visitor,prints;
  let mesh,shadowKey,version,revision,currentRover;
  let fly;
  return function paint(s,c,high=false){
    if(gl.isContextLost())return false;
    if(high){
      if(!fly){
        try{fly=makeMoonAir(gl,program,pattern)}
        catch(error){console.warn('Using software lunar flight',error);fly=()=>false}
      }
      return fly(s,c);
    }
    if(mesh!==s.mesh){
      const a=walkGeometry(s);
      if(a.mesh.outer&&mesh?.faces===a.mesh.faces)soil.updateOuter(a.mesh);
      else{
        soil.set(a.mesh.verts,a.mesh.faces);lander.set(a.parts);
        version=null;revision=null;
      }
      rock.set(a.rocks);
      mesh=s.mesh;shadowKey=null;
    }
    let transforms;
    if(!s.wild&&s.rover){
      const model=yutuModel(s.rover);
      if(currentRover!==model){rover.set(model.src,null,model.bones);currentRover=model}
      transforms=yutuTransforms(s);revision=s.rover.revision;
    }else if(!s.wild&&walkHasRover(s)&&revision==null){
      rover.set(walkVehicle(s));currentRover=null;revision=0;
    }
    if(version!==s.printVersion){
      const next=walkTracks(s);
      if(next!==prints){tracks.set(next);prints=next}
      treads.streamTreads(yutuTreads(s));version=s.printVersion;
    }
    const next=walkRockField(s);
    if(next!==patch){patch=next;stones.set(next);shadowKey=null}
    const {sun,up,side,center}=walkShadows(s);
    const key=[s.light,...sun,...center,s.x,s.z,!!s.flight,walkRemote(s),walkRemote(s)?s.bootView.yaw:s.yaw,s.air,s.pace,revision].join(',');
    function prepare(u){
      gl.useProgram(u.p);
      gl.uniform3fv(u.sun,sun);gl.uniform3fv(u.lightX,side);
      gl.uniform3fv(u.lightY,up);gl.uniform3fv(u.shadowCenter,center);
      if(transforms){
        gl.uniformMatrix3fv(u.bodyBasis,false,transforms.body);
        gl.uniformMatrix3fv(u['spinBasis[0]'],false,transforms.spin);
        gl.uniform3fv(u['pivots[0]'],transforms.offsets);
      }
    }
    if(key!==shadowKey){
      if(!s.flight){
        const body=walkSuit(s);
        if(body!==visitor){suit.set(body);visitor=body}
      }
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(texture,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,res,res);
      gl.clear(gl.DEPTH_BUFFER_BIT);prepare(depth);
      gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.33,1.9);
      soil.paint();rock.paint();stones.paint();lander.paint();
      if(!s.flight)suit.paint();
      if(!s.wild&&walkHasRover(s))rover.paint();
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);shadowKey=key;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    prepare(main);
    for(const k of ['eye','right','up','forward'])gl.uniform3fv(main[k],c[k]);
    gl.uniform2f(main.lens,2*c.focal/c.w,2*c.focal/c.h);
    gl.uniform3fv(main.exposure,eclipseExposure(s.skyPose).ground);
    const base=yutuFootprint(s);
    if(base)gl.uniform4fv(main.roverBase,base);
    else gl.uniform4f(main.roverBase,0,0,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(texture,pattern);gl.uniform1i(main.grain,0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(texture,map);gl.uniform1i(main.shadow,1);
    soil.paint();rock.paint();stones.paint();lander.paint();tracks.paint();treads.paint();
    if(!s.wild&&walkHasRover(s)&&!s.portrait)rover.paint(s.driving&&!s.follow?s.rover.model.mast/12:undefined);
    if(walkRemote(s))suit.paint();
    if(c.gear){
      const next=walkBoots(s);
      if(next!==pose){pose=next;boots.set(pose)}
      boots.paint();
    }
    return true;
  };
}

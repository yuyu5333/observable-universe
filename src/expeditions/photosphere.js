'use strict';
// Artist's view of a red dwarf, evaluated on a sphere in stellar radii.
// Surface detail stays in the star's frame during the flyby. The hash
// texture stores adjacent slices of a periodic 3D value noise field.
const dwarfFragment=`
precision highp float;
uniform vec3 eye,back,right,up;
uniform vec4 windowPx;
uniform float focal,phase,blur;
uniform sampler2D cells;
float noise3(vec3 p){
  vec3 i=floor(p),a=fract(p);
  a=a*a*(3.0-2.0*a);
  vec2 uv=i.xy+a.xy+i.z*vec2(41.,29.);
  vec2 value=texture2D(cells,(uv+.5)/256.).rg;
  return mix(value.x,value.y,a.z);
}
float plumes(vec3 p){
  return .54*noise3(p)+.26*noise3(p*2.05+3.)+.13*noise3(p*4.12)+.07*noise3(p*8.15);
}
vec3 surface(vec3 n,float mu){
  vec3 p=n*6.;
  p+=.54*(vec3(noise3(p),noise3(p+5.),noise3(p-4.))-.5);
  float belt=noise3(p*.8);
  float pulse=phase*.072;
  vec3 twist=p*3.6;
  twist+=.95*vec3(noise3(twist*.54+pulse),noise3(twist*.63-5.),noise3(twist*.62+2.));
  float body=plumes(twist+vec3(pulse,0.,-pulse));
  float grain=noise3(twist*4.+pulse*.55);
  float fine=noise3(twist*9.-pulse);
  float freckles=noise3(p*1.8);
  float spot=smoothstep(.68,.87,.61*belt+.39*freckles+.088*(body-.5));
  float light=.37+.4*body+.155*grain+.14*fine+.17*(belt-.5);
  light=(light-.5)*1.63+.5;
  light*=.53+.47*pow(mu,.52);
  light*=1.-.86*spot;
  vec3 c=mix(vec3(.19,.023,.021),vec3(.88,.136,.03),smoothstep(.03,.48,light));
  c=mix(c,vec3(1.,.56,.184),smoothstep(.33,.88,light));
  c=mix(c,vec3(1.,.94,.67),smoothstep(.74,1.24,light));
  c+=vec3(.17,.07,.035)*smoothstep(.53,.81,body+.12*fine);
  return c;
}
void main(){
  vec2 st=windowPx.xy+gl_FragCoord.xy*windowPx.zw;
  vec3 d=normalize(st.x*right+st.y*up-focal*back);
  float along=-dot(eye,d);
  if(along<0.){gl_FragColor=vec4(0.);return;}
  vec3 nearPoint=eye+along*d;
  float r=length(nearPoint),h=max(0.,r-1.);
  if(h>4.8){gl_FragColor=vec4(0.);return;}
  float fog=exp(-h*2.8)*.22+exp(-h*1.45)*.095;
  vec3 c=vec3(1.,.31,.112)*fog;
  if(r<2.05){
    vec3 direction=nearPoint/max(.001,r);
    float waves=plumes(direction*19.+vec3(phase*.12-h*3.));
    float rays=noise3(direction*83.+h*1.4);
    float h2=max(0.,h-.019*(waves-.34));
    float fire=exp(-h2*(17.+12.*rays))*(.46+.6*waves);
    float corona=pow(.22*waves+.78*rays,3.)*exp(-h2*9.)*.86;
    c+=vec3(1.,.26,.059)*(fire+corona)+vec3(1.,.55,.25)*.48*exp(-h2*145.);
    float edge=1.-smoothstep(1.-blur,1.+blur,r);
    if(edge>0.){
      float mu=sqrt(max(0.,1.-r*r));
      vec3 n=normalize(nearPoint-d*mu);
      c=mix(c,surface(n,mu)+vec3(.38,.12,.047)*exp(-mu*14.),edge);
    }
  }
  gl_FragColor=vec4(c,1.);
}`;
function createDwarfRenderer(gl){
  const vs='attribute vec2 screen;void main(){gl_Position=vec4(screen,0.,1.);}';
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,dwarfFragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(program,'screen');
  const u={};
  for(const k of ['eye','back','right','up','focal','windowPx','phase','blur','cells'])u[k]=gl.getUniformLocation(program,k);
  const cells=gl.createTexture(),data=new Uint8Array(256*256*4),random=rng(141592);
  for(let i=0;i<data.length;i+=4)data[i]=floor(random()*256);
  for(let i=0;i<65536;i++){
    const x=(i+41)&255,y=((i>>8)+29)&255;
    data[4*i+1]=data[4*(y*256+x)];
  }
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,cells);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  return (c,p,r)=>{
    const reach=r*6.4;
    const x=max(0,p.x-reach),y=max(0,p.y-reach);
    const w=min(W,p.x+reach)-x,h=min(H,p.y+reach)-y;
    if(w<1||h<1)return;
    const density=min(DPR,(visitInMotion()?1320:2160)/max(w,h));
    const dx=min(gl.drawingBufferWidth,max(1,round(w*density)));
    const dy=min(gl.drawingBufferHeight,max(1,round(h*density)));
    gl.viewport(0,0,dx,dy);
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,cells);
    gl.uniform1i(u.cells,0);
    for(const dir of ['back','right','up'])gl.uniform3fv(u[dir],c[dir]);
    gl.uniform3fv(u.eye,mul(c.eye,1/bMetric.star));
    gl.uniform1f(u.focal,c.focal);
    gl.uniform1f(u.phase,c.t-23);
    gl.uniform1f(u.blur,.7/max(1,r*density));
    gl.uniform4f(u.windowPx,x-c.cx,c.cy-y-h,w/dx,h/dy);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(a);gl.bindTexture(gl.TEXTURE_2D,null);
    pen.globalCompositeOperation='lighter';
    pen.drawImage(gl.canvas,0,gl.drawingBufferHeight-dy,dx,dy,x,y,w,h);
  };
}
function paintDwarf(c,p,r){
  pen.save();
  pen.globalAlpha*=smooth((r-.5)/2);
  if(gpu.gl&&!gpu.gl.isContextLost()&&gpu.dwarf!==false)try{
    if(!gpu.dwarf||gpu.dwarf.host!==gpu.program){
      gpu.dwarf=createDwarfRenderer(gpu.gl);
      gpu.dwarf.host=gpu.program;
    }
    gpu.dwarf(c,p,r);
  }catch{gpu.dwarf=false}
  const software=!gpu.gl||!gpu.dwarf||gpu.gl.isContextLost();
  if(software){
    drawExostar(pen,multipleStars['alpha-centauri'].seed+2,1.86,p.x,p.y,r,c);
  }
  if(r>31)stellarArcs(c,r,software?p:null);
  pen.restore();
}
// Arcs follow surface anchors in three dimensions. The stellar sphere
// hides the foot of a loop when it passes behind the limb.
function stellarArcs(c,r,disk){
  const eye=mul(c.eye,1/bMetric.star),rngUnit=rng(773);
  const opacity=pen.globalAlpha*smooth((r-31)/56);
  pen.globalCompositeOperation='lighter';
  pen.lineCap='round';
  for(const [lat,lon,span,height,turn] of [
    [23,-33,.148,.153,-.22],[-32,100,.177,.145,.69],[66,64,.18,.146,-.4],
    [-6,133,.105,.121,-1.25],[-50,-9,.115,.094,.56],[37,21,.085,.069,-.42],
    [-19,38,.079,.047,.9],[15,4,.063,.04,.24],[48,175,.152,.13,1.02]
  ]){
    const frame=moonFrame(lat,lon);
    const axis=add(mul(frame.e,cos(turn)),frame.s,sin(turn));
    const ortho=cross(frame.n,axis);
    const flicker=.72+.24*sin(c.t*2.44+lon);
    for(let j=0;j<12;j++){
      const length=span*(.72+.38*rngUnit()),lift=height*(.69+.34*rngUnit());
      const twist=rngUnit()*TAU+.29*c.t;
      const strength=opacity*(.18+.22*rngUnit())*flicker;
      let running=false;
      pen.beginPath();
      for(let i=0;i<=36;i++){
        const t=i*PI/36,s=sin(t),b=cos(t);
        const rise=1+lift*s*(.98+.1*sin(t*2+twist)+.06*sin(c.t*3.2+lon));
        const across=length*(b+.03*s*sin(t*9+twist));
        const depth=.098*span*cos(t*5+twist);
        const x=frame.n[0]*rise+axis[0]*across+ortho[0]*depth;
        const y=frame.n[1]*rise+axis[1]*across+ortho[1]*depth;
        const z=frame.n[2]*rise+axis[2]*across+ortho[2]*depth;
        const u=x-eye[0],v=y-eye[1],w=z-eye[2];
        let px,py;
        if(disk){
          // The software star sprite has an orthographic lens.
          const tx=x*c.right[0]+y*c.right[1]+z*c.right[2];
          const ty=x*c.up[0]+y*c.up[1]+z*c.up[2];
          if(tx*tx+ty*ty<1&&x*c.back[0]+y*c.back[1]+z*c.back[2]<0){running=false;continue}
          px=disk.x+tx*r;py=disk.y-ty*r;
        }else{
          const along=x*u+y*v+z*w;
          if(along>0&&(x*x+y*y+z*z-1)*(u*u+v*v+w*w)<along*along){running=false;continue}
          const k=-c.focal/(u*c.back[0]+v*c.back[1]+w*c.back[2]);
          px=c.cx+k*(u*c.right[0]+v*c.right[1]+w*c.right[2]);
          py=c.cy-k*(u*c.up[0]+v*c.up[1]+w*c.up[2]);
        }
        if(running)pen.lineTo(px,py);
        else{pen.moveTo(px,py);running=true}
      }
      pen.strokeStyle='#ff6219';pen.lineWidth=max(1.3,.021*r);
      pen.globalAlpha=.13*strength;pen.stroke();
      pen.lineWidth=max(.54,r*.004);pen.globalAlpha=strength;pen.stroke();
    }
  }
}

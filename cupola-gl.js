'use strict';
// Render the view in the station frame. Surface and cloud shells have
// different ray intercepts. Only the position and light geometry are
// time-dependent estimates. Color, scattering and exposure are stylized.
function makeCupolaGPU(panes,changed){
  const fragment=`#version 300 es
    precision highp float;
    in vec2 point;
    out vec4 finalColor;
    uniform sampler2D daylight,lamps,weather,sidePane,centerPane,localLights;
    uniform float west;
    uniform highp sampler3D grain;
    uniform vec3 east,north,front,sun,right,up,forward,eye,inertialX;
    uniform vec2 plane;
    uniform float heightKm,horizon,solarLight,solarHeight,solarRadius,stars;
    const float PI=3.14159265359;
    const float R=6371.;
    float saturate(float a){return clamp(a,0.,1.);}
    float square(float x){return x*x;}
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    // Use fixed inertial directions so stars slide past the frame.
    float starlight(vec3 d){
      float az=atan(dot(d,cross(inertialX,north)),dot(d,inertialX));
      vec2 p=vec2(az,asin(clamp(dot(d,north),-1.,1.)))*(552./(2.*PI));
      vec2 cell=floor(p),offset=vec2(hash(cell),hash(cell+17.));
      float mag=hash(cell.yx+88.31);
      vec2 r=fract(p)-.17-.66*offset;
      float spot=exp(-dot(r,r)*170.);
      return (spot+.04*exp(-dot(r,r)*23.))*pow(mag,13.);
    }
    vec3 geo(vec3 p){return vec3(dot(p,front),dot(p,east),dot(p,north));}
    vec2 coord(vec3 p){
      float lon=abs(p.x)+abs(p.y)>.0000001?atan(p.y,p.x):0.;
      return vec2(lon/(2.*PI),.5-asin(clamp(p.z,-1.,1.))/PI);
    }
    vec2 wrap(vec2 d){return vec2(d.x-round(d.x),d.y);}
    float noise3(vec3 p){return texture(grain,p).r-.5;}
    float ridges(vec3 p){
      float a=noise3(p*2.7);
      vec3 q=p*6.9+vec3(1.8,.86,.32)*a*.028;
      float b=noise3(q);
      float c=noise3(q*2.32+.024*b);
      float d=noise3(q*5.1+.035*c);
      float e=noise3(p*88.);
      return a*.61+b*.48+c*.38+d*.30+e*.21;
    }
    // Ray travel to the near root of a sphere around Earth.
    vec3 intercept(vec3 d,float radius){
      float D=R+heightKm;
      float s=sqrt(max(0.,radius*radius-(1.-d.y*d.y)*D*D));
      return normalize(vec3(0.,D,0.)-d*(d.y*D+s));
    }
    vec3 ground(vec3 d,float h,float facing){
      vec3 n=intercept(d,R),cn=intercept(d,R+7.);
      float altitude=dot(cn,sun);
      vec3 p=geo(n),q=geo(cn);
      vec2 uv=coord(p)+vec2(.5,0.);
      vec2 dx=wrap(dFdx(uv)),dy=wrap(dFdy(uv));
      vec3 land=textureGrad(daylight,uv,dx,dy).rgb;
      vec2 clouds=coord(q)*vec2(1.,720./721.)+vec2(.5/1440.,.5/721.);
      vec2 a=wrap(dFdx(clouds)),b=wrap(dFdy(clouds));
      float base=textureGrad(weather,clouds,a,b).r;
      float thick=textureGrad(weather,clouds,a*4.,b*4.).r;
      float detail=ridges(q);
      float feature=detail*smoothstep(.03,.36,base);
      float cover=saturate(base+.36*(base-thick)+feature*min(.79,3.8*base*(1.-base)));
      float rim=exp(min(0.,h)*9.2);
      float twilight=smoothstep(-.22,.085,altitude);
      float dawn=smoothstep(-.07,.09,altitude);
      float terrain=noise3(p*34.)+noise3(p*92.)*.65;
      vec3 rock=vec3(.009,.023,.057)+land*vec3(.14,.22,.34)*(.95+terrain*.14);
      float city=textureGrad(lamps,uv,dx*.7,dy*.7).r;
      float pool=textureGrad(lamps,uv,dx*5.,dy*5.).r;
      if(west>-1.){
        vec2 scale=vec2(15.,11.25);
        vec2 at=vec2(fract(uv.x-.5-west),uv.y-39./180.)*scale;
        vec2 edge=min(at,1.-at);
        float blend=smoothstep(.005,.115,min(edge.x,edge.y));
        // Match the derivatives to the local field, including where the
        // global map wraps. The overlay fades out into the global mosaic.
        float local=textureGrad(localLights,at,dx*scale,dy*scale).r;
        float blur=textureGrad(localLights,at,dx*scale*8.,dy*scale*8.).r;
        city=mix(city,local,blend);
        pool=mix(pool,blur,blend);
      }
      // Fine sparkle is an illustration, confined to mapped light.
      float sparkle=saturate(.45+noise3(p*68.)+.68*noise3(p*129.)+.49*noise3(p*268.));
      vec3 lights=vec3(1.59,.94,.42)*pow(max(0.,city-.014),.82)*(.53+1.85*sparkle*sparkle);
      lights+=vec3(.75,.34,.094)*max(0.,pool-.018);
      lights+=vec3(.05,.24,.49)*smoothstep(.44,.93,city);
      float illumination=sqrt(max(0.,altitude+.08));
      vec3 water=vec3(.027,.14,.32)*twilight;
      vec3 surface=rock+water*.54+land*illumination;
      float textureLight=clamp(.75+feature*.64+(base-thick)*.64,.23,1.48);
      vec3 blue=vec3(.048,.088,.16)+vec3(.16,.288,.43)*twilight;
      vec3 amber=vec3(.95,.45,.20)*dawn*facing;
      vec3 overcast=(blue+amber+vec3(.47,.42,.39)*illumination)*textureLight;
      vec3 color=mix(surface,overcast,.92*cover);
      color+=lights*(1.-cover*.62)*(1.-dawn)*(1.-rim);
      color+=vec3(.045,.137,.31)*rim*(.7+.3*twilight);
      color+=vec3(.23,.14,.086)*facing*rim*twilight;
      color+=vec3(.76,.36,.17)*dawn*rim*facing*saturate(.36+feature);
      return color;
    }
    vec3 sky(vec3 d,float h,float angle){
      float facing=exp(-square(angle/.59));
      float blueHour=smoothstep(-.04,.04,solarHeight);
      float glow=.29+.71*smoothstep(-.046,.004,solarHeight);
      float pixel=max(.00016,fwidth(h));
      float openSky=smoothstep(-pixel*.58,pixel*.58,h);
      vec3 color=vec3(.004,.009,.024)+vec3(.004,.016,.041)*exp(-angle*2.7);
      // A gently structured airglow and two chromatic scattering bands.
      float f=exp(-square((h-.037)*175.));
      float air=f*(.73+.21*sin(d.x*19.)+.06*cos(d.x*55.));
      float day=glow*facing;
      if(stars>.5)color+=starlight(d)*vec3(.61,.77,.93)*(1.-.72*solarLight)*(1.-day*.75);
      color+=air*vec3(.015,.060,.036)*(1.-day);
      vec3 surface=ground(d,h,facing);
      color=mix(surface,color,openSky);
      float p=max(0.,h);
      float haze=exp(min(0.,h)*130.);
      float blue=exp(-abs(p-.017)*54.)*haze;
      float bright=exp(-abs(p-.011)*156.)*haze;
      float red=exp(-abs(h-.005)*195.);
      float orange=exp(-abs(h-.0025)*330.);
      vec3 light=vec3(.045,.23,.78)*blue+vec3(.24,.55,.83)*bright;
      color+=light*(.35+.44*facing+.38*blueHour)*mix(.39,1.,smoothstep(.003,.015,h));
      color+=vec3(1.18,.185,.039)*red*(.08+1.07*day);
      color+=vec3(2.05,1.19,.40)*orange*(.07+.92*day);
      color+=vec3(.54,.125,.027)*exp(-abs(h)*77.)*day;
      color+=vec3(.48,.103,.013)*exp(-angle*12.)*glow;
      float solarDisc=1.-smoothstep(solarRadius-.45*pixel,solarRadius+.45*pixel,angle);
      color+=solarDisc*openSky*vec3(10.,7.,3.7);
      float heating=mix(.63,1.,smoothstep(0.,.036,solarHeight));
      vec3 tint=vec3(1.,mix(.34,.72,heating),mix(.08,.35,heating));
      float bloom=3.2*exp(-angle*64.)+1.15*exp(-angle*18.)+.31*exp(-angle*5.5);
      color+=tint*bloom*solarLight;
      vec2 uv=vec2(dot(d-sun,right),dot(d-sun,up));
      float star=pow(abs(cos(6.*atan(uv.y,uv.x)+.24)),46.);
      color+=tint*solarLight*star*exp(-angle*29.)*1.4;
      color+=vec3(1.,.52,.20)*solarLight*exp(-abs(uv.y)*740.-abs(uv.x)*7.)*.57;
      return color;
    }
    // Find the nearest of the six tapered walls and the nadir plate.
    // Intersect the ray again at the recessed pressure pane for parallax.
    vec4 panel(vec3 d,out float lip,out vec2 uv){
      float best=1000.;
      vec2 axes=vec2(0.,1.);
      for(int i=0;i<6;i++){
        float a=float(i)*PI/3.;
        vec2 n=vec2(sin(a),cos(a));
        float slope=dot(n,d.xz)-.4*d.y;
        float t=(.78+.4*eye.y-dot(n,eye.xz))/max(.00001,slope);
        if(t<best){best=t;axes=n;}
      }
      float bottom=(${nadirDepth}+eye.y)/max(.00001,-d.y);
      vec3 p=eye+d*min(best,bottom);
      vec2 planeSide=vec2(axes.y,-axes.x);
      vec2 side=vec2(dot(p.xz,planeSide),-p.y);
      vec2 face=p.xz;
      vec2 q=vec2(dot(d.xz,planeSide),-d.y);
      bool down=best>bottom;
      vec2 pane=down?face:side;
      vec2 delta=(down?d.xz:q)*min(.145,min(best,bottom)*.075);
      if(!down&&p.y>.53)pane=vec2(0.,-.54);
      uv=.5+pane/1.28;
      vec2 outer=uv+delta/1.28;
      vec4 frame=down?texture(centerPane,uv):texture(sidePane,uv);
      float pressure=down?texture(centerPane,outer).a:texture(sidePane,outer).a;
      lip=pressure*(1.-frame.a);
      return frame;
    }
    void main(){
      vec3 d=normalize(forward+right*(plane.x*point.x)+up*(plane.y*point.y));
      float h=(d.y+sin(horizon))/cos(horizon);
      float angle=length(d-sun);
      float lip;
      vec2 uv;
      vec4 metal=panel(d,lip,uv);
      vec3 col=sky(d,h,angle);
      float lit=solarLight*.76+.24*smoothstep(-.024,.016,solarHeight);
      float facing=exp(-angle*1.9);
      float uneven=.5+noise3(vec3(uv*3.8,0.));
      float reflection=exp(-abs(uv.x-.13*uv.y-.19)*56.)*.018;
      col+=vec3(.48,.75,1.)*reflection;
      col+=vec3(.72,.44,.22)*(.14+.14*uneven)*lit*facing;
      vec3 shade=vec3(.40,.52,.67)+lit*vec3(.64,.32,.12)*(.55+facing);
      vec3 wall=metal.rgb*shade*(.66+.44*uneven);
      vec3 spec=vec3(1.,.58,.19)*lit*(.06+.96*pow(metal.r,2.7))*facing;
      wall+=spec;
      vec3 gasket=vec3(.009,.022,.038)+vec3(.13,.28,.48)*.10*uneven;
      gasket+=vec3(.65,.29,.12)*lit*facing*(.45+.58*uneven);
      col=mix(col,gasket,lip);
      col=mix(col,wall,metal.a);
      col*=1.18-.24*solarLight;
      col*=1.-.22*dot(point,point);
      // Keep highlights warm without throwing away the dark ground.
      vec3 shoulder=max(col-.69,vec3(0.));
      col=min(col,vec3(.69))+.31*(1.-exp(-shoulder*3.226));
      col+=(hash(gl_FragCoord.xy)-.5)*.006;
      finalColor=vec4(col,1.);
    }`;
  return makeGlobeGPU(fragment,[
    ['daylight',earthMaps.day,'color'],['lamps',earthMaps.night],['weather',earthMaps.cover],
    ['sidePane',panes[0],'color'],['centerPane',panes[1],'color'],['localLights',dawnGrid]
  ],['cupola'],changed,1,(gl,loc)=>{
    const target=gl.TEXTURE_3D;
    gl.uniform1i(loc('grain'),6);
    gl.activeTexture(gl.TEXTURE6);gl.bindTexture(target,gl.createTexture());
    gl.texImage3D(target,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,orbitCloudTexture());
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(target);
    const vectors=['right','up','forward','eye','inertialX'];
    const names=[...vectors,'west','plane','heightKm','horizon','solarLight','solarHeight','solarRadius','stars'];
    const u=Object.fromEntries(names.map(n=>[n,loc(n)]));
    return v=>{
      for(const name of vectors)gl.uniform3fv(u[name],v[name]);
      gl.uniform1f(u.west,dawnGrid.image?dawnGrid.west/360:-2);
      gl.uniform2f(u.plane,v.w*.5/v.focal,v.h*.5/v.focal);
      gl.uniform1f(u.heightKm,v.distance-orbitEarthRadius);
      gl.uniform1f(u.horizon,v.dip);
      gl.uniform1f(u.solarLight,v.light);
      gl.uniform1f(u.solarHeight,v.alt);
      gl.uniform1f(u.solarRadius,v.solarRadius);
      gl.uniform1f(u.stars,Number(flags.stars));
    };
  });
}

'use strict';
// A common orthographic projection keeps the observer direction and
// ephemeris fixed during a hand-off. Only the framing and displayed
// radii change. The transit always uses true relative sizes.
function galileanGeometry(c,p,epoch,layout){
  const [disk,wide,transit]=layout;
  const weights=layout.slice(3),near=clamp(1-disk-wide-transit);
  const orbital=wide+near;
  const actual=visit.jove.actual||!flags.model;
  const unit=min(R*1.42,W*(mobile()?.36:.39)*visit.mag)/26.7;
  const scale=lerp(p.size,unit,orbital)*(1+4*near*near);
  const grown=actual?unit:max(unit*1.92,min(14,unit*2.65));
  const radius=lerp(p.size,grown,orbital)*(1+2*near*near);
  const center=epoch.moons.reduce((v,m,i)=>add(v,m.center,weights[i]),O);
  const target=mul(center,3-3*near+near*near);
  const project=v=>{
    const q=add(v,target,-1);
    return {x:p.x+scale*dot(q,c.right),y:p.y-scale*dot(q,c.up),z:3.2-scale*dot(q,c.back)/max(1,R)};
  };
  const planet={...project(O),size:radius};
  const opacity=1-smooth((near-.47)/.5);
  const bodies=[{o:jupiter,p:planet,opacity,depth:0}];
  for(const m of epoch.moons){
    const i=m.o.index,weight=weights[i],q=project(m.center);
    const small=actual?unit*m.r:clamp(unit*.87,5.6,15)*(m.o.radius/2200)**.78;
    const atScale=lerp(p.size*m.r,small,orbital);
    q.size=lerp(atScale,R*.765,weight*weight);
    const alpha=weight>0?1:(1-disk)*opacity;
    bodies.push({o:m.o,p:q,m,opacity:alpha,depth:dot(m.center,c.back)});
  }
  return {planet,bodies,project,wide,near,disk,transit,scale,unit};
}

// Draw approximately one revolution of the actual track around the
// current time. Leave the ends open where the ephemeris does not close.
let cachedPaths;
function galileanPaths(minute){
  const hour=round(minute/60);
  if(cachedPaths?.hour===hour)return cachedPaths.lines;
  const lines=galileans.map(o=>{
    const duration=o.period*1440,start=clamp(hour*60-duration*.5,0,jovianMinutes-duration);
    const n=max(90,round(duration/100));
    return Array.from({length:n+1},(_,i)=>{
      const data=jovianSample(start+i*duration/n);
      const k=5+o.index*3;
      return mul(jovianVector(data.subarray(k,k+3)),1/jovianRadius);
    });
  });
  cachedPaths={hour,lines};
  return lines;
}
const orbitColors=['#ffcb85','#c2e9fc','#d9bea4','#abbbb9'];
function drawGalileanPaths(geometry,minute){
  const {wide,project}=geometry;
  if(immersive||!flags.grid||wide<.02)return;
  const tracks=galileanPaths(minute);
  pen.save();
  for(const o of galileans){
    const i=o.index,highlight=hover===o||selected===o;
    const line=(track,alpha,width)=>{
      pen.globalAlpha=wide*wide*alpha;
      pen.lineWidth=width;
      pen.beginPath();
      for(let j=0;j<track.length;j++){
        const q=project(track[j]);
        if(j)pen.lineTo(q.x,q.y);else pen.moveTo(q.x,q.y);
      }
      pen.stroke();
    };
    pen.lineCap='round';
    pen.strokeStyle=orbitColors[i];
    line(tracks[i],highlight?.65:.24,highlight?1.4:.9);
    const span=min(minute,o.period*1440*.065);
    if(span<.001)continue;
    const tail=Array.from({length:13},(_,j)=>{
      const data=jovianSample(minute-span*(12-j)/12),k=5+i*3;
      return mul(jovianVector(data.subarray(k,k+3)),1/jovianRadius);
    });
    for(let k=0;k<12;k++)line([tail[k],tail[k+1]],.1+k/18,1.5);
  }
  pen.restore();
}
// Give objects and shadows their own rows. Order each row from left to
// right, allowing a leader to lean when two centers nearly coincide.
// Keep the Earth-view reference frame wide enough for the moons before
// ingress and after egress. Manual zoom and rotation act on that frame.
function frameTransit(weight){
  if(weight<=0)return;
  const epoch=jovianState(visit.jove.minute);
  const {yaw,pitch}=globePose(epoch.earth);
  const {right}=camera(0,0,1,1.38+yaw,.43+pitch,3.2,O,-.12);
  let west=1,east=1;
  for(const moon of epoch.moons){
    if(dot(moon.center,epoch.earth)<=0)continue;
    const x=dot(moon.center,right);
    west=max(west,moon.r-x);east=max(east,moon.r+x);
  }
  const tools=journey.active?0:mobile()?H<=740?49:0:78;
  const rightEdge=W-tools-11,scale=.78*jovianZoom(tripleTransit.id);
  const radius=min(scale*R,(rightEdge-11)/(west+east));
  CX=lerp(CX,clamp(CX,11+radius*west,rightEdge-radius*east),weight);
  R=lerp(R,radius/scale,weight);
}
const compactTransit=()=>W<=650||H<=540;
function transitCaptions(c,epoch,geometry){
  const {project,planet}=geometry,r=planet.size,small=compactTransit();
  const low=H<=540,phone=mobile()&&!low,tight=phone&&H<=740;
  const left=low?min(253,.51*W):5;
  const guided=jupiterPortrait();
  const right=W-(guided?5:low?75:tight?52:phone?5:92);
  const top=guided?jupiterStoryArea().top:low?65:phone?tight?242:265:78;
  const bottom=guided?jupiterStoryArea().bottom:H-(low?118:phone?tight?184:248:175);
  const rows=[[],[]];
  const addLabel=(point,m,shadow)=>{
    const p=project(point),size=m.r*r;
    if(p.x<4||p.x>W-4||p.y<15||p.y>H-15)return;
    const lines=shadow?small?[m.o.name,'shadow']:[m.o.name+' shadow']:[m.o.name];
    const w=max(...lines.map(s=>pen.measureText(s).width))+10;
    const side=shadow?1:-1;
    let y=clamp(planet.y+side*min(.63*r,H*.19),top+8,bottom-8-(lines.length-1)*12);
    const x=clamp(p.x,left+w/2,right-w/2);
    if(!journey.active&&!low&&!phone&&x-w/2<clamp(.03*W,24,60)+324){
      if(shadow)y=min(y,H-(H<=700?200:242));
      else y=max(y,clamp(.034*H,19,42)+218);
    }
    if((y-p.y)*side<max(size+11,16))return;
    rows[Number(shadow)].push({o:m.o,lines,shadow,p,size,x,y,w});
  };
  for(const m of epoch.moons){
    if(dot(m.center,c.back)>0&&hypot(...cross(m.center,c.back))<1.78)addLabel(m.center,m,false);
    if(flags.model&&opalReady()&&m.shadow){
      const normal=add(m.shadow,epoch.frame.north,jupiterK*dot(m.shadow,epoch.frame.north));
      if(dot(normal,c.back)>0)addLabel(m.shadow,m,true);
    }
  }
  const result=[];
  for(const row of rows){
    row.sort((a,b)=>a.p.x-b.p.x);
    let edge=left;
    for(const label of row){
      label.x=max(label.x,edge+label.w/2);
      edge=label.x+label.w/2;
    }
    edge=right;
    for(let i=row.length-1;i>=0;i--){
      const label=row[i];
      label.x=min(label.x,edge-label.w/2);
      edge=label.x-label.w/2;
    }
    for(const label of row)if(label.x-label.w/2>=left)result.push(label);
  }
  return result;
}
function transitTargets(labels){
  return labels.flatMap(({o,p,size,x,y,w,lines,shadow})=>{
    const extra=(lines.length-1)*12;
    const target={o,p:{x,y:y+extra/2},box:{w:w/2,h:10+extra/2}};
    return shadow?[target,{o,p:{...p,size}}]:[target];
  });
}
function transitLabels(c,epoch,geometry){
  if(!flags.names||immersive||geometry.transit<.82)return [];
  pen.save();
  const alpha=smooth((geometry.transit-.82)/.18);
  const font=compactTransit()?10.5:12;
  pen.font='550 '+font+'px -apple-system,BlinkMacSystemFont,sans-serif';
  pen.textAlign='center';pen.textBaseline='middle';
  pen.lineJoin='round';
  const labels=transitCaptions(c,epoch,geometry);
  for(const {o,lines,p,size,x,y,shadow} of labels){
    const side=shadow?1:-1;
    const accent=hover===o?'#fff':shadow?'#9bffef':'#ffddab';
    pen.globalAlpha=alpha;
    pen.beginPath();pen.moveTo(p.x,p.y+side*(size+3));
    pen.lineTo(p.x,p.y+(y-p.y)*.44);pen.lineTo(x,y-side*(font*.5+5));
    pen.lineWidth=2.6;pen.strokeStyle='#080e19ad';pen.stroke();
    pen.lineWidth=1;pen.strokeStyle=accent;pen.stroke();
    pen.lineWidth=3;pen.strokeStyle='#080e19ee';pen.fillStyle=accent;
    lines.forEach((name,i)=>{
      pen.strokeText(name,x,y+i*12);
      pen.fillText(name,x,y+i*12);
    });
  }
  pen.restore();
  return transitTargets(labels);
}
function surfaceScale(o,size){
  const width=km=>2*size*sin(km/(2*o.radius));
  const km=[1000,500,200,100,50,20,10,5,2,1].find(value=>width(value)<=108)||1;
  return {km,width:width(km)};
}
function drawSurfaceScale(p,o){
  if(!flags.names||immersive||journey.active||visit.mag<=3.25)return;
  const {km,width}=surfaceScale(o,p.size);
  const x=p.x,y=p.y+min(130,H*(H<=610?.09:.16));
  if(x-width/2<8||x+width/2>W-8||y<90||y>H-(H<=540?129:mobile()?187:150))return;
  pen.save();pen.font='550 12px -apple-system,BlinkMacSystemFont,sans-serif';
  pen.textAlign='center';pen.lineJoin='round';
  pen.beginPath();
  pen.moveTo(x-width/2,y-5);pen.lineTo(x-width/2,y);pen.lineTo(x+width/2,y);pen.lineTo(x+width/2,y-5);
  pen.lineWidth=3.5;pen.strokeStyle='#091323cf';pen.stroke();pen.strokeText(km+' km',x,y+16);
  pen.lineWidth=1.3;pen.strokeStyle=pen.fillStyle='#e0fff8';pen.stroke();pen.fillText(km+' km',x,y+16);
  pen.restore();
}
function drawSatelliteMarker(c,p,m){
  if(immersive||!flags.names)return;
  const normal=surfaceNormal(m.frame,m.o.site);
  if(dot(normal,c.back)<.03)return;
  const x=p.x+p.size*dot(normal,c.right),y=p.y-p.size*dot(normal,c.up);
  const d=max(clamp(p.size*.045,6,14),p.size*.012);
  if(d>23){
    // Leave the near rim and the central peaks unobstructed. The arcs
    // frame the bookmark without claiming a measured crater boundary.
    const half=lerp(PI/4,.12,smooth((d-23)/22));
    pen.save();pen.lineCap='round';pen.beginPath();
    for(let i=0;i<4;i++){
      const a=PI/4+i*PI/2;
      pen.moveTo(x+d*cos(a-half),y+d*sin(a-half));
      pen.arc(x,y,d,a-half,a+half);
    }
    pen.lineWidth=3.1;pen.strokeStyle='#05131ace';pen.stroke();
    pen.lineWidth=1.2;pen.strokeStyle='#cbfff8';pen.stroke();
    pen.restore();return;
  }
  circle(pen,x,y,d,null,'#041325b8',3.4);
  circle(pen,x,y,d,null,'#b3fff2',1.3);
}
function drawJovianSystem(c,p,visible){
  const power=fadeLog(detailPower(),1.6,17);
  const {minute,layout}=visit.jove;
  const mix=power>=1?layout:jovianMix(jovianLayout(jupiter.id),layout,power);
  const epoch=jovianState(minute);
  const g=galileanGeometry(c,{...p,size:lerp(p.size,R*.78,power)},epoch,mix);
  const {planet,bodies,wide,disk,near}=g;
  loadGalileans();
  if(near<.98)loadOpal();
  const view=transitView(c,epoch);
  drawGalileanPaths(g,minute);
  const hits=[],labels=[];
  for(const body of [...bodies].sort((a,b)=>a.depth-b.depth)){
    const {p:q,opacity,m,o,depth}=body;
    if(opacity<.001||q.x+q.size<0||q.x-q.size>W||q.y+q.size<0||q.y-q.size>H)continue;
    pen.save();pen.globalAlpha*=opacity;
    if(o===jupiter){
      if(opalReady()){
        try{
          paintGlobe(jupiterRaster,q,view,flags.model?'color':'color-flat',minute);
          // Cross-fade back into the independently rotatable survey view.
          if(disk>.001){
            pen.globalAlpha*=disk;
            paintOpal(c,q,power);
          }
        }catch{jupiterRaster.failed=true;lastHud=-1;dirty=true}
      }else{
        circle(pen,q.x,q.y,q.size,'#121d2a','#adc9d480',1);
      }
    }else{
      const blocking=depth<0&&hypot(q.x-planet.x,q.y-planet.y)+q.size<planet.size*jupiterRatio&&near<.5;
      if(blocking){pen.restore();continue}
      if(wide>.5&&q.size>2){
        const color=hover===o?'144,255,235':'189,218,246';
        glow(pen,q.x,q.y,q.size*2.9,color,hover===o?.36:.11);
      }
      const mosaic=flags.model?mosaicWeight(visit.jove)*smooth(mix[3+o.index]/.65):1;
      paintGalilean(c,q,m,mosaic);
      if(wide>.8&&q.size<1.8&&flags.names&&!immersive&&hover!==o){
        // Brackets locate a subpixel moon without changing its true radius.
        pen.strokeStyle=orbitColors[o.index];pen.lineWidth=1.2;
        for(let k=0;k<4;k++){
          pen.beginPath();pen.arc(q.x,q.y,5.5,(k+.26)*PI/2,(k+.74)*PI/2);pen.stroke();
        }
      }
      if(hover===o&&wide>.4)circle(pen,q.x,q.y,q.size+5,null,'#94ffec',1.15);
      if(near>.96&&galileanSite(visit.body)===o.site&&satelliteField(o)&&!o.map.renderFailed)drawSatelliteMarker(c,q,m);
      if(near>.98&&o===galileanBody(visit.body)&&satelliteField(o)&&!o.map.renderFailed)drawSurfaceScale(q,o);
    }
    pen.restore();
    if(opacity>.45){
      hits.push({p:q,o});
      if(wide>.66)labels.push(body);
    }
  }
  if(flags.names&&!immersive&&wide>.66){
    const others=labels.filter(body=>body.o!==jupiter);
    const blocked=labels.find(body=>body.o===jupiter);
    if(blocked)others.push({...blocked,opacity:.13});
    placeSystemLabels(others,visible,o=>o.name);
  }
  hits.push(...transitLabels(c,epoch,g));
  Object.assign(p,planet);
  return hits;
}

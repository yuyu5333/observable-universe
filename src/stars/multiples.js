'use strict';
// Angular orbital elements and parallax are in arcseconds, masses in
// solar units and periods in years. See the orbit tables in the README.
const multipleStars={
  sirius:{period:50.1284,a:7.4957/.3789,e:.59142,massA:2.063,massB:1.018,
    i:136.336,node:45.400,argument:149.161,seed:4715,bv:[.01,-.25],
    paper:'https://arxiv.org/pdf/1703.10625#page=45',credit:'Bond et al. · Orbit'},
  'alpha-centauri':{period:79.762,a:17.4930/.75081,e:.51947,massA:1.0788,massB:.9092,
    i:79.243,node:205.073,argument:231.519,seed:71884,bv:[.66,1.03,1.86],
    paper:'https://arxiv.org/pdf/2104.10086#page=15',credit:'Akeson et al. · Orbit'}
};
for(const [id,s] of Object.entries(multipleStars)){
  const host=byId(id),triple=id==='alpha-centauri';
  // Project a visual orbit into equatorial axes. The node is measured
  // east from north in the tangent plane of the catalog direction.
  const ray=sky(host.ra,host.dec),east=sky(host.ra+90,0),north=cross(ray,east);
  const node=s.node*RAD,i=s.i*RAD,w=s.argument*RAD;
  const p=add(mul(north,cos(node)),east,sin(node));
  const q=add(mul(add(mul(north,-sin(node)),east,cos(node)),cos(i)),ray,sin(i));
  s.u=add(mul(p,cos(w)),q,sin(w));s.v=add(mul(q,cos(w)),p,-sin(w));
  if(triple)s.outer=mul(norm(add(worldPosition(byId('proxima')),worldPosition(host),-1)),12947);
  if(triple){
    s.pair={id:'alpha-centauri-ab',name:'Alpha Centauri AB',host:id,letter:'AB',
      stage:1,ly:host.ly,kind:'Binary system',en:'Inner pair',
      desc:'A and B follow two ellipses about their common center of mass. The small teal mark shows that center. Return to Trio to see the distant third member, Proxima Centauri.'};
    catalog.push(s.pair);
  }
  s.members=(triple?['A','B','C']:['A','B']).map((letter,k)=>{
    const name=host.name+' '+letter;
    const kind=triple?['Sun-like star','Orange dwarf','Red dwarf'][k]:['Main-sequence star','White dwarf'][k];
    const desc=triple?[
      'The more massive of the close pair follows the smaller ellipse around their common center of mass.',
      'An orange dwarf shares a nearly 80-year orbit with Alpha Centauri A.',
      'Proxima Centauri is the distant third star. Its separation from the close pair is about 12,950 AU. The wide orbit takes hundreds of thousands of years.'
    ][k]:[
      'The brightest star in the night sky travels around a common center of mass with a much fainter white dwarf.',
      'The small, hot remnant of a star has roughly the mass of the Sun. Its size and brightness are exaggerated here.'
    ][k];
    const member={id:id+'-'+letter.toLowerCase(),host:id,stage:1,name,letter,kind,desc,
      en:k===2?'Proxima Centauri':host.name+' system',ly:k===2?byId('proxima').ly:host.ly,
      aliases:k===2?['Proxima C']:[]};
    catalog.push(member);
    return member;
  });
}
function binaryPositions(system,time){
  const {massA,massB,a,e,u,v}=system;
  // Model time starts at apastron. It is unrelated to today's date.
  const mean=TAU*(time+.5);
  let anomaly=mean;
  for(let i=0;i<7;i++)anomaly-=(anomaly-e*sin(anomaly)-mean)/(1-e*cos(anomaly));
  const r=add(mul(u,a*(cos(anomaly)-e)),v,a*sqrt(1-e*e)*sin(anomaly));
  return {a:mul(r,-massB/(massA+massB)),b:mul(r,massA/(massA+massB)),anomaly};
}
function binaryPose(s){
  const axis=norm(cross(s.u,s.v));
  const back=norm(add(add(axis,s.v,s.outer ? .08 : 1.28),s.u,s.outer?-.90:.92));
  return {yaw:shortAngle(Math.atan2(back[0],back[2])-1.38),pitch:Math.asin(back[1])-.43,orbit:0};
}
function binaryDetails(o,s){
  const info=document.createElement('section');
  const k=s.members.indexOf(o);
  const row=k<0?m31Row('Relative semimajor axis',s.a.toFixed(2)+' AU'):
    k<2?m31Row('Dynamical mass',(k?s.massB:s.massA)+' M☉'):m31Row('Distance to AB','≈ 12,950 AU');
  info.innerHTML=row+m31Row('A–B orbital period',s.period.toFixed(2)+' years')+
    '<p><b class="ev-inf">Inferred</b> · Binary orbit from astrometry. <b class="ev-sim">Simulated</b> · Phase, light and enlarged stars.</p>'+
    '<a class="survey-link" target="_blank" rel="noopener noreferrer" href="'+s.paper+'">'+s.credit+' ↗</a>'+
    (s.outer?'<a class="survey-link" target="_blank" rel="noopener noreferrer" href="https://arxiv.org/pdf/1611.03495#page=3">Kervella et al. · Proxima ↗</a>':'');
  if(s.outer){
    const planets=document.createElement('button');
    planets.textContent='Explore Proxima’s planets';
    planets.className='companion';planets.onclick=()=>openVisit('proxima');info.append(planets);
  }
  detail.append(info);
}

function binaryLayout(c,host){
  const s=multipleStars[host.id];
  const reach=fadeLog(detailPower(),1.35,closeZoom(host));
  const {a,b}=binaryPositions(s,visit.time),points=[a,b];
  // Keep the direction of the wide companion. Shorten the otherwise
  // unresolved 12,947 AU gap in this explicitly labeled comparison only.
  const third=s.outer&&mul(norm(s.outer),s.a*2.26);
  if(third)points.push(third);
  const weights=s.members.map(o=>visitBlend(o.id)*reach);
  const near=weights.reduce((a,b)=>a+b,0);
  const ab=third?visitBlend(s.pair.id)*reach:0;
  const pairOrigin=mul(s.u,-s.a*.12);
  const initial=third?add(mul(third,.33*(1-ab)),pairOrigin,ab):pairOrigin;
  const aim=points.reduce((p,q,i)=>add(p,q,weights[i]),mul(initial,1-near));
  const scale=reach*(1+3.1*near)/((third?lerp(1.64,1.13,ab):1.2)*s.a);
  const origin=add(mul(worldPosition(host),1/c.span),aim,-scale);
  const place=p=>add(origin,p,scale);
  // Trim only the visual enlargement as the pair approaches periastron.
  // Never move the dynamical centers apart to prevent icon overlap.
  const clearance=.52+.48*smooth((hypot(...add(a,b,-1))/s.a-.46)/.52);
  const stars=s.members.map((o,i)=>{
    const p=c.project(place(points[i]));
    const fraction=third?[.143,.116,.069][i]:[.178,.058][i];
    const size=lerp(2.4,R*fraction*(i===2?1:clearance),reach)*clamp(3.2/p.z,.57,1.3);
    p.size=lerp(size,R*.5,weights[i]);
    return {p,o,i,opacity:clamp(1-near+weights[i]-(i===2?ab:0))};
  });
  return {stars,s,place,origin,third,near,reach};
}

function drawMultiple(c,visible){
  const {stars,s,place,origin,third,near,reach}=binaryLayout(c,focus);
  const bary=c.project(origin);
  if(flags.grid&&reach>.03&&near<.99&&!immersive){
    pen.save();pen.globalAlpha=reach*(1-near);
    if(third&&stars[2].opacity>.01){
      const p=stars[2].p;
      const length=hypot(p.x-bary.x,p.y-bary.y);
      if(length>70&&p.z>.1&&bary.z>.1){
        pen.save();pen.globalAlpha*=stars[2].opacity;
        pen.translate(bary.x,bary.y);pen.rotate(Math.atan2(p.y-bary.y,p.x-bary.x));
        pen.beginPath();pen.moveTo(9,0);pen.lineTo(.59*length-9,0);
        pen.moveTo(.59*length+9,0);pen.lineTo(length-p.size-12,0);
        pen.setLineDash([2,6]);pen.strokeStyle='#ffd19c94';pen.lineWidth=1;pen.stroke();
        pen.setLineDash([]);pen.strokeStyle='#ffd6abe0';
        for(const dx of [-2.6,2.6]){
          pen.beginPath();pen.moveTo(.59*length+dx-2,4.5);pen.lineTo(.59*length+dx+2,-4.5);pen.stroke();
        }
        pen.restore();
      }
    }
    for(const [key,color] of [['a','#a5ddff85'],['b',third?'#ffc98892':'#b1c5ff82']]){
      path3(c,t=>place(binaryPositions(s,t/TAU)[key]),color,1,[],128);
      // The trail samples equal time intervals, so its length shows the
      // changing orbital speed near the closest and widest separations.
      let last=stars[Number(key==='b')].p;
      for(let j=1;j<=43;j++){
        const p=c.project(place(binaryPositions(s,visit.time-j*.0025)[key]));
        if(last.z>.05&&p.z>.05){
          pen.beginPath();pen.moveTo(last.x,last.y);pen.lineTo(p.x,p.y);
          pen.strokeStyle=color;pen.lineWidth=1.15+2.2*(1-j/43);pen.stroke();
        }
        last=p;
      }
    }
    if(bary.z>.05){
      circle(pen,bary.x,bary.y,4.7,null,'#89eedd9c',1);
      circle(pen,bary.x,bary.y,1.3,'#b6fbef');
    }
    pen.restore();
  }
  hot=[];
  for(const entry of [...stars].sort((a,b)=>b.p.z-a.p.z)){
    const {p,o,i,opacity}=entry;
    if(p.z<.04||opacity<.01||p.x<-2*p.size||p.x>W+2*p.size||p.y<-2*p.size||p.y>H+2*p.size)continue;
    pen.save();pen.globalAlpha=opacity;
    const tint=i===2?'255,79,31':third?'251,162,72':'97,172,255';
    glow(pen,p.x,p.y,p.size*4.87,tint,.31);
    drawExostar(pen,s.seed+i,s.bv[i],p.x,p.y,p.size,c);
    if(o===hover||o===selected)circle(pen,p.x,p.y,p.size+7,null,'#baffeeaf',1);
    pen.restore();
    if(immersive||opacity<.46)continue;
    hot.unshift(entry);
  }
  if(!immersive&&flags.names&&near<.35&&reach>=.38){
    placeSystemLabels(stars,visible,o=>o.letter==='C'?'Proxima · C':compact()||H<=540?o.letter:o.name);
  }
}

// Reserve the fixed interface and every visible disk before placing a
// companion label. A tight conjunction can hide a tag, never the star.
function systemLabelBoxes(entries,format,reserved=[]){
  const low=H<=540,small=mobile()&&!low;
  const stacked=small&&H<=740;
  const giant=focus===jupiter,guided=giant&&journey.active;
  const satelliteView=focus===earth&&visit.leo;
  const top=jupiterPortrait()?jupiterStoryArea().top:low?59:small?114:70;
  const bottom=jupiterPortrait()?jupiterStoryArea().bottom:H-(low?120:small?190:guided?174:148);
  const occupied=guided?[]:[
    {l:0,t:0,r:small?W:low?giant?260:250:clamp(.03*W,24,60)+(satelliteView?338:giant?322:305),
      b:satelliteView?small?(stacked?247:270):low?192:clamp(.034*H,19,42)+226:
        giant?small?265:low?184:clamp(.034*H,19,42)+211:
        small?(stacked?203:223):low?165:clamp(.034*H,19,42)+173},
    small&&!stacked?{l:W-201,t:H-248,r:W,b:H}:
      {l:W-(low||stacked?63:92),t:H*.46-110,r:W,b:H*.46+110}
  ];
  if(satelliteView&&visit.ground)occupied.push(orbitMapFrame(W,H).box);
  occupied.push(...reserved);
  const result=[];
  for(const {o,p,opacity} of entries){
    if(p.z<=.05||opacity<.46||p.x<0||p.x>W||p.y<top||p.y>bottom)continue;
    const name=format(o),width=name.length*(compact()?7.2:8.6)+8;
    const dy=p.y<CY?-1:1,dx=p.x<CX?-1:1;
    for(const [a,b] of [[0,dy],[dx,0],[0,-dy],[-dx,0],[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy]]){
      const x=p.x+a*(width*.5+p.size+7),y=p.y+b*(p.size+18);
      const l=x-width*.5,r=x+width*.5,t=y-12,bottomEdge=y+12;
      if(l<6||r>W-6||t<top||bottomEdge>bottom)continue;
      if(occupied.some(q=>r>q.l&&l<q.r&&bottomEdge>q.t&&t<q.b))continue;
      if(entries.some(({p:q,opacity})=>q.z>.05&&opacity>.12&&
        hypot(q.x-clamp(q.x,l,r),q.y-clamp(q.y,t,bottomEdge))<q.size+4))continue;
      occupied.push({l,r,t,b:bottomEdge});
      result.push({o,x,y,name,width});break;
    }
  }
  return result;
}
function placeSystemLabels(entries,visible,format,reserved){
  for(const {o,x,y,name} of systemLabelBoxes(entries,format,reserved)){
    const label=tagNode(o);
    label.textContent=name;label.setAttribute('aria-label',o.name);
    label.style.left=x+'px';label.style.top=y+'px';label.style.transform='translate(-50%,-50%)';
    label.classList.toggle('focus',o===selected);label.hidden=false;visible.add(o.id);
  }
}

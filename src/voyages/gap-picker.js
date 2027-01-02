'use strict';
// The two models and their renderer are independent of the main ring
// flight. A missing model must leave the ring controls usable.
function moonAtRing(km){
  const zone=ringZone(km);
  return zone==='Encke Gap'?'pan':zone==='Keeler Gap'?'daphnis':null;
}
function gapLink(h){
  const name=h.get('flyby');
  if((name!=='pan'&&name!=='daphnis')||h.has('photo'))return null;
  return {name,track:h.get('view')==='cassini',waves:h.get('waves')!=='0'};
}
function gapHash(s){
  const g=s.gapPending||s.gap;
  return g?'&flyby='+g.name+(g.track?'&view=cassini':'')+(g.waves?'':'&waves=0')+(s.iss?'&frame='+s.iss.id:''):'';
}
function gapAutoplay(request,swap,blocked){
  return !blocked&&(!(request.restore||swap)||request.playing);
}
function gapGuide(g){
  if(g.track)return [[0,'Inbound'],[21.5,'−9 min'],[closestGapTime(g.product)*ringDuration/2160,'Nearest'],[64.5,'+9 min'],[81,'Outbound']];
  return [[0,'Gap'],[16,'Approach'],[31,'Ridge'],[43,'Close'],[65,'Below']];
}
function gapChoices(){
  return `<section id="ring-moon-list" aria-label="Moons in the rings" hidden>
      <button data-gap="pan"><strong>Pan</strong><span>Encke Gap</span></button>
      <button data-gap="daphnis"><strong>Daphnis</strong><span>Keeler Gap</span></button>
    </section>`;
}
function gapTools(){
  return `<section id="gap-wait" class="panel" role="status" hidden>
      <span></span><button id="gap-retry" hidden>Retry</button><button id="gap-cancel">Cancel</button>
    </section>
    <section id="gap-deck" class="panel" aria-label="Moon flyby" hidden></section>`;
}
function installGapPicker(s){
  const trigger=$('#ring-open-moons'),list=$('#ring-moon-list');
  const controls=$('#gap-deck'),instrument=$('#ring-instrument');
  const wait=$('#gap-wait'),retry=$('#gap-retry');
  const cache=new Map();
  let deck=null,prior=null;
  function menu(show){
    list.hidden=!show;
    trigger.setAttribute('aria-expanded',show);
  }
  function cancel(){
    wait.hidden=true;s.gapPending=null;s.save();
  }
  function leave(){
    if(!s.gap)return;
    if(s.gapPending)cancel();
    s.gap=null;controls.hidden=true;instrument.hidden=false;
    $('#gap-notes').hidden=true;
    s.guide(ringGuide);
    s.seek(prior.time);
    Object.assign(s,prior);prior=null;
    s.save();s.dirty=true;
    $('#voyage-view').focus({preventScroll:true});
  }
  async function choose(select,restore=false){
    if(!select||!['pan','daphnis'].includes(select.name))return;
    if(s.gap?.name===select.name&&!s.gapPending)return;
    const playing=select.playing??s.playing;
    menu(false);
    const request=s.gapPending={...select,restore,playing};
    s.pause();
    const active=()=>voyage===s&&s.gapPending===request;
    const name=select.name;
    $('#gap-wait span').textContent='Preparing '+(name==='pan'?'Pan':'Daphnis')+'…';
    wait.hidden=false;retry.hidden=true;
    try{
      await Promise.all([
        needSurfaceScript('gaps',()=>typeof mountGapDeck==='function'),
        needSurfaceScript('ring-'+name,()=>!!window.GAP_BODIES?.[name])
      ]);
      if(!active())return;
      if(!deck)deck=mountGapDeck(s,choose);
      if(!cache.has(name)){
        const options=gapInfo(name),product=window.GAP_BODIES[name];
        const mesh=gapSurface(product);
        const wake=gapWake(options.orbit,options.width/2,options.mass);
        cache.set(name,{options,product,mesh,wake});
      }
      const swap=!!s.gap;
      if(!swap)prior=restore?{time:52,yaw:0,pitch:0,zoom:1,manual:null}:
        {time:s.time,yaw:s.yaw,pitch:s.pitch,zoom:s.zoom,manual:s.manual};
      wait.hidden=true;s.gapPending=null;
      s.gap={...cache.get(name),name,track:select.track,waves:select.waves};
      s.manual=s.join=null;
      if(!restore){
        s.reset();
        s.seek(swap?s.time:0,gapAutoplay(request,swap,document.hidden||(!swap&&still)));
      }else s.playing=gapAutoplay(request,swap,document.hidden);
      instrument.hidden=$('#ring-pilot').hidden=true;
      controls.hidden=false;
      deck.configure();s.dirty=true;
      const frame=restore?exposureLink(s.gap.product,s.h):-1;
      if(frame>=0)deck.showImage(frame);
      s.save();
    }catch(error){
      if(!active()){
        if(voyage===s&&!s.gapPending){console.warn('Could not display the flyby.',error);leave()}
        return;
      }
      console.warn('The moon flyby could not be prepared.',error);
      $('#gap-wait span').textContent='Moon data unavailable.';
      retry.hidden=false;
    }
  }
  s.openGap=name=>choose({name,track:false,waves:true});
  s.listen(trigger,'click',()=>{
    if(s.gapPending)cancel();
    menu(list.hidden);
  });
  s.listen($('#ring-open-photo'),'click',()=>{if(s.gapPending)cancel()});
  for(const b of $$('#ring-moon-list button'))s.listen(b,'click',()=>s.openGap(b.dataset.gap));
  s.listen(retry,'click',()=>choose(s.gapPending,s.gapPending?.restore));
  s.listen($('#gap-cancel'),'click',cancel);
  const initial=gapLink(s.h);
  if(initial)choose(initial,true);
  return {leave,cancel,
    seek(){
      menu(false);
      if(s.gapPending)cancel();
      if(s.gap)s.gap.from=null;
    },
    step(dt){
      const g=s.gap;
      if(g.from){
        g.blend+=dt/1.65;s.dirty=true;
        if(g.blend>=1)g.from=null;
      }
    },
    escape(){
      if(s.gapPending)cancel();
      else if(!list.hidden)menu(false);
      else if(s.gap)leave();
      else return false;
      return true;
    },
    dispose(){s.gapPending=null;deck?.dispose()}
  };
}

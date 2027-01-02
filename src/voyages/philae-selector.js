'use strict';
function philaeCam(h){
  const mode=h.get('cam');
  return mode==='aboard'||mode==='map'?mode:'chase';
}
function philaeHash(cam){
  return '&view=philae'+(cam==='chase'?'':'&cam='+cam);
}
function philaeTools(){
  return `<div role="group" aria-label="Philae camera" id="philae-views" hidden>
      <button value="chase">Chase</button>
      <button value="aboard">Aboard</button>
      <button value="map">Map</button>
    </div>
    <div id="philae-wait" role="status" hidden>
      <span></span><button id="philae-retry" hidden>Retry</button>
      <button id="philae-cancel">Cancel</button>
    </div>`;
}
function installPhilae(s,scene,buttons){
  const controls=$('#philae-views'),wait=$('#philae-wait');
  const retry=$('#philae-retry'),cameras=$$('#philae-views button');
  const details=$('#philae-details'),main=$('#comet-details');
  let pending=null,flight=null,mode='chase';
  function cancel(){
    if(!pending)return;
    pending=null;wait.hidden=true;s.save();
  }
  function change(cam,reset){
    mode=cam;
    for(const b of cameras)b.setAttribute('aria-pressed',b.value===cam);
    if(reset)s.reset();
    s.refresh();
  }
  function leave(){
    cancel();
    if(s.mount!=='philae')return false;
    const jd=philaeAt(s.time).jd;
    controls.hidden=details.hidden=true;main.hidden=false;
    $('#voyage-title').textContent=s.route.name;
    s.guide(cometStops);
    s.seek(cometTimeAt(jd));
    return true;
  }
  async function enter(restore=false,old=null){
    if(s.mount==='philae'||(pending&&!old))return;
    const {time,yaw,pitch,zoom}=s;
    const saved=restore?{time,yaw,pitch,zoom}:{time:0,yaw:0,pitch:0,zoom:1};
    const ticket=pending=old||{restore,play:s.playing,cam:restore?philaeCam(s.h):'chase',saved};
    if(restore){s.time=23;s.reset()}
    s.approach=null;s.pause();
    wait.hidden=false;retry.hidden=true;
    $('#philae-wait span').textContent='Preparing Philae…';
    const active=()=>s===voyage&&pending===ticket;
    try{
      const request=s.philaeRequest;
      s.philaeRequest=null;
      if(request){
        if(!await request)throw Error('Landing module unavailable');
      }else await needSurfaceScript('philae',()=>typeof makePhilaeReplay==='function');
      if(!active())return;
      if(!flight){
        flight=makePhilaeReplay(s,scene);
        details.innerHTML=flight.notes;
      }
      pending=null;
      wait.hidden=main.hidden=true;
      controls.hidden=details.hidden=false;
      for(const b of buttons)b.setAttribute('aria-pressed',b.value==='philae');
      s.mount='philae';s.guide(philaeStops);
      $('#voyage-title').textContent='Philae · 67P';
      change(ticket.cam,!restore);
      const play=(restore?ticket.play:!still)&&!document.hidden&&$('#voyage-notes').hidden;
      Object.assign(s,ticket.saved);
      s.seek(ticket.saved.time,play);s.save();
      if(!$('#voyage-notes').hidden)flight.data();
    }catch(error){
      if(!active())return;
      console.warn('Could not prepare Philae.',error);
      retry.hidden=false;
      $('#philae-wait span').textContent='Philae unavailable';
    }
  }
  for(const b of cameras)s.listen(b,'click',()=>change(b.value,true));
  s.listen($('#philae-cancel'),'click',cancel);
  s.listen(retry,'click',()=>{if(pending)enter(pending.restore,pending)});
  return {enter,leave,cancel,
    hash:()=>pending?philaeHash(pending.cam):s.mount==='philae'?philaeHash(mode):'',
    bookmark:()=>pending?{...s,...pending.saved}:null,
    hold:()=>!!pending,
    esc(){if(!pending)return false;cancel();return true},
    pick:(x,y)=>mode==='map'&&flight.pick(x,y),
    draw:(ctx,w,h)=>flight.draw(mode,ctx,w,h),
    contact:()=>flight.contact(),
    data:()=>flight.data()
  };
}

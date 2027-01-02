'use strict';
// A local link starts at the observer, without waiting for the galaxy
// catalog, an orbital basemap or all of the rover's future stops.
function expeditionHash(s,pack){
  const p=s.planet,o=p.origin,a=p.home;
  if(s.transit||s.sunWatch)return phobosHash(s,pack);
  if(s.flight?.show==='descent'&&s.flight.mode==='route')return descentHash(s,pack);
  if(s.flight?.show&&s.flight.mode==='route')return '&view=surface&pass='+s.flight.show+'&t='+Number(s.flight.time.toFixed(4))+'&play=0';
  const pair=q=>[+q.lat.toFixed(9),+q.lon.toFixed(9)].join(',');
  if(s.flight?.mode==='rotor')return '&view=surface'+sortieHash(s,pack);
  const orbit=p.satellite&&s.flight?.height>=fieldOrbit?'&phobos=orbit':'';
  const agl=s.flight?'&agl='+pack([s.flight.height,s.flight.step]):'';
  const suit=s.instrument?inspectionLink(s,pack):s.exterior?'&camera=suit&pose='+pack([s.exterior.face,s.exterior.tilt,s.exterior.zoom]):'';
  return '&view=surface&at='+pair(a)+(o!==a?'&origin='+pair(o):'')+(p.sol?'&sol='+p.sol:'')+
    '&walk='+pack([s.x,s.z,shortAngle(s.yaw),s.tilt,s.zoom,s.light,0])+agl+orbit+suit+greetingHash(s)+(s.sortie?sortieHash(s,pack):s.depot?depotHash(s):'')+
    polarHash(s)+(s.navcam?navShare(s.navcam):'');
}
function marsRegionalFiles(point){
  const r=marsWindow(point);
  if(!r)return [];
  if(r!==marsWindows[0])return [r];
  const uv=jezeroPixel(point),t=jezeroWindow(uv);
  const medium=uv.x>2048&&uv.x<20480&&uv.z>8192&&uv.z<16384;
  return [t,medium&&jezeroBasin,r].filter(Boolean);
}
function marsRegionList(point,height=0){
  const files=marsRegionalFiles(point),r=marsWindow(point);
  const area=marsDistrict(point);
  const wider=!r||height>840||marsMargin(r,point)<48;
  if(area&&wider)files.push(area);
  const needGlobal=!marsMaps.topography.heights&&wider&&(!area||height>3000||!marsDistrict(point,-24));
  // The standalone build already contains the original complete grid.
  const embedded=needGlobal&&$('#mola')?.dataset?.map?.startsWith('data:');
  if(needGlobal&&!embedded)files.push(marsSwath(point),marsPreview);
  return {files,embedded};
}
function loadGlobalMars(){
  const t=marsMaps.topography;
  if(t.heights)return Promise.resolve(t.heights);
  if(t.failed){t.failed=false;t.requested=false}
  const pending=new Promise((resolve,reject)=>{
    (t.listeners??=[]).push(()=>t.heights?resolve(t.heights):reject(Error('MOLA grid unavailable')));
  });
  loadMarsMaps(true);
  return pending;
}
function enterExpedition(h,arrival=!atlasStarted){
  if(!flags.model||visit.walk||visit.loadingWalk)return;
  visit.playing=false;
  const opening=h?earlyMarsTiles(h):[];
  const local=opening.find(id=>id.startsWith('jezero-rings'));
  const event=wantsPhobos(h)?phobosPlan(h):null;
  if(event)h=event.params;
  const depot=wantsDepot(h)?depotPlan(h):null;
  if(depot)h=depot.params;
  const replay=wantsRotor(h)?sortiePlan(h):null;
  const entry=!replay&&findPass(h);
  const show=entry&&(entry.host==='mars')===(visitHost()===mars)?passagePlan(entry,h):null;
  if(show)h=show.params;
  if(replay)h=replay.params;
  const token=visit.loadingWalk={arrival,planet:true};
  const current=()=>visit.loadingWalk===token;
  const finish=()=>{
    visit.loadingWalk=null;dirty=true;
    $('#walk-load').hidden=true;
    $('#walk-load span').textContent='Reading lunar terrain…';
    surveys.wakeStars?.();
  };
  function enter(p,approach){
    if(!current())return;
    const s=expeditionModel(p,h,approach);
    if(p.id==='mars'&&!s.ground.survey(s.x,s.z).spacing){
      finish();statusMsg('Terrain unavailable here. Choose a nearby landing site to retry.',4500);
      return;
    }
    finish();visit.walk=s;
    if(immersive)setImmersive(false);
    $('main').classList.remove('in-cupola');$('main').classList.add('walking');
    $('#walk').hidden=false;
    expeditionControls(s);
    walkMode(s);walkPanel(s,'');
    if(s.flight?.height>840)expeditionFollow(s);
    if(event)startPhobos(s,event);
    else if(replay)startSortie(s,replay);
    else if(show)startPassage(s,show);
    else if(depot)startDepot(s,depot);
    else if(h?.get('descent')==='1')startDescent(s,h);
    else if(navcamLink(h)){
      s.drop=0;requestNavcam(s,h);
    }else tripLink(s,h);
    save();
  }
  const busy=label=>{
    $('#walk-load').hidden=false;
    $('#walk-load').classList.toggle('arrival',token.arrival);
    $('#walk-load span').textContent=label;
    $('#walk-approach').hidden=true;
  };
  function read(){
    if(!current())return;
    const p=replay?replay.planet:marsLanding(h,visit.body);
    const a=readLandingNumbers(h,'walk',7);
    const q=a&&hypot(a[0],a[1])<=6000?surfacePosition(p.origin,a[0],a[1]):p.home;
    const {files,embedded}=marsRegionList(q);
    if(replay){
      for(const t of replay.path.tiles)if(!files.includes(t))files.push(t);
      // Keep the current route in the small cache before adding neighbors.
      for(const t of files){
        const field=surfaceRegions.get(surfaceFile(t));
        if(field)keepSurfaceTile(t,field);
      }
    }
    const need=files.filter(t=>!surfaceRegions.has(surfaceFile(t)));
    if(!need.length&&!embedded){enter(p);return}
    busy(files[0]?.step?'Reading Jezero terrain…':'Reading Mars elevations…');
    const normal=()=>{
      const requests=need.map(loadSurfaceTile);
      if(embedded)requests.push(loadGlobalMars());
      Promise.allSettled(requests).then(()=>enter(p));
    };
    const fresh=files.length===3&&!embedded&&need.includes(jezeroBasin)&&need.includes(marsWindows[0]);
    if(fresh&&local&&files[0]===jezeroTiles[approachWindows[local].index]&&$('#field-'+local)?.dataset?.map){
      const fields=[loadApproach(local)];
      if(opening.includes(marsPreview.id)){
        loadMarsMaps(false,true);
        fields.push(loadSurfaceTile(marsPreview));
      }else if(!approachWindows[local].fine)fields.push(loadSurfaceTile(files[0]));
      Promise.all(fields).then(([data])=>enter(p,data),()=>{
        if(current())normal();
      });
    }else normal();
  }
  if(visit.body==='proxima-b'){enter(alienLanding(h));return}
  const want=marsLanding(h,visit.body);
  if(!replay&&want.sol&&laterStop(h)&&typeof jezeroRoute==='undefined'){
    busy('Locating Perseverance…');
    loadMarsTraverse().then(read,()=>{
      if(!current())return;
      finish();statusMsg('Rover log unavailable. Check your connection and retry.',4500);
    });
  }else read();
}
function expeditionStream(s){
  const p=s.planet;
  const patch=s.ground.approach;
  if(patch&&hypot(s.x,s.z)<(patch.fine?32:96)&&
      (!s.flight||s.flight.mode==='rotor'||s.flight.approach?.lock&&s.flight.height===0))return;
  if(p.busy){p.recheck=true;return}
  const q=expeditionPoint(s);
  const {files,embedded}=marsRegionList(q,s.flight?.height||0);
  const missing=files.filter(t=>!surfaceRegions.has(surfaceFile(t)));
  if(!missing.length&&!embedded){
    if(!p.high&&(s.ground.approach||s.ground.district&&!s.ground.medium&&surfaceRegions.has(s.ground.district.id))){
      s.ground=marsGround(p.origin,s.ground.approach);expeditionMesh(s,true);dirty=true;
    }
    return;
  }
  const key=missing.map(surfaceFile).join(',')+(embedded?'#mola':'');
  if(key===p.failure&&performance.now()-p.lastAttempt<15000)return;
  p.busy=key;p.lastAttempt=performance.now();
  const tasks=missing.map(loadSurfaceTile);
  if(embedded)tasks.push(loadGlobalMars());
  Promise.allSettled(tasks).then(result=>{
    if(visit.walk!==s||s.planet!==p)return;
    p.busy=null;p.failure=result.some(r=>r.status==='rejected')?key:null;
    s.ground=marsGround(p.origin,s.ground.approach);
    if(!p.high)expeditionMesh(s,true);
    dirty=true;
    if(p.recheck){p.recheck=false;expeditionStream(s)}
  });
}

'use strict';
// Points in the Gazetteer are feature centers. Keep names separate from
// the landing-site index, whose numbered entries have a local mesh.
const lunarAtlas={id:'lunar-atlas',host:'earth',stage:0,name:'Lunar atlas',kind:'Atlas',
  en:'Find a crater or plan a flight',aliases:['Moon atlas','Craters','Lunar landmarks','Moon geography']};
catalog.push(lunarAtlas);
const moonNames={rows:null,ids:new Map(),loading:false,failed:false,wait:[]};
const moonKinds={AA:'Crater',SF:'Satellite feature',VA:'Valley',RI:'Rille',MO:'Mountain',ME:'Mare',
  SI:'Bay',DO:'Ridge',LC:'Lake',LF:'Astronaut-named feature',PA:'Marsh',PR:'Promontory',AL:'Albedo feature',
  CA:'Crater chain',PL:'Plain',RU:'Scarp',ST:'Landing site',OC:'Ocean'};
const moonSeas={
  Australe:'Southern Sea',Spumans:'Foaming Sea',Marginis:'Sea of the Edge',Fecunditatis:'Sea of Fecundity',
  Humorum:'Sea of Moisture',Moscoviense:'Sea of Muscovy',Nectaris:'Sea of Nectar',Serenitatis:'Sea of Serenity',
  Anguis:'Serpent Sea',Ingenii:'Sea of Cleverness',Insularum:'Sea of Islands',Cognitum:'Sea that has become known',
  Crisium:'Sea of Crises',Tranquillitatis:'Sea of Tranquility',Undarum:'Sea of Waves',Nubium:'Sea of Clouds',
  Orientale:'Eastern Sea',Vaporum:'Sea of Vapors',Procellarum:'Ocean of Storms',Frigoris:'Sea of Cold',Imbrium:'Sea of Showers'
};
function moonNameKey(text){
  return String(text).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'').replace('tranquillity','tranquility');
}
function indexMoonNames(){
  if(!window.LUNAR_PLACES)return [];
  if(!moonNames.rows){
    moonNames.rows=window.LUNAR_PLACES.map(([id,name,code,lat,lon,km])=>{
      const alias=(code==='ME'||code==='OC')&&moonSeas[name.split(' ')[1]]||'';
      const key=moonNameKey(name),other=moonNameKey(alias);
      const item={id,name,code,lat,lon,km,kind:moonKinds[code],key,other,alias};
      moonNames.ids.set(id,item);
      return item;
    }).sort((a,b)=>Number(a.code==='SF')-Number(b.code==='SF')||b.km-a.km||a.id-b.id);
  }
  return moonNames.rows;
}
function needMoonNames(ready){
  if(window.LUNAR_PLACES){indexMoonNames();ready(true);return}
  if(moonNames.loading){moonNames.wait.push(ready);return}
  const url=$('script[data-terrain*="/lunar-places/"]')?.dataset?.terrain;
  if(!url){ready(false);return}
  moonNames.wait.push(ready);
  moonNames.loading=true;moonNames.failed=false;
  const script=document.createElement('script');
  script.onload=script.onerror=()=>{
    moonNames.loading=false;moonNames.failed=!indexMoonNames().length;
    script.remove();
    for(const fn of moonNames.wait.splice(0))fn(!moonNames.failed);
  };
  script.src=url;document.head.append(script);
}
function moonPlaceById(id){indexMoonNames();return moonNames.ids.get(+id)}
function findMoonPlaces(text,limit){
  const rows=indexMoonNames(),q=moonNameKey(text.replace(/\b(lunar|moon|crater|usgs|iau)\b/gi,' '));
  if(!q||!rows.length)return [];
  if(/^\d+$/.test(q)){
    const d=moonPlaceById(q);
    return d?[d]:[];
  }
  // A short name often has dozens of lettered companions. Keep the
  // original first and rank prefixes ahead of interior matches.
  const exact=[],prefix=[],more=[];
  for(const p of rows){
    if(p.key===q||p.other===q)exact.push(p);
    else if(prefix.length<limit&&(p.key.startsWith(q)||p.other.startsWith(q)))prefix.push(p);
    else if(more.length<limit&&(p.key.includes(q)||p.other.includes(q)))more.push(p);
  }
  return [...exact,...prefix,...more].slice(0,limit);
}
function moonNamedPoint(feature){
  return Object.assign(moonFrame(feature.lat,feature.lon),{feature});
}
function moonPinTitle(target){
  return Number.isInteger(target)?lunarSites[target].name:target?.feature?.name||'Map pin';
}
function moonAttachName(point,id){
  needMoonNames(ok=>{
    const d=ok&&moonPlaceById(id);
    if(!d||abs(point.lat-d.lat)>1e-7||abs(point.lon-d.lon)>1e-7)return;
    point.feature=d;dirty=true;
    if(visit.walk?.world)visit.walk.world.chartKey=null;
  });
}

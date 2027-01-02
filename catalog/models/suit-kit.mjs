// Write the hardware geometry and a neutral pose for Blender. The
// browser's emergency suit shares its controls, visor and gait with it.
import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
const read=name=>readFileSync(new URL('../../src/'+name+'.js',import.meta.url),'utf8');
const code=[read('core/engine').split('const sky =')[0],...['patterns','gear','gloves','limbs','pose'].map(f=>read('moon/suit-'+f))];
function exportKit(){
  function rig(beat,strength){
    const s={x:0,z:0,yaw:0,air:0,distance:0,pace:strength*1.67,exterior:{face:0,beat,strength,length:.69}};
    const {body,spin,offsets}=suitTransforms(s);
    return Array.from({length:13},(_,i)=>[...i?spin.slice(9*i-9,9*i):body,...offsets.slice(i*3,i*3+3)]);
  }
  const kitBase=suitPatterns();
  const frame={...kitBase,
    slab(center,size,paint,r,axis=[kitBase.X,kitBase.Y,kitBase.Z]){
      if(max(...size)>.128&&min(...size)>.018||r>=.02){
        kitBase.slab(center,size,paint,r,axis);return;
      }
      // Small indicator lights and individual outsole lugs need only
      // six faces. Preserve the larger rolled edges of the housings.
      const half=axis.map((a,i)=>mul(a,size[i]*.5));
      for(let k=0;k<3;k++)for(const side of [-1,1]){
        const o=add(center,half[k],side),u=half[(k+1)%3],v=half[(k+2)%3];
        kitBase.surface(1,1,(x,y)=>add(add(o,u,2*x-1),v,side*(2*y-1)),paint,false,true);
      }
    }
  };
  suitConsole({...frame,profile:(rows,...args)=>{if(rows[0][0]!==.783)frame.profile(rows,...args)}});
  for(const side of [-1,1]){
    const k=side<0?2:8;
    frame.bind(k+2);suitGlove(frame,side);
    frame.bind(k+5);suitShoe(frame,side);
  }
  const lower=frame.size();
  frame.bind(1);suitPack(frame);suitHelmet(frame);
  const kit=frame.finish(lower);
  return {v:Array.from(kit.src),joint:Array.from(kit.bones),grip:Array.from(kit.groups),faces:Array.from(kit.faces),lower,
    bind:rig(0,0),walk:Array.from({length:25},(_,i)=>rig(i*TAU/24,1))};
}
// Private renderer state is unnecessary here. Evaluate only geometry and
// pose functions, with flat terrain and the same camera axis convention.
export function makeSuitKit(){
  return runInNewContext(code.join('\n')+'\n('+exportKit.toString()+')()',{
    shortAngle:v=>Math.atan2(Math.sin(v),Math.cos(v)),
    still:false,walkFloor:()=>0,walkRemote:()=>false,moonGroundYaw:()=>0,groundTwist:()=>0
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const kit=makeSuitKit();
  writeFileSync(process.argv[2],JSON.stringify(kit));
  console.log(kit.joint.length,'vertices from the equipment kit.');
}

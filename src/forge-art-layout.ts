// Artwork layout only. The economy and its phase durations are unchanged.
import { progress, type State, type Kind } from './rules.ts';
export const CELL=192;
export const FOOT=172/CELL;
export const FRAME_COUNT=30;
export const ITEM_FRAME:Record<Kind|'ingot',number>={sword:21,armor:22,ring:23,ingot:24};
const point=(x:number,y:number)=>({x,y});
export const ART_STATIONS={idle:point(205,296),furnace:point(171,278),anvil:point(241,269),shelf:point(399,296),bag:point(349,295)} as const;
export function forgeVisual(s:State){
  const a=ART_STATIONS,d=a[s.craftDestination],p=Math.max(0,Math.min(1,progress(s)));
  let from=a.idle,to=a.idle,flip=false,frame=0,carried:Kind|'ingot'|null=null;
  const walk=Math.floor(s.time*8)%4;
  switch(s.phase){
    case 'walkToFurnace':from=a.idle;to=a.furnace;flip=true;frame=1+walk;break;
    case 'smelt':from=to=a.furnace;frame=5+Math.min(3,Math.floor(p*4));break;
    case 'carryToAnvil':from=a.furnace;to=a.anvil;frame=13+walk;carried='ingot';break;
    case 'forge':{
      from=to=a.anvil;
      const beat=(s.elapsed*1.35)%1;
      frame=beat<.28?9:beat<.58?10:beat<.76?11:12;
      break;
    }
    case 'stock':from=a.anvil;to=d;frame=13+walk;carried=s.kind;break;
    case 'store':from=to=d;frame=16;carried=s.kind;break;
    case 'returnToIdle':from=d;to=a.idle;flip=true;frame=1+walk;break;
  }
  const x=from.x+(to.x-from.x)*p,y=from.y+(to.y-from.y)*p;
  return {x,y,frame,flip,carried,behindAnvil:y<281&&x>211&&x<321,impact:s.phase==='forge'&&frame===11};
}
export function customerVisual(x:number,slot:number){
  const oldTarget=454+slot*37,target=459+slot*39;
  const q=(655-x)/(655-oldTarget);
  return {x:620+(target-620)*q,y:272+(29+slot*5)*Math.max(0,Math.min(1,q))};
}

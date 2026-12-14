// Pure simulation. No engine or browser dependency.
export type Kind = 'sword' | 'armor' | 'ring';
export type Resource = 'wood' | 'leather' | 'ore';
export type Materials = Record<Resource, number>;
export const RESOURCES: Resource[] = ['wood','leather','ore'];
export const RESOURCE_NAMES: Record<Resource,string> = {wood:'Дерево',leather:'Кожа',ore:'Руда'};
export const RECIPES = {
  sword: { name: 'Железный меч', icon: '⚔', materials: {wood:1,leather:1,ore:2}, price: 26, duration: 5 },
  armor: { name: 'Стальной доспех', icon: '⛨', materials: {wood:1,leather:2,ore:3}, price: 39, duration: 7 },
  ring: { name: 'Металлический перстень', icon: '◇', materials: {wood:1,leather:0,ore:1}, price: 17, duration: 3.5 },
} as const;
export const KINDS: Kind[] = ['sword','armor','ring'];
export const EXPEDITIONS = {
  wood: { name:'Сумрачный лес', crew:'Лесорубы', cost:12, duration:48, reward:8, icon:'🌲' },
  leather: { name:'Охотничьи угодья', crew:'Охотники', cost:15, duration:60, reward:6, icon:'🐾' },
  ore: { name:'Старая шахта', crew:'Рудокопы', cost:18, duration:72, reward:9, icon:'⛏' },
} as const;
export const RESUPPLY_RESERVE=RESOURCES.reduce((n,k)=>n+EXPEDITIONS[k].cost,0);
export type Stat='strength'|'endurance'|'agility';
export type Stats=Record<Stat,number>;
export const STAT_NAMES:Record<Stat,string>={strength:'Сила',endurance:'Выносливость',agility:'Ловкость'};
export const ITEM_STAT:Record<Kind,Stat>={sword:'strength',armor:'endurance',ring:'agility'};
export type Item={id:number;kind:Kind;price:number;quality:'common';bonus:number};
export const CLASS_NAMES:Record<Resource,string>={wood:'Лесник',leather:'Охотник',ore:'Шахтёр'};
export type Worker={id:number;name:string;profession:Resource;quality:'common';base:Stats;gear:Partial<Record<Kind,Item>>};
export type Expedition={lane?:number;site?:number;resource:Resource;remaining:number;duration:number;reward:number;cost:number;workerId:number|null;workerName:string};
export function expeditionPose(trip:Expedition){
  const progress=Math.max(0,Math.min(1,1-trip.remaining/trip.duration));
  const stage=progress<.22?'outbound':progress<.78?'gather':'return';
  const local=stage==='outbound'?progress/.22:stage==='gather'?(progress-.22)/.56:(progress-.78)/.22;
  return {progress,stage,local,travel:stage==='outbound'?local:stage==='return'?1-local:1,carrying:stage==='return'} as const;
}
export type Destination='shelf'|'bag';
export const MAX_WORKERS=4;
const WORKER_NAMES=['Торн','Мира','Гаррет','Руна'];
const roll=(rng:()=>number,min:number,max:number)=>min+Math.floor(Math.max(0,Math.min(.999999999,rng()))*(max-min+1));
export type Phase = 'idle'|'walkToFurnace'|'smelt'|'carryToAnvil'|'forge'|'stock'|'store'|'returnToIdle';
export const SMITH_STATIONS={idle:204,furnace:164,anvil:204,shelf:408,bag:350} as const;
export const SMITH_WALK_SPEED=110;
export function craftPending(s:State){return s.phase!=='idle'&&s.phase!=='returnToIdle';}
export function reservedShelfSlots(s:State){return craftPending(s)&&s.craftDestination==='shelf'?1:0;}
function deliveryX(s:State){return SMITH_STATIONS[s.craftDestination];}
function travelTime(from:number,to:number){return Math.abs(to-from)/SMITH_WALK_SPEED;}
// Pose is derived from the simulation clock, not the renderer's frame rate.
// Each movement ends at exactly the next phase's starting station.
export function smithPose(s:State){
  const p=progress(s),a=SMITH_STATIONS;let from:number=a.idle,to:number=a.idle,facing:1|-1=1;
  switch(s.phase){
    case 'walkToFurnace':from=a.idle;to=a.furnace;break;
    case 'smelt':from=to=a.furnace;facing=-1;break;
    case 'carryToAnvil':from=a.furnace;to=a.anvil;break;
    case 'forge':from=to=a.anvil;break;
    case 'stock':from=a.anvil;to=deliveryX(s);break;
    case 'store':from=to=deliveryX(s);break;
    case 'returnToIdle':from=deliveryX(s);to=a.idle;break;
  }
  if(from!==to)facing=to>from?1:-1;
  return {x:from+(to-from)*p,walking:from!==to,facing,carrying:s.phase==='carryToAnvil'?'ingot' as const:s.phase==='stock'||s.phase==='store'?'item' as const:null};
}
export type Customer = { aisleTime?:number; id:number; kind:Kind; name:string; budget:number; x:number; stage:'enter'|'browse'|'leave'; timer:number; bought:boolean; slot:number };
export type State = { time:number; gold:number; sold:number; crafted:number; level:number; reputation:number; speed:number; paused:boolean; selection:Kind|'auto'; kind:Kind; phase:Phase; elapsed:number; duration:number; shelf:Item[]; customers:Customer[]; nextArrival:number; serial:number; logs:string[]; saleFlash:number; firstSale:number|null; materials:Materials; expeditions:Expedition[]; completedTrips:number; expeditionSpent:number; earned:number; upgradeSpent:number; gathered:Materials; consumed:Materials; workers:Worker[]; selectedWorker:number|null; bag:Item[]; destination:Destination; craftDestination:Destination; hireSpent:number };
const NAMES = ['Страж','Путник','Охотница','Рыцарь','Алхимик'];
const MAX_STOCK=6;
export const START_MATERIALS:Readonly<Materials> = Object.freeze({wood:4,leather:3,ore:6});
const emptyMaterials=():Materials=>({wood:0,leather:0,ore:0});
export function log(s:State, message:string) { s.logs.unshift(message); s.logs=s.logs.slice(0,7); }
export function createState():State {
  return {time:0,gold:0,sold:0,crafted:0,level:1,reputation:0,speed:1,paused:false,selection:'auto',kind:'sword',phase:'idle',elapsed:0,duration:1,shelf:[],customers:[],nextArrival:1,serial:1,logs:['Кузница открылась. Унаследован стартовый запас: дерево 4, кожа 3, руда 6.'],saleFlash:0,firstSale:null,materials:{...START_MATERIALS},expeditions:[],completedTrips:0,expeditionSpent:0,earned:0,upgradeSpent:0,gathered:emptyMaterials(),consumed:emptyMaterials(),workers:[],selectedWorker:null,bag:[],destination:'shelf',craftDestination:'shelf',hireSpent:0};
}
export function upgradeCost(s:State) { return 65*s.level; }
export function canUpgrade(s:State){return s.level<5&&s.gold>=upgradeCost(s)+RESUPPLY_RESERVE;}
export function upgrade(s:State) { const cost=upgradeCost(s); if(!canUpgrade(s))return false; s.gold-=cost;s.upgradeSpent+=cost;s.level++;log(s,`Кузница улучшена до уровня ${s.level}. Производство ускорилось.`); return true; }
export function progress(s:State) {return s.phase==='idle'?0:Math.min(1,s.elapsed/s.duration);}
export function hasMaterials(s:State,kind:Kind){return RESOURCES.every(k=>s.materials[k]>=RECIPES[kind].materials[k]);}
export function recipeCost(kind:Kind){return RESOURCES.filter(k=>RECIPES[kind].materials[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${RECIPES[kind].materials[k]}`).join(' · ');}
function candidates(s:State):Kind[]{return s.selection==='auto'?KINDS:[s.selection];}
export function hireCost(s:State){return 25+10*s.workers.length;}
export function canHire(s:State){return s.workers.length<MAX_WORKERS&&s.gold>=hireCost(s)+RESUPPLY_RESERVE;}
export function hireWorker(s:State,profession:Resource,rng:()=>number=Math.random){
  if(!RESOURCES.includes(profession)||!canHire(s))return false;
  const cost=hireCost(s),id=s.serial++;
  const w:Worker={id,name:WORKER_NAMES[s.workers.length],profession,quality:'common',base:{strength:roll(rng,2,5),endurance:roll(rng,2,5),agility:roll(rng,2,5)},gear:{}};
  s.gold-=cost;s.hireSpent+=cost;s.workers.push(w);s.selectedWorker=id;log(s,`${CLASS_NAMES[w.profession]} ${w.name} нанят. −${cost} золота.`);return true;
}
export function selectWorker(s:State,id:number|null){if(id!==null&&!s.workers.some(w=>w.id===id))return false;s.selectedWorker=id;return true;}
export function workerStats(w:Worker):Stats{const v={...w.base};for(const k of KINDS){const i=w.gear[k];if(i)v[ITEM_STAT[k]]+=i.bonus;}return v;}
export function activeExpedition(s:State,id:number|null){return s.expeditions.find(t=>t.workerId===id);}
export function workerBusy(s:State,id:number){return !!activeExpedition(s,id);}
export function makeItem(id:number,kind:Kind,level:number,rng:()=>number=Math.random):Item{return {id,kind,price:RECIPES[kind].price+(level-1)*3,quality:'common',bonus:roll(rng,1,3)};}
export function reserveItem(s:State,id:number){const i=s.shelf.findIndex(x=>x.id===id);if(i<0)return false;s.bag.push(s.shelf.splice(i,1)[0]);return true;}
export function listItem(s:State,id:number){if(s.shelf.length+reservedShelfSlots(s)>=MAX_STOCK)return false;const i=s.bag.findIndex(x=>x.id===id);if(i<0)return false;s.shelf.push(s.bag.splice(i,1)[0]);return true;}
export function equipItem(s:State,workerId:number,itemId:number){
  const w=s.workers.find(x=>x.id===workerId);if(!w||workerBusy(s,workerId))return false;
  const i=s.bag.findIndex(x=>x.id===itemId);if(i<0)return false;
  const item=s.bag.splice(i,1)[0],old=w.gear[item.kind];if(old)s.bag.push(old);w.gear[item.kind]=item;log(s,`${w.name}: ${RECIPES[item.kind].name}, +${item.bonus} (${STAT_NAMES[ITEM_STAT[item.kind]]}).`);return true;
}
export function unequipItem(s:State,workerId:number,kind:Kind){const w=s.workers.find(x=>x.id===workerId);if(!w||workerBusy(s,workerId)||!w.gear[kind])return false;s.bag.push(w.gear[kind]!);delete w.gear[kind];return true;}
export function expeditionQuote(s:State,resource:Resource,workerId:number|null=null){
  const route=EXPEDITIONS[resource],w=s.workers.find(x=>x.id===workerId);
  if(!w)return {cost:route.cost,duration:route.duration,reward:route.reward,workerId:null,workerName:route.crew};
  const v=workerStats(w);return {cost:Math.max(1,route.cost-v.endurance),duration:Math.max(3,Math.round(route.duration*(1-Math.min(.5,v.agility*.05)))),reward:route.reward+v.strength,workerId:w.id,workerName:CLASS_NAMES[w.profession]+' '+w.name};
}
export function idleReason(s:State){
  if(s.destination==='shelf'&&s.shelf.length>=MAX_STOCK)return 'Витрина заполнена — ждём покупателей';
  if(candidates(s).some(k=>hasMaterials(s,k)))return 'Подготовка к плавке';
  const kind=candidates(s)[0];
  const missing=RESOURCES.filter(k=>s.materials[k]<RECIPES[kind].materials[k]).map(k=>RESOURCE_NAMES[k]).join(', ');
  return 'Не хватает: '+missing+(s.expeditions.length?' · ждём поставки':' · отправьте вылазку');
}
export function expeditionBlockReason(s:State,resource:Resource,workerId:number|null=null):string|null{
  if(!RESOURCES.includes(resource))return 'Неизвестный маршрут';
  const w=s.workers.find(w=>w.id===workerId);
  if(workerId!==null&&!w)return 'Рабочий не найден';
  if(w&&w.profession!==resource)return 'Не его специализация';
  if(activeExpedition(s,workerId))return 'Уже в пути';
  const route=expeditionQuote(s,resource,workerId);
  if(s.gold<route.cost)return 'Не хватает золота';
  // Avoid spending the last coins on an unusable stockpile. A future return and
  // the existing goods must leave a route to at least one producible recipe.
  const future={...s.materials};
  for(const trip of s.expeditions)future[trip.resource]+=trip.reward;
  future[resource]+=route.reward;
  const revenue=s.shelf.reduce((n,i)=>n+i.price,0)+(reservedShelfSlots(s)?RECIPES[s.kind].price+(s.level-1)*3:0);
  const cheapest=Math.min(...KINDS.map(kind=>RESOURCES.reduce((n,k)=>n+(future[k]<RECIPES[kind].materials[k]?EXPEDITIONS[k].cost:0),0)));
  if(s.gold-route.cost+revenue<cheapest)return 'Сохрани золото для недостающих материалов';
  return null;
}
export function sendExpedition(s:State,resource:Resource,workerId:number|null=null){
  if(expeditionBlockReason(s,resource,workerId))return false;
  const q=expeditionQuote(s,resource,workerId);s.gold-=q.cost;s.expeditionSpent+=q.cost;
  // Reserve stable visual slots until delivery, even when a faster party returns first.
  const slots=Array.from({length:MAX_WORKERS+1},(_,i)=>i);
  const lane=slots.find(i=>!s.expeditions.some(t=>t.lane===i))!;
  const site=slots.find(i=>!s.expeditions.some(t=>t.resource===resource&&t.site===i))!;
  s.expeditions.push({resource,remaining:q.duration,lane,site,...q});
  log(s,`${q.workerName}: ${EXPEDITIONS[resource].name}. −${q.cost} золота.`);return true;
}
// Each hire and the fallback crew has exactly one independent trip slot.
export function sendAvailableWorkers(s:State){
  let count=0;for(const w of s.workers){if(sendExpedition(s,w.profession,w.id))count++;}return count;
}
function advanceExpeditions(s:State,dt:number){
  for(const trip of s.expeditions){
    trip.remaining=Math.max(0,trip.remaining-dt);
    if(trip.remaining>1e-8)continue;
    s.materials[trip.resource]+=trip.reward;s.gathered[trip.resource]+=trip.reward;s.completedTrips++;
    log(s,`${trip.workerName}: вылазка завершена, +${trip.reward} (${RESOURCE_NAMES[trip.resource].toLowerCase()}).`);
  }
  s.expeditions=s.expeditions.filter(t=>t.remaining>1e-8);
}
function start(s:State,rng:()=>number) {
  if(s.destination==='shelf'&&s.shelf.length>=MAX_STOCK)return;
  const available=candidates(s).filter(k=>hasMaterials(s,k));if(!available.length)return;
  const kind=available[roll(rng,0,available.length-1)];s.craftDestination=s.destination;
  const r=RECIPES[kind];
  for(const k of RESOURCES){s.materials[k]-=r.materials[k];s.consumed[k]+=r.materials[k];}
  s.kind=kind; s.phase='walkToFurnace';s.elapsed=0;s.duration=travelTime(SMITH_STATIONS.idle,SMITH_STATIONS.furnace);
  log(s,`Кузнец готовит ${r.name.toLowerCase()} (−${recipeCost(kind)}).`);
}
function advanceForge(s:State,dt:number,rng:()=>number) {
  if(s.phase==='idle'){start(s,rng);return;}
  // Carry fractional time over phase boundaries so no frame can skip a station.
  let left=dt;
  const r=RECIPES[s.kind],a=SMITH_STATIONS;
  while(left>1e-8){
    const used=Math.min(left,Math.max(0,s.duration-s.elapsed));s.elapsed+=used;left-=used;
    if(s.elapsed+1e-8<s.duration)return;
    s.elapsed=0;
    switch(s.phase){
      case 'walkToFurnace':s.phase='smelt';s.duration=3/(1+(s.level-1)*.18);break;
      case 'smelt':s.phase='carryToAnvil';s.duration=travelTime(a.furnace,a.anvil);break;
      case 'carryToAnvil':s.phase='forge';s.duration=r.duration/(1+(s.level-1)*.18);break;
      case 'forge':s.phase='stock';s.duration=travelTime(a.anvil,deliveryX(s));break;
      case 'stock':s.phase='store';s.duration=.25;break;
      case 'store':{
        const item=makeItem(s.serial++,s.kind,s.level,rng);
        (s.craftDestination==='bag'?s.bag:s.shelf).push(item);s.crafted++;
        log(s,`${r.name} готов. +${item.bonus} (${STAT_NAMES[ITEM_STAT[item.kind]]}), ${s.craftDestination==='bag'?'в инвентарь':'на витрину'}.`);
        s.phase='returnToIdle';s.duration=travelTime(deliveryX(s),a.idle);break;
      }
      case 'returnToIdle':s.phase='idle';s.duration=1;return;
      default:return;
    }
  }
}
function spawn(s:State,rng:()=>number) {
  if(s.customers.length>=3)return;
  // Half of visitors are drawn by goods currently on display; others have a specific wish.
  const desired=KINDS[Math.floor(rng()*KINDS.length)];const kind=s.shelf.length>0&&rng()<.5?s.shelf[Math.floor(rng()*s.shelf.length)].kind:desired;
  const id=s.serial++;
  const occupied=new Set(s.customers.map(c=>c.slot)); const slot=[0,1,2].find(i=>!occupied.has(i))!;
  s.customers.push({id,kind,name:NAMES[Math.floor(rng()*NAMES.length)],budget:RECIPES[kind].price+(s.level-1)*3+Math.floor(rng()*19)+3,aisleTime:0,x:655,stage:'enter',timer:0,bought:false,slot});
}
function advanceCustomers(s:State,dt:number,rng:()=>number) {
  s.nextArrival-=dt;if(s.nextArrival<=0&&s.customers.length<3){spawn(s,rng);s.nextArrival=3.5+rng()*2;}
  // A single narrow doorway. Queue outside while the previous visitor clears it.
  // Keep the original customer clock and sale calculation.
  const front=s.customers.find(c=>c.stage!=='leave'||c.x-(454+c.slot*37)<78);
  if(front)front.aisleTime=(front.aisleTime??0)+dt;
  for(const c of s.customers){
    const dest=454+c.slot*37;
    if(c.stage==='enter'){c.x=Math.max(dest,c.x-dt*47);if(c.x<=dest){c.stage='browse';c.timer=2.2;}}
    else if(c.stage==='browse'){
      c.timer-=dt;if(c.timer<=0){
        const i=s.shelf.findIndex(item=>item.kind===c.kind&&item.price<=c.budget);
        if(i>=0){const item=s.shelf.splice(i,1)[0];s.gold+=item.price;s.earned+=item.price;s.sold++;s.reputation++;c.bought=true;s.saleFlash=1;if(s.firstSale===null)s.firstSale=s.time;log(s,`${c.name} купил «${RECIPES[item.kind].name}» за ${item.price} золота.`);}
        else log(s,`${c.name} не нашёл подходящий товар.`);
        c.stage='leave';
      }
    }else c.x+=dt*65;
  }
  s.customers=s.customers.filter(c=>c.x<680||c.stage!=='leave');
}
export function step(s:State,realDt:number,rng:()=>number=Math.random){
  if(s.paused||!Number.isFinite(realDt)||realDt<=0)return;
  // All timers use the same simulation clock, including speed controls.
  let left=Math.min(realDt,2)*s.speed;
  while(left>1e-8){const dt=Math.min(.05,left);left-=dt;s.time+=dt;advanceExpeditions(s,dt);advanceForge(s,dt,rng);advanceCustomers(s,dt,rng);s.saleFlash=Math.max(0,s.saleFlash-dt);}
}

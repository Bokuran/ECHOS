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
  wood: { name:'Сумрачный лес', crew:'Лесорубы', cost:12, duration:12, reward:8, icon:'🌲' },
  leather: { name:'Охотничьи угодья', crew:'Охотники', cost:15, duration:16, reward:6, icon:'🐾' },
  ore: { name:'Старая шахта', crew:'Рудокопы', cost:18, duration:20, reward:9, icon:'⛏' },
} as const;
export const RESUPPLY_RESERVE=RESOURCES.reduce((n,k)=>n+EXPEDITIONS[k].cost,0);
export type Expedition = {resource:Resource; remaining:number};
export type Item = { id: number; kind: Kind; price: number };
export type Phase = 'smelt'|'forge'|'stock'|'idle';
export type Customer = { id:number; kind:Kind; name:string; budget:number; x:number; stage:'enter'|'browse'|'leave'; timer:number; bought:boolean; slot:number };
export type State = { time:number; gold:number; sold:number; crafted:number; level:number; reputation:number; speed:number; paused:boolean; selection:Kind|'auto'; kind:Kind; phase:Phase; elapsed:number; duration:number; shelf:Item[]; customers:Customer[]; nextArrival:number; serial:number; logs:string[]; saleFlash:number; firstSale:number|null; materials:Materials; expedition:Expedition|null; completedTrips:number; expeditionSpent:number; earned:number; upgradeSpent:number; gathered:Materials; consumed:Materials };
const NAMES = ['Страж','Путник','Охотница','Рыцарь','Алхимик'];
const MAX_STOCK=6;
export const START_MATERIALS:Readonly<Materials> = Object.freeze({wood:4,leather:3,ore:6});
const emptyMaterials=():Materials=>({wood:0,leather:0,ore:0});
export function log(s:State, message:string) { s.logs.unshift(message); s.logs=s.logs.slice(0,7); }
export function createState():State {
  return {time:0,gold:0,sold:0,crafted:0,level:1,reputation:0,speed:1,paused:false,selection:'auto',kind:'sword',phase:'idle',elapsed:0,duration:1,shelf:[],customers:[],nextArrival:1,serial:1,logs:['Кузница открылась. Унаследован стартовый запас: дерево 4, кожа 3, руда 6.'],saleFlash:0,firstSale:null,materials:{...START_MATERIALS},expedition:null,completedTrips:0,expeditionSpent:0,earned:0,upgradeSpent:0,gathered:emptyMaterials(),consumed:emptyMaterials()};
}
export function upgradeCost(s:State) { return 65*s.level; }
export function canUpgrade(s:State){return s.level<5&&s.gold>=upgradeCost(s)+RESUPPLY_RESERVE;}
export function upgrade(s:State) { const cost=upgradeCost(s); if(!canUpgrade(s))return false; s.gold-=cost;s.upgradeSpent+=cost;s.level++;log(s,`Кузница улучшена до уровня ${s.level}. Производство ускорилось.`); return true; }
export function progress(s:State) {return s.phase==='idle'?0:Math.min(1,s.elapsed/s.duration);}
export function hasMaterials(s:State,kind:Kind){return RESOURCES.every(k=>s.materials[k]>=RECIPES[kind].materials[k]);}
export function recipeCost(kind:Kind){return RESOURCES.filter(k=>RECIPES[kind].materials[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${RECIPES[kind].materials[k]}`).join(' · ');}
function candidates(s:State):Kind[]{return s.selection==='auto'? KINDS.map((_,i)=>KINDS[(s.crafted+i)%KINDS.length]):[s.selection];}
export function idleReason(s:State){
  if(s.shelf.length>=MAX_STOCK)return 'Витрина заполнена — ждём покупателей';
  if(candidates(s).some(k=>hasMaterials(s,k)))return 'Подготовка к плавке';
  const kind=candidates(s)[0];
  const missing=RESOURCES.filter(k=>s.materials[k]<RECIPES[kind].materials[k]).map(k=>RESOURCE_NAMES[k]).join(', ');
  return 'Не хватает: '+missing+(s.expedition?' · ждём отряд':' · отправьте вылазку');
}
export function expeditionBlockReason(s:State,resource:Resource):string|null{
  const route=EXPEDITIONS[resource];
  if(s.expedition)return 'Отряд уже в пути';
  if(s.gold<route.cost)return 'Не хватает золота';
  // Avoid spending the last coins on an unusable stockpile. A future return and
  // the existing goods must leave a route to at least one producible recipe.
  const future={...s.materials,[resource]:s.materials[resource]+route.reward};
  const revenue=s.shelf.reduce((n,i)=>n+i.price,0)+(s.phase==='idle'?0:RECIPES[s.kind].price+(s.level-1)*3);
  const cheapest=Math.min(...KINDS.map(kind=>RESOURCES.reduce((n,k)=>n+(future[k]<RECIPES[kind].materials[k]?EXPEDITIONS[k].cost:0),0)));
  if(s.gold-route.cost+revenue<cheapest)return 'Сохрани золото для недостающих материалов';
  return null;
}
export function sendExpedition(s:State,resource:Resource){
  if(expeditionBlockReason(s,resource))return false;
  const route=EXPEDITIONS[resource];s.gold-=route.cost;s.expeditionSpent+=route.cost;s.expedition={resource,remaining:route.duration};
  log(s,`${route.crew} отправились: ${route.name}. −${route.cost} золота.`);return true;
}
function advanceExpedition(s:State,dt:number){
  const trip=s.expedition;if(!trip)return;trip.remaining-=dt;
  if(trip.remaining>1e-8)return;
  const route=EXPEDITIONS[trip.resource];s.materials[trip.resource]+=route.reward;s.gathered[trip.resource]+=route.reward;s.completedTrips++;s.expedition=null;
  log(s,`${route.crew} вернулись: +${route.reward} (${RESOURCE_NAMES[trip.resource].toLowerCase()}).`);
}
function start(s:State) {
  if(s.shelf.length>=MAX_STOCK)return;
  const kind=candidates(s).find(k=>hasMaterials(s,k));if(!kind)return;
  const r=RECIPES[kind];
  for(const k of RESOURCES){s.materials[k]-=r.materials[k];s.consumed[k]+=r.materials[k];}
  s.kind=kind; s.phase='smelt'; s.elapsed=0;s.duration=3/(1+(s.level-1)*.18);
  log(s,`Плавка: ${r.name.toLowerCase()} (−${recipeCost(kind)}).`);
}
function advanceForge(s:State,dt:number) {
  if(s.phase==='idle'){start(s);return;}
  s.elapsed+=dt; if(s.elapsed<s.duration)return;
  const r=RECIPES[s.kind];s.elapsed=0;
  if(s.phase==='smelt'){s.phase='forge';s.duration=r.duration/(1+(s.level-1)*.18);}
  else if(s.phase==='forge'){s.phase='stock';s.duration=2;}
  else if(s.phase==='stock'){
    const price=r.price+Math.max(0,s.level-1)*3;
    s.shelf.push({id:s.serial++,kind:s.kind,price});s.crafted++;s.phase='idle';s.duration=1;log(s,`${r.name} готов. Цена: ${price} золота.`);
  }
}
function spawn(s:State,rng:()=>number) {
  if(s.customers.length>=3)return;
  // Half of visitors are drawn by goods currently on display; others have a specific wish.
  const desired=KINDS[Math.floor(rng()*KINDS.length)];const kind=s.shelf.length>0&&rng()<.5?s.shelf[Math.floor(rng()*s.shelf.length)].kind:desired;
  const id=s.serial++;
  const occupied=new Set(s.customers.map(c=>c.slot)); const slot=[0,1,2].find(i=>!occupied.has(i))!;
  s.customers.push({id,kind,name:NAMES[Math.floor(rng()*NAMES.length)],budget:RECIPES[kind].price+(s.level-1)*3+Math.floor(rng()*19)+3,x:655,stage:'enter',timer:0,bought:false,slot});
}
function advanceCustomers(s:State,dt:number,rng:()=>number) {
  s.nextArrival-=dt;if(s.nextArrival<=0&&s.customers.length<3){spawn(s,rng);s.nextArrival=3.5+rng()*2;}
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
  while(left>1e-8){const dt=Math.min(.05,left);left-=dt;s.time+=dt;advanceExpedition(s,dt);advanceForge(s,dt);advanceCustomers(s,dt,rng);s.saleFlash=Math.max(0,s.saleFlash-dt);}
}

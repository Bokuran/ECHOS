// Pure simulation. No engine or browser dependency.
export type Kind = 'sword' | 'armor' | 'ring';
export const RECIPES = {
  sword: { name: 'Железный меч', icon: '⚔', material: 8, price: 26, duration: 5 },
  armor: { name: 'Стальной доспех', icon: '⛨', material: 12, price: 39, duration: 7 },
  ring: { name: 'Медный перстень', icon: '◇', material: 5, price: 17, duration: 3.5 },
} as const;
export const KINDS: Kind[] = ['sword','armor','ring'];
export type Item = { id: number; kind: Kind; price: number };
export type Phase = 'smelt'|'forge'|'stock'|'idle';
export type Customer = { id:number; kind:Kind; name:string; budget:number; x:number; stage:'enter'|'browse'|'leave'; timer:number; bought:boolean; slot:number };
export type State = { time:number; gold:number; sold:number; crafted:number; level:number; reputation:number; speed:number; paused:boolean; selection:Kind|'auto'; kind:Kind; phase:Phase; elapsed:number; duration:number; shelf:Item[]; customers:Customer[]; nextArrival:number; serial:number; logs:string[]; saleFlash:number; firstSale:number|null };
const NAMES = ['Страж','Путник','Охотница','Рыцарь','Алхимик'];
const MAX_STOCK=6;
export function log(s:State, message:string) { s.logs.unshift(message); s.logs=s.logs.slice(0,7); }
export function createState():State {
  return {time:0,gold:85,sold:0,crafted:0,level:1,reputation:0,speed:1,paused:false,selection:'auto',kind:'sword',phase:'idle',elapsed:0,duration:1,shelf:[{id:1,kind:'ring',price:17}],customers:[],nextArrival:1,serial:2,logs:['Кузница открылась. Первый товар уже на витрине.'],saleFlash:0,firstSale:null};
}
export function upgradeCost(s:State) { return 65*s.level; }
export function upgrade(s:State) { const cost=upgradeCost(s); if(s.gold<cost)return false; s.gold-=cost;s.level++;log(s,`Кузница улучшена до уровня ${s.level}. Производство ускорилось.`); return true; }
export function progress(s:State) {return s.phase==='idle'?0:Math.min(1,s.elapsed/s.duration);}
function start(s:State) {
  if(s.shelf.length>=MAX_STOCK)return;
  const kind=s.selection==='auto'? KINDS[s.crafted%3]:s.selection;
  const r=RECIPES[kind]; if(s.gold<r.material)return;
  s.gold-=r.material; s.kind=kind; s.phase='smelt'; s.elapsed=0;s.duration=3/(1+(s.level-1)*.18);
  log(s,`Плавка: ${r.name.toLowerCase()} (−${r.material} золота).`);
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
  const kind=KINDS[Math.floor(rng()*KINDS.length)];const id=s.serial++;
  const occupied=new Set(s.customers.map(c=>c.slot)); const slot=[0,1,2].find(i=>!occupied.has(i))!;
  s.customers.push({id,kind,name:NAMES[Math.floor(rng()*NAMES.length)],budget:RECIPES[kind].price+Math.floor(rng()*19)+3,x:655,stage:'enter',timer:0,bought:false,slot});
}
function advanceCustomers(s:State,dt:number,rng:()=>number) {
  s.nextArrival-=dt;if(s.nextArrival<=0&&s.customers.length<3){spawn(s,rng);s.nextArrival=3.5+rng()*2;}
  for(const c of s.customers){
    const dest=454+c.slot*37;
    if(c.stage==='enter'){c.x=Math.max(dest,c.x-dt*47);if(c.x<=dest){c.stage='browse';c.timer=2.2;}}
    else if(c.stage==='browse'){
      c.timer-=dt;if(c.timer<=0){
        const i=s.shelf.findIndex(item=>item.kind===c.kind&&item.price<=c.budget);
        if(i>=0){const item=s.shelf.splice(i,1)[0];s.gold+=item.price;s.sold++;s.reputation++;c.bought=true;s.saleFlash=1;if(s.firstSale===null)s.firstSale=s.time;log(s,`${c.name} купил «${RECIPES[item.kind].name}» за ${item.price} золота.`);}
        else log(s,`${c.name} не нашёл подходящий товар.`);
        c.stage='leave';
      }
    }else c.x+=dt*65;
  }
  s.customers=s.customers.filter(c=>c.x<680||c.stage!=='leave');
}
export function step(s:State,realDt:number,rng:()=>number=Math.random){
  if(s.paused||!Number.isFinite(realDt)||realDt<=0)return;
  // Substeps make speed controls and testing deterministic.
  let left=Math.min(realDt,2)*s.speed;
  while(left>1e-8){const dt=Math.min(.05,left);left-=dt;s.time+=dt;advanceForge(s,dt);advanceCustomers(s,dt,rng);s.saleFlash=Math.max(0,s.saleFlash-dt);}
}

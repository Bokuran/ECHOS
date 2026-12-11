import Phaser from 'phaser';
import { createState, step, upgrade, upgradeCost, canUpgrade, progress, RECIPES, RESOURCES, RESOURCE_NAMES, EXPEDITIONS, RESUPPLY_RESERVE, recipeCost, idleReason, expeditionBlockReason, sendExpedition, type Resource, type Kind, type State } from './rules';
import './style.css';
const W=640,H=360;
let state:State=createState();
const el=(id:string)=>document.getElementById(id)!;
const hex=(c:number)=>c;
const palette=[0x8c9b81,0xa695bc,0xc0a270,0x829caa,0xb17e73];
const names:Record<Kind,string>={sword:'меч',armor:'броню',ring:'перстень'};
const phases={idle:'Ожидание свободной витрины или материалов',smelt:'Плавка слитка',forge:'Ковка',stock:'Перенос на витрину'};
function fill(g:Phaser.GameObjects.Graphics,c:number,x:number,y:number,w:number,h:number,alpha=1){g.fillStyle(hex(c),alpha);g.fillRect(Math.round(x),Math.round(y),w,h);}
function ellipse(g:Phaser.GameObjects.Graphics,c:number,x:number,y:number,w:number,h:number,alpha=1){g.fillStyle(c,alpha);g.fillEllipse(x,y,w,h);}
function line(g:Phaser.GameObjects.Graphics,c:number,x:number,y:number,x2:number,y2:number,width=1){g.lineStyle(width,c,1);g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokePath();}
function item(g:Phaser.GameObjects.Graphics,k:Kind,x:number,y:number,z=1){const r=(c:number,dx:number,dy:number,w:number,h:number)=>fill(g,c,x+dx*z,y+dy*z,w*z,h*z);if(k==='sword'){r(0x9ca9aa,-2,-19,4,26);r(0xe3e6cf,-2,-19,1,25);r(0xc69b56,-8,6,16,3);r(0x7d492c,-2,9,4,9);r(0xc69b56,-3,17,6,3);}else if(k==='armor'){r(0x52646b,-11,-13,22,25);r(0x9aafb1,-16,-11,32,8);r(0xb5c4c0,-10,-12,20,19);r(0x677c83,-7,-13,14,4);r(0x576a75,-9,4,18,3);r(0xa98250,-12,10,24,3);}else{ellipse(g,0xe6bc69,x,y,18*z,18*z);ellipse(g,0x4c3827,x,y,12*z,12*z);r(0x78b5bb,-4,-12,8,7);r(0xbce7df,-3,-12,3,3);}}
function person(g:Phaser.GameObjects.Graphics,x:number,y:number,c:number,walking:boolean,t:number,smith=false,hammer=false){const bob=walking?Math.round(Math.sin(t*11)*2):0;const foot=walking?Math.round(Math.sin(t*9)*4):0;const p=(color:number,dx:number,dy:number,w:number,h:number)=>fill(g,color,x+dx,y+dy+bob,w,h);ellipse(g,0x151514,x,y,32,8,.55);p(0x292628,-10,-21,8,16+foot);p(0x292628,2,-21,8,16-foot);p(0x503d31,-13,-6+foot,12,6);p(0x503d31,2,-6-foot,12,6);p(0x302d28,-15,-47,30,30);p(c,-13,-45,26,27);p(c,-20,-42,7,18);p(c,13,-42,7,18);p(0xc69a75,-19,-25,7,7);p(0xc69a75,13,-25,7,7);p(0x6a4731,-10,-66,20,21);p(0xd0a47c,-9,-63,18,17);p(0xf0c298,-7,-62,5,7);p(0x43332a,-10,-66,20,5);p(0x3c3028,4,-55,2,2);if(smith){p(0x71492f,-9,-44,18,27);p(0xa47549,-6,-43,12,23);p(0x503726,-9,-19,18,3);p(0x815b3a,-9,-50,18,6);if(hammer){const a=Math.sin(t*10)*1.0;const hx=x+18+Math.cos(a)*21,hy=y-37+Math.sin(a)*24;line(g,0xa67c4e,x+17,y-30,hx,hy,4);fill(g,0xaeb4b1,hx-6,hy-8,14,9);fill(g,0xd1d2c7,hx-6,hy-8,14,2);}}else{p(0x464035,-14,-65,28,5);p(c,-10,-70,20,6);p(0x9f865f,-10,-20,20,3);}}
class ForgeScene extends Phaser.Scene {
  private background!:Phaser.GameObjects.Graphics;
  private live!:Phaser.GameObjects.Graphics;
  private labels:Phaser.GameObjects.Text[]=[];
  private lastHud=0;
  constructor(){super('forge');}
  create(){
    this.background=this.add.graphics();this.live=this.add.graphics().setDepth(1);
    this.drawRoom();
    const text=(x:number,y:number,s:string,size=10)=>this.add.text(x,y,s,{fontFamily:'monospace',fontSize:`${size}px`,color:'#e4c594',stroke:'#211c18',strokeThickness:3}).setOrigin(.5).setDepth(2);
    text(90,67,'ПЕЧЬ');text(254,67,'НАКОВАЛЬНЯ');text(458,67,'ВИТРИНА');text(595,67,'ВХОД');
    for(let i=0;i<3;i++)this.labels.push(text(0,0,'',9));
    el('engine').textContent='Phaser '+Phaser.VERSION;
    renderUI();
  }
  drawRoom(){const g=this.background;
    fill(g,0x272728,0,0,W,H);fill(g,0x363332,0,0,W,250);
    for(let y=26;y<242;y+=22){for(let x=-30;x<W;x+=46){const xx=x+(Math.floor(y/22)%2)*23;fill(g,((x+y)%3===0?0x403b36:0x393631),xx,y,44,20);fill(g,0x2d2c29,xx,y+20,44,2);}}
    fill(g,0x42322b,0,0,W,29);fill(g,0x6d5038,0,23,W,6);
    for(const x of [8,183,371,550,628]){fill(g,0x352820,x,29,12,225);fill(g,0x6d4b31,x+2,29,4,225);}
    fill(g,0x514132,0,248,W,112);
    for(let y=248;y<H;y+=18){fill(g,0x342b24,0,y,W,2);for(let x=(y%36===0?0:-35);x<W;x+=72){fill(g,0x6a533b,x+1,y+2,70,15);fill(g,0x785e42,x+4,y+3,42,1);fill(g,0x49392d,x,y,2,18);}}
    // Furnace and soot-stained chimney.
    fill(g,0x222423,58,29,63,85);for(let y=36;y<110;y+=14)fill(g,0x4e4b42,61,y,57,11);
    fill(g,0x363a36,30,112,123,127);fill(g,0x666456,40,120,103,109);fill(g,0x4d4e46,48,127,87,94);
    for(let y=128;y<226;y+=18){fill(g,0x777368,43,y,16,14);fill(g,0x777368,126,y,14,14);}
    fill(g,0x161b1c,62,151,59,61);fill(g,0x22201d,68,143,47,10);fill(g,0x111618,70,163,43,48);fill(g,0x95836b,30,229,123,9);
    // Tool rack and anvil.
    fill(g,0x514031,206,92,128,63);fill(g,0x795b3e,208,92,124,5);
    for(let x=220;x<324;x+=24){line(g,0x9a825d,x,103,x,141,3);fill(g,0x919b97,x-7,102,14,8);}
    fill(g,0x5d402c,239,221,35,39);fill(g,0x8e6945,242,222,7,36);fill(g,0x353c3d,228,206,60,15);fill(g,0x9caba8,221,199,76,8);fill(g,0x667474,230,207,54,10);fill(g,0x353d40,250,214,21,10);
    // Counter and merchandise rack.
    fill(g,0x231e19,398,82,129,130);fill(g,0x64472f,402,83,121,7);fill(g,0x61452f,401,87,7,124);fill(g,0x61452f,517,87,7,124);for(const y of [145,198]){fill(g,0x8c6947,405,y,115,7);fill(g,0x493322,405,y+7,115,5);}
    fill(g,0x37291e,396,216,135,49);fill(g,0x906744,391,211,145,9);for(let x=405;x<525;x+=25){fill(g,0x765034,x,222,19,38);fill(g,0x503a29,x,224,2,32);}
    // Open doorway and street.
    fill(g,0x1d282c,560,94,67,155);fill(g,0x46584e,568,143,51,106);fill(g,0x293d39,568,161,51,88);fill(g,0x82775c,568,233,51,16);fill(g,0x6b4c34,554,87,8,164);fill(g,0x6b4c34,624,87,8,164);fill(g,0x79553b,554,87,78,9);
    // Lanterns.
    for(const x of [166,351,538]){line(g,0x9e7950,x,36,x,71,2);ellipse(g,0xf2a64e,x,81,35,48,.09);fill(g,0x4e3825,x-8,71,16,20);fill(g,0xe9a64c,x-5,75,10,13);fill(g,0xffd98a,x-3,77,5,8);}
  }
  update(_time:number,delta:number){
    step(state,Math.min(delta/1000,.1));const s=state,g=this.live,t=s.time,p=progress(s);g.clear();
    // Warm flickering embers and glowing ingot.
    const flicker=(Math.sin(t*9)+1)/2;
    ellipse(g,0xf19740,91,182,115,106,.08+flicker*.05);fill(g,0xb84724,71,196,42,12);
    for(let i=0;i<7;i++){const h=10+Math.round((Math.sin(t*7+i*2)+1)*7);fill(g,i%2?0xf9ac4b:0xe67834,73+i*5,199-h,5,h);fill(g,0xffd88a,73+i*5,200-h/2,3,h/2);}
    if(s.phase==='smelt'){fill(g,0xf7a654,82,186,18,7);fill(g,0xffdd95,82,186,18,2);}
    if(s.phase==='forge'){fill(g,0xeb9c51,246,193,23,5);fill(g,0xffd692,246,192,23,2);for(let i=0;i<13;i++){const f=(t*2+i*.13)%1;const dx=(i%2?1:-1)*f*(12+i*2);fill(g,i%3?0xffbe5b:0xffe6a3,258+dx,192-f*34+f*f*20,2,2,1-f);}}
    const sx=s.phase==='smelt'?164:s.phase==='stock'?218+190*p:204;
    person(g,sx,268,0x617b85,s.phase==='stock',t,true,s.phase==='forge');if(s.phase==='stock')item(g,s.kind,sx+20,233,.65);
    s.shelf.forEach((v,i)=>item(g,v.kind,424+(i%3)*38,126+Math.floor(i/3)*53,.8));
    const customers=[...s.customers].sort((a,b)=>a.slot-b.slot);customers.forEach((c,i)=>{const y=300+c.slot*11;person(g,c.x,y,palette[c.id%palette.length],c.stage!=='browse',t+c.id);if(c.bought&&c.stage==='leave')item(g,c.kind,c.x+20,y-25,.5);const l=this.labels[i];l.setPosition(c.x,y-81).setText(c.stage==='browse'?'Ищет '+names[c.kind]:c.bought?'+ Покупка':'').setVisible(true);});this.labels.slice(customers.length).forEach(l=>l.setVisible(false));
    if(s.expedition){
      const route=EXPEDITIONS[s.expedition.resource],q=1-s.expedition.remaining/route.duration;
      if(q<.18||q>.82){const returning=q>.82;const travel=returning?(q-.82)/.18:q/.18;const ex=returning?655-travel*100:555+travel*100;
        person(g,ex,347,0x897e56,true,t+.3);person(g,ex-22,344,0x637b58,true,t+.9);
        if(returning){fill(g,0x92704a,ex-5,315,14,13);fill(g,0xc0a575,ex-4,316,12,4);}
      }
    }
    if(s.saleFlash>0)ellipse(g,0xffd181,461,232,140,51,.13*s.saleFlash);
    if(_time-this.lastHud>200){renderUI();this.lastHud=_time;}
  }
}
const resourceIcons:Record<Resource,string>={wood:'🪵',leather:'▧',ore:'◆'};
function initExpeditionUI(){
  el('materials').innerHTML=RESOURCES.map(k=>`<div class="material" id="material-${k}"><small>${resourceIcons[k]} ${RESOURCE_NAMES[k]}</small><b id="amount-${k}">0</b></div>`).join('');
  el('routes').innerHTML=RESOURCES.map(k=>{const r=EXPEDITIONS[k];return `<article class="route-card" id="route-${k}"><b>${r.icon} ${r.name}</b><small>+${r.reward} ${RESOURCE_NAMES[k].toLowerCase()} · ${r.duration} с</small><button data-expedition="${k}">Отправить · ${r.cost} ◈</button><div class="route-note" id="note-${k}"></div></article>`;}).join('');
  document.querySelectorAll<HTMLButtonElement>('[data-expedition]').forEach(b=>b.onclick=()=>{sendExpedition(state,b.dataset.expedition as Resource);renderUI();});
}
function renderSupply(){
  const s=state;const trip=s.expedition;
  for(const k of RESOURCES){
    el('amount-'+k).textContent=String(s.materials[k]);el('material-'+k).classList.toggle('empty-stock',s.materials[k]===0);
    const r=EXPEDITIONS[k],reason=expeditionBlockReason(s,k),b=document.querySelector<HTMLButtonElement>(`[data-expedition="${k}"]`)!;
    b.disabled=reason!==null;b.textContent=trip?.resource===k?'В пути…':`Отправить · ${r.cost} ◈`;
    el('route-'+k).classList.toggle('active-route',trip?.resource===k);el('note-'+k).textContent=trip?.resource===k?'Отряд собирает материалы':reason??'';
  }
  el('trip-count').textContent=`Вылазок: ${s.completedTrips}`;
  el('trip-status').textContent=trip?`${EXPEDITIONS[trip.resource].crew} · возвращение через ${Math.max(1,Math.ceil(trip.remaining))} с`:'Отряд свободен. Выбери маршрут.';
  el('trip-progress').style.width=trip?`${100*(1-trip.remaining/EXPEDITIONS[trip.resource].duration)}%`:'0%';
  el('recipe-cost').textContent=s.selection==='auto'?'Авто: кузнец выбирает доступный рецепт.':recipeCost(s.selection);
  el('reserve').textContent=`Выручка: ${s.earned} ◈ · вылазки: ${s.expeditionSpent} ◈. Для улучшения сохраняется резерв ${RESUPPLY_RESERVE} ◈ на снабжение.`;
  document.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(b=>{if(b.dataset.kind!=='auto')b.title=recipeCost(b.dataset.kind as Kind);});
}
function renderUI(){renderSupply();const s=state;el('wallet').innerHTML=[['Золото',s.gold],['Продано',s.sold],['Репутация',s.reputation],['Ур. кузницы',s.level]].map(([k,v])=>`<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('');el('status').textContent=(s.paused?'Пауза · ':'')+(s.phase==='idle'?idleReason(s):phases[s.phase]+' · '+RECIPES[s.kind].name+' · '+Math.floor(progress(s)*100)+'%');el('progress').style.width=`${progress(s)*100}%`;el('count').textContent=`${s.shelf.length}/6`;el('shelf').innerHTML=s.shelf.length?s.shelf.map(i=>`<div class="item"><span class="ico">${RECIPES[i.kind].icon}</span><div><b>${RECIPES[i.kind].name}</b><small>На продажу</small></div><span class="price">${i.price} ◈</span></div>`).join(''):'<div class="empty">Витрина пуста. Кузнец готовит новый товар.</div>';el('customers').innerHTML=s.customers.length?s.customers.map(c=>`<div class="person"><div><b>${c.name}</b><small>${c.stage==='enter'?'Входит':c.stage==='browse'?'Ищет '+names[c.kind]:c.bought?'Уходит с покупкой':'Уходит без покупки'} · ${c.budget} ◈</small></div></div>`).join(''):'<div class="empty">Ждём посетителей.</div>';el('log').innerHTML=s.logs.map(l=>`<p>${l}</p>`).join('');el('pause').textContent=s.paused?'Продолжить':'Пауза';const up=el('upgrade') as HTMLButtonElement;up.disabled=!canUpgrade(s);up.textContent=s.level>=5?'Макс. уровень':`Улучшить · ${upgradeCost(s)} ◈`;el('debug').textContent=`Создано: ${s.crafted} · Первая продажа: ${s.firstSale===null?'—':s.firstSale.toFixed(1)+' с'}`;document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===s.speed));document.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(b=>b.classList.toggle('active',b.dataset.kind===s.selection));}
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(b=>b.onclick=()=>{state.speed=Number(b.dataset.speed);renderUI();});document.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(b=>b.onclick=()=>{state.selection=b.dataset.kind as Kind|'auto';renderUI();});el('pause').onclick=()=>{state.paused=!state.paused;renderUI();};el('upgrade').onclick=()=>{upgrade(state);renderUI();};el('reset').onclick=()=>{state=createState();renderUI();};
initExpeditionUI();
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width:W,height:H,backgroundColor:'#272728',pixelArt:true,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:[ForgeScene]});
Object.assign(window,{game,echos:{getState:()=>state,advance:(seconds:number)=>{for(let i=0;i<seconds;i+=.1)step(state,.1);renderUI();},sendExpedition:(resource:Resource)=>{const sent=sendExpedition(state,resource);renderUI();return sent;}}});

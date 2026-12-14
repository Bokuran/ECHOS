/// <reference types="vite/client" />
import Phaser from 'phaser';
import { type State, type Kind } from './rules';
import { CELL, FOOT, ITEM_FRAME, forgeVisual, customerVisual } from './forge-art-layout';
const files=import.meta.glob<string>('./art/*.webp',{eager:true,query:'?url',import:'default'});
const roomUrl=files['./art/forge-room.webp'];
const atlasUrl=files['./art/forge-atlas.webp'];
const ROOM='echos-forge-room',ATLAS='echos-forge-atlas';
const readyFiles=!!roomUrl&&!!atlasUrl;
export function forgeItemIcon(kind:Kind,fallback:string){
  if(!readyFiles)return fallback;
  const f=ITEM_FRAME[kind],x=(f%5*CELL+CELL/2)*.625,y=(Math.floor(f/5)*CELL+CELL/2)*.625;
  return `<span class="atlas-icon" aria-hidden="true" style="background-image:url('${atlasUrl}');background-position:${20-x}px ${20-y}px"></span>`;
}
export class ForgeArt {
  private all:Phaser.GameObjects.Image[]=[];
  private room:Phaser.GameObjects.Image;
  private smith:Phaser.GameObjects.Image;
  private fire:Phaser.GameObjects.Image;
  private anvil:Phaser.GameObjects.Image;
  private carried:Phaser.GameObjects.Image;
  private metal:Phaser.GameObjects.Image;
  private shelf:Phaser.GameObjects.Image[];
  private customers:Phaser.GameObjects.Image[];
  private purchases:Phaser.GameObjects.Image[];
  private crew:Phaser.GameObjects.Image[];
  private cargo:Phaser.GameObjects.Image[];
  constructor(private scene:Phaser.Scene){
    this.room=scene.add.image(0,0,ROOM).setOrigin(0).setDisplaySize(640,360).setDepth(0);this.all.push(this.room);
    this.fire=this.sprite(17,1);
    this.shelf=Array.from({length:6},()=>this.sprite(21,2,true));
    this.smith=this.sprite(0,4);
    this.anvil=this.sprite(29,5);
    this.metal=this.sprite(24,6,true);
    this.carried=this.sprite(24,6,true);
    this.crew=Array.from({length:5},()=>this.sprite(25,7));
    this.cargo=Array.from({length:5},()=>this.sprite(24,8,true));
    this.customers=Array.from({length:3},()=>this.sprite(25,9));
    this.purchases=Array.from({length:3},()=>this.sprite(21,10,true));
    this.hide();
  }
  static preload(scene:Phaser.Scene){
    if(!readyFiles)return;
    scene.load.image(ROOM,roomUrl);
    scene.load.spritesheet(ATLAS,atlasUrl,{frameWidth:CELL,frameHeight:CELL});
  }
  static available(scene:Phaser.Scene){return readyFiles&&scene.textures.exists(ROOM)&&scene.textures.exists(ATLAS);}
  private sprite(frame:number,depth:number,center=false){
    const o=this.scene.add.image(0,0,ATLAS,frame).setOrigin(.5,center?.5:FOOT).setDepth(depth).setVisible(false);
    this.all.push(o);return o;
  }
  private pose(o:Phaser.GameObjects.Image,frame:number,x:number,y:number,scale=1,flip=false,alpha=1){
    o.setFrame(frame).setPosition(Math.round(x),Math.round(y)).setScale(scale).setFlipX(flip).setAlpha(alpha).setVisible(true);
  }
  hide(){for(const o of this.all)o.setVisible(false);}
  draw(s:State,g:Phaser.GameObjects.Graphics){
    this.hide();this.room.setVisible(true);g.clear();g.setDepth(11);
    const t=s.time,p=forgeVisual(s);
    this.pose(this.fire,17+Math.floor(t*7)%4,114,208,1.1,false,.93+.07*Math.sin(t*7));
    // Stock on the three real wooden shelves, not a baked decoration.
    s.shelf.forEach((v,i)=>{if(i<6)this.pose(this.shelf[i],ITEM_FRAME[v.kind],417+(i%2)*50,109+Math.floor(i/2)*32,.48);});
    this.pose(this.smith,p.frame,p.x,p.y,1,p.flip);
    if(p.behindAnvil)this.pose(this.anvil,29,265,280);
    if(p.carried)this.pose(this.carried,ITEM_FRAME[p.carried],p.x+(p.flip?-16:16),p.y-54,.65);
    if(s.phase==='forge'){
      this.pose(this.metal,24,265,198,.34);
      // A brief hot burst is synchronized to the actual strike frame.
      if(p.impact){g.fillStyle(0xffcf76,.85);for(let i=0;i<8;i++){const f=(s.elapsed*9+i*.12)%1;const dx=(i%2?1:-1)*f*(10+i*2);g.fillRect(Math.round(265+dx),Math.round(198-f*29+f*f*10),2,2);}}
    }
    const customers=[...s.customers].sort((a,b)=>a.slot-b.slot);
    customers.forEach((c,i)=>{
      const v=customerVisual(c.x,c.slot),walking=c.stage!=='browse',alpha=Math.max(0,Math.min(1,(656-v.x)/32));
      const bob=walking?Math.sin(t*10+c.id)*1.6:Math.sin(t*2+c.id)*.4;
      this.pose(this.customers[i],25+c.id%4,v.x,v.y+bob,.88,c.stage!=='leave',alpha);
      if(c.bought&&c.stage==='leave')this.pose(this.purchases[i],ITEM_FRAME[c.kind],v.x+15,v.y-43+bob,.43,false,alpha);
    });
    let count=0;
    for(const trip of s.expeditions){
      const q=1-trip.remaining/trip.duration;
      if(q>=.18&&q<=.82)continue;
      if(count>=this.crew.length)break;
      const returning=q>.82,f=returning?(q-.82)/.18:q/.18;
      const x=returning?655-f*73:582+f*73,y=279-count*4;
      const a=Math.max(0,Math.min(.9,(655-x)/25));
      // Temporary expedition representations until dedicated class art arrives.
      const frame=trip.resource==='wood'?25:trip.resource==='ore'?26:27;
      this.pose(this.crew[count],frame,x,y+Math.sin(t*10+count)*1.5,.76,returning,a);
      if(returning)this.pose(this.cargo[count],24,x-13,y-43,.35,false,a);
      count++;
    }
    if(s.saleFlash>0){g.fillStyle(0xffce75,.11*s.saleFlash);g.fillEllipse(485,235,112,41);}
  }
}

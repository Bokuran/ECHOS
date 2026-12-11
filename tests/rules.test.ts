import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createState,step,upgrade,upgradeCost,RECIPES} from '../src/rules.ts';
const tick=(s:ReturnType<typeof createState>,seconds:number,rng=()=>0)=>{for(let t=0;t<seconds;t+=.1)step(s,.1,rng);};
test('smelt -> forge -> stock consumes gold and creates stock',()=>{const s=createState();s.nextArrival=999;tick(s,.1);assert.equal(s.phase,'smelt');assert.equal(s.gold,85-RECIPES.sword.material);tick(s,3.2);assert.equal(s.phase,'forge');tick(s,5.1);assert.equal(s.phase,'stock');tick(s,2.1);assert.ok(s.shelf.some(i=>i.kind==='sword'));assert.equal(s.crafted,1);});
test('autonomous shoppers buy available matching items',()=>{const s=createState();s.selection='sword';tick(s,120);assert.ok(s.sold>0);assert.ok(s.firstSale!==null);assert.equal(s.reputation,s.sold);assert.ok(s.gold>=0);assert.ok(s.shelf.length<=6);});
test('upgrade uses gold; insufficient funds reject',()=>{const s=createState();const cost=upgradeCost(s);assert.equal(upgrade(s),true);assert.equal(s.gold,85-cost);assert.equal(s.level,2);assert.equal(upgrade(s),false);});
test('pause, speed and reset state',()=>{const s=createState();s.paused=true;step(s,1);assert.equal(s.time,0);s.paused=false;s.speed=4;step(s,1);assert.ok(Math.abs(s.time-4)<1e-7);assert.equal(createState().time,0);});
test('full shelf does not destroy stock',()=>{const s=createState();s.shelf=Array.from({length:6},(_,id)=>({id,kind:'ring',price:17}));s.nextArrival=999;tick(s,30);assert.equal(s.shelf.length,6);assert.equal(s.gold,85);assert.equal(s.phase,'idle');});

import assert from 'node:assert/strict';
import test from 'node:test';
import {CALM_MAX,createCombat,distanceToRaccoon,stepCombat} from './combat.js';

const stand={x:2,y:0,z:-41.5};
function run(input,{seconds=30,player=()=>stand,initial=createCombat()}={}) {
  let result={state:initial,events:[],outcome:null};
  const all=[];
  for(let n=0;n<seconds*60 && result.outcome===null;n++) {
    result=stepCombat(result.state,1/60,player(n/60),typeof input==='function'?input(n/60,result.state):input);
    all.push(...result.events);
  }
  return {...result,events:all};
}

test('holding the primary repeats without charge and wins alone at a steady pace', () => {
  const r=run({primary:true});
  assert.equal(r.outcome,'victory');
  assert.ok(r.events.filter(e=>e.type==='special-start').length===0);
  assert.equal(r.state.specials,0);
  assert.ok(r.state.shots>=2,'each tap of a held key fires repeated notes');
  assert.ok(r.state.time>10 && r.state.time<25,'free attacks finish, but slower than a charged kit');
  assert.equal(r.state.calm,CALM_MAX);
  assert.ok(r.state.hitsTaken>0,'standing still still teaches the ground pulse');
});

test('charge is spent on a pressed special, not held, and recovers again', () => {
  let state={...createCombat(),charge:2};
  let result=stepCombat(state,1/60,stand,{primary:false,special:true});
  assert.equal(result.state.specials,1);
  assert.ok(result.state.charge>=1&&result.state.charge<1.02,'one banked segment was spent');
  const held=result;
  result=stepCombat(held.state,1/60,stand,{primary:false,special:true});
  assert.equal(result.state.specials,1,'holding K does not spend another segment');
  result=run({primary:false,special:true},{seconds:2,initial:createCombat()});
  assert.equal(result.state.specials,0,'an empty meter denies a special');
  assert.ok(result.events.some(e=>e.type==='denied'&&e.reason==='charge'));
});

test('passive charge restores a full special within ten seconds', () => {
  const r=run({},{seconds:12,player:()=>({x:6,y:0,z:-41.5})});
  assert.equal(r.outcome,null,'no passive damage');
  assert.ok(r.state.charge>=1,'a second banked segment is available without landing hits');
  assert.ok(r.state.charge<=2);
});

test('jumping or leaving the pulse circle avoids damage; standing inside loses calm', () => {
  const pulseAt=2.63;
  const stay=run({primary:true},{seconds:pulseAt,player:()=>stand});
  const jumped=run({primary:true},{seconds:pulseAt,player:t=>({...stand,y:t>2.58?0.7:0})});
  const away=run({},{seconds:pulseAt,player:t=>({x:t>2.58?6:2,y:0,z:-41.5})});
  assert.equal(stay.state.hitsTaken,1);
  const hit=stay2=>stay2.state.calm+5;
  assert.ok(Math.abs(hit(stay)-jumped.state.calm)<2.5,'standing inside loses calm instead of taking the dodge bonus');
  assert.equal(jumped.state.hitsTaken,0);
  assert.equal(away.state.hitsTaken,0);
  assert.ok(jumped.events.some(e=>e.type==='pulse-dodge'));
});

test('leaving the arena withdraws safely without reward or damage', () => {
  const r=run({},{seconds:1,player:()=>({x:2,y:0,z:-54})});
  assert.equal(r.outcome,'withdraw');
  assert.equal(r.state.calm,0);
  assert.ok(distanceToRaccoon(2,-54)>9);
});

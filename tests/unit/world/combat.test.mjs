import assert from 'node:assert/strict';
import {test} from 'vitest';
import {CALM_MAX,VOLLEYS,combatView,createCombat,distanceToRaccoon,stepCombat} from '../../../src/scene/combat.js';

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

// A careful player: hops when a ring under her is about to pop.
function hopper() {
  let y=0,vy=0;
  return state=>{
    const due=state.pulses.some(p=>!p.resolved && Math.hypot(p.x-stand.x,p.z-stand.z)<p.radius && state.rules.telegraph-p.age<.16);
    if(y===0 && due) vy=6.2;
    vy-=20/60; y=Math.max(0,y+vy/60); if(y===0) vy=0;
    return {...stand,y};
  };
}
function fight(rules,{dodge}) {
  let result={state:createCombat(rules),events:[],outcome:null}; const all=[], hop=hopper();
  for(let n=0;n<90*60 && result.outcome===null;n++) {
    result=stepCombat(result.state,1/60,dodge?hop(result.state):stand,{primary:true});
    all.push(...result.events);
  }
  return {...result,events:all};
}

test('every pattern can be beaten by hopping, and a boss beats anyone who ignores the rings',()=>{
  for(const volley of Object.keys(VOLLEYS)) {
    const rules={volley,hearts:5,mercy:1,goal:160,gap:1.5,secondWind:true};
    const careful=fight(rules,{dodge:true}), careless=fight(rules,{dodge:false});
    assert.equal(careful.outcome,'victory',`${volley} is fair`);
    assert.equal(careless.outcome,'defeat',`${volley} matters`);
    assert.equal(careless.state.hearts,0);
    assert.equal(careless.events.at(-1).type,'defeat');
  }
});

test('the first volley is always a single ring, and a boss gets one second wind',()=>{
  const r=fight({volley:'chain',hearts:Infinity,goal:160,secondWind:true},{dodge:true});
  const starts=r.events.filter(e=>e.type==='pulse-start');
  const popped=r.events.findIndex(e=>e.type==='pulse-burst');
  assert.equal(r.events.slice(0,popped).filter(e=>e.type==='pulse-start').length,1);
  assert.ok(starts.length>4);
  assert.equal(r.events.filter(e=>e.type==='second-wind').length,1);
});

test('mercy stops overlapping rings from taking two hearts at once, and a chorus gives one back',()=>{
  let state={...createCombat({hearts:5,mercy:1,comfort:1}),hearts:3,charge:1};
  state.pulses=[1,2].map(id=>({id,x:stand.x,z:stand.z,radius:2,age:.99,hit:false,resolved:false}));
  let result=stepCombat(state,1/60,stand,{});
  assert.equal(result.state.hearts,2);
  result=stepCombat(result.state,1/60,stand,{special:true});
  for(let n=0;n<30;n++) result=stepCombat(result.state,1/60,stand,{});
  assert.equal(result.state.hearts,3);
  assert.equal(combatView(result.state).heartsMax,5);
});

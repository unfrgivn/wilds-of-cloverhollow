import assert from 'node:assert/strict';
import test from 'node:test';
import {createBody,createWorld,stepBody} from './physics.js';

test('jumping rises cleanly, ignores air jumps and lands once', () => {
  const world=createWorld(),body=createBody({x:0,z:4});
  let peak=0,landings=0,jumps=0;
  for(let i=0;i<120;i++) {
    stepBody(world,body,1/60,{jump:true});
    peak=Math.max(peak,body.y);
    jumps+=Number(body.justJumped);
    landings+=Number(body.justLanded);
  }
  assert.ok(peak>.7 && peak<1.2,'a single readable hop');
  assert.equal(jumps,1,'holding jump does not bounce continuously');
  assert.equal(landings,1);
  assert.equal(body.grounded,true);
  assert.equal(body.y,0);
});

test('a second airborne press does not create a double jump', () => {
  const world=createWorld(),body=createBody({x:0,z:4});
  stepBody(world,body,1/60,{jump:true});
  stepBody(world,body,1/60,{jump:false});
  const rising=body.vy;
  for(let i=0;i<10;i++) stepBody(world,body,1/60,{jump:i===4});
  assert.ok(body.vy<rising,'gravity still acts after the second press');
  assert.equal(body.grounded,false);
});

test('swept collision holds at blocks, the fountain and bridge mouth', () => {
  const world=createWorld({blocks:[[0,0,2.57],[4,-32,.8]]}),body=createBody({x:-4,z:0});
  for(let i=0;i<120;i++) stepBody(world,body,1/30,{moveX:1,sprint:true});
  assert.ok(Math.abs(body.x+2.87)<.08,'stops outside the fountain at a sprint');
  body.x=-4;body.z=0;
  for(let i=0;i<120;i++) stepBody(world,body,1/30,{moveX:1,moveZ:-1,sprint:true});
  assert.ok(Math.hypot(body.x,body.z)<=7.95,'stays inside the plaza');
  body.x=0;body.z=-16;
  for(let i=0;i<90;i++) stepBody(world,body,1/30,{moveZ:-1,sprint:true});
  assert.ok(body.z<-24.5 && Math.abs(body.x)<.04,'crosses the bridge');
});

test('small variable frames and large stalls preserve bounded movement', () => {
  const world=createWorld(),a=createBody({x:-2,z:4}),b=createBody({x:-2,z:4});
  for(let i=0;i<120;i++) stepBody(world,a,1/60,{moveX:1});
  for(let i=0;i<12;i++) stepBody(world,b,1/6,{moveX:1});
  assert.ok(b.x+2>0 && b.x+2<=12*.1*3.3+1e-6,'excess frame time is clamped, not teleported');
  assert.ok(Math.abs(a.x-(-2)-6.6)<.05,'normal frames cover the same distance');
  assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y)&&Number.isFinite(b.z));
});

import * as T from 'three';
import {actor} from './party.js';
import {arenaStage} from './arena-stage.js';
import {makePerson} from './scene-kit.js';
import {disposeStage} from './stage.js';
import {createCritterModel} from './critter-models.js';
import {combatFx} from './combat-fx.js';
import {RACCOON, ARENA_RADIUS, createCombat, combatView, stepCombat} from './combat.js';
import {FIXED_STEP, moveInput} from './campaign-math.js';

// Fae and Maddie have full actors. Friends who join later are townsfolk or
// befriended critter models that learn to walk beside them. Same draw call.
export function companion(scene, {id, species}) {
  if (id === 'maddie') return actor(scene, id);
  const root = new T.Group();
  scene.add(root);
  if (species) {
    const model = createCritterModel(species, root);
    model.root.scale.setScalar(.62);
    return {root, pos: root.position, reset() {}, draw(dx, dz, t, dt = 1 / 60) {
      const moving = Math.hypot(dx, dz) > 1e-4;
      model.root.position.y = moving ? Math.abs(Math.sin(t * 9)) * .09 : 0;
      model.draw(t, 1, {x: moving ? dx : 0, z: moving ? dz : 0, dt});
    }};
  }
  const body = makePerson({id});
  root.add(body);
  let step = 0, move = 0;
  return {root, pos: root.position, reset() { step = move = 0; }, draw(dx, dz, t, dt = 1 / 60, pose = {}) {
    const distance = Math.hypot(dx, dz);
    const want = Number.isFinite(pose.faceYaw) ? pose.faceYaw : distance > 1e-5 ? Math.atan2(dx, dz) : root.rotation.y;
    const turn = want - root.rotation.y;
    root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-19 * dt));
    const speed = dt > 0 ? distance / dt : 0;
    move += (Math.min(1, speed / 1.5) - move) * (1 - Math.exp(-dt * 9));
    step += distance * 3.4;
    body.userData.animate?.(t, Math.sin(step) * move);
  }};
}

// Keep the sandbox coordinate system local. The campaign party stays at its
// collision-tested approach point while this scene owns movement and effects.
export function createArena() {
  // Everyone in the fight, moved whole from one stage to the next.
  const cast = new T.Group(); cast.name = 'cast';
  const fx = combatFx(cast), fae = actor(cast, 'fae'), friends = new Map(), {x, z} = RACCOON;
  let party = [], stage = null, place = null;
  function setStage(areaId) {
    if (place === areaId) return;
    cast.removeFromParent(); if (stage) disposeStage(stage);
    place = areaId; stage = arenaStage(areaId, {x, z}); stage.scene.add(cast);
  }
  const foes = new Map();
  function foeFor(kind, slot) {
    const key = `${slot}:${kind}`;
    if (!foes.has(key)) {
      const model = createCritterModel(kind, cast); foes.set(key, model);
     
    }
    return foes.get(key);
  }
  function friendFor(member) {
    if (!friends.has(member.id)) friends.set(member.id, companion(cast, member));
    return friends.get(member.id);
  }
  // The lead fizzer holds the centre, where the pulses land. Its friends stand
  // behind on either side and calm down along with it.
  const FLANKS = [[0, 0], [-1.75, -.95], [1.75, -.95], [0, -2.1]], LEAD = 1.32;
  // Companions stand behind Fae as she faces the fizzer: [back, toward the viewer].
  const HEELS = [[.95, .55], [1.15, -.75], [1.95, 1.0], [2.1, -.35]];
  function heel(i) {
    const dx = p.x - x, dz = p.z - z, far = Math.hypot(dx, dz) || 1, bx = dx / far, bz = dz / far, near = bx < 0 ? -1 : 1, [back, side] = HEELS[i];
    return [p.x + bx * back - bz * side * near, p.z + bz * back + bx * side * near];
  }
  let line = [], combat, id, species, events = [], heard = [], oldX, oldZ;
  // Fae's pace, and how hard each side is still reeling from the last hit (0 to 1).
  let swing = 0, lean = 1, vx = 0, vz = 0, flinch = 0, hurt = 0;
  const p = fae.pos;
  function start(critter, options = {}) {
    setStage(options.area ?? 'park'); id = critter.id; species = critter.species;
    for (const model of foes.values()) model.root.visible = false;
    line = [critter, ...(options.friends ?? [])].slice(0, FLANKS.length).map((one, slot) => {
      const model = foeFor(one.species, slot), [dx, dz] = FLANKS[slot];
      model.root.position.set(x + dx, 0, z + dz); model.root.visible = true;
      return {model, dx, dz};
    });
    p.set(x-3.1,0,z+1.7); oldX=p.x; oldZ=p.z; fae.reset();
    for (const friend of friends.values()) friend.root.visible = false;
    party = (options.party ?? [{id: 'maddie'}]).slice(0, HEELS.length).map((member, i) => {
      const friend = friendFor(member);
      friend.root.visible = true; const [hx,hz]=heel(i); friend.pos.set(hx,0,hz); friend.reset();
      return friend;
    });
    cast.traverse(part => { part.castShadow = false; }); // shadows are baked once per stage
    events=[]; heard=[]; vx=vz=flinch=hurt=swing=0; lean=1; fx.clear(); combat=createCombat(options.rules);
    if (options.calm) combat = {...combat, active: false, calm: 100};
  }
  function constrain() {
    const dx=p.x-x, dz=p.z-z, distance=Math.hypot(dx,dz);
    const radius=Math.max(1.55,Math.min(ARENA_RADIUS-.35,distance));
    p.x=x+dx*radius/distance; p.z=z+dz*radius/distance;
  }
  function tick(dx,dy,y,primary,special) {
    // Up is always up the screen, however far the view has swung.
    const c=Math.cos(swing), n=Math.sin(swing), move=moveInput(dx*c+dy*n,dy*c-dx*n);
    // Up to speed in a few frames, and stopped a little sooner.
    const grip=1-Math.exp(-FIXED_STEP*(move.x || move.y ? 20 : 26));
    vx+=(move.x*5-vx)*grip; vz+=(move.y*5-vz)*grip;
    p.x+=vx*FIXED_STEP; p.z+=vz*FIXED_STEP; p.y=y; constrain();
    const result=stepCombat(combat,FIXED_STEP,p,{primary,special});
    combat=result.state;
    for(const event of result.events) {
      if(event.type==='pulse-hit') {p.x=event.toX; p.z=event.toZ; vx=vz=0; hurt=1; constrain();}
      else if(event.type==='impact') flinch=Math.max(flinch,.45);
      else if(event.type==='special-hit') flinch=1;
      events.push(event); heard.push(event);
    }
    return result.outcome;
  }
  // Singers cheat toward the reader, as on a stage, so we see them sing.
  function toward(px, pz) {
    const yaw=Math.atan2(x-px,z-pz), turn=Math.atan2(Math.sin(swing-yaw),Math.cos(swing-yaw));
    return yaw+Math.sign(turn)*Math.min(1.1,Math.max(0,Math.abs(turn)-.55));
  }
  function draw(camera,t,dt,{still=false}={}) {
    flinch=Math.max(0,flinch-dt*3.4); hurt=Math.max(0,hurt-dt*1.5);
    const v={...combatView(combat),phase:'calm',events};
    fae.draw(p.x-oldX,p.z-oldZ,t,dt,{...v,grounded:p.y===0,faceYaw:toward(p.x,p.z)});
    fae.root.rotation.z=still ? 0 : Math.sin(t*26)*.2*hurt;
    oldX=p.x; oldZ=p.z;
    party.forEach((friend, i) => {
      const ox=friend.pos.x, oz=friend.pos.z, k=1-Math.exp(-6*dt);
      const [hx,hz]=heel(i); friend.pos.x+=(hx-ox)*k; friend.pos.z+=(hz-oz)*k;
      friend.draw(friend.pos.x-ox,friend.pos.z-oz,t,dt,{faceYaw:toward(friend.pos.x,friend.pos.z)});
    });
    // They breathe in as a ring charges, let go as it pops, and rock back on every note.
    const away=Math.hypot(x-p.x,z-p.z)||1, pulse=v.pulse, sum=!still && pulse?.phase==='telegraph' ? pulse.progress : 0;
    const pop=!still && pulse?.phase==='burst' ? Math.max(0,1-(pulse.age-pulse.telegraph)/pulse.burst) : 0, sway=.025*Math.sin(t*3.1);
    for (const {model,dx,dz} of line) model.draw(t,v.calm/100,
      {x:p.x-x-dx,z:p.z-z-dz,pulse:v.pulse,specialPose:v.specialPose??0,gulp:Math.max(sum,pop),swoon:flinch,dt});
    line.forEach(({model,dx,dz},i) => {
      const size=i ? 1 : LEAD, puff=.16*sum*sum-.12*pop+.1*flinch;
      model.root.position.set(x+dx+(x-p.x)/away*(.3*flinch-.22*sum+.3*pop),.34*Math.sin(Math.PI*pop),z+dz+(z-p.z)/away*(.3*flinch-.22*sum+.3*pop));
      model.root.scale.set(size*(1+puff),size*(1-.1*sum*sum+.16*pop-.14*flinch+sway),size*(1+puff));
    });
    // Low enough to see where we are, and both singers under the calm meter.
    const mx=(x+p.x)/2, mz=(z+p.z)/2, ahead=p.z<z ? (z-p.z)*.5 : 0;
    const across=(x-p.x)*Math.cos(swing)-(z-p.z)*Math.sin(swing), reach=Math.max(9.2+Math.abs(z-p.z)*.62,(Math.abs(across)+4.4)*1.62/camera.aspect);
    camera.fov=33; camera.updateProjectionMatrix();
    // Swing round whenever one singer would stand behind the other.
    if (Math.abs(across)>1.2) lean=Math.sign(across);
    const want=still ? 0 : T.MathUtils.clamp(1-Math.asin(Math.min(1,Math.abs(x-p.x)/away)),0,1)*lean*(p.z>z ? 1 : -1);
    swing+=(want-swing)*(1-Math.exp(-2.2*dt)); const flat=reach*Math.cos(.43);
    camera.position.set(mx+Math.sin(swing)*flat,1.15+reach*Math.sin(.43),mz+ahead*.3+Math.cos(swing)*flat); camera.lookAt(mx,1.55,mz);
    stage.scene.userData.lens=reach; stage.update(t);
    if (!still && hurt>.55) { camera.position.x+=Math.sin(t*61)*.16*(hurt-.55); camera.position.y+=Math.cos(t*53)*.12*(hurt-.55); }
    camera.updateMatrixWorld(); fx.update(dt,t,v,p,camera); events=[];
    return {...combatView(combat),id,species,x:p.x,z:p.z,visible:line[0].model.root.visible};
  }
  // Everything that happened since the last call, for sound and haptics.
  function listen() { const out=heard; heard=[]; return out; }
  return {get scene() { return stage.scene; }, get indoor() { return stage.indoor; }, start, tick, draw, listen};
}

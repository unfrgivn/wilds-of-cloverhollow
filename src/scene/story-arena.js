import * as T from 'three';
import {arenaStage, groundOf} from './arena-stage.js';
import {disposeStage} from './stage.js';
import {actor, companion, createCritterModel} from '../wool/players.js';
import {songFx} from '../wool/song.js';
import {moveFx} from '../wool/moves.js';
import {lassoThrow, WAIST} from '../wool/rope.js';
import {now, ripple, settle, sweep} from '../wool/frame.js';
import {snoring} from '../wool/bedding.js';
import {Batch} from '../wool/knit.js';
import {star} from '../wool/dolls.js';
import {RACCOON, PULSE, createCombat, combatView, stepCombat} from './combat.js';
import {FIXED_STEP, moveInput} from './campaign-math.js';
import {fitAround, WHOLE} from '../motion/frame-fit';

// Keep the sandbox coordinate system local. The campaign party stays at its
// collision-tested approach point while this scene owns movement and effects.
export function createArena() {
  // Everyone in the fight, moved whole from one stage to the next.
  const cast = new T.Group(); cast.name = 'cast';
  const fx = songFx(cast), moves = moveFx(cast), fae = actor(cast, 'fae'), friends = new Map(), {x, z} = RACCOON;
  let party = [], stage = null, place = null, crown = 2.25, girth = .8;
  // The lasso: the throw asked for, the shape its loop pulls to, and the critter's last free moment.
  const lasso = lassoThrow(cast), grip = new T.Vector3(), mark = Object.assign(new T.Vector3(), {open: 1, tight: 1, top: 2, waist: new Float32Array(WAIST)});
  // The waist's radius at a scale of one.
  let girdle = .7;
  let toss = false, stopped = null, snag = 0, left = false;
  const head = new T.Vector3(), spot = new T.Vector3();
  // Stars that go round her head, and the z's after them.
  const dizzy = new T.Group(), snore = snoring(cast, .8); cast.add(dizzy); dizzy.visible = false; snore(false, [0, 0, 0], 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, b = new Batch(), at = new T.Group(); star(b, {turn: [1.4, 0, 0]}, .15, [0xf4b81e, 0xff9ab0, 0x9fe0dc, 0xb79ade][i]); b.mesh(at, {cast: false}); at.position.set(Math.sin(a) * .52, .05 * Math.cos(a * 2), Math.cos(a) * .52); dizzy.add(at); }
  // How the picture is shrunk and slid so the fight stays clear of the buttons and cards.
  let fit = null;
  // Where a world point lands, -1 to 1 with up positive.
  function seen(camera, px, py, pz) { spot.set(px, py, pz).project(camera); return {x: spot.x, y: spot.y}; }
  const circle = (camera, cx, cz, radius) => Array.from({length: 24}, (_, i) => seen(camera, cx + Math.cos(i / 24 * Math.PI * 2) * radius, 0, cz + Math.sin(i / 24 * Math.PI * 2) * radius));
  // Feet to hair and shoulder to shoulder, as wide and tall as each doll is knitted.
  const bodyOf = (id, friend) => id === 'maddie' || friend.species ? [.7, 1.2] : [.46, 1.75];
  function body(camera, px, pz, [half, tall]) {
    const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    // A grid, not just the corners: a small button can sit between those.
    return [-half, 0, half].flatMap(side => [0, .33, .67, 1].map(up => seen(camera, px + right.x * side, tall * up, pz + right.z * side)));
  }
  const share = points => {
    const xs = points.map(p => (p.x + 1) / 2), ys = points.map(p => (1 - p.y) / 2);
    return {left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)};
  };
  function setStage(areaId) {
    const ground = groundOf(areaId); if (place === ground) return;
    cast.removeFromParent(); if (stage) disposeStage(stage);
    place = ground; stage = arenaStage(areaId, {x, z}); stage.scene.add(cast);
  }
  const foes = new Map();
  function foeFor(kind, slot) {
    const key = `${slot}:${kind}`;
    if (!foes.has(key)) {
      foes.set(key, createCritterModel(kind, cast));
    }
    return foes.get(key);
  }
  function friendFor(member) {
    if (!friends.has(member.id)) friends.set(member.id, companion(cast, member));
    return friends.get(member.id);
  }
  // The lead fizzer holds the centre, where the pulses land. Its friends stand
  // behind on either side and calm down along with it.
  const FLANKS = [[0, 0], [-1.75, -.6], [1.75, -.6], [0, -1.3]], LEAD = 1.32;
  // Companions stand behind Fae as she faces the fizzer: [back, toward the viewer].
  // They stand in a shallow line: depth costs screen height, and everyone's size with it.
  const HEELS = [[1.15, .8], [1.55, -1.15], [2.75, .15], [3.8, -.8], [.1, -1.7], [4, .7]];
  // How far the camera looks down: low enough that rings squash and people stand tall.
  const PITCH = .31;
  // A friend's turn: out, do it, home again (seconds).
  const OUT = .5, ACT = .65, HOME = .55, dashes = new Map();
  // Where each singer heads: in front of the fizzer, off to their own side of Fae.
  function front(i) {
    // All on the viewer's side of her, where they are seen largest.
    const far = Math.hypot(p.x - x, p.z - z) || 1, bx = (p.x - x) / far, bz = (p.z - z) / far, side = bx < 0 ? -1 : 1, wide = .5 + .6 * i;
    return [x + bx * 2.2 - bz * side * wide, z + bz * 2.2 + bx * side * wide];
  }
  /** Measures the critter round its middle, once a throw, so the loop can hug it. */
  function measure(model) {
    const root = model.root, far = mark.waist.fill(0), v = new T.Vector3(), height = waistHeight();
    root.updateWorldMatrix(true, true);
    root.traverseVisible(part => {
      if (!part.isMesh || part.isInstancedMesh) return;
      const at = part.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        v.fromBufferAttribute(at, i).applyMatrix4(part.matrixWorld);
        if (Math.abs(v.y - height) > .15) continue;
        const dx = v.x - root.position.x, dz = v.z - root.position.z, k = Math.round((Math.atan2(dz, dx) / (Math.PI * 2) + 1) * WAIST) % WAIST;
        far[k] = Math.max(far[k], Math.hypot(dx, dz));
      }
    });
    // A tail or a drifting pompom must not stretch the loop, nor a gap pinch it.
    const usual = [...far].filter(r => r > 0).sort((a, b) => a - b)[WAIST >> 1] || girth;
    const even = Array.from(far, r => T.MathUtils.clamp(r || usual, usual * .8, usual * 1.25));
    const smooth = even.map((r, i) => Math.max(r, (even[(i + WAIST - 1) % WAIST] + even[(i + 1) % WAIST]) / 2));
    const mean = smooth.reduce((sum, r) => sum + r, 0) / WAIST;
    // The rope lies on the fur, not in it.
    smooth.forEach((r, i) => { far[i] = (r + .09) / (mean + .09); });
    girdle = (mean + .09) / root.scale.x;
  }
  const waistHeight = () => Math.min(1.8, crown * LEAD * .5);
  function dash(ids, style) { for (const who of ids) if (party.some(friend => friend.id === who)) dashes.set(who, {age: 0, style}); }
  function heel(i) {
    const dx = p.x - x, dz = p.z - z, far = Math.hypot(dx, dz) || 1, bx = dx / far, bz = dz / far, near = bx < 0 ? -1 : 1, [back, side] = HEELS[i];
    return [p.x + bx * back - bz * side * near, p.z + bz * back + bx * side * near];
  }
  let line = [], combat, id, species, events = [], heard = [], latest = [], oldX, oldZ;
  // Fae's pace, and how hard each side is still reeling from the last hit (0 to 1).
  let swing = 0, lean = 1, high = 0, fall = 0, vx = 0, vz = 0, flinch = 0, hurt = 0;
  const p = fae.pos;
  function start(critter, options = {}) {
    setStage(options.area ?? 'park'); id = critter.id; species = critter.species;
    for (const model of foes.values()) model.root.visible = false;
    line = [critter, ...(options.friends ?? [])].slice(0, FLANKS.length).map((one, slot) => {
      const model = foeFor(one.species, slot), [dx, dz] = FLANKS[slot];
      model.root.position.set(x + dx, 0, z + dz); model.root.visible = true;
      return {model, dx, dz};
    });
    const lead = line[0].model.root; lead.scale.setScalar(1); lead.rotation.z = 0;
    const box = new T.Box3().setFromObject(lead);
    crown = box.max.y; girth = T.MathUtils.clamp(Math.min(box.max.x - box.min.x, box.max.z - box.min.z) * .5 * LEAD, .6, 1.1);
    lasso.clear(); toss = false; stopped = null; snag = 0;
    p.set(x-3.1,0,z+1.7); oldX=p.x; oldZ=p.z; fae.reset(); fae.root.rotation.set(0,0,0,'XYZ'); dizzy.visible=false; snore(false,[0,0,0],0); stood=null;
    for (const friend of friends.values()) friend.root.visible = false;
    party = (options.party ?? [{id: 'maddie'}]).slice(0, HEELS.length).map((member, i) => {
      const friend = friendFor(member);
      friend.id = member.id;
      friend.root.visible = true; const [hx,hz]=heel(i); friend.pos.set(hx,0,hz); friend.reset();
      return friend;
    });
    stage.reset(); settle(); dashes.clear(); moves.clear();
    events=[]; heard=[]; latest=[]; vx=vz=flinch=hurt=swing=0; lean=1; fit=null; fx.clear(); combat=createCombat(options.rules);
    if (options.calm) combat = {...combat, active: false, calm: 100};
  }
  // Fae stays within reach of the fizzer, tighter in depth than across, so the fight can be
  // shown large. Either way there is room to walk out of the widest ring.
  const REACH = {across: 5, near: 2.4, far: 3.5};
  function constrain() {
    const dx=p.x-x, dz=p.z-z, distance=Math.hypot(dx,dz);
    const out=Math.hypot(dx/REACH.across, dz/(dz>0 ? REACH.near : REACH.far));
    const radius=Math.max(1.55,distance/Math.max(1,out));
    p.x=x+dx*radius/distance; p.z=z+dz*radius/distance;
  }
  function tick(dx,dy,y,primary,special,extra={}) {
    // Up is always up the screen, however far the view has swung.
    const c=Math.cos(swing), n=Math.sin(swing), move=moveInput(dx*c+dy*n,dy*c-dx*n);
    // Up to speed in a few frames, and stopped a little sooner.
    const grip=1-Math.exp(-FIXED_STEP*(move.x || move.y ? 20 : 26));
    vx+=(move.x*5-vx)*grip; vz+=(move.y*5-vz)*grip;
    p.x+=vx*FIXED_STEP; p.z+=vz*FIXED_STEP; p.y=y; constrain();
    const result=stepCombat(combat,FIXED_STEP,p,{...extra,primary,special});
    combat=result.state; latest=result.events;
    for(const event of result.events) {
      if(event.type==='pulse-hit') {p.x=event.toX; p.z=event.toZ; vx=vz=0; hurt=1; constrain();}
      else if(event.type==='impact') flinch=Math.max(flinch,.45);
      else if(event.type==='special-hit') flinch=1;
      else if(event.type==='effect' && event.tag!=='snare') { flinch=Math.max(flinch,.7); if(event.tag==='lasso') { snag=1; ripple(x,z); } }
      if(event.type==='pulse-burst') ripple(event.x,event.z);
      else if(event.type==='impact' || event.type==='special-hit') { ripple(x,z); stage.wake(x,z,6+combat.calm*.035,now()); }
      else if(event.type==='victory') { sweep(x,z,0,6); stage.wake(x,z,30,now()); }
      events.push(event); heard.push(event);
    }
    return result.outcome;
  }
  // Singers cheat toward the reader, as on a stage, so we see them sing.
  function toward(px, pz) {
    const yaw=Math.atan2(x-px,z-pz), turn=Math.atan2(Math.sin(swing-yaw),Math.cos(swing-yaw));
    return yaw+Math.sign(turn)*Math.min(1.1,Math.max(0,Math.abs(turn)-.55));
  }
  // Only she is left in the light: she spins, reels and drops, and the camera comes in close.
  const aim = new T.Vector3(), lens = new T.Vector3();
  const MIDDLE = .75, POOL = 1.45, CLOSE = 7.5;
  let stood = null;
  function swoon(camera, t, dt, faint) {
    stood ??= p.clone(); const fell = stood, {dark, spin, sway, down, dizzy: stars, asleep} = faint, rx = Math.cos(swing), rz = -Math.sin(swing);
    const spare = dark < 1; for (const friend of party) friend.root.visible = spare; for (const {model} of line) model.root.visible = spare;
    lasso.clear(); fx.clear(); moves.clear();
    fae.draw(0, 0, t, dt, {faceYaw: swing + spin, shut: faint.shut, arms: .9 * stars * (1 - down)});
    // She drops to the side with her face to us, and ends up in the middle of the light.
    fae.root.rotation.set(0, swing + spin, sway - 1.42 * down, 'YXZ');
    fae.root.position.set(fell.x - rx * down, .3 * down, fell.z - rz * down);
    dizzy.visible = stars > .02; dizzy.scale.setScalar(Math.max(.001, stars)); dizzy.rotation.y = t * 4.2;
    dizzy.position.set(fell.x - rx * sway * 1.6 + rx * .6 * down, 1.72 - .9 * down, fell.z - rz * sway * 1.6 + rz * .6 * down);
    snore(asleep, [fell.x + rx * .55, .85, fell.z + rz * .55], t);
    const flat = CLOSE * Math.cos(.2);
    lens.set(fell.x + Math.sin(swing) * flat, MIDDLE + CLOSE * Math.sin(.2), fell.z + Math.cos(swing) * flat);
    camera.position.lerp(lens, dark); aim.lerp(head.set(fell.x, MIDDLE, fell.z), dark); camera.lookAt(aim);
    // High in the picture, clear of the card that comes up under her.
    fit = fit ?? WHOLE; const up = .36 + .3 * down;
    fit = {zoom: fit.zoom + (1 - fit.zoom) * dark, x: fit.x * (1 - dark), y: fit.y + (up - fit.y) * dark};
    camera.zoom = fit.zoom; camera.setViewOffset(camera.aspect, 1, -fit.x * camera.aspect / 2, fit.y / 2, camera.aspect, 1);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const {wool} = stage.scene.userData; wool.focus = camera.position.distanceTo(aim); wool.at.x = fell.x; wool.at.z = fell.z; wool.feet = [[fell.x, 0, fell.z, .5]];
    const mid = MIDDLE - .45 * down, wide = POOL + .35 * down, at = seen(camera, fell.x, mid, fell.z), rim = seen(camera, fell.x, mid + wide, fell.z);
    return {x: (at.x + 1) / 2, y: (1 - at.y) / 2, r: Math.abs(rim.y - at.y) / 2, dark};
  }
  function draw(camera,t,dt,{still=false,safe=null,faint=null}={}) {
    camera.clearViewOffset(); camera.zoom=1;
    flinch=Math.max(0,flinch-dt*3.4); hurt=Math.max(0,hurt-dt*1.5);
    const v={...combatView(combat),phase:'calm',events};
    fall=dt>0 ? (p.y-high)/dt : 0; if(high>0 && p.y===0) { ripple(p.x,p.z); stage.wake(p.x,p.z,1.8,t); } high=p.y;
    // Thrown with whichever arm is nearer the reader, so the rope is seen in her hand.
    if(toss) { toss=false; lasso.start(still); measure(line[0].model); left=Math.sin(toward(p.x,p.z)-swing)>0; }
    const throwing=lasso.throwing, arm=lasso.arm();
    fae.draw(p.x-oldX,p.z-oldZ,t,dt,{...v,grounded:p.y===0,vy:fall,faceYaw:toward(p.x,p.z),still:v.attackPose>.2 || throwing,toss:arm && {...arm,left}});
    fae.root.rotation.z=still ? 0 : Math.sin(t*26)*.2*hurt;
    oldX=p.x; oldZ=p.z;
    party.forEach((friend, i) => {
      const ox=friend.pos.x, oz=friend.pos.z, k=1-Math.exp(-6*dt);
      let [hx,hz]=heel(i), pose={}, lift=0, quick=k;
      const turn=dashes.get(friend.id);
      if (turn) {
        turn.age+=dt;
        const u=turn.age, [ax,az]=front(i);
        // While Fae's rope is out she is the only way across, so friends act from where they are.
        if (u<OUT+ACT && !lasso.busy) { hx=ax; hz=az; quick=1-Math.exp(-11*dt); }
        else quick=1-Math.exp(-8*dt);
        if (u>OUT && u<OUT+ACT) { const q=(u-OUT)/ACT; pose={specialPose:Math.sin(Math.PI*q),attackPose:1,happy:true}; lift=still ? 0 : Math.abs(Math.sin(q*Math.PI*(turn.style==='pounce'||turn.style==='play' ? 2 : 1)))*.45; }
        if (u>OUT+ACT+HOME) dashes.delete(friend.id);
      }
      friend.pos.x+=(hx-ox)*quick; friend.pos.z+=(hz-oz)*quick;
      friend.draw(friend.pos.x-ox,friend.pos.z-oz,t,dt,{...pose,faceYaw:toward(friend.pos.x,friend.pos.z)});
      friend.pos.y=lift;
    });
    // They breathe in as a ring charges, let go as it pops, and rock back on every note.
    // Held in the lasso it stops dead where it was: no breathing in, no swaying.
    const held=v.status.held>0; stopped=held ? stopped ?? t : null; snag=Math.max(0,snag-dt*.9);
    const away=Math.hypot(x-p.x,z-p.z)||1, pulse=held ? null : v.pulse, sum=!still && pulse?.phase==='telegraph' ? pulse.progress : 0;
    const pop=!still && pulse?.phase==='burst' ? Math.max(0,1-(pulse.age-pulse.telegraph)/pulse.burst) : 0, sway=held ? 0 : .025*Math.sin(t*3.1);
    for (const {model,dx,dz} of line) model.draw(stopped ?? t,v.calm/100,
      {x:p.x-x-dx,z:p.z-z-dz,pulse,specialPose:v.specialPose??0,gulp:Math.max(sum,pop),swoon:flinch,dt});
    line.forEach(({model,dx,dz},i) => {
      const size=i ? 1 : LEAD, puff=.16*sum*sum-.12*pop+.1*flinch;
      model.root.position.set(x+dx+(x-p.x)/away*(.3*flinch-.22*sum+.3*pop),.34*Math.sin(Math.PI*pop),z+dz+(z-p.z)/away*(.3*flinch-.22*sum+.3*pop));
      // The rope squeezes it for as long as it holds, hardest as it pulls tight.
      const pinch=i ? 0 : (held ? .1 : 0)+(still ? 0 : .14*snag*snag), tug=i || still ? 0 : .4*snag*snag;
      model.root.position.x-=(x-p.x)/away*tug; model.root.position.z-=(z-p.z)/away*tug;
      model.root.scale.set(size*(1+puff-pinch),size*(1-.1*sum*sum+.16*pop-.14*flinch+sway+pinch),size*(1+puff-pinch));
      model.root.rotation.z=still ? 0 : Math.sin(t*21)*.2*snag*snag;
    });
    if (lasso.busy) {
      const root = line[0].model.root, at = root.position;
      mark.set(at.x, at.y + waistHeight(), at.z); mark.tight = girdle * root.scale.x; mark.open = mark.tight * 1.9; mark.top = at.y + crown * LEAD + .1;
      lasso.update(dt, head.set(p.x, p.y + 1.75, p.z), fae.hand(grip, left), mark, camera.position, held && combat.active);
    }
    // Low enough to see where we are, and both singers under the calm meter.
    const mx=(x+p.x)/2, mz=(z+p.z)/2, ahead=p.z<z ? (z-p.z)*.5 : 0;
    const across=(x-p.x)*Math.cos(swing)-(z-p.z)*Math.sin(swing), reach=Math.max(8.2+Math.abs(z-p.z)*.4,(Math.abs(across)+4.4)*1.62/camera.aspect);
    camera.fov=33; camera.updateProjectionMatrix();
    // Swing round whenever one singer would stand behind the other.
    if (Math.abs(across)>1.2) lean=Math.sign(across);
    const want=still ? 0 : T.MathUtils.clamp(1-Math.asin(Math.min(1,Math.abs(x-p.x)/away)),0,1)*lean*(p.z>z ? 1 : -1);
    swing+=(want-swing)*(1-Math.exp(-2.2*dt)); const flat=reach*Math.cos(PITCH);
    camera.position.set(mx+Math.sin(swing)*flat,1.15+reach*Math.sin(PITCH),mz+ahead*.3+Math.cos(swing)*flat); aim.set(mx,1.15,mz); camera.lookAt(aim);
    const {wool}=stage.scene.userData; wool.focus=reach; wool.at.x=mx; wool.at.z=mz; wool.feet=[[p.x,p.y,p.z,.34],...party.map(friend=>[friend.pos.x,0,friend.pos.z,.34]),...line.map(({dx,dz},i)=>[x+dx,0,z+dz,i ? .5 : .75])];
    stage.update(t);
    if (!still && hurt>.55) { camera.position.x+=Math.sin(t*61)*.16*(hurt-.55); camera.position.y+=Math.cos(t*53)*.12*(hurt-.55); }
    camera.updateMatrixWorld(); fx.update(dt,t,v,p,camera);
    moves.update(dt,t,{events:v.events,status:v.status,fae:p,friends:party,still,camera:camera.position,girth});
    events=[];
    const view = combatView(combat);
    // Everything that has to stay in the clear: Fae, the friends, the critter and its bubble,
    // the widest ring that can land at Fae's feet, and every ring on the ground.
    const rings = view.pulses.map(pulse => circle(camera, pulse.x, pulse.z, pulse.radius));
    const bodies = [{id: 'fae', points: body(camera, p.x, p.z, [.46, 1.75])}, ...party.map(friend => ({id: friend.id, points: body(camera, friend.pos.x, friend.pos.z, bodyOf(friend.id, friend))}))];
    // Framed by where each friend belongs, so running out for a move never pumps the zoom.
    const places = party.flatMap((friend, i) => { const [hx, hz] = heel(i); return body(camera, hx, hz, bodyOf(friend.id, friend)); });
    // Room overhead for the twirl.
    const whirl = lasso.throwing ? [-.7, .7].map(side => seen(camera, p.x + side, 3.15, p.z)) : [];
    const need = [...whirl, ...circle(camera, p.x, p.z, PULSE.radius), ...body(camera, x, z, [1.1, crown + .45]), ...rings.flat(), ...bodies[0].points, ...places];
    const goal = safe ? fitAround(need, safe) : WHOLE;
    // Give way quickly, so a new ring is clear well before it pops, and drift back slowly.
    const ease = rate => 1 - Math.exp(-rate * dt);
    if (!fit) fit = goal;
    else {
      const k = ease(goal.zoom < fit.zoom ? 12 : .6), slide = ease(9);
      fit = {zoom: fit.zoom + (goal.zoom - fit.zoom) * k, x: fit.x + (goal.x - fit.x) * slide, y: fit.y + (goal.y - fit.y) * slide};
    }
    camera.zoom = fit.zoom; camera.setViewOffset(camera.aspect, 1, -fit.x * camera.aspect / 2, fit.y / 2, camera.aspect, 1);
    camera.updateProjectionMatrix();
    const pool = faint && swoon(camera, t, dt, faint);
    head.set(x, crown + .3, z).project(camera);
    const placed = points => points.map(point => ({x: point.x * fit.zoom + fit.x, y: point.y * fit.zoom + fit.y}));
    return {...view,id,species,x:p.x,z:p.z,pool,visible:line[0].model.root.visible,head:{x:(head.x+1)/2,y:(1-head.y)/2},
      marks: {
        zoom: fit.zoom,
        rings: rings.map(points => share(placed(points))),
        party: bodies.map(one => ({id: one.id, ...share(placed(one.points))})),
      }};
  }
  // Everything that happened since the last call, for sound and haptics.
  function listen() { const out=heard; heard=[]; return out; }
  function sight() { const {hearts, heartsMax, due, status} = combatView(combat); return {hearts, heartsMax, due, bubble: status.bubble, over: !combat.active, events: latest,
    charge: combat.charge, sparkle: combat.sparkle,
    busy: combat.pending.length > 0 || combat.casting !== null || combat.notes.length > 0,
    ringing: combat.pulses.length > 0 || combat.waiting.length > 0}; }
  function throwLasso() { toss = true; }
  return {get scene() { return stage.scene; }, get indoor() { return stage.indoor; }, start, tick, draw, listen, sight, dash, lasso: throwLasso};
}

import { Group, Vector3 } from "three";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import { placeNpcs, type NpcPlacer } from "../scene/scene-kit.js";
import { FACING_YAW, planFor, type Stage } from "../scene/stage.js";
import { doorSwing } from "../motion/door-walk";
import {
  actor, companion, fieldAnimal, type Actor, type FieldAnimal,
} from "../wool/players.js";
import {
  cutsceneView, effectiveAreaNpcs, type Area, type Direction,
  type Point, type State, type World,
} from "../core";
import { HOOD_SECONDS, hoodPose } from "../motion/hood";
import { interpolatePoint } from "../motion/pose";
import { sanctuaryCritterHopPose } from "../motion/sanctuary";
import type { ActorFrame, ActorInfo, ActorLayer } from "./actor-info";
import { crittersIn, npcsIn } from "./cast";
import { cheatOut, createChatRoom, type Ground } from "./step-back";
import { companionOf } from "./companions";
import type { PlaygroundActorOverride } from "../motion/playground";
import { poseOf } from "./pose";
import { hopOut, MADDIE_AFTER } from "../motion/waking-up";
import { SWOOP_SECONDS, swoopPose } from "../motion/swoop";
import type { SwingSpot } from "../motion/branch-swing";
import type { Holding } from "./errands";

type Spot = {
  point: Point; facing: Direction; lift?: number; tilt?: number; jump?: ActorFrame["jump"];
  toss?: { x: number; z: number; left?: boolean };
  /** Carried, not walking: no stride, and no turning the way they go. */
  carried?: boolean;
};

/** They come down out of the trees. */
const FLIERS: ReadonlySet<string> = new Set(["moon-owl"]);

/** How far apart friends stand indoors, in metres. */
const ELBOW_ROOM = 0.95;

/** Turned to the reader, with something held up in one hand. */
const heldUp = ({ up, left }: Holding): Pick<Spot, "facing" | "toss"> => ({
  facing: "down", ...(up === 0 ? {} : { toss: { x: -2.6 * up, z: 0.28 + 0.62 * up, left } }),
});
/** On the rope she faces the reader, one hand up. */
const aloft = (at: SwingSpot, seated: Direction | undefined): Spot => ({
  point: at, facing: seated ?? "down", lift: at.lift * PLAZA_SCALE, tilt: at.lean, carried: true,
  ...(seated === undefined ? { toss: { x: -2.7, z: 1.05 } } : {}),
});

/** Fae, her party, townsfolk, field critters and cutscene guests on one stage. */
export function createActorLayer(
  world: World, area: Area, stage: Stage,
  onStage: (x: number, y: number) => { x: number; z: number },
): ActorLayer {
  const { scene, place, indoor } = stage;
  let fae = actor(scene, "fae"); let faeSettled = false; const dressed = fae;
  let nightwear: Actor | null = null;
  const party = new Map<string, Actor>();
  const temps = new Map<string, Actor>();
  const animals = new Map<string, FieldAnimal>();
  // Friends who drop by are not in the area's own cast, so they get a placer of their own.
  const visitors = new Map<string, NpcPlacer>(); const visitorStage = new Group();
  const plan = planFor(area); visitorStage.scale.set(plan.x, 1, plan.z); scene.add(visitorStage);
  let info: ActorInfo = {
    fae: { x: 0, y: 0, z: 0 }, party: [], npcs: [], critters: [], temps: [],
    abed: false, pyjamas: false, napping: false,
  };

  // Rooms are narrower here than on the 2D map, so friends who stand a step apart
  // there would overlap. Whoever is too close eases aside, on the picture only.
  const aside = new Map<string, Ground>();
  const makeRoom = (
    id: string, at: Ground, placed: readonly Actor[], dt: number, fresh: boolean,
  ): Ground => {
    let { x, z } = at;
    for (let pass = 0; pass < 3; pass++) {
      for (const { pos } of placed) {
        // Seen from the front, a step behind still hides.
        const dx = x - pos.x; const dz = z - pos.z; const gap = Math.hypot(dx, dz * 0.34);
        if (gap >= ELBOW_ROOM) continue;
        const side = dx < 0 ? -1 : 1; const push = ELBOW_ROOM - gap;
        x += (gap < 0.05 ? side : dx / gap + side * 0.35) * push;
        z += (gap < 0.05 ? 0 : dz / gap) * push * 0.7;
      }
    }
    const was = aside.get(id) ?? { x: 0, z: 0 }; const ease = fresh ? 1 : 1 - Math.exp(-dt * 7);
    const now = { x: was.x + (x - at.x - was.x) * ease, z: was.z + (z - at.z - was.z) * ease };
    aside.set(id, now); return { x: at.x + now.x, z: at.z + now.z };
  };

  const move = (
    who: Actor, spot: Spot, frame: ActorFrame, fresh: boolean,
    settle: (at: Ground) => Ground = (at) => at,
  ): void => {
    const { x, z } = settle(onStage(spot.point.x, spot.point.y)); const { pos, root } = who;
    // A door, a ride or a loaded save places people; it does not make them sprint there.
    const jumped = fresh || spot.carried === true || Math.hypot(x - pos.x, z - pos.z) > 1.6;
    const dx = jumped ? 0 : x - pos.x; const dz = jumped ? 0 : z - pos.z;
    const { y, vy } = spot.jump ?? { y: 0, vy: 0 };
    const lift = (spot.lift ?? 0) / PLAZA_SCALE + y;
    pos.set(x, lift, z);
    if (fresh) { who.reset(); root.rotation.y = FACING_YAW[spot.facing]; }
    who.draw(dx, dz, frame.seconds, frame.dt, {
      grounded: lift < 0.02, vy, attackPose: 0, specialPose: 0,
      faceYaw: FACING_YAW[spot.facing], toss: spot.toss ?? null,
    });
    root.rotation.z = spot.tilt ?? 0;
  };

  /** Somebody a ride has hold of: placed exactly, limbs and all. */
  const mount = (
    who: Actor, ride: PlaygroundActorOverride, frame: ActorFrame, fresh: boolean,
  ): boolean => {
    if (ride.rider === null) return false;
    const { x, z } = onStage(ride.prop.x, ride.prop.y);
    if (fresh) who.reset();
    if (who.ride !== undefined) who.ride(ride.rider, x, z, frame.seconds, frame.dt);
    else {
      const { hip } = ride.rider;
      who.pos.set(x + hip.x, Math.max(0, hip.y - 0.47), z + hip.z);
    }
    return true;
  };

  const posed = (
    key: string, base: Spot, state: State, reducedMotion: boolean,
  ): Spot => {
    const over = state.cutscene?.actorOverrides[key];
    if (over === undefined) return base;
    const pose = poseOf(over.pose, over.poseTicks, reducedMotion);
    return {
      point: { x: over.x ?? base.point.x, y: over.y ?? base.point.y },
      facing: over.facing ?? base.facing, lift: pose.lift, tilt: pose.tilt,
    };
  };

  /** Away on an errand a moment ago. */
  const busy = new Set<string>();
  // They step aside for an animal friend at work, and back again afterwards.
  const stood = new Map<string, Ground>();
  const giveWay = (id: string, at: Ground, frame: ActorFrame): Ground => {
    const goal = frame.makeRoom(id, at); const was = stood.get(id) ?? { x: 0, z: 0 };
    const ease = 1 - Math.exp(-frame.dt * 6);
    const now = { x: was.x + (goal.x - at.x - was.x) * ease,
      z: was.z + (goal.z - at.z - was.z) * ease };
    stood.set(id, now); return { x: at.x + now.x, z: at.z + now.z };
  };

  const drawParty = (frame: ActorFrame): ActorInfo["party"] => {
    const { state, previous, alpha, rides, reducedMotion } = frame;
    for (const [id, who] of party) who.root.visible = state.party.some((m) => m.id === id);
    const placed = [fae];
    return state.party.map((member, index) => {
      let who = party.get(member.id); const fresh = who === undefined || !who.root.visible;
      if (who === undefined) {
        who = companion(scene, companionOf(world, member.id)); party.set(member.id, who);
      }
      const last = previous?.party[index];
      const stood = last?.id === member.id ? interpolatePoint(last, member, alpha) : member;
      const walked = { x: stood.x + frame.step.x, y: stood.y + frame.step.y };
      const { errand } = frame;
      if (errand?.id === member.id) {
        const { root } = who; const { heading } = errand; who.pos.set(errand.x, errand.y, errand.z);
        who.draw(heading.x * 0.05, heading.z * 0.05, frame.seconds, frame.dt);
        root.rotation.x = errand.pitch; root.scale.setScalar(errand.size);
        root.visible = !errand.hidden; busy.add(member.id);
        return { id: member.id, x: errand.x, z: errand.z };
      }
      if (busy.delete(member.id)) { who.root.rotation.x = 0; who.root.scale.setScalar(1); }
      const flying = frame.swing?.party.get(member.id);
      if (flying !== undefined) {
        move(who, aloft(flying, frame.swing?.seated), frame, fresh); placed.push(who);
        return { id: member.id, x: who.pos.x, z: who.pos.z };
      }
      const { waking } = frame;
      if (waking !== null && member.id === "maddie") {
        // Against her side, and not up until Fae is.
        const at = onStage(walked.x, walked.y);
        const hop = hopOut((waking.out ?? 0) - MADDIE_AFTER);
        const bed = { x: waking.bed.x - 0.2, z: waking.bed.z + 0.56 };
        who.pos.set(bed.x + (at.x - bed.x) * hop.along, hop.lift + 0.2 * (1 - hop.along),
          bed.z + (at.z - bed.z) * hop.along);
        who.draw(0, 0, frame.seconds, frame.dt, { faceYaw: 0.25, nap: waking.out === null });
        placed.push(who); return { id: member.id, x: who.pos.x, z: who.pos.z };
      }
      const { nap } = frame;
      if (nap !== null && member.id === "maddie") {
        who.pos.set(nap.x, nap.y, nap.z);
        who.draw(nap.step.x, nap.step.z, frame.seconds, frame.dt,
          nap.asleep ? { faceYaw: 0.25, nap: true } : {});
        placed.push(who); return { id: member.id, x: nap.x, z: nap.z };
      }
      const ride = rides?.party.get(member.id);
      if (ride !== undefined && mount(who, ride, frame, fresh)) {
        return { id: member.id, x: who.pos.x, z: who.pos.z };
      }
      const byId = posed(`party:${member.id}`, {
        point: ride ?? walked, facing: ride?.facing ?? member.facing, lift: ride?.lift ?? 0,
      }, state, reducedMotion);
      // Cutscenes and rides place people exactly; otherwise nobody stands inside anybody.
      const directed = !indoor || state.cutscene !== null || ride !== undefined;
      move(who, posed(`party:${index}`, byId, state, reducedMotion), frame, fresh,
        directed ? (at) => giveWay(member.id, at, frame)
          : (at) => makeRoom(member.id, at, placed, frame.dt, fresh));
      placed.push(who);
      return { id: member.id, x: who.pos.x, z: who.pos.z };
    });
  };

  const drawTemps = (frame: ActorFrame): string[] => {
    const guests = cutsceneView(frame.state)?.tempActors ?? [];
    for (const [key, who] of temps) {
      who.root.visible = guests.some((guest) => `${guest.id}:${guest.sprite}` === key);
    }
    return guests.map((guest) => {
      const key = `${guest.id}:${guest.sprite}`; let who = temps.get(key);
      const fresh = who === undefined;
      if (who === undefined) {
        const species = world.critters[guest.sprite]?.species;
        who = companion(scene, world.party[guest.sprite] !== undefined || species === undefined
          ? companionOf(world, guest.sprite) : { id: guest.sprite, species });
        temps.set(key, who);
      }
      const pose = poseOf(guest.pose, guest.poseTicks, frame.reducedMotion);
      move(who, { point: guest, facing: guest.facing, ...pose }, frame, fresh);
      return guest.id;
    });
  };

  const drawNpcs = (frame: ActorFrame): ActorInfo["npcs"] => {
    const { state, npcLife } = frame;
    place.hideNpcs?.(); for (const visitor of visitors.values()) visitor.hideNpcs();
    if (frame.momAt !== null) place.setNpc("mom", frame.momAt.x, frame.momAt.y, "up");
    return npcsIn(world, state).map((npc) => {
      const life = npcLife?.npcs.find((entry) => entry.id === npc.id);
      const spot = posed(`npc:${npc.id}`, {
        point: { x: life?.x ?? npc.px, y: life?.y ?? npc.py }, facing: life?.facing ?? npc.facing,
      }, state, frame.reducedMotion);
      const hop = frame.hop?.npcId === npc.id
        ? sanctuaryCritterHopPose(npc.id, frame.hop.elapsed, frame.reducedMotion).offsetX : 0;
      const seat = area.npcs.some(({ id }) => id === npc.id) ? place : visitorPlace(npc.id, state);
      seat?.setNpc(npc.id, spot.point.x + hop, spot.point.y, spot.facing);
      return { id: npc.id, x: spot.point.x, y: spot.point.y };
    });
  };

  const visitorPlace = (id: string, state: State): NpcPlacer | undefined => {
    const npc = effectiveAreaNpcs(world, state, area).find((item) => item.id === id);
    if (visitors.has(id) || npc === undefined) return visitors.get(id);
    const made = placeNpcs(visitorStage, { ...area, npcs: [npc] }); visitors.set(id, made);
    return made;
  };

  // Milo lowers his hood as he says who he is. A loaded save finds it down.
  let named: boolean | null = null; let lowered = 0;
  const hoodOf = ({ state, dt, reducedMotion }: ActorFrame) => {
    const told = world.storyVariable(state.ink, "milo_revealed") === true;
    if (told && named !== true) {
      const seen = state.cutscene !== null || state.dialogue !== null;
      lowered = named === false && seen && !reducedMotion ? 0 : HOOD_SECONDS;
    }
    named = told; lowered = told ? Math.min(HOOD_SECONDS, lowered + dt) : 0;
    return hoodPose(lowered);
  };

  /** Seconds since each critter came. */
  const landed = new Map<string, number>();
  const drawCritters = (frame: ActorFrame): ActorInfo["critters"] => {
    for (const model of animals.values()) model.root.visible = false;
    const { x: fx, z: fz } = onStage(frame.player.x, frame.player.y);
    const hood = hoodOf(frame);
    return crittersIn(world, frame.state).map((piece) => {
      // A recurring den can host a different species on the next visit.
      const key = `${piece.id}:${piece.species}`; let model = animals.get(key);
      if (model === undefined) {
        model = fieldAnimal(piece.species, scene, indoor); animals.set(key, model);
      }
      const { x, z } = onStage(piece.px, piece.py);
      // It comes gliding in if it is being told of, and has always been there otherwise.
      const told = frame.previous !== undefined && frame.state.dialogue !== null;
      if (!landed.has(key)) {
        landed.set(key, FLIERS.has(piece.species) && told && !frame.reducedMotion
          ? 0 : SWOOP_SECONDS);
      }
      const since = landed.get(key) ?? SWOOP_SECONDS; landed.set(key, since + frame.dt);
      const air = swoopPose(since); model.root.visible = true;
      model.root.position.set(x + air.x, air.y, z + air.z); model.root.rotation.x = air.lean;
      const down = since >= SWOOP_SECONDS;
      model.update(frame.seconds, piece.mood === "calm", down ? fx - x : -0.25,
        down ? fz - z : 1, frame.dt, hood, air.wings);
      return {
        id: piece.id, species: piece.species, mood: piece.mood, x: piece.px, y: piece.py,
        up: air.y,
      };
    });
  };

  // Boots to shoulders, at the height a chair or a table would catch her.
  const blocked = ({ x, z }: Ground): boolean =>
    [0.35, 0.75, 1.1].some((y) => stage.solid?.(x, y, z) === true);
  const room = createChatRoom(blocked); const gaze = new Vector3();
  const chatRoom = (state: State, dt: number, fresh: boolean) => (at: Ground): Ground =>
    room(at, partner(state, at), fresh ? Infinity : dt);
  const partner = (state: State, at: Ground): Ground | undefined =>
    state.dialogue === null || state.cutscene ? undefined : nearest(at);
  const nearest = (from: Ground): Ground | undefined => bystanders()
    .map((at) => ({ at, gap: Math.hypot(at.x - from.x, at.z - from.z) }))
    .filter(({ gap }) => gap < 3.4).sort((a, b) => a.gap - b.gap)[0]?.at;
  const bystanders = (): Ground[] =>
    [...info.npcs, ...info.critters].map(({ x, y }) => onStage(x, y));

  return {
    info: () => info,
    hand: (out, left) => fae.hand?.(out, left) ?? out.copy(fae.pos),
    feet: () => [
      [fae.pos.x, fae.pos.y, fae.pos.z, 0.34],
      ...[...info.party, ...bystanders()].map(({ x, z }): [number, number, number, number] =>
        [x, 0, z, 0.36]),
    ],
    crowd: () => (lowered > 0 && lowered < HOOD_SECONDS ? null : nearest(fae.pos) ?? null),
    find: (key) => {
      if (key === "fae") return info.fae;
      const [kind = "", name = kind] = key.split(":");
      if (kind === "party") {
        return info.party.find((member) => member.id === name) ?? info.party[Number(name)] ?? null;
      }
      const npc = kind === "npc" ? info.npcs.find((item) => item.id === name) : undefined;
      if (npc !== undefined) return onStage(npc.x, npc.y);
      for (const [guest, who] of temps) if (guest.startsWith(`${name}:`)) return who.pos;
      return null;
    },
    update: (frame) => {
      const { state, rides, reducedMotion, waking } = frame;
      if (frame.pyjamas) nightwear ??= actor(scene, "fae-pyjamas");
      const wears = frame.pyjamas && nightwear !== null ? nightwear : dressed;
      if (wears !== fae) { fae.root.visible = false; fae = wears; faeSettled = false; }
      fae.root.visible = true;
      const ride = rides?.fae ?? undefined;
      const spot = posed("fae", {
        point: ride ?? { x: frame.player.x + frame.step.x, y: frame.player.y + frame.step.y },
        facing: ride?.facing ?? state.facing, lift: ride?.lift ?? 0,
      }, state, reducedMotion);
      const roping = state.puzzleArea?.lasso !== undefined || state.dialogue?.rope !== undefined;
      if (frame.swing !== null) move(
        fae, aloft(frame.swing.fae, frame.swing.seated), frame, !faeSettled);
      else if (ride === undefined || !mount(fae, ride, frame, !faeSettled)) move(fae, {
        ...spot, jump: frame.jump, ...(frame.seated ? { lift: -9 } : {}),
        ...(roping ? { toss: { x: -1.45, z: 0.5 } } : {}),
        ...(frame.dig === null ? {} : {
          facing: "right" as const, toss: { x: -0.5 - 1.1 * frame.dig, z: 0.1 },
        }),
        ...(frame.holding === null ? {} : heldUp(frame.holding)),
      }, frame, !faeSettled, (at) =>
        giveWay("fae", chatRoom(state, frame.dt, !faeSettled)(at), frame));
      if (waking !== null) {
        const { bed, fae: pose, out } = waking;
        if (out === null) fae.ride?.(pose, bed.x, bed.z, frame.seconds, frame.dt);
        else {
          const { along, lift } = hopOut(out); const { pos } = fae;
          const z = bed.z + 0.4;
          pos.set(bed.x + (pos.x - bed.x) * along, lift, z + (pos.z - z) * along);
        }
      }
      faeSettled = true;
      const swung = doorSwing(world, state, frame.alpha, reducedMotion);
      for (const [id, leaf] of stage.doors) leaf.swing(swung?.id === id ? swung.open : 0);
      const friends = drawParty(frame);
      info = {
        abed: waking !== null && waking.out === null, pyjamas: frame.pyjamas,
        napping: frame.nap?.asleep === true,
        // In bed her head is nowhere near straight above her feet.
        fae: waking !== null && waking.out === null
          ? { x: waking.bed.x - 1.3, y: 0.1 + 0.75 * waking.up, z: waking.bed.z - 0.12 }
          : { x: fae.pos.x, y: fae.pos.y, z: fae.pos.z }, party: friends, npcs: drawNpcs(frame),
        critters: drawCritters(frame), temps: drawTemps(frame),
      };
      const other = partner(state, fae.pos); gaze.copy(fae.pos);
      if (other !== undefined) {
        const { x, z } = cheatOut(other, fae.pos, frame.lens); gaze.set(x, 0, z);
      }
      place.update(frame.seconds, gaze);
      for (const visitor of visitors.values()) visitor.update(frame.seconds, gaze);
    },
  };
}

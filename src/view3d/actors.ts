import { Group } from "three";
import { PLAZA_SCALE } from "../../campaign-math.js";
import { placeNpcs, type NpcPlacer } from "../../scene-kit.js";
import { FACING_YAW, planFor, type Stage } from "../../stage.js";
import {
  actor, companion, fieldAnimal, type Actor, type FieldAnimal,
} from "../../wool/players.js";
import {
  cutsceneView, effectiveAreaNpcs, type Area, type Direction,
  type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import { interpolatePoint } from "../render/camera";
import { sanctuaryCritterHopPose } from "../render/micro-delights";
import type { PlaygroundEntityOverrides } from "../render/playground-math";
import type { ActorInfo } from "./actor-info";
import { crittersIn, npcsIn } from "./cast";
import { companionOf } from "./companions";
import { poseOf } from "./pose";

export type ActorFrame = {
  state: State; previous: State | undefined; alpha: number; player: Point;
  seconds: number; dt: number; reducedMotion: boolean;
  npcLife: NpcLifeSnapshot | null; rides: PlaygroundEntityOverrides | null;
  hop: { npcId: string; elapsed: number } | null; seated: boolean;
  jump: { y: number; vy: number };
};
export type ActorLayer = {
  update: (frame: ActorFrame) => void; info: () => ActorInfo;
  /** Where everybody presses the grass down. */
  feet: () => [number, number, number, number][];
  /** Somebody else's spot stands right between Fae and the lens. */
  crowd: () => Ground | null;
  /** Where a cutscene actor stands now, by its script name. */
  find: (actor: string) => { x: number; z: number } | null;
};

type Spot = {
  point: Point; facing: Direction; lift?: number; tilt?: number; jump?: ActorFrame["jump"];
};

type Ground = { x: number; z: number };
/** How far apart friends stand indoors, in metres. */
const ELBOW_ROOM = 0.95;

/** Fae, her party, townsfolk, field critters and cutscene guests on one stage. */
export function createActorLayer(
  world: World, area: Area, stage: Stage,
  onStage: (x: number, y: number) => { x: number; z: number },
): ActorLayer {
  const { scene, place, indoor } = stage;
  const fae = actor(scene, "fae"); let faeSettled = false;
  const party = new Map<string, Actor>();
  const temps = new Map<string, Actor>();
  const animals = new Map<string, FieldAnimal>();
  // Friends who drop by are not in the area's own cast, so they get a placer of their own.
  const visitors = new Map<string, NpcPlacer>(); const visitorStage = new Group();
  const plan = planFor(area); visitorStage.scale.set(plan.x, 1, plan.z); scene.add(visitorStage);
  let info: ActorInfo = { fae: { x: 0, y: 0, z: 0 }, party: [], npcs: [], critters: [], temps: [] };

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
    const jumped = fresh || Math.hypot(x - pos.x, z - pos.z) > 1.6;
    const dx = jumped ? 0 : x - pos.x; const dz = jumped ? 0 : z - pos.z;
    const { y, vy } = spot.jump ?? { y: 0, vy: 0 };
    const lift = (spot.lift ?? 0) / PLAZA_SCALE + y;
    pos.set(x, lift, z);
    if (fresh) { who.reset(); root.rotation.y = FACING_YAW[spot.facing]; }
    who.draw(dx, dz, frame.seconds, frame.dt, {
      grounded: lift < 0.02, vy, attackPose: 0, specialPose: 0,
      faceYaw: FACING_YAW[spot.facing],
    });
    root.rotation.z = spot.tilt ?? 0;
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
      const walked = last?.id === member.id ? interpolatePoint(last, member, alpha) : member;
      const ride = rides?.party.get(member.id);
      const byId = posed(`party:${member.id}`, {
        point: ride ?? walked, facing: ride?.facing ?? member.facing, lift: ride?.lift ?? 0,
      }, state, reducedMotion);
      // Cutscenes and rides place people exactly; otherwise nobody stands inside anybody.
      const directed = !indoor || state.cutscene !== null || ride !== undefined;
      move(who, posed(`party:${index}`, byId, state, reducedMotion), frame, fresh,
        directed ? undefined : (at) => makeRoom(member.id, at, placed, frame.dt, fresh));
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

  const drawCritters = (frame: ActorFrame): ActorInfo["critters"] => {
    for (const model of animals.values()) model.root.visible = false;
    const { x: fx, z: fz } = onStage(frame.player.x, frame.player.y);
    return crittersIn(world, frame.state).map((piece) => {
      // A recurring den can host a different species on the next visit.
      const key = `${piece.id}:${piece.species}`; let model = animals.get(key);
      if (model === undefined) {
        model = fieldAnimal(piece.species, scene, indoor); animals.set(key, model);
      }
      const { x, z } = onStage(piece.px, piece.py);
      model.root.visible = true; model.root.position.set(x, 0, z);
      model.update(frame.seconds, piece.mood === "calm", fx - x, fz - z, frame.dt);
      return { id: piece.id, species: piece.species, mood: piece.mood, x: piece.px, y: piece.py };
    });
  };

  const bystanders = (): Ground[] => [
    ...[...info.npcs, ...info.critters].map(({ x, y }) => onStage(x, y)),
  ];

  return {
    info: () => info,
    feet: () => [
      [fae.pos.x, fae.pos.y, fae.pos.z, 0.34],
      ...[...info.party, ...bystanders()].map(({ x, z }): [number, number, number, number] =>
        [x, 0, z, 0.36]),
    ],
    crowd: () => bystanders().filter(({ x, z }) => Math.hypot(x - fae.pos.x, z - fae.pos.z) < 3.4)
      .sort((a, b) => Math.hypot(a.x - fae.pos.x, a.z - fae.pos.z) -
        Math.hypot(b.x - fae.pos.x, b.z - fae.pos.z))[0] ?? null,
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
      const { state, rides, reducedMotion } = frame;
      const ride = rides?.fae;
      const spot = posed("fae", {
        point: ride ?? frame.player, facing: ride?.facing ?? state.facing, lift: ride?.lift ?? 0,
        tilt: ride?.rotation ?? 0,
      }, state, reducedMotion);
      move(fae, { ...spot, jump: frame.jump, ...(frame.seated ? { lift: -9 } : {}) }, frame,
        !faeSettled);
      faeSettled = true;
      const friends = drawParty(frame);
      info = {
        fae: { x: fae.pos.x, y: fae.pos.y, z: fae.pos.z }, party: friends, npcs: drawNpcs(frame),
        critters: drawCritters(frame), temps: drawTemps(frame),
      };
      place.update(frame.seconds, fae.pos);
      for (const visitor of visitors.values()) visitor.update(frame.seconds, fae.pos);
    },
  };
}

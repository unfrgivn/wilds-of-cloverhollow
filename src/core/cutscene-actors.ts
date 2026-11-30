import {
  addEffect, applyDespawnTemp, applyFlagStep, applySpawnTemp, cutsceneSpriteIds,
  dominantDirection, finishCutscene, markCutsceneSeen, prepareTickCutscene, withCutscene,
} from "./cutscene-steps";
import {
  CUTSCENE_EFFECT_TICKS, CUTSCENE_LETTERBOX_TICKS, CUTSCENE_SKIP_HOLD_TICKS, isCutsceneSeen,
  type OpenCutsceneKnot,
} from "./cutscene-types";
import { npcLivePoint } from "./npc-stroll";
import type {
  CutsceneActorOverride, CutsceneCameraTarget, CutscenePose, CutsceneTempActor, Direction, Point,
  State, World,
} from "./types";

export {
  CUTSCENE_EFFECT_TICKS, CUTSCENE_LETTERBOX_TICKS, CUTSCENE_SKIP_HOLD_TICKS, addEffect,
  applyDespawnTemp, applyFlagStep, applySpawnTemp, cutsceneSpriteIds, dominantDirection,
  finishCutscene, isCutsceneSeen, markCutsceneSeen, prepareTickCutscene, withCutscene,
  type OpenCutsceneKnot,
};

export function findPartyIndex(state: State, key: string): number {
  if (/^\d+$/.test(key)) {
    const index = Number(key);
    return index >= 0 && index < state.party.length ? index : -1;
  }
  return state.party.findIndex((member) => member.id === key);
}

export type ResolvedActor =
  | { kind: "fae"; key: "fae" }
  | { kind: "party"; index: number; id: string; key: string }
  | { kind: "npc"; id: string; key: string }
  | { kind: "temp"; index: number; id: string; key: string };

export function resolveActor(state: State, ref: string): ResolvedActor | undefined {
  if (ref === "fae") return { kind: "fae", key: "fae" };
  if (ref.startsWith("party:")) {
    const index = findPartyIndex(state, ref.slice("party:".length));
    const member = index >= 0 ? state.party[index] : undefined;
    if (member === undefined) return undefined;
    return { kind: "party", index, id: member.id, key: `party:${member.id}` };
  }
  if (ref.startsWith("npc:")) {
    const id = ref.slice("npc:".length);
    return { kind: "npc", id, key: `npc:${id}` };
  }
  const tempActors = state.cutscene?.tempActors ?? [];
  const tempId = ref.startsWith("temp:") ? ref.slice("temp:".length) : ref;
  const tempIndex = tempActors.findIndex((actor) => actor.id === tempId);
  if (tempIndex >= 0) return { kind: "temp", index: tempIndex, id: tempId, key: `temp:${tempId}` };
  return undefined;
}

export function canonicalActorKey(state: State, ref: string): string {
  return resolveActor(state, ref)?.key ?? ref;
}

export function getActorPosition(world: World, state: State, ref: string): Point | undefined {
  const actor = resolveActor(state, ref);
  if (actor === undefined) return undefined;
  if (actor.kind === "fae") return { x: state.player.x, y: state.player.y };
  if (actor.kind === "party") {
    const member = state.party[actor.index];
    return member === undefined ? undefined : { x: member.x, y: member.y };
  }
  if (actor.kind === "temp") {
    const temp = state.cutscene?.tempActors[actor.index];
    return temp === undefined ? undefined : { x: temp.x, y: temp.y };
  }
  const override = state.cutscene?.actorOverrides[actor.key];
  if (override?.x !== undefined && override.y !== undefined)
    return { x: override.x, y: override.y };
  const area = world.areas[state.area];
  const npc = area?.npcs.find((item) => item.id === actor.id);
  if (npc === undefined) return undefined;
  const live = npcLivePoint(state, npc);
  return { x: live.x, y: live.y };
}

export function getActorFacing(world: World, state: State, ref: string): Direction {
  const actor = resolveActor(state, ref);
  if (actor === undefined) return "down";
  if (actor.kind === "fae") return state.facing;
  if (actor.kind === "party") return state.party[actor.index]?.facing ?? "down";
  if (actor.kind === "temp") return state.cutscene?.tempActors[actor.index]?.facing ?? "down";
  const override = state.cutscene?.actorOverrides[actor.key];
  if (override?.facing !== undefined) return override.facing;
  const area = world.areas[state.area];
  const npc = area?.npcs.find((item) => item.id === actor.id);
  return npc === undefined ? "down" : npcLivePoint(state, npc).facing;
}

export function setActorPose(state: State, ref: string, pose: CutscenePose | undefined): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const actor = resolveActor(state, ref);
  if (actor === undefined) return state;
  if (actor.kind === "temp") {
    const tempActors = cs.tempActors.map((item, idx): CutsceneTempActor => {
      if (idx !== actor.index) return item;
      const { pose: _p, poseTicks: _pt, ...base } = item;
      return pose === undefined || pose === "idle"
        ? base
        : { ...base, pose, poseTicks: 0 };
    });
    return withCutscene(state, { tempActors });
  }
  const existing = cs.actorOverrides[actor.key] ?? {};
  const { pose: _p, poseTicks: _pt, ...base } = existing;
  const nextOverride: CutsceneActorOverride =
    pose === undefined || pose === "idle" ? base : { ...base, pose, poseTicks: 0 };
  const overrides: Record<string, CutsceneActorOverride> = { ...cs.actorOverrides };
  if (Object.keys(nextOverride).length === 0) delete overrides[actor.key];
  else overrides[actor.key] = nextOverride;
  return withCutscene(state, { actorOverrides: overrides });
}

export function setActorFacing(
  world: World, state: State, ref: string, direction: Direction,
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const actor = resolveActor(state, ref);
  if (actor === undefined) return state;
  if (actor.kind === "fae") return { ...state, facing: direction };
  if (actor.kind === "party") {
    const party = state.party.map((member, idx) =>
      idx === actor.index ? { ...member, facing: direction } : member,
    );
    return { ...state, party };
  }
  if (actor.kind === "temp") {
    const tempActors = cs.tempActors.map((item, idx) =>
      idx === actor.index ? { ...item, facing: direction } : item,
    );
    return withCutscene(state, { tempActors });
  }
  const existing = cs.actorOverrides[actor.key];
  const basePos =
    existing?.x !== undefined && existing.y !== undefined
      ? { x: existing.x, y: existing.y }
      : getActorPosition(world, state, ref);
  const nextOverride: CutsceneActorOverride = {
    ...existing,
    ...(basePos === undefined ? {} : { x: basePos.x, y: basePos.y }),
    facing: direction,
  };
  return withCutscene(state, {
    actorOverrides: { ...cs.actorOverrides, [actor.key]: nextOverride },
  });
}

export function moveActorTo(world: World, state: State, ref: string, to: Point,
  facing: Direction, moved: number, moving: boolean): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const actor = resolveActor(state, ref);
  if (actor === undefined) return state;
  if (actor.kind === "fae") {
    return {
      ...state,
      player: { x: to.x, y: to.y },
      facing,
      motion: { distance: state.motion.distance + moved, moving },
    };
  }
  if (actor.kind === "party") {
    const party = state.party.map((member, idx) =>
      idx !== actor.index
        ? member
        : {
            ...member,
            x: to.x,
            y: to.y,
            facing,
            motion: { distance: member.motion.distance + moved, moving },
            stillTicks: 0,
            trail: [{ x: to.x, y: to.y }],
          },
    );
    return { ...state, party };
  }
  if (actor.kind === "temp") {
    const tempActors = cs.tempActors.map((item, idx) =>
      idx !== actor.index
        ? item
        : {
            ...item,
            x: to.x,
            y: to.y,
            facing,
            moving,
            distance: item.distance + moved,
          },
    );
    return withCutscene(state, { tempActors });
  }
  const existing = cs.actorOverrides[actor.key];
  const prevDist = existing?.distance ?? 0;
  const nextOverride: CutsceneActorOverride = {
    ...existing,
    x: to.x,
    y: to.y,
    facing,
    moving,
    distance: prevDist + moved,
  };
  return withCutscene(state, {
    actorOverrides: { ...cs.actorOverrides, [actor.key]: nextOverride },
  });
}

export function resolveCameraTarget(
  world: World, state: State, target: CutsceneCameraTarget,
): Point {
  if (target === "fae") return { x: state.player.x, y: state.player.y };
  if (typeof target === "string") {
    const actorRef = target.slice("actor:".length);
    return getActorPosition(world, state, actorRef) ?? { x: state.player.x, y: state.player.y };
  }
  return target;
}

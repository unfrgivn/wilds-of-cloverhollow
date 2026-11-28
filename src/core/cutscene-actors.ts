import { setInkVariables } from "./ink";
import { npcLivePoint } from "./npc-stroll";
import { haltedParty } from "./party";
import type {
  ActionFrame, CutsceneActorOverride, CutsceneCameraTarget, CutsceneEffectKind,
  CutsceneEffectState, CutscenePose, CutsceneScript, CutsceneState, CutsceneStep,
  CutsceneTempActor, Direction, Point, State, World,
} from "./types";

export const CUTSCENE_SKIP_HOLD_TICKS = 30;
export const CUTSCENE_LETTERBOX_TICKS = 12;
export const CUTSCENE_EFFECT_TICKS = 28;

export type OpenCutsceneKnot = (world: World, state: State, knot: string) => State;

export function isCutsceneSeen(state: State, id: string): boolean {
  return state.cutscenesSeen?.includes(id) === true;
}

export function markCutsceneSeen(state: State, id: string): string[] {
  const existing = state.cutscenesSeen ?? [];
  return existing.includes(id) ? existing : [...existing, id];
}

export function finishCutscene(state: State, id: string): State {
  const { cutscene: _cutscene, ...rest } = state;
  return {
    ...rest,
    motion: { ...state.motion, moving: false },
    party: haltedParty(state.party),
    cutscenesSeen: markCutsceneSeen(state, id),
  };
}

export function dominantDirection(dx: number, dy: number, fallback: Direction): Direction {
  if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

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

export function withCutscene(state: State, patch: Partial<CutsceneState>): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  return { ...state, cutscene: { ...cs, ...patch } };
}

export function addEffect(state: State, kind: CutsceneEffectKind, at: Point): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const next: CutsceneEffectState = {
    kind,
    x: at.x,
    y: at.y,
    elapsed: 0,
    duration: CUTSCENE_EFFECT_TICKS,
  };
  return withCutscene(state, { effects: [...cs.effects, next] });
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
  world: World,
  state: State,
  ref: string,
  direction: Direction,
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

export function moveActorTo(
  world: World,
  state: State,
  ref: string,
  to: Point,
  facing: Direction,
  moved: number,
  moving: boolean,
): State {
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
  world: World,
  state: State,
  target: CutsceneCameraTarget,
): Point {
  if (target === "fae") return { x: state.player.x, y: state.player.y };
  if (typeof target === "string") {
    const actorRef = target.slice("actor:".length);
    return getActorPosition(world, state, actorRef) ?? { x: state.player.x, y: state.player.y };
  }
  return target;
}

export function applyFlagStep(
  world: World,
  state: State,
  flag: string,
  value: boolean,
  scope?: "ink" | "cutscene",
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const writeInk =
    scope === "ink" || (scope === undefined && world.storyVariable(state.ink, flag) !== undefined);
  const ink = writeInk ? setInkVariables(state.ink, { [flag]: value }) : state.ink;
  return {
    ...state,
    ink,
    cutscene: { ...cs, flags: { ...cs.flags, [flag]: value } },
  };
}

export function applySpawnTemp(
  world: World,
  state: State,
  step: Extract<CutsceneStep, { type: "spawnTempActor" }>,
  withEffect: boolean,
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const defaultScale =
    world.characters[step.sprite]?.scale ?? world.party[step.sprite]?.scale ?? 0.5;
  const created: CutsceneTempActor = {
    id: step.id,
    sprite: step.sprite,
    x: step.at.x,
    y: step.at.y,
    facing: step.facing ?? "down",
    scale: step.scale ?? defaultScale,
    moving: false,
    distance: 0,
  };
  const tempActors = [...cs.tempActors.filter((item) => item.id !== step.id), created];
  let next = withCutscene(state, { tempActors });
  if (withEffect && step.effect !== undefined) next = addEffect(next, step.effect, step.at);
  return next;
}

export function applyDespawnTemp(
  state: State,
  step: Extract<CutsceneStep, { type: "despawnTempActor" }>,
  withEffect: boolean,
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const existing = cs.tempActors.find((item) => item.id === step.id);
  const tempActors = cs.tempActors.filter((item) => item.id !== step.id);
  let next = withCutscene(state, { tempActors });
  if (withEffect && step.effect !== undefined && existing !== undefined)
    next = addEffect(next, step.effect, { x: existing.x, y: existing.y });
  return next;
}

export function prepareTickCutscene(cs: CutsceneState, input: ActionFrame): CutsceneState {
  const effects = cs.effects
    .map((item) => ({ ...item, elapsed: item.elapsed + 1 }))
    .filter((item) => item.elapsed < item.duration);
  const emotes = cs.emotes
    .map((item) => ({ ...item, elapsed: item.elapsed + 1 }))
    .filter((item) => item.elapsed < item.duration);
  const tempActors = cs.tempActors.map((actor) => ({
    ...actor,
    moving: false,
    ...(actor.pose === undefined ? {} : { poseTicks: (actor.poseTicks ?? 0) + 1 }),
  }));
  const actorOverrides: Record<string, CutsceneActorOverride> = {};
  for (const [key, override] of Object.entries(cs.actorOverrides)) {
    actorOverrides[key] = {
      ...override,
      ...(override.moving === undefined ? {} : { moving: false }),
      ...(override.pose === undefined ? {} : { poseTicks: (override.poseTicks ?? 0) + 1 }),
    };
  }
  return {
    ...cs,
    tick: cs.tick + 1,
    tickSfx: [],
    effects,
    emotes,
    tempActors,
    actorOverrides,
    cancelHoldTicks: input.cancel ? cs.cancelHoldTicks + 1 : 0,
  };
}

function collectSpriteIds(steps: readonly CutsceneStep[], target: Set<string>): void {
  for (const step of steps) {
    if (step.type === "spawnTempActor") target.add(step.sprite);
    else if (step.type === "parallel") collectSpriteIds(step.steps, target);
  }
}

export function cutsceneSpriteIds(script: CutsceneScript): string[] {
  const sprites = new Set<string>();
  collectSpriteIds(script.steps, sprites);
  return [...sprites];
}

import { CUTSCENE_EFFECT_TICKS } from "./cutscene-types";
import { setInkVariables } from "./ink";
import { haltedParty } from "./party";
import type {
  ActionFrame, CutsceneActorOverride, CutsceneEffectKind, CutsceneEffectState, CutsceneScript,
  CutsceneState, CutsceneStep, CutsceneTempActor, Direction, Point, State, World,
} from "./types";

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

export function withCutscene(state: State, patch: Partial<CutsceneState>): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  return { ...state, cutscene: { ...cs, ...patch } };
}

export function addEffect(state: State, kind: CutsceneEffectKind, at: Point): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const next: CutsceneEffectState = {
    kind, x: at.x, y: at.y, elapsed: 0, duration: CUTSCENE_EFFECT_TICKS,
  };
  return withCutscene(state, { effects: [...cs.effects, next] });
}

export function applyFlagStep(
  world: World, state: State, flag: string, value: boolean, scope?: "ink" | "cutscene",
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const writeInk =
    scope === "ink" || (scope === undefined && world.storyVariable(state.ink, flag) !== undefined);
  const ink = writeInk ? setInkVariables(state.ink, { [flag]: value }) : state.ink;
  return { ...state, ink, cutscene: { ...cs, flags: { ...cs.flags, [flag]: value } } };
}

export function applySpawnTemp(
  world: World, state: State, step: Extract<CutsceneStep, { type: "spawnTempActor" }>,
  withEffect: boolean,
): State {
  const cs = state.cutscene;
  if (cs === undefined) return state;
  const defaultScale =
    world.characters[step.sprite]?.scale ?? world.party[step.sprite]?.scale ?? 0.5;
  const created: CutsceneTempActor = {
    id: step.id, sprite: step.sprite, x: step.at.x, y: step.at.y,
    facing: step.facing ?? "down", scale: step.scale ?? defaultScale, moving: false, distance: 0,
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

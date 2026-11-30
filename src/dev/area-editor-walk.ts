import {
  createState, distance, drainTicks, step,
  type Area, type Fixture, type State, type World,
} from "../core";
import type { Keyboard } from "../platform/keyboard";
import {
  createNavPathFollower, mergeNavSteerInput, type NavPathFollower,
} from "../shell/nav-steer";
import type { EditorSelection } from "./area-editor-model";

const STEP_MS = 1000 / 60;

export type WalkPendingDoor = { area: string; spawn: string };

export type WalkDeps = {
  world: World;
  baseFixture: Fixture;
  initialAreaId: string;
  keyboard: Keyboard;
  getArea: () => Area;
  getSelection: () => EditorSelection;
  onPartyFallback: () => void;
  onPrompt: (text: string | null) => void;
  onTransition: () => void;
};

export type WalkController = {
  state: () => State;
  previous: () => State;
  spawnId: () => string;
  nav: () => NavPathFollower;
  pendingDoor: () => WalkPendingDoor | null;
  setPendingDoor: (door: WalkPendingDoor | null) => void;
  resetNav: () => void;
  enter: (areaId: string, preferredSpawn?: string) => void;
  advance: (dtMs: number, active: boolean) => void;
  alpha: () => number;
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function createWalkController(deps: WalkDeps): WalkController {
  const { world } = deps;
  let state: State = createState(world, deps.baseFixture);
  let previousState = state;
  let pendingDoor: WalkPendingDoor | null = null;
  let navFollower = createNavPathFollower(world);
  let spawnId = "";
  let accumulatorMs = 0;

  const enter = (areaId: string, preferredSpawn?: string): void => {
    const area = world.areas[areaId] ?? deps.getArea();
    const spawnKeys = Object.keys(area.spawns);
    spawnId = preferredSpawn !== undefined && area.spawns[preferredSpawn] !== undefined
      ? preferredSpawn
      : (spawnKeys[0] ?? "");
    const base = { ...deps.baseFixture, area: areaId, spawn: spawnId };
    try {
      state = createState(world, { ...base, party: ["maddie"] });
    } catch {
      deps.onPartyFallback();
      state = createState(world, { ...base, party: [] });
    }
    previousState = state;
  };

  const advance = (dtMs: number, active: boolean): void => {
    if (!active) {
      accumulatorMs = 0;
      return;
    }
    const drained = drainTicks(accumulatorMs + dtMs, STEP_MS, 4);
    accumulatorMs = drained.remainingMs;
    for (let i = 0; i < drained.ticks; i += 1) {
      const frame = mergeNavSteerInput(deps.keyboard.frame(), false, true, navFollower, state);
      const stepped = step(world, state, frame);
      if (stepped.state.transition !== null) {
        pendingDoor = { ...stepped.state.transition.target };
        navFollower.clear();
        deps.onTransition();
        break;
      }
      previousState = state;
      state = stepped.state;
    }
    const near = deps.getArea().interactables.find(
      (item) => distance(state.player, item.point) <= world.tunables.interact.range,
    );
    deps.onPrompt(near === undefined ? null : `${near.prompt}: ${near.id} (${near.knot})`);
  };

  enter(deps.initialAreaId);

  return {
    state: () => state,
    previous: () => previousState,
    spawnId: () => spawnId,
    nav: () => navFollower,
    pendingDoor: () => pendingDoor,
    setPendingDoor: (door) => { pendingDoor = door; },
    resetNav: () => { navFollower = createNavPathFollower(world); },
    enter,
    advance,
    alpha: () => clamp(accumulatorMs / STEP_MS, 0, 1),
  };
}

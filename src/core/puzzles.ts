import type { Area, Point, State, World } from "./types";
import { distance, pointInPolygon, resolveCollision, validResolved } from "./geometry";
import { fluteTierBonuses } from "./workbench";
import { frozenBase, openFluteWheel, stepFluteWheel } from "./puzzles-flute";
import { stepLassoSwing, triggerLasso } from "./puzzles-lasso";
import {
  DEFAULT_PLATE_RADIUS, DEFAULT_PUSHABLE_RADIUS, availableHoldCompanion, evaluatePuzzleGoals,
  facingBetween, isPuzzleSolved, isSteppingStoneGroupLit, mirrorOrientation, nearbyResonanceBell,
  nudgeOutOfUnlitGaps, pruneAreaState, pushablePosition, resetPushable, rotateOrientation,
  targetPuzzleAction, type AreaPuzzleState, type PressurePlateDef, type PushableLiveState,
  type PuzzleActionTarget,
} from "./puzzles-queries";

export * from "./puzzles-queries";
export { openFluteWheel, stepFluteWheel, stepLassoSwing, triggerLasso };

const PUSH_WALK_SPEED = 2.4;
const SNOWBALL_SLIDE_SPEED = 6.0;
const SNOWBALL_PLATE_SNAP = 14;

export function applyPuzzleConfirm(
  world: World,
  area: Area,
  state: State,
  input: State["previousInput"],
  action: PuzzleActionTarget,
): State {
  if (action.kind === "reset-pushable") {
    return resetPushable(world, area, state, input, action.id);
  }

  if (action.kind === "play-bell") {
    const bell = area.puzzles?.bells?.find((item) => item.id === action.id);
    return bell === undefined ? state : openFluteWheel(state, input, bell);
  }

  if (action.kind === "rotate-mirror") {
    const mirror = area.puzzles?.mirrors?.find((item) => item.id === action.id);
    if (mirror === undefined) return state;
    const rotated = rotateOrientation(mirrorOrientation(area, state, mirror));
    return evaluatePuzzleGoals(world, area, {
      ...frozenBase(state, input),
      puzzleArea: {
        ...(state.puzzleArea ?? {}),
        mirrors: { ...(state.puzzleArea?.mirrors ?? {}), [mirror.id]: rotated },
      },
    });
  }

  const plate = area.puzzles?.plates?.find((item) => item.id === action.id);
  if (plate === undefined) return state;

  if (action.kind === "release-plate") {
    const held = { ...(state.puzzleArea?.heldPlates ?? {}) };
    delete held[plate.id];
    const nextPuzzleArea: AreaPuzzleState = { ...(state.puzzleArea ?? {}) };
    if (Object.keys(held).length === 0) delete nextPuzzleArea.heldPlates;
    else nextPuzzleArea.heldPlates = held;
    return { ...frozenBase(state, input), puzzleArea: pruneAreaState(nextPuzzleArea) };
  }

  const companion = availableHoldCompanion(state, plate);
  if (companion === undefined) return state;
  const platePoint = { x: plate.x, y: plate.y };
  const party = state.party.map((member) =>
    member.id === companion.id
      ? {
          ...member,
          x: platePoint.x,
          y: platePoint.y,
          facing: facingBetween(platePoint, state.player),
          motion: { ...member.motion, moving: false },
          trail: [platePoint],
        }
      : member,
  );
  return evaluatePuzzleGoals(world, area, {
    ...state,
    tick: state.tick + 1,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party,
    puzzleArea: {
      ...(state.puzzleArea ?? {}),
      heldPlates: { ...(state.puzzleArea?.heldPlates ?? {}), [plate.id]: companion.id },
    },
  });
}

export function tryPuzzleConfirm(
  world: World,
  area: Area,
  state: State,
  input: State["previousInput"],
): State | undefined {
  const action = targetPuzzleAction(world, state);
  return action === undefined ? undefined : applyPuzzleConfirm(world, area, state, input, action);
}

export function stepPuzzleIntercept(
  world: World,
  area: Area,
  solidFor: (targetState: State, excludeId?: string) => Area,
  state: State,
  input: State["previousInput"],
): State | undefined {
  if (state.transition !== null) return undefined;
  if (state.puzzleArea?.fluteWheel !== undefined) return stepFluteWheel(world, area, state, input);
  if (state.puzzleArea?.lasso?.kind === "swing") {
    return stepLassoSwing(world, area, solidFor(state), state, input);
  }
  if (state.finale !== null) return undefined;

  const lanternEdge = input.lantern === true && state.previousInput.lantern !== true;
  if (lanternEdge && world.storyVariable(state.ink, "has_lantern") === true) {
    const toggled: State = {
      ...state,
      tick: state.tick + 1,
      lantern: !state.lantern,
      previousInput: { ...input },
    };
    if (area.puzzles === undefined) return toggled;
    return toggled.lantern
      ? evaluatePuzzleGoals(world, area, toggled)
      : nudgeOutOfUnlitGaps(world, area, solidFor(toggled), toggled);
  }

  const fluteEdge = input.flute === true && state.previousInput.flute !== true;
  if (fluteEdge && world.storyVariable(state.ink, "has_flute") === true) {
    const bell = nearbyResonanceBell(
      area,
      state.player,
      fluteTierBonuses(state).bellRadiusScale,
    );
    return bell === undefined ? undefined : openFluteWheel(state, input, bell);
  }

  const lassoEdge = input.lasso === true && state.previousInput.lasso !== true;
  if (
    lassoEdge &&
    state.puzzleArea?.lasso === undefined &&
    world.storyVariable(state.ink, "has_lasso") === true
  ) {
    return triggerLasso(world, area, (excludeId) => solidFor(state, excludeId), state, input);
  }
  return undefined;
}

function plateOccupiedByOther(
  area: Area,
  state: State,
  plate: PressurePlateDef,
  excludePushableId: string,
): boolean {
  const holderId = state.puzzleArea?.heldPlates?.[plate.id];
  if (holderId !== undefined && state.party.some((m) => m.id === holderId)) return true;
  const radius = plate.radius ?? DEFAULT_PLATE_RADIUS;
  for (const other of area.puzzles?.pushables ?? []) {
    if (other.id === excludePushableId) continue;
    if (distance(pushablePosition(area, state, other), plate) <= radius) return true;
  }
  return false;
}

export function stepPuzzles(
  world: World,
  area: Area,
  solidForPushable: (excludeId?: string) => Area,
  state: State,
  input: State["previousInput"],
): State {
  let next = state;
  let areaState: AreaPuzzleState | undefined = state.puzzleArea;
  let dirtyAreaState = false;
  const ensureAreaState = (): AreaPuzzleState => {
    if (areaState === undefined) areaState = {};
    dirtyAreaState = true;
    return areaState;
  };

  if (areaState?.lasso !== undefined && areaState.lasso.kind !== "swing") {
    const nextArcTick = areaState.lasso.tick + 1;
    const target = ensureAreaState();
    if (nextArcTick >= areaState.lasso.duration) {
      const { lasso: _done, ...rest } = target;
      areaState = pruneAreaState(rest);
    } else {
      areaState = {
        ...target,
        lasso: {
          ...areaState.lasso,
          from: { x: next.player.x, y: next.player.y },
          tick: nextArcTick,
        },
      };
    }
  }

  const puzzles = area.puzzles;
  if (puzzles === undefined) return dirtyAreaState ? { ...next, puzzleArea: areaState } : next;

  const moveLen = Math.sqrt(input.move.x * input.move.x + input.move.y * input.move.y);
  const pushables = puzzles.pushables ?? [];
  if (pushables.length > 0) {
    let liveMap = areaState?.pushables;

    if (moveLen > 0.001) {
      const scale = moveLen > 1 ? 1 / moveLen : 1;
      const ux = input.move.x * scale;
      const uy = input.move.y * scale;

      for (const def of pushables) {
        const currentLive = liveMap?.[def.id];
        if (currentLive?.sliding !== undefined) continue;
        const pos = currentLive === undefined
          ? { x: def.x, y: def.y }
          : { x: currentLive.x, y: currentLive.y };
        const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
        const dx = pos.x - next.player.x;
        const dy = pos.y - next.player.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > world.tunables.playerRadius + radius + 4 || dist < 0.001) continue;
        if ((dx * ux + dy * uy) / dist < 0.55) continue;

        const ax = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 1 : -1) : 0;
        const ay = Math.abs(dx) >= Math.abs(dy) ? 0 : dy >= 0 ? 1 : -1;

        if (def.slides === true) {
          liveMap = {
            ...(liveMap ?? {}),
            [def.id]: { x: pos.x, y: pos.y, sliding: { dx: ax, dy: ay } },
          };
          areaState = { ...ensureAreaState(), pushables: liveMap };
          next = { ...next, puzzleArea: areaState };
        } else {
          const pushSolid = solidForPushable(def.id);
          const resolved = resolveCollision(
            { x: pos.x + ax * PUSH_WALK_SPEED, y: pos.y + ay * PUSH_WALK_SPEED },
            pushSolid,
            radius,
          );
          const progress = (resolved.x - pos.x) * ax + (resolved.y - pos.y) * ay;
          if (validResolved(resolved, pushSolid, radius) && progress > 0.01) {
            liveMap = { ...(liveMap ?? {}), [def.id]: { x: resolved.x, y: resolved.y } };
            areaState = { ...ensureAreaState(), pushables: liveMap };
            next = { ...next, puzzleArea: areaState };
          }
        }
      }
    }

    for (const def of pushables) {
      const currentLive = liveMap?.[def.id];
      if (currentLive?.sliding === undefined) continue;
      const { dx: ax, dy: ay } = currentLive.sliding;
      const radius = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
      const pushSolid = solidForPushable(def.id);
      let cur: Point = { x: currentLive.x, y: currentLive.y };
      let stillSliding = true;

      for (let half = 0; half < 2 && stillSliding; half += 1) {
        const stepDist = SNOWBALL_SLIDE_SPEED / 2;
        const candidate = { x: cur.x + ax * stepDist, y: cur.y + ay * stepDist };

        let snapped = false;
        for (const plate of puzzles.plates ?? []) {
          if (plateOccupiedByOther(area, next, plate, def.id)) continue;
          const distAfter = distance(candidate, plate);
          if (distAfter <= SNOWBALL_PLATE_SNAP && distAfter < distance(cur, plate)) {
            cur = { x: plate.x, y: plate.y };
            stillSliding = false;
            snapped = true;
            break;
          }
        }
        if (snapped) break;

        const resolved = resolveCollision(candidate, pushSolid, radius);
        const progress = (resolved.x - cur.x) * ax + (resolved.y - cur.y) * ay;
        if (!validResolved(resolved, pushSolid, radius) || progress < stepDist * 0.5) {
          if (validResolved(resolved, pushSolid, radius) && progress > 0.05) cur = resolved;
          stillSliding = false;
          break;
        }
        cur = resolved;
      }

      const updatedLive: PushableLiveState = stillSliding
        ? { x: cur.x, y: cur.y, sliding: { dx: ax, dy: ay } }
        : { x: cur.x, y: cur.y };
      liveMap = { ...(liveMap ?? {}), [def.id]: updatedLive };
      areaState = { ...ensureAreaState(), pushables: liveMap };
      next = { ...next, puzzleArea: areaState };
    }
  }

  for (const group of puzzles.steppingStones ?? []) {
    if ((areaState?.steppedGroups ?? []).includes(group.id)) continue;
    if (
      group.permanentOnPuzzle !== undefined &&
      isPuzzleSolved(world, next, group.permanentOnPuzzle)
    ) continue;
    if (!isSteppingStoneGroupLit(world, next, group)) continue;
    const onGroup =
      pointInPolygon(next.player, group.gapPolygon) ||
      group.stones.some((stone) => distance(next.player, stone) <= 24);
    if (onGroup) {
      const target = ensureAreaState();
      areaState = { ...target, steppedGroups: [...(target.steppedGroups ?? []), group.id] };
      next = { ...next, puzzleArea: areaState };
    }
  }

  if (dirtyAreaState) next = { ...next, puzzleArea: areaState };
  return evaluatePuzzleGoals(world, area, next);
}

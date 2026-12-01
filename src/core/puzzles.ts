import type { Area, Point, State, World } from "./types";
import { distance, pointInPolygon, resolveCollision, validResolved } from "./geometry";
import {
  DEFAULT_PLATE_RADIUS, DEFAULT_PUSHABLE_RADIUS, evaluatePuzzleGoals, isPuzzleSolved,
  isSteppingStoneGroupLit, pruneAreaState, pushablePosition, type AreaPuzzleState,
  type PressurePlateDef, type PushableLiveState,
} from "./puzzles-queries";
export * from "./puzzles-queries";
export { applyPuzzleConfirm, stepPuzzleIntercept, tryPuzzleConfirm } from "./puzzles-confirm";
export { openFluteWheel, stepFluteWheel } from "./puzzles-flute";
export { stepLassoSwing, triggerLasso } from "./puzzles-lasso";
const PUSH_WALK_SPEED = 2.4, SNOWBALL_SLIDE_SPEED = 6.0, SNOWBALL_PLATE_SNAP = 14;

function plateOccupiedByOther(
  area: Area, state: State, plate: PressurePlateDef, excludePushableId: string,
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
  world: World, area: Area, solidForPushable: (excludeId?: string) => Area,
  state: State, input: State["previousInput"],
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

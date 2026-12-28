import type { Area, Point, State, World } from "./types";
import { distance, resolveMove } from "./geometry";
import { setInkVariables } from "./ink";
import {
  DEFAULT_PUSHABLE_RADIUS,
  pushablePosition,
  tracePrismBeams,
  type AreaPuzzleState,
  type PressurePlateDef,
} from "./puzzles-prism";

export const DEFAULT_PLATE_RADIUS = 28;

export function isPuzzleSolved(world: World, state: State, puzzleId: string): boolean {
  if (state.puzzles?.[puzzleId] === true) return true;
  const current = world.areas[state.area];
  const goal =
    current?.puzzles?.goals?.find((item) => item.id === puzzleId) ??
    Object.values(world.areas)
      .flatMap((area) => area.puzzles?.goals ?? [])
      .find((item) => item.id === puzzleId);
  if (
    goal?.inkVariable !== undefined &&
    world.storyVariable(state.ink, goal.inkVariable) === true
  ) {
    return true;
  }
  return false;
}

export function isPressurePlateActive(
  area: Area,
  state: State,
  plate: PressurePlateDef,
): boolean {
  const radius = plate.radius ?? DEFAULT_PLATE_RADIUS;

  // Strict companion lock: only the named party member satisfies the plate.
  // Fae, other companions, and pushables never count; no fallback is allowed.
  if (plate.requiredCompanion !== undefined) {
    if (state.area !== area.id) return false;
    const required = plate.requiredCompanion;
    const holderId = state.puzzleArea?.heldPlates?.[plate.id];
    if (plate.companionHold === true) {
      if (holderId !== required) return false;
    } else if (holderId !== undefined && holderId !== required) {
      return false;
    }
    const member = state.party.find((item) => item.id === required);
    return member !== undefined && distance(member, plate) <= radius + 8;
  }

  if (state.area === area.id && distance(state.player, plate) <= radius) return true;
  if (state.area === area.id) {
    const holderId = state.puzzleArea?.heldPlates?.[plate.id];
    if (holderId !== undefined) {
      const holder = state.party.find((member) => member.id === holderId);
      if (holder !== undefined && distance(holder, plate) <= radius + 8) return true;
    }
  }
  for (const def of area.puzzles?.pushables ?? []) {
    const pos = pushablePosition(area, state, def);
    const pr = def.radius ?? DEFAULT_PUSHABLE_RADIUS;
    if (distance(pos, plate) <= radius + pr * 0.35) return true;
  }
  return false;
}

export function clearPuzzleArea(state: State): State {
  if (state.puzzleArea === undefined) return state;
  const { puzzleArea: _cleared, ...rest } = state;
  return rest;
}

export function resolveOverworldMove(
  previous: Point,
  move: Point,
  speed: number,
  solid: Area,
  radius: number,
): Point {
  const length = Math.sqrt(move.x * move.x + move.y * move.y);
  const scale = length > 1 ? 1 / length : 1;
  return resolveMove(
    previous,
    { x: previous.x + move.x * scale * speed, y: previous.y + move.y * scale * speed },
    solid,
    radius,
  );
}

export function pruneAreaState(areaState: AreaPuzzleState): AreaPuzzleState | undefined {
  return Object.keys(areaState).length === 0 ? undefined : areaState;
}

export function evaluatePuzzleGoals(world: World, area: Area, state: State): State {
  const goals = area.puzzles?.goals;
  if (goals === undefined || goals.length === 0) return state;

  let next = state;
  const beams =
    (area.puzzles?.receivers?.length ?? 0) > 0
      ? tracePrismBeams(area, next)
      : { segments: [], energizedReceivers: [], activeEmitters: [] };

  let changed = true;
  while (changed) {
    changed = false;
    for (const goal of goals) {
      if (next.puzzles?.[goal.id] === true) continue;
      const reqPlates = goal.requirePlates ?? [];
      const reqReceivers = goal.requireReceivers ?? [];
      const reqBells = goal.requireBells ?? [];
      const reqLevers = goal.requireLevers ?? [];
      const reqStepping = goal.requireSteppingStones ?? [];
      const reqPuzzles = goal.requirePuzzles ?? [];
      const totalReqs =
        reqPlates.length + reqReceivers.length + reqBells.length +
        reqLevers.length + reqStepping.length + reqPuzzles.length;
      const hasPartyReq = goal.minPartySize !== undefined && goal.minPartySize > 0;
      if (totalReqs === 0 && !hasPartyReq) continue;
      if (totalReqs > 0 && totalReqs === reqPuzzles.length &&
          !reqPuzzles.some((id) => next.puzzles?.[id] === true)) continue;
      if (goal.minPartySize !== undefined && next.party.length < goal.minPartySize) continue;

      const platesOk = reqPlates.every((id) => {
        const plate = area.puzzles?.plates?.find((item) => item.id === id);
        return plate !== undefined && isPressurePlateActive(area, next, plate);
      });
      if (!platesOk) continue;
      if (!reqReceivers.every((id) => beams.energizedReceivers.includes(id))) continue;
      const solvedBells = next.puzzleArea?.solvedBells ?? [];
      if (!reqBells.every((id) => solvedBells.includes(id))) continue;
      const pulledLevers = next.puzzleArea?.pulledLevers ?? [];
      if (!reqLevers.every((id) => pulledLevers.includes(id))) continue;
      const steppedGroups = next.puzzleArea?.steppedGroups ?? [];
      if (!reqStepping.every((id) => steppedGroups.includes(id))) continue;
      if (!reqPuzzles.every((id) => isPuzzleSolved(world, next, id))) continue;

      const alreadyInInk =
        goal.inkVariable !== undefined && world.storyVariable(next.ink, goal.inkVariable) === true;
      const islandCompletesBay =
        goal.inkVariable === "island_shells_solved" &&
        world.storyVariable(next.ink, "sue_joined") === true &&
        (next.critters.bluebird === "calm" ||
          world.storyVariable(next.ink, "bluebird_calmed") === true ||
          (next.calms.bluebird ?? 0) > 0 ||
          next.stickers.includes("bay-bluebird")) &&
        next.critters.lifeguard === "calm" &&
        next.critters["harbor-master"] === "calm" &&
        next.critters["glass-sculptor"] === "calm" &&
        world.storyVariable(next.ink, "treasure_found") === true;
      const ink =
        goal.inkVariable !== undefined && !alreadyInInk
          ? setInkVariables(next.ink, {
              [goal.inkVariable]: true,
              ...(islandCompletesBay ? { bay_trail_open: true } : {}),
            })
          : next.ink;
      const reward =
        goal.rewardCoins !== undefined && goal.rewardCoins > 0 && !alreadyInInk
          ? goal.rewardCoins
          : 0;
      const rewardSnacks =
        goal.rewardSnacks !== undefined && goal.rewardSnacks > 0 && !alreadyInInk
          ? goal.rewardSnacks
          : 0;
      const rewardScraps =
        goal.rewardScraps !== undefined && goal.rewardScraps > 0 && !alreadyInInk
          ? goal.rewardScraps
          : 0;
      const garden =
        rewardScraps > 0
          ? {
              ...(next.garden ?? { beds: [] }),
              scrapsBonus: (next.garden?.scrapsBonus ?? 0) + rewardScraps,
            }
          : next.garden;
      next = {
        ...next,
        ink,
        coins: next.coins + reward,
        snacks: next.snacks + rewardSnacks,
        ...(garden === undefined ? {} : { garden }),
        puzzles: { ...(next.puzzles ?? {}), [goal.id]: true },
        puzzleArea: {
          ...(next.puzzleArea ?? {}),
          lastSolved: { id: goal.id, tick: next.tick },
          ...(goal.knot === undefined ? {} : { pendingKnot: goal.knot }),
        },
      };
      changed = true;
    }
  }
  return next;
}

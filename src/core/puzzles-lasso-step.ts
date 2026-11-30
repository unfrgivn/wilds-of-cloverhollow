import type { Area, Point, State, World } from "./types";
import { resolveCollision } from "./geometry";
import { faeBox, partyContent, visibleFollowerSlot } from "./party";
import { facingBetween, pruneAreaState, type AreaPuzzleState } from "./puzzles-queries";

export function stepLassoSwing(
  world: World,
  area: Area,
  solid: Area,
  state: State,
  input: State["previousInput"],
): State {
  const lasso = state.puzzleArea?.lasso;
  if (lasso === undefined || lasso.kind !== "swing") return state;
  const from = lasso.landFrom ?? lasso.from;
  const to = lasso.landTo ?? lasso.to;
  const nextArcTick = lasso.tick + 1;
  const t = Math.min(1, nextArcTick / lasso.duration);
  const inv = 1 - t;
  const ctrl: Point = { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5 - 24 };
  const arcPoint: Point = {
    x: inv * inv * from.x + 2 * inv * t * ctrl.x + t * t * to.x,
    y: inv * inv * from.y + 2 * inv * t * ctrl.y + t * t * to.y,
  };
  const finished = nextArcTick >= lasso.duration;
  const openArea = { ...area, blockers: [] };
  const player = finished
    ? resolveCollision(to, solid, world.tunables.playerRadius)
    : resolveCollision(arcPoint, openArea, world.tunables.playerRadius);
  const facing = facingBetween(from, to);

  const heldIds = new Set(Object.values(state.puzzleArea?.heldPlates ?? {}));
  let party = state.party;
  if (finished) {
    const ahead = [{ point: player, box: faeBox }];
    let leader = player;
    party = state.party.map((member, index) => {
      if (heldIds.has(member.id)) return member;
      const content = partyContent(world, member.id);
      const slot =
        visibleFollowerSlot(
          solid,
          leader,
          leader,
          world.tunables.follow,
          content.box,
          ahead,
          index > 0,
        ) ?? resolveCollision(player, solid, world.tunables.follow.radius);
      ahead.push({ point: slot, box: content.box });
      leader = slot;
      return {
        ...member,
        x: slot.x,
        y: slot.y,
        facing,
        motion: { ...member.motion, moving: false },
        stillTicks: 0,
        trail: [slot, player],
      };
    });
  } else {
    party = state.party.map((member) => {
      if (heldIds.has(member.id)) return member;
      const resolved = resolveCollision(
        { x: member.x + (player.x - member.x) * 0.2, y: member.y + (player.y - member.y) * 0.2 },
        openArea,
        world.tunables.follow.radius,
      );
      return {
        ...member,
        x: resolved.x,
        y: resolved.y,
        facing,
        motion: { ...member.motion, moving: false },
      };
    });
  }

  const nextAreaState: AreaPuzzleState = { ...(state.puzzleArea ?? {}) };
  if (finished) delete nextAreaState.lasso;
  else nextAreaState.lasso = { ...lasso, tick: nextArcTick };
  return {
    ...state,
    tick: state.tick + 1,
    player,
    facing,
    previousInput: { ...input },
    motion: { ...state.motion, moving: false },
    party,
    puzzleArea: pruneAreaState(nextAreaState),
  };
}

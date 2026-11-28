import { effectiveRoamTunables } from "./blessings";
import type {
  Critter,
  FirstStrikeTool,
  FirstTouch,
  Point,
  State,
  Wild,
  WildMark,
  World,
} from "./types";
import type { BattleStatuses } from "./statuses";
import { fluteTierBonuses, lanternTierBonuses, lassoTierBonuses } from "./workbench";

export type { FirstStrikeTool };

export const FIRST_STRIKE_RANGE: Record<FirstStrikeTool, number> = {
  lasso: 190,
  lantern: 175,
  flute: 230,
};

export type FirstStrikeOpening = {
  message: string;
  calm: number;
  statuses?: BattleStatuses;
  lanternPeek: boolean;
  soothed: boolean;
};

// Meeting a recurring critter (spec 8, Milestone 51). A critter takes a moment
// to notice Fae in its sight before it gives chase, so she can get to it
// first; one already after her can catch her. Once she has calmed enough of a
// species, its critters remember her and calm on touch.
//
//   in sight:  0 ...... "?" ...... noticeTicks ... "!" ... noticeTicks + alertTicks
//              wandering, unaware   |  chasing ------------------------------->
//                                   noticed

/**
 * The critter's notice count after a tick: one more while Fae is in its sight
 * (up to the end of its "!"), and back to 0 when she isn't.
 */
export function nextNotice(
  critter: Wild,
  inSight: boolean,
  roam: World["tunables"]["roam"],
): number {
  return inSight ? Math.min(roam.noticeTicks + roam.alertTicks, critter.notice + 1) : 0;
}

/** Whether a critter has noticed Fae (and so is after her). */
export function noticed(critter: Wild, roam: World["tunables"]["roam"]): boolean {
  return critter.notice >= roam.noticeTicks;
}

/**
 * Who got the jump as Fae, moving `from` to `to`, met a critter: she surprised
 * it if it hadn't noticed her; it caught her if it had and she wasn't walking
 * toward it (standing, or going any way but at it); else neither.
 */
export function firstTouch(
  critter: Wild,
  roam: World["tunables"]["roam"],
  from: Point,
  to: Point,
): FirstTouch {
  if (!noticed(critter, roam)) return "surprised";
  const toward = (to.x - from.x) * (critter.x - from.x) + (to.y - from.y) * (critter.y - from.y);
  return toward > 0 ? "even" : "caught";
}

/** Whether a species knows Fae well enough to calm on touch. */
export function oldFriend(world: World, state: State, critter: Critter): boolean {
  return (state.calms[critter.species] ?? 0) >= world.battle.oldFriends.calms;
}

/** The marks over chaos recurring critters' heads: "?" unaware, then "!". */
export function wildMarks(world: World, state: State): WildMark[] {
  const { noticeTicks, alertTicks } =
    state.wild.length > 0 ? effectiveRoamTunables(world, state) : world.tunables.roam;
  return state.wild.flatMap((critter): WildMark[] => {
    if (critter.mood !== "chaos" || critter.notice === 0 ||
      critter.notice >= noticeTicks + alertTicks) return [];
    return [{
      key: `wild:${critter.den}`,
      kind: critter.kind,
      point: { x: critter.x, y: critter.y },
      mark: critter.notice < noticeTicks ? "?" : "!",
    }];
  });
}

/** Effective overworld first-strike range scaled by the tool's Workbench tier. */
export function firstStrikeRange(
  state: Pick<State, "toolTiers">,
  tool: FirstStrikeTool,
): number {
  const scale = tool === "lantern"
    ? lanternTierBonuses(state).rangeScale
    : tool === "lasso"
      ? lassoTierBonuses(state).reachScale
      : fluteTierBonuses(state).bellRadiusScale;
  return Math.round(FIRST_STRIKE_RANGE[tool] * scale);
}

/**
 * Finds the nearest roaming chaos critter within the overworld first-strike
 * range of `tool`, skipping calm critters and ones cooling down.
 */
export function findFirstStrikeTarget(
  world: World,
  state: State,
  tool: FirstStrikeTool,
): { critter: Critter; wildTouch: Wild } | undefined {
  const range = firstStrikeRange(state, tool);
  let bestDist = Infinity;
  let best: { critter: Critter; wildTouch: Wild } | undefined;
  for (const wild of state.wild) {
    if (wild.mood !== "chaos" || wild.cooldownTicks !== 0) continue;
    const critter = world.critters[wild.kind];
    if (critter === undefined) continue;
    const dx = wild.x - state.player.x;
    const dy = wild.y - state.player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= range && dist < bestDist) {
      bestDist = dist;
      best = { critter, wildTouch: wild };
    }
  }
  return best;
}

/**
 * Computes the battle opening for an overworld tool first-strike: message,
 * starting calm, opening status effects, lantern peek, and whether an old
 * friend calms playfully from afar.
 */
export function firstStrikeOpening(
  tool: FirstStrikeTool,
  critter: Critter,
  oldFriendHit: boolean,
  lassoFirstStrikeTurns: number,
): FirstStrikeOpening {
  if (tool === "lasso") {
    const turns = Math.max(2, Math.floor(lassoFirstStrikeTurns));
    return {
      message:
        `Fae's rainbow lasso loops around the ${critter.name}! ` +
        "It's Tangled and steadier already.",
      calm: Math.min(critter.calmMax - 1, oldFriendHit ? 25 : 15),
      statuses: { tangled: turns },
      lanternPeek: false,
      soothed: false,
    };
  }
  if (tool === "lantern") {
    return {
      message:
        `Fae's blacklight lantern dazzles the ${critter.name}! ` +
        "Its feelings glow bright and it's Distracted.",
      calm: Math.min(critter.calmMax - 1, 10),
      statuses: { distracted: 2 },
      lanternPeek: true,
      soothed: false,
    };
  }
  if (oldFriendHit) {
    return {
      message:
        `Fae plays a sweet flute melody from afar, and the ${critter.name} ` +
        "remembers her and calms right down!",
      calm: critter.calmMax,
      lanternPeek: false,
      soothed: true,
    };
  }
  return {
    message:
      `Fae's harmony flute lulls the ${critter.name} from afar! ` +
      "It's feeling Sleepy already.",
    calm: Math.min(critter.calmMax - 1, 25),
    statuses: { sleepy: 2 },
    lanternPeek: false,
    soothed: false,
  };
}

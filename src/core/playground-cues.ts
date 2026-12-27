import type { ActionFrame, Area, Direction, Point, State, World } from "./types";
import { resolveCollision } from "./geometry";
import { faeBox, partyContent, restingParty, visibleFollowerSlot } from "./party";
import type { SoundCue } from "./sound";
import { SLIDE_AT } from "./ride-slide";
import {
  PLAYGROUND_SANDBOX_LOCKET_KNOT, PLAYGROUND_SWING_MEMORY_KNOT, PLAYGROUND_SWING_MEMORY_VAR,
  SWING_MEMORY_MIN_AMPLITUDE, SWING_MEMORY_MIN_PUMPS,
  type PlaygroundState, type PlaygroundStoryTrigger,
} from "./playground-types";

const SWING_PUMP_CHIMES: readonly SoundCue[] = [
  "chime-red", "chime-yellow", "chime-green", "chime-blue",
];

/** Completes an active playground ride or dig, landing Fae cleanly and restoring followers. */
export function finishPlaygroundActivity(
  world: World, solid: Area, state: State, input: ActionFrame,
  landAt: Point, facing: Direction, repositionParty: boolean,
): State {
  const player = resolveCollision(landAt, solid, world.tunables.playerRadius);
  const digs = state.playground?.sandboxDigs;
  const nextPg: PlaygroundState | undefined =
    digs !== undefined && Object.keys(digs).length > 0 ? { sandboxDigs: digs } : undefined;
  let party = restingParty(state.party);
  if (repositionParty) {
    const ahead = [{ point: player, box: faeBox }]; let leader = player;
    party = state.party.map((member, index) => {
      const { box } = partyContent(world, member.id);
      const slot = visibleFollowerSlot(
        solid, leader, leader, world.tunables.follow, box, ahead, index > 0,
      ) ?? resolveCollision(player, solid, world.tunables.follow.radius);
      ahead.push({ point: slot, box }); leader = slot;
      return {
        ...member, x: slot.x, y: slot.y, facing, stillTicks: 0, trail: [slot, player],
        motion: { ...member.motion, moving: false },
      };
    });
  }
  const { playground: _old, ...rest } = state;
  return {
    ...rest, ...(nextPg === undefined ? {} : { playground: nextPg }),
    tick: state.tick + 1, player, facing, previousInput: { ...input },
    motion: { ...state.motion, moving: false }, party,
  };
}

/** Checks whether a completed sandbox dig or high swing peak triggers a one-shot story beat. */
export function resolvePlaygroundStoryTrigger(
  world: World, solid: Area, prev: State, stepped: State,
  input: ActionFrame, hasKnot: (knot: string) => boolean,
): PlaygroundStoryTrigger | undefined {
  if (stepped.area !== "playground") return undefined;
  const p = prev.playground?.active, n = stepped.playground?.active;
  if (
    p?.kind === "sandbox" && p.propId === "park-sandbox" && n === undefined &&
    world.storyVariable(stepped.ink, "playground_locket_found") !== true &&
    ((stepped.playground?.sandboxDigs?.["park-sandbox"] ?? 0) >= 2 ||
      world.storyVariable(stepped.ink, "playground_locket_quest") === true) &&
    hasKnot(PLAYGROUND_SANDBOX_LOCKET_KNOT)
  ) return { state: { ...stepped, tick: prev.tick }, knot: PLAYGROUND_SANDBOX_LOCKET_KNOT };
  if (
    n?.kind === "swing" && n.propId === "park-swing" &&
    n.pumps >= SWING_MEMORY_MIN_PUMPS && n.amplitude >= SWING_MEMORY_MIN_AMPLITUDE &&
    world.storyVariable(stepped.ink, PLAYGROUND_SWING_MEMORY_VAR) !== true &&
    hasKnot(PLAYGROUND_SWING_MEMORY_KNOT)
  ) {
    const out = finishPlaygroundActivity(world, solid, stepped, input, n.returnPoint, "down", true);
    return { state: { ...out, tick: prev.tick }, knot: PLAYGROUND_SWING_MEMORY_KNOT };
  }
  return undefined;
}

/** Projects pure playground state transitions into existing cozy acoustic SoundCues. */
export function playgroundSoundCues(previous: State, next: State): SoundCue[] {
  if (previous.area !== next.area) return [];
  const p = previous.playground?.active, n = next.playground?.active;
  if (n === undefined) return [];
  if (p === undefined) return [n.kind === "sandbox"
    ? "footstep-sand" : n.kind === "binoculars" ? "chime-blue" : "choice-select"];
  const cues: SoundCue[] = [];
  if (n.kind === "swing" && p.kind === "swing" && n.pumps > p.pumps) {
    const chime = SWING_PUMP_CHIMES[(n.pumps - 1) % SWING_PUMP_CHIMES.length];
    if (chime !== undefined) cues.push(chime);
  } else if (n.kind === "slide" && p.kind === "slide") {
    const swoosh = n.walkTicks + SLIDE_AT.push, land = n.walkTicks + SLIDE_AT.run;
    if (p.tick < swoosh && n.tick >= swoosh) cues.push("lasso-twirl");
    if (p.tick < land && n.tick >= land) cues.push("chime-yellow");
  } else if (n.kind === "seesaw" && p.kind === "seesaw" && n.bounces > p.bounces)
    cues.push(n.bounces % 2 === 1 ? "chime-green" : "chime-yellow");
  else if (n.kind === "sandbox" && p.kind === "sandbox" && !p.awarded && n.awarded)
    cues.push("chime-blue");
  return cues;
}

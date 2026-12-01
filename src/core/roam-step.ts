import type { Area, Point, State, Wild, World } from "./types";
import { effectiveRoamTunables } from "./blessings";
import { critterSeesPlayer, nextNotice, noticed } from "./encounter";
import { distance, resolveMove } from "./geometry";
import { sceneryArea } from "./props";
import { chooseRoamTarget } from "./roam-math";

// This visit's recurring critters for one tick (spec 8): while Fae is free,
// each chaos one wanders inside its den, pausing between seeded random
// targets, or chases her once it has noticed her in its sight (Milestone 51),
// giving up beyond its leash; one cooling down (after a battle or a run)
// heads home. Calm ones stand still.
export function stepWild(
  world: World,
  state: State,
  area: Area,
  player: Point,
  active: boolean,
): Pick<State, "wild" | "rng"> {
  let randomState = state;
  const roam = world.tunables.roam;
  const effectiveRoam = state.wild.length > 0 ? effectiveRoamTunables(world, state) : roam;
  const scenery = sceneryArea(world, state.ink, area);
  const wild = state.wild.map((previous): Wild => {
    const den = area.recurring?.dens[previous.den];
    const cooldownTicks = Math.max(0, previous.cooldownTicks - 1);
    if (den === undefined || !active || previous.mood === "calm")
      return { ...previous, cooldownTicks, moving: false };
    const home = previous.home ?? den.point;
    const leash = den.radius + roam.sight * 2;
    const inSight = critterSeesPlayer(previous, player, home, leash, effectiveRoam);
    const notice = nextNotice(previous, inSight, effectiveRoam);
    const chasing = noticed({ ...previous, notice }, effectiveRoam);
    let target = previous.target;
    let pauseTicks = previous.pauseTicks;
    if (chasing) target = player;
    else if (cooldownTicks > 0) target = home;
    else if (pauseTicks > 0) pauseTicks -= 1;
    else if (distance(previous, target) <= 0.5) {
      const picked = chooseRoamTarget(world, randomState, scenery, home, den.radius);
      target = picked.target;
      randomState = picked.state;
      pauseTicks = roam.pauseTicks;
    }
    const speed = chasing ? roam.chaseSpeed : roam.wanderSpeed;
    const gap = distance(previous, target);
    const amount = Math.min(speed, gap);
    const candidate = gap === 0
      ? { x: previous.x, y: previous.y }
      : {
          x: previous.x + (target.x - previous.x) * amount / gap,
          y: previous.y + (target.y - previous.y) * amount / gap,
        };
    const position = resolveMove(previous, candidate, scenery, world.tunables.follow.radius);
    const dx = position.x - previous.x;
    const dy = position.y - previous.y;
    const moved = Math.sqrt(dx * dx + dy * dy);
    const facing = Math.abs(dx) >= Math.abs(dy)
      ? (dx < 0 ? "left" : dx > 0 ? "right" : previous.facing)
      : (dy < 0 ? "up" : "down");
    return {
      ...previous,
      x: position.x,
      y: position.y,
      target,
      pauseTicks,
      cooldownTicks,
      facing,
      moving: moved > 0.0001,
      notice,
    };
  });
  return { wild, rng: randomState.rng };
}

import {
  calmedFact,
  isSpeciesCalmed,
  type Point,
  type State,
  type World,
} from "../core";
import {
  isRestorationZoneId,
  RESTORATION_ZONES,
  type RestorationDecalSpec,
  type RestorationZoneId,
} from "./restoration-zones";

export type RestorationStatus = {
  readonly zone: RestorationZoneId;
  readonly anchor: Point;
  readonly restored: boolean;
  readonly ringColor: number;
  readonly ringAccent: number;
  readonly decals: readonly RestorationDecalSpec[];
};

function inkTrue(world: World, state: State, name: string): boolean {
  return world.storyVariable(state.ink, name) === true;
}

/**
 * Projects an area's deterministic chaos-vs-restored state solely from existing
 * core `state.critters`, `state.calms`, `state.stickers`, and `state.ink` facts
 * (zero new core fields or save-version changes).
 */
export function evaluateAreaRestoration(
  world: World,
  state: State,
  areaId = state.area,
): RestorationStatus | null {
  if (!isRestorationZoneId(areaId)) return null;
  const spec = RESTORATION_ZONES[areaId];
  let restored = false;

  switch (areaId) {
    case "plaza":
      restored = calmedFact(world, state, "fountain-frog");
      break;
    case "park":
      restored = isSpeciesCalmed(world, state, "pup");
      break;
    case "bay": {
      const bluebirdCalm =
        isSpeciesCalmed(world, state, "bluebird") || inkTrue(world, state, "bluebird_calmed");
      const lifeguardChaotic =
        inkTrue(world, state, "lifeguard_back") && !calmedFact(world, state, "lifeguard");
      restored = bluebirdCalm && !lifeguardChaotic;
      break;
    }
    case "pass": {
      const hamsterCalm =
        isSpeciesCalmed(world, state, "hamster") || inkTrue(world, state, "lodge_open");
      const keeperChaotic =
        inkTrue(world, state, "keeper_back") && !calmedFact(world, state, "lodge-keeper");
      restored = hamsterCalm && !keeperChaotic;
      break;
    }
    case "woods": {
      const owlCalm =
        isSpeciesCalmed(world, state, "owl") || inkTrue(world, state, "clubhouse_claimed");
      const moonOwlChaotic =
        inkTrue(world, state, "moon_owl_out") && !calmedFact(world, state, "moon-owl");
      restored = owlCalm && !moonOwlChaotic;
      break;
    }
    case "school":
      restored = calmedFact(world, state, "principal");
      break;
    case "hills": {
      const wildCalm =
        isSpeciesCalmed(world, state, "lamb") ||
        isSpeciesCalmed(world, state, "hedgehog") ||
        calmedFact(world, state, "taco-chef");
      const chefChaotic =
        inkTrue(world, state, "taco_chef_out") && !calmedFact(world, state, "taco-chef");
      restored = wildCalm && !chefChaotic;
      break;
    }
    case "cavern":
      restored =
        (isSpeciesCalmed(world, state, "bat") && isSpeciesCalmed(world, state, "crystal-mole")) ||
        inkTrue(world, state, "cavern_chime_rung");
      break;
    case "enchanted":
      restored =
        world.storyVariable(state.ink, "forest_fizzy") === false ||
        calmedFact(world, state, "hooded-kid");
      break;
  }

  return {
    zone: spec.id,
    anchor: spec.anchor,
    restored,
    ringColor: spec.ringColor,
    ringAccent: spec.ringAccent,
    decals: spec.decals,
  };
}

/** Computes the furthest decal distance from the zone anchor so the wipe clears every patch. */
export function restorationMaxRadius(status: RestorationStatus): number {
  let furthest = 320;
  for (const item of status.decals) {
    const dist = Math.hypot(item.x - status.anchor.x, item.y - status.anchor.y);
    if (dist > furthest) furthest = dist;
  }
  return furthest + 180;
}

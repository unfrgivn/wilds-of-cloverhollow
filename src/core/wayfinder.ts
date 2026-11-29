import {
  resolveAct1Objective, resolveAct2Objective, resolvePostFinaleGem,
} from "./wayfinder-acts";
import {
  findAreaRoute, type AnchorSpec, type GraphWorld,
  type WayfinderObjective, type WayfinderResult,
} from "./wayfinder-graph";
import {
  makeObjective, resolveAct3CavernDeepObjective, resolveAct4CanopyObjective,
  type ObjectiveState,
} from "./wayfinder-objectives";

export * from "./wayfinder-graph";

/**
 * Pure story-progress objective resolver mirroring `storySoFar` in reverse order.
 * Strictly honors §1.2 secrecy: never names Milo before `milo_revealed` / Morning Epilogue.
 */
export function resolveWayfinderObjective(
  world: GraphWorld,
  state: ObjectiveState,
): WayfinderObjective {
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const calmed = (id: string): boolean => state.critters[id] === "calm";
  const goal = (
    area: string,
    anchors: readonly AnchorSpec[],
    label: string,
    maddieHint: string,
  ): WayfinderObjective => makeObjective(world, area, anchors, label, maddieHint);

  // 1. Morning Epilogue
  if (state.finale !== null || isSet("awake")) {
    return goal("kitchen", [{ kind: "npc", id: "milo-hoodie" }], "Morning Epilogue",
      "Meow! Good morning! Let's say hello to Milo by the front door!");
  }

  // 2. Post-Finale (Star Gems -> Grandpa Barnaby -> 100% Complete)
  if (isSet("festival_toast_done")) {
    const nextGem = resolvePostFinaleGem(world, state, isSet);
    if (nextGem !== null) return nextGem;
    if (!isSet("gem_reward_all")) {
      return goal("cafe", [{ kind: "npc", id: "barnaby" }], "Grandpa Barnaby",
        "Meow! All seven Star Gems! Let's show Grandpa Barnaby at the Café!");
    }
    return {
      area: state.area,
      targetPoint: { x: state.player.x, y: state.player.y },
      label: "Cloverhollow Complete",
      maddieHint: "Maddie purrs happily — we explored all of Cloverhollow together!",
      complete: true,
    };
  }

  // 3. Celebration / Sanctuary Festival
  if (
    isSet("milo_revealed") ||
    calmed("hooded-kid") ||
    world.storyVariable(state.ink, "forest_fizzy") === false
  ) {
    return goal("sanctuary", [{ kind: "npc", id: "fern" }], "Sanctuary Jubilee",
      "Meow! Everyone's gathering at the Wildlife Sanctuary for the Jubilee!");
  }

  // 4. Finale: Calm Hooded Kid
  if (isSet("heard_wish")) {
    return goal("enchanted", [{ kind: "critter", id: "hooded-kid" }], "Ancient Tree",
      "Meow! Let's calm the kid in the purple hood under the Ancient Tree!");
  }

  // 5. Act 4: Root Labyrinth & Enchanted Canopy -> Enter Enchanted Forest
  if (isSet("seal_open")) {
    const canopyGoal = resolveAct4CanopyObjective(isSet, calmed, goal);
    if (canopyGoal !== null) return canopyGoal;
    return goal("enchanted", [{ kind: "interactable", id: "ancient-tree" }], "Enchanted Forest",
      "Meow! The forest seal parted — let's explore the Enchanted Forest!");
  }

  // 6. Act 4 / Finale: Cross Misty Path
  if (isSet("found_mist_way")) {
    return goal("mist", [{ kind: "interactable", id: "seal" }], "Misty Path Seal",
      "Meow! Let's cross the Misty Path and unseal the forest gate!");
  }

  // 7. Act 3: Starey Owl, Clubhouse Fix-Up & Ancient Hollow -> Misty Path
  if (isSet("clubhouse_claimed")) {
    if (!calmed("moon-owl")) {
      const anchors: AnchorSpec[] = isSet("moon_owl_out")
        ? [{ kind: "critter", id: "moon-owl" }, { kind: "interactable", id: "moon-perch" }]
        : [{ kind: "interactable", id: "moon-perch" }, { kind: "critter", id: "moon-owl" }];
      return goal("woods", anchors, "Starey Owl",
        isSet("moon_owl_out")
          ? "Meow! Let's calm Starey Owl in the southeast Whispering Woods clearing!"
          : "Meow! Let's check the mossy moon perch in southeast Whispering Woods!");
    }
    if (!isSet("fridge_fixed")) {
      return goal("clubhouse", [{ kind: "interactable", id: "club-fridge" }], "Clubhouse Fix-Up",
        "Meow! Let's climb into our clubhouse so Sue can fix the old fridge!");
    }
    if (!isSet("garden_planted")) {
      return goal("clubhouse", [{ kind: "interactable", id: "club-garden" }], "Clubhouse Garden",
        "Meow! Let's plant Jordan's strawberry seeds on the clubhouse deck!");
    }
    if (!isSet("hollow_crest_awakened")) {
      return goal(
        "ancient-hollow",
        [{ kind: "interactable", id: "heartwood-stone" }],
        "The Ancient Hollow",
        "Meow! Let's awaken the Heartwood Crest in The Ancient Hollow west of Whispering Woods!",
      );
    }
    return goal(
      "mist",
      [{ kind: "interactable", id: "mist-band" }, { kind: "interactable", id: "seal" }],
      "Misty Path",
      "Meow! With our lantern, lasso, and flute together, let's cross the Misty Path!",
    );
  }

  // 8. Act 3: Whispering Woods / Clubhouse
  if (isSet("found_old_trail")) {
    return goal("woods", [{ kind: "interactable", id: "clubhouse" }], "Whispering Woods",
      "Meow! Let's follow the glowing trail west into Whispering Woods!");
  }

  // 9. Act 3: Mountain Lodge, 4-Room Crystal Cavern & Old Pine Trail
  if (isSet("has_lantern")) {
    if (!calmed("lodge-keeper")) {
      const anchors: AnchorSpec[] = isSet("keeper_back")
        ? [{ kind: "critter", id: "lodge-keeper" }, { kind: "interactable", id: "lodge-door" }]
        : [{ kind: "interactable", id: "lodge-door" }, { kind: "critter", id: "lodge-keeper" }];
      return goal("pass", anchors, "Mountain Lodge",
        isSet("keeper_back")
          ? "Meow! Let's calm Mrs. Flurry on the Mountain Lodge porch!"
          : "Meow! Let's check Mrs. Flurry's Mountain Lodge door at Pinecone Pass!");
    }
    if (!isSet("cavern_bridge_lit")) {
      return goal(
        "cavern",
        [{ kind: "glow", id: "cavern-mural-glow" }, { kind: "interactable", id: "cavern-tablet" }],
        "Crystal Cavern",
        "Meow! Let's explore Crystal Cavern north of Pinecone Pass and light the glowing mural!",
      );
    }
    const deepCavern = resolveAct3CavernDeepObjective(isSet, calmed, goal);
    if (deepCavern !== null) return deepCavern;
    return goal("pass", [{ kind: "glow", id: "old-trail-marker" }], "Pinecone Pass Clues",
      "Meow! Let's shine the blacklight lantern at Pinecone Pass for clues!");
  }

  // 10. Act 3: Meet Jordan & Calm Hamster
  if (isSet("visited_pass") || isSet("rode_bus")) {
    if (isSet("jordan_joined")) {
      return goal("pass", [{ kind: "critter", id: "hamster" }, { kind: "npc", id: "jordan" }],
        "Pinecone Pass",
        "Meow! Let's calm the fizzy Hiker Hamster in Pinecone Pass with Jordan!");
    }
    return goal("pass", [{ kind: "npc", id: "jordan" }], "Pinecone Pass",
      "Meow! Let's explore Pinecone Pass and team up with Jordan!");
  }

  return resolveAct2Objective(isSet, calmed, goal)
    ?? resolveAct1Objective(state.area, isSet, calmed, goal);
}

/**
 * Resolves the active story objective and computes the next world-space waypoint
 * in `state.area` (direct target, next unlocked door/transit, complete, or unreachable).
 */
export function resolveWayfinder(
  world: GraphWorld,
  state: ObjectiveState,
): WayfinderResult {
  const objective = resolveWayfinderObjective(world, state);
  const base = {
    objective,
    currentArea: state.area,
    label: objective.label,
    maddieHint: objective.maddieHint,
  };

  if (objective.complete) {
    return {
      ...base,
      targetArea: state.area,
      nextPoint: { x: state.player.x, y: state.player.y },
      path: [state.area],
      via: "complete",
      reachable: true,
      complete: true,
    };
  }

  if (state.area === objective.area) {
    return {
      ...base,
      targetArea: objective.area,
      nextPoint: { x: objective.targetPoint.x, y: objective.targetPoint.y },
      path: [state.area],
      via: "here",
      reachable: true,
      complete: false,
    };
  }

  const route = findAreaRoute(world, state, state.area, objective.area);
  if (route !== null && route.firstEdge !== null) {
    return {
      ...base,
      targetArea: objective.area,
      nextPoint: { x: route.firstEdge.point.x, y: route.firstEdge.point.y },
      path: route.path,
      via: route.firstEdge.kind,
      reachable: true,
      complete: false,
    };
  }

  return {
    ...base,
    targetArea: objective.area,
    nextPoint: { x: state.player.x, y: state.player.y },
    path: [state.area],
    via: "unreachable",
    reachable: false,
    complete: false,
  };
}

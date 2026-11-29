import { STAR_GEM_VARIABLES, type StarGemId } from "./journal-progress";
import {
  findAreaRoute,
  STAR_GEM_ANCHORS,
  type AnchorSpec,
  type GraphWorld,
  type WayfinderObjective,
  type WayfinderResult,
} from "./wayfinder-graph";
import {
  makeObjective,
  resolveAct2ExpansionObjective,
  resolveAct3CavernDeepObjective,
  resolveAct4CanopyObjective,
  resolveLateAct1Objective,
  type ObjectiveState,
} from "./wayfinder-objectives";

export * from "./wayfinder-graph";

function resolvePostFinaleGem(
  world: GraphWorld,
  state: ObjectiveState,
  isSet: (variable: string) => boolean,
): WayfinderObjective | null {
  const uncollected: StarGemId[] = STAR_GEM_VARIABLES.filter((gemId) => !isSet(gemId));
  if (uncollected.length === 0) return null;

  let chosenId: StarGemId | undefined;
  let bestHops = Number.POSITIVE_INFINITY;

  for (const gemId of uncollected) {
    const spec = STAR_GEM_ANCHORS[gemId];
    const route = findAreaRoute(world, state, state.area, spec.area);
    if (route === null) continue;
    const hops = route.path.length - 1;
    if (hops < bestHops) {
      bestHops = hops;
      chosenId = gemId;
    }
  }

  const finalId = chosenId ?? uncollected[0];
  if (finalId === undefined) return null;
  const spec = STAR_GEM_ANCHORS[finalId];
  return makeObjective(
    world,
    spec.area,
    [spec.anchor],
    spec.gemName,
    `Meow! Let's find the ${spec.gemName} hidden in ${spec.areaName}!`,
  );
}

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

  // 11. Act 2: Cliffside Trail & Lookout Gull
  if (isSet("bay_trail_open")) {
    if (isSet("gull_calmed") || calmed("gull")) {
      return goal("pass", [{ kind: "npc", id: "jordan" }], "Pinecone Pass",
        "Meow! Lookout Gull is calm — let's climb into Pinecone Pass and meet Jordan!");
    }
    return goal("trail", [{ kind: "critter", id: "gull" }], "Cliffside Trail",
      "Meow! Let's climb Cliffside Trail and calm Lookout Gull at the lookout!");
  }

  // 12. Act 2: Bubblegum Bay, Kelp Cove & Sunken Sea-Glass Grotto
  if (isSet("sue_joined")) {
    if (!(isSet("bluebird_calmed") || calmed("bluebird"))) {
      return goal("bay", [{ kind: "interactable", id: "shells" }], "Bubblegum Bay",
        "Meow! Let's calm the fizzy bluebird kicking sand across Bubblegum Bay!");
    }
    if (!calmed("lifeguard")) {
      const anchors: AnchorSpec[] = isSet("lifeguard_back")
        ? [{ kind: "critter", id: "lifeguard" }, { kind: "interactable", id: "picnic" }]
        : [{ kind: "interactable", id: "picnic" }, { kind: "critter", id: "lifeguard" }];
      return goal("bay", anchors, "Bubblegum Bay Picnic",
        isSet("lifeguard_back")
          ? "Meow! Let's calm Ms. Coral by the dock so the beach can relax!"
          : "Meow! Let's check on Ms. Coral over by the Bubblegum Bay picnic!");
    }
    if (!isSet("treasure_found")) {
      const anchors: AnchorSpec[] = isSet("has_map")
        ? [{ kind: "interactable", id: "palms" }, { kind: "interactable", id: "dock-end" }]
        : [{ kind: "interactable", id: "dock-end" }, { kind: "interactable", id: "palms" }];
      return goal("bay", anchors, "Bubblegum Bay Treasure",
        isSet("has_map")
          ? "Meow! Let's dig up the pirate treasure between the two palm trees!"
          : "Meow! Let's lasso the bobbing bottle off Sue's dock for a treasure map!");
    }
    const act2Exp = resolveAct2ExpansionObjective(isSet, calmed, goal);
    if (act2Exp !== null) return act2Exp;
    return goal("trail", [{ kind: "critter", id: "gull" }], "Cliffside Trail",
      "Meow! Let's climb Cliffside Trail and calm Lookout Gull at the lookout!");
  }

  // 13. Act 2: East Road to Bubblegum Bay
  if (isSet("bay_road_open")) {
    return goal("bay", [{ kind: "npc", id: "sue" }], "Bubblegum Bay",
      "Meow! Let's follow the east road to Bubblegum Bay and meet Sue!");
  }

  // 14. Act 1: School Basement, Old Cloverhollow Mill & Clover Hills
  if (isSet("art_open") || calmed("art-teacher")) {
    const lateAct1 = resolveLateAct1Objective(isSet, calmed, goal);
    if (lateAct1 !== null) return lateAct1;
    return goal("bay", [{ kind: "npc", id: "sue" }], "Bubblegum Bay",
      "Meow! Let's follow the east road to Bubblegum Bay and meet Sue!");
  }

  // 15. Act 1: Art Room / Ms. Rowan
  if (isSet("stash_found")) {
    const anchors: AnchorSpec[] = isSet("art_teacher_out")
      ? [{ kind: "critter", id: "art-teacher" }, { kind: "interactable", id: "art-room" }]
      : [{ kind: "interactable", id: "art-room" }, { kind: "critter", id: "art-teacher" }];
    return goal("east-hall", anchors, "School Art Room",
      isSet("art_teacher_out")
        ? "Meow! Let's calm Ms. Rowan in the East Hall so the art room opens!"
        : "Meow! Let's check the locked art room door down the school's East Hall!");
  }

  // 16. Act 1: Playing Field Stash
  if (isSet("recess")) {
    return goal("field", [{ kind: "interactable", id: "stash" }], "Playing Field",
      "Meow! Let's follow the purple hood onto the school playing field!");
  }

  // 17. Act 1: Music Room / Flute
  if (isSet("music_time") && !isSet("has_flute")) {
    const anchors: AnchorSpec[] = !calmed("music-bird")
      ? [{ kind: "critter", id: "music-bird" }, { kind: "npc", id: "music-teacher" }]
      : [{ kind: "npc", id: "music-teacher" }];
    return goal("music", anchors, "Music Room",
      "Meow! Let's help Ms. Willow in the music room to earn her flute!");
  }

  // 18. Act 1: School Gym / Lasso
  if (isSet("pe_time") && !isSet("coach_thanked")) {
    const anchors: AnchorSpec[] = isSet("gym_quest") && !calmed("gym-pup")
      ? [{ kind: "critter", id: "gym-pup" }, { kind: "npc", id: "coach" }]
      : [{ kind: "npc", id: "coach" }];
    return goal("gym", anchors, "School Gym",
      "Meow! Let's help Coach Ash in the gym to borrow his rainbow lasso!");
  }

  // 19. Act 1: Classroom Story Time
  if (isSet("story_time")) {
    return goal("classroom", [{ kind: "npc", id: "teacher" }], "Classroom Story Time",
      "Meow! Let's join story time in Ms. Maple's classroom!");
  }

  // 20. Act 1: Principal Mr. Bell & Back to School
  if (calmed("arcade-keeper")) {
    if (!calmed("principal")) {
      const anchors: AnchorSpec[] = isSet("principal_out")
        ? [{ kind: "critter", id: "principal" }, { kind: "interactable", id: "megaphone" }]
        : [{ kind: "interactable", id: "megaphone" }, { kind: "critter", id: "principal" }];
      return goal("school", anchors, "Principal Mr. Bell",
        isSet("principal_out")
          ? "Meow! Let's calm Principal Mr. Bell in the school hallway before story time!"
          : "Meow! Let's check the fizzing megaphone by the lockers in Cloverhollow School!");
    }
    return goal("school", [{ kind: "npc", id: "teacher" }], "Cloverhollow School",
      "Meow! Let's head back to Ms. Maple in Cloverhollow School for story time!");
  }

  // 21. Act 1: Cloverhollow Arcade / Mr. Pip
  if (isSet("club_open")) {
    return goal("arcade", [{ kind: "critter", id: "arcade-keeper" }], "Cloverhollow Arcade",
      "Meow! Let's check the plaza arcade — the tree house note pointed right inside!");
  }

  // 22. Act 1: Tree House Password
  if (isSet("knows_password")) {
    return goal("park", [{ kind: "interactable", id: "tree-house" }], "Meadow Park Tree House",
      "Meow! Let's try that secret password at the tree house in Meadow Park!");
  }

  // 23. Act 1: Hall Pass -> Raccoon in Plaza
  if (isSet("hall_pass")) {
    return goal("plaza", [{ kind: "critter", id: "school-raccoon" }], "Town Plaza",
      "Meow! Let's check on the chattering raccoon outside school in Town Plaza!");
  }

  // 24. Act 1: School Hallway after Fountain Frog
  if (calmed("fountain-frog")) {
    return goal("school", [{ kind: "npc", id: "nurse" }], "School Hallway",
      "Meow! Let's check the school hallway next!");
  }

  // 25. Act 1: Plaza Fountain
  if (isSet("ate_breakfast") || (state.area !== "bedroom" && state.area !== "kitchen")) {
    return goal("plaza", [{ kind: "critter", id: "fountain-frog" }], "Town Plaza Fountain",
      "Meow! Let's check the fizzing pink fountain in Town Plaza!");
  }

  // 26. Act 1: Morning Bedroom / Breakfast
  const breakfastHint = state.area === "bedroom"
    ? "Meow! Mom's making pancakes downstairs in the kitchen!"
    : "Meow! Let's grab breakfast with Mom before heading outside!";
  return goal("kitchen", [{ kind: "npc", id: "mom" }], "Kitchen Breakfast", breakfastHint);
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

  if (objective.complete) {
    return {
      objective,
      currentArea: state.area,
      targetArea: state.area,
      nextPoint: { x: state.player.x, y: state.player.y },
      label: objective.label,
      maddieHint: objective.maddieHint,
      path: [state.area],
      via: "complete",
      reachable: true,
      complete: true,
    };
  }

  if (state.area === objective.area) {
    return {
      objective,
      currentArea: state.area,
      targetArea: objective.area,
      nextPoint: { x: objective.targetPoint.x, y: objective.targetPoint.y },
      label: objective.label,
      maddieHint: objective.maddieHint,
      path: [state.area],
      via: "here",
      reachable: true,
      complete: false,
    };
  }

  const route = findAreaRoute(world, state, state.area, objective.area);
  if (route !== null && route.firstEdge !== null) {
    return {
      objective,
      currentArea: state.area,
      targetArea: objective.area,
      nextPoint: { x: route.firstEdge.point.x, y: route.firstEdge.point.y },
      label: objective.label,
      maddieHint: objective.maddieHint,
      path: route.path,
      via: route.firstEdge.kind,
      reachable: true,
      complete: false,
    };
  }

  return {
    objective,
    currentArea: state.area,
    targetArea: objective.area,
    nextPoint: { x: state.player.x, y: state.player.y },
    label: objective.label,
    maddieHint: objective.maddieHint,
    path: [state.area],
    via: "unreachable",
    reachable: false,
    complete: false,
  };
}

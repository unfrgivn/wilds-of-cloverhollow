import { STAR_GEM_VARIABLES, type StarGemId } from "./journal-progress";
import {
  findAreaRoute, STAR_GEM_ANCHORS,
  type AnchorSpec, type GraphWorld, type WayfinderObjective,
} from "./wayfinder-graph";
import {
  makeObjective, resolveAct2ExpansionObjective, resolveLateAct1Objective,
  type GoalBuilder, type ObjectiveState,
} from "./wayfinder-objectives";

export function resolvePostFinaleGem(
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
    world, spec.area, [spec.anchor], spec.gemName,
    `Meow! Let's find the ${spec.gemName} hidden in ${spec.areaName}!`,
  );
}

/**
 * Resolves Act 2 Bubblegum Bay, Kelp Cove, Sea-Glass Grotto, and Cliffside Trail objectives.
 */
export function resolveAct2Objective(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective | null {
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
  return null;
}

/**
 * Resolves Act 1 Cloverhollow objectives from breakfast through late-Act-1 expansion dungeons.
 */
export function resolveAct1Objective(
  area: string,
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective {
  // 14. Act 1: School Basement, Old Cloverhollow Mill & Clover Hills
  if (isSet("art_open") || calmed("art-teacher")) {
    const lateAct1 = resolveLateAct1Objective(isSet, calmed, goal);
    if (lateAct1 !== null) return lateAct1;
    return goal("bay", [{ kind: "npc", id: "sue" }], "Bubblegum Bay",
      "Meow! Let's follow the east road to Bubblegum Bay and meet Sue!");
  }
  // 15. Act 1: The Footbridge Home, then Art Room / Ms. Rowan
  if (isSet("stash_found")) {
    if (!isSet("bridge_down")) {
      return goal("field", [{ kind: "interactable", id: "lever" }], "Bridge Lever",
        "Meow! Let's lasso the footbridge's lever, so we can walk back over the creek!");
    }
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
    if (!calmed("oak-squirrel")) {
      return goal("field", [{ kind: "critter", id: "oak-squirrel" }], "Fizzy Squirrel",
        "Meow! Let's calm the fizzy squirrel by the old oak on the playing field!");
    }
    if (!isSet("swung")) {
      return goal("field", [{ kind: "interactable", id: "oak-branch" }], "Swing Over the Creek",
        "Meow! The bridge is up! Let's swing over the creek from the old oak's branch!");
    }
    return goal("field", [{ kind: "interactable", id: "stash" }], "Behind the Stump",
      "Meow! Let's look behind the old stump for what the purple hood left!");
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
    if (isSet("hood_waiting")) {
      return goal("school", [{ kind: "npc", id: "hooded-kid" }], "Purple Hood in the Hall",
        "Meow! Somebody in a purple hood is down the school hallway. Let's go look!");
    }
    if (!isSet("saw_hood")) {
      return goal("classroom", [{ kind: "npc", id: "rosie" }], "Classroom Story Time",
        "Meow! Rosie is by the classroom door. Let's hear what Rosie saw!");
    }
    return goal("classroom", [{ kind: "npc", id: "teacher" }], "Classroom Story Time",
      "Meow! Let's go back to Ms. Maple's classroom. Story time must be nearly over!");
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
  if (isSet("ate_breakfast") || (area !== "bedroom" && area !== "kitchen")) {
    return goal("plaza", [{ kind: "critter", id: "fountain-frog" }], "Town Plaza Fountain",
      "Meow! Let's check the fizzing pink fountain in Town Plaza!");
  }
  // 26. Act 1: Morning Bedroom / Breakfast
  const breakfastHint = area === "bedroom"
    ? "Meow! Mom's making pancakes downstairs in the kitchen!"
    : "Meow! Let's grab breakfast with Mom before heading outside!";
  return goal("kitchen", [{ kind: "npc", id: "mom" }], "Kitchen Breakfast", breakfastHint);
}

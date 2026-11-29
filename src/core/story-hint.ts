import { journalStarGems } from "./journal-progress";
import {
  areaDisplayName,
  formatWhereNext,
  type StoryHint,
  type StoryHintState,
  type StoryHintWorld,
} from "./story-hint-format";
import {
  resolveAct2ExpansionGuidance,
  resolveAct3CavernDeepGuidance,
  resolveAct4CanopyGuidance,
  resolveLateAct1Guidance,
  type StoryGuidance,
} from "./story-hint-guidance";
import { findAreaRoute, resolveWayfinder, type WayfinderResult } from "./wayfinder";

export {
  formatWhereNext,
  type StoryHint,
  type StoryHintState,
  type StoryHintWorld,
} from "./story-hint-format";

const guide = (chapter: string, whatToDo: string): StoryGuidance => ({ chapter, whatToDo });

/**
 * Maps every main story stage in `resolveWayfinderObjective` to a chapter badge
 * and a concrete "what to do" instruction. Strictly honors §1.2 secrecy:
 * never mentions Milo before `milo_revealed` / Morning Epilogue.
 */
function resolveStoryGuidance(
  world: StoryHintWorld,
  state: StoryHintState,
  wayfinder: WayfinderResult,
): StoryGuidance {
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const calmed = (id: string): boolean => state.critters[id] === "calm";

  // 1. Morning Epilogue (post-reveal)
  if (state.finale !== null || isSet("awake")) {
    return guide(
      "Epilogue",
      state.area === "kitchen"
        ? "Talk to Milo by the front door to say good morning."
        : "Head downstairs and say good morning to Milo by the front door.",
    );
  }

  // 2. Post-Finale (Star Gems -> Grandpa Barnaby -> 100% Complete)
  if (isSet("festival_toast_done")) {
    if (wayfinder.complete) {
      return guide(
        "Complete",
        "Every main goal and Star Gem is done — roam, fish, garden, or visit friends!",
      );
    }

    const uncollectedGems = journalStarGems(world, state).filter((gem) => !gem.found);
    if (uncollectedGems.length > 0) {
      const matched =
        uncollectedGems.find((gem) => gem.name === wayfinder.label) ?? uncollectedGems[0];
      return guide(
        "Post-Finale",
        matched !== undefined ? matched.hint : "Search the valley for the next hidden Star Gem.",
      );
    }

    return guide(
      "Post-Finale",
      "Talk to Grandpa Barnaby inside Bon Appetit Café to show him all seven Star Gems.",
    );
  }

  // 3. Celebration / Sanctuary Jubilee
  if (
    isSet("milo_revealed") ||
    calmed("hooded-kid") ||
    world.storyVariable(state.ink, "forest_fizzy") === false
  ) {
    return guide(
      "Celebration",
      "Talk to Ranger Fern and celebrate with everyone at the Wildlife Sanctuary Jubilee.",
    );
  }

  // 4. Finale: Calm Hooded Kid
  if (isSet("heard_wish")) {
    return guide(
      "Finale",
      "Approach and calm the kid in the purple hood beneath the Ancient Tree.",
    );
  }

  // 5. Act 4: Root Labyrinth & Enchanted Canopy -> Enter Enchanted Forest
  if (isSet("seal_open")) {
    const canopy = resolveAct4CanopyGuidance(isSet, calmed);
    if (canopy !== null) return canopy;
    return guide("Finale", "Walk past the parted seal and inspect the glowing Ancient Tree.");
  }

  // 6. Act 4 / Finale: Cross Misty Path & Unseal Gate
  if (isSet("found_mist_way")) {
    return guide(
      "Finale",
      "Follow the cleared Misty Path and use your tools to unseal the forest gate.",
    );
  }

  // 7. Act 3: Starey Owl, Clubhouse Fix-Up & Ancient Hollow -> Misty Path
  if (isSet("clubhouse_claimed")) {
    if (!calmed("moon-owl")) {
      return guide(
        "Act 3",
        isSet("moon_owl_out")
          ? "Approach and calm Starey Owl in the southeast Whispering Woods clearing."
          : "Inspect the mossy moon perch in southeast Whispering Woods and calm Starey Owl.",
      );
    }
    if (!isSet("fridge_fixed")) {
      return guide(
        "Act 3",
        "Climb up into the Whispering Woods clubhouse so Sue can fix the old fridge.",
      );
    }
    if (!isSet("garden_planted")) {
      return guide(
        "Act 3",
        "Inspect the planter boxes on the clubhouse deck so Jordan can plant strawberries.",
      );
    }
    if (!isSet("hollow_crest_awakened")) {
      return guide(
        "Act 3",
        "Enter The Ancient Hollow west of Whispering Woods and awaken the Heartwood Crest.",
      );
    }
    return guide(
      "Finale",
      "Bring your lantern, lasso, and flute to the Misty Path behind the school playing field.",
    );
  }

  // 8. Act 3: Whispering Woods / Clubhouse
  if (isSet("found_old_trail")) {
    return guide(
      "Act 3",
      "Follow the glowing west trail into Whispering Woods and inspect the old clubhouse.",
    );
  }

  // 9. Act 3: Mountain Lodge, 4-Room Crystal Cavern & Lantern Clues at Pass
  if (isSet("has_lantern")) {
    if (!calmed("lodge-keeper")) {
      return guide(
        "Act 3",
        isSet("keeper_back")
          ? "Approach and calm Mrs. Flurry on the Mountain Lodge porch at Pinecone Pass."
          : "Inspect Mrs. Flurry's Mountain Lodge door at Pinecone Pass and help her calm down.",
      );
    }
    if (!isSet("cavern_bridge_lit")) {
      return guide(
        "Act 3",
        "Enter Crystal Cavern north of Pinecone Pass and shine the lantern on the glowing mural.",
      );
    }
    const deepCavern = resolveAct3CavernDeepGuidance(isSet, calmed);
    if (deepCavern !== null) return deepCavern;
    return guide(
      "Act 3",
      "Shine the blacklight lantern at Pinecone Pass and inspect the glowing trail marker.",
    );
  }

  // 10. Act 3: Meet Jordan & Calm Hamster
  if (isSet("visited_pass") || isSet("rode_bus")) {
    if (isSet("jordan_joined")) {
      return guide(
        "Act 3",
        "Calm the fizzy Hiker Hamster in Pinecone Pass to earn Jordan's blacklight lantern.",
      );
    }
    return guide("Act 3", "Explore Pinecone Pass and talk to Jordan to team up.");
  }

  // 11. Act 2: Cliffside Trail & Lookout Gull
  if (isSet("bay_trail_open")) {
    if (isSet("gull_calmed") || calmed("gull")) {
      return guide("Act 2", "Follow Cliffside Trail north into Pinecone Pass and meet Jordan.");
    }
    return guide(
      "Act 2",
      "Climb Cliffside Trail from Bubblegum Bay and calm Lookout Gull at the lookout.",
    );
  }

  // 12. Act 2: Bubblegum Bay Chapter
  if (isSet("sue_joined")) {
    if (!(isSet("bluebird_calmed") || calmed("bluebird"))) {
      return guide("Act 2", "Inspect the shells at Bubblegum Bay and calm the fizzy Bay Bluebird.");
    }
    if (!calmed("lifeguard")) {
      return guide(
        "Act 2",
        isSet("lifeguard_back")
          ? "Approach and calm Ms. Coral the lifeguard by the Bubblegum Bay dock."
          : "Inspect the beach picnic at Bubblegum Bay and help Ms. Coral calm down.",
      );
    }
    if (!isSet("treasure_found")) {
      return guide(
        "Act 2",
        isSet("has_map")
          ? "Dig between the two palm trees by the big log at Bubblegum Bay for pirate treasure."
          : "Lasso the bobbing bottle off Sue's dock at Bubblegum Bay to find the treasure map.",
      );
    }
    const act2Exp = resolveAct2ExpansionGuidance(isSet, calmed);
    if (act2Exp !== null) return act2Exp;
    return guide(
      "Act 2",
      "Climb Cliffside Trail from Bubblegum Bay and calm Lookout Gull at the lookout.",
    );
  }

  // 13. Act 2: East Road -> Bubblegum Bay & Sue
  if (isSet("bay_road_open")) {
    return guide("Act 2", "Follow the east road out of town to Bubblegum Bay and talk to Sue.");
  }

  // 14. Act 1: School Basement, Old Cloverhollow Mill & Clover Hills
  if (isSet("art_open") || calmed("art-teacher")) {
    const lateAct1 = resolveLateAct1Guidance(isSet, calmed);
    if (lateAct1 !== null) return lateAct1;
    return guide("Act 2", "Follow the east road out of town to Bubblegum Bay and talk to Sue.");
  }

  // 14. Act 1: Art Room / Ms. Rowan
  if (isSet("stash_found")) {
    return guide(
      "Act 1",
      isSet("art_teacher_out")
        ? "Calm Ms. Rowan in the school's East Hall to open the art room and follow the east trail."
        : "Inspect the locked art room door in the school's East Hall and help Ms. Rowan.",
    );
  }

  // 15. Act 1: Playing Field Stash
  if (isSet("recess")) {
    return guide(
      "Act 1",
      "Follow the purple hood onto the school playing field and inspect the hidden stash.",
    );
  }

  // 16. Act 1: Music Room (Flute)
  if (isSet("music_time") && !isSet("has_flute")) {
    return guide(
      "Act 1",
      !calmed("music-bird")
        ? "Calm the fizzy songbird in the Music Room, then talk to Ms. Willow for her flute."
        : "Talk to Ms. Willow in the Music Room to receive her flute.",
    );
  }

  // 17. Act 1: School Gym (Lasso)
  if (isSet("pe_time") && !isSet("coach_thanked")) {
    if (isSet("gym_quest") && !calmed("gym-pup")) {
      return guide(
        "Act 1",
        "Calm the fizzy pup in the School Gym, then check back with Coach Ash.",
      );
    }
    if (isSet("gym_quest")) {
      return guide("Act 1", "Talk to Coach Ash in the School Gym to borrow his rainbow lasso.");
    }
    return guide("Act 1", "Talk to Coach Ash in the School Gym and help calm his fizzy visitor.");
  }

  // 18. Act 1: Classroom Story Time
  if (isSet("story_time")) {
    return guide("Act 1", "Talk to Ms. Maple in the classroom to join story time.");
  }

  // 19. Act 1: Principal Mr. Bell & Back to School after Arcade
  if (calmed("arcade-keeper")) {
    if (!calmed("principal")) {
      return guide(
        "Act 1",
        isSet("principal_out")
          ? "Approach and calm Principal Mr. Bell in the school hallway before story time."
          : "Inspect the fizzing megaphone by the school lockers and calm Principal Mr. Bell.",
      );
    }
    return guide("Act 1", "Return to Cloverhollow School and talk to Ms. Maple for story time.");
  }

  // 20. Act 1: Cloverhollow Arcade / Mr. Pip
  if (isSet("club_open")) {
    return guide("Act 1", "Step inside Cloverhollow Arcade and calm the fizzy Arcade Keeper.");
  }

  // 21. Act 1: Tree House Password
  if (isSet("knows_password")) {
    return guide("Act 1", "Inspect the tree house in Meadow Park and share the secret password.");
  }

  // 22. Act 1: Hall Pass -> Plaza Raccoon
  if (isSet("hall_pass")) {
    return guide("Act 1", "Approach and calm the chattering raccoon outside school in Town Plaza.");
  }

  // 23. Act 1: School Hallway after Fountain Frog
  if (calmed("fountain-frog")) {
    return guide("Act 1", "Head inside Cloverhollow School and talk to the nurse in the hallway.");
  }

  // 24. Act 1: Plaza Fountain
  if (isSet("ate_breakfast") || (state.area !== "bedroom" && state.area !== "kitchen")) {
    return guide("Act 1", "Approach the fizzing pink fountain and calm the Chaos Frog.");
  }

  // 25. Act 1: Morning Bedroom / Kitchen Breakfast
  return guide(
    "Act 1",
    state.area === "bedroom"
      ? "Head downstairs and talk to Mom in the kitchen for breakfast."
      : "Talk to Mom at the counter to eat breakfast before heading outside.",
  );
}

/**
 * Pure structured main-story hint resolver combining the active wayfinder
 * objective, shortest unlocked area route, chapter badge, and actionable next step.
 */
export function resolveStoryHint(world: StoryHintWorld, state: StoryHintState): StoryHint {
  const wayfinder = resolveWayfinder(world, state);
  const route =
    !wayfinder.complete && state.area !== wayfinder.targetArea
      ? findAreaRoute(world, state, state.area, wayfinder.targetArea)
      : null;
  const firstEdge = route?.firstEdge ?? null;
  const routeNames = wayfinder.path.map((areaId) => areaDisplayName(world, areaId));
  const whereNext = formatWhereNext(world, state, wayfinder, firstEdge);
  const guidance = resolveStoryGuidance(world, state, wayfinder);

  return {
    chapter: guidance.chapter,
    objective: wayfinder.label,
    whereNext,
    whatToDo: guidance.whatToDo,
    maddieLine: wayfinder.maddieHint,
    route: wayfinder.path,
    routeNames,
    targetArea: wayfinder.targetArea,
    via: wayfinder.via,
    reachable: wayfinder.reachable,
    complete: wayfinder.complete,
  };
}

import { journalStarGems } from "./journal-progress";
import type { State, World } from "./types";
import {
  findAreaRoute,
  resolveWayfinder,
  type WayfinderEdge,
  type WayfinderResult,
} from "./wayfinder";

export type StoryHint = {
  chapter: string;
  objective: string;
  whereNext: string;
  whatToDo: string;
  maddieLine: string;
  route: readonly string[];
  routeNames: readonly string[];
  targetArea: string;
  via: WayfinderResult["via"];
  reachable: boolean;
  complete: boolean;
};

type WhereNextWorld = Pick<World, "areas">;
type WhereNextState = Pick<State, "area">;
type WhereNextWayfinder = Pick<WayfinderResult, "complete" | "via" | "path" | "targetArea">;
export type StoryHintWorld = Pick<World, "areas" | "storyVariable">;
export type StoryHintState = Pick<State, "area" | "critters" | "finale" | "ink" | "player">;

type StoryGuidance = {
  chapter: string;
  whatToDo: string;
};

function areaDisplayName(world: WhereNextWorld, areaId: string): string {
  return world.areas[areaId]?.name ?? areaId;
}

function compactRouteHops(hops: readonly string[]): string {
  if (hops.length <= 4) return hops.join(" → ");
  const first = hops[0] ?? "";
  const second = hops[1] ?? "";
  const last = hops[hops.length - 1] ?? "";
  return `${first} → ${second} → … → ${last}`;
}

function transitPrefix(firstEdge: WayfinderEdge | null): string {
  if (firstEdge === null) return "Take transit to ";
  if (firstEdge.triggerId.includes("bus-stop")) return "Take the Star-Line Bus to ";
  if (firstEdge.triggerId.includes("lift")) return "Ride the Ski Lift to ";
  if (firstEdge.triggerId.includes("boat")) return "Take the Rowboat to ";
  return "Take transit to ";
}

/**
 * Formats a concise, player-facing route string explaining where to head next
 * from `state.area` based on the resolved wayfinder result and first route edge.
 */
export function formatWhereNext(
  world: WhereNextWorld,
  state: WhereNextState,
  wayfinder: WhereNextWayfinder,
  firstEdge: WayfinderEdge | null,
): string {
  if (wayfinder.complete || wayfinder.via === "complete") {
    return "Cloverhollow is calm — explore anywhere you like!";
  }

  const currentAreaName = areaDisplayName(world, state.area);
  if (wayfinder.via === "here") {
    return `Right here in ${currentAreaName}`;
  }

  const targetAreaName = areaDisplayName(world, wayfinder.targetArea);
  if (wayfinder.via === "unreachable") {
    return `Head toward ${targetAreaName}`;
  }

  const routeNames = wayfinder.path.map((areaId) => areaDisplayName(world, areaId));
  const hops = routeNames.slice(1);

  if (wayfinder.via === "transit") {
    if (hops.length === 0) {
      const destination =
        firstEdge !== null ? areaDisplayName(world, firstEdge.to) : targetAreaName;
      return `${transitPrefix(firstEdge)}${destination}`;
    }
    return `${transitPrefix(firstEdge)}${compactRouteHops(hops)}`;
  }

  if (hops.length === 0) {
    return `Head toward ${targetAreaName}`;
  }
  return `Head to ${compactRouteHops(hops)}`;
}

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
    return {
      chapter: "Epilogue",
      whatToDo:
        state.area === "kitchen"
          ? "Talk to Milo by the front door to say good morning."
          : "Head downstairs and say good morning to Milo by the front door.",
    };
  }

  // 2. Post-Finale (Star Gems -> Grandpa Barnaby -> 100% Complete)
  if (isSet("festival_toast_done")) {
    if (wayfinder.complete) {
      return {
        chapter: "Complete",
        whatToDo: "Every main goal and Star Gem is done — roam, fish, garden, or visit friends!",
      };
    }

    const uncollectedGems = journalStarGems(world, state).filter((gem) => !gem.found);
    if (uncollectedGems.length > 0) {
      const matched =
        uncollectedGems.find((gem) => gem.name === wayfinder.label) ?? uncollectedGems[0];
      return {
        chapter: "Post-Finale",
        whatToDo:
          matched !== undefined
            ? matched.hint
            : "Search the valley for the next hidden Star Gem.",
      };
    }

    return {
      chapter: "Post-Finale",
      whatToDo: "Talk to Grandpa Barnaby inside Bon Appetit Café to show him all seven Star Gems.",
    };
  }

  // 3. Celebration / Sanctuary Jubilee
  if (
    isSet("milo_revealed") ||
    calmed("hooded-kid") ||
    world.storyVariable(state.ink, "forest_fizzy") === false
  ) {
    return {
      chapter: "Celebration",
      whatToDo:
        "Talk to Ranger Fern and celebrate with everyone at the Wildlife Sanctuary Jubilee.",
    };
  }

  // 4. Finale: Calm Hooded Kid
  if (isSet("heard_wish")) {
    return {
      chapter: "Finale",
      whatToDo: "Approach and calm the kid in the purple hood beneath the Ancient Tree.",
    };
  }

  // 5. Finale: Enter Enchanted Forest
  if (isSet("seal_open")) {
    return {
      chapter: "Finale",
      whatToDo: "Walk past the parted seal and inspect the glowing Ancient Tree.",
    };
  }

  // 6. Act 3: Cross Misty Path & Unseal Gate
  if (isSet("found_mist_way")) {
    return {
      chapter: "Act 3",
      whatToDo: "Follow the cleared Misty Path and use your tools to unseal the forest gate.",
    };
  }

  // 7. Act 3: Recess -> Misty Path / Playing Field Stash
  if (isSet("recess")) {
    if (isSet("stash_found")) {
      return {
        chapter: "Act 3",
        whatToDo: "Use your lantern, lasso, and flute together to navigate the Misty Path.",
      };
    }
    return {
      chapter: "Act 3",
      whatToDo:
        "Follow the purple hood onto the school playing field and inspect the hidden stash.",
    };
  }

  // 8. Act 2: Music Room (Flute)
  if (isSet("music_time") && !isSet("has_flute")) {
    return {
      chapter: "Act 2",
      whatToDo: !calmed("music-bird")
        ? "Calm the fizzy songbird in the Music Room, then talk to Ms. Willow for her flute."
        : "Talk to Ms. Willow in the Music Room to receive her flute.",
    };
  }

  // 9. Act 2: School Gym (Lasso)
  if (isSet("pe_time") && !isSet("coach_thanked")) {
    if (isSet("gym_quest") && !calmed("gym-pup")) {
      return {
        chapter: "Act 2",
        whatToDo: "Calm the fizzy pup in the School Gym, then check back with Coach Ash.",
      };
    }
    if (isSet("gym_quest")) {
      return {
        chapter: "Act 2",
        whatToDo: "Talk to Coach Ash in the School Gym to borrow his rainbow lasso.",
      };
    }
    return {
      chapter: "Act 2",
      whatToDo: "Talk to Coach Ash in the School Gym and help calm his fizzy visitor.",
    };
  }

  // 10. Act 2: Classroom Story Time
  if (isSet("story_time")) {
    return {
      chapter: "Act 2",
      whatToDo: "Talk to Ms. Maple in the classroom to join story time.",
    };
  }

  // 11. Act 2: Back to School after Arcade
  if (calmed("arcade-keeper")) {
    return {
      chapter: "Act 2",
      whatToDo: "Return to Cloverhollow School and talk to Ms. Maple for story time.",
    };
  }

  // 12. Act 2: Plaza Arcade
  if (isSet("clubhouse_claimed")) {
    return {
      chapter: "Act 2",
      whatToDo: "Step inside Cloverhollow Arcade and calm the fizzy Arcade Keeper.",
    };
  }

  // 13. Act 2: Whispering Woods / Clubhouse
  if (isSet("found_old_trail")) {
    return {
      chapter: "Act 2",
      whatToDo:
        "Follow the glowing west trail into Whispering Woods and inspect the old clubhouse.",
    };
  }

  // 14. Act 2: Lantern Clues at Pass
  if (isSet("has_lantern")) {
    return {
      chapter: "Act 2",
      whatToDo:
        "Shine the blacklight lantern at Pinecone Pass and inspect the glowing trail marker.",
    };
  }

  // 15. Act 2: Meet Jordan at Pass
  if (isSet("visited_pass") || isSet("rode_bus")) {
    return {
      chapter: "Act 2",
      whatToDo: "Explore Pinecone Pass and talk to Jordan to team up.",
    };
  }

  // 16. Act 2: Bay Bluebird / Head North to Pass
  if (isSet("sue_joined")) {
    if (!isSet("bluebird_calmed")) {
      return {
        chapter: "Act 2",
        whatToDo:
          "Inspect the shells at Bubblegum Bay and calm a fizzy bluebird to open the north trail.",
      };
    }
    return {
      chapter: "Act 2",
      whatToDo: "Travel north to Pinecone Pass by trail or Star-Line Bus and meet Jordan.",
    };
  }

  // 17. Act 1: East Road -> Bubblegum Bay & Sue
  if (isSet("club_open")) {
    return {
      chapter: "Act 1",
      whatToDo: "Follow the east road out of town to Bubblegum Bay and talk to Sue.",
    };
  }

  // 18. Act 1: Tree House Password
  if (isSet("knows_password")) {
    return {
      chapter: "Act 1",
      whatToDo: "Inspect the tree house in Meadow Park and share the secret password.",
    };
  }

  // 19. Act 1: Hall Pass -> Plaza Raccoon
  if (isSet("hall_pass")) {
    return {
      chapter: "Act 1",
      whatToDo: "Approach and calm the chattering raccoon outside school in Town Plaza.",
    };
  }

  // 20. Act 1: School Hallway after Fountain Frog
  if (calmed("fountain-frog")) {
    return {
      chapter: "Act 1",
      whatToDo: "Head inside Cloverhollow School and talk to the nurse in the hallway.",
    };
  }

  // 21. Act 1: Plaza Fountain
  if (isSet("ate_breakfast") || (state.area !== "bedroom" && state.area !== "kitchen")) {
    return {
      chapter: "Act 1",
      whatToDo: "Approach the fizzing pink fountain and calm the Chaos Frog.",
    };
  }

  // 22. Act 1: Morning Bedroom / Kitchen Breakfast
  return {
    chapter: "Act 1",
    whatToDo:
      state.area === "bedroom"
        ? "Head downstairs and talk to Mom in the kitchen for breakfast."
        : "Talk to Mom at the counter to eat breakfast before heading outside.",
  };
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

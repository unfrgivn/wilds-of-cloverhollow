import { STAR_GEM_VARIABLES, type StarGemId } from "./journal-progress";
import type { Area, Point, Polygon, State, World } from "./types";

export type WayfinderEdgeKind = "door" | "transit";

export type WayfinderEdge = {
  from: string;
  to: string;
  point: Point;
  kind: WayfinderEdgeKind;
  triggerId: string;
  label: string;
};

export type WayfinderObjective = {
  area: string;
  targetPoint: Point;
  label: string;
  maddieHint: string;
  complete: boolean;
};

export type WayfinderResult = {
  objective: WayfinderObjective;
  currentArea: string;
  targetArea: string;
  nextPoint: Point;
  label: string;
  maddieHint: string;
  path: readonly string[];
  via: WayfinderEdgeKind | "here" | "complete" | "unreachable";
  reachable: boolean;
  complete: boolean;
};

type GraphWorld = Pick<World, "areas" | "storyVariable">;
type GraphState = Pick<State, "critters" | "ink">;
type ObjectiveState = Pick<State, "area" | "critters" | "finale" | "ink" | "player">;

type AnchorKind = "npc" | "interactable" | "critter" | "glow";
type AnchorSpec = { kind: AnchorKind; id: string };

type StarGemAnchor = {
  area: string;
  anchor: AnchorSpec;
  gemName: string;
  areaName: string;
};

const STAR_GEM_ANCHORS: Readonly<Record<StarGemId, StarGemAnchor>> = {
  gem_park: {
    area: "park",
    anchor: { kind: "glow", id: "park-gem-glow" },
    gemName: "Amethyst Star Gem",
    areaName: "Meadow Park",
  },
  gem_bay: {
    area: "bay",
    anchor: { kind: "interactable", id: "bay-gem" },
    gemName: "Aqua Star Gem",
    areaName: "Bubblegum Bay",
  },
  gem_trail: {
    area: "trail",
    anchor: { kind: "interactable", id: "trail-gem" },
    gemName: "Citrine Star Gem",
    areaName: "Cliffside Trail",
  },
  gem_pass: {
    area: "pass",
    anchor: { kind: "interactable", id: "pass-gem" },
    gemName: "Frost Star Gem",
    areaName: "Pinecone Pass",
  },
  gem_cavern: {
    area: "cavern",
    anchor: { kind: "glow", id: "cavern-gem-glow" },
    gemName: "Prism Star Gem",
    areaName: "Crystal Cavern",
  },
  gem_woods: {
    area: "woods",
    anchor: { kind: "interactable", id: "woods-gem" },
    gemName: "Amber Star Gem",
    areaName: "Whispering Woods",
  },
  gem_hills: {
    area: "hills",
    anchor: { kind: "interactable", id: "hills-gem" },
    gemName: "Clover Star Gem",
    areaName: "Clover Hills",
  },
};

/** Pure arithmetic centroid of a polygon's vertices (`{ x: 0, y: 0 }` if empty). */
export function polygonCentroid(polygon: Polygon): Point {
  if (polygon.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of polygon) {
    sumX += x;
    sumY += y;
  }
  return { x: sumX / polygon.length, y: sumY / polygon.length };
}

function npcPoint(area: Area, id: string): Point | null {
  const found = area.npcs.find((npc) => npc.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

function interactablePoint(area: Area, id: string): Point | null {
  const found = area.interactables.find((item) => item.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

function critterPoint(area: Area, id: string): Point | null {
  const found = area.critters.find((item) => item.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

function glowPoint(area: Area, id: string): Point | null {
  const found = area.glows.find((item) => item.id === id);
  return found !== undefined ? { x: found.point.x, y: found.point.y } : null;
}

function lookupAnchor(area: Area, anchor: AnchorSpec): Point | null {
  if (anchor.kind === "npc") return npcPoint(area, anchor.id);
  if (anchor.kind === "interactable") return interactablePoint(area, anchor.id);
  if (anchor.kind === "critter") return critterPoint(area, anchor.id);
  return glowPoint(area, anchor.id);
}

function resolveAreaPoint(
  world: GraphWorld,
  areaId: string,
  anchors: readonly AnchorSpec[],
): Point {
  const area = world.areas[areaId];
  if (area === undefined) return { x: 0, y: 0 };
  for (const anchor of anchors) {
    const point = lookupAnchor(area, anchor);
    if (point !== null) return point;
  }
  return { x: area.width / 2, y: area.height / 2 };
}

function areaLabel(world: GraphWorld, areaId: string): string {
  return world.areas[areaId]?.name ?? areaId;
}

/**
 * Deterministic outgoing area-graph edges from `areaId`:
 * 1. Unlocked door triggers in declared order (targeting existing areas).
 * 2. Unlocked transit links (Star-Line Bus, Ski Lift, Rowboat).
 */
export function areaWayfinderEdges(
  world: GraphWorld,
  state: GraphState,
  areaId: string,
): WayfinderEdge[] {
  const area = world.areas[areaId];
  if (area === undefined) return [];

  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const edges: WayfinderEdge[] = [];

  for (const trigger of area.triggers) {
    const targetAreaId = trigger.target.area;
    if (world.areas[targetAreaId] === undefined) continue;
    if (trigger.requires !== undefined && !isSet(trigger.requires.variable)) continue;
    edges.push({
      from: areaId,
      to: targetAreaId,
      point: polygonCentroid(trigger.polygon),
      kind: "door",
      triggerId: trigger.id,
      label: areaLabel(world, targetAreaId),
    });
  }

  const pushTransit = (to: string, point: Point | null, triggerId: string): void => {
    if (point === null || world.areas[to] === undefined) return;
    edges.push({
      from: areaId,
      to,
      point,
      kind: "transit",
      triggerId,
      label: areaLabel(world, to),
    });
  };

  const bayBusOpen = isSet("visited_bay") || isSet("sue_joined");
  const passBusOpen = isSet("visited_pass") || isSet("rode_bus");

  if (areaId === "plaza") {
    const bus = npcPoint(area, "bus-stop");
    if (bayBusOpen) pushTransit("bay", bus, "bus-stop:bay");
    if (passBusOpen) pushTransit("pass", bus, "bus-stop:pass");
  } else if (areaId === "bay") {
    const bus = npcPoint(area, "bus-stop");
    pushTransit("plaza", bus, "bus-stop:plaza");
    if (passBusOpen) pushTransit("pass", bus, "bus-stop:pass");
    if (isSet("sue_joined")) {
      pushTransit("island", interactablePoint(area, "bay-boats"), "bay-boats");
    }
  } else if (areaId === "pass") {
    const bus = interactablePoint(area, "pass-bus-stop");
    pushTransit("plaza", bus, "pass-bus-stop:plaza");
    if (bayBusOpen) pushTransit("bay", bus, "pass-bus-stop:bay");
    if (state.critters["lodge-keeper"] === "calm") {
      pushTransit("summit", interactablePoint(area, "ski-lift"), "ski-lift");
    }
  } else if (areaId === "summit") {
    pushTransit("pass", interactablePoint(area, "summit-lift"), "summit-lift");
  } else if (areaId === "island") {
    pushTransit("bay", interactablePoint(area, "island-boat"), "island-boat");
  }

  return edges;
}

/** Deterministic FIFO BFS shortest area route from `fromArea` to `toArea`, or `null`. */
export function findAreaRoute(
  world: GraphWorld,
  state: GraphState,
  fromArea: string,
  toArea: string,
): { path: string[]; firstEdge: WayfinderEdge | null } | null {
  if (world.areas[fromArea] === undefined || world.areas[toArea] === undefined) return null;
  if (fromArea === toArea) return { path: [fromArea], firstEdge: null };

  const visited = new Set<string>([fromArea]);
  const queue: { area: string; path: string[]; firstEdge: WayfinderEdge | null }[] = [
    { area: fromArea, path: [fromArea], firstEdge: null },
  ];

  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === undefined) break;

    for (const edge of areaWayfinderEdges(world, state, current.area)) {
      if (visited.has(edge.to)) continue;
      const nextPath = [...current.path, edge.to];
      const firstEdge = current.firstEdge ?? edge;
      if (edge.to === toArea) {
        return { path: nextPath, firstEdge };
      }
      visited.add(edge.to);
      queue.push({ area: edge.to, path: nextPath, firstEdge });
    }
  }

  return null;
}

function makeObjective(
  world: GraphWorld,
  area: string,
  anchors: readonly AnchorSpec[],
  label: string,
  maddieHint: string,
): WayfinderObjective {
  return {
    area,
    targetPoint: resolveAreaPoint(world, area, anchors),
    label,
    maddieHint,
    complete: false,
  };
}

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

  // 1. Morning Epilogue
  if (state.finale !== null || isSet("awake")) {
    return makeObjective(
      world,
      "kitchen",
      [{ kind: "npc", id: "milo-hoodie" }],
      "Morning Epilogue",
      "Meow! Good morning! Let's say hello to Milo by the front door!",
    );
  }

  // 2. Post-Finale (Star Gems -> Grandpa Barnaby -> 100% Complete)
  if (isSet("festival_toast_done")) {
    const nextGem = resolvePostFinaleGem(world, state, isSet);
    if (nextGem !== null) return nextGem;

    if (!isSet("gem_reward_all")) {
      return makeObjective(
        world,
        "cafe",
        [{ kind: "npc", id: "barnaby" }],
        "Grandpa Barnaby",
        "Meow! All seven Star Gems! Let's show Grandpa Barnaby at the Café!",
      );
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
    return makeObjective(
      world,
      "sanctuary",
      [{ kind: "npc", id: "fern" }],
      "Sanctuary Jubilee",
      "Meow! Everyone's gathering at the Wildlife Sanctuary for the Jubilee!",
    );
  }

  // 4. Finale: Calm Hooded Kid
  if (isSet("heard_wish")) {
    return makeObjective(
      world,
      "enchanted",
      [{ kind: "critter", id: "hooded-kid" }],
      "Ancient Tree",
      "Meow! Let's calm the kid in the purple hood under the Ancient Tree!",
    );
  }

  // 5. Finale: Enter Enchanted Forest
  if (isSet("seal_open")) {
    return makeObjective(
      world,
      "enchanted",
      [{ kind: "interactable", id: "ancient-tree" }],
      "Enchanted Forest",
      "Meow! The forest seal parted — let's explore the Enchanted Forest!",
    );
  }

  // 6. Act 3: Cross Misty Path
  if (isSet("found_mist_way")) {
    return makeObjective(
      world,
      "mist",
      [{ kind: "interactable", id: "seal" }],
      "Misty Path Seal",
      "Meow! Let's cross the Misty Path and unseal the forest gate!",
    );
  }

  // 7. Act 3: Recess -> Misty Path / Stash
  if (isSet("recess")) {
    if (isSet("stash_found")) {
      return makeObjective(
        world,
        "mist",
        [
          { kind: "interactable", id: "mist-band" },
          { kind: "interactable", id: "seal" },
        ],
        "Misty Path",
        "Meow! Let's bring our lantern, lasso, and flute to the Misty Path!",
      );
    }
    return makeObjective(
      world,
      "field",
      [{ kind: "interactable", id: "stash" }],
      "Playing Field",
      "Meow! Let's follow the purple hood onto the school playing field!",
    );
  }

  // 8. Act 2: Music Room (Flute)
  if (isSet("music_time") && !isSet("has_flute")) {
    const anchors: AnchorSpec[] = !calmed("music-bird")
      ? [
          { kind: "critter", id: "music-bird" },
          { kind: "npc", id: "music-teacher" },
        ]
      : [{ kind: "npc", id: "music-teacher" }];
    return makeObjective(
      world,
      "music",
      anchors,
      "Music Room",
      "Meow! Let's help Ms. Willow in the music room to earn her flute!",
    );
  }

  // 9. Act 2: Gym (Lasso)
  if (isSet("pe_time") && !isSet("coach_thanked")) {
    const anchors: AnchorSpec[] = isSet("gym_quest") && !calmed("gym-pup")
      ? [
          { kind: "critter", id: "gym-pup" },
          { kind: "npc", id: "coach" },
        ]
      : [{ kind: "npc", id: "coach" }];
    return makeObjective(
      world,
      "gym",
      anchors,
      "School Gym",
      "Meow! Let's help Coach Ash in the gym to borrow his rainbow lasso!",
    );
  }

  // 10. Act 2: Story Time in Classroom
  if (isSet("story_time")) {
    return makeObjective(
      world,
      "classroom",
      [{ kind: "npc", id: "teacher" }],
      "Classroom Story Time",
      "Meow! Let's join story time in Ms. Maple's classroom!",
    );
  }

  // 11. Act 2: Back to School after Arcade
  if (calmed("arcade-keeper")) {
    return makeObjective(
      world,
      "school",
      [{ kind: "npc", id: "teacher" }],
      "Cloverhollow School",
      "Meow! Let's head back to Cloverhollow School for story time!",
    );
  }

  // 12. Act 2: Plaza Arcade
  if (isSet("clubhouse_claimed")) {
    return makeObjective(
      world,
      "arcade",
      [{ kind: "critter", id: "arcade-keeper" }],
      "Cloverhollow Arcade",
      "Meow! Let's check the plaza arcade — the purple hood went inside!",
    );
  }

  // 13. Act 2: Whispering Woods / Clubhouse
  if (isSet("found_old_trail")) {
    return makeObjective(
      world,
      "woods",
      [{ kind: "interactable", id: "clubhouse" }],
      "Whispering Woods",
      "Meow! Let's follow the glowing trail west into Whispering Woods!",
    );
  }

  // 14. Act 2: Lantern Clues at Pass
  if (isSet("has_lantern")) {
    return makeObjective(
      world,
      "pass",
      [{ kind: "glow", id: "old-trail-marker" }],
      "Pinecone Pass Clues",
      "Meow! Let's shine the blacklight lantern at Pinecone Pass for clues!",
    );
  }

  // 15. Act 2: Meet Jordan at Pass
  if (isSet("visited_pass") || isSet("rode_bus")) {
    return makeObjective(
      world,
      "pass",
      [{ kind: "npc", id: "jordan" }],
      "Pinecone Pass",
      "Meow! Let's explore Pinecone Pass and team up with Jordan!",
    );
  }

  // 16. Act 2: Head North to Pass
  if (isSet("sue_joined")) {
    if (!isSet("bluebird_calmed")) {
      return makeObjective(
        world,
        "bay",
        [{ kind: "interactable", id: "shells" }],
        "Bubblegum Bay",
        "Meow! Let's calm a fizzy bluebird at Bubblegum Bay to open the north trail!",
      );
    }
    return makeObjective(
      world,
      "pass",
      [{ kind: "npc", id: "jordan" }],
      "Pinecone Pass",
      "Meow! Let's head north to Pinecone Pass by trail or bus!",
    );
  }

  // 17. Act 1: East Road -> Bay & Sue
  if (isSet("club_open")) {
    return makeObjective(
      world,
      "bay",
      [{ kind: "npc", id: "sue" }],
      "Bubblegum Bay",
      "Meow! Let's follow the east road to Bubblegum Bay and meet Sue!",
    );
  }

  // 18. Act 1: Tree House Password
  if (isSet("knows_password")) {
    return makeObjective(
      world,
      "park",
      [{ kind: "interactable", id: "tree-house" }],
      "Meadow Park Tree House",
      "Meow! Let's try that secret password at the tree house in Meadow Park!",
    );
  }

  // 19. Act 1: Hall Pass -> Raccoon in Plaza
  if (isSet("hall_pass")) {
    return makeObjective(
      world,
      "plaza",
      [{ kind: "critter", id: "school-raccoon" }],
      "Town Plaza",
      "Meow! Let's check on the chattering raccoon outside school in Town Plaza!",
    );
  }

  // 20. Act 1: School Hallway after Fountain Frog
  if (calmed("fountain-frog")) {
    return makeObjective(
      world,
      "school",
      [{ kind: "npc", id: "nurse" }],
      "School Hallway",
      "Meow! Let's check the school hallway next!",
    );
  }

  // 21. Act 1: Plaza Fountain
  if (isSet("ate_breakfast") || (state.area !== "bedroom" && state.area !== "kitchen")) {
    return makeObjective(
      world,
      "plaza",
      [{ kind: "critter", id: "fountain-frog" }],
      "Town Plaza Fountain",
      "Meow! Let's check the fizzing pink fountain in Town Plaza!",
    );
  }

  // 22. Act 1: Morning Bedroom / Breakfast
  const breakfastHint = state.area === "bedroom"
    ? "Meow! Mom's making pancakes downstairs in the kitchen!"
    : "Meow! Let's grab breakfast with Mom before heading outside!";
  return makeObjective(
    world,
    "kitchen",
    [{ kind: "npc", id: "mom" }],
    "Kitchen Breakfast",
    breakfastHint,
  );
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

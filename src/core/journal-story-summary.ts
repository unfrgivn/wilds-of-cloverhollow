import type { State, World } from "./types";

export type BusRoute = { from: string; to: string; open: boolean };
export type StorySoFar = { chapter: string; goal: string };

/**
 * The bus network connecting the world's bus-stop lands, with each route's
 * open status driven by the story's bus stop unlock rules.
 */
export function mapBusRoutes(
  lands: readonly { id: string; busStop: boolean }[],
  isSet: (variable: string) => boolean,
): BusRoute[] {
  const stops = new Set(lands.filter((land) => land.busStop).map((land) => land.id));
  const bayOpen = isSet("visited_bay") || isSet("sue_joined");
  const passOpen = isSet("visited_pass") || isSet("rode_bus");
  const routes: BusRoute[] = [];
  if (stops.has("cloverhollow") && stops.has("bay"))
    routes.push({ from: "cloverhollow", to: "bay", open: bayOpen });
  if (stops.has("cloverhollow") && stops.has("pass"))
    routes.push({ from: "cloverhollow", to: "pass", open: passOpen });
  if (stops.has("bay") && stops.has("pass"))
    routes.push({ from: "bay", to: "pass", open: bayOpen && passOpen });
  return routes;
}

/**
 * Pure reverse-order story progress summary for the Valley Atlas banner.
 * Reads Ink variables and battle/finale state without running or mutating Ink.
 */
export function storySoFar(
  world: Pick<World, "storyVariable">,
  state: Pick<State, "area" | "critters" | "finale" | "ink">,
): StorySoFar {
  const v = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const c = (id: string): boolean => state.critters[id] === "calm";
  const beat = (chapter: string, goal: string): StorySoFar => ({ chapter, goal });

  const forestClear = world.storyVariable(state.ink, "forest_fizzy") === false;
  const passOpen = v("visited_pass") || v("rode_bus");
  const rows: readonly (readonly [boolean, string, string])[] = [
    [state.finale !== null || v("awake"), "Epilogue",
      "Good morning! Say hello to Milo by the front door."],
    [v("festival_toast_done"), "Post-Finale",
      "The valley is calm! Explore & finish every collection."],
    [v("milo_revealed") || c("hooded-kid") || forestClear, "Celebration",
      "Join friends at the Wildlife Sanctuary for the Jubilee!"],
    [v("heard_wish"), "Finale", "Calm the kid in the purple hood under the Ancient Tree."],
    [v("seal_open") && (v("starlight_nexus_cleared") || c("dream-stag")), "Finale",
      "Enter the Enchanted Forest beyond the parted seal."],
    [v("seal_open") && v("canopy_lock_solved"), "Finale",
      "Calm the Dreamweaver Stag at the Heartwood Sanctuary Gate."],
    [v("seal_open") && v("root_labyrinth_solved"), "Finale",
      "Cross Starlight Canopy Walk with the full four-friend party."],
    [v("seal_open"), "Finale",
      "Enter the Root Labyrinth archway southeast of Misty Path's seal."],
    [v("found_mist_way"), "Finale", "Cross the Misty Path with lantern, lasso, and flute."],
    [v("clubhouse_claimed") && !c("moon-owl"), "Act 3",
      "Calm Starey Owl in southeast Whispering Woods."],
    [v("clubhouse_claimed") && (!v("fridge_fixed") || !v("garden_planted")), "Act 3",
      "Fix the clubhouse fridge with Sue and plant Jordan's garden."],
    [v("clubhouse_claimed") && !v("hollow_crest_awakened"), "Act 3",
      "Awaken the Heartwood Crest in The Ancient Hollow."],
    [v("clubhouse_claimed"), "Finale", "Bring lantern, lasso, and flute to the Misty Path."],
    [v("found_old_trail"), "Act 3", "Follow the glowing trail west into Whispering Woods."],
    [v("has_lantern") && !c("lodge-keeper"), "Act 3",
      "Check Mrs. Flurry's Mountain Lodge at Pinecone Pass."],
    [v("has_lantern") && !v("cavern_bridge_lit"), "Act 3",
      "Explore Crystal Cavern and light the glowing mural."],
    [v("has_lantern") && !c("quartz-guardian"), "Act 3",
      "Explore deep Crystal Cavern & calm Quartz Guardian Stag."],
    [v("has_lantern"), "Act 3", "Shine the blacklight lantern at Pinecone Pass for clues."],
    [passOpen && v("jordan_joined"), "Act 3", "Calm Hiker Hamster in Pinecone Pass with Jordan."],
    [passOpen, "Act 3", "Explore Pinecone Pass and team up with Jordan."],
    [v("bay_trail_open") && (v("gull_calmed") || c("gull")), "Act 2",
      "Follow Cliffside Trail north to Pinecone Pass and meet Jordan."],
    [v("bay_trail_open"), "Act 2", "Climb Cliffside Trail and calm Lookout Gull."],
    [v("sue_joined") && !(v("bluebird_calmed") || c("bluebird")), "Act 2",
      "Calm the fizzy Bay Bluebird at Bubblegum Bay."],
    [v("sue_joined") && !c("lifeguard"), "Act 2",
      "Check on Ms. Coral at the Bubblegum Bay picnic."],
    [v("sue_joined") && !v("treasure_found"), "Act 2",
      "Lasso Sue's dock bottle and dig up the beach treasure."],
    [v("sue_joined") && !c("harbor-master"), "Act 2",
      "Explore Whispering Kelp Cove and calm Captain Anchor."],
    [v("sue_joined") && !v("island_shells_solved"), "Act 2",
      "Row to Starlight Island with Sue and solve the seashell chime."],
    [v("sue_joined") && !c("glass-sculptor"), "Act 2",
      "Explore Sunken Sea-Glass Grotto and calm Sculptor Marina."],
    [v("sue_joined"), "Act 2", "Climb Cliffside Trail and calm Lookout Gull at the lookout."],
    [v("bay_road_open"), "Act 2", "Follow the east road to Bubblegum Bay and meet Sue."],
    [(v("art_open") || c("art-teacher")) && !c("custodian"), "Act 1",
      "Head down to the School Basement and calm Caretaker Bramble."],
    [(v("art_open") || c("art-teacher")) && !c("mill-keeper"), "Act 1",
      "Explore Old Cloverhollow Mill and calm Millkeeper Bram."],
    [(v("art_open") || c("art-teacher")) && !c("taco-chef"), "Act 1",
      "Head to Clover Hills and calm Chef Mateo."],
    [v("art_open") || c("art-teacher"), "Act 2",
      "Follow the east road to Bubblegum Bay and meet Sue."],
    [v("stash_found"), "Act 1", "Check the locked art room in East Hall and help Ms. Rowan."],
    [v("recess"), "Act 1", "Follow the purple hood onto the school playing field."],
    [v("music_time") && !v("has_flute"), "Act 1", "Help Ms. Willow in music room for her flute."],
    [v("pe_time") && !v("coach_thanked"), "Act 1", "Help Coach Ash in the gym for his lasso."],
    [v("story_time"), "Act 1", "Join story time in class and follow the purple hood."],
    [c("arcade-keeper") && !c("principal"), "Act 1",
      "Check Principal Mr. Bell's fizzing megaphone at school."],
    [c("arcade-keeper"), "Act 1", "Head back to Cloverhollow School for story time."],
    [v("club_open"), "Act 1", "Check Cloverhollow Arcade — the tree house note's next stop!"],
    [v("knows_password"), "Act 1", "Try the password at the tree house in Meadow Park."],
    [v("hall_pass"), "Act 1", "Follow the purple thread from school to the hooded kid."],
    [c("fountain-frog"), "Act 1", "Follow the fizz drips to Meadow Park and school."],
    [v("ate_breakfast") || state.area !== "bedroom", "Act 1",
      "Investigate the fizzing pink fountain in town plaza."],
  ];
  const hit = rows.find(([ok]) => ok);
  return hit === undefined
    ? beat("Act 1", "Check the fizzing plaza fountain after breakfast.")
    : beat(hit[1], hit[2]);
}

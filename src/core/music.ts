import type { State, World } from "./types";

export type MusicTrack =
  | "title" | "home" | "cafe" | "market" | "parlor" | "loft" | "bloom"
  | "morning-home" | "meadow-park"
  | "hills" | "road" | "sanctuary" | "festival"
  | "school" | "melody" | "canvas"
  | "bay" | "fishing" | "cottage" | "island" | "coastal-trail"
  | "pass" | "lodge" | "cabin" | "summit" | "cavern"
  | "woods" | "clubhouse" | "arcade" | "taco"
  | "misty-path" | "enchanted" | "enchanted-calm"
  | "battle" | "boss" | "encore" | "talk" | "hearts" | "mystery" | "morning"
  | "silent";

export type JukeboxTrack = Exclude<MusicTrack, "silent">;

export type TrackCategory = "town" | "interiors" | "wilds" | "festive" | "story";

export type TrackAlbumMeta = {
  track: JukeboxTrack;
  number: number;
  title: string;
  region: string;
  category: TrackCategory;
  mood: string;
  accent: string;
};

export const jukeboxTracks: readonly JukeboxTrack[] = [
  "title", "home", "cafe", "market", "parlor", "loft", "bloom",
  "morning-home", "meadow-park",
  "school", "melody", "canvas",
  "bay", "fishing", "cottage", "island", "coastal-trail",
  "pass", "lodge", "cabin", "summit", "cavern",
  "woods", "clubhouse", "hills", "road", "sanctuary", "festival",
  "arcade", "taco", "misty-path", "enchanted", "enchanted-calm",
  "battle", "boss", "encore", "talk", "hearts", "mystery", "morning",
];

const JUKEBOX_TRACK_SET: ReadonlySet<string> = new Set<string>(jukeboxTracks);

/** Areas where the player's pinned Home Record plays in place of the default room theme. */
export const HOME_RECORD_AREAS: ReadonlySet<string> = new Set(["bedroom", "clubhouse"]);

/** Type guard verifying an arbitrary runtime value is one of the 40 playable Jukebox tracks. */
export function isJukeboxTrack(value: unknown): value is JukeboxTrack {
  return typeof value === "string" && JUKEBOX_TRACK_SET.has(value);
}

const MYSTERY_CUTSCENES: ReadonlySet<string> = new Set([
  "plaza-hood-sighting",
  "milo-school-sketch",
  "milo-plaza-raccoon",
  "milo-bay-wrapper",
  "milo-pass-melody",
  "milo-loft-sketch",
]);

/** Returns true when `cutsceneId` is one of the Purple-Hood mystery sightings. */
export function isMysteryCutscene(cutsceneId: string): boolean {
  return MYSTERY_CUTSCENES.has(cutsceneId);
}

const MINIBOSS_CUTSCENES: ReadonlySet<string> = new Set([
  "miniboss-ms-coral",
  "miniboss-mr-bell",
  "miniboss-mrs-flurry",
  "miniboss-ms-rowan",
  "miniboss-mr-pip",
  "miniboss-chef-mateo",
]);

/** Maps a choreographed cutscene ID to its bespoke soundtrack theme, or null for area music. */
export function cutsceneSoundtrackTrack(cutsceneId: string): JukeboxTrack | null {
  if (MYSTERY_CUTSCENES.has(cutsceneId)) return "mystery";
  if (MINIBOSS_CUTSCENES.has(cutsceneId) || cutsceneId === "milo-hood-drop") return "talk";
  if (cutsceneId.startsWith("hth-")) return "hearts";
  if (cutsceneId === "dawn-wakeup") return "morning";
  if (cutsceneId === "forest-seal-ritual") return "enchanted";
  return null;
}

/**
 * Overrides the active room soundtrack in Bedroom & Clubhouse with the player's pinned
 * Home Record while yielding cleanly to battles, minigames, scored cutscenes, finale scenes,
 * and Heart-to-Hearts.
 */
export function applyHomeRecord(
  state: Pick<State, "area" | "battle" | "arcade" | "finale" | "dialogue"> &
    Partial<Pick<State, "cutscene">>,
  base: SoundtrackState,
  homeRecord: JukeboxTrack | null,
): SoundtrackState {
  if (
    homeRecord === null ||
    !HOME_RECORD_AREAS.has(state.area) ||
    state.battle !== null ||
    state.arcade !== null ||
    state.finale !== null ||
    (state.cutscene !== undefined && cutsceneSoundtrackTrack(state.cutscene.id) !== null) ||
    state.dialogue?.knot.startsWith("h2h_") === true
  ) {
    return base;
  }
  return { ...base, track: homeRecord, title: trackTitles[homeRecord] };
}

/**
 * Deterministically picks a surprise track from `candidates` using an unsigned integer hash on
 * `seed`, excluding `current` whenever more than one candidate is available.
 */
export function pickShuffleTrack(
  candidates: readonly JukeboxTrack[],
  current: JukeboxTrack | null,
  seed: number,
): JukeboxTrack | null {
  if (candidates.length === 0) return null;
  const pool =
    candidates.length > 1 && current !== null
      ? candidates.filter((track) => track !== current)
      : candidates;
  if (pool.length === 0) return candidates[0] ?? null;
  let hash = (Math.trunc(seed) ^ 0x9e3779b9) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return pool[hash % pool.length] ?? null;
}

export type AmbienceBed =
  | "none"
  | "town-breeze"
  | "ocean"
  | "mountain-wind"
  | "hearth"
  | "forest"
  | "enchanted-shimmer"
  | "arcade-hum"
  | "cavern-drips"
  | "cafe-murmur";

export type SoundtrackState = {
  track: MusicTrack;
  ambience: AmbienceBed;
  duck: boolean;
  title: string;
};

export const trackTitles: Record<MusicTrack, string> = {
  title: "Watercolor Morning",
  home: "Cloverhollow Town",
  cafe: "Cinnamon Waltz",
  market: "Pippin's Basket Waltz",
  parlor: "Sweet Scoop Rag",
  loft: "Paper Plane Sketchbook",
  bloom: "Rosie's Flower Window",
  "morning-home": "Pancake Sunbeams",
  "meadow-park": "Clover & Swings",
  hills: "Clover Meadow",
  road: "Sunberry Road",
  sanctuary: "Meadow of Friends",
  festival: "Cloverhollow Jubilee",
  school: "Bell & Chalk",
  melody: "Ms. Willow's Recital",
  canvas: "Skylight Watercolor",
  bay: "Bubblegum Breeze",
  fishing: "Docked by the Tide",
  cottage: "Sea-Glass Sunroom",
  island: "Starlight Beacon",
  "coastal-trail": "Sea-Glass Breeze",
  pass: "Pinecone Snowfall",
  lodge: "Hearth & Cocoa",
  cabin: "Timber & Tea",
  summit: "Above the Pines",
  cavern: "Crystal Echoes",
  woods: "Whispering Canopy",
  clubhouse: "Our Secret Treehouse",
  arcade: "Star Racer Tokens",
  taco: "Mateo's Fiesta Truck",
  "misty-path": "Lantern in the Mist",
  enchanted: "Misty Dream",
  "enchanted-calm": "Ancient Tree's Song",
  battle: "Fizzy Calm-Down!",
  boss: "The Purple Hood",
  encore: "Starlight Encore!",
  talk: "Listening Heart",
  hearts: "Warm Hearth Hearts",
  mystery: "Footprints in Purple",
  morning: "Waking Up",
  silent: "Quiet",
};

type TrackLinerNote = Omit<TrackAlbumMeta, "track" | "number" | "title">;

const note = (
  region: string,
  category: TrackCategory,
  mood: string,
  accent: string,
): TrackLinerNote => ({ region, category, mood, accent });

const TRACK_ALBUM_NOTES: Readonly<Record<JukeboxTrack, TrackLinerNote>> = {
  title: note("Title Screen", "town", "Sunbeams & paper-cut opening overture", "#e6b85c"),
  home: note("Cloverhollow", "town", "Warm village stroll through sunny plazas", "#7ab874"),
  cafe: note("Bon Appétit Café", "interiors", "Buttery 3/4 waltz of scones & cocoa", "#d48a62"),
  market: note("Pippin's Market", "interiors", "Jaunty grocer waltz by berry baskets", "#de7d63"),
  parlor: note(
    "Sweet Scoop Parlor", "interiors", "Bouncy parlor ragtime & waffle cones", "#e88db0",
  ),
  loft: note("Milo's Loft", "interiors", "Daydreaming doodles & paper gliders", "#7d9fd6"),
  bloom: note(
    "Rosie's Cottage", "interiors", "Sunlit flowerbeds & sweet pastoral bloom", "#e592b0",
  ),
  "morning-home": note(
    "Fae's Home", "interiors", "Warm acoustic strings, celesta & sunlit pancakes", "#eab56b",
  ),
  "meadow-park": note(
    "Meadow Park & Field", "town", "Breezy pizzicato, marimba & playground swings", "#79c47f",
  ),
  school: note("Cloverhollow School", "town", "Crisp morning bells, chalk & recess joy", "#d99a52"),
  melody: note(
    "Music Room", "interiors", "Sparkling 3/4 piano, flute & celesta recital", "#b596e8",
  ),
  canvas: note(
    "Art Room", "interiors", "Dreamy sunlit harp & pastel studio wash", "#f0a4bc",
  ),
  bay: note("Bubblegum Bay", "wilds", "Sparkling boardwalk waves & pastel skies", "#5cb4cf"),
  fishing: note("Bay Fishing Dock", "wilds", "Easygoing bobber sway & tide catches", "#4ea4bf"),
  cottage: note(
    "Sue's Cottage", "interiors", "Lulling sea-glass chime by the sunroom", "#64b5c9",
  ),
  island: note("Starlight Island", "wilds", "Dreamy lighthouse nocturne across water", "#6a88cf"),
  "coastal-trail": note(
    "Boardwalk & Trail", "wilds", "Sparkling sea-glass kalimba & coastal stroll", "#58bfd1",
  ),
  pass: note("Pinecone Pass", "wilds", "Crisp alpine air & fluttering snowflakes", "#7bb3de"),
  lodge: note(
    "Alpine Lodge", "interiors", "Crackling hearth warmth after snowy trails", "#cf7c52",
  ),
  cabin: note("Jordan's Cabin", "interiors", "Cedar mountain folk air & steeped tea", "#b88856"),
  summit: note("Alpine Summit", "wilds", "Soaring mountaintop waltz over the valley", "#6d9ed4"),
  cavern: note("Crystal Cavern", "wilds", "Glinting amethyst chimes below the pass", "#9b7cd4"),
  woods: note("Whispering Woods", "wilds", "Dappled mossy trails & rustling pines", "#5b9e76"),
  clubhouse: note(
    "Fae's Clubhouse", "town", "Cozy loft hideout of keepsakes & plushies", "#c78f54",
  ),
  hills: note("Clover Hills", "town", "Rolling emerald hillsides & drifting seeds", "#85bf6e"),
  road: note("East Road", "town", "Breezy country lane linking town to woods", "#c9a653"),
  sanctuary: note(
    "Wildlife Sanctuary", "town", "Peaceful clearing where calmed friends rest", "#6fb58a",
  ),
  festival: note(
    "Sanctuary Festival", "festive", "Sunlit ensemble jubilee across the valley", "#e3a93b",
  ),
  arcade: note(
    "Mr. Pip's Arcade", "festive", "Playful prize-counter bounce & star tokens", "#e07b6c",
  ),
  taco: note(
    "Clover Hills Truck", "festive", "Zesty kitchen groove & lunch-rush cheer", "#e38f3d",
  ),
  "misty-path": note(
    "Misty Path", "wilds", "Hushed lantern harp, celesta & woodland mist", "#9289cf",
  ),
  enchanted: note(
    "Enchanted Forest", "wilds", "Swirling silver mist & deep-woods mystery", "#8c7cc9",
  ),
  "enchanted-calm": note(
    "Restored Forest", "festive", "Golden bloom & serene harmony reborn", "#72ba8e",
  ),
  battle: note("Critter Battle", "story", "Peppy chamber rhythm for soothing critters", "#e37c68"),
  boss: note("Mini-Boss", "story", "Spirited showdown with a mysterious rival", "#8d68c7"),
  encore: note("Boss Encore", "story", "Heroic sunlit remix at the Dream Shrine", "#d9a032"),
  talk: note("Heartfelt Talk", "story", "Tender pause when a friend opens their heart", "#d984a2"),
  hearts: note("Heart-to-Heart", "story", "Intimate 3/4 waltz shared with friends", "#e07b9b"),
  mystery: note(
    "Purple Hood", "story", "Hushed celesta, harp & flute mystery motif", "#9f84d6",
  ),
  morning: note("Finale & Credits", "story", "Golden sunrise glow after a cozy dream", "#e6b34e"),
};

/** Exhaustive 40-track soundtrack album catalog ordered identically to `jukeboxTracks`. */
export const JUKEBOX_ALBUM: readonly TrackAlbumMeta[] = jukeboxTracks.map((track, index) => ({
  track,
  number: index + 1,
  title: trackTitles[track],
  ...TRACK_ALBUM_NOTES[track],
}));

const ALBUM_BY_TRACK = new Map<JukeboxTrack, TrackAlbumMeta>(
  JUKEBOX_ALBUM.map((entry) => [entry.track, entry]),
);

/** Returns the album liner-notes metadata entry for any playable Jukebox track. */
export function trackAlbumEntry(track: JukeboxTrack): TrackAlbumMeta {
  const entry = ALBUM_BY_TRACK.get(track);
  if (entry !== undefined) return entry;
  return {
    track,
    number: jukeboxTracks.indexOf(track) + 1,
    title: trackTitles[track],
    ...TRACK_ALBUM_NOTES[track],
  };
}

const areaTracks: Record<string, MusicTrack> = {
  bedroom: "morning-home",
  kitchen: "morning-home",
  plaza: "home",
  cafe: "cafe",
  market: "market",
  parlor: "parlor",
  park: "meadow-park",
  playground: "meadow-park",
  "milo-house": "loft",
  "rosie-cottage": "bloom",
  hills: "hills",
  lane: "road",
  crossing: "road",
  sanctuary: "sanctuary",
  school: "school",
  "east-hall": "school",
  classroom: "school",
  gym: "school",
  music: "melody",
  "art-room": "canvas",
  "school-basement": "school",
  greenhouse: "bloom",
  field: "meadow-park",
  "mill-yard": "meadow-park",
  "mill-gearhouse": "road",
  "mill-loft": "hills",
  bay: "bay",
  boardwalk: "coastal-trail",
  "tidal-market": "bay",
  "kelp-cove": "coastal-trail",
  "grotto-entry": "cavern",
  "grotto-vault": "cavern",
  "grotto-heart": "island",
  island: "island",
  "sue-cottage": "cottage",
  trail: "coastal-trail",
  pass: "pass",
  summit: "summit",
  lodge: "lodge",
  "jordan-cabin": "cabin",
  cavern: "cavern",
  "cavern-mirrors": "cavern",
  "cavern-resonance": "cavern",
  "cavern-heart": "cavern",
  "hot-springs": "pass",
  woods: "woods",
  "ancient-hollow": "woods",
  clubhouse: "clubhouse",
  arcade: "arcade",
  mist: "misty-path",
  "root-entry": "enchanted",
  "canopy-bridges": "enchanted",
  "starlight-nexus": "enchanted",
};

const landTracks: Record<string, MusicTrack> = {
  cloverhollow: "home",
  hills: "hills",
  bay: "bay",
  trail: "bay",
  pass: "pass",
  forest: "woods",
  enchanted: "enchanted",
};

const areaAmbience: Record<string, AmbienceBed> = {
  plaza: "town-breeze",
  cafe: "cafe-murmur",
  market: "cafe-murmur",
  parlor: "cafe-murmur",
  park: "town-breeze",
  playground: "town-breeze",
  hills: "town-breeze",
  lane: "town-breeze",
  crossing: "forest",
  sanctuary: "forest",
  field: "town-breeze",
  "school-basement": "cavern-drips",
  greenhouse: "town-breeze",
  "mill-yard": "town-breeze",
  "mill-loft": "town-breeze",
  bay: "ocean",
  boardwalk: "ocean",
  "tidal-market": "ocean",
  "kelp-cove": "ocean",
  "grotto-entry": "cavern-drips",
  "grotto-vault": "cavern-drips",
  "grotto-heart": "cavern-drips",
  island: "ocean",
  "sue-cottage": "ocean",
  trail: "ocean",
  pass: "mountain-wind",
  summit: "mountain-wind",
  lodge: "hearth",
  "jordan-cabin": "hearth",
  cavern: "cavern-drips",
  "cavern-mirrors": "cavern-drips",
  "cavern-resonance": "cavern-drips",
  "cavern-heart": "cavern-drips",
  "hot-springs": "mountain-wind",
  woods: "forest",
  "ancient-hollow": "forest",
  mist: "enchanted-shimmer",
  "root-entry": "enchanted-shimmer",
  "canopy-bridges": "enchanted-shimmer",
  "starlight-nexus": "enchanted-shimmer",
  enchanted: "enchanted-shimmer",
  arcade: "arcade-hum",
};

function makeSoundtrack(
  track: MusicTrack,
  ambience: AmbienceBed,
  duck: boolean,
): SoundtrackState {
  return { track, ambience, duck, title: trackTitles[track] };
}

/** Pure projection from game state to active music track, ambience bed, and ducking. */
export function soundtrackFor(
  world: Pick<World, "areas" | "critters" | "storyVariable">,
  state: State,
  options: { titleOpen: boolean },
): SoundtrackState {
  if (options.titleOpen) return makeSoundtrack("title", "none", false);
  if (state.finale === "morning" || state.finale === "credits") {
    const ambience: AmbienceBed =
      state.finale === "morning" && state.area === "bedroom" ? "town-breeze" : "none";
    return makeSoundtrack("morning", ambience, state.dialogue !== null);
  }
  if (state.battle !== null) {
    const critter = world.critters[state.battle.critterId];
    const critterTalk = critter?.talk ?? null;
    const talkActive =
      (state.battle.talk !== null && state.battle.talk !== undefined) ||
      (critterTalk !== null && state.battle.calm >= critterTalk.talkAt);
    const isEncore = state.battle.encore !== undefined;
    const isBoss =
      critter !== undefined &&
      (critter.windUp !== null || critterTalk !== null || !critter.canRun);
    const track: MusicTrack = talkActive
      ? "talk"
      : isEncore
        ? "encore"
        : isBoss
          ? "boss"
          : "battle";
    return makeSoundtrack(
      track,
      "none",
      state.battle.phase === "reward" || state.battle.phase === "rest",
    );
  }
  if (state.area === "harness") return makeSoundtrack("silent", "none", false);
  if (state.arcade?.game === "fish") {
    return makeSoundtrack("fishing", "ocean", state.dialogue !== null);
  }
  if (state.arcade?.game === "taco") {
    return makeSoundtrack("taco", "town-breeze", state.dialogue !== null);
  }
  const ambience: AmbienceBed = areaAmbience[state.area] ?? "none";
  if (state.arcade === null && state.cutscene !== undefined) {
    const csTrack = cutsceneSoundtrackTrack(state.cutscene.id);
    if (csTrack !== null) {
      return makeSoundtrack(csTrack, ambience, state.dialogue !== null);
    }
  }
  if (state.arcade === null && state.dialogue !== null && state.dialogue.knot.startsWith("h2h_")) {
    return makeSoundtrack("hearts", ambience, true);
  }
  let track: MusicTrack;
  if (state.area === "enchanted") {
    track = world.storyVariable(state.ink, "forest_fizzy") === false
      ? "enchanted-calm"
      : "enchanted";
  } else if (state.area === "sanctuary") {
    track = world.storyVariable(state.ink, "milo_revealed") === true
      ? "festival"
      : "sanctuary";
  } else {
    const byArea = areaTracks[state.area];
    if (byArea !== undefined) {
      track = byArea;
    } else {
      const land = world.areas[state.area]?.land;
      track = (land !== undefined ? landTracks[land] : undefined) ?? "home";
    }
  }
  const duck = state.dialogue !== null || state.journalOpen || state.arcade !== null;
  return makeSoundtrack(track, ambience, duck);
}

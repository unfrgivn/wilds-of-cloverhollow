import {
  HOME_RECORD_AREAS,
  trackTitles,
  type JukeboxTrack,
  type MusicTrack,
} from "./music-catalog";
import type { State, World } from "./types";

export {
  HOME_RECORD_AREAS,
  JUKEBOX_ALBUM,
  isJukeboxTrack,
  jukeboxTracks,
  trackAlbumEntry,
  trackTitles,
  type JukeboxTrack,
  type MusicTrack,
  type TrackAlbumMeta,
  type TrackCategory,
} from "./music-catalog";

const MYSTERY_CUTSCENES: ReadonlySet<string> = new Set([
  "plaza-hood-sighting", "milo-school-sketch", "milo-plaza-raccoon",
  "milo-bay-wrapper", "milo-pass-melody", "milo-loft-sketch",
]);

/** Returns true when `cutsceneId` is one of the Purple-Hood mystery sightings. */
export function isMysteryCutscene(cutsceneId: string): boolean {
  return MYSTERY_CUTSCENES.has(cutsceneId);
}

const MINIBOSS_CUTSCENES: ReadonlySet<string> = new Set([
  "miniboss-ms-coral", "miniboss-mr-bell", "miniboss-mrs-flurry",
  "miniboss-ms-rowan", "miniboss-mr-pip", "miniboss-chef-mateo",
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
  | "none" | "town-breeze" | "ocean" | "mountain-wind" | "hearth"
  | "forest" | "enchanted-shimmer" | "arcade-hum" | "cavern-drips" | "cafe-murmur";

export type SoundtrackState = {
  track: MusicTrack;
  ambience: AmbienceBed;
  duck: boolean;
  title: string;
};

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

/** Resolves the default overworld music track for any area and optional land fallback. */
export function trackForArea(
  areaId: string,
  landId?: string,
  options?: { enchantedCalm?: boolean; festival?: boolean },
): MusicTrack {
  if (areaId === "harness") return "silent";
  if (areaId === "enchanted") {
    return options?.enchantedCalm === true ? "enchanted-calm" : "enchanted";
  }
  if (areaId === "sanctuary") return options?.festival === true ? "festival" : "sanctuary";
  const byArea = areaTracks[areaId];
  if (byArea !== undefined) return byArea;
  return (landId !== undefined ? landTracks[landId] : undefined) ?? "home";
}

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
  const track = trackForArea(state.area, world.areas[state.area]?.land, {
    enchantedCalm: world.storyVariable(state.ink, "forest_fizzy") === false,
    festival: world.storyVariable(state.ink, "milo_revealed") === true,
  });
  const duck = state.dialogue !== null || state.journalOpen || state.arcade !== null;
  return makeSoundtrack(track, ambience, duck);
}

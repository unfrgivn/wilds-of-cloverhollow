import type { MusicTrack } from "./music-catalog";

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

export const areaAmbience: Record<string, AmbienceBed> = {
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

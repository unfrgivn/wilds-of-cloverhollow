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
  lodge: note("Alpine Lodge", "interiors", "Crackling hearth warmth after snowy trails", "#cf7c52"),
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

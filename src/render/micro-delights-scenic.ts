import type { NpcChatterBubble, State } from "../core";

export type ScenicRestConfig = {
  zoom: number;
  lines: Readonly<Record<"sue" | "jordan" | "maddie", string>>;
};

const scenic = (sue: string, jordan: string, maddie: string): ScenicRestConfig => ({
  zoom: 0.91, lines: { sue, jordan, maddie },
});

export const SCENIC_REST_SPOTS: Readonly<Record<string, ScenicRestConfig>> = {
  "bay-bench": scenic(
    "Smell that salt breeze? Best view in Bubblegum Bay.",
    "Bet I could skip a shell past that whole pier!",
    "Purr... warm sunny sand and salty air.",
  ),
  "park-bench": scenic(
    "Even the pond ripples look painted from right here.",
    "Good spot to catch our breath under the big tree.",
    "Mrrp... clover breeze feels extra soft today.",
  ),
  "trail-stream-overlook": scenic(
    "Listen to that stream rushing down toward the coast.",
    "Mountain air and sea breeze meeting right here!",
    "Purr... butterflies love this shady overlook.",
  ),
  "summit-bench": scenic(
    "You can almost see all of Cloverhollow from up here!",
    "Crisp pine air! Glad we stopped to take it in.",
    "Mrrp... snowy peaks sparkle like sugar.",
  ),
  "island-mat": scenic(
    "The lighthouse waves look so calm from this cove.",
    "Feels like our own quiet starlight hideout.",
    "Purr... gentle tide, warm shells, cozy paws.",
  ),
  "sanctuary-blanket": scenic(
    "Look how happy all the calm critters are out here.",
    "Ranger Fern really made the best meadow in the valley.",
    "Purr... everyone is safe and sleepy in the clover.",
  ),
  "plaza-sw-bench": scenic(
    "The town fountain sparkles like liquid starlight in the afternoon.",
    "Best seat in Town Plaza for waving at all the neighbors!",
    "Purr... warm stone sunbeams right beside the splashy fountain.",
  ),
  "plaza-ne-bench": scenic(
    "These corner flowerbeds smell like fresh clover and honey.",
    "Butterflies practically put on a whole parade right here!",
    "Mrrp... sunny petals and a cozy breeze for my whiskers.",
  ),
  "hills-wildflower-overlook": scenic(
    "Look how the meadow hills roll all the way to the sea!",
    "Fields of wildflowers as far as we can see, what a view!",
    "Purr... tall clover swaying gently like a green ocean.",
  ),
  "hot-springs-bench": scenic(
    "Cedar steam drifting into the cool pine air feels like magic.",
    "Nothing beats warming up by the mountain springs after a hike!",
    "Mrrp... toasty cedar bench and cozy misty mountain air.",
  ),
  "boardwalk-marsh-lookout": scenic(
    "Dragonflies skimming the marsh reeds look like tiny jewels.",
    "Listen to all the frogs harmonizing out past the boardwalk!",
    "Purr... quiet water ripples and soft rustling cattails.",
  ),
  "tidal-market-promenade": scenic(
    "Paper lanterns glowing over the harbor make the whole pier shine.",
    "Smells like toasted sea-salt pretzels and fresh ocean breeze!",
    "Mrrp... gentle harbor waves and yummy market snacks nearby.",
  ),
  "kelp-cove-driftwood": scenic(
    "Tidepools tucked along this driftwood hold whole miniature worlds.",
    "Sun-bleached driftwood makes the comfiest coastal bench ever!",
    "Purr... warm weathered wood and sparkling kelp cove water.",
  ),
  "canopy-bridges-bough-bench": scenic(
    "We're sitting right among the treetop leaves and golden sunbeams!",
    "High up in the canopy, bet the forest birds love this perch!",
    "Mrrp... leafy shade and a gentle sway way up in the boughs.",
  ),
  "starlight-nexus-clover-ring": scenic(
    "Soft starlight hums through every clover petal in this ring.",
    "Feels like the whole valley is cheering us on from right here!",
    "Purr... glowing clover heart feels warm right down to my paws.",
  ),
  "cavern-crystal-bank": scenic(
    "The pastel crystals softly chime whenever the cavern breeze drifts past.",
    "Whoa, these glowing quartz walls sparkle like an underground rainbow!",
    "Mrrp... gentle crystal hums make this bank super peaceful.",
  ),
};

export const SCENIC_ZOOM_START_TICK = 18;
export const SCENIC_ZOOM_FULL_TICK = 48;
export const SCENIC_CHATTER_START_TICK = 36;
export const SCENIC_CHATTER_END_TICK = 240;

export function scenicBenchZoom(
  spotId: string | null, elapsedTicks: number, reducedMotion: boolean,
): number {
  if (reducedMotion || spotId === null || elapsedTicks < SCENIC_ZOOM_START_TICK) return 1;
  const config = SCENIC_REST_SPOTS[spotId];
  if (config === undefined) return 1;
  const t = Math.min(
    1, (elapsedTicks - SCENIC_ZOOM_START_TICK) / (SCENIC_ZOOM_FULL_TICK - SCENIC_ZOOM_START_TICK),
  );
  return 1 - (1 - config.zoom) * (t * t * (3 - 2 * t));
}

export type ScenicBenchChatter = {
  npcId: string; speakerName: string; text: string; tone: "warm";
};

const SCENIC_SPEAKERS: readonly ("sue" | "jordan" | "maddie")[] = ["sue", "jordan", "maddie"];
const SCENIC_NAMES: Readonly<Record<"sue" | "jordan" | "maddie", string>> = {
  sue: "Sue", jordan: "Jordan", maddie: "Maddie",
};

export function scenicBenchChatter(
  spotId: string | null, elapsedTicks: number, partyIds: readonly string[], area: string,
): ScenicBenchChatter | null {
  if (
    spotId === null || elapsedTicks < SCENIC_CHATTER_START_TICK ||
    elapsedTicks > SCENIC_CHATTER_END_TICK
  ) return null;
  const config = SCENIC_REST_SPOTS[spotId];
  if (config === undefined) return null;
  const eligible = SCENIC_SPEAKERS.filter((id) => partyIds.includes(id));
  const speaker = eligible[area.length % Math.max(1, eligible.length)];
  if (speaker === undefined) return null;
  return {
    npcId: speaker, speakerName: SCENIC_NAMES[speaker], text: config.lines[speaker], tone: "warm",
  };
}

export function scenicBenchChatterBubble(
  spotId: string | null,
  elapsedTicks: number,
  state: Pick<State, "party" | "player" | "area">,
): NpcChatterBubble | null {
  const bench = scenicBenchChatter(
    spotId, elapsedTicks, state.party.map((member) => member.id), state.area,
  );
  if (bench === null) return null;
  const anchor = state.party.find((item) => item.id === bench.npcId) ?? state.player;
  const anchorY = bench.npcId === "maddie"
    ? Math.min(anchor.y, state.player.y - 96)
    : Math.min(anchor.y, state.player.y);
  const fadeIn = Math.min(1, (elapsedTicks - 36) / 14);
  const fadeOut = Math.min(1, (240 - elapsedTicks) / 18);
  const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
  const progress = Math.max(0, Math.min(1, (elapsedTicks - 36) / 204));
  return { ...bench, x: anchor.x, y: anchorY, alpha, adult: false, emote: "heart", progress };
}

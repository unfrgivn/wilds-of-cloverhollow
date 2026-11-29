import {
  npcVisible, targetInteractable, type Npc, type NpcChatterBubble, type State, type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import { isOverworldActionOpen } from "./micro-delights-beach";
import { NEUTRAL_POSE, type MotionPose } from "./motion";

export {
  BEACH_BALL_HOME, BEACH_BALL_KICK_COOLDOWN, BEACH_BALL_KICK_RADIUS, BEACH_BALL_KICK_SPEED,
  BEACH_BALL_KICK_ZVEL, BEACH_BALL_SANDBOX, BEACH_BALL_SAND_DRAG, PEBBLE_SKIP_DURATION,
  PEBBLE_SKIP_SPOTS, createBeachBallState, createPebbleSkip, findPebbleSkipSpot, stepBeachBall,
  stepPebbleSkip,
  type BeachBallState, type PebbleDroplet, type PebbleRipple, type PebbleSkip,
  type PebbleSkipFrame, type PebbleSkipSpot,
} from "./micro-delights-beach";

// --- 3. Cozy Shop Door Bells ---

const SHOP_BELL_AREAS: ReadonlySet<string> = new Set(["cafe", "market", "parlor", "lodge"]);

export function shopBellForAreaEntry(
  prevArea: string | null, nextArea: string,
): CompanionAudioEffect | null {
  if (prevArea === null || prevArea === nextArea) return null;
  if (nextArea === "arcade") return "arcade-bell";
  return SHOP_BELL_AREAS.has(nextArea) ? "shop-bell" : null;
}

// --- 4. Scenic Camera-Pullback Benches with Warm Party Chatter ---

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
  return { npcId: speaker, speakerName: SCENIC_NAMES[speaker], text: config.lines[speaker],
    tone: "warm" };
}

// --- 5. Unique Sanctuary Calm Critter Pet Hops (All 22 Species) ---

export type SanctuaryHopStyle =
  | "spring-leap" | "excited-bounce" | "wing-flutter" | "belly-waddle" | "double-hop"
  | "purr-stretch" | "roll-pop" | "twirl-hop" | "peek-hop" | "pinch-dance";

export const SANCTUARY_HOP_DURATION = 36;

export const SANCTUARY_HOP_STYLES: Readonly<Record<string, SanctuaryHopStyle>> = {
  "sanctuary-frog": "spring-leap", "sanctuary-pup": "excited-bounce",
  "sanctuary-bluebird": "wing-flutter", "sanctuary-gull": "wing-flutter",
  "sanctuary-owl": "wing-flutter", "sanctuary-moon-owl": "wing-flutter",
  "sanctuary-bat": "wing-flutter", "sanctuary-penguin": "belly-waddle",
  "sanctuary-lamb": "double-hop", "sanctuary-bunny": "double-hop",
  "sanctuary-cat": "purr-stretch", "sanctuary-hamster": "roll-pop",
  "sanctuary-hedgehog": "roll-pop", "sanctuary-squirrel": "twirl-hop",
  "sanctuary-raccoon": "twirl-hop", "sanctuary-crystal-mole": "peek-hop",
  "sanctuary-crab": "pinch-dance",
  "sanctuary-otter": "belly-waddle", "sanctuary-pelican": "wing-flutter",
  "sanctuary-echo-fox": "twirl-hop", "sanctuary-quartz-badger": "peek-hop",
  "sanctuary-star-moth": "wing-flutter",
};

const pose = (
  offsetX: number, offsetY: number, scaleX: number, scaleY: number, rotation: number,
): MotionPose => ({ offsetX, offsetY, scaleX, scaleY, rotation });

export function sanctuaryCritterHopPose(
  npcId: string, elapsedTicks: number, reducedMotion: boolean,
): MotionPose {
  if (reducedMotion || elapsedTicks < 0 || elapsedTicks >= SANCTUARY_HOP_DURATION) {
    return NEUTRAL_POSE;
  }
  const style = SANCTUARY_HOP_STYLES[npcId];
  if (style === undefined) return NEUTRAL_POSE;
  const u = elapsedTicks / SANCTUARY_HOP_DURATION;
  const arc = Math.sin(u * Math.PI);
  const sin2 = Math.sin(u * Math.PI * 2);
  const sin3 = Math.sin(u * Math.PI * 3);
  const sin4 = Math.sin(u * Math.PI * 4);
  const dbl = Math.abs(sin2);
  const fade = 1 - u * 0.25;

  switch (style) {
    case "spring-leap":
      return pose(
        0, -19 * arc, 1 - 0.12 * arc + (u < 0.14 ? 0.14 : 0),
        1 + 0.16 * arc - (u < 0.14 ? 0.12 : 0), 0.04 * sin2,
      );
    case "excited-bounce":
      return pose(sin4 * 2.4 * fade, -12 * dbl * fade, 1 - 0.06 * dbl, 1 + 0.09 * dbl,
        0.11 * sin4 * fade);
    case "wing-flutter": {
      const flap = Math.sin(u * Math.PI * 6);
      return pose(sin2 * 3.5 * arc, -14 * arc - Math.abs(flap) * 3.5 * arc,
        1 + 0.07 * flap * arc, 1 - 0.04 * flap * arc, 0.08 * sin3 * arc);
    }
    case "belly-waddle":
      return pose(sin3 * 5.2 * fade, -5.5 * Math.abs(sin3), 1 + 0.06 * arc, 1 - 0.05 * arc,
        0.16 * sin3 * fade);
    case "double-hop":
      return pose(0, -14 * dbl * (u < 0.5 ? 1 : 0.8), 1 - 0.07 * dbl, 1 + 0.11 * dbl, 0.05 * sin2);
    case "purr-stretch":
      return pose(0, -8 * arc, 1 + 0.1 * sin2 * fade, 1 + 0.09 * arc, 0.06 * sin2);
    case "roll-pop": {
      const c4 = Math.cos(u * Math.PI * 4);
      return pose(sin2 * 4 * arc, -11 * arc, 1 + 0.08 * c4 * arc, 1 - 0.08 * c4 * arc,
        0.24 * sin2 * arc);
    }
    case "twirl-hop":
      return pose(sin2 * 3 * arc, -13 * arc, 1 - 0.18 * dbl * arc, 1 + 0.09 * arc,
        0.14 * sin2 * arc);
    case "peek-hop": {
      const lift = u < 0.25
        ? 4 * Math.sin((u / 0.25) * Math.PI)
        : -13 * Math.sin(((u - 0.25) / 0.75) * Math.PI);
      return pose(0, lift, u < 0.25 ? 1.12 : 1 - 0.06 * arc, u < 0.25 ? 0.86 : 1 + 0.12 * arc,
        0.05 * sin3 * arc);
    }
    case "pinch-dance":
      return pose(sin4 * 7.5 * fade, -6 * Math.abs(sin4), 1 + 0.07 * Math.abs(sin4),
        1 - 0.05 * Math.abs(sin4), 0.12 * sin4 * fade);
  }
}

export function findSanctuaryCritterByKnot(world: World, state: State, knot: string): Npc | null {
  if (state.area !== "sanctuary") return null;
  const area = world.areas.sanctuary;
  if (area === undefined) return null;
  for (const npc of area.npcs) {
    if (
      npc.knot === knot &&
      SANCTUARY_HOP_STYLES[npc.id] !== undefined &&
      npcVisible(world, state, npc)
    ) return npc;
  }
  return null;
}

export function findNearbySanctuaryCritter(world: World, state: State, radius = 84): Npc | null {
  if (state.area !== "sanctuary" || !isOverworldActionOpen(state)) return null;
  if (targetInteractable(world, state) !== undefined) return null;
  const area = world.areas.sanctuary;
  if (area === undefined) return null;
  let best: Npc | null = null;
  let bestDist = Infinity;
  for (const npc of area.npcs) {
    if (SANCTUARY_HOP_STYLES[npc.id] === undefined || !npcVisible(world, state, npc)) continue;
    const dist = Math.hypot(state.player.x - npc.point.x, state.player.y - npc.point.y);
    if (dist <= radius && dist < bestDist) { best = npc; bestDist = dist; }
  }
  return best;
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
  const fadeIn = Math.min(1, (elapsedTicks - 36) / 14);
  const fadeOut = Math.min(1, (240 - elapsedTicks) / 18);
  const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
  const progress = Math.max(0, Math.min(1, (elapsedTicks - 36) / 204));
  return { ...bench, x: anchor.x, y: anchor.y, alpha, adult: false, emote: "heart", progress };
}

import type { SoundCue } from "../core";
import type { DiscoveryIconKind } from "../ui/discovery-card";
import type { DiscoveryInputMode } from "./discovery-steps";

export const DISCOVERY_PREFS_KEY = "cloverhollow-discoveries";
export const DISCOVERY_IDS = [
  "lantern", "lasso", "flute", "charm-pins",
  "dual-combos", "clubhouse-garden", "encore-shrine",
  "skills", "valley-map",
] as const;
export type DiscoveryId = (typeof DISCOVERY_IDS)[number];

export type DiscoveryEntry = {
  id: DiscoveryId; icon: DiscoveryIconKind; title: string; subtitle: string;
  description: string; accent: string; tint: string;
  cue: Extract<SoundCue, "item" | "sticker">;
};

export type DiscoveryControlCopy = {
  mode: DiscoveryInputMode; badge: string; instruction: string;
  dismissLabel: string; dismissHint: string;
};

export const DISCOVERY_CATALOG: Readonly<Record<DiscoveryId, DiscoveryEntry>> = {
  lantern: {
    id: "lantern",
    icon: "lantern",
    title: "Blacklight Lantern",
    subtitle: "Explorer Tool",
    description:
      "Shine a cozy violet glow to uncover hidden doodles, secret trails, and starry valley clues!",
    accent: "#8f67d6",
    tint: "#f2ebff",
    cue: "item",
  },
  lasso: {
    id: "lasso",
    icon: "lasso",
    title: "Rainbow Lasso",
    subtitle: "Explorer Tool",
    description:
      "Twirl your colorful rope to pull down keepsakes, tug bridges, and stun chaotic critters!",
    accent: "#db6b8f",
    tint: "#fff0f5",
    cue: "item",
  },
  flute: {
    id: "flute",
    icon: "flute",
    title: "Harmony Flute",
    subtitle: "Explorer Tool",
    description:
      "Play gentle musical chimes to awaken glowing bells and call your animal pals for help!",
    accent: "#4da8c4",
    tint: "#eaf8fc",
    cue: "item",
  },
  "charm-pins": {
    id: "charm-pins",
    icon: "charm-pins",
    title: "Backpack Charm Pins",
    subtitle: "Journal Upgrade",
    description:
      "Pin shiny charms in your Journal for luckier Great hits and cozy calm-down boosts!",
    accent: "#c99322",
    tint: "#fdf6df",
    cue: "sticker",
  },
  "dual-combos": {
    id: "dual-combos",
    icon: "dual-combos",
    title: "Dual-Friend Combos",
    subtitle: "Teamwork Power",
    description:
      "Charge 2 stars of Sparkle in calm-downs to team up with friends for dazzling combo moves!",
    accent: "#cf6e9b",
    tint: "#fdeef5",
    cue: "sticker",
  },
  "clubhouse-garden": {
    id: "clubhouse-garden",
    icon: "clubhouse-garden",
    title: "Clubhouse Magical Garden",
    subtitle: "Clubhouse Feature",
    description:
      "Plant glowing seeds on your Clubhouse deck to harvest blooms for snacks and upgrades!",
    accent: "#4ca484",
    tint: "#eaf8f2",
    cue: "sticker",
  },
  "encore-shrine": {
    id: "encore-shrine",
    icon: "encore-shrine",
    title: "Dream Encore Shrine",
    subtitle: "Sanctuary Challenge",
    description:
      "Replay boss calm-downs at the Wildlife Sanctuary Shrine with Star Challenges and trophies!",
    accent: "#9c6ec9",
    tint: "#f5edfe",
    cue: "sticker",
  },
  skills: {
    id: "skills",
    icon: "skills",
    title: "Character Skills & Spells",
    subtitle: "Level-Up Power",
    description:
      "Cast character attacks and cozy healing spells in battles, and browse them in your Journal!",
    accent: "#7b6cd9",
    tint: "#f0edff",
    cue: "sticker",
  },
  "valley-map": {
    id: "valley-map",
    icon: "valley-map",
    title: "Fullscreen Valley Map",
    subtitle: "Explorer Atlas",
    description:
      "Open the painted Valley Map to pan, zoom, filter Star Gems & bosses, and track regions!",
    accent: "#4e9e7d",
    tint: "#ebf7f1",
    cue: "sticker",
  },
};

export type ModeControlPair = { badge: string; instruction: string };

export const CONTROL_COPY: Readonly<
  Record<DiscoveryId, Record<DiscoveryInputMode, ModeControlPair>>
> = {
  lantern: {
    keyboard: { badge: "L", instruction: "Press L to switch your Lantern on or off!" },
    gamepad: { badge: "X", instruction: "Press X to switch your Lantern on or off!" },
    touch: { badge: "✦ Lantern", instruction: "Tap the Lantern button to switch it on or off!" },
  },
  lasso: {
    keyboard: { badge: "R", instruction: "Press R to twirl your Rainbow Lasso!" },
    gamepad: { badge: "LB", instruction: "Press LB to twirl your Rainbow Lasso!" },
    touch: { badge: "◎ Lasso", instruction: "Tap the Lasso button to twirl your Rainbow Lasso!" },
  },
  flute: {
    keyboard: { badge: "F", instruction: "Press F to open your Harmony Flute Wheel!" },
    gamepad: { badge: "RB", instruction: "Press RB to open your Harmony Flute Wheel!" },
    touch: { badge: "Flute", instruction: "Tap the Flute button to play cozy animal songs!" },
  },
  "charm-pins": {
    keyboard: { badge: "J", instruction: "Press J to open your Journal and pin your charms!" },
    gamepad: { badge: "Y", instruction: "Press Y to open your Journal and pin your charms!" },
    touch: { badge: "Journal", instruction: "Tap the Journal button to equip Charm Pins!" },
  },
  "dual-combos": {
    keyboard: { badge: "Z", instruction: "Reach 2★ Sparkle in battles, then press Z on a Combo!" },
    gamepad: { badge: "A", instruction: "Reach 2★ Sparkle in battles, then press A on a Combo!" },
    touch: { badge: "Team Combo", instruction: "Reach 2★ Sparkle in battles, then tap a Combo!" },
  },
  "clubhouse-garden": {
    keyboard: { badge: "Z", instruction: "Press Z at your Clubhouse planters to grow & craft!" },
    gamepad: { badge: "A", instruction: "Press A at your Clubhouse planters to grow & craft!" },
    touch: {
      badge: "Planters",
      instruction: "Tap the prompt at Clubhouse planters to grow & craft!",
    },
  },
  "encore-shrine": {
    keyboard: { badge: "Z", instruction: "Visit the Sanctuary Shrine and press Z for rematches!" },
    gamepad: { badge: "A", instruction: "Visit the Sanctuary Shrine and press A for rematches!" },
    touch: {
      badge: "Shrine",
      instruction: "Visit the Sanctuary Shrine and tap the prompt to rematch!",
    },
  },
  skills: {
    keyboard: {
      badge: "Z",
      instruction: "Pick Skills in battles (Z) or press J to view your Skill Book!",
    },
    gamepad: {
      badge: "A",
      instruction: "Pick Skills in battles (A) or press Y to view your Skill Book!",
    },
    touch: {
      badge: "Skills",
      instruction: "Tap Skills in battles or open your Journal to view your Skill Book!",
    },
  },
  "valley-map": {
    keyboard: {
      badge: "M",
      instruction: "Press M for your Journal Map, then press F for Fullscreen!",
    },
    gamepad: {
      badge: "Y",
      instruction: "Press Y for your Journal Map, then press X for Fullscreen!",
    },
    touch: {
      badge: "Map",
      instruction: "Tap Journal → Map, then tap Fullscreen to pan & zoom!",
    },
  },
};

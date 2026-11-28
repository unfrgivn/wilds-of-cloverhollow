import type { SoundCue } from "../core";
import type {
  DiscoveryCardStepView,
  DiscoveryCardView,
  DiscoveryIconKind,
} from "../ui/discovery-card";

export const DISCOVERY_PREFS_KEY = "cloverhollow-discoveries";

export const DISCOVERY_IDS = [
  "lantern",
  "lasso",
  "flute",
  "dash",
  "charm-pins",
  "dual-combos",
  "clubhouse-garden",
  "encore-shrine",
] as const;

export type DiscoveryId = (typeof DISCOVERY_IDS)[number];

const DISCOVERY_ID_SET: ReadonlySet<string> = new Set<string>(DISCOVERY_IDS);

export type DiscoveryEntry = {
  id: DiscoveryId;
  icon: DiscoveryIconKind;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  tint: string;
  cue: Extract<SoundCue, "item" | "sticker">;
};

export type DiscoveryInputMode = "keyboard" | "gamepad" | "touch";

export type DiscoveryInputContext = {
  inputMode: "keyboard" | "gamepad";
  touchActive: boolean;
};

export type DiscoveryControlCopy = {
  mode: DiscoveryInputMode;
  badge: string;
  instruction: string;
  dismissLabel: string;
  dismissHint: string;
};

export type DiscoveryStep = {
  badge: string;
  heading: string;
  body: string;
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
  dash: {
    id: "dash",
    icon: "dash",
    title: "Cozy Dash",
    subtitle: "Movement Ability",
    description:
      "Breeze across Cloverhollow Valley at a happy sprint with Maddie bounding right beside you!",
    accent: "#619c54",
    tint: "#edf8e8",
    cue: "sticker",
  },
  "charm-pins": {
    id: "charm-pins",
    icon: "charm-pins",
    title: "Backpack Charm Pins",
    subtitle: "Journal Upgrade",
    description:
      "Pin shiny charms in your Journal for wider timing windows and cozy calm-down boosts!",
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
};

type ModeControlPair = { badge: string; instruction: string };

const CONTROL_COPY: Readonly<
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
    touch: { badge: "♪ Flute", instruction: "Tap the Flute button to play cozy animal songs!" },
  },
  dash: {
    keyboard: { badge: "Shift", instruction: "Hold Shift to dash breezily across the valley!" },
    gamepad: { badge: "B / RT", instruction: "Hold B or RT to dash breezily across the valley!" },
    touch: { badge: "» Dash", instruction: "Tap the » Dash button to toggle breezy running!" },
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
    touch: { badge: "✓ Planters", instruction: "Tap ✓ at Clubhouse planters to grow & craft!" },
  },
  "encore-shrine": {
    keyboard: { badge: "Z", instruction: "Visit the Sanctuary Shrine and press Z for rematches!" },
    gamepad: { badge: "A", instruction: "Visit the Sanctuary Shrine and press A for rematches!" },
    touch: { badge: "✓ Shrine", instruction: "Visit the Sanctuary Shrine and tap ✓ to rematch!" },
  },
};

export function isDiscoveryId(value: unknown): value is DiscoveryId {
  return typeof value === "string" && DISCOVERY_ID_SET.has(value);
}

/** Parses persisted seen discovery IDs safely, rejecting invalid or duplicate items. */
export function parseSeenDiscoveries(raw: string | null): DiscoveryId[] {
  if (raw === null || raw.trim().length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<DiscoveryId>();
  for (const item of parsed) {
    if (isDiscoveryId(item)) seen.add(item);
  }
  return DISCOVERY_IDS.filter((id) => seen.has(id));
}

/** Serializes seen discovery IDs in deterministic catalog order. */
export function serializeSeenDiscoveries(seen: ReadonlySet<DiscoveryId>): string {
  return JSON.stringify(DISCOVERY_IDS.filter((id) => seen.has(id)));
}

function resolveMode(ctx: DiscoveryInputContext): DiscoveryInputMode {
  return ctx.touchActive ? "touch" : ctx.inputMode === "gamepad" ? "gamepad" : "keyboard";
}

/** Resolves adaptive Keyboard / Gamepad / iOS Touch control copy for a discovery card. */
export function resolveDiscoveryControl(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
): DiscoveryControlCopy {
  const mode = resolveMode(ctx);
  const pair = CONTROL_COPY[id][mode];
  const dismissHint =
    mode === "touch"
      ? "Tap Got it! or outside the card to continue"
      : mode === "gamepad"
        ? "Press A or B to continue"
        : "Press Z, Enter, or Esc to continue";
  return {
    mode,
    badge: pair.badge,
    instruction: pair.instruction,
    dismissLabel: "Got it!",
    dismissHint,
  };
}

/**
 * Resolves the 3-step interactive walkthrough for the 3 major explorer tools
 * (`lantern`, `lasso`, `flute`), adapted cleanly to Keyboard / Gamepad / Touch.
 * Returns an empty array for single-step discoveries.
 */
export function resolveDiscoverySteps(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
): readonly DiscoveryStep[] {
  const mode = resolveMode(ctx);
  if (id === "lantern") {
    const badge = CONTROL_COPY.lantern[mode].badge;
    const toggle =
      mode === "touch" ? "Tap the Lantern button" : mode === "gamepad" ? "Press X" : "Press L";
    const confirm = mode === "touch" ? "✓" : mode === "gamepad" ? "A" : "Z";
    const guide = mode === "touch" ? "Guide" : mode === "gamepad" ? "View" : "I";
    const battleBadge = mode === "touch" ? badge : `${badge} / ${guide}`;
    return [
      {
        badge,
        heading: "UV Light & Hidden Clues",
        body:
          `${toggle} to toggle the blacklight on or off in the overworld, reveal glowing trail ` +
          `marks, invisible-ink clues, and Star Gems (inspect them with ${confirm}), and enter ` +
          `dark areas like Crystal Cavern.`,
      },
      {
        badge,
        heading: "Puzzles & Crystal Beams",
        body:
          "Keep the lantern lit near invisible stepping stones to cross gaps safely. Stand near " +
          "crystal emitters while lit to power prism beams through rotatable mirrors into " +
          "receivers.",
      },
      {
        badge: battleBadge,
        heading: "Battle & First-Strikes",
        body:
          `Carrying the lantern reveals critter feelings in the Field Guide (${guide}). Flick it ` +
          "on near a wild chaos critter in the overworld for a Lantern First-Strike (+10 calm, " +
          "Distracted, and feelings revealed right away).",
      },
    ];
  }
  if (id === "lasso") {
    const badge = CONTROL_COPY.lasso[mode].badge;
    const toss =
      mode === "touch" ? "tap the Lasso button" : mode === "gamepad" ? "press LB" : "press R";
    return [
      {
        badge,
        heading: "Swing & Grab",
        body:
          `Face a target and ${toss} to toss the rainbow arc: swing across gaps on grapple ` +
          "posts (your party rides along) and pull down stuck items like kites, bottles, " +
          "scarves, and rope bridges.",
      },
      {
        badge,
        heading: "Puzzles & Switches",
        body:
          "Pull distant levers and posts, rotate crystal prism mirrors 90° clockwise, or yank " +
          "lassoable crates, rocks, and snowballs toward Fae.",
      },
      {
        badge,
        heading: "Battle & First-Strikes",
        body:
          "Once per battle on Fae's turn (free, without spending her turn!), pop a mini-boss's " +
          "wind-up bubble (+15 calm) or land a Steady Snag (+15 calm, +4 coins, blocks next " +
          "burst from upgrading to Big). Toss at a wild critter in the overworld for a Lasso " +
          "First-Strike (+15 calm and Tangled).",
      },
    ];
  }
  if (id === "flute") {
    const badge = CONTROL_COPY.flute[mode].badge;
    const play =
      mode === "touch"
        ? "Tap the ♪ Flute button"
        : mode === "gamepad"
          ? "Press RB"
          : "Press F";
    return [
      {
        badge,
        heading: "Call Flute Friends",
        body:
          "Talk to a calm Pond Pup, Acorn Squirrel, or Ribbon Bunny after getting the flute, " +
          `then pet them and share a snack to befriend them. ${play} anytime in the overworld ` +
          "to call them along to fetch hidden treasures.",
      },
      {
        badge,
        heading: "Harmony Flute Wheel",
        body:
          `${play} near a resonance bell or shrine (Whispering Woods, Island seashells, or the ` +
          "Misty Path seal) to open the 4-note Flute Wheel and match melodies with Up (Red), " +
          "Right (Yellow), Down (Green), and Left (Blue).",
      },
      {
        badge,
        heading: "Battle & First-Strikes",
        body:
          "Once per battle on Fae's turn (free!), summon all befriended animals together " +
          "(Pup: +25 calm; Squirrel: +1 leaf & softens next hit; Bunny: +15 calm & +1 Together! " +
          `star). ${play} near a wild critter in the overworld for a Flute First-Strike ` +
          "(+25 calm & Sleepy, or instant calm for old friends).",
      },
    ];
  }
  return [];
}

function resolveWalkthroughHint(
  mode: DiscoveryInputMode,
  stepIndex: number,
  totalSteps: number,
): string {
  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= totalSteps - 1;
  if (mode === "touch") {
    return isLast
      ? "Tap Got it! to continue · Tap Back to review"
      : "Tap Next → or dots to browse · Tap outside to close";
  }
  if (mode === "gamepad") {
    if (isLast) return "Press A or B to continue · ← for Back";
    return isFirst
      ? "Press A or → for Next · B to close"
      : "Press A or → for Next · ← for Back · B to close";
  }
  if (isLast) return "Press Enter or Esc to continue · ← for Back";
  return isFirst
    ? "Press Enter or → for Next · Esc to close"
    : "Press Enter or → for Next · ← for Back · Esc to close";
}

/** Builds a complete presentation view-model for a single-step or multi-step Discovery Card. */
export function buildDiscoveryCardView(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
  stepIndex = 0,
): DiscoveryCardView {
  const entry = DISCOVERY_CATALOG[id];
  const control = resolveDiscoveryControl(id, ctx);
  const steps = resolveDiscoverySteps(id, ctx);
  let step: DiscoveryCardStepView | null = null;
  let dismissLabel = control.dismissLabel;
  let dismissHint = control.dismissHint;
  let showBack = false;

  if (steps.length > 1) {
    const clamped = Math.max(0, Math.min(steps.length - 1, Math.trunc(stepIndex)));
    const active = steps[clamped];
    if (active !== undefined) {
      step = {
        index: clamped,
        total: steps.length,
        badge: active.badge,
        heading: active.heading,
        body: active.body,
        counter: `${clamped + 1} / ${steps.length}`,
        headings: steps.map((item) => item.heading),
      };
      showBack = clamped > 0;
      dismissLabel = clamped < steps.length - 1 ? "Next →" : "Got it!";
      dismissHint = resolveWalkthroughHint(control.mode, clamped, steps.length);
    }
  }

  return {
    open: true,
    id: entry.icon,
    title: entry.title,
    subtitle: entry.subtitle,
    description: entry.description,
    accent: entry.accent,
    tint: entry.tint,
    inputMode: control.mode,
    controlBadge: control.badge,
    controlInstruction: control.instruction,
    dismissLabel,
    dismissHint,
    step,
    showBack,
  };
}

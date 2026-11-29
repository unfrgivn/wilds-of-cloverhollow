export type DiscoveryInputMode = "keyboard" | "gamepad" | "touch";

export type DiscoveryInputContext = {
  inputMode: "keyboard" | "gamepad";
  touchActive: boolean;
};

export type DiscoveryStep = {
  badge: string;
  heading: string;
  body: string;
};

export function resolveDiscoveryMode(ctx: DiscoveryInputContext): DiscoveryInputMode {
  return ctx.touchActive ? "touch" : ctx.inputMode === "gamepad" ? "gamepad" : "keyboard";
}

const TOOL_BADGES: Readonly<
  Record<"lantern" | "lasso" | "flute", Record<DiscoveryInputMode, string>>
> = {
  lantern: { keyboard: "L", gamepad: "X", touch: "✦ Lantern" },
  lasso: { keyboard: "R", gamepad: "LB", touch: "◎ Lasso" },
  flute: { keyboard: "F", gamepad: "RB", touch: "Flute" },
};

/**
 * Resolves the 3-step interactive walkthrough for the 3 major explorer tools
 * (`lantern`, `lasso`, `flute`), adapted cleanly to Keyboard / Gamepad / Touch.
 * Returns an empty array for single-step discoveries.
 */
export function resolveDiscoverySteps(
  id: string,
  ctx: DiscoveryInputContext,
): readonly DiscoveryStep[] {
  const mode = resolveDiscoveryMode(ctx);
  if (id === "lantern") {
    const badge = TOOL_BADGES.lantern[mode];
    const toggle =
      mode === "touch" ? "Tap the Lantern button" : mode === "gamepad" ? "Press X" : "Press L";
    const inspect =
      mode === "touch"
        ? "tap glowing marks directly"
        : mode === "gamepad"
          ? "inspect them with A"
          : "inspect them with Z";
    const guide = mode === "touch" ? "Guide" : mode === "gamepad" ? "View" : "I";
    const battleBadge = mode === "touch" ? badge : `${badge} / ${guide}`;
    return [
      {
        badge,
        heading: "UV Light & Hidden Clues",
        body:
          `${toggle} to toggle the blacklight on or off in the overworld, reveal glowing trail ` +
          `marks, invisible-ink clues, and Star Gems (${inspect}), and enter ` +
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
    const badge = TOOL_BADGES.lasso[mode];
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
    const badge = TOOL_BADGES.flute[mode];
    const play =
      mode === "touch"
        ? "Tap the Flute button"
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

export function resolveWalkthroughHint(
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

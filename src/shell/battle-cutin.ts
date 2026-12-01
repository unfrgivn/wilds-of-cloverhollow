import type { Battle, BattleAmbush, FirstStrikeTool } from "../core";

export type BattleCutinKind =
  | "dual-combo" | "harmony-combo" | "tier3-ultimate" | "first-strike" | "ambush" | "revive";

export type BattleCutinCastId = "fae" | "maddie" | "sue" | "jordan";

export type BattleCutinView = {
  id: string; kind: BattleCutinKind; eyebrow: string; title: string; subtitle: string;
  castIds: readonly BattleCutinCastId[];
  expression: "happy" | "determined" | "surprised"; accentHex: string;
};

const FIRST_STRIKE_CUTINS: Readonly<Record<FirstStrikeTool, BattleCutinView>> = {
  lasso: {
    id: "opening:lasso", kind: "first-strike", eyebrow: "➰ FIRST-STRIKE!",
    title: "Rainbow Lasso Snag!", subtitle: "Bonus Calm + Tangled",
    castIds: ["fae"], expression: "determined", accentHex: "#e06da8",
  },
  lantern: {
    id: "opening:lantern", kind: "first-strike", eyebrow: "✦ FIRST-STRIKE!",
    title: "Blacklight Flash!", subtitle: "Auto-Peek + Distracted",
    castIds: ["fae"], expression: "determined", accentHex: "#c99626",
  },
  flute: {
    id: "opening:flute", kind: "first-strike", eyebrow: "♪ FIRST-STRIKE!",
    title: "Harmony Chime!", subtitle: "Bonus Calm + Sparkle",
    castIds: ["fae"], expression: "happy", accentHex: "#7b63c9",
  },
};

const AMBUSH_CUTINS: Readonly<Record<BattleAmbush, BattleCutinView>> = {
  player: {
    id: "opening:sneak", kind: "first-strike", eyebrow: "★ SNEAK-UP!",
    title: "Surprise Hit!", subtitle: "Bonus Opening Calm!",
    castIds: ["fae"], expression: "happy", accentHex: "#5c9148",
  },
  enemy: {
    id: "opening:ambush", kind: "ambush", eyebrow: "! WATCH OUT",
    title: "Critter Ambush!", subtitle: "Critter acts first!",
    castIds: ["fae"], expression: "surprised", accentHex: "#d95b72",
  },
};

const BATTLE_CUTINS: Readonly<Record<string, BattleCutinView>> = {
  "combo:yarn-ball-lullaby": {
    id: "combo:yarn-ball-lullaby", kind: "dual-combo", eyebrow: "★ DUAL COMBO",
    title: "Yarn-Ball Lullaby!", subtitle: "Fae & Maddie",
    castIds: ["fae", "maddie"], expression: "happy", accentHex: "#e69a5c",
  },
  "combo:bubblegum-lasso-spin": {
    id: "combo:bubblegum-lasso-spin", kind: "dual-combo", eyebrow: "★ DUAL COMBO",
    title: "Bubblegum Lasso Spin!", subtitle: "Fae & Sue",
    castIds: ["fae", "sue"], expression: "happy", accentHex: "#e06da8",
  },
  "combo:rainbow-splash-juggle": {
    id: "combo:rainbow-splash-juggle", kind: "dual-combo", eyebrow: "★ DUAL COMBO",
    title: "Rainbow Splash-Juggle!", subtitle: "Sue & Jordan",
    castIds: ["sue", "jordan"], expression: "happy", accentHex: "#4fb8b0",
  },
  "combo:cloverhollow-harmony": {
    id: "combo:cloverhollow-harmony", kind: "harmony-combo", eyebrow: "✦ QUAD HARMONY",
    title: "Cloverhollow Harmony!", subtitle: "Fae · Maddie · Sue · Jordan",
    castIds: ["fae", "maddie", "sue", "jordan"], expression: "happy", accentHex: "#d9a22b",
  },
  "skill:prism-lullaby": {
    id: "skill:prism-lullaby", kind: "tier3-ultimate", eyebrow: "★ TIER-3 ULTIMATE",
    title: "Prism Lullaby!", subtitle: "Fae's Signature Spell",
    castIds: ["fae"], expression: "determined", accentHex: "#c99626",
  },
  "skill:sunbeam-nap": {
    id: "skill:sunbeam-nap", kind: "tier3-ultimate", eyebrow: "★ TIER-3 ULTIMATE",
    title: "Sunbeam Nap!", subtitle: "Maddie's Signature Move",
    castIds: ["maddie"], expression: "happy", accentHex: "#e39c36",
  },
  "skill:bubble-reef-chorus": {
    id: "skill:bubble-reef-chorus", kind: "tier3-ultimate", eyebrow: "★ TIER-3 ULTIMATE",
    title: "Bubble Reef Chorus!", subtitle: "Sue's Signature Spell",
    castIds: ["sue"], expression: "determined", accentHex: "#3ca8c4",
  },
  "skill:trailblazer-campfire": {
    id: "skill:trailblazer-campfire", kind: "tier3-ultimate", eyebrow: "★ TIER-3 ULTIMATE",
    title: "Trailblazer Campfire!", subtitle: "Jordan's Signature Move",
    castIds: ["jordan"], expression: "determined", accentHex: "#d97836",
  },
};

const REVIVE_TEA_RE = /Clover Wake-Up Tea/i;
const LASSO_ASSIST_RE = /\blasso\b/i;
const LASSO_POP_RE = /pop|bubble/i;
const FLUTE_ASSIST_RE = /\bflute\b/i;

/** Ticks a mid-battle Explorer Tool Assist portrait cut-in ribbon stays visible (`0..47`). */
export const TOOL_ASSIST_CUTIN_TICKS = 48;

const REVIVE_CUTIN: BattleCutinView = {
  id: "revive:wake-up-tea", kind: "revive", eyebrow: "☕ WAKE-UP REVIVAL!",
  title: "Clover Wake-Up Tea!", subtitle: "Back in the fight!",
  castIds: ["fae"], expression: "happy", accentHex: "#4f9e66",
};

/** Pure projector for Fae's Rainbow Lasso Snag (R) & Harmony Flute Chorus (F) tool assists. */
export function projectToolAssistCutin(battle: Battle): BattleCutinView | null {
  if (battle.phase !== "command" || battle.phaseTicks < 0 ||
      battle.phaseTicks >= TOOL_ASSIST_CUTIN_TICKS) return null;
  if (battle.lassoUsed === true && LASSO_ASSIST_RE.test(battle.message)) {
    const subtitle = LASSO_POP_RE.test(battle.message) ? "Bubble popped!"
      : battle.lassoSteady === true ? "Steady Snag · +4 Coins!" : "Bonus Calm!";
    return {
      id: `assist:lasso:${subtitle}`, kind: "first-strike", eyebrow: "➰ RAINBOW LASSO",
      title: "Rainbow Lasso Snag!", subtitle, castIds: ["fae"], expression: "determined",
      accentHex: "#e06da8",
    };
  }
  if ((battle.fluteUsed === true || (battle.fluteUses ?? 0) > 0) &&
      FLUTE_ASSIST_RE.test(battle.message)) {
    const subtitle = battle.foes !== undefined && battle.foes.length > 1
      ? "Chorus calms every foe!" : "Friends join the melody!";
    return {
      id: `assist:flute:${subtitle}`, kind: "first-strike", eyebrow: "♪ HARMONY FLUTE",
      title: "Harmony Flute Chorus!", subtitle, castIds: ["fae"], expression: "happy",
      accentHex: "#64b5a6",
    };
  }
  return null;
}

const TOGETHER_CAST_ORDER: readonly BattleCutinCastId[] = ["fae", "maddie", "sue", "jordan"];
const CAST_NAMES: Readonly<Record<BattleCutinCastId, string>> = {
  fae: "Fae", maddie: "Maddie", sue: "Sue", jordan: "Jordan",
};

/** Canonical active cast IDs for Together! cut-in (always starts with Fae; §1.2 Milo-free). */
export function togetherCutinCastIds(partyIds?: readonly string[]): readonly BattleCutinCastId[] {
  const joined = new Set(partyIds ?? []);
  return TOGETHER_CAST_ORDER.filter((id) => id === "fae" || joined.has(id));
}

/** Builds the radiant golden-rainbow Together! 3-Star Friendship Finisher cut-in ribbon. */
export function buildTogetherCutin(partyIds?: readonly string[]): BattleCutinView {
  const castIds = togetherCutinCastIds(partyIds);
  const names = castIds.map((id) => CAST_NAMES[id]);
  const subtitle = castIds.length === 1
    ? "Fae's Starlight Burst!"
    : castIds.length === 2 ? `${names[0] ?? "Fae"} & ${names[1] ?? "Maddie"}` : names.join(" · ");
  return {
    id: `together:${castIds.join("-")}`, kind: "harmony-combo", eyebrow: "★ FRIENDSHIP FINISHER",
    title: "Together!", subtitle, castIds, expression: "happy", accentHex: "#d9a22b",
  };
}

/**
 * Pure zero-DOM projector mapping opening First-Strikes / Sneak-Up / Ambush intros,
 * mid-battle Tool Assists, Wake-Up Tea revivals, Together! Finishers, Combos & Ultimates.
 */
export function projectBattleCutin(
  battle: Battle | null, partyIds?: readonly string[],
): BattleCutinView | null {
  if (battle === null) return null;
  if (battle.phase === "intro") {
    if (battle.firstStrike !== undefined) return FIRST_STRIKE_CUTINS[battle.firstStrike];
    if (battle.ambush !== undefined) return AMBUSH_CUTINS[battle.ambush];
    return null;
  }
  if (battle.phase === "result" && REVIVE_TEA_RE.test(battle.message)) return REVIVE_CUTIN;
  const assistCutin = projectToolAssistCutin(battle);
  if (assistCutin !== null) return assistCutin;
  if (battle.command === null) return null;
  if (battle.phase !== "check" && battle.phase !== "result") return null;
  if (battle.phase === "check" && battle.check?.side === "critter") return null;
  if (battle.command === "together") return buildTogetherCutin(partyIds);
  return BATTLE_CUTINS[battle.command] ?? null;
}

import type { Battle } from "../core";

export type BattleCutinKind = "dual-combo" | "harmony-combo" | "tier3-ultimate";

export type BattleCutinCastId = "fae" | "maddie" | "sue" | "jordan";

export type BattleCutinView = {
  id: string;
  kind: BattleCutinKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  castIds: readonly BattleCutinCastId[];
  expression: "happy" | "determined";
  accentHex: string;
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

/**
 * Pure zero-DOM projector mapping active Friendship Synergy Combos & Lv 9-12
 * Tier-3 Signature Ultimates to their painted watercolor cut-in callout ribbon.
 */
export function projectBattleCutin(battle: Battle | null): BattleCutinView | null {
  if (battle === null || battle.command === null) return null;
  if (battle.phase !== "check" && battle.phase !== "result") return null;
  if (battle.phase === "check" && battle.check?.side === "critter") return null;
  return BATTLE_CUTINS[battle.command] ?? null;
}

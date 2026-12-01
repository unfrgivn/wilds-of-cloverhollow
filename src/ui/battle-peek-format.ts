import type { CheckSpec, GradeOdds } from "../core";
import type { HudInputMode } from "./hud-hints";

export type CheckKind = CheckSpec["kind"];

export type BattlePeekData = {
  critterId: string;
  name: string;
  level: number;
  landName: string;
  familiarity: "old-friend" | "befriended" | "first-meeting";
  familiarityLabel: string;
  calmedCount: number;
  checkLabel: string;
  favouriteTreats: readonly string[];
  knownFeelings: readonly string[] | null;
  tip: string;
  intentNote?: string | null;
  statusNote?: string | null;
  oddsNote?: string | null;
  weatherNote?: string | null;
  pinsNote?: string | null;
  blessingsNote?: string | null;
  encoreNote?: string | null;
  phase2Note?: string | null;
  formationPager?: { index: number; total: number } | null;
};

export type BattlePeekStatus = {
  label: string;
  turns: number;
  description: string;
};

/** Formats active critter battle statuses into a concise Field Guide summary line. */
export function formatPeekStatusNote(
  statuses?: readonly BattlePeekStatus[],
): string | null {
  if (statuses === undefined || statuses.length === 0) return null;
  return statuses
    .map((item) => `${item.label} (${item.turns}t): ${item.description}`)
    .join(" · ");
}

/** Formats live seeded-RNG attack & burst-defense odds for the Field Guide Peek card. */
export function formatPeekOddsNote(attack: GradeOdds, defense: GradeOdds): string {
  const great = Math.round(attack.great * 100);
  const miss = Math.round(attack.miss * 100);
  const dodge = Math.round(defense.great * 100);
  return `Great ${great}% · Miss ${miss}% · Dodge ${dodge}%`;
}

/**
 * Steps the active target index in a multi-foe formation by `delta` (`-1` or `1`),
 * wrapping around and skipping already-soothed critters. Returns `null` when fewer
 * than two un-soothed foes remain.
 */
export function stepMultiFoeTargetIndex(
  foes: readonly { soothed: boolean }[] | undefined,
  currentIndex: number,
  delta: -1 | 1,
): number | null {
  if (foes === undefined || foes.length <= 1) return null;
  let activeCount = 0;
  for (const foe of foes) {
    if (!foe.soothed) activeCount += 1;
  }
  if (activeCount < 2) return null;
  const total = foes.length;
  const origin = ((Math.trunc(currentIndex) % total) + total) % total;
  for (let step = 1; step < total; step += 1) {
    const candidate = (((origin + delta * step) % total) + total) % total;
    if (foes[candidate]?.soothed === false && candidate !== origin) {
      return candidate;
    }
  }
  return null;
}

export type BattlePeekOptions = {
  inputMode?: HudInputMode;
  intentLabel?: string | null;
  intentDetail?: string | null;
  phase2Title?: string | null;
  phase2Rhythm?: string | null;
  critterStatuses?: readonly BattlePeekStatus[];
  gentleTiming?: boolean;
  weatherNote?: string | null;
  pinsNote?: string | null;
  blessingsNote?: string | null;
  encoreNote?: string | null;
};

/** Exhaustive human-readable mechanic label for every battle check kind. */
export function checkMechanicLabel(kind: CheckKind): string {
  switch (kind) {
    case "ring":
      return "Timing Ring";
    case "charge":
      return "Hold & Release";
    case "chain":
      return "Rhythm Chain";
    case "catch":
      return "Toy Catch";
    case "lean":
      return "Wind-Gust Lean";
    case "trace":
      return "Shape Trace";
    case "peekaboo":
      return "Peekaboo Freeze";
    case "echo":
      return "Musical Echo Chimes";
    case "which-one":
      return "3-Cup Shuffle";
    case "whack":
      return "Pop-Up Ticket Whack";
    case "spin-snag":
      return "Lasso Spin & Snag";
  }
}

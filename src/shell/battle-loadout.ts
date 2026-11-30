import { badgeById, type State, type World } from "../core";
import { evaluateKeepsakeBlessings, type KeepsakeBlessingEntry } from "../core/blessings";
import type { CozyWeatherKind, CozyWeatherMode } from "../core/weather";
import { battleWeatherResonance } from "../core/weather-effects";

export type BattleLoadoutPin = {
  id: string; name: string; icon: string; color: string; summary: string; badge?: string;
};
export type BattleWeatherPillView = {
  kind: Exclude<CozyWeatherKind, "clear">; label: string; bonus: number;
  feelingsLabel: string; summary: string;
};
export const BATTLE_PIN_ICONS: Readonly<Record<string, string>> = {
  "steady-star": "★", "lucky-clover": "🍀", "swift-sneakers": "👟", "cozy-apron": "🍪",
  "bubble-charm": "🫧", "feelings-glasses": "👓", "counter-bell": "🔔", "sparkle-magnet": "🪙",
  "buddy-beat": "♫", "treat-saver": "🎁", "lasso-loop": "➰", "lullaby-bell": "🌙",
  "encore-ribbon": "🎀", "friendship-ribbon": "♥",
};
const FALLBACK_PIN_ICON = "✦";
/** Projects Fae's deduplicated equipped Charm Pins into lightweight HUD/Peek badges. */
export function projectBattlePins(
  world: Pick<World, "badges">, state: Pick<State, "equippedBadges">, greatStreak = 0,
): readonly BattleLoadoutPin[] {
  const raw = state.equippedBadges;
  if (raw === undefined || raw.length === 0) return [];
  const seen = new Set<string>();
  const pins: BattleLoadoutPin[] = [];
  for (const id of raw) {
    if (seen.has(id)) continue;
    seen.add(id);
    const badge = badgeById(world, id);
    if (badge === undefined) continue;
    const streakBadge = badge.id === "encore-ribbon" && greatStreak > 0
      ? `★ ${greatStreak}/2` : undefined;
    pins.push({
      id: badge.id, name: badge.name, icon: BATTLE_PIN_ICONS[badge.id] ?? FALLBACK_PIN_ICON,
      color: badge.accent, summary: badge.summary,
      ...(streakBadge === undefined ? {} : { badge: streakBadge }),
    });
  }
  return pins;
}
/** Formats equipped Battle Charm Pins into a single concise Field Guide Peek line. */
export function formatPeekPinsSummary(pins: readonly BattleLoadoutPin[]): string | null {
  return pins.length === 0 ? null : pins.map((pin) => `${pin.icon} ${pin.name}`).join(" · ");
}
/** Projects Fae's active battle-impacting Keepsake Dream Blessings for Field Guide Peek. */
export function projectBattleBlessings(
  world: Pick<World, "storyVariable">, state: Pick<State, "ink" | "stickers">,
): readonly KeepsakeBlessingEntry[] {
  return evaluateKeepsakeBlessings(world, state).blessings.filter(
    (entry) => entry.active && (entry.category === "battle" || entry.id === "shell-shard"),
  );
}
/** Formats active battle Dream Blessings into a concise Field Guide Peek line, or null. */
export function formatPeekBlessingsSummary(
  blessings: readonly Pick<KeepsakeBlessingEntry, "title" | "effectNote">[],
): string | null {
  return blessings.length === 0 ? null : blessings.map((b) => `✦ ${b.title}`).join(" · ");
}
/** Projects active outdoor battle sky resonance into a compact tactical pill, or null. */
export function projectBattleWeather(
  areaId: string, tick: number, mode: CozyWeatherMode,
): BattleWeatherPillView | null {
  const res = battleWeatherResonance(areaId, tick, mode);
  if (!res.active || res.kind === "clear" || res.resonantFeelings.length === 0) return null;
  const bonus = res.feelingBonus > 0 ? res.feelingBonus
    : battleWeatherResonance(areaId, tick, mode, res.resonantFeelings[0]).feelingBonus;
  const feelingsLabel = res.resonantFeelings
    .map((f) => `${f.slice(0, 1).toUpperCase()}${f.slice(1)}`).join("/");
  return {
    kind: res.kind, label: res.label, bonus, feelingsLabel, summary: `+${bonus} ${feelingsLabel}`,
  };
}

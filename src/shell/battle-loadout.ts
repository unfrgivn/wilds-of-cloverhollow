import { badgeById, type Battle, type State, type World } from "../core";
import { evaluateKeepsakeBlessings, type KeepsakeBlessingEntry } from "../core/blessings";
import { normalizeEncoreModifiers, type EncoreModifierId } from "../core/encore-view";
import type { CozyWeatherKind, CozyWeatherMode } from "../core/weather";
import { battleWeatherResonance } from "../core/weather-effects";

export type BattleLoadoutPin = {
  id: string; name: string; icon: string; color: string; summary: string; badge?: string;
};
export type BattleWeatherPillView = {
  kind: Exclude<CozyWeatherKind, "clear">; label: string; bonus: number;
  feelingsLabel: string; summary: string;
};
export type BattleEncoreChipView = {
  id: EncoreModifierId; icon: string; label: string; shortLabel: string; detail: string;
};
export type BattleEncorePillView = {
  stars: 0 | 1 | 2 | 3; starPips: string; modifiers: readonly BattleEncoreChipView[];
  bonusCoins: number; trophyAtStake: boolean; ariaLabel: string;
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
/** Formats active outdoor battle sky resonance into a concise Field Guide Peek line, or null. */
export function formatPeekWeatherSummary(weather: BattleWeatherPillView | null): string | null {
  return weather === null ? null : `${weather.label} · ${weather.summary} Calm resonance`;
}
const ENCORE_MODIFIER_CHIPS: Readonly<Record<EncoreModifierId, BattleEncoreChipView>> = {
  "brisk-breeze": {
    id: "brisk-breeze", icon: "⚡", label: "Brisk Breeze", shortLabel: "Brisk",
    detail: "Tougher Great & dodge odds for lively calm-downs (stays cozy with Gentle Timing).",
  },
  "windup-surge": {
    id: "windup-surge", icon: "✦", label: "Wind-Up Surge", shortLabel: "Surge",
    detail: "Bosses puff up with wind-up bubbles earlier and faster each rematch.",
  },
  "pure-heart": {
    id: "pure-heart", icon: "♥", label: "Pure Heart", shortLabel: "Pure Heart",
    detail: "No snacks allowed, with +10 bonus calm whenever you match a feeling!",
  },
};
function clampStars(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  return 3;
}
/** Projects active Dream Encore Star-Challenge details into a compact battle HUD pill, or null. */
export function projectBattleEncorePill(
  battle: Pick<Battle, "phase" | "encore"> | null | undefined,
  ownedTrophies?: readonly string[],
): BattleEncorePillView | null {
  if (battle === null || battle === undefined || battle.encore === undefined) return null;
  if (battle.phase === "reward") return null;
  const orderedIds = normalizeEncoreModifiers(battle.encore.modifiers);
  const stars = clampStars(orderedIds.length);
  const starPips =
    stars === 0 ? "✦ Practice" : `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;
  const modifiers = orderedIds.map((id) => ENCORE_MODIFIER_CHIPS[id]);
  const bonusCoins = Math.max(0, battle.encore.bonusCoins);
  const owned = ownedTrophies ?? [];
  const trophyAtStake = modifiers.length > 0 && !owned.includes(battle.encore.trophyId);
  const parts: string[] = [
    stars === 0 ? "Dream Encore Practice" : `Dream Encore ${stars}-Star Challenge`,
  ];
  if (modifiers.length > 0) parts.push(modifiers.map((m) => m.label).join(", "));
  if (bonusCoins > 0) parts.push(`+${bonusCoins} bonus coins`);
  if (trophyAtStake) parts.push("Clubhouse Trophy at stake");
  return { stars, starPips, modifiers, bonusCoins, trophyAtStake, ariaLabel: parts.join(" · ") };
}
/** Formats active Dream Encore Star Challenges into a single Field Guide Peek line, or null. */
export function formatPeekEncoreSummary(pill: BattleEncorePillView | null): string | null {
  if (pill === null) return null;
  const parts: string[] = [pill.starPips, ...pill.modifiers.map((m) => m.label)];
  if (pill.bonusCoins > 0) parts.push(`+${pill.bonusCoins} Coins`);
  if (pill.trophyAtStake) parts.push("🏆 New Trophy");
  return parts.join(" · ");
}

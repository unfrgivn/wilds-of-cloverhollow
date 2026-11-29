import { badgeById, type State, type World } from "../core";

export type BattleLoadoutPin = {
  id: string;
  name: string;
  icon: string;
  color: string;
  summary: string;
};

export const BATTLE_PIN_ICONS: Readonly<Record<string, string>> = {
  "steady-star": "★",
  "lucky-clover": "🍀",
  "swift-sneakers": "👟",
  "cozy-apron": "🍪",
  "bubble-charm": "🫧",
  "feelings-glasses": "👓",
  "counter-bell": "🔔",
  "sparkle-magnet": "🪙",
  "buddy-beat": "♫",
  "treat-saver": "🎁",
  "lasso-loop": "➰",
  "lullaby-bell": "🌙",
  "encore-ribbon": "🎀",
  "friendship-ribbon": "♥",
};

const FALLBACK_PIN_ICON = "✦";

/**
 * Projects Fae's deduplicated equipped Charm Pins into lightweight HUD/Peek badges.
 * Pure, zero-DOM, and skips unknown badge IDs cleanly.
 */
export function projectBattlePins(
  world: Pick<World, "badges">,
  state: Pick<State, "equippedBadges">,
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
    pins.push({
      id: badge.id,
      name: badge.name,
      icon: BATTLE_PIN_ICONS[badge.id] ?? FALLBACK_PIN_ICON,
      color: badge.accent,
      summary: badge.summary,
    });
  }
  return pins;
}

/** Formats equipped Battle Charm Pins into a single concise Field Guide Peek line. */
export function formatPeekPinsSummary(pins: readonly BattleLoadoutPin[]): string | null {
  if (pins.length === 0) return null;
  return pins.map((pin) => `${pin.icon} ${pin.name}`).join(" · ");
}

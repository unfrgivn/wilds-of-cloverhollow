import type { Battle, State, WindUp, World } from "./types";
import {
  hasEncoreModifier,
  normalizeEncoreModifiers,
  type BattleEncore,
  type EncoreBossProgress,
  type EncoreBossSpec,
  type EncoreContent,
  type EncoreModifierId,
  type EncoreRecord,
} from "./encore-types";

export function computeEncoreCoins(
  content: Pick<EncoreContent, "baseCoins" | "coinsPerStar">,
  modifiers: readonly EncoreModifierId[],
): number {
  const normalized = normalizeEncoreModifiers(modifiers);
  return content.baseCoins + content.coinsPerStar * normalized.length;
}

export function encoreFeelingBonus(
  world: Pick<World, "battle" | "encore">,
  battle: Pick<Battle, "encore"> | null | undefined,
): number {
  const extra = hasEncoreModifier(battle, "pure-heart")
    ? (world.encore?.pureHeartFeelingBonus ?? 10)
    : 0;
  return world.battle.feelingBonus + extra;
}

/**
 * Applies Wind-Up Surge to a boss's wind-up schedule: bubbles begin on turn 1
 * and recur more often with up to 3 simultaneous bubbles.
 */
export function encoreWindUpSpec(
  windUp: WindUp | null,
  modifiers: readonly EncoreModifierId[],
): WindUp | null {
  if (windUp === null) return null;
  if (!modifiers.includes("windup-surge")) return windUp;
  return {
    ...windUp,
    start: 1,
    every: Math.max(2, windUp.every - 1),
    bubbles: Math.min(3, windUp.bubbles + 1),
  };
}

/**
 * Records a completed Encore rematch into the optional `state.encore` ledger,
 * awarding the boss's exclusive Clubhouse Encore Trophy when >= 1 Star Challenge
 * modifier is active.
 */
export function recordEncoreVictory(
  current: EncoreRecord | undefined,
  boss: Pick<EncoreBossSpec, "critterId" | "trophyId">,
  modifiers: readonly EncoreModifierId[],
): EncoreRecord {
  const normalized = normalizeEncoreModifiers(modifiers);
  const existing = current?.bosses[boss.critterId];
  const mergedModifiers = normalizeEncoreModifiers([
    ...(existing?.modifiersCleared ?? []),
    ...normalized,
  ]);
  const updatedBoss: EncoreBossProgress = {
    clears: Math.min(999, (existing?.clears ?? 0) + 1),
    bestStars: Math.max(existing?.bestStars ?? 0, normalized.length),
    modifiersCleared: mergedModifiers,
  };
  const trophySet = new Set<string>(current?.trophies ?? []);
  if (normalized.length > 0) trophySet.add(boss.trophyId);
  const trophies = [...trophySet].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  return {
    bosses: {
      ...(current?.bosses ?? {}),
      [boss.critterId]: updatedBoss,
    },
    trophies,
  };
}

/** Builds celebratory Encore victory text without duplicating story stickers. */
export function formatEncoreRewardLine(
  encore: BattleEncore,
  trophyNew: boolean,
): string {
  const stars = encore.modifiers.length;
  if (trophyNew) {
    return `Encore Victory! Won ${encore.trophyName} & +${encore.bonusCoins} coins!`;
  }
  if (stars > 0) {
    return `${stars}-Star Encore Clear! +${encore.bonusCoins} coins!`;
  }
  return `Cozy Encore Clear! +${encore.bonusCoins} coins! Toggle a Star Challenge for a trophy!`;
}

/** Updates a battle's sandboxed Encore Talk Ink state without touching `state.ink`. */
export function withEncoreTalkInk(
  battle: Battle,
  ink: string,
): { battle: Battle; preserveStoryInk: boolean } {
  if (battle.encore === undefined) return { battle, preserveStoryInk: false };
  return {
    battle: { ...battle, encore: { ...battle.encore, talkInk: ink } },
    preserveStoryInk: true,
  };
}

/** Builds the Encore reward phase battle state when an Encore boss is soothed. */
export function encoreSoothedBattle(state: State, battle: Battle): Battle | null {
  const encore = battle.encore;
  if (encore === undefined) return null;
  const trophyNew =
    encore.modifiers.length > 0 && !(state.encore?.trophies.includes(encore.trophyId) ?? false);
  const line = formatEncoreRewardLine(encore, trophyNew);
  return {
    ...battle,
    phase: "reward",
    message: line,
    revealed: 0,
    phaseTicks: 0,
    rewardSticker: null,
    encore: { ...encore, wonTrophy: trophyNew },
  };
}

/** Completes an Encore victory non-destructively: bonus coins + Trophy/Star record only. */
export function encoreVictoryState(nextBase: State, state: State, battle: Battle): State | null {
  const encore = battle.encore;
  if (encore === undefined) return null;
  return {
    ...nextBase,
    player: { ...battle.entry },
    coins: Math.min(999, state.coins + encore.bonusCoins),
    encore: recordEncoreVictory(
      state.encore,
      { critterId: encore.bossId, trophyId: encore.trophyId },
      encore.modifiers,
    ),
    battle: null,
  };
}

/** Smooth non-destructive return to Sanctuary Shrine on Encore run or faint. */
export function encoreExitState(nextBase: State, battle: Battle): State | null {
  if (battle.encore === undefined) return null;
  return { ...nextBase, player: { ...battle.entry }, battle: null };
}

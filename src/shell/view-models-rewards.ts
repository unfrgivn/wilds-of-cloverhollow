import {
  encoreBossById,
  type ArcadeView,
  type EncoreModifierId,
  type State,
  type World,
} from "../core";
import type { AtlasImage } from "../ui/atlas";
import type { EncoreVictoryView } from "../ui/encore-victory";
import type { StickerPrizeArt } from "./journal-view-model";

export type RewardStickerView = {
  visible: boolean;
  title: string;
  name: string;
  image: AtlasImage | null;
};

/** Projects battle reward sticker or claw prize onto the shared reward card. */
export function buildRewardStickerView(
  world: Pick<World, "critters">,
  state: Pick<State, "battle">,
  activeBattle: boolean,
  arcadeState: ArcadeView | null,
  art: StickerPrizeArt,
): RewardStickerView {
  const rewardCritter =
    state.battle === null ? undefined : world.critters[state.battle.critterId];
  const battleReward =
    activeBattle && state.battle?.phase === "reward" && state.battle.rewardSticker !== null;
  const arcadePrize = battleReward || arcadeState?.game !== "claw" ? null : arcadeState.prize;
  if (battleReward) {
    return {
      visible: true,
      title: "NEW STICKER!",
      name: rewardCritter?.sticker.name ?? "",
      image:
        rewardCritter === undefined
          ? null
          : art.stickerArt(rewardCritter.id, rewardCritter.sticker.frame),
    };
  }
  if (arcadePrize !== null) {
    return {
      visible: true,
      title: arcadePrize.title,
      name: arcadePrize.name,
      image: art.prizeArt(arcadePrize.frame),
    };
  }
  return { visible: false, title: "", name: "", image: null };
}

const ENCORE_PARTY_CAST_ORDER: readonly ("fae" | "maddie" | "sue" | "jordan")[] = [
  "fae", "maddie", "sue", "jordan",
];
const ENCORE_MODIFIER_FALLBACK: Readonly<Record<EncoreModifierId, string>> = {
  "brisk-breeze": "Brisk Breeze",
  "windup-surge": "Wind-Up Surge",
  "pure-heart": "Pure Heart",
};

function encoreStarCount(count: number): 0 | 1 | 2 | 3 {
  if (count >= 3) return 3;
  if (count === 2) return 2;
  if (count === 1) return 1;
  return 0;
}

/** Projects a Dream Memory Shrine rematch victory (`phase === "reward"`) onto EncoreVictoryView. */
export function buildEncoreVictoryView(
  world: Pick<World, "critters"> & Partial<Pick<World, "encore">>,
  state: Pick<State, "battle" | "party">,
  activeBattle: boolean,
): EncoreVictoryView | null {
  const battle = state.battle;
  const encore = battle?.encore;
  if (!activeBattle || battle?.phase !== "reward" || encore === undefined) return null;
  const spec = encoreBossById(world.encore, encore.bossId);
  const critter = world.critters[encore.bossId];
  const bossName =
    spec?.calmTitle ??
    spec?.title ??
    (encore.bossId === "hooded-kid"
      ? "Ancient Tree Finale"
      : (critter?.sticker.name ?? critter?.name ?? encore.bossId));
  const modifierLabels = encore.modifiers.map((id) =>
    world.encore?.modifiers.find((mod) => mod.id === id)?.name ?? ENCORE_MODIFIER_FALLBACK[id],
  );
  const trophyName = encore.trophyName.length > 0
    ? encore.trophyName
    : (spec?.trophyName ?? null);
  const present = new Set<string>(["fae"]);
  for (const member of state.party) present.add(member.id);
  return {
    bossId: encore.bossId,
    bossName,
    stars: encoreStarCount(encore.modifiers.length),
    modifierLabels,
    bonusCoins: encore.bonusCoins,
    wonTrophy: encore.wonTrophy === true,
    trophyName,
    partyCastIds: ENCORE_PARTY_CAST_ORDER.filter((id) => present.has(id)),
  };
}

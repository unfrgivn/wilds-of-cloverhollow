import { field, nonNegative, record } from "./parsers";
import type { BattleRngConfig } from "../core";

export function parseBattleRng(value: unknown, file: string): BattleRngConfig {
  field(record(value), file, "rng");
  const unit = (source: Record<string, unknown>, key: string, label: string): number => {
    const num = nonNegative(source, key, file, label);
    field(num <= 1, file, label);
    return num;
  };
  const attackRaw = value.attack;
  field(record(attackRaw), file, "rng.attack");
  const attackGreat = unit(attackRaw, "great", "rng.attack.great");
  const attackMiss = unit(attackRaw, "miss", "rng.attack.miss");
  field(attackGreat + attackMiss <= 1, file, "rng.attack");

  const burstRaw = value.burst;
  field(record(burstRaw), file, "rng.burst");
  const baseMiss = unit(burstRaw, "baseMiss", "rng.burst.baseMiss");
  const missPerLevel = unit(burstRaw, "missPerLevel", "rng.burst.missPerLevel");
  const minMiss = unit(burstRaw, "minMiss", "rng.burst.minMiss");
  const baseGreat = unit(burstRaw, "baseGreat", "rng.burst.baseGreat");
  const greatPerLevel = unit(burstRaw, "greatPerLevel", "rng.burst.greatPerLevel");
  const maxGreat = unit(burstRaw, "maxGreat", "rng.burst.maxGreat");
  field(minMiss <= baseMiss, file, "rng.burst.minMiss");
  field(baseGreat <= maxGreat, file, "rng.burst.maxGreat");
  field(baseMiss + baseGreat <= 1, file, "rng.burst");

  const gentleRaw = value.gentleBonus;
  field(record(gentleRaw), file, "rng.gentleBonus");
  const distractedRaw = value.distractedBonus;
  field(record(distractedRaw), file, "rng.distractedBonus");
  const tangledRaw = value.tangledBonus;
  field(record(tangledRaw), file, "rng.tangledBonus");
  const briskRaw = value.encoreBriskPenalty;
  field(record(briskRaw), file, "rng.encoreBriskPenalty");

  return {
    attack: { great: attackGreat, miss: attackMiss },
    burst: { baseMiss, missPerLevel, minMiss, baseGreat, greatPerLevel, maxGreat },
    gentleBonus: {
      great: unit(gentleRaw, "great", "rng.gentleBonus.great"),
      missReduction: unit(gentleRaw, "missReduction", "rng.gentleBonus.missReduction"),
    },
    distractedBonus: {
      great: unit(distractedRaw, "great", "rng.distractedBonus.great"),
      missReduction: unit(distractedRaw, "missReduction", "rng.distractedBonus.missReduction"),
    },
    tangledBonus: {
      enemyMissBonus: unit(tangledRaw, "enemyMissBonus", "rng.tangledBonus.enemyMissBonus"),
      enemyGreatReduction: unit(
        tangledRaw, "enemyGreatReduction", "rng.tangledBonus.enemyGreatReduction",
      ),
    },
    encoreBriskPenalty: {
      greatReduction: unit(briskRaw, "greatReduction", "rng.encoreBriskPenalty.greatReduction"),
      missIncrease: unit(briskRaw, "missIncrease", "rng.encoreBriskPenalty.missIncrease"),
    },
  };
}

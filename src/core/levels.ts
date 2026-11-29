import type { Grade } from "./types";

export type LevelStats = { power: number; magic: number; life: number; guard: number };
export type XpLevelProgress = {
  level: number; xp: number; currentFloor: number; nextThreshold: number | null;
  xpIntoLevel: number; xpSpan: number; xpToNext: number; percent: number; isMaxLevel: boolean;
};
export type MemberVitalCurve = {
  lifeBase: number;
  lifeEvery: number;
  energyBase: number;
  energyEvery: number;
  mpBase: number;
  mpEvery: number;
};
export type VitalCaps = {
  lifeMax: number;
  energyMax: number;
  magicMax: number;
};
export type CritterLevel = {
  level: number;
  calmMax: number;
  burst: number;
  bigBurst: number;
  xp: number;
};
export type LevelContent = {
  thresholds: number[];
  stats: {
    lifeBase: number;
    lifeEvery: number;
    energyBase?: number;
    energyEvery?: number;
    mpBase?: number;
    mpEvery?: number;
    guardEvery: number;
    members?: Record<string, MemberVitalCurve>;
    commands: Record<string, { powerBase: number; powerPerLevel: number;
      magicBase: number; magicPerLevel: number }>;
  };
  critters: Record<string, CritterLevel>;
};

export function levelForXp(table: LevelContent, xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  for (let index = 1; index < table.thresholds.length; index += 1) {
    if ((table.thresholds[index] ?? Number.MAX_SAFE_INTEGER) > safe) break;
    level = index + 1;
  }
  return Math.min(99, level);
}

export function xpProgressForXp(table: LevelContent, xp: number): XpLevelProgress {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = levelForXp(table, safeXp);
  const currentFloor = table.thresholds[level - 1] ?? 0;
  const maxLevel = Math.min(99, table.thresholds.length);
  const nextThreshold = level < maxLevel ? (table.thresholds[level] ?? null) : null;
  if (nextThreshold === null) {
    return {
      level, xp: safeXp, currentFloor, nextThreshold: null,
      xpIntoLevel: Math.max(0, safeXp - currentFloor), xpSpan: 0, xpToNext: 0,
      percent: 100, isMaxLevel: true,
    };
  }
  const xpSpan = Math.max(1, nextThreshold - currentFloor);
  const xpIntoLevel = Math.max(0, Math.min(xpSpan, safeXp - currentFloor));
  const xpToNext = Math.max(0, nextThreshold - safeXp);
  const percent = Math.min(100, Math.round((xpIntoLevel / xpSpan) * 100));
  return {
    level, xp: safeXp, currentFloor, nextThreshold,
    xpIntoLevel, xpSpan, xpToNext, percent, isMaxLevel: false,
  };
}

export function statsForLevel(table: LevelContent, level: number): LevelStats {
  return statsForCommand(table, "soothe", level);
}

export function statsForCommand(table: LevelContent, command: string, level: number): LevelStats {
  const clamped = Math.max(1, Math.min(99, Math.floor(level)));
  const rules = table.stats;
  const commandRules = rules.commands[command] ?? rules.commands.soothe;
  if (commandRules === undefined) throw new Error("levels.json has no soothe command");
  return {
    power: commandRules.powerBase + (clamped - 1) * commandRules.powerPerLevel,
    magic: commandRules.magicBase + Math.floor((clamped - 1) / commandRules.magicPerLevel),
    life: rules.lifeBase + Math.floor((clamped - 1) / rules.lifeEvery),
    guard: Math.floor((clamped - 1) / rules.guardEvery),
  };
}

export function magicPoolForLevel(table: LevelContent, level: number): number {
  const clamped = Math.max(1, Math.min(99, Math.floor(level)));
  const mpBase = table.stats.mpBase ?? 4;
  const mpEvery = Math.max(1, table.stats.mpEvery ?? 2);
  return mpBase + Math.floor((clamped - 1) / mpEvery);
}

export function vitalCapsForMember(
  table: LevelContent,
  memberId: string,
  level: number,
): VitalCaps {
  const clamped = Math.max(1, Math.min(99, Math.floor(level)));
  const curve = table.stats.members?.[memberId];
  const lifeBase = curve?.lifeBase ?? table.stats.lifeBase;
  const lifeEvery = Math.max(1, curve?.lifeEvery ?? table.stats.lifeEvery);
  const energyBase = curve?.energyBase ?? table.stats.energyBase ?? 5;
  const energyEvery = Math.max(1, curve?.energyEvery ?? table.stats.energyEvery ?? 3);
  const mpBase = curve?.mpBase ?? table.stats.mpBase ?? 4;
  const mpEvery = Math.max(1, curve?.mpEvery ?? table.stats.mpEvery ?? 2);
  return {
    lifeMax: lifeBase + Math.floor((clamped - 1) / lifeEvery),
    energyMax: energyBase + Math.floor((clamped - 1) / energyEvery),
    magicMax: mpBase + Math.floor((clamped - 1) / mpEvery),
  };
}

export function calmRecipients(faeXp: number, friendXp: Record<string, number>,
  commandOwner: string | null, amount: number): {
    faeXp: number; friendXp: Record<string, number>;
  } {
  return { faeXp: faeXp + amount,
    friendXp: Object.fromEntries(Object.entries(friendXp).map(([id, xp]) =>
      [id, xp + (id === commandOwner ? amount : 0)])) };
}

export function calmExperience(table: LevelContent, critterId: string, miniBoss = false,
  hoodedKid = false): number {
  const kind = table.critters[critterId];
  if (kind === undefined) return 0;
  return kind.xp * (hoodedKid ? 4 : miniBoss ? 3 : 1);
}

export function burstDamage(table: LevelContent, critterId: string, grade: Grade,
  big: boolean, guard: number): number {
  const kind = table.critters[critterId];
  if (kind === undefined || grade === "great") return 0;
  const raw = grade === "good" ? (big ? kind.bigBurst : kind.burst) - 1
    : big ? kind.bigBurst : kind.burst;
  return Math.max(grade === "miss" ? 1 : 0, raw - guard);
}

export function levelUpDelta(table: LevelContent, previousXp: number, nextXp: number) {
  const before = levelForXp(table, previousXp);
  const after = levelForXp(table, nextXp);
  return { before, after, levels: Math.max(0, after - before),
    beforeStats: statsForLevel(table, before), afterStats: statsForLevel(table, after) };
}

export function levelUpLine(
  name: string,
  _from: number,
  to: number,
  deltas: LevelStats,
  friend = false,
  learnedSkills?: readonly string[],
): string {
  const changes: string[] = [];
  if (deltas.power > 0) changes.push(`Power +${deltas.power}`);
  if (deltas.magic > 0) changes.push(`Magic +${deltas.magic}`);
  if (!friend) {
    if (deltas.life > 0) changes.push(`Life +${deltas.life}`);
    if (deltas.guard > 0) changes.push(`Guard +${deltas.guard}`);
  }
  const base = changes.length === 0
    ? `${name} reached level ${to}!`
    : `${name} reached level ${to}! ${changes.join(", ")}.`;
  if (learnedSkills !== undefined && learnedSkills.length > 0) {
    return `${base} Learned ${learnedSkills.join(", ")}!`;
  }
  return base;
}

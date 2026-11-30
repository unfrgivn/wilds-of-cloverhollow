import type { CarriedTreat } from "../core/journal";
import type { VitalTarget } from "../core/types";
import type { PortraitExpression } from "./portraits";

export type PartyCastId = "fae" | "maddie" | "sue" | "jordan";

export type JournalMemberVitalsView = {
  id: string; name: string; level: number;
  life: number; lifeMax: number; energy: number; energyMax: number; magic: number; magicMax: number;
};

export type JournalVitalsView = {
  life: number; lifeMax: number; energy: number; energyMax: number; magic: number; magicMax: number;
  members: JournalMemberVitalsView[];
  recoverHeal: number; recoverCost: number; recoverAllHeal: number; recoverAllCost: number;
  snackLife: number; snackEnergy: number; snackMagic: number;
};

export type VitalsTriplet = Pick<
  JournalMemberVitalsView,
  "life" | "lifeMax" | "energy" | "energyMax" | "magic" | "magicMax"
>;

export type CampSummaryView = {
  targetLabel: string; pills: VitalsTriplet; targetNeedsVital: boolean;
  recoverDisabled: boolean; recoverLabel: string; recoverDetail: string;
  snackDisabled: boolean; snackLabel: string; snackDetail: string;
};

export const campLeafMarkup =
  '<path d="M2.5 14.5 C4.8 4.2, 12.6 3, 18 4.5 C16.4 11.8, 10.2 16.8, 2.5 14.5 Z" ' +
  'fill="#a2ce8f" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<path d="M3.4 13.8 L15.4 5.8" fill="none" stroke="#47321f" stroke-width="1.4" ' +
  'stroke-linecap="round"/>';

export const campEnergyMarkup =
  '<path d="M11.8 1.6 L4.2 11.2 H9.6 L8.2 18.4 L15.8 8.8 H10.4 Z" ' +
  'fill="#f4b942" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>';

export const campMagicMarkup =
  '<path d="M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z" ' +
  'fill="#7fa4f5" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>';

export function isPartyCastId(id: string): id is PartyCastId {
  return id === "fae" || id === "maddie" || id === "sue" || id === "jordan";
}

/** Maps a party member's live HP to a gentle health-reactive watercolor portrait expression. */
export function campTargetPortraitExpression(life: number, lifeMax: number): PortraitExpression {
  return life < lifeMax ? "worried" : "happy";
}

/** Accessible VoiceOver label for a Journal Camp party target radio pill. */
export function formatCampTargetLabel(member: {
  name: string; life: number; lifeMax: number;
  energy: number; energyMax: number; magic: number; magicMax: number;
}): string {
  const safeLife = Math.max(0, member.life);
  const safeMax = Math.max(1, member.lifeMax);
  if (safeLife <= 0) return `${member.name}, Resting (0 of ${safeMax} HP), needs revival or rest`;
  return safeLife < safeMax
    ? `${member.name}, ${safeLife} of ${safeMax} HP, needs healing`
    : `${member.name}, full health, ${safeLife} of ${safeMax} HP`;
}

export function shareHalf(amount: number): number {
  return amount <= 0 ? 0 : Math.max(1, Math.ceil(amount * 0.5));
}

export function memberNeedsVital(m: VitalsTriplet): boolean {
  return m.life < m.lifeMax || m.energy < m.energyMax || m.magic < m.magicMax;
}

/** Sums live and max HP/EN/MP across all party members for the "All Party" camp summary. */
export function sumPartyVitals(members: readonly JournalMemberVitalsView[]): VitalsTriplet {
  const sum = (pick: (m: JournalMemberVitalsView) => number): number =>
    members.reduce((acc, m) => acc + pick(m), 0);
  return {
    life: sum((m) => m.life), lifeMax: sum((m) => m.lifeMax),
    energy: sum((m) => m.energy), energyMax: sum((m) => m.energyMax),
    magic: sum((m) => m.magic), magicMax: sum((m) => m.magicMax),
  };
}

/** Computes pill totals, Recover/Snack button states, and labels for the active camp target. */
export function computeCampSummary(
  vitals: JournalVitalsView, snacks: number, selectedTarget: VitalTarget, isAll: boolean,
): CampSummaryView {
  const noSnacks = snacks <= 0;
  if (isAll) {
    const anyHurt = vitals.members.some((m) => m.life > 0 && m.life < m.lifeMax);
    const anyResting = vitals.members.some((m) => m.life <= 0);
    const lowMp = vitals.magic < vitals.recoverAllCost;
    const targetNeedsVital = vitals.members.some((m) => m.life > 0 && memberNeedsVital(m));
    const shared = `Shared · +${shareHalf(vitals.snackLife)}/` +
      `+${shareHalf(vitals.snackEnergy)}/+${shareHalf(vitals.snackMagic)}`;
    const idleDetail = anyResting ? "Needs Revive" : "Full";
    return {
      targetLabel: "everyone", pills: sumPartyVitals(vitals.members), targetNeedsVital,
      recoverDisabled: !anyHurt || lowMp, recoverLabel: "Recover All",
      recoverDetail: !anyHurt ? idleDetail : lowMp ? "Low MP"
        : `+${vitals.recoverAllHeal} each · ${vitals.recoverAllCost} MP`,
      snackDisabled: noSnacks || !targetNeedsVital, snackLabel: "Share Snack",
      snackDetail: noSnacks ? "None" : !targetNeedsVital ? idleDetail : shared,
    };
  }
  const picked = vitals.members.find((m) => m.id === selectedTarget) ?? vitals.members[0] ?? {
    id: "fae", name: "Fae", level: 1, life: vitals.life, lifeMax: vitals.lifeMax,
    energy: vitals.energy, energyMax: vitals.energyMax,
    magic: vitals.magic, magicMax: vitals.magicMax,
  };
  const isResting = picked.life <= 0;
  const lifeFull = picked.life >= picked.lifeMax;
  const lowMp = vitals.magic < vitals.recoverCost;
  const targetNeedsVital = !isResting && memberNeedsVital(picked);
  const singleSnack =
    `+${vitals.snackLife} HP · +${vitals.snackEnergy} EN · +${vitals.snackMagic} MP`;
  return {
    targetLabel: picked.name, pills: picked, targetNeedsVital,
    recoverDisabled: isResting || lifeFull || lowMp, recoverLabel: "Recover",
    recoverDetail: isResting ? "Needs Revive"
      : lifeFull ? "Full" : lowMp ? "Low MP" : `+${vitals.recoverHeal} · ${vitals.recoverCost} MP`,
    snackDisabled: isResting || noSnacks || !targetNeedsVital, snackLabel: "Snack",
    snackDetail: isResting ? "Needs Revive"
      : noSnacks ? "None" : !targetNeedsVital ? "Full" : singleSnack,
  };
}

/** Formats accessible label and compact stat detail for a carried Specialty Treat pill. */
export function formatCampTreatPresentation(
  item: CarriedTreat, opts: { treatAll: boolean; targetLabel: string },
): { ariaLabel: string; detailText: string } {
  const lifeGain = opts.treatAll ? shareHalf(item.energy) : item.energy;
  const enGain = opts.treatAll ? shareHalf(item.stamina) : item.stamina;
  const mpGain = opts.treatAll ? shareHalf(item.magic) : item.magic;
  const leafWord = lifeGain === 1 ? "leaf" : "leaves";
  const rev = item.revives === true ? "Revives, " : "";
  const stats = `${rev}+${lifeGain} ${leafWord}, +${enGain} EN, +${mpGain} MP`;
  const ariaLabel = opts.treatAll
    ? `Share ${item.name} with everyone (${stats} each)`
    : `Give ${item.name} to ${opts.targetLabel} (${stats})`;
  const baseDetail = opts.treatAll ? "Shared" : `+${lifeGain}/+${enGain}/+${mpGain}`;
  return { ariaLabel, detailText: item.revives === true ? `Revives · ${baseDetail}` : baseDetail };
}

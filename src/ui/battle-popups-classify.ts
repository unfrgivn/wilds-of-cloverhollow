import type { BattleAmbush, BattlePhase, BattleStatusId, FirstStrikeTool, Grade } from "../core";

export type BattlePopupKind =
  | "normal" | "big" | "fav" | "pop" | "energy" | "magic" | "assist" | "steady" | "peek";

export type BattlePopupSide = "critter" | "fae";

export type BattlePopupSpec = {
  kind: BattlePopupKind;
  text: string;
  side: BattlePopupSide;
};

export type BattlePopupSnapshot = {
  battleKey: string;
  calm: number;
  energy: number;
  magic?: number;
  poppedCount: number;
  message: string;
  tick?: number;
  paused?: boolean;
  fluteUsed?: boolean;
  lassoUsed?: boolean;
  lanternPeek?: boolean;
  togetherActive?: boolean;
  comboActive?: boolean;
  recovered?: boolean;
  burstSoften?: number;
  sparkle?: number;
  bossPhase2?: boolean;
  firstStrike?: FirstStrikeTool | null;
  ambush?: BattleAmbush | null;
  statusIds?: readonly BattleStatusId[];
  phase?: BattlePhase;
  lastGrade?: Grade | null;
  greatStreak?: number;
  restingCount?: number;
};

const FIRST_STRIKE_POPUPS: Readonly<Record<FirstStrikeTool, BattlePopupSpec>> = {
  lasso: { kind: "steady", text: "LASSO FIRST-STRIKE! ✦", side: "critter" },
  lantern: { kind: "peek", text: "LANTERN FIRST-STRIKE! ✦", side: "critter" },
  flute: { kind: "assist", text: "FLUTE FIRST-STRIKE! ♪", side: "fae" },
};

const STATUS_POPUPS: Readonly<Record<BattleStatusId, BattlePopupSpec>> = {
  sleepy: { kind: "peek", text: "SLEEPY! ☾", side: "critter" },
  tangled: { kind: "steady", text: "TANGLED! ✦", side: "critter" },
  bubbled: { kind: "assist", text: "BUBBLED! ○", side: "fae" },
  giddy: { kind: "fav", text: "GIDDY! ★", side: "fae" },
  distracted: { kind: "steady", text: "DISTRACTED! ✦", side: "critter" },
};

/**
 * Pure diff helper comparing the previous and current live battle snapshots to
 * classify Paper-Mario die-cut popups. Returns an empty list on normal battle
 * open, close, critter switch, or tick rewind (except an overworld First-Strike
 * banner on open) so static renders never spawn spurious popups.
 */
export function classifyBattlePopup(
  prev: BattlePopupSnapshot | null,
  next: BattlePopupSnapshot | null,
): BattlePopupSpec[] {
  if (next === null) return [];
  if (prev === null || prev.battleKey !== next.battleKey) {
    if (next.firstStrike != null) return [FIRST_STRIKE_POPUPS[next.firstStrike]];
    if (next.ambush === "player") {
      const opening: BattlePopupSpec[] = [
        { kind: "fav", text: "SURPRISE HIT! ★", side: "critter" },
      ];
      if (next.calm > 0) {
        opening.push({ kind: "big", text: `+${Math.round(next.calm)} ★`, side: "critter" });
      }
      return opening;
    }
    if (next.ambush === "enemy") {
      return [{ kind: "pop", text: "AMBUSHED! !", side: "fae" }];
    }
    return [];
  }
  if (prev.tick !== undefined && next.tick !== undefined && next.tick < prev.tick) {
    return [];
  }

  const popups: BattlePopupSpec[] = [];
  const deltaCalm = Math.round(next.calm - prev.calm);
  if (deltaCalm > 0) {
    const isFav = deltaCalm >= 45 || /favou?rite|dream dish|clubhouse feast/i.test(next.message);
    if (isFav) {
      popups.push({ kind: "fav", text: `+${deltaCalm} ♥`, side: "critter" });
    } else if (deltaCalm >= 28) {
      popups.push({ kind: "big", text: `+${deltaCalm} ★`, side: "critter" });
    } else {
      popups.push({ kind: "normal", text: `+${deltaCalm}`, side: "critter" });
    }
  }

  if (prev.phase !== "result" && next.phase === "result") {
    if (next.lastGrade === "great" && deltaCalm > 0) {
      popups.push({ kind: "big", text: "GREAT! ★", side: "critter" });
    } else if (next.lastGrade === "miss") {
      popups.push({ kind: "normal", text: "MISS!", side: "critter" });
    }
    if (/Treat Saver/i.test(next.message)) {
      popups.push({ kind: "steady", text: "TREAT SAVED! ★", side: "fae" });
    }
  }

  if (prev.phase !== "burstResult" && next.phase === "burstResult") {
    if (next.lastGrade === "great") {
      popups.push({ kind: "assist", text: "DODGED! ★", side: "fae" });
      if (/Counter Bell/i.test(next.message)) {
        popups.push({ kind: "fav", text: "COUNTER BELL! ♪", side: "critter" });
      }
    } else if (next.lastGrade === "miss") {
      popups.push({ kind: "pop", text: "BIG HIT!", side: "fae" });
    }
    if (
      prev.statusIds?.includes("bubbled") === true &&
      next.statusIds?.includes("bubbled") !== true
    ) {
      popups.push({ kind: "assist", text: "BUBBLE BLOCK! ○", side: "fae" });
    }
  }

  const deltaPopped = next.poppedCount - prev.poppedCount;
  if (deltaPopped > 0) {
    popups.push({ kind: "pop", text: "POP!", side: "critter" });
  }

  const deltaEnergy = Math.round(next.energy - prev.energy);
  if (deltaEnergy > 0) {
    popups.push({ kind: "energy", text: `+${deltaEnergy} ⚡`, side: "fae" });
  }

  const deltaMagic = prev.magic !== undefined && next.magic !== undefined
    ? Math.round(next.magic - prev.magic)
    : 0;
  if (deltaMagic > 0) {
    popups.push({ kind: "magic", text: `+${deltaMagic} MP ★`, side: "fae" });
  }

  if (!prev.recovered && next.recovered === true && deltaEnergy <= 0 && deltaMagic <= 0) {
    popups.push({ kind: "energy", text: "READY! ✦", side: "fae" });
  }

  const fluteTriggered = !prev.fluteUsed && next.fluteUsed === true;
  if (fluteTriggered) {
    popups.push({ kind: "assist", text: "FLUTE! ♪", side: "fae" });
  }

  if (!prev.lassoUsed && next.lassoUsed === true) {
    popups.push({ kind: "steady", text: "STEADY! ✦", side: "critter" });
  }

  if (!prev.lanternPeek && next.lanternPeek === true) {
    popups.push({ kind: "peek", text: "MOOD PEEK! ✦", side: "critter" });
  }

  if (!prev.togetherActive && next.togetherActive === true) {
    popups.push({ kind: "big", text: "TOGETHER! ★", side: "fae" });
  }

  const comboTriggered = !prev.comboActive && next.comboActive === true;
  if (comboTriggered) {
    popups.push({ kind: "assist", text: "SYNERGY! ★", side: "fae" });
  }

  const deltaSoften = (next.burstSoften ?? 0) - (prev.burstSoften ?? 0);
  if (deltaSoften > 0 && !fluteTriggered && !comboTriggered) {
    popups.push({ kind: "assist", text: "SHIELD! ✦", side: "fae" });
  }

  const deltaSparkle = (next.sparkle ?? 0) - (prev.sparkle ?? 0);
  const encoreSparkle =
    (prev.greatStreak ?? 0) >= 1 &&
    (next.greatStreak ?? 0) === 0 &&
    next.lastGrade === "great" &&
    deltaSparkle > 0;
  if (encoreSparkle) {
    popups.push({ kind: "fav", text: "ENCORE SPARKLE! ✦", side: "fae" });
  } else if (
    deltaSparkle > 0 &&
    next.recovered !== true &&
    deltaCalm <= 0 &&
    !fluteTriggered &&
    !comboTriggered
  ) {
    popups.push({ kind: "big", text: `+${deltaSparkle} ★`, side: "fae" });
  }

  if (!prev.bossPhase2 && next.bossPhase2 === true) {
    popups.push({ kind: "peek", text: "PHASE 2! ⚡", side: "critter" });
  }

  if (prev.restingCount !== undefined && next.restingCount !== undefined) {
    if (next.restingCount < prev.restingCount) {
      popups.push({ kind: "fav", text: "REVIVED! ★", side: "fae" });
    } else if (next.restingCount > prev.restingCount) {
      popups.push({ kind: "pop", text: "TUCKERED OUT!", side: "fae" });
    }
  }

  const prevStatuses = new Set(prev.statusIds ?? []);
  for (const id of next.statusIds ?? []) {
    if (!prevStatuses.has(id)) {
      popups.push(STATUS_POPUPS[id]);
    }
  }

  return popups;
}

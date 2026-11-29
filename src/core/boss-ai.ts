import type {
  Battle,
  BattleFoe,
  BattlePhase,
  BossPhase2View,
  CheckSpec,
  Critter,
  EnemyIntentView,
  LeanSpec,
  World,
} from "./types";
import { BOSS_PHASE2_PROFILES, type BossPhase2Profile } from "./boss-profiles";
import { windUpStarts } from "./feelings";

export { BOSS_PHASE2_PROFILES, type BossPhase2Profile };

export function bossPhase2Profile(critterId: string): BossPhase2Profile | null {
  return BOSS_PHASE2_PROFILES[critterId] ?? null;
}

export function isMiniBossId(critterId: string): boolean {
  return BOSS_PHASE2_PROFILES[critterId] !== undefined;
}

export function isBossPhase2(
  critter: Critter,
  calm: number,
  phase: BattlePhase,
  talkMode: boolean,
): boolean {
  return (
    isMiniBossId(critter.id) &&
    !talkMode &&
    calm >= Math.ceil(critter.calmMax * 0.5) &&
    calm < critter.calmMax &&
    phase !== "soothed" &&
    phase !== "reward" &&
    phase !== "rest" &&
    phase !== "run"
  );
}

export function bossPhase2View(
  battle: Battle,
  critter: Critter,
  talkMode: boolean,
): BossPhase2View | null {
  if (!isBossPhase2(critter, battle.calm, battle.phase, talkMode)) return null;
  const profile = bossPhase2Profile(critter.id);
  if (profile === null) return null;
  return {
    bossId: profile.id,
    bossName: profile.bossName,
    phaseTitle: profile.phaseTitle,
    signatureLine: profile.signatureLine,
    moodTint: profile.moodTint,
    waveATint: profile.waveATint,
    waveBTint: profile.waveBTint,
    spotlightTint: profile.spotlightTint,
    accentHex: profile.accentHex,
    rhythmLabel: profile.rhythmLabel,
  };
}

/** Optional stronger lean variant for dedicated Phase-2 custom encounters. */
export function upgradeLeanPhase2(spec: LeanSpec): LeanSpec {
  return {
    ...spec,
    starts: [...spec.starts],
    forces: spec.forces.map((force) => Math.min(spec.steer - 1, force + 1)),
  };
}

/**
 * Tightens check rhythm for Phase-2 mini-boss bursts without altering PRNG
 * draw counts or breaking legacy single-foe recorded replays.
 */
export function upgradeBossPhase2Check(spec: CheckSpec, _bossId: string): CheckSpec {
  if (spec.kind === "catch") {
    return {
      ...spec,
      travelTicks: Math.max(28, Math.round(spec.travelTicks * 0.74)),
      arrivals: [...spec.arrivals],
      toys: [...spec.toys],
    };
  }
  if (spec.kind === "chain") {
    return {
      ...spec,
      travelTicks: Math.max(24, Math.round(spec.travelTicks * 0.76)),
      hitWindow: Math.max(5, spec.hitWindow - 2),
      arrivals: [...spec.arrivals],
    };
  }
  if (spec.kind === "trace") {
    return {
      ...spec,
      dryTicks: Math.max(96, Math.round(spec.dryTicks * 0.82)),
      paths: spec.paths.map((item) => ({ ...item, points: [...item.points] })),
    };
  }
  if (spec.kind === "peekaboo") {
    return {
      ...spec,
      warningTicks: Math.max(6, spec.warningTicks - 3),
      graceTicks: Math.max(1, spec.graceTicks - 1),
      peeks: spec.peeks.map((peek) => ({ ...peek })),
    };
  }
  if (spec.kind === "ring") {
    return {
      ...spec,
      greatWindow: Math.max(3, spec.greatWindow - 1),
      goodWindow: Math.max(6, spec.goodWindow - 2),
    };
  }
  if (spec.kind === "echo") {
    return {
      ...spec,
      demoTicks: Math.max(12, spec.demoTicks - 3),
      inputTicks: Math.max(spec.notes * 14, spec.inputTicks - 12),
    };
  }
  if (spec.kind === "whack") {
    return {
      ...spec,
      stayTicks: Math.max(16, Math.round(spec.stayTicks * 0.82)),
    };
  }
  if (spec.kind === "which-one") {
    return {
      ...spec,
      swapTicks: Math.max(12, Math.round(spec.swapTicks * 0.82)),
    };
  }
  if (spec.kind === "spin-snag") {
    const greatWindow = Math.max(3, spec.greatWindow - 1);
    return {
      ...spec,
      greatWindow,
      goodWindow: Math.max(greatWindow, Math.max(6, spec.goodWindow - 2)),
    };
  }
  if (spec.kind === "lean") {
    return {
      ...spec,
      starts: [...spec.starts],
      forces: [...spec.forces],
    };
  }
  return { ...spec };
}

function cloneCheckSpec(spec: CheckSpec): CheckSpec {
  if (spec.kind === "catch") {
    return { ...spec, arrivals: [...spec.arrivals], toys: [...spec.toys] };
  }
  if (spec.kind === "chain") {
    return { ...spec, arrivals: [...spec.arrivals] };
  }
  if (spec.kind === "trace") {
    return {
      ...spec,
      paths: spec.paths.map((item) => ({
        ...item,
        points: item.points.map((point) => ({ ...point })),
      })),
    };
  }
  if (spec.kind === "peekaboo") {
    return { ...spec, peeks: spec.peeks.map((peek) => ({ ...peek })) };
  }
  if (spec.kind === "lean") {
    return { ...spec, starts: [...spec.starts], forces: [...spec.forces] };
  }
  return { ...spec };
}

/**
 * Resolves a Phase-2 mini-boss burst check: uses the boss's bespoke Phase-2
 * `signatureCheck` when `useSignature` is enabled, or tightens `spec` in place
 * to preserve legacy single-foe recorded sims.
 */
export function resolveBossPhase2Check(
  spec: CheckSpec,
  bossId: string,
  useSignature: boolean,
  big = false,
): CheckSpec {
  const signature = useSignature ? BOSS_PHASE2_PROFILES[bossId]?.signatureCheck : undefined;
  if (signature !== undefined) {
    return big ? upgradeBossPhase2Check(signature, bossId) : cloneCheckSpec(signature);
  }
  return upgradeBossPhase2Check(spec, bossId);
}

/** Telegraphed die-cut intent sticker shown over an active foe. */
export function resolveEnemyIntent(
  _world: World,
  battle: Battle,
  critter: Critter,
  foe: BattleFoe,
  foeIndex: number,
  foeCount: number,
): EnemyIntentView | null {
  if (foe.soothed || battle.talkMode === true) return null;
  if (battle.phase !== "command" && battle.phase !== "result" && battle.phase !== "burst") {
    return null;
  }
  const puffingNow = foe.windUp !== null;
  const puffingSoon = critter.windUp !== null && windUpStarts(critter.windUp, battle.turn + 1);
  if (puffingNow || puffingSoon) {
    return {
      kind: "puffing-up",
      label: "Puffing Up",
      frame: "intent-puffing",
      detail: "Pop its bubbles before it lets go!",
    };
  }
  if (foeCount >= 2 && foeIndex > 0 && (battle.turn === 1 || battle.turn % 2 === 0)) {
    return {
      kind: "calling-cheer",
      label: "Calling Cheer",
      frame: "intent-cheer",
      detail: "Cheering on its teammate!",
    };
  }
  const burstKind = battle.signatureBurst?.kind ?? critter.burst.check.kind;
  if (
    burstKind === "trace" ||
    burstKind === "which-one" ||
    burstKind === "whack" ||
    burstKind === "spin-snag" ||
    isBossPhase2(critter, foe.calm, battle.phase, false)
  ) {
    return {
      kind: "swirling-scribbles",
      label: "Swirling Scribbles",
      frame: "intent-scribbles",
      detail: "Winding up a wild burst!",
    };
  }
  return {
    kind: "sharing-fizz",
    label: "Sharing Fizz",
    frame: "intent-fizz",
    detail: "Ready to toss a fizzy flurry!",
  };
}

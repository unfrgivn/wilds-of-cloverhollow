import type { Battle, BattleView } from "../core";
import { composePose, type MotionPose } from "./motion";
import {
  clamp01, emitRainbowLassoVfx, isDualComboActive, isLassoActionActive,
  LASSO_ARC_DURATION, radialBurst, type BattleStageMood, type BattleVfxParticle,
} from "./battle-vfx";

function actorForCommand(
  partyIds: readonly string[],
  partyCommands: Readonly<Record<string, string | null>>,
  commandId: string | null,
): string | null {
  if (commandId === null) return null;
  for (const id of partyIds) {
    if (partyCommands[id] === commandId) return id;
  }
  return null;
}

export function puffLevel(battle: Battle, view: BattleView | null): number {
  if (view !== null) return view.puff;
  if (battle.windUp === null) return 0;
  return Math.max(1, battle.windUp.feelings.length - battle.windUp.left + 1);
}

export function battleStageMood(battle: Battle, view: BattleView | null): BattleStageMood {
  if (battle.phase === "rest") return "rest";
  if (battle.phase === "soothed" || battle.phase === "reward") return "soothed";
  if (
    (battle.command === "together" || battle.command === "combo:cloverhollow-harmony") &&
    (battle.phase === "check" || (battle.phase === "result" && battle.lastGrade !== null))
  ) {
    return "together-active";
  }
  if (isDualComboActive(battle)) return "together-ready";
  if (view?.sparkle?.ready === true) return "together-ready";
  if (puffLevel(battle, view) >= 2) return "windup";
  return "calm-normal";
}

const EAGER_STEP: MotionPose = { offsetX: 16, offsetY: 0, scaleX: 1, scaleY: 1.02, rotation: 0 };

/** Steps the active actor eagerly forward toward the critter while choosing a command. */
export function applyCommandStepForward(
  battle: Battle, view: BattleView | null, partyIds: readonly string[],
  partyCommands: Readonly<Record<string, string | null>>,
  fae: MotionPose, applyParty: (actorId: string | null, delta: MotionPose) => void,
): MotionPose {
  if (battle.phase !== "command") return fae;
  const activeId = view?.activeActor?.id ?? null;
  if (activeId === "fae") return composePose(fae, EAGER_STEP);
  if (activeId !== null) { applyParty(activeId, EAGER_STEP); return fae; }
  const selectedId = view?.commands[battle.selected]?.id ?? null;
  if (
    selectedId === "soothe" || selectedId === "snack" ||
    selectedId === "talk" || selectedId === "recover"
  ) {
    return composePose(fae, EAGER_STEP);
  }
  if (selectedId !== null && selectedId !== "run") {
    applyParty(actorForCommand(partyIds, partyCommands, selectedId), EAGER_STEP);
  }
  return fae;
}

/** Choreographs Fae's Rainbow Lasso throw lean, critter catch hop, and rainbow arc VFX. */
export function applyLassoThrowChoreography(
  battle: Battle, reducedMotion: boolean, fae: MotionPose,
  critter: MotionPose, vfx: BattleVfxParticle[],
): { fae: MotionPose; critter: MotionPose } {
  if (!isLassoActionActive(battle)) return { fae, critter };
  const p = battle.phaseTicks;
  const throwCurve = p <= 10
    ? Math.sin(((p + 1) / 11) * Math.PI * 0.5)
    : 0.5 * (1 + Math.cos(((p - 10) / (LASSO_ARC_DURATION - 10)) * Math.PI));
  const stretch = Math.sin(clamp01(p / 16) * Math.PI);
  const nextFae = composePose(
    fae,
    reducedMotion
      ? { offsetX: 8 * throwCurve, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 }
      : {
          offsetX: 18 * throwCurve, offsetY: -7 * stretch,
          scaleX: 1 + 0.05 * stretch, scaleY: 1 - 0.04 * stretch, rotation: 0.08 * throwCurve,
        },
  );
  let nextCritter = critter;
  if (p >= 7) {
    const catchU = clamp01((p - 7) / 22);
    const hopEnv = Math.sin(catchU * Math.PI);
    const wiggle = Math.sin((p - 7) * 0.9) * hopEnv;
    nextCritter = composePose(
      critter,
      reducedMotion
        ? {
            offsetX: 0, offsetY: 0,
            scaleX: 1 + 0.02 * hopEnv, scaleY: 1 - 0.02 * hopEnv, rotation: 0,
          }
        : {
            offsetX: wiggle * 4,
            offsetY: -10 * Math.abs(Math.sin(catchU * Math.PI * 1.5)) * hopEnv,
            scaleX: 1 - 0.05 * hopEnv, scaleY: 1 + 0.06 * hopEnv, rotation: wiggle * 0.09,
          },
    );
  }
  emitRainbowLassoVfx(vfx, battle, reducedMotion);
  return { fae: nextFae, critter: nextCritter };
}

/** Choreographs critter burst anticipation crouch -> forward lunge & Fae-check lunge hold. */
export function applyCritterBurstLunge(battle: Battle, critter: MotionPose): MotionPose {
  if (battle.phase === "burst") {
    if (battle.phaseTicks < 10) {
      const u = Math.sin((battle.phaseTicks / 10) * Math.PI * 0.5);
      return composePose(critter, {
        offsetX: 12 * u, offsetY: 0, scaleX: 1 + 0.07 * u, scaleY: 1 - 0.07 * u, rotation: 0,
      });
    }
    const u = clamp01((battle.phaseTicks - 10) / 8);
    return composePose(critter, {
      offsetX: -20 * u, offsetY: 0, scaleX: 1 - 0.05 * u, scaleY: 1 + 0.05 * u, rotation: 0,
    });
  }
  if (
    battle.phase === "check" && battle.check?.side === "fae" && battle.check.kind !== "peekaboo"
  ) {
    return composePose(critter, {
      offsetX: -20, offsetY: 0, scaleX: 0.95, scaleY: 1.05, rotation: 0,
    });
  }
  return critter;
}

/** Choreographs Fae's burstResult recoil/stage-shake or celebratory dodge hop + sparkles. */
export function applyFaeBurstReaction(
  battle: Battle, reducedMotion: boolean, fae: MotionPose,
  stageShake: { x: number; y: number }, vfx: BattleVfxParticle[],
): { fae: MotionPose; tintFlash: number; stageShake: { x: number; y: number } } {
  if (battle.phase !== "burstResult") return { fae, tintFlash: 0, stageShake };
  if (battle.lastGrade !== "great") {
    const decay = Math.max(0, 1 - battle.phaseTicks / 20);
    const nextFae = composePose(fae, {
      offsetX: -14 * decay, offsetY: 0, scaleX: 1 + 0.03 * decay, scaleY: 1 - 0.03 * decay,
      rotation: reducedMotion ? 0 : Math.sin(battle.phaseTicks * 0.75) * 0.09 * decay,
    });
    const tintFlash = Math.max(0, 1 - battle.phaseTicks / 12) * 0.65;
    let nextShake = stageShake;
    if (!reducedMotion && battle.phaseTicks < 14) {
      const amp = (1 - battle.phaseTicks / 14) * 3;
      nextShake = {
        x: Math.sin(battle.phaseTicks * 2.1) * amp,
        y: Math.cos(battle.phaseTicks * 2.7) * amp * 0.65,
      };
    }
    return { fae: nextFae, tintFlash, stageShake: nextShake };
  }
  const arc = Math.sin(clamp01(battle.phaseTicks / 16) * Math.PI);
  const nextFae = composePose(fae, {
    offsetX: 0, offsetY: -6 * arc, scaleX: 1 - 0.03 * arc, scaleY: 1 + 0.04 * arc, rotation: 0,
  });
  radialBurst(vfx, "fae", battle.phaseTicks, 0, 4, 48, 22, reducedMotion);
  return { fae: nextFae, tintFlash: 0, stageShake };
}

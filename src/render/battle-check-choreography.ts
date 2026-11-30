import { peekabooStatus, type Battle, type BattleView } from "../core";
import { composePose, NEUTRAL_POSE, type MotionPose } from "./motion";
import {
  applyPartySkillChoreography, shiftPose, type PartySkillChoreographyInput,
} from "./battle-check-choreography-skills";
import {
  clamp01, emitEchoChimeVfx, emitLeanWindVfx, emitPeekabooVfx, emitSpinSnagVfx,
  emitTraceBrushVfx, emitWhackVfx, emitWhichOneVfx, SPARKLE_TINTS,
  type BattleVfxParticle,
} from "./battle-vfx";

export { applyPartySkillChoreography, type PartySkillChoreographyInput };

export type InteractiveCheckChoreographyInput = {
  battle: Battle;
  view: BattleView | null;
  tick: number;
  reducedMotion: boolean;
  fae: MotionPose;
  critter: MotionPose;
  vfx: BattleVfxParticle[];
};

/**
 * Applies interactive battle check actor poses and VFX particles for `lean`,
 * `catch`, `peekaboo`, `echo`, `trace`, `which-one`, `whack`, and `spin-snag`.
 */
export function applyInteractiveCheckChoreography(
  input: InteractiveCheckChoreographyInput,
): { fae: MotionPose; critter: MotionPose } {
  const { battle, view, tick, reducedMotion, vfx } = input;
  let { fae, critter } = input;
  if (battle.phase !== "check" || battle.check === null) return { fae, critter };
  const check = battle.check;

  if (check.kind === "lean") {
    const balance = view?.check?.kind === "lean" ? view.check.balance : check.balance / 100;
    const blowing = view?.check?.kind === "lean"
      ? view.check.puffs.some((item) => item.blowing)
      : check.spec.starts.some(
          (start, index) =>
            (check.results[index] ?? "pending") === "pending" &&
            check.tick >= start &&
            check.tick < start + check.spec.puffTicks,
        );
    fae = composePose(fae, {
      offsetX: balance * 14 + (blowing && !reducedMotion ? Math.sin(tick * 1.4) * 1.2 : 0),
      offsetY: 0,
      scaleX: blowing ? 1.05 : 1,
      scaleY: blowing ? 0.94 : 1,
      rotation: balance * 0.28,
    });
    emitLeanWindVfx(vfx, blowing, tick, reducedMotion);
  } else if (check.kind === "catch") {
    const lanePose: MotionPose = check.catcher === 0
      ? { offsetX: 0, offsetY: -7, scaleX: 0.97, scaleY: 1.05, rotation: 0 }
      : check.catcher === 2
        ? { offsetX: 0, offsetY: 4, scaleX: 1.05, scaleY: 0.93, rotation: 0 }
        : NEUTRAL_POSE;
    fae = composePose(fae, lanePose);
    check.results.forEach((result, index) => {
      if (result !== "hit") return;
      const arrival = check.spec.arrivals[index] ?? -100;
      const age = check.tick - arrival;
      if (age < 0 || age >= 14) return;
      const u = age / 14;
      for (let i = 0; i < 4; i += 1) {
        const angle = (i / 4) * Math.PI * 2 + u * 0.6;
        const dist = 16 + u * 34;
        vfx.push({
          texture: "sparkle",
          blend: "add",
          anchor: "fae",
          offsetX: 24 + Math.cos(angle) * dist,
          offsetY: Math.sin(angle) * dist,
          scaleX: 0.45 * (1 - u * 0.4),
          scaleY: 0.45 * (1 - u * 0.4),
          rotation: u * 1.5 + i,
          alpha: (1 - u) * 0.95,
          tint: SPARKLE_TINTS[i % SPARKLE_TINTS.length] ?? 0xfff099,
        });
      }
    });
  } else if (check.kind === "peekaboo") {
    const ratio = clamp01(check.progress / Math.max(1, check.spec.goal));
    const status = peekabooStatus(check);
    if (status === "watching") {
      fae = composePose(fae, {
        offsetX: 34 * ratio, offsetY: 4, scaleX: 1.04, scaleY: 0.93, rotation: 0,
      });
      critter = composePose(critter, {
        offsetX: -14, offsetY: -8, scaleX: 0.94, scaleY: 1.1, rotation: -0.04,
      });
    } else {
      const bob = check.progress > 0 ? Math.abs(Math.sin(check.tick / 4.5)) : 0;
      fae = composePose(fae, {
        offsetX: 34 * ratio,
        offsetY: -5 * bob,
        scaleX: 1 - 0.02 * bob,
        scaleY: 1 + 0.03 * bob,
        rotation: 0.04 * bob,
      });
      critter = composePose(
        critter,
        status === "warning"
          ? {
              offsetX: 4 + (reducedMotion ? 0 : Math.sin(check.tick * 1.8) * 3),
              offsetY: -3,
              scaleX: 1.02,
              scaleY: 1.03,
              rotation: reducedMotion ? 0 : Math.sin(check.tick * 2.1) * 0.06,
            }
          : { offsetX: 10, offsetY: 0, scaleX: 0.96, scaleY: 1, rotation: 0.09 },
      );
    }
    emitPeekabooVfx(vfx, status, check.progress, check.tick, reducedMotion, ratio);
  } else if (check.kind === "echo") {
    const echoView = view?.check?.kind === "echo" ? view.check : null;
    const echoMotion = emitEchoChimeVfx(vfx, check, echoView, reducedMotion);
    if (echoMotion.critterOffsetY !== 0) {
      critter = composePose(critter, {
        offsetX: 0,
        offsetY: echoMotion.critterOffsetY,
        scaleX: 0.97,
        scaleY: 1.05,
        rotation: echoMotion.critterRotation,
      });
    } else if (echoMotion.faeOffsetY !== 0) {
      fae = composePose(fae, {
        offsetX: 4,
        offsetY: echoMotion.faeOffsetY,
        scaleX: 0.98,
        scaleY: 1.04,
        rotation: echoMotion.faeRotation,
      });
    }
  } else if (check.kind === "trace") {
    const traceView = view?.check?.kind === "trace" ? view.check : null;
    const motion = emitTraceBrushVfx(vfx, check, traceView, tick, reducedMotion);
    if (motion.faeOffsetX !== 0 || motion.faeOffsetY !== 0 || motion.faeRotation !== 0) {
      fae = shiftPose(fae, motion.faeOffsetX, motion.faeOffsetY, motion.faeRotation);
    }
  } else if (check.kind === "which-one") {
    const whichView = view?.check?.kind === "which-one" ? view.check : null;
    const motion = emitWhichOneVfx(vfx, check, whichView, tick, reducedMotion);
    if (motion.critterOffsetY !== 0) {
      critter = composePose(critter, {
        offsetX: 0, offsetY: motion.critterOffsetY, scaleX: 0.98, scaleY: 1.04, rotation: 0,
      });
    }
    if (motion.faeOffsetX !== 0) fae = shiftPose(fae, motion.faeOffsetX, 0);
  } else if (check.kind === "whack") {
    const whackView = view?.check?.kind === "whack" ? view.check : null;
    const motion = emitWhackVfx(vfx, check, whackView, tick, reducedMotion);
    if (motion.faeOffsetX !== 0 || motion.faeRotation !== 0) {
      fae = shiftPose(fae, motion.faeOffsetX, 0, motion.faeRotation);
    }
  } else if (check.kind === "spin-snag") {
    const spinView = view?.check?.kind === "spin-snag" ? view.check : null;
    const motion = emitSpinSnagVfx(vfx, check, spinView, tick, reducedMotion);
    const faeSpinning = view?.activeSkill == null || view.activeSkill.actorId === "fae";
    if (
      faeSpinning &&
      (motion.faeOffsetX !== 0 || motion.faeOffsetY !== 0 || motion.faeRotation !== 0)
    ) {
      fae = shiftPose(fae, motion.faeOffsetX, motion.faeOffsetY, motion.faeRotation);
    }
  }

  return { fae, critter };
}

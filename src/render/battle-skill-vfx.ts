import type { ActiveSkillView, Battle, BattleView } from "../core";
import { composePose, type MotionPose } from "./motion";
import type { BattleVfxAnchor, BattleVfxParticle } from "./battle-vfx";
import {
  clamp01, emitCasterAura, emitOffenseSkillVfx, emitSupportSkillVfx, SKILL_VFX_PALETTES,
} from "./battle-skill-vfx-emit";
import {
  emitTier3UltimateVfx, isTier3SkillId, TIER3_SIGNATURE_SKILL_IDS, TIER3_SKILL_PALETTES,
  type Tier3SkillId,
} from "./battle-skill-vfx-tier3";

export {
  emitTier3UltimateVfx, isTier3SkillId, SKILL_VFX_PALETTES, TIER3_SIGNATURE_SKILL_IDS,
  TIER3_SKILL_PALETTES, type Tier3SkillId,
};

export type LearnedSkillChoreographyInput = {
  battle: Battle; view: BattleView | null; skill: ActiveSkillView; tick: number;
  reducedMotion: boolean; fae: MotionPose;
  applyParty: (actorId: string | null, delta: MotionPose) => void; vfx: BattleVfxParticle[];
};

/**
 * Applies per-character learned skill check & result poses and palette-matched
 * watercolor VFX across all 16 `SkillVfxStyle` flavours. Pure and Pixi-free.
 */
export function applyLearnedSkillChoreography(input: LearnedSkillChoreographyInput): MotionPose {
  const { battle, view, skill, tick, reducedMotion, applyParty, vfx } = input;
  let { fae } = input;
  const applyCaster = (delta: MotionPose): void => {
    if (skill.actorId === "fae") fae = composePose(fae, delta);
    else applyParty(skill.actorId, delta);
  };
  const anchor: BattleVfxAnchor = skill.actorId === "fae" ? "fae" : "party";
  const actorId = skill.actorId === "fae" ? undefined : skill.actorId;
  const palette = SKILL_VFX_PALETTES[skill.vfxStyle];

  if (battle.phase === "check" && battle.check !== null && battle.check.side === "critter") {
    const check = battle.check;
    if (check.kind === "ring") {
      const hop = reducedMotion ? 0 : Math.abs(Math.sin(battle.phaseTicks / 8));
      applyCaster({
        offsetX: reducedMotion ? 10 : 14, offsetY: -6 * hop,
        scaleX: 1 - 0.03 * hop, scaleY: 1 + 0.04 * hop, rotation: 0,
      });
    } else if (check.kind === "charge") {
      const fill = view?.check?.kind === "charge"
        ? view.check.fill : clamp01(check.held / Math.max(1, check.spec.maxTicks));
      applyCaster({
        offsetX: -10 * fill, offsetY: 0,
        scaleX: 1 + 0.03 * fill, scaleY: 1 - 0.02 * fill,
        rotation: reducedMotion ? 0 : -0.15 * fill,
      });
    } else if (check.kind === "chain") {
      const hitPop = check.results.some((res, idx) => {
        if (res !== "hit") return false;
        const age = check.tick - (check.spec.arrivals[idx] ?? -100);
        return age >= -4 && age <= 10;
      });
      const wave = reducedMotion ? 0 : Math.abs(Math.sin(check.tick / 5));
      const lift = reducedMotion ? 0 : wave * 6 + (hitPop ? 6 : 0);
      applyCaster({
        offsetX: 8, offsetY: -lift,
        scaleX: 1 - (hitPop ? 0.04 : 0.02) * wave,
        scaleY: 1 + (hitPop ? 0.06 : 0.03) * wave, rotation: 0,
      });
    } else if (check.kind === "spin-snag") {
      applyCaster({
        offsetX: reducedMotion ? 10 : 10 + Math.sin(tick * 0.25) * 4,
        offsetY: reducedMotion ? 0 : -Math.abs(Math.sin(tick * 0.2)) * 6,
        scaleX: 1, scaleY: 1, rotation: reducedMotion ? 0 : Math.sin(tick * 0.35) * 0.14,
      });
    }
    emitCasterAura(vfx, anchor, actorId, palette, tick, reducedMotion);
    return fae;
  }

  if (battle.phase === "result" && skill.role === "support") {
    const arc = reducedMotion ? 0 : Math.sin(clamp01(battle.phaseTicks / 24) * Math.PI);
    applyCaster({
      offsetX: reducedMotion ? 6 : 6 * arc, offsetY: -8 * arc,
      scaleX: 1 - 0.025 * arc, scaleY: 1 + 0.04 * arc, rotation: 0,
    });
    if (isTier3SkillId(skill.id)) {
      emitTier3UltimateVfx(
        vfx, skill.id, anchor, actorId, battle.phaseTicks, true, tick, reducedMotion,
      );
    } else {
      emitSupportSkillVfx(
        vfx, skill.vfxStyle, anchor, actorId, palette, battle.phaseTicks, tick, reducedMotion,
      );
    }
    return fae;
  }

  if (battle.phase === "result" && skill.role === "offense") {
    const arc = reducedMotion ? 0.45 : Math.sin(clamp01(battle.phaseTicks / 22) * Math.PI);
    applyCaster({
      offsetX: (reducedMotion ? 12 : 20) * arc, offsetY: reducedMotion ? 0 : -12 * arc,
      scaleX: reducedMotion ? 1 : 1 - 0.04 * arc, scaleY: reducedMotion ? 1 : 1 + 0.05 * arc,
      rotation: reducedMotion ? 0 : 0.07 * arc,
    });
    if (battle.lastGrade === "great" || battle.lastGrade === "good") {
      const isGreat = battle.lastGrade === "great";
      if (isTier3SkillId(skill.id)) {
        emitTier3UltimateVfx(
          vfx, skill.id, "critter", undefined, battle.phaseTicks, isGreat, tick, reducedMotion,
        );
      } else {
        emitOffenseSkillVfx(
          vfx, skill.vfxStyle, palette, battle.phaseTicks, isGreat, reducedMotion,
        );
      }
    }
  }
  return fae;
}

import type { Battle, BattleView } from "../core";
import { composePose, type MotionPose } from "./motion";
import { applyLearnedSkillChoreography } from "./battle-skill-vfx";
import {
  clamp01, RAINBOW_HEARTS, type BattleVfxParticle, type SnackTheaterKind,
} from "./battle-vfx";

export type PartySkillChoreographyInput = {
  battle: Battle;
  view: BattleView | null;
  partyIds: readonly string[];
  partyCommands: Readonly<Record<string, string | null>>;
  snackKind: SnackTheaterKind;
  tick?: number;
  reducedMotion?: boolean;
  fae: MotionPose;
  applyParty: (actorId: string | null, delta: MotionPose) => void;
  vfx: BattleVfxParticle[];
};

export function actorForCommand(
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

export function shiftPose(
  base: MotionPose,
  offsetX: number,
  offsetY: number,
  rotation = 0,
): MotionPose {
  return composePose(base, { offsetX, offsetY, scaleX: 1, scaleY: 1, rotation });
}

/**
 * Applies Soothe, Maddie Play, Sue Cast, and Jordan Juggle check/result actor
 * choreography and stage VFX particles.
 */
export function applyPartySkillChoreography(input: PartySkillChoreographyInput): MotionPose {
  const {
    battle, view, partyIds, partyCommands, snackKind, applyParty, vfx, reducedMotion = false,
  } = input;
  let { fae } = input;

  // Soothe check & result.
  if (battle.phase === "check" && battle.command === "soothe" && battle.check?.side === "critter") {
    const hop = Math.abs(Math.sin(battle.phaseTicks / 8));
    fae = composePose(fae, {
      offsetX: 16, offsetY: -6 * hop, scaleX: 1 - 0.03 * hop, scaleY: 1 + 0.04 * hop, rotation: 0,
    });
  }
  if (battle.phase === "result" && battle.command === "soothe" && snackKind === "none") {
    const u = clamp01(battle.phaseTicks / 22);
    const arc = Math.sin(u * Math.PI);
    fae = composePose(fae, {
      offsetX: 16 * arc, offsetY: -12 * arc,
      scaleX: 1 - 0.04 * arc, scaleY: 1 + 0.05 * arc, rotation: 0,
    });
    if (battle.lastGrade === "great" || battle.lastGrade === "good") {
      const ringCount = battle.lastGrade === "great" ? 3 : 2;
      for (let i = 0; i < ringCount; i += 1) {
        const ru = clamp01((battle.phaseTicks + 4 - i * 5) / 24);
        if (ru <= 0 || ru >= 1) continue;
        const scale = 0.45 + ru * 1.15;
        vfx.push({
          texture: "energyRing", blend: "add", anchor: "between", t: 0.18 + ru * 0.78,
          offsetX: 0, offsetY: -Math.sin(ru * Math.PI) * 18,
          scaleX: scale * 0.72, scaleY: scale, rotation: 0,
          alpha: (1 - ru) * 0.88, tint: i % 2 === 0 ? 0x67d5c4 : 0xd4fcf2,
        });
      }
      const sparkleCount = battle.lastGrade === "great" ? 6 : 4;
      for (let i = 0; i < sparkleCount; i += 1) {
        const su = clamp01((battle.phaseTicks + 3 - i * 2) / 26);
        if (su <= 0 || su >= 1) continue;
        const scale = (0.36 + (i % 3) * 0.12) * (1 - su * 0.35);
        vfx.push({
          texture: "sparkle", blend: "add", anchor: "between", t: 0.12 + su * 0.86,
          offsetX: Math.sin(su * 6 + i) * 10,
          offsetY: -Math.sin(su * Math.PI) * 32 + ((i % 3) - 1) * 14,
          scaleX: scale, scaleY: scale, rotation: reducedMotion ? 0 : su * 2 + i,
          alpha: (1 - su) * 0.92, tint: i % 2 === 0 ? 0xfff099 : 0xd4fcf2,
        });
      }
    }
  }

  // Maddie play (crouch anticipation -> pounce arc).
  const playActor = actorForCommand(partyIds, partyCommands, "play");
  if (battle.command === "play" && battle.phase === "check" && battle.check?.side === "critter") {
    applyParty(
      playActor,
      reducedMotion
        ? { offsetX: -4, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 }
        : { offsetX: -4, offsetY: 0, scaleX: 1.08, scaleY: 0.9, rotation: -0.04 },
    );
  }
  if (battle.command === "play" && battle.phase === "result" && snackKind === "none") {
    const u = clamp01(battle.phaseTicks / 24);
    const arc = Math.sin(u * Math.PI);
    applyParty(
      playActor,
      reducedMotion
        ? { offsetX: 14, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 }
        : {
            offsetX: 34 * arc, offsetY: -20 * arc, scaleX: 1 - 0.04 * arc,
            scaleY: 1 + 0.06 * arc, rotation: 0.08 * Math.sin(u * Math.PI * 2),
          },
    );
  }

  // Sue cast (charge lean-back -> snappy forward cast + pastel sparkle arc).
  const castActor = actorForCommand(partyIds, partyCommands, "cast");
  if (
    battle.command === "cast" && battle.phase === "check" &&
    battle.check?.kind === "charge" && battle.check.side === "critter"
  ) {
    const fill = view?.check?.kind === "charge"
      ? view.check.fill
      : clamp01(battle.check.held / Math.max(1, battle.check.spec.maxTicks));
    applyParty(castActor, {
      offsetX: -10 * fill, offsetY: 0,
      scaleX: 1 + 0.03 * fill, scaleY: 1 - 0.02 * fill,
      rotation: reducedMotion ? 0 : -0.16 * fill,
    });
  }
  if (battle.command === "cast" && battle.phase === "result" && snackKind === "none") {
    const u = Math.max(0, 1 - battle.phaseTicks / 20);
    applyParty(castActor, {
      offsetX: 14 * u, offsetY: -4 * u,
      scaleX: 1 - 0.03 * u, scaleY: 1 + 0.04 * u,
      rotation: reducedMotion ? 0 : 0.1 * u,
    });
    const arcCount = battle.lastGrade === "great" ? 6 : 4;
    for (let i = 0; i < arcCount; i += 1) {
      const su = clamp01((battle.phaseTicks + 4 - i * 2) / 24);
      if (su <= 0 || su >= 1) continue;
      vfx.push({
        texture: "sparkle", blend: "add", anchor: "between", t: 0.1 + su * 0.88,
        offsetX: 0, offsetY: -Math.sin(su * Math.PI) * 56 + ((i % 2) * 10 - 5),
        scaleX: 0.48 * (1 - su * 0.3), scaleY: 0.48 * (1 - su * 0.3),
        rotation: reducedMotion ? 0 : su * 2.4 + i, alpha: (1 - su) * 0.9,
        tint: RAINBOW_HEARTS[(i + 2) % RAINBOW_HEARTS.length] ?? 0xa8e6cf,
      });
    }
  }

  // Jordan juggle (rhythmic toss-bob synced to chain beats + cheerful hop on result).
  const juggleActor = actorForCommand(partyIds, partyCommands, "juggle");
  if (
    battle.command === "juggle" && battle.phase === "check" &&
    battle.check?.kind === "chain" && battle.check.side === "critter"
  ) {
    const check = battle.check;
    const hitPop = check.results.some((result, index) => {
      if (result !== "hit") return false;
      const arrival = check.spec.arrivals[index] ?? -100;
      const age = check.tick - arrival;
      return age >= -4 && age <= 10;
    });
    const wave = Math.abs(Math.sin(check.tick / 5));
    const lift = wave * 6 + (hitPop ? 6 : 0);
    applyParty(juggleActor, {
      offsetX: 0, offsetY: -lift,
      scaleX: 1 - (hitPop ? 0.04 : 0.02) * wave,
      scaleY: 1 + (hitPop ? 0.06 : 0.03) * wave,
      rotation: 0,
    });
  }
  if (battle.command === "juggle" && battle.phase === "result" && snackKind === "none") {
    const u = clamp01(battle.phaseTicks / 20);
    const arc = Math.sin(u * Math.PI);
    applyParty(juggleActor, {
      offsetX: 10 * arc, offsetY: -12 * arc,
      scaleX: 1 - 0.03 * arc, scaleY: 1 + 0.05 * arc, rotation: 0,
    });
  }

  if (view?.activeSkill !== null && view?.activeSkill !== undefined) {
    fae = applyLearnedSkillChoreography({
      battle, view, skill: view.activeSkill,
      tick: input.tick ?? 0, reducedMotion,
      fae, applyParty, vfx,
    });
  }

  return fae;
}

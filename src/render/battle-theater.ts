import type { Battle, BattleView } from "../core";
import { composePose, idleBreathing, type MotionPose } from "./motion";
import type { BattleVfxAnchor, BattleVfxParticle } from "./battle-vfx";
import {
  applySnackTheater,
  classifySnackTheater,
  clamp01,
  emitVfx,
  RAINBOW_HEARTS,
  radialBurst,
  SPARKLE_TINTS,
  type SnackTheaterKind,
} from "./battle-theater-snack";

export {
  applySnackTheater,
  classifySnackTheater,
  clamp01,
  RAINBOW_HEARTS,
  radialBurst,
  SPARKLE_TINTS,
  type SnackTheaterKind,
};

export const RELIEF_PETALS: readonly number[] = [0xa8e6cf, 0xfff099, 0xffc8dc, 0xd8b8ff];
export const RECOVER_SPARKLE_TINTS: readonly number[] = [0x9be38a, 0xc5f0b8, 0xffe58a];
const TALK_HEART_TINTS: readonly number[] = [0xffb7cf, 0xffe599, 0xc5e8d5, 0xd8c4ff];

export function isTalkTheater(battle: Pick<Battle, "phase" | "talk">): boolean {
  return (
    battle.talk !== null &&
    battle.talk !== undefined &&
    battle.phase !== "soothed" &&
    battle.phase !== "reward"
  );
}

export function isRecoverTheater(battle: Pick<Battle, "phase" | "command">): boolean {
  return battle.phase === "result" && battle.command === "recover";
}

export function applyTalkTheater(
  battle: Battle,
  tick: number,
  reducedMotion: boolean,
  vfx: BattleVfxParticle[],
): { fae: MotionPose; critter: MotionPose } {
  const fae = reducedMotion
    ? { offsetX: 6, offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 }
    : composePose(idleBreathing(tick, 0, 0.012), {
        offsetX: 6, offsetY: 0, scaleX: 1, scaleY: 1.01, rotation: 0.02,
      });
  const critter = reducedMotion
    ? { offsetX: 0, offsetY: 2, scaleX: 1.01, scaleY: 0.985, rotation: 0 }
    : composePose(idleBreathing(tick, 0.5, 0.012), {
        offsetX: 0, offsetY: 2, scaleX: 1.01, scaleY: 0.985, rotation: 0,
      });
  const glowPulse = 0.5 + 0.5 * Math.sin(tick * 0.05);
  emitVfx(vfx, {
    texture: "softGlow", anchor: "critter", offsetX: 0, offsetY: -8, scaleX: 1.9, scaleY: 1.6,
    alpha: reducedMotion ? 0.29 : 0.24 + glowPulse * 0.1, tint: 0xffebb8,
  });
  for (let i = 0; i < 4; i += 1) {
    const tint = TALK_HEART_TINTS[i % TALK_HEART_TINTS.length] ?? 0xffb7cf;
    if (reducedMotion) {
      emitVfx(vfx, {
        texture: "heart", anchor: "between", t: 0.22 + (i / 3) * 0.6, offsetX: 0,
        offsetY: -18 - Math.sin(((i + 0.5) / 4) * Math.PI) * 26, scale: 0.44, alpha: 0.72, tint,
      });
      continue;
    }
    const cycle = (((tick + i * 24 + 12) % 96) + 0.5) / 96;
    emitVfx(vfx, {
      texture: "heart", anchor: "between", t: 0.22 + cycle * 0.6,
      offsetX: Math.sin(cycle * Math.PI * 2 + i) * 6,
      offsetY: -14 - Math.sin(cycle * Math.PI) * 32 + (i % 2 === 0 ? -7 : 7),
      scale: 0.4 + (i % 2) * 0.08, rotation: Math.sin(cycle * Math.PI * 2 + i) * 0.16,
      alpha: 0.22 + 0.6 * Math.sin(cycle * Math.PI), tint,
    });
  }
  for (let i = 0; i < 3; i += 1) {
    if (reducedMotion) {
      emitVfx(vfx, {
        texture: "sparkle", anchor: "between", t: 0.3 + i * 0.22, offsetX: 0,
        offsetY: -12 - (i % 2) * 18, scale: 0.34, alpha: 0.76, tint: 0xfff0b2,
      });
      continue;
    }
    const cycle = (((tick + i * 28 + 16) % 84) + 0.5) / 84;
    emitVfx(vfx, {
      texture: "sparkle", anchor: "between", t: 0.22 + cycle * 0.6,
      offsetX: Math.cos(cycle * Math.PI * 2 + i) * 8,
      offsetY: -10 - Math.sin(cycle * Math.PI) * 26 + ((i % 3) - 1) * 10,
      scale: 0.3 + (i % 2) * 0.08, rotation: cycle * 1.4 + i * 0.7,
      alpha: 0.25 + 0.62 * Math.sin(cycle * Math.PI), tint: 0xfff0b2,
    });
  }
  const talk = battle.talk;
  if (talk !== null && talk !== undefined && talk.grade !== null) {
    for (let i = 0; i < 3; i += 1) {
      if (reducedMotion) {
        emitVfx(vfx, {
          texture: "sparkle", anchor: "critter", offsetX: (i - 1) * 32,
          offsetY: -26 - (i % 2) * 16, scale: 0.42, alpha: 0.8, tint: 0xfff0b2,
        });
        continue;
      }
      const cycle = (((tick + i * 20 + 8) % 60) + 0.5) / 60;
      emitVfx(vfx, {
        texture: "sparkle", anchor: "critter",
        offsetX: (i - 1) * 34 + Math.sin(cycle * Math.PI * 2 + i) * 8,
        offsetY: 16 - cycle * 88 - (i % 2) * 8, scale: 0.36 + (i % 2) * 0.1,
        rotation: cycle * 1.6 + i * 0.8, alpha: 0.24 + 0.68 * Math.sin(cycle * Math.PI),
        tint: 0xfff0b2,
      });
    }
  }
  return { fae, critter };
}

function recoveringActorId(
  battle: Pick<Battle, "actorIndex">,
  view: BattleView | null,
  partyIds: readonly string[],
): string {
  if (view !== null) return view.activeActor.id;
  const roster = ["fae", ...partyIds];
  const raw = battle.actorIndex ?? 0;
  const index = ((raw % roster.length) + roster.length) % roster.length;
  return roster[index] ?? "fae";
}

export function applyRecoverTheater(
  battle: Pick<Battle, "actorIndex" | "phaseTicks">,
  view: BattleView | null,
  tick: number,
  partyIds: readonly string[],
  faeIn: MotionPose,
  applyParty: (actorId: string | null, delta: MotionPose) => void,
  vfx: BattleVfxParticle[],
  reducedMotion = false,
): MotionPose {
  let fae = faeIn;
  const actorId = recoveringActorId(battle, view, partyIds);
  const anchor: BattleVfxAnchor = actorId === "fae" ? "fae" : "party";
  const actorTag = actorId === "fae" ? {} : { actorId };
  const arc = Math.sin(clamp01(battle.phaseTicks / 24) * Math.PI);
  if (!reducedMotion) {
    const bob: MotionPose = {
      offsetX: 0, offsetY: -7 * arc, scaleX: 1 - 0.025 * arc, scaleY: 1 + 0.035 * arc, rotation: 0,
    };
    if (actorId === "fae") fae = composePose(fae, bob);
    else applyParty(actorId, bob);
  }
  const glowPulse = 0.5 + 0.5 * Math.sin(tick * 0.12);
  emitVfx(vfx, {
    texture: "softGlow", anchor, ...actorTag, offsetX: 0, offsetY: -10,
    scaleX: reducedMotion ? 1.8 : 1.65 + glowPulse * 0.28,
    scaleY: reducedMotion ? 1.9 : 1.75 + glowPulse * 0.28,
    alpha: reducedMotion ? 0.48 : 0.42 + glowPulse * 0.16, tint: 0x9be38a,
  });
  for (let i = 0; i < 6; i += 1) {
    const tint = RECOVER_SPARKLE_TINTS[i % RECOVER_SPARKLE_TINTS.length] ?? 0x9be38a;
    if (reducedMotion) {
      emitVfx(vfx, {
        texture: "sparkle", anchor, ...actorTag, offsetX: (i - 2.5) * 26,
        offsetY: -36 - (i % 3) * 20, scale: 0.68, alpha: 0.88, tint,
      });
      continue;
    }
    const su = clamp01((battle.phaseTicks + 12 - i * 2) / 42);
    if (su <= 0 || su >= 1) continue;
    emitVfx(vfx, {
      texture: "sparkle", anchor, ...actorTag,
      offsetX: (i - 2.5) * 27 + Math.sin(su * Math.PI * 2 + i) * 9,
      offsetY: 22 - su * 145 - (i % 2) * 18,
      scale: (0.62 + (i % 3) * 0.12) * (0.76 + Math.sin(su * Math.PI) * 0.34),
      rotation: su * 1.5 + i * 0.5, alpha: 0.96 * Math.sin(su * Math.PI), tint,
    });
  }
  return fae;
}

export function applySoothedAndReward(
  battle: Battle,
  tick: number,
  critterIn: MotionPose,
  vfx: BattleVfxParticle[],
  reducedMotion = false,
): { critter: MotionPose; auraScaleBoost: number } {
  let critter = critterIn;
  let auraScaleBoost = 1;
  if (battle.phase === "soothed") {
    auraScaleBoost = 1 + clamp01(battle.phaseTicks / 30) * 0.45;
    if (!reducedMotion) {
      const bounce =
        Math.abs(Math.sin(battle.phaseTicks / 7)) * Math.max(0, 1 - battle.phaseTicks / 36);
      critter = composePose(critter, {
        offsetX: 0, offsetY: -bounce * 10, scaleX: 1 - bounce * 0.03, scaleY: 1 + bounce * 0.04,
        rotation: 0,
      });
    }
    const burstStart = vfx.length;
    radialBurst(vfx, "critter", battle.phaseTicks, 7, 9, 138, 36, reducedMotion);
    for (let i = burstStart; i < vfx.length; i += 1) {
      const p = vfx[i];
      if (p === undefined) continue;
      const dist = Math.hypot(p.offsetX, p.offsetY);
      if (dist > 0.01 && dist < 118) {
        const lift = 118 / dist;
        p.offsetX *= lift;
        p.offsetY *= lift;
      }
    }
  }
  if (battle.phase === "soothed" || battle.phase === "reward") {
    const soothed = battle.phase === "soothed";
    for (let i = 0; i < 8; i += 1) {
      const tint = RELIEF_PETALS[i % RELIEF_PETALS.length] ?? 0xa8e6cf;
      const scale = 0.44 + (i % 3) * 0.14;
      const baseX = soothed
        ? (i % 2 === 0 ? -1 : 1) * (116 + (Math.floor(i / 2) % 2) * 32)
        : ((i % 4) - 1.5) * 44;
      if (reducedMotion) {
        emitVfx(vfx, {
          texture: "petal", anchor: "critter", offsetX: baseX,
          offsetY: -12 - Math.floor(i / 4) * 42 - (i % 2) * 14, scale, alpha: 0.72, tint,
        });
        continue;
      }
      const cycle = ((tick + i * 8 + 4) % 64) / 64;
      emitVfx(vfx, {
        texture: "petal", anchor: "critter",
        offsetX: baseX + Math.sin(cycle * Math.PI * 2 + i * 1.4) * 18,
        offsetY: 38 - cycle * 155, scale, rotation: Math.sin(cycle * Math.PI * 2 + i) * 0.65,
        alpha: 0.78 * Math.sin(cycle * Math.PI), tint,
      });
    }
  }
  return { critter, auraScaleBoost };
}

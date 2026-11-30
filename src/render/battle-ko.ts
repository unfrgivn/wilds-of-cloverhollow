import type { Battle, BattleView } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";
import type { MotionPose } from "./motion";

// Species whose `chaos_burst_01` art drops the chaos spiral eyes present in `chaos_idle_01`.
export const BURST_FRAME_DROPS_SPIRAL_EYES: ReadonlySet<string> = new Set([
  "crab", "echo-fox", "moon-owl", "penguin", "principal",
  "quartz-badger", "ski-captain", "star-moth",
]);

export type RestingBattleFrame = {
  sheet: string;
  animation: string;
  mirror: boolean;
};

const KO_DUST_TINT = 0xe8d9c4;
const KO_ZZZ_PERIOD = 90;

const ZZZ_PHASE_OFFSETS: Readonly<Record<string, number>> = {
  fae: 0,
  maddie: 23,
  sue: 47,
  jordan: 71,
};

/**
 * Selects the fallen-down battle sprite sheet and animation frame for a 0-HP
 * resting party member so KO'd allies collapse visibly on the stage.
 */
export function resolveRestingBattleFrame(
  actorId: string,
  justFellTicks: number | null,
): RestingBattleFrame {
  const staggering = justFellTicks !== null && justFellTicks < 10;
  if (actorId === "fae") {
    return {
      sheet: "fae-faint-sheet",
      animation: staggering ? "faint_kneel" : "faint_down",
      mirror: false,
    };
  }
  if (actorId === "maddie") {
    return {
      sheet: "maddie-poses",
      animation: "pose_nap",
      mirror: true,
    };
  }
  return {
    sheet: `${actorId}-poses`,
    animation: staggering ? "pose_shock" : "pose_sit",
    mirror: false,
  };
}

/**
 * Computes the fall-down drop, landing squash bounce, and gentle settled rest
 * breathing pose for a 0-HP party member on the battle stage.
 */
export function computeRestingBattlePose(
  actorId: string,
  tick: number,
  justFellTicks: number | null,
  reducedMotion = false,
): MotionPose {
  const isSlump = actorId === "sue" || actorId === "jordan";
  const settledOffsetY = isSlump ? 8 : 0;
  const settledRotation = isSlump ? -0.24 : 0;

  if (!reducedMotion && justFellTicks !== null && justFellTicks >= 0 && justFellTicks < 22) {
    if (justFellTicks < 10) {
      const u = justFellTicks / 10;
      const sway = Math.sin(u * Math.PI * 0.5);
      return {
        offsetX: -7 * sway,
        offsetY: settledOffsetY * u * 0.5,
        scaleX: 1 + 0.04 * u,
        scaleY: 1 - 0.05 * u,
        rotation: (isSlump ? -0.14 : -0.06) * sway,
      };
    }
    const t = (justFellTicks - 10) / 12;
    const decay = (1 - t) * (1 - t);
    return {
      offsetX: -3 * decay,
      offsetY: settledOffsetY + 2 * decay,
      scaleX: 1 + 0.09 * decay,
      scaleY: 1 - 0.12 * decay,
      rotation: settledRotation,
    };
  }

  const breath = reducedMotion ? 0 : 0.01 * Math.sin(tick / 28);
  return {
    offsetX: 0,
    offsetY: settledOffsetY,
    scaleX: 1 - breath * 0.5,
    scaleY: 1 + breath,
    rotation: settledRotation,
  };
}

/**
 * Emits soft landing dust puffs (ticks 8..16 of falling) and gentle floating
 * `emoteZzz` sleep particles above a 0-HP resting party member.
 */
export function emitRestingBattleVfx(
  actorId: string,
  tick: number,
  justFellTicks: number | null,
  reducedMotion = false,
): BattleVfxParticle[] {
  if (reducedMotion) return [];
  const particles: BattleVfxParticle[] = [];
  const anchor = actorId === "fae" ? "fae" : "party";
  const actorField = actorId === "fae" ? {} : { actorId };

  if (justFellTicks !== null && justFellTicks >= 8 && justFellTicks <= 16) {
    const u = (justFellTicks - 8) / 8;
    const dustY = (actorId === "fae" ? 56 : 44) - u * 6;
    for (const side of [-1, 1] as const) {
      particles.push({
        texture: "puff",
        blend: "normal",
        anchor,
        ...actorField,
        offsetX: side * (18 + u * 26),
        offsetY: dustY,
        scaleX: 0.56 + u * 0.28,
        scaleY: 0.44 + u * 0.2,
        rotation: side * (0.16 + u * 0.18),
        alpha: 0.72 * (1 - u * 0.7),
        tint: KO_DUST_TINT,
      });
    }
  }

  const phaseOffset = ZZZ_PHASE_OFFSETS[actorId] ?? 15;
  const zCycle = (((tick + phaseOffset) % KO_ZZZ_PERIOD) + KO_ZZZ_PERIOD) % KO_ZZZ_PERIOD /
    KO_ZZZ_PERIOD;
  const zFade = Math.sin((0.1 + zCycle * 0.85) * Math.PI);
  const zScale = 0.52 + zCycle * 0.18;
  const zBaseY = actorId === "maddie" ? 8 : -8;
  particles.push({
    texture: "emoteZzz",
    blend: "normal",
    anchor,
    ...actorField,
    offsetX: 12 + Math.sin(zCycle * Math.PI * 2) * 6,
    offsetY: zBaseY - zCycle * 34,
    scaleX: zScale,
    scaleY: zScale,
    rotation: Math.sin(zCycle * Math.PI * 2) * 0.08,
    alpha: 0.82 * zFade,
    tint: 0xffffff,
  });

  return particles;
}

/** Overrides battle poses and appends landing dust / Zzz VFX for 0-HP resting allies. */
export function applyRestingBattleKo(
  battle: Battle,
  view: BattleView | null,
  tick: number,
  partyIds: readonly string[],
  fae: MotionPose,
  tintFlash: number,
  party: Record<string, MotionPose>,
  vfx: BattleVfxParticle[],
  reducedMotion: boolean,
): { fae: MotionPose; tintFlash: number } {
  const restingIds = new Set(
    (view?.partyVitals ?? []).filter((member) => member.resting).map((member) => member.id),
  );
  const burstTargetId = battle.phase === "burstResult" ? (view?.burstTargetId ?? null) : null;
  let nextFae = fae;
  let nextFlash = tintFlash;
  if (restingIds.has("fae")) {
    const justFell = burstTargetId === "fae" ? battle.phaseTicks : null;
    nextFae = computeRestingBattlePose("fae", tick, justFell, reducedMotion);
    if (burstTargetId !== "fae") nextFlash = 0;
    vfx.push(...emitRestingBattleVfx("fae", tick, justFell, reducedMotion));
  }
  for (const id of partyIds) {
    if (!restingIds.has(id)) continue;
    const justFell = burstTargetId === id ? battle.phaseTicks : null;
    party[id] = computeRestingBattlePose(id, tick, justFell, reducedMotion);
    vfx.push(...emitRestingBattleVfx(id, tick, justFell, reducedMotion));
  }
  return { fae: nextFae, tintFlash: nextFlash };
}


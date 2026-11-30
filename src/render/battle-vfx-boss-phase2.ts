import type { Battle, BattleView } from "../core";
import type { BattleVfxBlend, BattleVfxParticle, BattleVfxTexture } from "./battle-vfx";

export type BossPhase2AuraStyle =
  | "starlight" | "tidal" | "blizzard" | "fiesta" | "studio" | "mystery";

export const ENCORE_STAGE_AURA_TINTS: readonly [number, number, number] = [
  0xc9a8ff,
  0xffe478,
  0xa8e0ff,
];

const BOSS_PHASE2_AURA_STYLES: Readonly<Record<string, BossPhase2AuraStyle>> = {
  "dream-stag": "starlight", "quartz-guardian": "starlight", "moon-owl": "starlight",
  lifeguard: "tidal", "harbor-master": "tidal", "glass-sculptor": "tidal", gull: "tidal",
  "lodge-keeper": "blizzard", "ski-captain": "blizzard",
  "arcade-keeper": "fiesta", "taco-chef": "fiesta", "gym-pup": "fiesta", coach: "fiesta",
  "art-teacher": "studio", principal: "studio", custodian: "studio", "mill-keeper": "studio",
  "hooded-kid": "mystery",
};

/** Maps every Cloverhollow boss ID to its signature Phase-2 watercolor aura style. */
export function bossPhase2AuraStyle(bossId: string): BossPhase2AuraStyle {
  return BOSS_PHASE2_AURA_STYLES[bossId] ?? "starlight";
}

type Phase2Tints = { waveATint: number; waveBTint: number; spotlightTint: number };

function pushAura(
  vfx: BattleVfxParticle[], texture: BattleVfxTexture, blend: BattleVfxBlend,
  offsetX: number, offsetY: number, scaleX: number, scaleY: number,
  rotation: number, alpha: number, tint: number,
): void {
  vfx.push({
    texture, blend, anchor: "critter",
    offsetX, offsetY, scaleX, scaleY, rotation, alpha, tint,
  });
}

function emitOrbitSparkles(
  vfx: BattleVfxParticle[], palette: readonly [number, number, number],
  count: number, rx: number, baseAngle: number, speed: number,
  spinRate: number, breathe: boolean, tick: number, reducedMotion: boolean,
): void {
  const orbit = reducedMotion ? 0 : tick * speed;
  for (let i = 0; i < count; i += 1) {
    const angle = baseAngle + (i / count) * Math.PI * 2 + orbit;
    const rad = breathe && !reducedMotion ? 1 + 0.06 * Math.sin(tick * 0.14 + i) : 1;
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.24 + i * 1.4);
    const scale = 0.72 + (i % 2) * 0.16 + twinkle * 0.14;
    pushAura(
      vfx, "sparkle", "normal", Math.cos(angle) * rx * rad, -8 + Math.sin(angle) * 82 * rad,
      scale, scale, reducedMotion ? 0 : tick * spinRate + i * 0.8,
      0.9 + twinkle * 0.1, palette[i % 3] ?? palette[0],
    );
  }
}

function emitFlankSparkles(
  vfx: BattleVfxParticle[], palette: readonly [number, number, number],
  slots: readonly (readonly [number, number])[], bounce: boolean,
  tick: number, reducedMotion: boolean,
): void {
  for (let i = 0; i < slots.length; i += 1) {
    const [bx, by] = slots[i] ?? [88, -32];
    const twinkle = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.26 + i * 1.5);
    const dx = reducedMotion ? 0 : Math.sin(tick * 0.12 + i * 1.7) * (bounce ? 5 : 4);
    const dy = reducedMotion ? 0
      : bounce ? -Math.abs(Math.sin(tick * 0.22 + i * 1.1)) * 10
        : Math.cos(tick * 0.13 + i * 1.6) * 6;
    const scale = (bounce ? 0.8 : 0.72) + (i % 2) * 0.16 + twinkle * 0.14;
    pushAura(
      vfx, "sparkle", "normal", bx + dx, by + dy, scale, scale,
      reducedMotion ? 0 : tick * (bounce ? 0.09 : 0.06) + i * 0.9,
      0.92 + twinkle * 0.08, palette[i % 3] ?? palette[0],
    );
  }
}

function emitRibbonStyle(
  vfx: BattleVfxParticle[], tints: Phase2Tints, studio: boolean,
  tick: number, reducedMotion: boolean,
): void {
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.11);
  const drift = reducedMotion ? 0 : Math.sin(tick * 0.08) * 7;
  const wave = reducedMotion ? 0 : Math.cos(tick * 0.1) * 4;
  const sway = reducedMotion ? 0 : Math.sin(tick * 0.09) * 0.06;
  pushAura(
    vfx, "softGlow", "add", 0, studio ? -68 : -16,
    (studio ? 1.56 : 1.72) + pulse * 0.14, (studio ? 0.88 : 1.36) + pulse * 0.1,
    0, (studio ? 0.28 : 0.26) + pulse * 0.06, tints.spotlightTint,
  );
  pushAura(
    vfx, "mistWisp", "normal", (studio ? -62 : -52) + drift, (studio ? -46 : 40) + wave,
    studio ? 0.84 : 0.92, studio ? 0.36 : 0.38,
    reducedMotion ? 0 : (studio ? -0.26 : -0.18) + sway, 0.68 + pulse * 0.12, tints.waveATint,
  );
  pushAura(
    vfx, "mistWisp", "normal", (studio ? 64 : 52) - drift, (studio ? 38 : 48) - wave,
    studio ? 0.86 : 0.92, studio ? 0.36 : 0.38,
    reducedMotion ? 0 : (studio ? 0.22 : 0.18) - sway, 0.66 + pulse * 0.12, tints.waveBTint,
  );
  const slots: readonly (readonly [number, number])[] = studio
    ? [[-92, -54], [92, -56], [-84, 24], [86, 18]]
    : [[-90, -54], [92, -42], [-82, 22], [86, 18]];
  const palette: readonly [number, number, number] = studio
    ? [tints.waveBTint, tints.spotlightTint, tints.waveATint]
    : [tints.spotlightTint, tints.waveATint, tints.waveBTint];
  emitFlankSparkles(vfx, palette, slots, false, tick, reducedMotion);
}

/**
 * Emits a Dream Memory Shrine Starlight Encore aura around `anchor: "critter"`
 * scaling cleanly across 1★ (`3`), 2★ (`6`), and 3★ (`9` Grand Encore) Star
 * Challenges while keeping the boss's face unobstructed. Emits 0 particles for
 * non-Encore fights, 0-star Practice, or settled/exit/defeat phases.
 */
export function emitEncoreStageAuraVfx(
  vfx: BattleVfxParticle[],
  battle: Pick<Battle, "phase" | "encore">,
  tick: number,
  reducedMotion = false,
): void {
  const encore = battle.encore;
  if (
    encore === undefined || encore.modifiers.length === 0 ||
    battle.phase === "soothed" || battle.phase === "reward" ||
    battle.phase === "rest" || battle.phase === "run"
  ) return;
  const stars = Math.min(3, encore.modifiers.length);
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.1);
  pushAura(
    vfx, "softGlow", "add", 0, -12,
    (1.42 + stars * 0.12) + pulse * 0.12, (1.2 + stars * 0.08) + pulse * 0.08,
    0, (0.2 + stars * 0.03) + pulse * 0.05, ENCORE_STAGE_AURA_TINTS[0],
  );
  if (stars === 1) {
    emitFlankSparkles(
      vfx, ENCORE_STAGE_AURA_TINTS, [[-86, -34], [86, -34]], false, tick, reducedMotion,
    );
    return;
  }
  const sway = reducedMotion ? 0 : Math.sin((tick + 12) * 0.04) * 0.05;
  if (stars === 2) {
    pushAura(
      vfx, "energyRing", "normal", 0, 116,
      1.56 + pulse * 0.1, 0.52 + pulse * 0.04, sway,
      0.84 + pulse * 0.12, ENCORE_STAGE_AURA_TINTS[0],
    );
    emitFlankSparkles(
      vfx, ENCORE_STAGE_AURA_TINTS,
      [[-90, -48], [90, -48], [-82, 22], [82, 22]], false, tick, reducedMotion,
    );
    return;
  }
  pushAura(
    vfx, "energyRing", "normal", 0, 116,
    1.78 + pulse * 0.12, 0.58 + pulse * 0.04, sway,
    0.86 + pulse * 0.12, ENCORE_STAGE_AURA_TINTS[0],
  );
  pushAura(
    vfx, "energyRing", "add", 0, 116,
    1.34 + pulse * 0.08, 0.44 + pulse * 0.03, -sway,
    0.88 + pulse * 0.12, ENCORE_STAGE_AURA_TINTS[1],
  );
  emitOrbitSparkles(
    vfx, ENCORE_STAGE_AURA_TINTS, 6, 102, -Math.PI * 0.5, 0.03, 0.06, true, tick, reducedMotion,
  );
}

/**
 * Emits a bespoke Phase-2 watercolor aura around `anchor: "critter"` for all 18 bosses
 * while keeping the boss's face unobstructed. Outside Phase 2, delegates to
 * `emitEncoreStageAuraVfx` so 1★–3★ Dream Memory Shrine rematches glow cleanly.
 */
export function emitBossPhase2AuraVfx(
  vfx: BattleVfxParticle[], battle: Pick<Battle, "phase" | "encore">,
  view: Pick<BattleView, "bossPhase2"> | null, tick: number, reducedMotion = false,
): void {
  if (
    battle.phase === "soothed" || battle.phase === "reward" ||
    battle.phase === "rest" || battle.phase === "run"
  ) return;
  const phase2 = view?.bossPhase2;
  if (phase2 === null || phase2 === undefined) {
    emitEncoreStageAuraVfx(vfx, battle, tick, reducedMotion);
    return;
  }
  const style = bossPhase2AuraStyle(phase2.bossId);
  if (style === "tidal" || style === "studio") {
    emitRibbonStyle(vfx, phase2, style === "studio", tick, reducedMotion);
    return;
  }
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.12);
  if (style === "fiesta") {
    const bounce = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.2);
    pushAura(
      vfx, "softGlow", "add", 0, -82, 1.5 + pulse * 0.16, 0.72 + pulse * 0.08,
      0, 0.26 + pulse * 0.06, phase2.spotlightTint,
    );
    pushAura(
      vfx, "energyRing", "normal", 0, 112, 2.75 + bounce * 0.18, 0.68 + bounce * 0.06,
      0, 0.86 + bounce * 0.12, phase2.waveBTint,
    );
    emitFlankSparkles(
      vfx, [phase2.waveATint, phase2.waveBTint, phase2.spotlightTint],
      [[-100, -56], [102, -50], [-94, 24], [96, 26]], true, tick, reducedMotion,
    );
    return;
  }
  const blizzard = style === "blizzard";
  const mystery = style === "mystery";
  pushAura(
    vfx, "softGlow", "add", 0, blizzard ? -86 : mystery ? -82 : -90,
    (mystery ? 1.54 : 1.48) + pulse * 0.14, 0.72 + pulse * 0.08,
    0, (mystery ? 0.28 : 0.24) + pulse * 0.06, phase2.spotlightTint,
  );
  pushAura(
    vfx, "energyRing", "normal", 0, 112,
    2.82 + pulse * 0.16, 0.7 + pulse * 0.06,
    0, (mystery || blizzard ? 0.88 : 0.84) + pulse * 0.1, phase2.waveATint,
  );
  const palette: readonly [number, number, number] = mystery
    ? [phase2.waveATint, phase2.waveBTint, phase2.spotlightTint]
    : blizzard ? [phase2.spotlightTint, phase2.waveATint, phase2.waveBTint]
      : [phase2.spotlightTint, phase2.waveBTint, phase2.waveATint];
  emitOrbitSparkles(
    vfx, palette, mystery ? 4 : 5, blizzard ? 106 : 104,
    mystery ? Math.PI * 0.25 : -Math.PI * 0.5, blizzard ? -0.042 : mystery ? -0.04 : 0.036,
    blizzard ? 0.08 : mystery ? -0.07 : 0.06, blizzard, tick, reducedMotion,
  );
}

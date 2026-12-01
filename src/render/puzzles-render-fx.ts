import { Sprite, type Graphics, type Texture } from "pixi.js";
import {
  isPuzzleSolved, lanternTierBonuses, mirrorOrientation, type Area, type Point,
  type PrismEmitterDef, type PrismMirrorDef, type PrismReceiverDef, type ResonanceBellDef,
  type State, type World,
} from "../core";
import {
  BEAM_GLOW_POOL_SIZE, evaluateSolveBurstParticles, goalAnchor, LANTERN_BEAM_COLOR, LASSO_RAINBOW,
  mirrorArms, NOTE_COLORS, polygonCenter, prismBeamColor, pushableFrame, SOLAR_BEAM_COLOR,
  SOLVE_BURST_TICKS, SOLVE_SPARKLE_COUNT, SPARKLE_TINTS, type PrismBeamsSnapshot,
  type SolveBurstParticle,
} from "./puzzles-render-geom";

export {
  BEAM_GLOW_POOL_SIZE, evaluateSolveBurstParticles, goalAnchor, LANTERN_BEAM_COLOR, LASSO_RAINBOW,
  mirrorArms, NOTE_COLORS, polygonCenter, prismBeamColor, pushableFrame, SOLAR_BEAM_COLOR,
  SOLVE_BURST_TICKS, SOLVE_SPARKLE_COUNT, SPARKLE_TINTS, type PrismBeamsSnapshot,
  type SolveBurstParticle,
};

export type PuzzleFxDrawContext = {
  beamGraphics: Graphics; lassoGraphics: Graphics;
  beamGlowPool: readonly Sprite[]; solveSparklePool: readonly Sprite[];
  crystals: readonly { kind: "emitter" | "receiver"; def: PrismEmitterDef | PrismReceiverDef }[];
  mirrors: readonly { def: PrismMirrorDef }[]; bells: readonly { def: ResonanceBellDef }[];
  grappleCount: number;
};

export function placeShadow(
  shadow: Sprite, x: number, y: number, width: number, height: number, alpha: number,
): void {
  shadow.position.set(x, y + 1); shadow.width = width; shadow.height = height; shadow.alpha = alpha;
}

export function createFxSprite(texture: Texture, label: string, tint = 0xffffff): Sprite {
  const sprite = new Sprite(texture);
  sprite.label = label; sprite.anchor.set(0.5); sprite.blendMode = "add";
  sprite.tint = tint; sprite.visible = false;
  return sprite;
}

export function drawPrismBeams(
  beamGraphics: Graphics, beamGlowPool: readonly Sprite[], area: Area, state: State,
  beams: PrismBeamsSnapshot, crystals: PuzzleFxDrawContext["crystals"],
  mirrors: PuzzleFxDrawContext["mirrors"], pulse: number,
): number {
  let glowUsed = 0;
  const placeGlow = (x: number, y: number, scale: number, tint: number, alphaVal: number) => {
    const sprite = beamGlowPool[glowUsed];
    if (sprite === undefined) return;
    glowUsed += 1; sprite.visible = true; sprite.position.set(x, y);
    sprite.scale.set(scale); sprite.tint = tint; sprite.alpha = alphaVal;
  };
  const lanternBonus = lanternTierBonuses(state);
  const beamWidth = Math.round(12 * lanternBonus.beamWidthScale);
  const beamAlpha = 0.55 + lanternBonus.shimmerPulse * 0.12;
  const glowScaleBase = 0.56 + lanternBonus.shimmerPulse * 0.16;

  for (const seg of beams.segments) {
    const x1 = seg.from.x, y1 = seg.from.y - 24, x2 = seg.to.x, y2 = seg.to.y - 24;
    const beamColor = prismBeamColor(seg, lanternBonus.spotlightTint);
    const coreColor = seg.requiresLantern === true ? 0xeefcff : 0xfff8dc;
    const glowTint = seg.requiresLantern === true ? 0xd4b6ff : SOLAR_BEAM_COLOR;
    beamGraphics
      .moveTo(x1, y1).lineTo(x2, y2)
      .stroke({ width: beamWidth, color: beamColor, alpha: beamAlpha, cap: "round" })
      .moveTo(x1, y1).lineTo(x2, y2)
      .stroke({ width: 4, color: coreColor, alpha: 0.92, cap: "round" });
    placeGlow(x2, y2, glowScaleBase + 0.1 * pulse, glowTint, 0.55 + 0.15 * pulse);
  }
  for (const { kind, def } of crystals) {
    const lit = kind === "emitter"
      ? beams.activeEmitters.includes(def.id) : beams.energizedReceivers.includes(def.id);
    if (lit) {
      const emitterTint =
        "requiresLantern" in def && def.requiresLantern === true ? 0xd8a8ff : SOLAR_BEAM_COLOR;
      placeGlow(
        def.x, def.y - 24, 0.85 + 0.14 * pulse,
        kind === "emitter" ? emitterTint : 0xffe694, 0.45 + 0.2 * pulse,
      );
    }
  }
  for (const { def } of mirrors) {
    const [a, b] = mirrorArms(mirrorOrientation(area, state, def));
    const cx = def.x, cy = def.y - 26, len = 18;
    beamGraphics
      .moveTo(cx + a.x * len, cy + a.y * len).lineTo(cx, cy)
      .lineTo(cx + b.x * len, cy + b.y * len)
      .stroke({ width: 5, color: 0xffe28a, alpha: 0.88, cap: "round", join: "round" })
      .moveTo(cx + a.x * len, cy + a.y * len).lineTo(cx, cy)
      .lineTo(cx + b.x * len, cy + b.y * len)
      .stroke({ width: 2.2, color: 0xc2f7ff, alpha: 0.96, cap: "round", join: "round" })
      .circle(cx + a.x * len, cy + a.y * len, 3.2).fill({ color: 0xeefcff, alpha: 0.95 })
      .circle(cx + b.x * len, cy + b.y * len, 3.2).fill({ color: 0xeefcff, alpha: 0.95 });
  }
  for (let i = glowUsed; i < beamGlowPool.length; i += 1) {
    const sprite = beamGlowPool[i]; if (sprite !== undefined) sprite.visible = false;
  }
  return glowUsed;
}

export function drawFluteResonance(
  beamGraphics: Graphics, world: World, area: Area, state: State,
  bells: PuzzleFxDrawContext["bells"], pulse: number, reducedMotion: boolean,
): void {
  const solvedBells = state.puzzleArea?.solvedBells ?? [];
  for (const { def } of bells) {
    const bellSolved =
      solvedBells.includes(def.id) ||
      (area.puzzles?.goals ?? []).some(
        (g) => (g.requireBells ?? []).includes(def.id) && isPuzzleSolved(world, state, g.id),
      );
    if (bellSolved) {
      const cx = def.x, cy = def.y - 34;
      beamGraphics
        .circle(cx, cy, 24 + (reducedMotion ? 0 : 2.8 * pulse))
        .stroke({ width: 3.0, color: 0xffe58a, alpha: 0.58 + 0.18 * pulse })
        .circle(cx, cy, 17 + (reducedMotion ? 0 : 1.6 * pulse))
        .stroke({ width: 1.8, color: 0xfff8dc, alpha: 0.72 + 0.15 * pulse });
    }
    const startX = def.x - ((def.sequence.length - 1) * 14) * 0.5;
    for (let i = 0; i < def.sequence.length; i += 1) {
      const note = def.sequence[i];
      if (note === undefined) continue;
      const bob = reducedMotion ? 0 : Math.sin(state.tick * 0.08 + i * 1.1) * 2.4;
      const dotX = startX + i * 14;
      const dotY = def.y - 68 + bob;
      beamGraphics
        .circle(dotX, dotY, 5.4).fill({ color: 0x47321f, alpha: bellSolved ? 0.55 : 0.85 })
        .circle(dotX, dotY, 4.0).fill({
          color: bellSolved ? 0xffe58a : NOTE_COLORS[note],
          alpha: bellSolved ? 0.68 + 0.2 * pulse : 0.96,
        });
    }
  }
}

export function drawSolveBurst(
  solveSparklePool: readonly Sprite[], area: Area, state: State,
  paused: boolean, reducedMotion: boolean,
): boolean {
  const solved = state.puzzleArea?.lastSolved;
  const age = solved === undefined ? -1 : state.tick - solved.tick;
  if (solved === undefined || paused || age < 0 || age >= SOLVE_BURST_TICKS) {
    for (const sp of solveSparklePool) sp.visible = false;
    return false;
  }
  const center = goalAnchor(area, state, solved.id);
  const particles = evaluateSolveBurstParticles(
    center, age, solveSparklePool.length, reducedMotion,
  );
  for (let i = 0; i < solveSparklePool.length; i += 1) {
    const sp = solveSparklePool[i];
    const particle = particles[i];
    if (sp === undefined) continue;
    if (particle === undefined) { sp.visible = false; continue; }
    sp.visible = true;
    sp.position.set(particle.x, particle.y);
    sp.scale.set(particle.scale);
    sp.rotation = particle.rotation;
    sp.tint = particle.tint;
    sp.alpha = particle.alpha;
  }
  return particles.length > 0;
}

export function drawLassoArc(
  lassoGraphics: Graphics, lasso: NonNullable<NonNullable<State["puzzleArea"]>["lasso"]>,
  player: Point, tick: number, reducedMotion: boolean,
): void {
  const progress = Math.min(1, (lasso.tick + 1) / Math.max(1, lasso.duration));
  const reach = lasso.kind === "swing" ? 1
    : progress < 0.38 ? 0.48 + (progress / 0.38) * 0.52 : 1 - ((progress - 0.38) / 0.62) * 0.18;
  const fromX = lasso.kind === "swing" ? player.x : lasso.from.x;
  const fromY = (lasso.kind === "swing" ? player.y : lasso.from.y) - 24;
  const tipX = fromX + (lasso.to.x - fromX) * reach;
  const tipY = fromY + (lasso.to.y - 22 - fromY) * reach;
  const ctrlX = (fromX + tipX) * 0.5;
  const ctrlY = (fromY + tipY) * 0.5 - 32 * Math.sin(Math.min(1, progress * 1.15) * Math.PI);
  lassoGraphics.moveTo(fromX, fromY).quadraticCurveTo(ctrlX, ctrlY, tipX, tipY)
    .stroke({ width: 15, color: 0x47321f, alpha: 0.38, cap: "round" });
  for (let b = 0; b < LASSO_RAINBOW.length; b += 1) {
    const offset = (b - 2) * 2.2;
    lassoGraphics.moveTo(fromX, fromY + offset)
      .quadraticCurveTo(ctrlX, ctrlY + offset, tipX, tipY + offset)
      .stroke({ width: 3.2, color: LASSO_RAINBOW[b] ?? 0xfff59d, alpha: 0.96, cap: "round" });
  }
  const spin = reducedMotion ? 0 : tick * 0.45;
  const rx = 12 + Math.cos(spin) * 2.5, ry = 7 + Math.sin(spin) * 1.6;
  lassoGraphics.ellipse(tipX, tipY, rx, ry).stroke({ width: 3.4, color: 0xf5cb5c, alpha: 0.95 })
    .ellipse(tipX, tipY, rx * 0.84, ry * 0.84).stroke({ width: 1.6, color: 0xfff8dc, alpha: 0.95 });
}

export function drawPuzzleFx(
  ctx: PuzzleFxDrawContext, world: World, area: Area, state: State,
  beams: PrismBeamsSnapshot, pulse: number, paused: boolean, reducedMotion: boolean,
): boolean {
  ctx.beamGraphics.clear();
  ctx.lassoGraphics.clear();
  const glowUsed = drawPrismBeams(
    ctx.beamGraphics, ctx.beamGlowPool, area, state, beams, ctx.crystals, ctx.mirrors, pulse,
  );
  drawFluteResonance(ctx.beamGraphics, world, area, state, ctx.bells, pulse, reducedMotion);
  const lasso = state.puzzleArea?.lasso;
  if (lasso !== undefined) {
    drawLassoArc(ctx.lassoGraphics, lasso, state.player, state.tick, reducedMotion);
  }
  const sparkleActive = drawSolveBurst(ctx.solveSparklePool, area, state, paused, reducedMotion);
  return (
    beams.segments.length > 0 || ctx.mirrors.length > 0 || ctx.bells.length > 0 ||
    ctx.grappleCount > 0 || glowUsed > 0 || lasso !== undefined || sparkleActive
  );
}

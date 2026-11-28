import { CanvasSource, Container, Sprite, Texture } from "pixi.js";
import type { Point } from "../core";
import type { VfxTextures } from "./vfx-textures";

export const GUIDING_BUTTERFLY_DURATION_MS = 4000;
export const GUIDING_BUTTERFLY_MAX_REACH = 420;
export const GUIDING_BUTTERFLY_REDUCED_REACH = 240;

const LAUNCH_END = 0.58;
const HOVER_END = 0.82;
const REDUCED_FADE_START = 0.85;
const TRAIL_POOL_SIZE = 10;
const TRAIL_STEP_MS = 105;
const BUTTERFLY_BASE_SCALE = 0.82;

export type GuidingButterflyFlight = {
  origin: Point;
  target: Point;
  area: string;
  targetArea: string;
  complete: boolean;
  startMs: number;
  durationMs: number;
};

export type GuidingButterflySample = {
  active: boolean;
  progress: number;
  x: number;
  y: number;
  alpha: number;
  wingScaleX: number;
  rotation: number;
  haloAlpha: number;
  haloScale: number;
  twinkle: number;
  reducedMotion: boolean;
};

export type GuidingButterflyRenderInfo = {
  active: boolean;
  area: string;
  targetArea: string;
  complete: boolean;
  reducedMotion: boolean;
  x: number;
  y: number;
  progress: number;
};

export type GuidingButterflySummonMeta = {
  area: string;
  targetArea: string;
  complete: boolean;
  nowMs?: number;
  durationMs?: number;
};

/**
 * Computes the destination point of the Guiding Butterfly's arc.
 * Clamps long outdoor vectors to `maxReach` along the exact heading so Fae
 * sees the complete arc and welcoming hover without the butterfly leaving view.
 */
export function computeButterflyDestination(
  origin: Point,
  target: Point,
  complete: boolean,
  maxReach = GUIDING_BUTTERFLY_MAX_REACH,
): Point {
  if (complete) return { x: origin.x, y: origin.y - 26 };
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= maxReach || distance === 0) {
    return { x: target.x, y: target.y };
  }
  const scale = maxReach / distance;
  return { x: origin.x + dx * scale, y: origin.y + dy * scale };
}

function easeLaunchArc(t: number): number {
  const smooth = t * t * (3 - 2 * t);
  const inv = 1 - t;
  const easeOut = 1 - inv * inv * inv;
  return 0.45 * smooth + 0.55 * easeOut;
}

/**
 * Pure deterministic sampler for the Guiding Butterfly's position, wing beat,
 * golden halo, and twinkle across normal motion and Reduced Motion beacon mode.
 */
export function sampleGuidingButterfly(
  flight: GuidingButterflyFlight,
  nowMs: number,
  reducedMotion: boolean,
): GuidingButterflySample {
  const elapsed = nowMs - flight.startMs;
  if (flight.durationMs <= 0 || elapsed < 0 || elapsed >= flight.durationMs) {
    return {
      active: false,
      progress: 0,
      x: flight.origin.x,
      y: flight.origin.y,
      alpha: 0,
      wingScaleX: 1,
      rotation: 0,
      haloAlpha: 0,
      haloScale: 1,
      twinkle: 0,
      reducedMotion,
    };
  }

  const progress = elapsed / flight.durationMs;

  if (reducedMotion) {
    const beacon = computeButterflyDestination(
      flight.origin,
      flight.target,
      flight.complete,
      GUIDING_BUTTERFLY_REDUCED_REACH,
    );
    const alpha =
      progress <= REDUCED_FADE_START
        ? 1
        : Math.max(0, 1 - (progress - REDUCED_FADE_START) / (1 - REDUCED_FADE_START));
    return {
      active: true,
      progress,
      x: beacon.x,
      y: beacon.y,
      alpha,
      wingScaleX: 1,
      rotation: 0,
      haloAlpha: 0.72,
      haloScale: 1.06,
      twinkle: 0.85,
      reducedMotion: true,
    };
  }

  const tSec = elapsed / 1000;

  if (flight.complete) {
    const cx = flight.origin.x;
    const cy = flight.origin.y - 30;
    const fadeIn = Math.min(1, progress / 0.08);
    const fadeOut = progress > 0.8 ? Math.max(0, 1 - (progress - 0.8) / 0.2) : 1;
    const lift = progress > 0.8 ? ((progress - 0.8) / 0.2) * 16 : 0;
    const twinkle = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(tSec * Math.PI * 2 * 3.5));
    return {
      active: true,
      progress,
      x: cx + Math.sin(tSec * Math.PI * 1.4) * 26,
      y: cy + Math.sin(tSec * Math.PI * 2.8) * 11 - lift,
      alpha: fadeIn * fadeOut,
      wingScaleX: 0.34 + 0.66 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 9)),
      rotation: Math.cos(tSec * Math.PI * 1.4) * 0.22,
      haloAlpha: 0.58 + 0.22 * twinkle,
      haloScale: 1 + 0.16 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  const dest = computeButterflyDestination(
    flight.origin,
    flight.target,
    false,
    GUIDING_BUTTERFLY_MAX_REACH,
  );
  const dx = dest.x - flight.origin.x;
  const dy = dest.y - flight.origin.y;
  const distance = Math.hypot(dx, dy);
  const nx = distance > 1 ? -dy / distance : 0;
  const ny = distance > 1 ? dx / distance : 0;
  const ctrlX = (flight.origin.x + dest.x) * 0.5 + nx * 16;
  const ctrlY = (flight.origin.y + dest.y) * 0.5 + ny * 16 - 88;

  if (progress < LAUNCH_END) {
    const u = progress / LAUNCH_END;
    const e = easeLaunchArc(u);
    const inv = 1 - e;
    const bx = inv * inv * flight.origin.x + 2 * inv * e * ctrlX + e * e * dest.x;
    const by = inv * inv * flight.origin.y + 2 * inv * e * ctrlY + e * e * dest.y;
    const bobAmp = Math.sin(Math.PI * u);
    const tx = 2 * inv * (ctrlX - flight.origin.x) + 2 * e * (dest.x - ctrlX);
    const ty = 2 * inv * (ctrlY - flight.origin.y) + 2 * e * (dest.y - ctrlY);
    const rawTilt = Math.atan2(ty, Math.abs(tx) + 60) * 0.45 + (tx < 0 ? -0.1 : 0.1);
    const rotation = Math.max(-0.34, Math.min(0.34, rawTilt));
    const twinkle = 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(tSec * Math.PI * 2 * 4));
    return {
      active: true,
      progress,
      x: bx + Math.sin(tSec * Math.PI * 2 * 2.2) * 5 * bobAmp,
      y: by + Math.sin(tSec * Math.PI * 2 * 3.4) * 7 * bobAmp,
      alpha: Math.min(1, progress / 0.06),
      wingScaleX: 0.34 + 0.66 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 9)),
      rotation,
      haloAlpha: 0.56 + 0.14 * twinkle,
      haloScale: 0.96 + 0.1 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  if (progress < HOVER_END) {
    const p = (progress - LAUNCH_END) / (HOVER_END - LAUNCH_END);
    const twinkle = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(p * Math.PI * 4));
    return {
      active: true,
      progress,
      x: dest.x + Math.sin(p * Math.PI * 2) * 10,
      y: dest.y + Math.sin(p * Math.PI * 4) * 5 - 4,
      alpha: 1,
      wingScaleX: 0.46 + 0.54 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 5.5)),
      rotation: Math.cos(p * Math.PI * 2) * 0.14,
      haloAlpha: 0.68 + 0.22 * twinkle,
      haloScale: 1.08 + 0.2 * twinkle,
      twinkle,
      reducedMotion: false,
    };
  }

  const p = (progress - HOVER_END) / (1 - HOVER_END);
  const easeOut = 1 - (1 - p) * (1 - p);
  return {
    active: true,
    progress,
    x: dest.x + Math.sin(p * Math.PI) * 5,
    y: dest.y - 4 - easeOut * 18,
    alpha: Math.max(0, 1 - p),
    wingScaleX: 0.5 + 0.5 * (0.5 + 0.5 * Math.cos(tSec * Math.PI * 2 * 5)),
    rotation: 0.08 * (1 - p),
    haloAlpha: 0.66,
    haloScale: 1.1 + 0.15 * easeOut,
    twinkle: 0.55 * (1 - p),
    reducedMotion: false,
  };
}

function buildButterflyTexture(): Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return null;

  ctx.save();
  ctx.translate(32, 34);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const drawWingSide = (sign: -1 | 1): void => {
    ctx.save();
    ctx.scale(sign, 1);

    // Lower pastel-gold hindwing
    const lowerGrad = ctx.createRadialGradient(7, 8, 1, 10, 10, 14);
    lowerGrad.addColorStop(0, "#fff6c4");
    lowerGrad.addColorStop(0.55, "#f7c948");
    lowerGrad.addColorStop(1, "#e9a83b");
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.bezierCurveTo(16, 1, 22, 12, 14, 18);
    ctx.bezierCurveTo(8, 22, 2, 15, 2, 8);
    ctx.closePath();
    ctx.fillStyle = lowerGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#47321f";
    ctx.stroke();

    // Upper buttercream -> honey-gold -> apricot forewing
    const upperGrad = ctx.createRadialGradient(9, -8, 2, 15, -10, 22);
    upperGrad.addColorStop(0, "#fff6c4");
    upperGrad.addColorStop(0.58, "#f7c948");
    upperGrad.addColorStop(1, "#e9a83b");
    ctx.beginPath();
    ctx.moveTo(2, -1);
    ctx.bezierCurveTo(7, -18, 24, -24, 27, -11);
    ctx.bezierCurveTo(29, -1, 18, 7, 2, 3);
    ctx.closePath();
    ctx.fillStyle = upperGrad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#47321f";
    ctx.stroke();

    // Ivory wing glint dots
    ctx.fillStyle = "#fffdf4";
    ctx.beginPath();
    ctx.arc(17.5, -11.5, 2.8, 0, Math.PI * 2);
    ctx.arc(12.2, -5.8, 1.7, 0, Math.PI * 2);
    ctx.arc(12.5, 11.2, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Curled cocoa antenna with golden tip
    ctx.beginPath();
    ctx.moveTo(1.5, -9);
    ctx.quadraticCurveTo(5.5, -18, 9.5, -20.5);
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = "#47321f";
    ctx.stroke();
    ctx.fillStyle = "#fff6c4";
    ctx.beginPath();
    ctx.arc(9.8, -20.8, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
  };

  drawWingSide(-1);
  drawWingSide(1);

  // Warm cocoa ink body & head
  ctx.fillStyle = "#47321f";
  ctx.beginPath();
  ctx.ellipse(0, 1, 3.1, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -10, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Warm cream belly highlight
  ctx.fillStyle = "#f7d58b";
  ctx.beginPath();
  ctx.ellipse(0, 1, 1.2, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return new Texture({
    source: new CanvasSource({
      resource: canvas,
      addressMode: "clamp-to-edge",
      scaleMode: "linear",
    }),
  });
}

/**
 * Pure presentation Pixi renderer for the Guiding Golden Butterfly.
 * Keeps `layer.visible = false` whenever inactive so zero draw calls occur at rest.
 */
export class GuidingButterflyRenderer {
  readonly layer = new Container();

  private readonly halo: Sprite;
  private readonly twinklePrimary: Sprite;
  private readonly twinkleSecondary: Sprite;
  private readonly butterfly: Sprite;
  private readonly trail: Sprite[] = [];
  private readonly ownedTexture: Texture | null;

  private flight: GuidingButterflyFlight | null = null;
  private latestSample: GuidingButterflySample | null = null;

  constructor(vfx: VfxTextures) {
    this.layer.label = "guiding-butterfly";
    this.layer.visible = false;

    for (let i = 0; i < TRAIL_POOL_SIZE; i += 1) {
      const texture = i % 2 === 0 ? vfx.starGemCharm : vfx.sparkle;
      const sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      if (texture === vfx.sparkle) sprite.tint = 0xffd954;
      sprite.visible = false;
      this.layer.addChild(sprite);
      this.trail.push(sprite);
    }

    this.halo = new Sprite(vfx.softGlow);
    this.halo.anchor.set(0.5);
    this.halo.tint = 0xffe484;

    this.twinklePrimary = new Sprite(vfx.starGemCharm);
    this.twinklePrimary.anchor.set(0.5);

    this.twinkleSecondary = new Sprite(vfx.sparkle);
    this.twinkleSecondary.anchor.set(0.5);
    this.twinkleSecondary.tint = 0xffe484;

    this.ownedTexture = buildButterflyTexture();
    this.butterfly = new Sprite(this.ownedTexture ?? vfx.sparkle);
    this.butterfly.anchor.set(0.5);

    this.layer.addChild(
      this.halo,
      this.twinklePrimary,
      this.twinkleSecondary,
      this.butterfly,
    );
  }

  summon(origin: Point, target: Point, meta: GuidingButterflySummonMeta): void {
    const nowMs =
      meta.nowMs ?? (typeof performance !== "undefined" ? performance.now() : Date.now());
    this.flight = {
      origin: { x: origin.x, y: origin.y },
      target: { x: target.x, y: target.y },
      area: meta.area,
      targetArea: meta.targetArea,
      complete: meta.complete,
      startMs: nowMs,
      durationMs: meta.durationMs ?? GUIDING_BUTTERFLY_DURATION_MS,
    };
    this.latestSample = null;
    this.hideTrail();
  }

  clear(): void {
    this.flight = null;
    this.latestSample = null;
    this.hideTrail();
    this.layer.visible = false;
  }

  isActive(): boolean {
    return this.flight !== null;
  }

  update(nowMs: number, visible: boolean, reducedMotion: boolean): void {
    if (this.flight === null) {
      this.layer.visible = false;
      return;
    }
    const sample = sampleGuidingButterfly(this.flight, nowMs, reducedMotion);
    if (!sample.active) {
      this.clear();
      return;
    }
    this.latestSample = sample;
    this.layer.visible = visible;
    if (!visible) return;

    this.halo.position.set(sample.x, sample.y);
    this.halo.scale.set(0.76 * sample.haloScale);
    this.halo.alpha = sample.haloAlpha * sample.alpha;

    this.butterfly.position.set(sample.x, sample.y);
    this.butterfly.scale.set(
      BUTTERFLY_BASE_SCALE * sample.wingScaleX,
      BUTTERFLY_BASE_SCALE,
    );
    this.butterfly.rotation = sample.rotation;
    this.butterfly.alpha = sample.alpha;

    const starBase = 0.28 + 0.24 * sample.twinkle;
    this.twinklePrimary.position.set(sample.x + 18, sample.y - 16);
    this.twinklePrimary.scale.set(starBase);
    this.twinklePrimary.alpha = sample.twinkle * sample.alpha * 0.94;

    this.twinkleSecondary.position.set(sample.x - 17, sample.y + 13);
    this.twinkleSecondary.scale.set(starBase * 0.82);
    this.twinkleSecondary.alpha = sample.twinkle * sample.alpha * 0.78;

    if (reducedMotion) {
      this.hideTrail();
      return;
    }
    this.updateDeterministicTrail(this.flight, nowMs, sample.alpha);
  }

  info(): GuidingButterflyRenderInfo | null {
    if (this.flight === null) return null;
    return {
      active: true,
      area: this.flight.area,
      targetArea: this.flight.targetArea,
      complete: this.flight.complete,
      reducedMotion: this.latestSample?.reducedMotion ?? false,
      x: Math.round(this.latestSample?.x ?? this.flight.origin.x),
      y: Math.round(this.latestSample?.y ?? this.flight.origin.y),
      progress: Number((this.latestSample?.progress ?? 0).toFixed(3)),
    };
  }

  destroy(): void {
    this.clear();
    this.ownedTexture?.destroy(true);
  }

  private hideTrail(): void {
    for (const sprite of this.trail) sprite.visible = false;
  }

  private updateDeterministicTrail(
    flight: GuidingButterflyFlight,
    nowMs: number,
    headAlpha: number,
  ): void {
    for (let i = 0; i < this.trail.length; i += 1) {
      const sprite = this.trail[i];
      if (sprite === undefined) continue;
      const lagMs = (i + 1) * TRAIL_STEP_MS;
      const pastMs = nowMs - lagMs;
      if (pastMs < flight.startMs) {
        sprite.visible = false;
        continue;
      }
      const past = sampleGuidingButterfly(flight, pastMs, false);
      if (!past.active) {
        sprite.visible = false;
        continue;
      }
      const fade = 1 - (i + 1) / (this.trail.length + 1);
      const sway = Math.sin((nowMs * 0.008) + i * 1.9) * (4 + i * 0.8);
      const driftY = 1.5 + i * 1.1;
      sprite.position.set(past.x + sway, past.y + driftY);
      sprite.scale.set((i % 2 === 0 ? 0.52 : 0.62) * (0.48 + 0.52 * fade));
      sprite.alpha = (0.32 + 0.68 * fade) * headAlpha;
      sprite.visible = sprite.alpha > 0.04;
    }
  }
}

import { CanvasSource, Container, Sprite, Texture } from "pixi.js";
import type { Point } from "../core";
import {
  BUTTERFLY_BASE_SCALE, computeButterflyDestination, GUIDING_BUTTERFLY_DURATION_MS,
  GUIDING_BUTTERFLY_MAX_REACH, GUIDING_BUTTERFLY_REDUCED_REACH, sampleGuidingButterfly,
  TRAIL_POOL_SIZE, TRAIL_STEP_MS, type GuidingButterflyFlight, type GuidingButterflyRenderInfo,
  type GuidingButterflySample, type GuidingButterflySummonMeta,
} from "./guiding-butterfly-math";
import type { VfxTextures } from "./vfx-textures";

export {
  computeButterflyDestination, GUIDING_BUTTERFLY_DURATION_MS, GUIDING_BUTTERFLY_MAX_REACH,
  GUIDING_BUTTERFLY_REDUCED_REACH, sampleGuidingButterfly, type GuidingButterflyFlight,
  type GuidingButterflyRenderInfo, type GuidingButterflySample, type GuidingButterflySummonMeta,
};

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

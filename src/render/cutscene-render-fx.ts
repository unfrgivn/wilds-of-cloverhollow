import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { CutsceneEffectState, CutsceneView } from "../core";
import {
  computeCutsceneBurstParticles, computeLetterboxHeight, type CutsceneBurstParticle,
} from "./cutscene-math";
import type { VfxTextures } from "./vfx-textures";
import type { ViewportRect } from "./view-projections";

export const CUTSCENE_PARTICLE_POOL_SIZE = 48;

export function buildCutsceneSpritePool(
  layer: Container, texture: Texture, count: number, prefix: string,
): Sprite[] {
  const sprites: Sprite[] = [];
  for (let i = 0; i < count; i += 1) {
    const sprite = new Sprite(texture);
    sprite.label = `${prefix}:${i}`; sprite.anchor.set(0.5); sprite.visible = false;
    sprites.push(sprite); layer.addChild(sprite);
  }
  return sprites;
}

export function hideCutsceneLayerPool(sprites: readonly Sprite[], layer: Container): void {
  for (const sprite of sprites) sprite.visible = false;
  layer.visible = false;
}

/** Owns pooled cutscene sparkle/puff burst particles and cinema letterbox bars. */
export class CutsceneFxRenderer {
  readonly letterboxLayer = new Container();

  private readonly particleLayer = new Container();
  private readonly particleSprites: Sprite[];
  private readonly letterboxBars = new Graphics();
  private readonly skipBar = new Graphics();
  private currentLetterboxPx = 0;
  private cachedBarKey = "";
  private cachedSkipKey = "";

  constructor(private readonly vfx: VfxTextures, emissiveLayer: Container) {
    this.particleLayer.label = "cutscene:particles";
    this.particleLayer.visible = false;
    this.particleSprites = buildCutsceneSpritePool(
      this.particleLayer, this.vfx.sparkle, CUTSCENE_PARTICLE_POOL_SIZE, "cutscene:particle",
    );
    emissiveLayer.addChild(this.particleLayer);

    this.letterboxBars.label = "cutscene:letterbox:bars";
    this.skipBar.label = "cutscene:letterbox:skip";
    this.letterboxLayer.label = "cutscene:letterbox";
    this.letterboxLayer.visible = false;
    this.letterboxLayer.addChild(this.letterboxBars, this.skipBar);
  }

  letterboxPx(): number { return this.currentLetterboxPx; }

  clear(resetCache: boolean): void {
    if (resetCache || this.particleLayer.visible) {
      hideCutsceneLayerPool(this.particleSprites, this.particleLayer);
    }
    this.letterboxLayer.visible = false;
    this.currentLetterboxPx = 0;
    if (resetCache) {
      this.cachedBarKey = "";
      this.cachedSkipKey = "";
    }
  }

  updateParticles(
    effects: readonly CutsceneEffectState[], reducedMotion: boolean, overworldVisible: boolean,
  ): void {
    if (!overworldVisible || effects.length === 0) {
      hideCutsceneLayerPool(this.particleSprites, this.particleLayer); return;
    }
    const items: CutsceneBurstParticle[] = [];
    for (const effect of effects) {
      items.push(...computeCutsceneBurstParticles(effect, reducedMotion));
    }
    this.particleLayer.visible = items.length > 0;
    for (let i = 0; i < this.particleSprites.length; i += 1) {
      const sprite = this.particleSprites[i];
      if (sprite === undefined) continue;
      const item = items[i];
      if (item === undefined || item.alpha <= 0.01) { sprite.visible = false; continue; }
      sprite.visible = true;
      sprite.texture = item.shape === "puff" ? this.vfx.puff : this.vfx.sparkle;
      sprite.position.set(item.x, item.y); sprite.scale.set(item.scale);
      sprite.alpha = item.alpha; sprite.rotation = item.rotation; sprite.tint = item.tint;
      sprite.blendMode = item.additive ? "add" : "normal";
    }
  }

  updateLetterbox(
    view: CutsceneView, rect: ViewportRect, reducedMotion: boolean, overworldVisible: boolean,
  ): void {
    const barH = computeLetterboxHeight(view, rect.height, reducedMotion);
    if (!overworldVisible || barH <= 0 || rect.width <= 0 || rect.height <= 0) {
      this.letterboxLayer.visible = false; this.currentLetterboxPx = 0; return;
    }
    this.letterboxLayer.visible = true; this.currentLetterboxPx = barH;
    const barKey = `${rect.x}|${rect.y}|${rect.width}|${rect.height}|${barH}`;
    if (barKey !== this.cachedBarKey) {
      this.cachedBarKey = barKey; const bottomY = rect.y + rect.height - barH;
      this.letterboxBars.clear()
        .rect(rect.x, rect.y, rect.width, barH).fill({ color: 0x281c16, alpha: 1 })
        .rect(rect.x, rect.y + barH - 2, rect.width, 2).fill({ color: 0xf8edcf, alpha: 0.92 })
        .rect(rect.x, rect.y + barH - 4, rect.width, 1).fill({ color: 0xd9b98b, alpha: 0.55 })
        .rect(rect.x, bottomY, rect.width, barH).fill({ color: 0x281c16, alpha: 1 })
        .rect(rect.x, bottomY, rect.width, 2).fill({ color: 0xf8edcf, alpha: 0.92 })
        .rect(rect.x, bottomY + 3, rect.width, 1).fill({ color: 0xd9b98b, alpha: 0.55 });
    }
    const skip = Math.max(0, Math.min(1, view.skipProgress));
    const skipKey = `${barKey}|${skip.toFixed(3)}`;
    if (skipKey !== this.cachedSkipKey) {
      this.cachedSkipKey = skipKey; this.skipBar.clear();
      if (skip > 0) {
        const pillW = Math.min(92, Math.max(48, Math.round(rect.width * 0.09)));
        const pillH = Math.min(6, Math.max(4, Math.floor(barH * 0.3)));
        const pillX = rect.x + rect.width - pillW - 14;
        const pillY = rect.y + rect.height - barH + Math.round((barH - pillH) / 2);
        const r = pillH / 2; const fillW = Math.max(pillH, Math.round(pillW * skip));
        this.skipBar
          .roundRect(pillX, pillY, pillW, pillH, r).fill({ color: 0xf8edcf, alpha: 0.35 })
          .roundRect(pillX, pillY, fillW, pillH, r).fill({ color: 0xf4c868, alpha: 0.95 });
      }
    }
  }
}

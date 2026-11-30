import { Assets, Container, Graphics, Sprite, type Spritesheet, type Texture } from "pixi.js";
import type { State, World } from "../core";
import {
  buildRestorationRingBands,
  isDecalLayerVisible,
  RESTORATION_ATLAS_ALIAS,
  RESTORATION_ATLAS_URL,
} from "./restoration-geometry";
import {
  advanceRestorationPulse,
  evaluateAreaRestoration,
  evaluateRestorationFrame,
  RESTORATION_PETAL_COUNT,
  type RestorationFrame,
  type RestorationPulseState,
} from "./restoration-math";
import type { VfxTextures } from "./vfx-textures";

export { RESTORATION_ATLAS_ALIAS, RESTORATION_ATLAS_URL };
export {
  advanceRestorationPulse, evaluateAreaRestoration, evaluateRestorationFrame,
  isRestorationZoneId, RESTORATION_PETAL_COUNT, RESTORATION_PULSE_TICKS,
  RESTORATION_ZONE_IDS, RESTORATION_ZONES, restorationMaxRadius,
  type BloomDecalFrame, type ChaosDecalFrame, type DecalVisual, type RestorationDecalSpec,
  type RestorationFrame, type RestorationPetalVisual, type RestorationPulseState,
  type RestorationPulseStep, type RestorationRingVisual, type RestorationStatus,
  type RestorationZoneId, type RestorationZoneSpec,
} from "./restoration-math";

type DecalSpriteSpec = {
  x: number; y: number; scale: number; rotation: number;
  alpha: number; tint: number; blend: "normal" | "multiply" | "add";
};

/**
 * PixiJS 8 overworld restoration renderer (spec §1.3 & §4).
 * Draws hand-painted chaos scribble / crumpled-paper patches on `groundLayer`,
 * then peels them back with an expanding pastel watercolor wash-bloom ring and
 * drifting petal burst on `fxLayer` when the zone becomes calm.
 */
export class AreaRestorationRenderer {
  readonly groundLayer = new Container();
  readonly fxLayer = new Container();

  private readonly chaosLayer = new Container();
  private readonly bloomLayer = new Container();
  private readonly chaosPool: Sprite[] = [];
  private readonly bloomPool: Sprite[] = [];

  private readonly ringGlow: Sprite;
  private readonly ringGraphics = new Graphics();
  private readonly petalLayer = new Container();
  private readonly petalPool: Sprite[] = [];

  private pulseState: RestorationPulseState | null = null;
  private visibleDecals = 0;

  constructor(private readonly vfx: VfxTextures) {
    this.groundLayer.label = "restoration:ground";
    this.chaosLayer.label = "restoration:chaos";
    this.bloomLayer.label = "restoration:bloom";
    this.groundLayer.addChild(this.chaosLayer, this.bloomLayer);
    this.groundLayer.visible = false;

    this.fxLayer.label = "restoration:fx";
    this.ringGlow = new Sprite(this.vfx.softGlow);
    this.ringGlow.label = "restoration:ring-glow";
    this.ringGlow.anchor.set(0.5);
    this.ringGlow.blendMode = "add";
    this.ringGlow.visible = false;

    this.ringGraphics.label = "restoration:ring";
    this.ringGraphics.visible = false;

    this.petalLayer.label = "restoration:petals";
    for (let i = 0; i < RESTORATION_PETAL_COUNT; i += 1) {
      const sprite = new Sprite(this.vfx.petal);
      sprite.label = `restoration:petal:${i}`;
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.petalPool.push(sprite);
      this.petalLayer.addChild(sprite);
    }

    this.fxLayer.addChild(this.ringGlow, this.ringGraphics, this.petalLayer);
    this.fxLayer.visible = false;
  }

  get activeDecalCount(): number { return this.visibleDecals; }

  clear(): void {
    this.pulseState = null;
    this.hideAll();
  }

  private hideRing(): void {
    this.ringGlow.visible = false;
    this.ringGraphics.visible = false;
    this.ringGraphics.clear();
  }

  private hidePoolFrom(pool: readonly Sprite[], start: number): void {
    for (let i = start; i < pool.length; i += 1) {
      const sprite = pool[i];
      if (sprite !== undefined) sprite.visible = false;
    }
  }

  private hideAll(): void {
    this.groundLayer.visible = false;
    this.fxLayer.visible = false;
    this.hideRing();
    this.hidePoolFrom(this.chaosPool, 0);
    this.hidePoolFrom(this.bloomPool, 0);
    this.hidePoolFrom(this.petalPool, 0);
    this.visibleDecals = 0;
  }

  private ensureSprite(
    pool: Sprite[], container: Container, index: number, prefix: string,
  ): Sprite {
    const existing = pool[index];
    if (existing !== undefined) return existing;
    const sprite = new Sprite();
    sprite.label = `${prefix}:${index}`;
    sprite.anchor.set(0.5);
    sprite.visible = false;
    pool.push(sprite);
    container.addChild(sprite);
    return sprite;
  }

  private syncDecalSprite(
    pool: Sprite[], container: Container, index: number, prefix: string,
    texture: Texture | undefined, spec: DecalSpriteSpec,
  ): boolean {
    const sprite = this.ensureSprite(pool, container, index, prefix);
    if (isDecalLayerVisible(spec.alpha, spec.scale) && texture !== undefined) {
      sprite.texture = texture;
      sprite.position.set(spec.x, spec.y);
      sprite.scale.set(spec.scale);
      sprite.rotation = spec.rotation;
      sprite.alpha = spec.alpha;
      sprite.tint = spec.tint;
      sprite.blendMode = spec.blend;
      sprite.visible = true;
      return true;
    }
    sprite.visible = false;
    return false;
  }

  update(
    world: World, state: State, options: { paused: boolean; reducedMotion: boolean },
  ): RestorationFrame | null {
    const status = evaluateAreaRestoration(world, state);
    const sheet = Assets.get<Spritesheet>(RESTORATION_ATLAS_ALIAS);
    if (status === null || sheet === undefined || state.area === "harness") {
      this.pulseState = null;
      this.hideAll();
      return null;
    }

    const overworldVisible = state.battle === null && state.arcade === null;
    const instant = options.paused || options.reducedMotion;
    const step = advanceRestorationPulse(
      this.pulseState, state.area, status.restored, state.tick, { instant, overworldVisible },
    );
    this.pulseState = step.next;
    if (!overworldVisible) { this.hideAll(); return null; }

    const frame = evaluateRestorationFrame(
      status, step.calmPulse, step.wiping, state.tick, instant,
    );
    this.groundLayer.visible = true;
    let drawn = 0;
    for (let i = 0; i < frame.decals.length; i += 1) {
      const decal = frame.decals[i];
      if (decal === undefined) continue;
      if (this.syncDecalSprite(
        this.chaosPool, this.chaosLayer, i, "restoration:chaos", sheet.textures[decal.chaosFrame],
        {
          x: decal.x, y: decal.y, scale: decal.chaosScale, rotation: decal.chaosRotation,
          alpha: decal.chaosAlpha, tint: decal.chaosTint, blend: decal.chaosBlend,
        },
      )) drawn += 1;
      if (this.syncDecalSprite(
        this.bloomPool, this.bloomLayer, i, "restoration:bloom", sheet.textures[decal.bloomFrame],
        {
          x: decal.x, y: decal.y, scale: decal.bloomScale, rotation: decal.bloomRotation,
          alpha: decal.bloomAlpha, tint: decal.bloomTint, blend: decal.bloomBlend,
        },
      )) drawn += 1;
    }
    this.hidePoolFrom(this.chaosPool, frame.decals.length);
    this.hidePoolFrom(this.bloomPool, frame.decals.length);
    this.visibleDecals = drawn;

    const showFx = frame.ring.visible || frame.petals.length > 0;
    this.fxLayer.visible = showFx;
    if (!showFx) {
      this.hideRing();
      this.hidePoolFrom(this.petalPool, 0);
      return frame;
    }

    if (frame.ring.visible) {
      this.ringGlow.visible = true;
      this.ringGlow.position.set(frame.ring.x, frame.ring.y);
      this.ringGlow.width = frame.ring.glowRadius * 2;
      this.ringGlow.height = frame.ring.glowRadius * 2;
      this.ringGlow.tint = frame.ring.outerColor;
      this.ringGlow.alpha = frame.ring.glowAlpha;
      this.ringGraphics.visible = true;
      this.ringGraphics.clear();
      for (const band of buildRestorationRingBands(frame.ring, frame.calmPulse)) {
        this.ringGraphics
          .poly(band.points, true)
          .stroke({ width: band.width, color: band.color, alpha: band.alpha });
      }
    } else {
      this.hideRing();
    }

    for (let i = 0; i < this.petalPool.length; i += 1) {
      const sprite = this.petalPool[i];
      const petal = frame.petals[i];
      if (sprite === undefined) continue;
      if (petal === undefined) { sprite.visible = false; continue; }
      sprite.texture = petal.texture === "sparkle" ? this.vfx.sparkle : this.vfx.petal;
      sprite.position.set(petal.x, petal.y);
      sprite.scale.set(petal.scale);
      sprite.rotation = petal.rotation;
      sprite.alpha = petal.alpha;
      sprite.tint = petal.tint;
      sprite.blendMode = petal.blend;
      sprite.visible = true;
    }
    return frame;
  }

  destroy(): void {
    this.groundLayer.destroy({ children: true });
    this.fxLayer.destroy({ children: true });
    this.chaosPool.length = 0;
    this.bloomPool.length = 0;
    this.petalPool.length = 0;
  }
}

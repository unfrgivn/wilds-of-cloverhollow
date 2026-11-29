import { Assets, Container, Sprite, type Spritesheet } from "pixi.js";
import type { Point } from "../core";
import type { Size } from "./camera-directives";
import {
  TITLE_BUTTERFLY_COUNT, TITLE_CAMERA_DRIFT_X, TITLE_CAMERA_DRIFT_Y,
  TITLE_CAMERA_PERIOD_SEC, TITLE_MOTE_COUNT, TITLE_PETAL_COUNT,
  computeTitleCameraDrift, computeTitleEntityPose, createTitleClock,
  evaluateTitleAmbientParticles, stepTitleClock,
  type TitleAmbientSnapshot, type TitleButterfly, type TitleClockOptions,
  type TitleDustMote, type TitleLifeRenderInfo, type TitleMotionGuard, type TitlePetal,
} from "./title-life-math";
import type { VfxTextures } from "./vfx-textures";
import type { ViewportRect } from "./view-projections";

export {
  TITLE_BUTTERFLY_COUNT, TITLE_CAMERA_DRIFT_X, TITLE_CAMERA_DRIFT_Y,
  TITLE_CAMERA_PERIOD_SEC, TITLE_MOTE_COUNT, TITLE_PETAL_COUNT,
  computeTitleCameraDrift, computeTitleEntityPose, createTitleClock,
  evaluateTitleAmbientParticles, stepTitleClock,
  type TitleAmbientSnapshot, type TitleButterfly, type TitleClockOptions,
  type TitleDustMote, type TitleLifeRenderInfo, type TitleMotionGuard, type TitlePetal,
};

const lastTitleTelemetry = {
  life: "",
  clock: "",
  drift: "",
  particles: "",
};

/** Dev/harness-only DOM dataset reflection for Living Title Screen verification. */
export function syncTitleLifeTelemetry(info: TitleLifeRenderInfo): void {
  if (typeof document === "undefined") return;
  const ds = document.documentElement.dataset;
  const life = info.active ? "live" : "frozen";
  const clock = info.clockSec.toFixed(2);
  const drift = `${info.driftX.toFixed(2)},${info.driftY.toFixed(2)}`;
  const particles = String(info.petals + info.motes + info.butterflies);
  if (life !== lastTitleTelemetry.life) {
    lastTitleTelemetry.life = life;
    ds.titleLife = life;
  }
  if (clock !== lastTitleTelemetry.clock) {
    lastTitleTelemetry.clock = clock;
    ds.titleClock = clock;
  }
  if (drift !== lastTitleTelemetry.drift) {
    lastTitleTelemetry.drift = drift;
    ds.titleDrift = drift;
  }
  if (particles !== lastTitleTelemetry.particles) {
    lastTitleTelemetry.particles = particles;
    ds.titleParticles = particles;
  }
}

const ZERO_TITLE_INFO: TitleLifeRenderInfo = {
  active: false, clockSec: 0, driftX: 0, driftY: 0, petals: 0, motes: 0, butterflies: 0,
};

/**
 * Pixi presentation overlay rendering drifting pastel petals, sunlit floating
 * dust motes, and fluttering butterflies behind the Title Screen UI.
 */
export class TitleLifeRenderer {
  readonly layer = new Container();
  private readonly petalPool: Sprite[] = [];
  private readonly motePool: Sprite[] = [];
  private readonly butterflyPool: Sprite[] = [];
  private latestInfo: TitleLifeRenderInfo = { ...ZERO_TITLE_INFO };

  constructor(private readonly vfx: VfxTextures) {
    this.layer.label = "title:life";
    this.layer.visible = false;
  }

  prepareFrame(p: {
    requestedClock: number | undefined; areaId: string; area: Size;
    viewWidth: number; viewHeight: number; camera: Point; zoom: number;
    zoomScale: number; zoomOffsetX: number; zoomOffsetY: number;
    stateTick: number; paused: boolean; reducedMotion: boolean;
  }): { clock: number; drift: Point; offsetX: number; offsetY: number; ambientTick: number } {
    const clock = !p.paused && !p.reducedMotion && p.areaId !== "harness"
      ? Math.max(0, p.requestedClock ?? 0) : 0;
    const drift = computeTitleCameraDrift(
      clock, p.camera, { width: p.viewWidth / p.zoom, height: p.viewHeight / p.zoom },
      p.area, { paused: p.paused, reducedMotion: p.reducedMotion },
    );
    return {
      clock, drift,
      offsetX: p.zoomOffsetX - drift.x * p.zoomScale,
      offsetY: p.zoomOffsetY - drift.y * p.zoomScale,
      ambientTick: clock > 0 ? p.stateTick + clock * 60 : p.stateTick,
    };
  }

  update(
    clockSec: number, viewport: ViewportRect, drift: Point, paused: boolean, reducedMotion: boolean,
  ): void {
    const active =
      clockSec > 0 && !paused && !reducedMotion && viewport.width > 0 && viewport.height > 0;
    this.layer.visible = active;
    if (!active) {
      this.latestInfo = { ...ZERO_TITLE_INFO };
      return;
    }
    const snapshot = evaluateTitleAmbientParticles(clockSec, viewport, { paused, reducedMotion });
    this.syncPetals(snapshot.petals);
    this.syncMotes(snapshot.motes);
    const butterflies = this.syncButterflies(snapshot.butterflies);
    this.latestInfo = {
      active: true, clockSec, driftX: drift.x, driftY: drift.y,
      petals: snapshot.petals.length, motes: snapshot.motes.length, butterflies,
    };
  }

  private syncPetals(petals: readonly TitlePetal[]): void {
    for (let i = 0; i < petals.length; i += 1) {
      const item = petals[i];
      if (item === undefined) continue;
      let sprite = this.petalPool[i];
      if (sprite === undefined) {
        sprite = new Sprite(this.vfx.petal);
        sprite.anchor.set(0.5);
        this.petalPool.push(sprite);
        this.layer.addChild(sprite);
      }
      sprite.visible = true;
      sprite.position.set(item.x, item.y);
      sprite.scale.set(item.scaleX, item.scaleY);
      sprite.rotation = item.rotation;
      sprite.alpha = item.alpha;
      sprite.tint = item.tint;
    }
    for (let i = petals.length; i < this.petalPool.length; i += 1) {
      const sprite = this.petalPool[i];
      if (sprite !== undefined) sprite.visible = false;
    }
  }

  private syncMotes(motes: readonly TitleDustMote[]): void {
    for (let i = 0; i < motes.length; i += 1) {
      const item = motes[i];
      if (item === undefined) continue;
      let sprite = this.motePool[i];
      if (sprite === undefined) {
        sprite = new Sprite(item.sparkle ? this.vfx.sparkle : this.vfx.softGlow);
        sprite.anchor.set(0.5);
        sprite.blendMode = "add";
        this.motePool.push(sprite);
        this.layer.addChild(sprite);
      }
      sprite.visible = true;
      sprite.texture = item.sparkle ? this.vfx.sparkle : this.vfx.softGlow;
      sprite.position.set(item.x, item.y);
      sprite.scale.set(item.scale);
      sprite.alpha = item.alpha;
      sprite.tint = item.tint;
    }
    for (let i = motes.length; i < this.motePool.length; i += 1) {
      const sprite = this.motePool[i];
      if (sprite !== undefined) sprite.visible = false;
    }
  }

  private syncButterflies(butterflies: readonly TitleButterfly[]): number {
    const sheet = Assets.get<Spritesheet | undefined>("ambient-sheet");
    let shown = 0;
    for (let i = 0; i < butterflies.length; i += 1) {
      const item = butterflies[i];
      if (item === undefined) continue;
      let sprite = this.butterflyPool[i];
      if (sprite === undefined) {
        sprite = new Sprite();
        sprite.anchor.set(0.5);
        this.butterflyPool.push(sprite);
        this.layer.addChild(sprite);
      }
      const names = sheet?.data.animations?.[item.animation] ?? [];
      const frameName = names[item.frame] ?? names[0];
      const texture = frameName === undefined ? undefined : sheet?.textures[frameName];
      if (texture === undefined) {
        sprite.visible = false;
        continue;
      }
      sprite.visible = true;
      sprite.texture = texture;
      sprite.position.set(item.x, item.y);
      sprite.scale.set(item.flip ? -item.scale : item.scale, item.scale);
      sprite.alpha = item.alpha;
      shown += 1;
    }
    for (let i = butterflies.length; i < this.butterflyPool.length; i += 1) {
      const sprite = this.butterflyPool[i];
      if (sprite !== undefined) sprite.visible = false;
    }
    return shown;
  }

  info(): TitleLifeRenderInfo {
    return { ...this.latestInfo };
  }

  destroy(): void {
    this.layer.destroy({ children: true });
    this.petalPool.length = 0;
    this.motePool.length = 0;
    this.butterflyPool.length = 0;
  }
}

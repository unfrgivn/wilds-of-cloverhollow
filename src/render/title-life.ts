import { Assets, Container, Sprite, type Spritesheet } from "pixi.js";
import type { Point } from "../core";
import type { Size } from "./camera-directives";
import { NEUTRAL_POSE, type MotionPose } from "./motion";
import type { VfxTextures } from "./vfx-textures";
import type { ViewportRect } from "./view-projections";

export const TITLE_CAMERA_DRIFT_X = 10;
export const TITLE_CAMERA_DRIFT_Y = 7.5;
export const TITLE_CAMERA_PERIOD_SEC = 16;
export const TITLE_PETAL_COUNT = 16;
export const TITLE_MOTE_COUNT = 18;
export const TITLE_BUTTERFLY_COUNT = 3;

export type TitleClockOptions = {
  titleOpen: boolean;
  paused: boolean;
  reducedMotion: boolean;
  hidden?: boolean;
};

export type TitleMotionGuard = {
  paused?: boolean;
  reducedMotion?: boolean;
};

export type TitlePetal = {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  alpha: number;
  tint: number;
};

export type TitleDustMote = {
  x: number;
  y: number;
  scale: number;
  alpha: number;
  tint: number;
  sparkle: boolean;
};

export type TitleButterfly = {
  id: string;
  animation: "butterfly_pink" | "butterfly_blue";
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  frame: 0 | 1;
  alpha: number;
};

export type TitleAmbientSnapshot = {
  petals: TitlePetal[];
  motes: TitleDustMote[];
  butterflies: TitleButterfly[];
};

export type TitleLifeRenderInfo = {
  active: boolean;
  clockSec: number;
  driftX: number;
  driftY: number;
  petals: number;
  motes: number;
  butterflies: number;
};

const PETAL_TINTS: readonly number[] = [
  0xf27da8, // sakura cherry blossom pink
  0x76c26c, // fresh clover leaf green
  0xf7a46b, // warm blossom peach
  0xf7cf56, // golden buttercup petal
];

const MOTE_TINTS: readonly number[] = [
  0xffe9a3, // sunlit honey gold
  0xfff7dc, // warm parchment ivory
  0xffd894, // apricot sunbeam
];

type ButterflyRoute = {
  id: string;
  animation: "butterfly_pink" | "butterfly_blue";
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  omega: number;
  phase: number;
  size: number;
};

// Positioned around the left/right/lower storybook margins so hand-painted
// butterflies clearly frame the Title wordmark plate without crowding its text.
const BUTTERFLY_ROUTES: readonly ButterflyRoute[] = [
  {
    id: "title-butterfly-pink-left",
    animation: "butterfly_pink",
    cx: 0.17,
    cy: 0.27,
    rx: 0.065,
    ry: 0.085,
    omega: 0.54,
    phase: 0.4,
    size: 60,
  },
  {
    id: "title-butterfly-blue-right",
    animation: "butterfly_blue",
    cx: 0.83,
    cy: 0.29,
    rx: 0.065,
    ry: 0.09,
    omega: 0.48,
    phase: 2.3,
    size: 56,
  },
  {
    id: "title-butterfly-pink-lower",
    animation: "butterfly_pink",
    cx: 0.20,
    cy: 0.70,
    rx: 0.07,
    ry: 0.06,
    omega: 0.62,
    phase: 4.1,
    size: 52,
  },
];

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function wrap01(value: number): number {
  const modded = value % 1;
  return modded < 0 ? modded + 1 : modded;
}

function hash01(index: number, salt: number): number {
  const x = Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function zeroSafe(value: number): number {
  return Math.abs(value) < 1e-9 ? 0 : value;
}

/**
 * Advances the pure presentation title-screen clock in seconds.
 * Resets strictly to `0` whenever the title is closed, the harness is paused,
 * or Reduced Motion is active so Title Playwright baselines stay deterministic.
 */
export function stepTitleClock(
  currentSec: number,
  dtMs: number,
  options: TitleClockOptions,
): number {
  if (!options.titleOpen || options.paused || options.reducedMotion) return 0;
  const safeCurrent = Number.isFinite(currentSec) && currentSec > 0 ? currentSec : 0;
  if (options.hidden === true) return safeCurrent;
  const safeDt = Number.isFinite(dtMs) ? clamp(dtMs, 0, 250) : 0;
  return safeCurrent + safeDt / 1000;
}

/**
 * Stateful wrapper around `stepTitleClock` for `src/main.ts` ticker wiring.
 */
export function createTitleClock(): {
  step: (dtMs: number, options: TitleClockOptions) => number;
  effective: (titleOpen: boolean, paused: boolean, reducedMotion: boolean) => number;
} {
  let clock = 0;
  return {
    step: (dtMs, options) => {
      clock = stepTitleClock(clock, dtMs, options);
      return clock;
    },
    effective: (titleOpen, paused, reducedMotion) =>
      titleOpen && !paused && !reducedMotion ? clock : 0,
  };
}

/**
 * Evaluates a gentle `±10 px` figure-eight breathing camera drift clamped
 * strictly inside the area's valid camera bounds.
 */
export function computeTitleCameraDrift(
  clockSec: number,
  baseCamera: Point,
  view: Size,
  area: Size,
  guard?: TitleMotionGuard,
): Point {
  if (
    !Number.isFinite(clockSec) ||
    clockSec <= 0 ||
    guard?.paused === true ||
    guard?.reducedMotion === true
  ) {
    return { x: 0, y: 0 };
  }
  const phase = (clockSec / TITLE_CAMERA_PERIOD_SEC) * Math.PI * 2;
  const rawX = Math.sin(phase) * TITLE_CAMERA_DRIFT_X;
  const rawY = Math.sin(phase * 2) * TITLE_CAMERA_DRIFT_Y;

  const minX = Math.min(0, area.width - view.width);
  const maxX = Math.max(0, area.width - view.width);
  const minY = Math.min(0, area.height - view.height);
  const maxY = Math.max(0, area.height - view.height);

  const clampedX = clamp(baseCamera.x + rawX, minX, maxX);
  const clampedY = clamp(baseCamera.y + rawY, minY, maxY);
  return {
    x: zeroSafe(clampedX - baseCamera.x),
    y: zeroSafe(clampedY - baseCamera.y),
  };
}

/**
 * Subtle cozy idle breathing and tail-sway motion layered onto Fae, Maddie,
 * and accompanying friends while the Living Title Screen breathes.
 */
export function computeTitleEntityPose(
  kind: "fae" | "maddie" | "party",
  clockSec: number,
  index = 0,
): MotionPose {
  if (!Number.isFinite(clockSec) || clockSec <= 0) return { ...NEUTRAL_POSE };
  const ramp = clamp(clockSec / 0.5, 0, 1);

  if (kind === "fae") {
    const breath = Math.sin(clockSec * 1.9);
    const sway = Math.sin(clockSec * 0.95);
    return {
      offsetX: 0,
      offsetY: 0,
      scaleX: 1 - 0.012 * breath * ramp,
      scaleY: 1 + 0.018 * breath * ramp,
      rotation: 0.011 * sway * ramp,
    };
  }

  if (kind === "maddie") {
    const breath = Math.sin(clockSec * 2.15 + 0.85);
    const tailSway = Math.sin(clockSec * 1.5 + 0.35);
    return {
      offsetX: 0.9 * tailSway * ramp,
      offsetY: 0,
      scaleX: 1 - 0.015 * breath * ramp,
      scaleY: 1 + 0.022 * breath * ramp,
      rotation: 0.032 * tailSway * ramp,
    };
  }

  const phase = (index + 1) * 1.3;
  const breath = Math.sin(clockSec * 1.8 + phase);
  const sway = Math.sin(clockSec * 1.05 + phase);
  return {
    offsetX: 0.65 * sway * ramp,
    offsetY: 0,
    scaleX: 1 - 0.011 * breath * ramp,
    scaleY: 1 + 0.016 * breath * ramp,
    rotation: 0.014 * sway * ramp,
  };
}

/**
 * Pure presentation evaluator for the Title Screen's drifting pastel clover/cherry
 * petals, sunlit floating dust motes, and fluttering storybook butterflies.
 */
export function evaluateTitleAmbientParticles(
  clockSec: number,
  viewport: ViewportRect,
  guard?: TitleMotionGuard,
): TitleAmbientSnapshot {
  if (
    !Number.isFinite(clockSec) ||
    clockSec <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0 ||
    guard?.paused === true ||
    guard?.reducedMotion === true
  ) {
    return { petals: [], motes: [], butterflies: [] };
  }

  const fadeIn = clamp(clockSec / 0.45, 0, 1);
  const scaleFactor = clamp(viewport.height / 720, 0.58, 1.15);

  const petals: TitlePetal[] = [];
  for (let i = 0; i < TITLE_PETAL_COUNT; i += 1) {
    const seedX = wrap01((i + 0.5) / TITLE_PETAL_COUNT + hash01(i, 1) * 0.05);
    const seedY = wrap01(i * 0.61803398875 + hash01(i, 2) * 0.08);
    const speedY = 0.032 + hash01(i, 3) * 0.024;
    const speedX = 0.02 + hash01(i, 4) * 0.016;
    const swayFreq = 0.95 + hash01(i, 5) * 0.85;
    const swayAmp = (12 + hash01(i, 6) * 16) * scaleFactor;
    const u = wrap01(seedX + clockSec * speedX);
    const v = wrap01(seedY + clockSec * speedY);
    const x = viewport.x + u * viewport.width + Math.sin(clockSec * swayFreq + i * 1.7) * swayAmp;
    const y = viewport.y + v * viewport.height;
    const edgeFade = Math.min(1, Math.min(v, 1 - v) / 0.1);
    const flutter = Math.sin(clockSec * (2.1 + hash01(i, 7)) + i * 2.3);
    const baseSize = (0.85 + hash01(i, 8) * 0.4) * scaleFactor;
    petals.push({
      x,
      y,
      scaleX: baseSize * (0.78 + 0.22 * Math.abs(flutter)),
      scaleY: baseSize * 0.95,
      rotation: clockSec * (0.55 + hash01(i, 9) * 0.65) + i * 0.9 + flutter * 0.35,
      alpha: clamp(0.92 * edgeFade * fadeIn, 0, 0.95),
      tint: PETAL_TINTS[i % PETAL_TINTS.length] ?? 0xf27da8,
    });
  }

  const motes: TitleDustMote[] = [];
  for (let i = 0; i < TITLE_MOTE_COUNT; i += 1) {
    const seedX = hash01(i, 11);
    const seedY = hash01(i, 12);
    const riseSpeed = 0.016 + hash01(i, 13) * 0.018;
    const driftFreq = 0.65 + hash01(i, 14) * 0.6;
    const u = wrap01(seedX + Math.sin(clockSec * 0.18 + i) * 0.025);
    const v = wrap01(seedY - clockSec * riseSpeed);
    const x =
      viewport.x +
      u * viewport.width +
      Math.sin(clockSec * driftFreq + i * 1.9) * 10 * scaleFactor;
    const y = viewport.y + v * viewport.height;
    const edgeFade = Math.min(1, Math.min(v, 1 - v) / 0.16);
    const wave = Math.sin(clockSec * (1.8 + hash01(i, 15) * 1.4) + i * 2.1);
    const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * wave);
    const sparkle = i % 4 === 0;
    const rawScale = sparkle ? 0.2 + hash01(i, 16) * 0.12 : 0.11 + hash01(i, 16) * 0.09;
    const baseScale = rawScale * scaleFactor;
    motes.push({
      x,
      y,
      scale: baseScale * (0.85 + 0.2 * twinkle),
      alpha: clamp((sparkle ? 0.44 : 0.34) * twinkle * edgeFade * fadeIn, 0, 0.52),
      tint: MOTE_TINTS[i % MOTE_TINTS.length] ?? 0xffe9a3,
      sparkle,
    });
  }

  const butterflies: TitleButterfly[] = BUTTERFLY_ROUTES.map((route, idx) => {
    const t = clockSec * route.omega + route.phase;
    const x = viewport.x + (route.cx + Math.sin(t) * route.rx) * viewport.width;
    const y =
      viewport.y +
      (route.cy + Math.sin(t * 2) * route.ry) * viewport.height +
      Math.sin(clockSec * 3.8 + idx * 1.4) * 3.5 * scaleFactor;
    const dx = Math.cos(t) * route.rx * route.omega;
    const frame: 0 | 1 = Math.floor(clockSec * 6.5 + idx * 1.1) % 2 === 0 ? 0 : 1;
    return {
      id: route.id,
      animation: route.animation,
      x,
      y,
      scale: (route.size * scaleFactor) / 96,
      flip: dx < 0,
      frame,
      alpha: clamp(fadeIn, 0, 1),
    };
  });

  return { petals, motes, butterflies };
}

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

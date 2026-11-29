import { Assets, Container, Sprite, type Spritesheet } from "pixi.js";
import { slideRiderPose, type Area, type State } from "../core";
import {
  PLAYGROUND_FIND_TINTS, PLAYGROUND_LEAF_TINTS, playgroundRenderInfo, type PlaygroundRenderInfo,
} from "./playground-math";
import {
  mountPlaygroundProp,
  updateMountedPlaygroundProp,
  type MountedPlaygroundProp,
} from "./playground-props";
import type { VfxTextures } from "./vfx-textures";

export {
  computePlaygroundEntityOverrides, playgroundRenderInfo, resolvePlaygroundVista,
  type PlaygroundActorOverride, type PlaygroundEntityOverrides, type PlaygroundRenderInfo,
} from "./playground-math";
export {
  mountPlaygroundProp, updateMountedPlaygroundProp,
  type MountedPlaygroundProp, type PlaygroundMountLayers,
} from "./playground-props";

export const PLAYGROUND_ATLAS_ALIAS = "playground-props-sheet";
export const PLAYGROUND_ATLAS_URL = "assets/props/playground/playground.json";

const FX_POOL_SIZE = 24;

/**
 * PixiJS 8 renderer for Art Wave D3 Meadow Park Playground & Coastal/Pass World Props:
 * animated wooden swing-set with pendulum seat, coral slide, tilting companion seesaw,
 * glinting wooden sandbox, fluttering Bay pennant banner, Pass pine-wreath signpost,
 * brass vista binoculars, and pooled leaf-breeze/dust/sparkle bursts.
 */
export class PlaygroundRenderer {
  readonly groundLayer = new Container();
  readonly fxLayer = new Container();

  private readonly ownedSprites: Sprite[] = [];
  private readonly fxPool: Sprite[] = [];
  private mounted: MountedPlaygroundProp[] = [];

  constructor(
    private readonly vfx: VfxTextures,
    private readonly layers: { depth: Container; shadowLayer: Container },
  ) {
    this.groundLayer.label = "playground:ground";
    this.groundLayer.visible = false;
    this.fxLayer.label = "playground:fx";
    this.fxLayer.visible = false;

    for (let i = 0; i < FX_POOL_SIZE; i += 1) {
      const sprite = new Sprite(this.vfx.sparkle);
      sprite.label = `playground:fx:${i}`;
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.fxPool.push(sprite);
      this.fxLayer.addChild(sprite);
    }
  }

  private track(sprite: Sprite): Sprite {
    this.ownedSprites.push(sprite);
    return sprite;
  }

  clear(): void {
    for (const sprite of this.ownedSprites) sprite.destroy();
    this.ownedSprites.length = 0;
    this.mounted = [];
    this.groundLayer.visible = false;
    this.hideFx();
  }

  private hideFx(): void {
    this.fxLayer.visible = false;
    for (const sprite of this.fxPool) sprite.visible = false;
  }

  mountArea(area: Area): void {
    this.clear();
    const defs = area.playground;
    if (defs === undefined || defs.length === 0) return;

    const mountLayers = {
      depth: this.layers.depth,
      shadowLayer: this.layers.shadowLayer,
      groundLayer: this.groundLayer,
      fxLayer: this.fxLayer,
    };
    for (const def of defs) {
      this.mounted.push(
        mountPlaygroundProp(def, this.vfx, mountLayers, (sprite) => this.track(sprite)),
      );
    }
  }

  update(area: Area, state: State, reducedMotion: boolean, shadowAlpha: number): void {
    const overworldVisible =
      area.id !== "harness" && state.battle === null && state.arcade === null;
    if (!overworldVisible || this.mounted.length === 0) {
      this.groundLayer.visible = false;
      this.hideFx();
      for (const item of this.mounted) {
        item.primary.visible = false;
        if (item.secondary !== null) item.secondary.visible = false;
        item.shadow.visible = false;
        if (item.glint !== null) item.glint.visible = false;
      }
      return;
    }

    const sheet = Assets.get<Spritesheet | undefined>(PLAYGROUND_ATLAS_ALIAS);
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(state.tick * 0.085);
    let hasGround = false;

    for (const item of this.mounted) {
      if (updateMountedPlaygroundProp(item, sheet, state, reducedMotion, shadowAlpha, pulse)) {
        hasGround = true;
      }
    }

    this.groundLayer.visible = hasGround;
    this.updateFx(area, state, reducedMotion);
  }

  private updateFx(area: Area, state: State, reducedMotion: boolean): void {
    for (const sprite of this.fxPool) sprite.visible = false;
    let cursor = 0;
    const emit = (
      texture: Sprite["texture"],
      x: number, y: number, scale: number, alpha: number, tint: number, rotation = 0,
    ): void => {
      const sprite = this.fxPool[cursor];
      if (sprite === undefined || alpha <= 0.01) return;
      cursor += 1;
      sprite.texture = texture;
      sprite.position.set(x, y);
      sprite.scale.set(scale);
      sprite.alpha = alpha;
      sprite.tint = tint;
      sprite.rotation = reducedMotion ? 0 : rotation;
      sprite.blendMode =
        texture === this.vfx.puff || texture === this.vfx.petal || texture === this.vfx.heart
          ? "normal"
          : "add";
      sprite.visible = true;
    };

    const active = state.playground?.active;
    const prop = active === undefined
      ? undefined
      : area.playground?.find((item) => item.id === active.propId);

    if (active !== undefined && prop !== undefined) {
      if (active.kind === "swing") {
        // Vivid drifting leaf-breeze particles flanking the swing frame.
        const leafCount = reducedMotion ? 4 : 6;
        for (let i = 0; i < leafCount; i += 1) {
          const cycle = reducedMotion ? 0.15 + i * 0.22 : ((active.tick * 0.016 + i * 0.17) % 1);
          const lx = prop.x - 135 + cycle * 270;
          const ly = prop.y - 165 + i * 20 + Math.sin(cycle * Math.PI * 2 + i) * 16;
          const alpha =
            Math.max(0.45, Math.sin(cycle * Math.PI)) * (0.75 + 0.25 * active.amplitude);
          emit(
            this.vfx.petal, lx, ly, 1.0 + 0.25 * active.amplitude,
            alpha, PLAYGROUND_LEAF_TINTS[i % PLAYGROUND_LEAF_TINTS.length] ?? 0x9fd98a, cycle * 3.6,
          );
        }
        // Pump giggle sparkles & cheering hearts flanking the swing!
        const pumpAge = active.lastPumpTick >= 0 ? state.tick - active.lastPumpTick : 999;
        if (pumpAge >= 0 && pumpAge < 34) {
          const u = pumpAge / 34;
          for (let i = 0; i < 6; i += 1) {
            const angle = (i / 6) * Math.PI * 2 + 0.28;
            const r = 64 + u * 56;
            emit(
              i % 2 === 0 ? this.vfx.sparkle : this.vfx.heart,
              prop.x + Math.cos(angle) * r,
              prop.y - 96 + Math.sin(angle) * r * 0.58 - u * 16,
              0.92 * (1 - u * 0.3),
              (1 - u * 0.78) * 0.96,
              i % 2 === 0 ? 0xffd94a : 0xff70a6,
            );
          }
        }
      } else if (active.kind === "slide") {
        const pose = slideRiderPose(prop, active.tick, active.duration);
        if (pose.phase === "swoosh") {
          for (let i = 0; i < 3; i += 1) {
            emit(
              this.vfx.sparkle, pose.x - 10 - i * 9, pose.y - pose.lift - 10 - i * 6,
              0.28 - i * 0.04, 0.7 - i * 0.18, 0xffe484,
            );
          }
        }
        if (pose.landingBurst) {
          const burstU = (active.tick - Math.floor(active.duration * 0.84)) / 10;
          for (let i = 0; i < 4; i += 1) {
            const side = i < 2 ? -1 : 1;
            const spread = (i % 2 === 0 ? 14 : 26) * (0.4 + burstU);
            emit(
              this.vfx.puff, pose.x + side * spread, pose.y + 4 - burstU * 10,
              0.42 + burstU * 0.22, (1 - burstU) * 0.65, 0xf2e4c8,
            );
            emit(
              this.vfx.sparkle, pose.x + side * spread * 1.1, pose.y - 16 - burstU * 24,
              0.34 * (1 - burstU * 0.3), (1 - burstU) * 0.9, 0xffe884,
            );
          }
        }
      } else if (active.kind === "seesaw") {
        const bounceAge = active.lastBounceTick >= 0 ? state.tick - active.lastBounceTick : 999;
        if (bounceAge >= 0 && bounceAge < 26) {
          const u = bounceAge / 26;
          emit(this.vfx.heart, prop.x - 38, prop.y - 68 - u * 24, 0.36, (1 - u) * 0.85, 0xff94ba);
          emit(this.vfx.sparkle, prop.x + 38, prop.y - 68 - u * 24, 0.38, (1 - u) * 0.88, 0xffe884);
        }
      } else if (active.kind === "sandbox") {
        const tint = PLAYGROUND_FIND_TINTS[active.find];
        if (active.tick < 20) {
          const du = active.tick / 20;
          for (let i = 0; i < 4; i += 1) {
            const side = i % 2 === 0 ? -1 : 1;
            emit(
              this.vfx.puff, prop.x + side * (12 + du * 24), prop.y - 4 - du * 18,
              0.36 + du * 0.16, (1 - du) * 0.72, 0xf0d29c,
            );
          }
        }
        if (active.tick >= 14) {
          const ru = Math.min(1, (active.tick - 14) / 22);
          emit(this.vfx.softGlow, prop.x, prop.y - 26 - ru * 34, 0.56, (1 - ru * 0.6) * 0.7, tint);
          emit(
            this.vfx.sparkle, prop.x, prop.y - 26 - ru * 34,
            0.48 * (1 - ru * 0.25), 1 - ru * 0.7, tint, ru * 2.4,
          );
          emit(
            this.vfx.sparkle, prop.x - 16, prop.y - 18 - ru * 26,
            0.28, (1 - ru) * 0.8, 0xfff5c0,
          );
          emit(
            this.vfx.sparkle, prop.x + 16, prop.y - 22 - ru * 30,
            0.28, (1 - ru) * 0.8, 0xfff5c0,
          );
        }
      }
    }

    const hasGlint = this.mounted.some(
      (item) => item.glint !== null && item.glint.parent === this.fxLayer && item.glint.visible,
    );
    this.fxLayer.visible = cursor > 0 || hasGlint;
  }

  renderInfo(area: Area | undefined, state: State): PlaygroundRenderInfo {
    return playgroundRenderInfo(area, state);
  }

  destroy(): void {
    this.clear();
    this.groundLayer.destroy({ children: true });
    this.fxLayer.destroy({ children: true });
  }
}

import { Assets, Container, Sprite, type Spritesheet } from "pixi.js";
import {
  binocularsVistaCamera,
  seesawPose,
  slideRiderPose,
  smoothWave,
  swingCheerSlots,
  swingSeatPose,
  type Area,
  type Direction,
  type PlaygroundPropDef,
  type Point,
  type SandboxFindKind,
  type State,
  type VistaCameraState,
} from "../core";
import { makeShadowSprite } from "./battle-view";
import type { VfxTextures } from "./vfx-textures";

export const PLAYGROUND_ATLAS_ALIAS = "playground-props-sheet";
export const PLAYGROUND_ATLAS_URL = "assets/props/playground/playground.json";

export type PlaygroundRenderInfo = {
  propCount: number;
  activeKind: NonNullable<State["playground"]>["active"] extends infer A
    ? A extends { kind: infer K } ? K | null : null
    : null;
  activePropId: string | null;
  pumps: number;
  bounces: number;
  partnerId: string | null;
  vistaLabel: string | null;
};

export type PlaygroundActorOverride = {
  x: number;
  y: number;
  lift: number;
  facing: Direction;
  pose: "sit" | "cheer" | "walk";
  rotation: number;
  zIndex: number;
};

export type PlaygroundEntityOverrides = {
  fae: PlaygroundActorOverride | null;
  party: ReadonlyMap<string, PlaygroundActorOverride>;
};

const FX_POOL_SIZE = 24;
const LEAF_TINTS: readonly number[] = [0x9fd98a, 0xffe484, 0xffb3a7, 0x9ad4e8];
const FIND_TINTS: Readonly<Record<SandboxFindKind, number>> = {
  "scallop-shell": 0xffb5c8,
  "sea-glass-star": 0x8be2d8,
  "sand-dollar": 0xffe07d,
  "clover-pebble": 0xa6de94,
};

type MountedProp = {
  def: PlaygroundPropDef;
  primary: Sprite;
  secondary: Sprite | null;
  shadow: Sprite;
  glint: Sprite | null;
};

/** Computes pure Pixi-free actor render overrides for Fae & party during playground rides. */
export function computePlaygroundEntityOverrides(
  area: Area,
  state: State,
  reducedMotion: boolean,
): PlaygroundEntityOverrides | null {
  const active = state.playground?.active;
  if (active === undefined || area.playground === undefined) return null;
  const prop = area.playground.find((item) => item.id === active.propId);
  if (prop === undefined) return null;

  const party = new Map<string, PlaygroundActorOverride>();

  if (active.kind === "swing") {
    const pose = swingSeatPose(prop, reducedMotion ? 0 : active.tick, active.amplitude);
    const fae: PlaygroundActorOverride = {
      x: pose.seatX,
      y: prop.y + 4,
      lift: pose.lift + 14,
      facing: "down",
      pose: "sit",
      rotation: reducedMotion ? 0 : pose.tiltNorm * 0.12,
      zIndex: prop.y + 12,
    };
    const pumpAge = active.lastPumpTick >= 0 ? state.tick - active.lastPumpTick : 999;
    const cheerHop = !reducedMotion && pumpAge >= 0 && pumpAge < 16
      ? 4 * (pumpAge / 16) * (1 - pumpAge / 16) * 14
      : 0;
    for (const slot of swingCheerSlots(prop, state.party)) {
      const member = state.party.find((item) => item.id === slot.id);
      if (member === undefined) continue;
      party.set(member.id, {
        x: member.x,
        y: member.y,
        lift: cheerHop,
        facing: slot.facing,
        pose: "cheer",
        rotation: 0,
        zIndex: member.y,
      });
    }
    return { fae, party };
  }

  if (active.kind === "slide") {
    const pose = slideRiderPose(prop, active.tick, active.duration);
    const fae: PlaygroundActorOverride = {
      x: pose.x,
      y: prop.y + 12,
      lift: pose.lift,
      facing: pose.phase === "land" ? "down" : "right",
      pose: pose.pose,
      rotation: !reducedMotion && pose.phase === "swoosh" ? 0.14 : 0,
      zIndex: prop.y + 16,
    };
    return { fae, party };
  }

  if (active.kind === "seesaw") {
    const pose = seesawPose(prop, active);
    const faeFacing: Direction = active.faeSide === "left" ? "right" : "left";
    const partnerFacing: Direction = active.faeSide === "left" ? "left" : "right";
    const fae: PlaygroundActorOverride = {
      x: pose.faeX,
      y: pose.faeY,
      lift: pose.faeLift,
      facing: faeFacing,
      pose: "sit",
      rotation: reducedMotion ? 0 : pose.tilt * 0.08,
      zIndex: prop.y + 14,
    };
    const partnerPresent = state.party.some((member) => member.id === active.partnerId);
    if (partnerPresent) {
      party.set(active.partnerId, {
        x: pose.partnerX,
        y: pose.partnerY,
        lift: pose.partnerLift,
        facing: partnerFacing,
        pose: active.partnerId === "maddie" ? "cheer" : "sit",
        rotation: reducedMotion ? 0 : pose.tilt * 0.08,
        zIndex: prop.y + 14,
      });
    }
    return { fae, party };
  }

  if (active.kind === "sandbox") {
    const celebrating = active.tick >= 16;
    const bounce = !reducedMotion && celebrating
      ? Math.max(0, 4 * ((active.tick - 16) / 20) * (1 - (active.tick - 16) / 20) * 10)
      : 0;
    const fae: PlaygroundActorOverride = {
      x: state.player.x,
      y: state.player.y,
      lift: bounce,
      facing: state.facing,
      pose: celebrating ? "cheer" : "sit",
      rotation: 0,
      zIndex: state.player.y,
    };
    return { fae, party };
  }

  return null;
}

/** Evaluates active binocular vista camera focus & zoom, or null when not peeking. */
export function resolvePlaygroundVista(
  state: State,
  playerPos: Point,
  reducedMotion: boolean,
): VistaCameraState | null {
  const active = state.playground?.active;
  if (active === undefined || active.kind !== "binoculars") return null;
  return binocularsVistaCamera(active, playerPos, reducedMotion);
}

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
  private mounted: MountedProp[] = [];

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

    for (const def of defs) {
      const shadow = this.track(
        makeShadowSprite(this.vfx.contactShadow, `shadow:playground:${def.id}`),
      );
      this.layers.shadowLayer.addChild(shadow);

      const primary = this.track(new Sprite());
      primary.label = `playground:${def.id}`;
      let secondary: Sprite | null = null;
      let glint: Sprite | null = null;

      if (def.kind === "sandbox") {
        primary.anchor.set(0.5, 0.52);
        primary.scale.set(0.6);
        primary.position.set(def.x, def.y);
        this.groundLayer.addChild(primary);
        glint = this.track(new Sprite(this.vfx.sparkle));
        glint.label = `playground:glint:${def.id}`;
        glint.anchor.set(0.5);
        glint.tint = 0xfff0a8;
        glint.blendMode = "add";
        this.groundLayer.addChild(glint);
      } else if (def.kind === "swing") {
        primary.anchor.set(0.5, 0.94);
        primary.scale.set(0.86);
        primary.position.set(def.x, def.y);
        primary.zIndex = def.y;
        this.layers.depth.addChild(primary);
        secondary = this.track(new Sprite());
        secondary.label = `playground:${def.id}:seat`;
        secondary.anchor.set(0.5, 0.06);
        secondary.scale.set(0.6);
        secondary.position.set(def.x, def.y - 148);
        secondary.zIndex = def.y + 4;
        this.layers.depth.addChild(secondary);
      } else if (def.kind === "seesaw") {
        primary.anchor.set(0.5, 0.94);
        primary.scale.set(0.46);
        primary.position.set(def.x, def.y);
        primary.zIndex = def.y;
        this.layers.depth.addChild(primary);
        secondary = this.track(new Sprite());
        secondary.label = `playground:${def.id}:plank`;
        secondary.anchor.set(0.5, 0.56);
        secondary.scale.set(0.82);
        secondary.position.set(def.x, def.y - 32);
        secondary.zIndex = def.y + 4;
        this.layers.depth.addChild(secondary);
      } else {
        primary.anchor.set(0.5, 0.94);
        const scale =
          def.kind === "slide" ? 0.72
            : def.kind === "binoculars" ? 0.56
              : def.kind === "pennant" ? 0.64
                : 0.56;
        primary.scale.set(scale);
        primary.position.set(def.x, def.y);
        primary.zIndex = def.y;
        this.layers.depth.addChild(primary);
        if (def.kind === "binoculars" || def.kind === "signpost") {
          glint = this.track(new Sprite(this.vfx.sparkle));
          glint.label = `playground:glint:${def.id}`;
          glint.anchor.set(0.5);
          glint.tint = 0xffe896;
          glint.blendMode = "add";
          this.fxLayer.addChild(glint);
        }
      }

      this.mounted.push({ def, primary, secondary, shadow, glint });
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
    const active = state.playground?.active;
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(state.tick * 0.085);
    let hasGround = false;

    for (const item of this.mounted) {
      const { def, primary, secondary, shadow, glint } = item;
      const frameName =
        def.kind === "swing" ? "swing-frame"
          : def.kind === "slide" ? "park-slide"
            : def.kind === "seesaw" ? "seesaw-base"
              : def.kind === "sandbox" ? "sandbox"
                : def.kind === "binoculars" ? "vista-binoculars"
                  : def.kind === "pennant" ? "bay-pennant"
                    : "pass-signpost";
      const texture = sheet?.textures[frameName];
      const ok = texture !== undefined;
      primary.visible = ok;
      shadow.visible = ok && def.kind !== "sandbox";
      if (!ok) {
        if (secondary !== null) secondary.visible = false;
        if (glint !== null) glint.visible = false;
        continue;
      }
      primary.texture = texture;

      if (def.kind === "sandbox") {
        hasGround = true;
        if (glint !== null) {
          glint.visible = true;
          glint.position.set(def.x + 22, def.y + 4);
          glint.scale.set(0.24 + 0.14 * pulse);
          glint.alpha = 0.42 + 0.38 * pulse;
        }
      } else if (def.kind === "swing") {
        shadow.position.set(def.x, def.y + 2);
        shadow.width = 152;
        shadow.height = 34;
        shadow.alpha = shadowAlpha * 0.85;
        const seatTex = sheet?.textures["swing-seat"];
        if (secondary !== null) {
          secondary.visible = seatTex !== undefined;
          if (seatTex !== undefined) {
            secondary.texture = seatTex;
            const riding = active?.kind === "swing" && active.propId === def.id;
            const swingTick = riding ? active.tick : state.tick;
            const amp = riding ? active.amplitude : (reducedMotion ? 0 : 0.11);
            const pose = swingSeatPose(def, reducedMotion ? 0 : swingTick, amp);
            secondary.position.set(def.x, def.y - 148);
            secondary.rotation = reducedMotion ? 0 : -pose.swayNorm * 0.28;
            const stretchY = 0.6 * (1 - 0.08 * Math.abs(pose.swayNorm));
            secondary.scale.set(0.6, stretchY);
          }
        }
      } else if (def.kind === "seesaw") {
        shadow.position.set(def.x, def.y + 2);
        shadow.width = 148;
        shadow.height = 28;
        shadow.alpha = shadowAlpha * 0.9;
        const plankTex = sheet?.textures["seesaw-plank"];
        if (secondary !== null) {
          secondary.visible = plankTex !== undefined;
          if (plankTex !== undefined) {
            secondary.texture = plankTex;
            const riding = active?.kind === "seesaw" && active.propId === def.id;
            const tilt = riding
              ? active.tilt
              : (reducedMotion ? -0.14 : -0.14 + 0.04 * smoothWave(state.tick, 140));
            secondary.position.set(def.x, def.y - 32);
            secondary.rotation = tilt * 0.24;
          }
        }
      } else if (def.kind === "slide") {
        shadow.position.set(def.x + 2, def.y + 2);
        shadow.width = 126;
        shadow.height = 32;
        shadow.alpha = shadowAlpha * 0.85;
      } else if (def.kind === "pennant") {
        shadow.position.set(def.x, def.y + 2);
        shadow.width = 108;
        shadow.height = 22;
        shadow.alpha = shadowAlpha * 0.7;
        const flutter = reducedMotion ? 0 : Math.sin(state.tick * 0.09 + def.x * 0.01);
        primary.rotation = flutter * 0.025;
        primary.scale.set(0.64, 0.64 * (1 + flutter * 0.018));
      } else if (def.kind === "binoculars") {
        shadow.position.set(def.x, def.y + 2);
        shadow.width = 58;
        shadow.height = 22;
        shadow.alpha = shadowAlpha * 0.88;
        if (glint !== null) {
          glint.visible = true;
          glint.position.set(def.x + 14, def.y - 98);
          glint.scale.set(0.28 + 0.12 * pulse);
          glint.alpha = 0.42 + 0.38 * pulse;
        }
      } else {
        shadow.position.set(def.x, def.y + 2);
        shadow.width = 58;
        shadow.height = 20;
        shadow.alpha = shadowAlpha * 0.85;
        if (glint !== null) {
          glint.visible = true;
          glint.position.set(def.x + 2, def.y - 72);
          glint.scale.set(0.2 + 0.09 * pulse);
          glint.alpha = 0.3 + 0.28 * pulse;
        }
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
            alpha, LEAF_TINTS[i % LEAF_TINTS.length] ?? 0x9fd98a, cycle * 3.6,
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
        const tint = FIND_TINTS[active.find];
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
    const active = state.playground?.active;
    return {
      propCount: area?.playground?.length ?? 0,
      activeKind: active?.kind ?? null,
      activePropId: active?.propId ?? null,
      pumps: active?.kind === "swing" ? active.pumps : 0,
      bounces: active?.kind === "seesaw" ? active.bounces : 0,
      partnerId: active?.kind === "seesaw" ? active.partnerId : null,
      vistaLabel: active?.kind === "binoculars" ? active.vistaLabel : null,
    };
  }

  destroy(): void {
    this.clear();
    this.groundLayer.destroy({ children: true });
    this.fxLayer.destroy({ children: true });
  }
}

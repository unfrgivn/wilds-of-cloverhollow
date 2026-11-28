import { Assets, Graphics, Sprite, Spritesheet } from "pixi.js";
import type { Point } from "../core";
import {
  evaluateDefeatCutscene,
  type DefeatCutsceneStage,
} from "./battle-defeat";
import { makeShadowSprite } from "./battle-stage-render";
import type { BattleVfxParticle } from "./battle-vfx";
import type { VfxTextures } from "./vfx-textures";

export type BattleDefeatRenderInfo = {
  stage: DefeatCutsceneStage;
  blackout: number;
  frame: string;
  optionsReady: boolean;
};

export type BattleDefeatRenderParams = {
  phaseTicks: number;
  tick: number;
  faeX: number;
  faeY: number;
  x: number;
  y: number;
  scale: number;
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
  reducedMotion: boolean;
  faeScale: number;
  battleFae: Sprite;
  faeSheet: Spritesheet;
  fallbackTexture: Sprite["texture"] | undefined;
};

export class BattleDefeatRenderer {
  readonly curtain = new Graphics();
  readonly spotlight: Sprite;
  readonly shadow: Sprite;
  private curtainKey = "";
  private lastInfo: BattleDefeatRenderInfo | null = null;

  constructor(vfx: VfxTextures) {
    this.curtain.label = "battle:defeat-curtain";
    this.curtain.visible = false;
    this.spotlight = new Sprite(vfx.softGlow);
    this.spotlight.label = "battle:defeat-spotlight";
    this.spotlight.anchor.set(0.5);
    this.spotlight.tint = 0xd8ccff;
    this.spotlight.visible = false;
    this.shadow = makeShadowSprite(vfx.contactShadow, "battle:defeat-shadow");
    this.shadow.visible = false;
  }

  hide(): void {
    this.curtain.visible = false;
    this.spotlight.visible = false;
    this.shadow.visible = false;
    this.lastInfo = null;
  }

  info(): BattleDefeatRenderInfo | null {
    return this.lastInfo;
  }

  render(params: BattleDefeatRenderParams): {
    vfx: BattleVfxParticle[];
    faeAnchor: Point;
  } {
    const defeat = evaluateDefeatCutscene({
      phaseTicks: params.phaseTicks,
      tick: params.tick,
      from: { x: params.faeX, y: params.faeY },
      center: { x: params.viewWidth * 0.5, y: params.viewHeight * 0.53 },
      reducedMotion: params.reducedMotion,
    });
    const rx = -params.x / params.scale;
    const ry = -params.y / params.scale;
    const rw = params.width / params.scale;
    const rh = params.height / params.scale;
    const key = `${rx.toFixed(1)},${ry.toFixed(1)},${rw.toFixed(1)},${rh.toFixed(1)}`;
    if (key !== this.curtainKey) {
      this.curtainKey = key;
      this.curtain.clear().rect(rx, ry, rw, rh).fill(0x05040a);
    }
    this.curtain.alpha = defeat.blackoutAlpha;
    this.curtain.visible = defeat.blackoutAlpha > 0.001;
    this.spotlight.visible = defeat.spotlightAlpha > 0.001;
    this.spotlight.position.set(defeat.faePosition.x, defeat.faePosition.y - 36);
    this.spotlight.width = 340;
    this.spotlight.height = 150;
    this.spotlight.alpha = defeat.spotlightAlpha;
    this.shadow.visible = defeat.shadow.alpha > 0.001;
    this.shadow.position.set(defeat.faePosition.x, defeat.faePosition.y);
    this.shadow.width = defeat.shadow.width;
    this.shadow.height = defeat.shadow.height;
    this.shadow.alpha = defeat.shadow.alpha;

    const sheet = Assets.get<Spritesheet | undefined>(defeat.sprite.sheet);
    const texture =
      sheet?.animations[defeat.sprite.animation]?.[0] ??
      params.faeSheet.animations.idle_down?.[0] ??
      params.fallbackTexture;
    if (texture !== undefined) {
      params.battleFae.texture = texture;
      if (texture.defaultAnchor !== undefined) {
        params.battleFae.anchor.copyFrom(texture.defaultAnchor);
      }
      params.battleFae.scale.set(
        (defeat.sprite.flipX ? -1 : 1) * params.faeScale * defeat.pose.scaleX,
        params.faeScale * defeat.pose.scaleY,
      );
      params.battleFae.position.set(
        defeat.faePosition.x + defeat.pose.offsetX,
        defeat.faePosition.y + defeat.pose.offsetY,
      );
      params.battleFae.rotation = defeat.pose.rotation;
      params.battleFae.tint = 0xffffff;
    }

    this.lastInfo = {
      stage: defeat.stage,
      blackout: defeat.blackoutAlpha,
      frame: defeat.sprite.flipX
        ? `${defeat.sprite.animation}:flip`
        : defeat.sprite.animation,
      optionsReady: defeat.optionsReady,
    };
    return {
      vfx: defeat.vfx,
      faeAnchor: { x: defeat.faePosition.x, y: defeat.faePosition.y - 72 },
    };
  }
}

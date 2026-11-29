import { type Container, type Graphics, Sprite, type Texture } from "pixi.js";
import type { Point } from "../core";

export type BattleBackdropBounds = { x: number; y: number; width: number; height: number };

/** Creates a centered shadow/VFX sprite with an explicit Pixi scene-graph label. */
export function makeShadowSprite(texture: Texture, label: string): Sprite {
  const sprite = new Sprite(texture);
  sprite.label = label;
  sprite.anchor.set(0.5);
  return sprite;
}

/** Pre-allocates a hidden pool of labeled sprites mounted onto a layer container. */
export function makeSpritePool(
  layer: Container, texture: Texture, prefix: string, count: number,
): Sprite[] {
  return Array.from({ length: count }, (_, i) => {
    const sprite = makeShadowSprite(texture, `${prefix}:${i}`);
    sprite.visible = false;
    layer.addChild(sprite);
    return sprite;
  });
}

/** Creates a centered stage lighting underlay sprite with preset alpha/tint/blend. */
export function makeUnderlaySprite(
  texture: Texture, label: string, alpha: number, tint?: number, blendMode?: "normal" | "screen",
): Sprite {
  const sprite = makeShadowSprite(texture, label);
  if (tint !== undefined) sprite.tint = tint;
  if (blendMode !== undefined) sprite.blendMode = blendMode;
  sprite.alpha = alpha;
  return sprite;
}

/** Positions and tints a battle stage mood wave or spotlight sprite from computed bounds. */
export function applyMoodSprite(
  sprite: Sprite,
  box: { x: number; y: number; width: number; height: number; tint: number; alpha: number },
  tint: number,
  alpha: number,
): void {
  sprite.position.set(box.x, box.y);
  sprite.width = box.width;
  sprite.height = box.height;
  sprite.tint = tint;
  sprite.alpha = alpha;
}

/** Hides all pooled sprites starting at `start` without mutating or reallocating the pool. */
export function hideTail(pool: readonly Sprite[], start: number): void {
  for (let i = start; i < pool.length; i += 1) {
    const sprite = pool[i];
    if (sprite !== undefined) sprite.visible = false;
  }
}

/** Draws the floating die-cut golden turn chevron and coral-gold multi-foe target chevron. */
export function initBattleStageIndicators(
  turnIndicator: Graphics, targetIndicator: Graphics,
): void {
  turnIndicator.label = "battle:turn-indicator";
  turnIndicator.visible = false;
  turnIndicator
    .poly([-13, -18, 13, -18, 0, 2]).fill({ color: 0x47321f })
    .poly([-10.5, -16, 10.5, -16, 0, -0.5]).fill({ color: 0xfffdf7 })
    .poly([-7.5, -14, 7.5, -14, 0, -3.5]).fill({ color: 0xffe27a });
  targetIndicator.label = "battle:target-indicator";
  targetIndicator.visible = false;
  targetIndicator
    .poly([-14, -20, 14, -20, 0, 2]).fill({ color: 0x47321f })
    .poly([-11, -18, 11, -18, 0, -0.5]).fill({ color: 0xfffdf7 })
    .poly([-8, -16, 8, -16, 0, -3.5]).fill({ color: 0xff8b6b })
    .poly([-4.5, -14.5, 4.5, -14.5, 0, -7]).fill({ color: 0xffe27a });
}

/** Positions and scales a critter contact shadow sprite from height, swell, and lift. */
export function applyFoeShadowSprite(
  shadow: Sprite, x: number, y: number, battleHeight: number, swell: number, lift: number,
): void {
  const base = Math.min(190, Math.max(92, battleHeight * 0.58));
  const shadowScale = (1 + (swell - 1) * 0.65) * lift;
  shadow.position.set(x, y);
  shadow.width = base * shadowScale;
  shadow.height = base * 0.32 * (1 + (swell - 1) * 0.5) * lift;
  shadow.alpha = 0.34 * lift;
}

/** Updates a floating turn/target chevron graphic above an optional combatant head anchor. */
export function updateStageIndicator(
  indicator: Graphics, head: Point | undefined, tick: number,
  reducedMotion: boolean, yOffset: number, period: number,
): void {
  if (head === undefined) {
    indicator.visible = false;
    return;
  }
  const bob = reducedMotion ? 0 : Math.sin(tick / period) * 5;
  indicator.visible = true;
  indicator.position.set(head.x, head.y + yOffset + bob);
}

/** Configures a pooled battle weather or VFX sprite in place with zero allocations. */
export function paintPooledSprite(
  sprite: Sprite, texture: Texture, blend: "normal" | "add", tint: number, alpha: number,
  scaleX: number, scaleY: number, rotation: number, x: number, y: number,
): void {
  sprite.visible = true;
  sprite.texture = texture;
  sprite.blendMode = blend;
  sprite.tint = tint;
  sprite.alpha = alpha;
  sprite.scale.set(scaleX, scaleY);
  sprite.rotation = rotation;
  sprite.position.set(x, y);
}

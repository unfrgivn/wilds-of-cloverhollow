import type { Container, Sprite, Texture } from "pixi.js";
import type { Area, Point, State, World } from "../core";
import {
  collectGrassMovers, FOOTSTEP_POOL_SIZE, forEachNearbyGrassCell, GRASS_RADIUS_DEFAULT,
  surfaceMapHasGrass, writeGrassTuftSway, type FootstepSlot, type GrassMover,
  type GrassSwayResult,
} from "./ground-reactivity-math";
import { createGrassTuftPool, type GroundTextureSet } from "./ground-reactivity-pools";
import type { VfxTextures } from "./vfx-textures";

export type GrassTuftPoolState = {
  readonly sprites: Sprite[];
  readonly movers: GrassMover[];
  readonly pointScratch: Point;
  readonly swayScratch: GrassSwayResult;
  activeCount: number;
};

/** Mounts the pooled meadow grass-tuft & wildflower sprite layer and zero-alloc scratch state. */
export function mountGrassTuftPool(
  grassLayer: Container,
  tuftTexture: Texture,
): GrassTuftPoolState {
  const { sprites, movers } = createGrassTuftPool(grassLayer, tuftTexture);
  return {
    sprites, movers, pointScratch: { x: 0, y: 0 },
    swayScratch: { rotation: 0, scaleX: 1, scaleY: 1, bend: 0 }, activeCount: 0,
  };
}

/** Hides all pooled grass tufts and clears the active count. */
export function clearGrassTuftPool(grassLayer: Container, pool: GrassTuftPoolState): void {
  pool.activeCount = 0;
  grassLayer.visible = false;
  for (let i = 0; i < pool.sprites.length; i += 1) {
    const sprite = pool.sprites[i];
    if (sprite !== undefined) sprite.visible = false;
  }
}

/** Syncs nearby meadow grass tufts & wildflowers around Fae with zero per-frame allocations. */
export function syncGrassTuftPool(
  world: World, grassLayer: Container, pool: GrassTuftPoolState, textures: GroundTextureSet,
  state: State, area: Area, playerPos: Point, reducedMotion: boolean, paused: boolean,
): void {
  if (
    paused || reducedMotion || area.id === "harness" ||
    state.battle !== null || state.arcade !== null || state.transition !== null
  ) {
    clearGrassTuftPool(grassLayer, pool);
    return;
  }
  const map = world.surfaces[area.id];
  if (map === undefined || !surfaceMapHasGrass(map)) {
    clearGrassTuftPool(grassLayer, pool);
    return;
  }
  const moverCount = collectGrassMovers(state, playerPos, pool.movers);
  const used = forEachNearbyGrassCell(
    map, area, playerPos, GRASS_RADIUS_DEFAULT, pool.pointScratch,
    (index, x, y, h1, h2, hasFlower, flowerTint, edgeAlpha) => {
      const sprite = pool.sprites[index];
      if (sprite === undefined) return false;
      const texture = hasFlower ? textures.flower : textures.tuft;
      if (sprite.texture !== texture) sprite.texture = texture;
      const baseScale = 0.82 + (((h2 >>> 8) & 0xff) / 255) * 0.4;
      const flipX = (h2 & 16) === 0 ? 1 : -1;
      const sway = writeGrassTuftSway(
        x, y, pool.movers, moverCount, state.tick, h1, false, pool.swayScratch,
      );
      sprite.visible = true;
      sprite.position.set(x, y);
      sprite.scale.set(flipX * baseScale * sway.scaleX, baseScale * sway.scaleY);
      sprite.rotation = sway.rotation;
      sprite.tint = hasFlower ? flowerTint : 0xffffff;
      sprite.alpha = 0.92 * edgeAlpha;
      return true;
    },
  );
  for (let i = used; i < pool.sprites.length; i += 1) {
    const sprite = pool.sprites[i];
    if (sprite !== undefined) sprite.visible = false;
  }
  pool.activeCount = used;
  grassLayer.visible = used > 0;
}

/** Deactivates and hides every pooled footstep & puddle-ripple particle sprite. */
export function clearFootstepPoolSprites(
  slots: readonly FootstepSlot[], sprites: readonly Sprite[],
): void {
  for (let i = 0; i < FOOTSTEP_POOL_SIZE; i += 1) {
    const slot = slots[i];
    if (slot !== undefined) slot.active = false;
    const sprite = sprites[i];
    if (sprite !== undefined) sprite.visible = false;
  }
}

/** Advances and syncs active footstep puff & puddle-ripple sprites for the current tick. */
export function syncFootstepPoolSprites(
  slots: readonly FootstepSlot[], sprites: readonly Sprite[],
  textures: GroundTextureSet, vfx: VfxTextures, tick: number,
): number {
  let activeCount = 0;
  for (let i = 0; i < FOOTSTEP_POOL_SIZE; i += 1) {
    const slot = slots[i];
    const sprite = sprites[i];
    if (slot === undefined || sprite === undefined || !slot.active) {
      if (sprite !== undefined) sprite.visible = false;
      continue;
    }
    const rawAge = tick - slot.bornTick - slot.delay;
    if (rawAge < -slot.delay || rawAge >= slot.life) {
      slot.active = false; sprite.visible = false;
      continue;
    }
    activeCount += 1;
    if (rawAge < 0) { sprite.visible = false; continue; }
    const u = rawAge / slot.life;
    const scale = slot.startScale + (slot.endScale - slot.startScale) * u;
    const texture = slot.texture === "snowCrystal" ? textures.snowCrystal : vfx[slot.texture];
    if (sprite.texture !== texture) sprite.texture = texture;
    if (sprite.blendMode !== slot.blend) sprite.blendMode = slot.blend;
    sprite.visible = true;
    sprite.position.set(
      slot.x + slot.vx * rawAge,
      slot.y + slot.vy * rawAge + 0.5 * slot.gravity * rawAge * rawAge,
    );
    sprite.scale.set(scale, scale * slot.scaleYRatio);
    sprite.rotation = slot.rotation + u * slot.spin * slot.life;
    sprite.tint = slot.tint;
    sprite.alpha = slot.baseAlpha * (1 - u * u);
  }
  return activeCount;
}

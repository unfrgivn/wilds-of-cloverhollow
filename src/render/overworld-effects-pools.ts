import { type Container, Sprite } from "pixi.js";
import { OVERWORLD_HEAL_BURST_POOL_SIZE, type HealBurstParticle } from "./overworld-heal-vfx";
import { computeLanternMote, LANTERN_MOTE_COUNT, LANTERN_MOTE_TINTS } from "./overworld-render";
import type { StarGemGlint } from "./overworld-vfx-glints";
import type { VfxTextures } from "./vfx-textures";

export type StarGemPoolEntry = { halo: Sprite; star: Sprite };

export function createLanternMotePool(layer: Container, vfx: VfxTextures): Sprite[] {
  layer.label = "lantern:motes";
  const motes: Sprite[] = [];
  for (let i = 0; i < LANTERN_MOTE_COUNT; i += 1) {
    const mote = new Sprite(vfx.sparkle);
    mote.label = `lantern:mote:${i}`;
    mote.anchor.set(0.5);
    mote.blendMode = "add";
    mote.tint = LANTERN_MOTE_TINTS[i % LANTERN_MOTE_TINTS.length] ?? 0xd4b0ff;
    motes.push(mote);
    layer.addChild(mote);
  }
  return motes;
}

export function syncLanternMotePool(
  motes: readonly Sprite[],
  centerX: number,
  centerY: number,
  tick: number,
  blend: number,
  reducedMotion = false,
): void {
  for (let i = 0; i < motes.length; i += 1) {
    const mote = motes[i];
    if (mote === undefined) continue;
    const spec = computeLanternMote(i, motes.length, centerX, centerY, tick, blend, reducedMotion);
    mote.position.set(spec.x, spec.y);
    mote.scale.set(spec.scale);
    mote.alpha = spec.alpha;
  }
}

export function createHealBurstPool(layer: Container, vfx: VfxTextures): Sprite[] {
  layer.label = "overworld:heal-burst";
  layer.visible = false;
  const pool: Sprite[] = [];
  for (let i = 0; i < OVERWORLD_HEAL_BURST_POOL_SIZE; i += 1) {
    const sprite = new Sprite(vfx.sparkle);
    sprite.label = `overworld:heal-burst:${i}`;
    sprite.anchor.set(0.5);
    sprite.visible = false;
    pool.push(sprite);
    layer.addChild(sprite);
  }
  return pool;
}

export function hideHealBurstPool(layer: Container, pool: readonly Sprite[]): void {
  layer.visible = false;
  for (const sprite of pool) sprite.visible = false;
}

export function syncHealBurstPool(
  layer: Container,
  pool: readonly Sprite[],
  vfx: VfxTextures,
  particles: readonly HealBurstParticle[],
): number {
  if (particles.length === 0) {
    if (layer.visible) hideHealBurstPool(layer, pool);
    return 0;
  }
  const drawn = Math.min(particles.length, pool.length);
  let visibleCount = 0;
  for (let i = 0; i < pool.length; i += 1) {
    const sprite = pool[i];
    if (sprite === undefined) continue;
    const p = i < drawn ? particles[i] : undefined;
    if (p === undefined || p.alpha <= 0.01) { sprite.visible = false; continue; }
    sprite.visible = true;
    sprite.texture = vfx[p.sprite];
    sprite.position.set(p.x, p.y);
    sprite.scale.set(p.scale);
    sprite.alpha = p.alpha;
    sprite.tint = p.tint;
    sprite.rotation = p.rotation;
    sprite.blendMode = p.sprite === "softGlow" ? "add" : "normal";
    visibleCount += 1;
  }
  layer.visible = visibleCount > 0;
  return visibleCount;
}

export function clearStarGemPool(pool: readonly StarGemPoolEntry[]): void {
  for (const entry of pool) {
    entry.halo.visible = false;
    entry.star.visible = false;
  }
}

export function syncStarGemPool(
  layer: Container,
  pool: StarGemPoolEntry[],
  vfx: VfxTextures,
  glints: readonly StarGemGlint[],
): number {
  for (let i = 0; i < glints.length; i += 1) {
    const glint = glints[i];
    if (glint === undefined) continue;
    let entry = pool[i];
    if (entry === undefined) {
      const halo = new Sprite(vfx.softGlow);
      halo.label = `stargem:halo:${i}`;
      halo.anchor.set(0.5);
      halo.blendMode = "add";
      const star = new Sprite(vfx.starGemCharm);
      star.label = `stargem:star:${i}`;
      star.anchor.set(0.5);
      star.blendMode = "normal";
      star.tint = 0xffffff;
      layer.addChild(halo, star);
      entry = { halo, star };
      pool.push(entry);
    }
    entry.halo.visible = true;
    entry.halo.position.set(glint.x, glint.y);
    entry.halo.width = glint.haloSize;
    entry.halo.height = glint.haloSize;
    entry.halo.alpha = glint.haloAlpha;
    entry.halo.tint = glint.haloTint;
    entry.star.visible = true;
    entry.star.position.set(glint.x, glint.y);
    entry.star.scale.set(glint.starScale * 1.15);
    entry.star.alpha = glint.starAlpha;
    entry.star.rotation = glint.starRotation;
    entry.star.tint = 0xffffff;
  }
  for (let i = glints.length; i < pool.length; i += 1) {
    const entry = pool[i];
    if (entry !== undefined) { entry.halo.visible = false; entry.star.visible = false; }
  }
  return glints.length;
}

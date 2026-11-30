import { Container, Sprite } from "pixi.js";
import type { State, World } from "../core";
import { makeShadowSprite } from "./battle-view";
import { evaluateBossChests, type BossChestVisual } from "./boss-chest-math";
import type { VfxTextures } from "./vfx-textures";

type BossChestPoolEntry = {
  container: Container;
  shadow: Sprite;
  chest: Sprite;
  rays: Sprite;
  halo: Sprite;
  beacon: Sprite;
};

/**
 * Pooled renderer for boss-room keepsake treasure chests and golden beacons.
 * Mounts Y-sorted chests into `depthLayer` and additive glows/beacons into `emissiveLayer`.
 */
export class BossChestRenderer {
  private readonly glowLayer = new Container();
  private readonly pool: BossChestPoolEntry[] = [];
  private activeCount = 0;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly depthLayer: Container,
    emissiveLayer: Container,
  ) {
    this.glowLayer.label = "boss-chests:glow";
    emissiveLayer.addChild(this.glowLayer);
  }

  get count(): number {
    return this.activeCount;
  }

  clear(): void {
    this.activeCount = 0;
    for (const entry of this.pool) {
      entry.container.visible = false;
      entry.rays.visible = false;
      entry.halo.visible = false;
      entry.beacon.visible = false;
    }
  }

  update(state: State, reducedMotion: boolean): void {
    const visuals = evaluateBossChests(this.world, state, reducedMotion);
    this.activeCount = visuals.length;
    for (let i = 0; i < visuals.length; i += 1) {
      const visual = visuals[i];
      if (visual === undefined) continue;
      let entry = this.pool[i];
      if (entry === undefined) {
        entry = this.allocate(i);
        this.pool.push(entry);
      }
      this.syncEntry(entry, visual);
    }
    for (let i = visuals.length; i < this.pool.length; i += 1) {
      const entry = this.pool[i];
      if (entry === undefined) continue;
      entry.container.visible = false;
      entry.rays.visible = false;
      entry.halo.visible = false;
      entry.beacon.visible = false;
    }
  }

  private allocate(index: number): BossChestPoolEntry {
    const container = new Container();
    container.label = `boss-chest:${index}`;
    container.visible = false;

    const shadow = makeShadowSprite(this.vfx.contactShadow, `boss-chest:shadow:${index}`);
    shadow.width = 74;
    shadow.height = 26;
    shadow.alpha = 0.36;
    shadow.position.set(0, 4);

    const rays = new Sprite(this.vfx.sunburst);
    rays.label = `boss-chest:rays:${index}`;
    rays.anchor.set(0.5);
    rays.blendMode = "add";
    rays.visible = false;

    const halo = new Sprite(this.vfx.softGlow);
    halo.label = `boss-chest:halo:${index}`;
    halo.anchor.set(0.5);
    halo.blendMode = "add";
    halo.visible = false;

    const chest = new Sprite(this.vfx.bossChestClosed);
    chest.label = `boss-chest:sprite:${index}`;
    chest.anchor.set(0.5, 0.84);
    container.addChild(shadow, rays, halo, chest);
    this.depthLayer.addChild(container);

    const beacon = new Sprite(this.vfx.starGemCharm);
    beacon.label = `boss-chest:beacon:${index}`;
    beacon.anchor.set(0.5);
    beacon.visible = false;

    this.glowLayer.addChild(beacon);
    return { container, shadow, chest, rays, halo, beacon };
  }

  private syncEntry(entry: BossChestPoolEntry, visual: BossChestVisual): void {
    entry.container.visible = true;
    entry.container.position.set(visual.x, visual.y);
    entry.container.zIndex = visual.y;

    entry.shadow.width = 74 * visual.shadowScale;
    entry.shadow.height = 26 * visual.shadowScale;

    entry.chest.texture = this.vfx[visual.texture];
    entry.chest.scale.set(visual.chestScaleX, visual.chestScaleY);
    entry.chest.position.set(0, -visual.chestLift);

    const localGlowY = -28;
    entry.rays.visible = visual.raysVisible;
    if (visual.raysVisible) {
      entry.rays.position.set(0, localGlowY);
      entry.rays.width = visual.raysSize;
      entry.rays.height = visual.raysSize;
      entry.rays.alpha = visual.raysAlpha;
      entry.rays.rotation = visual.raysRotation;
    }

    entry.halo.visible = visual.haloVisible;
    if (visual.haloVisible) {
      entry.halo.position.set(0, localGlowY);
      entry.halo.width = visual.haloSize;
      entry.halo.height = visual.haloSize;
      entry.halo.alpha = visual.haloAlpha;
      entry.halo.tint = visual.haloTint;
    }

    entry.beacon.visible = visual.beaconVisible;
    if (visual.beaconVisible) {
      entry.beacon.position.set(visual.x, visual.beaconY);
      entry.beacon.scale.set(visual.beaconScale);
      entry.beacon.alpha = visual.beaconAlpha;
      entry.beacon.rotation = visual.beaconRotation;
      entry.beacon.tint = 0xffffff;
    }
  }
}

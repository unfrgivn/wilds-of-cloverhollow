import { Assets, Container, Sprite, type Spritesheet } from "pixi.js";
import {
  bedSpriteFrame,
  bedStage,
  gardenBeds,
  seedSpecFor,
  type State,
  type World,
} from "../core";
import { assetUrl } from "../platform/assets";
import { makeShadowSprite } from "./battle-view";
import type { VfxTextures } from "./vfx-textures";

export const CLUBHOUSE_GARDEN_ATLAS =
  "assets/props/clubhouse-garden/clubhouse-garden.json";

export type GardenBedAnchor = {
  x: number;
  y: number;
  zIndex: number;
  scale: number;
};

/**
 * Verified non-overlapping lower-left outer terrace anchors in Clubhouse
 * (1200x800 logical units): clear of rail posts, ladder pit, walkable floor,
 * and existing right-hand strawberry planter troughs.
 */
export const CLUBHOUSE_GARDEN_BED_ANCHORS: readonly GardenBedAnchor[] = [
  { x: 412, y: 650, zIndex: 650, scale: 0.46 },
  { x: 456, y: 675, zIndex: 675, scale: 0.46 },
  { x: 500, y: 700, zIndex: 700, scale: 0.46 },
  { x: 544, y: 725, zIndex: 725, scale: 0.46 },
];

type BedEntry = {
  container: Container;
  shadow: Sprite;
  glow: Sprite;
  sprite: Sprite;
  sparkleA: Sprite;
  sparkleB: Sprite;
  waterDrop: Sprite;
};

function parseTint(hex: string | undefined): number {
  if (hex === undefined) return 0xffd966;
  const cleaned = hex.startsWith("#") ? hex.slice(1) : hex;
  const parsed = Number.parseInt(cleaned, 16);
  return Number.isFinite(parsed) ? parsed & 0xffffff : 0xffd966;
}

/**
 * Renders Fae's 4 live deterministic Magical Planter Beds along the Clubhouse
 * lower-left outer deck terrace, swapping frames seamlessly across
 * `empty -> seedling -> sprout -> blooming` per biome crop.
 */
export class ClubhouseGardenRenderer {
  private readonly entries: BedEntry[] = [];
  private loadStarted = false;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly depthLayer: Container,
  ) {}

  hide(): void {
    for (const entry of this.entries) {
      entry.container.visible = false;
    }
  }

  private resolveSheet(): Spritesheet | null {
    const src = assetUrl(CLUBHOUSE_GARDEN_ATLAS);
    const cached = Assets.get<Spritesheet | undefined>(src);
    if (cached !== undefined) return cached;
    if (!this.loadStarted) {
      this.loadStarted = true;
      void Assets.load<Spritesheet>({
        src,
        data: { textureOptions: { autoGenerateMipmaps: true } },
      }).catch(() => {
        this.loadStarted = false;
      });
    }
    return null;
  }

  render(state: State, reducedMotion: boolean): void {
    const sheet = this.resolveSheet();
    const beds = gardenBeds(state);
    const t = reducedMotion ? 0 : state.tick;

    for (let i = 0; i < CLUBHOUSE_GARDEN_BED_ANCHORS.length; i += 1) {
      const anchor = CLUBHOUSE_GARDEN_BED_ANCHORS[i];
      const bed = beds[i];
      if (anchor === undefined || bed === undefined) continue;

      let entry = this.entries[i];
      if (entry === undefined) {
        const container = new Container();
        container.label = `clubhouse:garden-bed:${i}`;
        const shadow = makeShadowSprite(
          this.vfx.contactShadow,
          `shadow:garden-bed:${i}`,
        );
        const glow = new Sprite(this.vfx.softGlow);
        glow.anchor.set(0.5);
        glow.blendMode = "add";
        glow.visible = false;
        const sprite = new Sprite();
        sprite.anchor.set(0.5, 0.95);
        const sparkleA = new Sprite(this.vfx.sparkle);
        sparkleA.anchor.set(0.5);
        sparkleA.blendMode = "add";
        sparkleA.visible = false;
        const sparkleB = new Sprite(this.vfx.sparkle);
        sparkleB.anchor.set(0.5);
        sparkleB.blendMode = "add";
        sparkleB.visible = false;
        const waterDrop = new Sprite(this.vfx.softGlow);
        waterDrop.anchor.set(0.5);
        waterDrop.tint = 0x7fd8f5;
        waterDrop.blendMode = "add";
        waterDrop.visible = false;
        container.addChild(shadow, glow, sprite, waterDrop, sparkleA, sparkleB);
        this.depthLayer.addChild(container);
        entry = { container, shadow, glow, sprite, sparkleA, sparkleB, waterDrop };
        this.entries[i] = entry;
      }

      const frameName = bedSpriteFrame(this.world.garden, bed);
      const texture = sheet?.textures[frameName];
      entry.container.visible = texture !== undefined;
      if (texture === undefined) continue;

      const stage = bedStage(this.world.garden, bed);
      const spec = seedSpecFor(this.world.garden, bed.seedId);
      const accent = parseTint(spec?.accent);

      entry.container.position.set(anchor.x, anchor.y);
      entry.container.zIndex = anchor.zIndex;

      entry.shadow.position.set(0, -2);
      entry.shadow.width = 50;
      entry.shadow.height = 20;
      entry.shadow.alpha = 0.28;

      entry.sprite.texture = texture;
      entry.sprite.scale.set(anchor.scale);
      entry.sprite.position.set(0, 0);

      entry.waterDrop.visible = bed.watered && stage !== "blooming" && stage !== "empty";
      if (entry.waterDrop.visible) {
        const wPulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.06 + i);
        entry.waterDrop.position.set(0, -22);
        entry.waterDrop.scale.set(0.32 + 0.06 * wPulse);
        entry.waterDrop.alpha = 0.24 + 0.14 * wPulse;
      }

      const blooming = stage === "blooming";
      entry.glow.visible = blooming;
      entry.sparkleA.visible = blooming;
      entry.sparkleB.visible = blooming;
      if (blooming) {
        const pA = t * 0.065 + i * 1.3;
        const pB = t * 0.055 + i * 1.3 + 2.1;
        const pulseA = reducedMotion ? 0.65 : 0.5 + 0.5 * Math.sin(pA);
        const pulseB = reducedMotion ? 0.55 : 0.5 + 0.5 * Math.sin(pB);
        entry.glow.position.set(0, -24);
        entry.glow.tint = accent;
        entry.glow.scale.set(0.72 + 0.1 * pulseA);
        entry.glow.alpha = 0.42 + 0.16 * pulseA;
        entry.sparkleA.position.set(
          -12 + (reducedMotion ? 0 : Math.sin(pA * 0.7) * 3.5),
          -34 - (reducedMotion ? 4 : ((t * 0.22 + i * 5) % 16)),
        );
        entry.sparkleA.tint = accent;
        entry.sparkleA.scale.set(0.3 + 0.16 * pulseA);
        entry.sparkleA.alpha = 0.52 + 0.4 * pulseA;

        entry.sparkleB.position.set(
          13 + (reducedMotion ? 0 : Math.cos(pB * 0.7) * 3),
          -28 - (reducedMotion ? 8 : ((t * 0.18 + i * 9 + 6) % 14)),
        );
        entry.sparkleB.tint = 0xfff3c4;
        entry.sparkleB.scale.set(0.24 + 0.14 * pulseB);
        entry.sparkleB.alpha = 0.45 + 0.38 * pulseB;
      }
    }
  }
}

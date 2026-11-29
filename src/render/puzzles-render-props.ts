import { type Container, Sprite } from "pixi.js";
import type {
  Area, GrapplePostDef, PressurePlateDef, PrismEmitterDef, PrismMirrorDef, PrismReceiverDef,
  PushableDef, ResonanceBellDef, SteppingStoneGroupDef, VineBridgeDef,
} from "../core";
import { makeShadowSprite } from "./battle-view";
import { createFxSprite, polygonCenter } from "./puzzles-render-fx";
import type { VfxTextures } from "./vfx-textures";

export type PlateEntry = {
  def: PressurePlateDef; sprite: Sprite; glow: Sprite; holdRing: Sprite;
};
export type StoneEntry = {
  group: SteppingStoneGroupDef; sprites: { sprite: Sprite; glow: Sprite }[];
};
export type BridgeEntry = { def: VineBridgeDef; sprite: Sprite; glow: Sprite };
export type PushableEntry = { def: PushableDef; sprite: Sprite; shadow: Sprite };
export type CrystalEntry = {
  kind: "emitter" | "receiver"; def: PrismEmitterDef | PrismReceiverDef;
  sprite: Sprite; shadow: Sprite;
};
export type MirrorEntry = { def: PrismMirrorDef; sprite: Sprite; shadow: Sprite };
export type GrappleEntry = {
  def: GrapplePostDef; sprite: Sprite; shadow: Sprite; glint: Sprite;
};
export type BellEntry = { def: ResonanceBellDef; sprite: Sprite; shadow: Sprite };

export type MountedPuzzleProps = {
  plates: PlateEntry[];
  stones: StoneEntry[];
  bridges: BridgeEntry[];
  pushables: PushableEntry[];
  crystals: CrystalEntry[];
  mirrors: MirrorEntry[];
  grapples: GrappleEntry[];
  bells: BellEntry[];
};

export type PuzzlePropMountLayers = {
  groundLayer: Container;
  fxLayer: Container;
  depth: Container;
  shadowLayer: Container;
};

/** Returns an empty mounted puzzle prop collection for clean area resets. */
export function createEmptyPuzzleProps(): MountedPuzzleProps {
  return {
    plates: [], stones: [], bridges: [], pushables: [],
    crystals: [], mirrors: [], grapples: [], bells: [],
  };
}

/** Resolves the subtle material tint applied to a Harmony Flute resonance bell sprite. */
export function bellStyleTint(style: ResonanceBellDef["style"]): number {
  return style === "seashell" ? 0xfff2f6 : style === "shrine" ? 0xf3eeff : 0xffffff;
}

/** Mounts all ground-plane and Y-sorted Pixi sprites for an area's spatial puzzles. */
export function mountAreaPuzzleProps(
  puzzles: NonNullable<Area["puzzles"]>,
  vfx: VfxTextures,
  layers: PuzzlePropMountLayers,
  track: (sprite: Sprite) => Sprite,
): MountedPuzzleProps {
  const props = createEmptyPuzzleProps();

  const addDepthProp = (
    label: string, id: string, x: number, y: number, scale: number, anchorY: number,
  ): { sprite: Sprite; shadow: Sprite } => {
    const sprite = track(new Sprite());
    sprite.label = label;
    sprite.anchor.set(0.5, anchorY);
    sprite.scale.set(scale);
    sprite.position.set(x, y);
    sprite.zIndex = y;
    const shadow = track(makeShadowSprite(vfx.contactShadow, `shadow:puzzle:${id}`));
    layers.depth.addChild(sprite);
    layers.shadowLayer.addChild(shadow);
    return { sprite, shadow };
  };

  for (const def of puzzles.plates ?? []) {
    const glow = track(createFxSprite(vfx.softGlow, `puzzle:plate-glow:${def.id}`, 0xffe484));
    glow.position.set(def.x, def.y);
    const holdRing = track(
      createFxSprite(vfx.energyRing, `puzzle:plate-hold:${def.id}`, 0xf4a8d8),
    );
    holdRing.position.set(def.x, def.y);
    const sprite = track(new Sprite());
    sprite.label = `puzzle:plate:${def.id}`;
    sprite.anchor.set(0.5);
    sprite.scale.set(0.28);
    sprite.position.set(def.x, def.y);
    layers.groundLayer.addChild(glow, sprite, holdRing);
    props.plates.push({ def, sprite, glow, holdRing });
  }

  for (const group of puzzles.steppingStones ?? []) {
    const sprites = group.stones.map((pt, index) => {
      const glow = track(
        createFxSprite(vfx.softGlow, `puzzle:stone-glow:${group.id}:${index}`, 0xc9a0ff),
      );
      glow.position.set(pt.x, pt.y);
      const sprite = track(new Sprite());
      sprite.label = `puzzle:stone:${group.id}:${index}`;
      sprite.anchor.set(0.5);
      sprite.scale.set(0.24);
      sprite.position.set(pt.x, pt.y);
      sprite.visible = false;
      layers.groundLayer.addChild(glow, sprite);
      return { sprite, glow };
    });
    props.stones.push({ group, sprites });
  }

  for (const def of puzzles.bridges ?? []) {
    const point = def.visualPoint ?? polygonCenter(def.polygon);
    const glow = track(createFxSprite(vfx.softGlow, `puzzle:bridge-glow:${def.id}`, 0xffe999));
    glow.position.set(point.x, point.y);
    const sprite = track(new Sprite());
    sprite.label = `puzzle:bridge:${def.id}`;
    sprite.anchor.set(0.5);
    sprite.position.set(point.x, point.y);
    layers.groundLayer.addChild(glow, sprite);
    props.bridges.push({ def, sprite, glow });
  }

  for (const def of puzzles.pushables ?? []) {
    const pair = addDepthProp(`puzzle:pushable:${def.id}`, def.id, def.x, def.y, 0.24, 0.82);
    props.pushables.push({ def, ...pair });
  }
  for (const def of puzzles.emitters ?? []) {
    const pair = addDepthProp(`puzzle:emitter:${def.id}`, def.id, def.x, def.y, 0.28, 0.84);
    props.crystals.push({ kind: "emitter", def, ...pair });
  }
  for (const def of puzzles.receivers ?? []) {
    const pair = addDepthProp(`puzzle:receiver:${def.id}`, def.id, def.x, def.y, 0.28, 0.84);
    props.crystals.push({ kind: "receiver", def, ...pair });
  }
  for (const def of puzzles.mirrors ?? []) {
    const pair = addDepthProp(`puzzle:mirror:${def.id}`, def.id, def.x, def.y, 0.28, 0.84);
    props.mirrors.push({ def, ...pair });
  }
  for (const def of puzzles.grapples ?? []) {
    const pair = addDepthProp(`puzzle:grapple:${def.id}`, def.id, def.x, def.y, 0.28, 0.86);
    const glint = track(createFxSprite(vfx.sparkle, `puzzle:grapple-glint:${def.id}`, 0xffe888));
    layers.fxLayer.addChild(glint);
    props.grapples.push({ def, ...pair, glint });
  }
  for (const def of puzzles.bells ?? []) {
    const pair = addDepthProp(`puzzle:bell:${def.id}`, def.id, def.x, def.y, 0.30, 0.86);
    pair.sprite.tint = bellStyleTint(def.style);
    props.bells.push({ def, ...pair });
  }

  return props;
}

import { Assets, Rectangle, Sprite, Texture, type Spritesheet } from "pixi.js";
import type { Prop } from "../core";
import { assetUrl } from "../platform/assets";

export async function json(path: string): Promise<unknown> {
  const response = await fetch(assetUrl(path));
  if (!response.ok) throw new Error(`Failed to load ${path}`);
  return response.json();
}

// One asset's cache key and its load, with the options that kind of asset
// loads with. `load` and `prefetch` share these, so a prefetched area is
// exactly what loading it later finds (Pixi keeps one in-flight parse per
// URL either way).
export function tileLoad(root: string, file: string): { path: string; load: Promise<Texture> } {
  const path = assetUrl(`${root}/${file}`);
  return { path, load: Assets.load<Texture>({ src: path, data: { autoGenerateMipmaps: true } }) };
}

export function atlasLoad(atlas: string): { path: string; load: Promise<Spritesheet> } {
  const path = assetUrl(atlas);
  return {
    path,
    load: Assets.load<Spritesheet>({
      src: path, data: { textureOptions: { autoGenerateMipmaps: true } },
    }),
  };
}

// A box in world units.
export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type Strip = { sprite: Sprite; left: number; right: number; top: number; bottom: number };
// One prop state's art: its strips (each a slice of the frame, sorted by the
// front edge of its columns), its whole frame, and its shadow decal.
export type StateView = {
  flat: Sprite | undefined;
  strips: Strip[];
  // Undefined for a hidden state: there's nothing to draw.
  frame: Texture | undefined;
  shadow: Sprite | undefined;
};

export function frameTexture(sheets: Spritesheet[], name: string): Texture {
  for (const sheet of sheets) {
    const texture = sheet.textures[name];
    if (texture !== undefined) return texture;
  }
  throw new Error(`No prop frame ${name}`);
}

/*
 * A prop state as strips: consecutive columns with the same front y share one
 * sprite. Each strip is a sub-texture of the same atlas page, so the strips
 * draw exactly the frame, and each sorts by its own front edge (spec 6).
 */
export function stateStrips(prop: Prop, name: string, frame: Texture): StateView["strips"] {
  const state = prop.states[name];
  if (state === undefined) throw new Error(`${prop.id} has no state ${name}`);
  const anchor = frame.defaultAnchor ?? { x: 0.5, y: 1 };
  const width = frame.frame.width / 2;
  const top = prop.y - anchor.y * (frame.frame.height / 2);
  const bottom = top + frame.frame.height / 2;
  const { left: origin, step, ys } = state.front;
  const groups: { from: number; to: number; y: number }[] = [];
  ys.forEach((y, index) => {
    const last = groups.at(-1);
    if (last !== undefined && Math.abs(last.y - y) < 0.01) last.to = index + 1;
    else groups.push({ from: index, to: index + 1, y });
  });
  return groups.flatMap(({ from, to, y }) => {
    const left = origin + from * step;
    const right = Math.min(origin + to * step, origin + width);
    if (right <= left) return [];
    const pixels = prop.flip ? frame.frame.width - (right - origin) * 2 : (left - origin) * 2;
    const texture = new Texture({
      source: frame.source,
      frame: new Rectangle(frame.frame.x + pixels, frame.frame.y, (right - left) * 2,
        frame.frame.height),
    });
    const sprite = new Sprite(texture);
    sprite.label = `prop:${prop.id}`;
    sprite.zIndex = y;
    sprite.scale.set(prop.flip ? -0.5 : 0.5, 0.5);
    sprite.position.set(prop.flip ? right : left, top);
    return [{ sprite, left, right, top, bottom }];
  });
}

export function anchored(texture: Texture, prop: Prop): Sprite {
  const sprite = new Sprite(texture);
  if (texture.defaultAnchor !== undefined) sprite.anchor.copyFrom(texture.defaultAnchor);
  sprite.position.set(prop.x, prop.y);
  sprite.scale.set(prop.flip ? -0.5 : 0.5, 0.5);
  return sprite;
}

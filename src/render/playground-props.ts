import { type Container, Sprite, type Spritesheet } from "pixi.js";
import { smoothWave, swingSeatPose, type PlaygroundPropDef, type State } from "../core";
import { makeShadowSprite } from "./battle-view";
import { playgroundFrameName, playgroundPropScale } from "./playground-math";
import type { VfxTextures } from "./vfx-textures";

export type MountedPlaygroundProp = {
  def: PlaygroundPropDef;
  primary: Sprite;
  secondary: Sprite | null;
  shadow: Sprite;
  glint: Sprite | null;
};

export type PlaygroundMountLayers = {
  depth: Container;
  shadowLayer: Container;
  groundLayer: Container;
  fxLayer: Container;
};

function makeGlint(vfx: VfxTextures, id: string, tint: number, track: (s: Sprite) => Sprite) {
  const glint = track(new Sprite(vfx.sparkle));
  glint.label = `playground:glint:${id}`;
  glint.anchor.set(0.5); glint.tint = tint; glint.blendMode = "add";
  return glint;
}

function setShadow(
  shadow: Sprite, x: number, y: number, width: number, height: number, alpha: number,
): void {
  shadow.position.set(x, y); shadow.width = width; shadow.height = height; shadow.alpha = alpha;
}

function showGlint(
  glint: Sprite | null, x: number, y: number, scale: number, alpha: number,
): void {
  if (glint === null) return;
  glint.visible = true; glint.position.set(x, y); glint.scale.set(scale); glint.alpha = alpha;
}

/** Mounts a playground or coastal/pass prop's sprites, shadow, and optional glint into layers. */
export function mountPlaygroundProp(
  def: PlaygroundPropDef,
  vfx: VfxTextures,
  layers: PlaygroundMountLayers,
  track: (sprite: Sprite) => Sprite,
): MountedPlaygroundProp {
  const shadow = track(makeShadowSprite(vfx.contactShadow, `shadow:playground:${def.id}`));
  layers.shadowLayer.addChild(shadow);

  const primary = track(new Sprite());
  primary.label = `playground:${def.id}`;
  let secondary: Sprite | null = null;
  let glint: Sprite | null = null;

  if (def.kind === "sandbox") {
    primary.anchor.set(0.5, 0.52); primary.scale.set(0.6); primary.position.set(def.x, def.y);
    layers.groundLayer.addChild(primary);
    glint = makeGlint(vfx, def.id, 0xfff0a8, track);
    layers.groundLayer.addChild(glint);
  } else if (def.kind === "swing") {
    primary.anchor.set(0.5, 0.94); primary.scale.set(0.86);
    primary.position.set(def.x, def.y); primary.zIndex = def.y;
    layers.depth.addChild(primary);
    secondary = track(new Sprite());
    secondary.label = `playground:${def.id}:seat`;
    secondary.anchor.set(0.5, 0.06); secondary.scale.set(0.6);
    secondary.position.set(def.x, def.y - 148); secondary.zIndex = def.y + 4;
    layers.depth.addChild(secondary);
  } else if (def.kind === "seesaw") {
    primary.anchor.set(0.5, 0.94); primary.scale.set(0.46);
    primary.position.set(def.x, def.y); primary.zIndex = def.y;
    layers.depth.addChild(primary);
    secondary = track(new Sprite());
    secondary.label = `playground:${def.id}:plank`;
    secondary.anchor.set(0.5, 0.56); secondary.scale.set(0.82);
    secondary.position.set(def.x, def.y - 32); secondary.zIndex = def.y + 4;
    layers.depth.addChild(secondary);
  } else {
    primary.anchor.set(0.5, 0.94); primary.scale.set(playgroundPropScale(def.kind));
    primary.position.set(def.x, def.y); primary.zIndex = def.y;
    layers.depth.addChild(primary);
    if (def.kind === "binoculars" || def.kind === "signpost") {
      glint = makeGlint(vfx, def.id, 0xffe896, track);
      layers.fxLayer.addChild(glint);
    }
  }
  return { def, primary, secondary, shadow, glint };
}

/** Updates one mounted playground prop's texture, shadow, animated secondary part, and glint. */
export function updateMountedPlaygroundProp(
  item: MountedPlaygroundProp,
  sheet: Spritesheet | undefined,
  state: State,
  reducedMotion: boolean,
  shadowAlpha: number,
  pulse: number,
): boolean {
  const { def, primary, secondary, shadow, glint } = item;
  const active = state.playground?.active;
  const texture = sheet?.textures[playgroundFrameName(def.kind)];
  const ok = texture !== undefined;
  primary.visible = ok;
  shadow.visible = ok && def.kind !== "sandbox";
  if (!ok) {
    if (secondary !== null) secondary.visible = false;
    if (glint !== null) glint.visible = false;
    return false;
  }
  primary.texture = texture;

  if (def.kind === "sandbox") {
    showGlint(glint, def.x + 22, def.y + 4, 0.24 + 0.14 * pulse, 0.42 + 0.38 * pulse);
    return true;
  }
  if (def.kind === "swing") {
    setShadow(shadow, def.x, def.y + 2, 152, 34, shadowAlpha * 0.85);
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
        secondary.scale.set(0.6, 0.6 * (1 - 0.08 * Math.abs(pose.swayNorm)));
      }
    }
  } else if (def.kind === "seesaw") {
    setShadow(shadow, def.x, def.y + 2, 148, 28, shadowAlpha * 0.9);
    const plankTex = sheet?.textures["seesaw-plank"];
    if (secondary !== null) {
      secondary.visible = plankTex !== undefined;
      if (plankTex !== undefined) {
        secondary.texture = plankTex;
        const riding = active?.kind === "seesaw" && active.propId === def.id;
        const tilt = riding ? active.tilt
          : (reducedMotion ? -0.14 : -0.14 + 0.04 * smoothWave(state.tick, 140));
        secondary.position.set(def.x, def.y - 32);
        secondary.rotation = tilt * 0.24;
      }
    }
  } else if (def.kind === "slide") {
    setShadow(shadow, def.x + 2, def.y + 2, 126, 32, shadowAlpha * 0.85);
  } else if (def.kind === "pennant") {
    setShadow(shadow, def.x, def.y + 2, 108, 22, shadowAlpha * 0.7);
    const flutter = reducedMotion ? 0 : Math.sin(state.tick * 0.09 + def.x * 0.01);
    primary.rotation = flutter * 0.025;
    primary.scale.set(0.64, 0.64 * (1 + flutter * 0.018));
  } else if (def.kind === "binoculars") {
    setShadow(shadow, def.x, def.y + 2, 58, 22, shadowAlpha * 0.88);
    showGlint(glint, def.x + 14, def.y - 98, 0.28 + 0.12 * pulse, 0.42 + 0.38 * pulse);
  } else {
    setShadow(shadow, def.x, def.y + 2, 58, 20, shadowAlpha * 0.85);
    showGlint(glint, def.x + 2, def.y - 72, 0.2 + 0.09 * pulse, 0.3 + 0.28 * pulse);
  }
  return false;
}

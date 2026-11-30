import {
  Assets, Rectangle, type BlurFilter, type Renderer, type Sprite, type Spritesheet, type Texture,
} from "pixi.js";
import { battleFoe, type State, type World } from "../core";
import type { AreaView } from "./area-view";
import type { BattleStageMood } from "./battle-choreography";
import { computeBattleStageMoodLayout, type FluteCameoActor } from "./battle-stage";
import {
  applyMoodSprite, makeShadowSprite, makeUnderlaySprite, type BattleBackdropBounds,
} from "./battle-stage-helpers";
import { computeBackdropTransform } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

export type BattlePhase2Tint = { waveA: number; waveB: number; spotlight: number };
export type BattleUnderlayLayers = {
  moodWaveA: Sprite; moodWaveB: Sprite; groundStage: Sprite;
  spotlight: Sprite; sunburst: Sprite; all: readonly Sprite[];
};
export type BattleShadowLayers = {
  critter: Sprite; extraFoes: readonly [Sprite, Sprite];
  fae: Sprite; party: Map<string, Sprite>; all: readonly Sprite[];
};
export type BattleBackdropSyncParams = {
  world: World; state: State; areaView: AreaView | undefined;
  width: number; height: number; viewWidth: number; viewHeight: number; zoom: number;
  backdropSprite: Sprite; backdropBlur: BlurFilter;
  renderer: Renderer; currentTexture: Texture | undefined;
};
export type BattleBackdropSyncResult = {
  texture: Texture | undefined; bounds: BattleBackdropBounds | null;
};

/** Builds the five painted battle stage lighting underlay sprites in exact draw order. */
export function createBattleUnderlayLayers(vfx: VfxTextures): BattleUnderlayLayers {
  const moodWaveA = makeUnderlaySprite(vfx.mistWisp, "battle:mood-wave-a", 0.15, 0xfff2cf);
  const moodWaveB = makeUnderlaySprite(vfx.softGlow, "battle:mood-wave-b", 0.13, 0xfff2cf);
  const groundStage = makeUnderlaySprite(vfx.softGlow, "battle:ground-stage", 0.26, 0xfff3d4);
  const spotlight = makeUnderlaySprite(vfx.softGlow, "battle:spotlight", 0.16, 0xfff8e6, "screen");
  const sunburst = makeUnderlaySprite(vfx.sunburst, "battle:sunburst", 0.72, undefined, "normal");
  sunburst.visible = false;
  return {
    moodWaveA, moodWaveB, groundStage, spotlight, sunburst,
    all: [moodWaveA, moodWaveB, spotlight, groundStage, sunburst],
  };
}

/** Builds all combatant and party contact shadow sprites with explicit scene-graph labels. */
export function createBattleShadowLayers(
  vfx: VfxTextures, partyIds: readonly string[],
): BattleShadowLayers {
  const critter = makeShadowSprite(vfx.contactShadow, "battle:shadow:critter");
  const extra1 = makeShadowSprite(vfx.contactShadow, "battle:shadow:foe-1");
  const extra2 = makeShadowSprite(vfx.contactShadow, "battle:shadow:foe-2");
  extra1.visible = false; extra2.visible = false;
  const fae = makeShadowSprite(vfx.contactShadow, "battle:shadow:fae");
  const party = new Map<string, Sprite>();
  for (const id of partyIds) {
    const shadow = makeShadowSprite(vfx.contactShadow, `battle:shadow:${id}`);
    shadow.visible = false; party.set(id, shadow);
  }
  return {
    critter, extraFoes: [extra1, extra2], fae, party,
    all: [critter, extra1, extra2, fae, ...party.values()],
  };
}

/** Updates the cached blurred area painting backdrop texture, scale, position, and bounds. */
export function syncBattleBackdropLayer(
  p: BattleBackdropSyncParams,
): BattleBackdropSyncResult | null {
  const area = p.areaView?.area;
  if (area === undefined) return null;
  // A battle centres on its critter; the claw machine on Fae, who stands at it.
  const focus = battleFoe(p.world, p.state)?.point ??
    (p.state.arcade !== null ? p.state.player : undefined) ??
    { x: area.width / 2, y: area.height / 2 };
  const transform = computeBackdropTransform(
    area, focus, p.width, p.height, p.viewWidth, p.viewHeight, p.zoom,
  );
  let texture = p.currentTexture;
  if (texture === undefined && p.areaView !== undefined) {
    texture = p.areaView.withScenery((ground) => {
      ground.filters = [p.backdropBlur];
      const generated = p.renderer.generateTexture({
        target: ground, frame: new Rectangle(0, 0, area.width, area.height), resolution: 0.5,
      });
      ground.filters = []; return generated;
    });
    p.backdropSprite.texture = texture;
  }
  p.backdropSprite.scale.set(transform.cover);
  p.backdropSprite.position.set(transform.x, transform.y);
  return { texture, bounds: transform.bounds };
}

/** Updates drifting watercolour mood washes, radial spotlight, ground ellipse, and sunburst. */
export function syncBattleLightingLayers(
  layers: BattleUnderlayLayers, mood: BattleStageMood, tick: number,
  viewWidth: number, viewHeight: number, faeX: number, faeY: number,
  critterX: number, critterY: number, reducedMotion: boolean, phase2Tint?: BattlePhase2Tint,
): void {
  const layout = computeBattleStageMoodLayout(
    mood, reducedMotion ? 0 : tick, viewWidth, viewHeight,
  );
  const p2 = phase2Tint !== undefined && mood !== "rest" &&
    mood !== "soothed" && mood !== "together-active";
  applyMoodSprite(layers.moodWaveA, layout.waveA,
    p2 ? phase2Tint.waveA : layout.waveA.tint,
    p2 ? Math.max(layout.waveA.alpha, 0.22) : layout.waveA.alpha);
  applyMoodSprite(layers.moodWaveB, layout.waveB,
    p2 ? phase2Tint.waveB : layout.waveB.tint,
    p2 ? Math.max(layout.waveB.alpha, 0.19) : layout.waveB.alpha);
  applyMoodSprite(layers.spotlight, layout.spotlight,
    p2 ? phase2Tint.spotlight : layout.spotlight.tint, layout.spotlight.alpha);
  const stageX = Math.max(viewWidth * 0.3, Math.min(viewWidth * 0.52, (faeX + critterX) * 0.5));
  layers.groundStage.position.set(stageX, (faeY + critterY) * 0.5 - 4);
  layers.groundStage.width = Math.min(viewWidth * 0.62, Math.max(360, (critterX - faeX) * 1.55));
  layers.groundStage.height = 124; layers.groundStage.tint = 0xfff3d4;
  layers.groundStage.alpha = mood === "together-active" ? 0.18 : 0.26;
  const showSunburst = mood === "together-active";
  layers.sunburst.visible = showSunburst;
  if (showSunburst) {
    const sunburstScale = reducedMotion ? 2.05 : 2.05 + 0.14 * Math.sin(tick * 0.18);
    layers.sunburst.position.set(faeX - 18, faeY - 64);
    layers.sunburst.rotation = reducedMotion ? 0 : tick * 0.014;
    layers.sunburst.scale.set(sunburstScale); layers.sunburst.alpha = 0.88;
  }
}

/** Applies animated cameo sprites and contact shadows for active Flute Friend appearances. */
export function paintFluteCameoActors(
  actors: readonly FluteCameoActor[], tick: number,
  partySprites: ReadonlyMap<string, Sprite>, partyShadows: ReadonlyMap<string, Sprite>,
): void {
  for (const actor of actors) {
    const sprite = partySprites.get(actor.id);
    const memberSheet = Assets.get<Spritesheet | undefined>(`${actor.id}-sheet`);
    if (sprite === undefined || memberSheet === undefined) continue;
    const frames = memberSheet.animations.walk_left ?? memberSheet.animations.idle_down;
    const frame = frames?.[Math.floor(tick / 6) % frames.length];
    if (frame === undefined) continue;
    sprite.visible = true; sprite.texture = frame;
    if (frame.defaultAnchor !== undefined) sprite.anchor.copyFrom(frame.defaultAnchor);
    sprite.scale.set(-actor.baseScale, actor.baseScale);
    sprite.position.set(actor.x, actor.y + actor.hopY);
    sprite.zIndex = Math.round(actor.y); sprite.rotation = actor.rotation;
    sprite.alpha = actor.alpha;
    const shadow = partyShadows.get(actor.id);
    if (shadow !== undefined) {
      shadow.visible = true; shadow.position.set(actor.x, actor.y);
      shadow.width = actor.shadowWidth; shadow.height = actor.shadowHeight;
      shadow.alpha = actor.shadowAlpha;
    }
  }
}

import { Assets, Container, Sprite, Spritesheet } from "pixi.js";
import {
  cutsceneView,
  type CutsceneTempActor,
  type CutsceneView,
  type Point,
  type State,
  type World,
} from "../core";
import { poseAtlasIdForCharacter, selectCutsceneSpritePose } from "./animation";
import { makeShadowSprite } from "./battle-view";
import { interpolatePoint } from "./camera";
import {
  CUTSCENE_LETTERBOX_MAX_PX,
  computeCutsceneBurstParticles,
  computeCutscenePoseTransform,
  computeLetterboxHeight,
  cutsceneAreaAtlases,
  cutsceneEmoteTextureKey,
  resolveCutsceneEmoteAnchor,
  resolveTempActorFrame,
  type CutsceneBurstParticle,
  type CutsceneRenderInfo,
  type CutsceneUpdateParams,
} from "./cutscene-math";
import {
  buildCutsceneSpritePool,
  CutsceneFxRenderer,
  hideCutsceneLayerPool,
} from "./cutscene-render-fx";
import {
  composePose, NEUTRAL_POSE, resolveCharacterWalkCycleUnits, walkPose, type MotionPose,
} from "./motion";
import { isAdultNpc } from "./npc-life";
import { computeNpcShadow } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

export {
  CUTSCENE_LETTERBOX_MAX_PX,
  computeCutsceneBurstParticles,
  computeCutscenePoseTransform,
  computeLetterboxHeight,
  cutsceneAreaAtlases,
  cutsceneEmoteTextureKey,
  resolveCutsceneEmoteAnchor,
  type CutsceneBurstParticle,
  type CutsceneRenderInfo,
  type CutsceneUpdateParams,
};

const EMOTE_POOL_SIZE = 12;

export class CutsceneRenderController {
  readonly emoteLayer = new Container();
  readonly letterboxLayer: Container;

  private readonly fx: CutsceneFxRenderer;
  private readonly emoteSprites: Sprite[];
  private readonly tempSprites = new Map<string, { sprite: Sprite; shadow: Sprite }>();

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly layers: {
      depth: Container;
      shadowLayer: Container;
      emissiveLayer: Container;
    },
  ) {
    this.emoteLayer.label = "cutscene:emotes";
    this.emoteLayer.visible = false;
    this.emoteSprites = buildCutsceneSpritePool(
      this.emoteLayer, this.vfx.emoteExclaim, EMOTE_POOL_SIZE, "cutscene:emote",
    );
    this.fx = new CutsceneFxRenderer(this.vfx, this.layers.emissiveLayer);
    this.letterboxLayer = this.fx.letterboxLayer;
  }

  clearArea(): void {
    for (const entry of this.tempSprites.values()) {
      entry.sprite.destroy();
      entry.shadow.destroy();
    }
    this.tempSprites.clear();
    hideCutsceneLayerPool(this.emoteSprites, this.emoteLayer);
    this.fx.clear(true);
  }

  update(params: CutsceneUpdateParams): void {
    const {
      state, previousState, alpha, playerPos, shadowAlpha,
      livingMotion, reducedMotion, viewportRect, overworldVisible,
    } = params;
    const view = cutsceneView(state);
    if (view === null) {
      if (this.tempSprites.size > 0) {
        for (const entry of this.tempSprites.values()) {
          entry.sprite.destroy();
          entry.shadow.destroy();
        }
        this.tempSprites.clear();
      }
      if (this.emoteLayer.visible) hideCutsceneLayerPool(this.emoteSprites, this.emoteLayer);
      this.fx.clear(false);
      return;
    }

    this.updateTempActors(
      view.tempActors, previousState?.cutscene?.tempActors,
      alpha, shadowAlpha, livingMotion, reducedMotion,
    );
    this.fx.updateParticles(view.effects, reducedMotion, overworldVisible);
    this.updateEmotes(state, view, playerPos, reducedMotion, overworldVisible);
    this.fx.updateLetterbox(view, viewportRect, reducedMotion, overworldVisible);
  }

  private updateTempActors(
    actors: readonly CutsceneTempActor[],
    prevActors: readonly CutsceneTempActor[] | undefined,
    alpha: number, shadowAlpha: number, livingMotion: boolean, reducedMotion: boolean,
  ): void {
    const activeIds = new Set(actors.map((actor) => actor.id));
    for (const [id, entry] of this.tempSprites.entries()) {
      if (!activeIds.has(id)) {
        entry.sprite.destroy(); entry.shadow.destroy(); this.tempSprites.delete(id);
      }
    }
    for (const actor of actors) {
      let entry = this.tempSprites.get(actor.id);
      if (entry === undefined) {
        const sprite = new Sprite();
        sprite.label = `cutscene:temp:${actor.id}`;
        const shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:cutscene:${actor.id}`);
        this.layers.depth.addChild(sprite); this.layers.shadowLayer.addChild(shadow);
        entry = { sprite, shadow }; this.tempSprites.set(actor.id, entry);
      }
      const sheet = Assets.get<Spritesheet | undefined>(`${actor.sprite}-sheet`);
      if (sheet === undefined) {
        entry.sprite.visible = false; entry.shadow.visible = false; continue;
      }
      const walkCycleUnits = resolveCharacterWalkCycleUnits(this.world, actor.sprite);
      const baseFrame = resolveTempActorFrame(sheet.data.animations, actor, walkCycleUnits);
      let mirror = baseFrame.mirror;
      let texture =
        baseFrame.frameName === undefined ? undefined : sheet.textures[baseFrame.frameName];
      if (!actor.moving && actor.pose !== undefined) {
        const sel = selectCutsceneSpritePose(actor.sprite, actor.pose, actor.facing);
        const poseId = sel === null ? null : poseAtlasIdForCharacter(actor.sprite);
        if (sel !== null && poseId !== null) {
          const poseSheet = Assets.get<Spritesheet | undefined>(`${poseId}-poses`);
          const poseTex = poseSheet?.animations[sel.animation]?.[0];
          if (poseTex !== undefined) { texture = poseTex; mirror = sel.mirror; }
        }
      }
      if (texture === undefined) {
        entry.sprite.visible = false; entry.shadow.visible = false; continue;
      }
      const prev = prevActors?.find((item) => item.id === actor.id);
      const pos: Point = prev !== undefined && alpha < 1
        ? interpolatePoint(prev, actor, alpha) : { x: actor.x, y: actor.y };
      let pose: MotionPose = actor.moving && livingMotion
        ? walkPose(actor.distance, walkCycleUnits, true) : NEUTRAL_POSE;
      if (actor.pose !== undefined) {
        pose = composePose(
          pose, computeCutscenePoseTransform(actor.pose, actor.poseTicks ?? 0, reducedMotion),
        );
      }
      entry.sprite.visible = true; entry.sprite.texture = texture;
      if (texture.defaultAnchor !== undefined) entry.sprite.anchor.copyFrom(texture.defaultAnchor);
      else entry.sprite.anchor.set(0.5, 0.94);
      const scale = actor.scale;
      entry.sprite.scale.set((mirror ? -scale : scale) * pose.scaleX, scale * pose.scaleY);
      entry.sprite.position.set(pos.x + pose.offsetX, pos.y + pose.offsetY);
      entry.sprite.rotation = pose.rotation; entry.sprite.zIndex = pos.y;
      const shadow = computeNpcShadow(
        actor.sprite, pos, pose, shadowAlpha, isAdultNpc(this.world, actor.sprite),
      );
      entry.shadow.visible = true; entry.shadow.position.set(shadow.x, shadow.y);
      entry.shadow.width = shadow.width; entry.shadow.height = shadow.height;
      entry.shadow.alpha = shadow.alpha;
    }
  }

  private updateEmotes(
    state: State, view: CutsceneView, playerPos: Point,
    reducedMotion: boolean, overworldVisible: boolean,
  ): void {
    if (!overworldVisible || view.emotes.length === 0) {
      hideCutsceneLayerPool(this.emoteSprites, this.emoteLayer); return;
    }
    let shown = 0;
    for (const emote of view.emotes) {
      if (shown >= this.emoteSprites.length) break;
      const anchor = resolveCutsceneEmoteAnchor(this.world, state, emote.actor, playerPos);
      const sprite = this.emoteSprites[shown];
      if (anchor === null || sprite === undefined) continue;
      const remaining = emote.duration - emote.elapsed;
      const fadeOut = remaining < 6 ? Math.max(0, remaining / 6) : 1;
      sprite.visible = true; sprite.texture = this.vfx[cutsceneEmoteTextureKey(emote.kind)];
      if (reducedMotion) {
        sprite.position.set(anchor.x, anchor.y); sprite.scale.set(0.9);
        sprite.alpha = 0.95 * fadeOut; sprite.rotation = 0;
      } else {
        const pop = Math.min(1, (emote.elapsed + 1) / 6);
        const scale = emote.elapsed < 6 ? 0.55 + pop * 0.45
          : emote.elapsed < 10 ? 1 - ((emote.elapsed - 6) / 4) * 0.08 : 0.92;
        const bob = Math.sin(emote.elapsed * 0.25) * 2.5;
        const fadeIn = Math.min(1, (emote.elapsed + 1) / 4);
        sprite.position.set(anchor.x, anchor.y + bob); sprite.scale.set(scale);
        sprite.alpha = 0.96 * fadeIn * fadeOut;
        sprite.rotation = Math.sin(emote.elapsed * 0.22) * 0.07;
      }
      shown += 1;
    }
    for (let i = shown; i < this.emoteSprites.length; i += 1) {
      const sprite = this.emoteSprites[i];
      if (sprite !== undefined) sprite.visible = false;
    }
    this.emoteLayer.visible = shown > 0;
  }

  renderInfo(state: State): CutsceneRenderInfo | null {
    const view = cutsceneView(state);
    if (view === null) return null;
    return {
      id: view.id, tick: view.tick, stepIndex: view.stepIndex,
      letterboxPx: this.fx.letterboxPx(),
      camera: view.camera === null ? null : { ...view.camera },
      tempActors: view.tempActors.map((actor) => ({
        id: actor.id, sprite: actor.sprite, x: actor.x, y: actor.y, facing: actor.facing,
      })),
      emotes: view.emotes.map((emote) => ({ actor: emote.actor, kind: emote.kind })),
      effects: view.effects.map((effect) => ({ kind: effect.kind, x: effect.x, y: effect.y })),
      skipProgress: view.skipProgress,
    };
  }
}

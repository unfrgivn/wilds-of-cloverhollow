import { Assets, Sprite, Spritesheet } from "pixi.js";
import {
  cutsceneView,
  type Area, type Direction, type Point, type presentCritters, type State, type World,
} from "../core";
import { dialogueFacing, selectFaeOverworldPose } from "./animation";
import type { Rect } from "./area-view";
import { makeShadowSprite } from "./battle-view";
import type { RestSpot } from "./companions";
import { computeCutscenePoseTransform } from "./cutscene-render";
import {
  OverworldCritterAmbientLayer, spriteFigures,
  type AmbientFrameInfo, type CritterFrameInfo, type EntityLayerContainers,
} from "./entity-critters";
import { EntityPartyLayer, type PartyFrameInfo } from "./entity-layer-party";
import { EntityNpcLayer, resolveCharacterTexture, type NpcFrameInfo } from "./entity-npcs";
import {
  applyPartyMemberRender, createPartyRenderPools,
  type PartyMemberRenderParams, type PartyMemberRenderResult, type PartyRenderPools,
} from "./entity-party-render";
import { composePose, paperFlipPose, stepPaperFlip, type PaperFlipState } from "./motion";
import { computeFaePose, liftShadowScale } from "./overworld-render";
import type { PlaygroundActorOverride } from "./playground-render";
import { computeTitleEntityPose } from "./title-life";
import type { VfxTextures } from "./vfx-textures";

export {
  applyPartyMemberRender, createPartyRenderPools,
  type PartyMemberRenderParams, type PartyMemberRenderResult, type PartyRenderPools,
};
export type {
  AmbientFrameInfo, CritterFrameInfo, EntityLayerContainers, NpcFrameInfo, PartyFrameInfo,
};

/**
 * Owns overworld entity sprite pools and per-frame updates: Fae, party
 * followers, area NPCs, chaos/calm critters with auras, and ambient flyers,
 * preserving z-ordering, labels, and area-swap teardown.
 */
export class OverworldEntityLayer {
  private readonly player = new Sprite();
  private readonly playerShadow: Sprite;
  private playerFlip: PaperFlipState | undefined;
  private currentPaperFlipScaleX = 1;
  private currentAnimation = "idle_down";
  private currentFrame = 0;
  private readonly partyLayer: EntityPartyLayer;
  private readonly npcsLayer: EntityNpcLayer;
  private readonly crittersLayer: OverworldCritterAmbientLayer;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly layers: EntityLayerContainers,
  ) {
    this.npcsLayer = new EntityNpcLayer(world, vfx, layers);
    this.crittersLayer = new OverworldCritterAmbientLayer(world, vfx, layers);
    this.playerShadow = makeShadowSprite(this.vfx.contactShadow, "shadow:fae");
    this.layers.shadowLayer.addChild(this.playerShadow);
    this.player.label = "fae";
    this.player.scale.set(0.5);
    this.layers.depth.addChild(this.player);
    this.partyLayer = new EntityPartyLayer(world, vfx, layers);
  }

  clearPaperFlips(): void {
    this.playerFlip = undefined;
    this.partyLayer.clearPaperFlips();
    this.currentPaperFlipScaleX = 1;
  }

  clearArea(): void {
    this.playerFlip = undefined;
    this.currentPaperFlipScaleX = 1;
    this.partyLayer.clearArea();
    this.crittersLayer.clearArea();
    this.npcsLayer.clear();
  }

  mountAmbient(area: Area): void { this.crittersLayer.mountAmbient(area); }
  mountNpcs(area: Area): void { this.npcsLayer.mountNpcs(area); }

  /** Bounding boxes for every visible figure in the depth layer, in world units. */
  figures(): Rect[] {
    return [
      ...spriteFigures([this.player]), ...this.partyLayer.figures(),
      ...this.npcsLayer.figures(), ...this.crittersLayer.figures(),
    ];
  }

  private setFaeTexture(
    state: State, activeRest: { spot: RestSpot; elapsed: number } | null,
    activePet: { id: string; elapsed: number } | null, activeToolEventId: string | null,
    dialogueTags?: readonly string[],
  ): Direction {
    const sheet = Assets.get<Spritesheet>("fae-sheet");
    const facing = dialogueFacing(this.world, state) ?? activeRest?.spot.facing ?? state.facing;
    const walkName = facing === "right" ? "walk_left" : `walk_${facing}`;
    const walkFrames = sheet.animations[walkName];
    if (walkFrames === undefined || walkFrames.length === 0)
      throw new Error(`Missing Fae animation ${walkName}`);
    const selection = selectFaeOverworldPose({
      world: this.world, state, facing, walkFrameCount: walkFrames.length,
      walkCycleUnits: this.world.tunables.walkCycleUnits, activeRest: activeRest !== null,
      activePet: activePet !== null, activeToolEventId,
      ...(dialogueTags !== undefined ? { dialogueTags } : {}),
    });
    const texture = resolveCharacterTexture("fae", selection.animation, selection.frame);
    if (texture === undefined)
      throw new Error(`Missing Fae frame ${selection.animation}:${selection.frame}`);
    this.player.texture = texture;
    if (texture.defaultAnchor === undefined) throw new Error("Fae anchor missing");
    this.player.anchor.copyFrom(texture.defaultAnchor);
    this.player.scale.set(selection.mirror ? -0.5 : 0.5, 0.5);
    this.currentAnimation = selection.animation; this.currentFrame = selection.frame;
    return facing;
  }

  renderPlayer(
    state: State, playerPos: Point, shadowAlpha: number, livingMotion: boolean,
    activeRest: { spot: RestSpot; elapsed: number } | null,
    activePet: { id: string; elapsed: number } | null,
    paperFlipEnabled = false, interpAlpha = 1, activeToolEventId: string | null = null,
    dialogueTags?: readonly string[], playgroundFae?: PlaygroundActorOverride | null,
    titleClock = 0,
  ): void {
    const facing = this.setFaeTexture(
      state, activeRest, activePet, activeToolEventId, dialogueTags,
    );
    if (playgroundFae !== undefined && playgroundFae !== null) {
      const pgAnim = playgroundFae.pose === "walk" ? "walk_left" : `pose_${playgroundFae.pose}`;
      const pgTex = resolveCharacterTexture("fae", pgAnim, 0);
      if (pgTex !== undefined) {
        this.player.texture = pgTex;
        if (pgTex.defaultAnchor !== undefined) this.player.anchor.copyFrom(pgTex.defaultAnchor);
        this.player.scale.set(playgroundFae.facing === "right" ? -0.5 : 0.5, 0.5);
        this.currentAnimation = pgAnim; this.currentFrame = 0;
      }
      this.player.position.set(playgroundFae.x, playgroundFae.y - playgroundFae.lift);
      this.player.rotation = playgroundFae.rotation; this.player.zIndex = playgroundFae.zIndex;
      const lift = liftShadowScale(-playgroundFae.lift);
      this.playerShadow.position.set(playgroundFae.x, playgroundFae.y);
      this.playerShadow.width = 46 * lift; this.playerShadow.height = 18 * lift;
      this.playerShadow.alpha = shadowAlpha * lift;
      return;
    }
    const baseFaePose = computeFaePose(
      state, livingMotion, this.world.tunables.walkCycleUnits, playerPos, activeRest, activePet,
    );
    const csFae = cutsceneView(state)?.actorOverrides.fae;
    const faePose = csFae?.pose !== undefined
      ? composePose(
          baseFaePose,
          computeCutscenePoseTransform(csFae.pose, csFae.poseTicks ?? 0, !livingMotion),
        )
      : baseFaePose;
    this.playerFlip = stepPaperFlip(this.playerFlip, facing, state.tick);
    const flipElapsed = this.playerFlip.startTick === null
      ? -1 : state.tick - this.playerFlip.startTick + (paperFlipEnabled ? interpAlpha : 0);
    const flipPose = paperFlipPose(flipElapsed, paperFlipEnabled);
    this.currentPaperFlipScaleX = flipPose.scaleX;
    const composed = composePose(faePose, flipPose);
    const totalPose = titleClock > 0 && livingMotion
      ? composePose(composed, computeTitleEntityPose("fae", titleClock)) : composed;
    this.player.position.set(playerPos.x + totalPose.offsetX, playerPos.y + totalPose.offsetY);
    this.player.scale.set(
      this.player.scale.x * totalPose.scaleX, this.player.scale.y * totalPose.scaleY,
    );
    this.player.rotation = totalPose.rotation; this.player.zIndex = playerPos.y;
    const faeShadowScale = liftShadowScale(totalPose.offsetY);
    this.playerShadow.position.set(playerPos.x, playerPos.y);
    this.playerShadow.width = 46 * faeShadowScale; this.playerShadow.height = 18 * faeShadowScale;
    this.playerShadow.alpha = shadowAlpha * faeShadowScale;
  }

  renderParty(...args: Parameters<EntityPartyLayer["renderParty"]>): void {
    this.partyLayer.renderParty(...args);
  }

  syncCritters(present: ReturnType<typeof presentCritters>): void {
    this.crittersLayer.syncCritters(present);
  }

  renderCritters(...args: Parameters<OverworldCritterAmbientLayer["renderCritters"]>): void {
    this.crittersLayer.renderCritters(...args);
  }

  renderNpcs(...args: Parameters<EntityNpcLayer["renderNpcs"]>): void {
    this.npcsLayer.renderNpcs(...args);
  }

  renderAmbient(...args: Parameters<OverworldCritterAmbientLayer["renderAmbient"]>): void {
    this.crittersLayer.renderAmbient(...args);
  }

  get animation(): string { return this.currentAnimation; }
  get frame(): number { return this.currentFrame; }
  get paperFlipScaleX(): number { return this.currentPaperFlipScaleX; }
  get activeCompanionSkyPlays(): number { return this.partyLayer.activeCompanionSkyPlays; }

  partyInfo(state: State): PartyFrameInfo[] { return this.partyLayer.partyInfo(state); }

  get critters(): CritterFrameInfo[] { return this.crittersLayer.critters; }
  get npcs(): NpcFrameInfo[] { return this.npcsLayer.frameInfo; }
  get ambient(): AmbientFrameInfo[] { return this.crittersLayer.ambient; }
}

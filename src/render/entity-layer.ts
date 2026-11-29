import { Assets, Sprite, Spritesheet } from "pixi.js";
import {
  cutsceneView, hiddenFraction, partyLeader,
  type Area, type Direction, type NpcLifeSnapshot, type PartyLifeEntry, type Point,
  type presentCritters, type State, type World,
} from "../core";
import type { CozyWeatherKind } from "../core/weather";
import { dialogueFacing, dialoguePartner, selectFaeOverworldPose } from "./animation";
import type { Rect } from "./area-view";
import { makeShadowSprite } from "./battle-view";
import { interpolatePoint } from "./camera";
import type { RestSpot } from "./companions";
import { computeCutscenePoseTransform } from "./cutscene-render";
import {
  OverworldCritterAmbientLayer, spriteFigures,
  type AmbientFrameInfo, type CritterFrameInfo, type EntityLayerContainers,
} from "./entity-critters";
import {
  EntityNpcLayer, hasCharacterPoseAnimation, resolveCharacterTexture,
  type NpcFrameInfo,
} from "./entity-npcs";
import {
  applyPartyMemberRender, createPartyRenderPools,
  type PartyMemberRenderParams, type PartyMemberRenderResult, type PartyRenderPools,
} from "./entity-party-render";
import { composePose, paperFlipPose, stepPaperFlip, type PaperFlipState } from "./motion";
import type { NpcLifeController } from "./npc-life";
import {
  computeFaePose, computePartyFollowerFacing, computePartyFollowerTransform, liftShadowScale,
} from "./overworld-render";
import type { PlaygroundActorOverride, PlaygroundEntityOverrides } from "./playground-render";
import { computeTitleEntityPose } from "./title-life";
import type { VfxTextures } from "./vfx-textures";

export {
  applyPartyMemberRender, createPartyRenderPools,
  type PartyMemberRenderParams, type PartyMemberRenderResult, type PartyRenderPools,
};
export type { AmbientFrameInfo, CritterFrameInfo, EntityLayerContainers, NpcFrameInfo };

export type PartyFrameInfo = { id: string; hidden: number; animation: string; frame: number };

/**
 * Owns overworld entity sprite pools and per-frame updates: Fae, party
 * followers, area NPCs, chaos/calm critters with auras, and ambient flyers,
 * preserving z-ordering, labels, and area-swap teardown.
 */
export class OverworldEntityLayer {
  private readonly player = new Sprite();
  private readonly playerShadow: Sprite;
  private readonly partySprites: Map<string, Sprite>;
  private readonly partyShadows: Map<string, Sprite>;
  private playerFlip: PaperFlipState | undefined;
  private readonly partyFlips = new Map<string, PaperFlipState>();
  private currentPaperFlipScaleX = 1;
  private currentAnimation = "idle_down";
  private currentFrame = 0;
  private partyFrames: { id: string; animation: string; frame: number }[] = [];
  private readonly skyPlayGlints: Sprite[];
  private skyPlayCount = 0;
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
    const partyPools = createPartyRenderPools(world, vfx, layers);
    this.partySprites = partyPools.sprites;
    this.partyShadows = partyPools.shadows;
    this.skyPlayGlints = partyPools.skyPlayGlints;
  }

  clearPaperFlips(): void {
    this.playerFlip = undefined; this.partyFlips.clear(); this.currentPaperFlipScaleX = 1;
  }

  clearArea(): void {
    this.clearPaperFlips();
    for (const glint of this.skyPlayGlints) glint.visible = false;
    this.skyPlayCount = 0; this.crittersLayer.clearArea(); this.npcsLayer.clear();
  }

  mountAmbient(area: Area): void { this.crittersLayer.mountAmbient(area); }
  mountNpcs(area: Area): void { this.npcsLayer.mountNpcs(area); }

  /** Bounding boxes for every visible figure in the depth layer, in world units. */
  figures(): Rect[] {
    return [
      ...spriteFigures([this.player, ...this.partySprites.values()]),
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

  renderParty(
    state: State, shadowAlpha: number, previousState: State | undefined, alpha: number,
    livingMotion: boolean, activePet: { id: string; elapsed: number } | null, activeRest = false,
    partyLife: readonly PartyLifeEntry[] = [], paperFlipEnabled = false, interpAlpha = 1,
    dialogueTags?: readonly string[], playgroundParty?: PlaygroundEntityOverrides["party"] | null,
    titleClock = 0, weather: CozyWeatherKind = "clear",
  ): void {
    let activeSkyPlays = 0;
    for (const glint of this.skyPlayGlints) glint.visible = false;
    const inParty = new Set(state.party.map((member) => member.id));
    for (const [id, sprite] of this.partySprites) {
      const present = inParty.has(id); sprite.visible = present;
      const shadow = this.partyShadows.get(id); if (shadow !== undefined) shadow.visible = present;
    }
    for (const id of this.partyFlips.keys()) { if (!inParty.has(id)) this.partyFlips.delete(id); }
    const partner = dialoguePartner(this.world, state);
    const partyAttentionById = new Map(partyLife.map((entry) => [entry.id, entry.attention]));
    const csOverrides = cutsceneView(state)?.actorOverrides;
    this.partyFrames = state.party.flatMap((member, index) => {
      const sprite = this.partySprites.get(member.id);
      const content = this.world.party[member.id];
      if (sprite === undefined || content === undefined) return [];
      const prevMember = previousState?.party.find((item) => item.id === member.id);
      const pos = prevMember !== undefined && alpha < 1
        ? interpolatePoint(prevMember, member, alpha) : member;
      const sheet = Assets.get<Spritesheet>(`${member.id}-sheet`);
      const memberFacing = computePartyFollowerFacing(
        member, content, state, partner, this.world.tunables.follow, activePet,
      );
      const nextFlip = stepPaperFlip(this.partyFlips.get(member.id), memberFacing, state.tick);
      this.partyFlips.set(member.id, nextFlip);
      const flipElapsed = nextFlip.startTick === null
        ? -1 : state.tick - nextFlip.startTick + (paperFlipEnabled ? interpAlpha : 0);
      const transform = computePartyFollowerTransform(
        member, content, state, index, pos, partner, shadowAlpha, livingMotion,
        this.world.tunables.follow, activePet,
        (animation) => {
          const frames = sheet.animations[animation];
          if (frames === undefined || frames.length === 0)
            throw new Error(`Missing ${member.id} animation ${animation}`);
          return frames.length;
        },
        {
          activeRest, partyAttention: partyAttentionById.get(member.id) ?? null,
          ...(dialogueTags !== undefined ? { dialogueTags } : {}),
          paperFlipPose: paperFlipPose(flipElapsed, paperFlipEnabled),
          worldStory: this.world.story,
          hasAnimation: (animation) => hasCharacterPoseAnimation(member.id, animation),
        },
      );
      const rendered = applyPartyMemberRender({
        member, content, index, state, sprite, shadow: this.partyShadows.get(member.id),
        transform, csMember: csOverrides?.[`party:${member.id}`],
        pgMember: playgroundParty?.get(member.id), livingMotion, activePet, activeRest,
        titleClock, weather, skyPlayGlint: this.skyPlayGlints[activeSkyPlays],
      });
      if (rendered.skyPlayActive) activeSkyPlays += 1;
      return [rendered.frame];
    });
    this.skyPlayCount = activeSkyPlays;
  }

  syncCritters(present: ReturnType<typeof presentCritters>): void {
    this.crittersLayer.syncCritters(present);
  }

  renderCritters(
    state: State, hasArea: boolean, shadowAlpha: number, previousState: State | undefined,
    alpha: number, livingMotion: boolean, reducedMotion = false,
  ): void {
    this.crittersLayer.renderCritters(
      state, hasArea, shadowAlpha, previousState, alpha, livingMotion, reducedMotion,
    );
  }

  renderNpcs(
    state: State, shadowAlpha: number, livingMotion: boolean, npcLife: NpcLifeSnapshot,
    lifeController: NpcLifeController, previousState?: State, alpha = 1,
    reducedMotion = false, sanctuaryHop: { npcId: string; elapsed: number } | null = null,
    dialogueTags?: readonly string[],
  ): void {
    this.npcsLayer.renderNpcs(
      state, shadowAlpha, livingMotion, npcLife, lifeController,
      previousState, alpha, reducedMotion, sanctuaryHop, dialogueTags,
    );
  }

  renderAmbient(state: State, area: Area, reducedMotion: boolean, tickOverride?: number): void {
    this.crittersLayer.renderAmbient(state, area, reducedMotion, tickOverride);
  }

  get animation(): string { return this.currentAnimation; }
  get frame(): number { return this.currentFrame; }
  get paperFlipScaleX(): number { return this.currentPaperFlipScaleX; }
  get activeCompanionSkyPlays(): number { return this.skyPlayCount; }

  partyInfo(state: State): PartyFrameInfo[] {
    return this.partyFrames.map((frames, index) => {
      const member = state.party[index];
      const content = this.world.party[frames.id];
      const leader = partyLeader(this.world, state, index);
      return {
        ...frames,
        hidden: member === undefined || content === undefined
          ? 0 : hiddenFraction(member, content.box, leader.point, leader.box),
      };
    });
  }

  get critters(): CritterFrameInfo[] { return this.crittersLayer.critters; }
  get npcs(): NpcFrameInfo[] { return this.npcsLayer.frameInfo; }
  get ambient(): AmbientFrameInfo[] { return this.crittersLayer.ambient; }
}

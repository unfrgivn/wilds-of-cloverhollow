import { Assets, Sprite, Spritesheet, Texture } from "pixi.js";
import {
  cutsceneView, CLUBHOUSE_VISITOR_FOOTPRINT, CLUBHOUSE_VISITOR_POINT, CLUBHOUSE_VISITORS,
  clubhouseVisitorNpc, hiddenFraction, npcLivePoint, npcVisible, partyLeader,
  type Area, type Direction, type NpcLifeSnapshot, type PartyLifeEntry, type Point,
  type presentCritters, type State, type World,
} from "../core";
import {
  dialogueFacing,
  dialoguePartner,
  poseAtlasIdForCharacter,
  selectFaeOverworldPose,
  selectNpcOverworldPose,
} from "./animation";
import type { Rect } from "./area-view";
import { makeShadowSprite } from "./battle-view";
import { interpolatePoint } from "./camera";
import type { RestSpot } from "./companions";
import { computeCutscenePoseTransform } from "./cutscene-render";
import {
  applyShadow, OverworldCritterAmbientLayer, renderCalmedCritterNpc, spriteFigures,
  type AmbientFrameInfo, type CritterFrameInfo, type EntityLayerContainers,
} from "./entity-critters";
import {
  composePose, NEUTRAL_POSE, npcLivingPose, paperFlipPose, stepPaperFlip, walkPose,
  type PaperFlipState,
} from "./motion";
import { isAdultNpc, type NpcLifeController } from "./npc-life";
import {
  computeFaePose, computeNpcPose, computeNpcShadow, computePartyFollowerFacing,
  computePartyFollowerTransform, liftShadowScale, resolveNpcWalkOrIdleFrame,
} from "./overworld-render";
import type { PlaygroundActorOverride, PlaygroundEntityOverrides } from "./playground-render";
import { computeTitleEntityPose } from "./title-life";
import type { VfxTextures } from "./vfx-textures";

export type { AmbientFrameInfo, CritterFrameInfo, EntityLayerContainers };

export type NpcFrameInfo = { id: string; frame: string; facing: string };
export type PartyFrameInfo = { id: string; hidden: number; animation: string; frame: number };

/**
 * Owns overworld entity sprite pools and per-frame updates: Fae, party
 * followers, area NPCs, chaos/calm critters with auras, and ambient flyers,
 * preserving z-ordering, labels, and area-swap teardown.
 */
export class OverworldEntityLayer {
  private readonly player = new Sprite();
  private readonly playerShadow: Sprite;
  private readonly partySprites = new Map<string, Sprite>();
  private readonly partyShadows = new Map<string, Sprite>();
  private playerFlip: PaperFlipState | undefined;
  private readonly partyFlips = new Map<string, PaperFlipState>();
  private currentPaperFlipScaleX = 1;
  private currentAnimation = "idle_down";
  private currentFrame = 0;
  private partyFrames: { id: string; animation: string; frame: number }[] = [];
  private npcSprites: {
    npc: Area["npcs"][number];
    sprite: Sprite;
    shadow: Sprite | null;
    clubhouseVisitor?: boolean;
  }[] = [];
  private npcFrames: NpcFrameInfo[] = [];
  private readonly crittersLayer: OverworldCritterAmbientLayer;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly layers: EntityLayerContainers,
  ) {
    this.crittersLayer = new OverworldCritterAmbientLayer(world, vfx, layers);
    this.playerShadow = makeShadowSprite(this.vfx.contactShadow, "shadow:fae");
    this.layers.shadowLayer.addChild(this.playerShadow);

    this.player.label = "fae";
    for (const id of Object.keys(this.world.party)) {
      const sprite = new Sprite();
      sprite.label = id;
      sprite.visible = false;
      this.partySprites.set(id, sprite);
      const shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:${id}`);
      shadow.visible = false;
      this.partyShadows.set(id, shadow);
      this.layers.shadowLayer.addChild(shadow);
    }
    this.player.scale.set(0.5);
    this.layers.depth.addChild(this.player);
    for (const sprite of this.partySprites.values()) this.layers.depth.addChild(sprite);
  }

  clearPaperFlips(): void {
    this.playerFlip = undefined;
    this.partyFlips.clear();
    this.currentPaperFlipScaleX = 1;
  }

  clearArea(): void {
    this.clearPaperFlips();
    this.crittersLayer.clearArea();
    for (const { sprite, shadow } of this.npcSprites) {
      sprite.destroy();
      shadow?.destroy();
    }
    this.npcSprites = [];
  }

  mountAmbient(area: Area): void {
    this.crittersLayer.mountAmbient(area);
  }

  mountNpcs(area: Area): void {
    for (const { sprite, shadow } of this.npcSprites) {
      sprite.destroy();
      shadow?.destroy();
    }
    this.npcSprites = area.npcs.map((npc) => {
      const sprite = new Sprite();
      sprite.label = `npc:${npc.id}`;
      sprite.scale.set(0.5);
      this.layers.depth.addChild(sprite);
      let shadow: Sprite | null = null;
      if (npc.id !== "bus-stop") {
        shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:npc:${npc.id}`);
        shadow.visible = false;
        this.layers.shadowLayer.addChild(shadow);
      }
      return { npc, sprite, shadow };
    });
    if (area.id === "clubhouse") {
      const footprint = CLUBHOUSE_VISITOR_FOOTPRINT.map(([x, y]): [number, number] => [x, y]);
      for (const visitor of CLUBHOUSE_VISITORS) {
        const sprite = new Sprite();
        sprite.label = `npc:${visitor.id}`;
        sprite.scale.set(0.5);
        sprite.visible = false;
        this.layers.depth.addChild(sprite);
        const shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:npc:${visitor.id}`);
        shadow.visible = false;
        this.layers.shadowLayer.addChild(shadow);
        this.npcSprites.push({
          npc: {
            id: visitor.id,
            point: { x: CLUBHOUSE_VISITOR_POINT.x, y: CLUBHOUSE_VISITOR_POINT.y },
            facing: "right",
            footprint,
            knot: visitor.knot,
            prompt: "Talk",
          },
          sprite, shadow, clubhouseVisitor: true,
        });
      }
    }
  }

  /** Bounding boxes for every visible figure in the depth layer, in world units. */
  figures(): Rect[] {
    return [
      ...spriteFigures([
        this.player,
        ...this.partySprites.values(),
        ...this.npcSprites.map(({ sprite }) => sprite),
      ]),
      ...this.crittersLayer.figures(),
    ];
  }

  private hasCharacterPoseAnimation(characterId: string, animation: string): boolean {
    if (!animation.startsWith("pose_")) return true;
    const atlasId = poseAtlasIdForCharacter(characterId);
    const frames = atlasId === null
      ? undefined
      : Assets.get<Spritesheet | undefined>(`${atlasId}-poses`)?.animations[animation];
    return frames !== undefined && frames.length > 0;
  }

  private resolveCharacterTexture(
    characterId: string, animation: string, frame: number,
  ): Texture | undefined {
    if (animation.startsWith("pose_")) {
      const atlasId = poseAtlasIdForCharacter(characterId);
      const poseTexture = atlasId === null
        ? undefined
        : Assets.get<Spritesheet | undefined>(`${atlasId}-poses`)?.animations[animation]?.[frame];
      if (poseTexture !== undefined) return poseTexture;
      const base = Assets.get<Spritesheet | undefined>(`${characterId}-sheet`);
      return base?.animations.idle_down?.[0];
    }
    const sheet = Assets.get<Spritesheet | undefined>(`${characterId}-sheet`);
    return sheet?.animations[animation]?.[frame];
  }

  private setFaeTexture(
    state: State,
    activeRest: { spot: RestSpot; elapsed: number } | null,
    activePet: { id: string; elapsed: number } | null,
    activeToolEventId: string | null,
    dialogueTags?: readonly string[],
  ): Direction {
    const sheet = Assets.get<Spritesheet>("fae-sheet");
    const facing = dialogueFacing(this.world, state) ?? activeRest?.spot.facing ?? state.facing;
    const walkName = facing === "right" ? "walk_left" : `walk_${facing}`;
    const walkFrames = sheet.animations[walkName];
    if (walkFrames === undefined || walkFrames.length === 0) {
      throw new Error(`Missing Fae animation ${walkName}`);
    }
    const selection = selectFaeOverworldPose({
      world: this.world,
      state,
      facing,
      walkFrameCount: walkFrames.length,
      walkCycleUnits: this.world.tunables.walkCycleUnits,
      activeRest: activeRest !== null,
      activePet: activePet !== null,
      activeToolEventId,
      ...(dialogueTags !== undefined ? { dialogueTags } : {}),
    });
    const texture = this.resolveCharacterTexture("fae", selection.animation, selection.frame);
    if (texture === undefined) {
      throw new Error(`Missing Fae frame ${selection.animation}:${selection.frame}`);
    }
    this.player.texture = texture;
    if (texture.defaultAnchor === undefined) throw new Error("Fae anchor missing");
    this.player.anchor.copyFrom(texture.defaultAnchor);
    this.player.scale.set(selection.mirror ? -0.5 : 0.5, 0.5);
    this.currentAnimation = selection.animation;
    this.currentFrame = selection.frame;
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
      const pgTex = this.resolveCharacterTexture("fae", pgAnim, 0);
      if (pgTex !== undefined) {
        this.player.texture = pgTex;
        if (pgTex.defaultAnchor !== undefined) this.player.anchor.copyFrom(pgTex.defaultAnchor);
        this.player.scale.set(playgroundFae.facing === "right" ? -0.5 : 0.5, 0.5);
        this.currentAnimation = pgAnim;
        this.currentFrame = 0;
      }
      this.player.position.set(playgroundFae.x, playgroundFae.y - playgroundFae.lift);
      this.player.rotation = playgroundFae.rotation;
      this.player.zIndex = playgroundFae.zIndex;
      const lift = liftShadowScale(-playgroundFae.lift);
      this.playerShadow.position.set(playgroundFae.x, playgroundFae.y);
      this.playerShadow.width = 46 * lift;
      this.playerShadow.height = 18 * lift;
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
      ? -1
      : state.tick - this.playerFlip.startTick + (paperFlipEnabled ? interpAlpha : 0);
    const flipPose = paperFlipPose(flipElapsed, paperFlipEnabled);
    this.currentPaperFlipScaleX = flipPose.scaleX;
    const composed = composePose(faePose, flipPose);
    const totalPose = titleClock > 0 && livingMotion
      ? composePose(composed, computeTitleEntityPose("fae", titleClock))
      : composed;
    this.player.position.set(playerPos.x + totalPose.offsetX, playerPos.y + totalPose.offsetY);
    this.player.scale.set(
      this.player.scale.x * totalPose.scaleX,
      this.player.scale.y * totalPose.scaleY,
    );
    this.player.rotation = totalPose.rotation;
    this.player.zIndex = playerPos.y;
    const faeShadowScale = liftShadowScale(totalPose.offsetY);
    this.playerShadow.position.set(playerPos.x, playerPos.y);
    this.playerShadow.width = 46 * faeShadowScale;
    this.playerShadow.height = 18 * faeShadowScale;
    this.playerShadow.alpha = shadowAlpha * faeShadowScale;
  }

  renderParty(
    state: State, shadowAlpha: number, previousState: State | undefined, alpha: number,
    livingMotion: boolean, activePet: { id: string; elapsed: number } | null, activeRest = false,
    partyLife: readonly PartyLifeEntry[] = [], paperFlipEnabled = false, interpAlpha = 1,
    dialogueTags?: readonly string[], playgroundParty?: PlaygroundEntityOverrides["party"] | null,
    titleClock = 0,
  ): void {
    const inParty = new Set(state.party.map((member) => member.id));
    for (const [id, sprite] of this.partySprites) {
      const present = inParty.has(id);
      sprite.visible = present;
      const shadow = this.partyShadows.get(id);
      if (shadow !== undefined) shadow.visible = present;
    }
    for (const id of this.partyFlips.keys()) {
      if (!inParty.has(id)) this.partyFlips.delete(id);
    }
    const partner = dialoguePartner(this.world, state);
    const partyAttentionById = new Map(partyLife.map((entry) => [entry.id, entry.attention]));
    const csOverrides = cutsceneView(state)?.actorOverrides;
    this.partyFrames = state.party.flatMap((member, index) => {
      const sprite = this.partySprites.get(member.id);
      const content = this.world.party[member.id];
      if (sprite === undefined || content === undefined) return [];
      const prevMember = previousState?.party.find((item) => item.id === member.id);
      const pos = prevMember !== undefined && alpha < 1
        ? interpolatePoint(prevMember, member, alpha)
        : member;
      const sheet = Assets.get<Spritesheet>(`${member.id}-sheet`);
      const memberFacing = computePartyFollowerFacing(
        member, content, state, partner, this.world.tunables.follow, activePet,
      );
      const nextFlip = stepPaperFlip(this.partyFlips.get(member.id), memberFacing, state.tick);
      this.partyFlips.set(member.id, nextFlip);
      const flipElapsed = nextFlip.startTick === null
        ? -1
        : state.tick - nextFlip.startTick + (paperFlipEnabled ? interpAlpha : 0);
      const memberFlipPose = paperFlipPose(flipElapsed, paperFlipEnabled);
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
          activeRest,
          partyAttention: partyAttentionById.get(member.id) ?? null,
          ...(dialogueTags !== undefined ? { dialogueTags } : {}),
          paperFlipPose: memberFlipPose,
          worldStory: this.world.story,
          hasAnimation: (animation) => this.hasCharacterPoseAnimation(member.id, animation),
        },
      );
      const texture = this.resolveCharacterTexture(member.id, transform.animation, transform.frame);
      if (texture === undefined)
        throw new Error(`Missing ${member.id} frame ${transform.animation}:${transform.frame}`);
      const csMember = csOverrides?.[`party:${member.id}`];
      const csPose = csMember?.pose !== undefined
        ? computeCutscenePoseTransform(csMember.pose, csMember.poseTicks ?? 0, !livingMotion)
        : null;
      const pgMember = playgroundParty?.get(member.id);
      if (pgMember !== undefined) {
        const pgAnim = `pose_${pgMember.pose}`;
        const pgTex = this.hasCharacterPoseAnimation(member.id, pgAnim)
          ? this.resolveCharacterTexture(member.id, pgAnim, 0) : texture;
        const chosen = pgTex ?? texture;
        sprite.texture = chosen;
        if (chosen.defaultAnchor !== undefined) sprite.anchor.copyFrom(chosen.defaultAnchor);
        const s = content.scale ?? 0.5;
        sprite.position.set(pgMember.x, pgMember.y - pgMember.lift);
        sprite.scale.set(pgMember.facing === "right" ? -s : s, s);
        sprite.rotation = pgMember.rotation;
        sprite.zIndex = pgMember.zIndex;
        const sh = this.partyShadows.get(member.id);
        if (sh !== undefined) {
          const lift = liftShadowScale(-pgMember.lift);
          applyShadow(sh, {
            x: pgMember.x, y: pgMember.y, width: transform.shadow.width * lift,
            height: transform.shadow.height * lift, alpha: transform.shadow.alpha * lift,
          });
        }
        return [{ id: member.id, animation: pgAnim, frame: 0 }];
      }
      const extra = titleClock > 0 && livingMotion
        ? computeTitleEntityPose(member.id === "maddie" ? "maddie" : "party", titleClock, index)
        : null;
      const extraPose = csPose !== null && extra !== null
        ? composePose(csPose, extra) : (csPose ?? extra);
      sprite.texture = texture;
      if (texture.defaultAnchor === undefined) throw new Error(`${member.id} anchor missing`);
      sprite.anchor.copyFrom(texture.defaultAnchor);
      if (extraPose !== null) {
        sprite.position.set(transform.x + extraPose.offsetX, transform.y + extraPose.offsetY);
        sprite.scale.set(transform.scaleX * extraPose.scaleX, transform.scaleY * extraPose.scaleY);
        sprite.rotation = transform.rotation + extraPose.rotation;
      } else {
        sprite.position.set(transform.x, transform.y);
        sprite.scale.set(transform.scaleX, transform.scaleY);
        sprite.rotation = transform.rotation;
      }
      sprite.zIndex = transform.zIndex;
      const shadow = this.partyShadows.get(member.id);
      if (shadow !== undefined) {
        if (extraPose !== null) {
          const lift = liftShadowScale(extraPose.offsetY);
          applyShadow(shadow, {
            x: transform.shadow.x, y: transform.shadow.y,
            width: transform.shadow.width * lift, height: transform.shadow.height * lift,
            alpha: transform.shadow.alpha * lift,
          });
        } else {
          applyShadow(shadow, transform.shadow);
        }
      }
      return [{ id: member.id, animation: transform.animation, frame: transform.frame }];
    });
  }

  syncCritters(present: ReturnType<typeof presentCritters>): void {
    this.crittersLayer.syncCritters(present);
  }

  renderCritters(
    state: State,
    hasArea: boolean,
    shadowAlpha: number,
    previousState: State | undefined,
    alpha: number,
    livingMotion: boolean,
    reducedMotion = false,
  ): void {
    this.crittersLayer.renderCritters(
      state, hasArea, shadowAlpha, previousState, alpha, livingMotion, reducedMotion,
    );
  }

  renderNpcs(
    state: State,
    shadowAlpha: number,
    livingMotion: boolean,
    npcLife: NpcLifeSnapshot,
    lifeController: NpcLifeController,
    previousState?: State,
    alpha = 1,
    reducedMotion = false,
    sanctuaryHop: { npcId: string; elapsed: number } | null = null,
    dialogueTags?: readonly string[],
  ): void {
    const lifeById = new Map(npcLife.npcs.map((entry) => [entry.id, entry]));
    const csOverrides = cutsceneView(state)?.actorOverrides;
    const prevCsOverrides =
      previousState === undefined ? undefined : cutsceneView(previousState)?.actorOverrides;
    const activeVisitor =
      state.area === "clubhouse" ? clubhouseVisitorNpc(this.world, state) : null;
    const frames: NpcFrameInfo[] = [];
    for (const [npcIndex, npcEntry] of this.npcSprites.entries()) {
      const { npc, sprite, shadow, clubhouseVisitor } = npcEntry;
      sprite.visible = clubhouseVisitor === true
        ? activeVisitor !== null && activeVisitor.id === npc.id
        : npcVisible(this.world, state, npc);
      if (shadow !== null) shadow.visible = sprite.visible;
      if (!sprite.visible) continue;
      const csOverride = csOverrides?.[`npc:${npc.id}`];
      const prevCsOverride = prevCsOverrides?.[`npc:${npc.id}`];
      const currLive = npcLivePoint(state, npc);
      const holdHome = reducedMotion && npc.stroll !== undefined;
      let livePos: Point;
      if (csOverride?.x !== undefined && csOverride.y !== undefined) {
        livePos = alpha < 1 && prevCsOverride?.x !== undefined && prevCsOverride.y !== undefined
          ? interpolatePoint(
              { x: prevCsOverride.x, y: prevCsOverride.y },
              { x: csOverride.x, y: csOverride.y },
              alpha,
            )
          : { x: csOverride.x, y: csOverride.y };
      } else {
        livePos = holdHome
          ? npc.point
          : npc.stroll !== undefined && previousState !== undefined && alpha < 1
            ? interpolatePoint(npcLivePoint(previousState, npc), currLive, alpha)
            : { x: currLive.x, y: currLive.y };
      }
      const isMoving =
        csOverride !== undefined ? csOverride.moving === true : !holdHome && currLive.moving;
      const liveDistance =
        csOverride !== undefined ? (csOverride.distance ?? 0) : holdHome ? 0 : currLive.distance;
      if (npc.visibleWhenCalmed !== undefined) {
        const calmedFrame = renderCalmedCritterNpc({
          world: this.world, state, npc, npcIndex, sprite, shadow, livePos,
          shadowAlpha, livingMotion, reducedMotion, sanctuaryHop,
          ...(csOverride?.facing !== undefined ? { overrideFacing: csOverride.facing } : {}),
        });
        if (calmedFrame !== null) frames.push(calmedFrame);
        continue;
      }
      const sheet = Assets.get<Spritesheet>(`${npc.id}-sheet`);
      const character = this.world.characters[npc.id];
      if (sheet === undefined || character === undefined) continue;
      const entry = lifeById.get(npc.id);
      const lifePresentation = lifeController.stepPresentation(npc, entry, state, livingMotion);
      const facing = csOverride?.facing ?? lifePresentation.facing;
      const { attentionAge, turnAge, areaTicks } = lifePresentation;
      const npcPose = isMoving ? null : selectNpcOverworldPose({
        world: this.world, state, npcId: npc.id, facing,
        ...(csOverride?.pose !== undefined ? { cutscenePose: csOverride.pose } : {}),
        ...(dialogueTags !== undefined ? { dialogueTags } : {}),
      });
      const hasPose = npcPose !== null && this.hasCharacterPoseAnimation(npc.id, npcPose.animation);
      const poseTexture = hasPose
        ? this.resolveCharacterTexture(npc.id, npcPose.animation, npcPose.frame)
        : undefined;
      const fallback = poseTexture !== undefined
        ? null
        : resolveNpcWalkOrIdleFrame(
            sheet.data.animations, facing, character.idleTicks, state.tick,
            csOverride !== undefined && isMoving, liveDistance,
          );
      const mirror = poseTexture !== undefined && npcPose !== null
        ? npcPose.mirror
        : (fallback?.mirror ?? false);
      const name = poseTexture !== undefined && npcPose !== null
        ? npcPose.animation
        : fallback?.frameName;
      const texture = poseTexture ?? (name === undefined ? undefined : sheet.textures[name]);
      if (name === undefined || texture === undefined) continue;
      sprite.texture = texture;
      if (texture.defaultAnchor !== undefined) sprite.anchor.copyFrom(texture.defaultAnchor);
      const s = character.scale ?? 0.5;
      const basePose = !livingMotion || npc.id === "bus-stop"
        ? NEUTRAL_POSE
        : npc.id.startsWith("fairy-")
          ? computeNpcPose(npc.id, npcIndex, state.tick, livingMotion)
          : isMoving
            ? walkPose(liveDistance, 72, true)
            : entry !== undefined && (entry.attention !== "idle" || areaTicks >= 48)
              ? npcLivingPose(
                  entry.personality, entry.attention, state.tick, npcIndex, attentionAge, turnAge,
                )
              : computeNpcPose(npc.id, npcIndex, state.tick, livingMotion);
      const livingPose =
        isMoving && livingMotion && !reducedMotion &&
        entry !== undefined && entry.attention !== "idle"
          ? composePose(
              basePose,
              npcLivingPose(
                entry.personality, entry.attention, state.tick, npcIndex, attentionAge, turnAge,
              ),
            )
          : basePose;
      const pose = csOverride?.pose !== undefined
        ? composePose(
            livingPose,
            computeCutscenePoseTransform(csOverride.pose, csOverride.poseTicks ?? 0, reducedMotion),
          )
        : livingPose;
      sprite.scale.set((mirror ? -s : s) * pose.scaleX, s * pose.scaleY);
      sprite.position.set(livePos.x + pose.offsetX, livePos.y + pose.offsetY);
      sprite.rotation = pose.rotation;
      sprite.zIndex = livePos.y;
      if (shadow !== null) {
        applyShadow(
          shadow,
          computeNpcShadow(npc.id, livePos, pose, shadowAlpha, isAdultNpc(this.world, npc.id)),
        );
      }
      frames.push({ id: npc.id, frame: name, facing });
    }
    this.npcFrames = frames;
  }

  renderAmbient(state: State, area: Area, reducedMotion: boolean, tickOverride?: number): void {
    this.crittersLayer.renderAmbient(state, area, reducedMotion, tickOverride);
  }

  get animation(): string { return this.currentAnimation; }
  get frame(): number { return this.currentFrame; }
  get paperFlipScaleX(): number { return this.currentPaperFlipScaleX; }

  partyInfo(state: State): PartyFrameInfo[] {
    return this.partyFrames.map((frames, index) => {
      const member = state.party[index];
      const content = this.world.party[frames.id];
      const leader = partyLeader(this.world, state, index);
      return {
        ...frames,
        hidden: member === undefined || content === undefined
          ? 0
          : hiddenFraction(member, content.box, leader.point, leader.box),
      };
    });
  }

  get critters(): CritterFrameInfo[] { return this.crittersLayer.critters; }
  get npcs(): NpcFrameInfo[] { return this.npcFrames; }
  get ambient(): AmbientFrameInfo[] { return this.crittersLayer.ambient; }
}

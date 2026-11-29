import { Assets, Sprite, Spritesheet, Texture } from "pixi.js";
import {
  cutsceneView, CLUBHOUSE_VISITOR_FOOTPRINT, CLUBHOUSE_VISITOR_POINT, CLUBHOUSE_VISITORS,
  clubhouseVisitorNpc, npcLivePoint, npcVisible,
  type Area, type NpcLifeSnapshot, type Point, type State, type World,
} from "../core";
import { poseAtlasIdForCharacter, selectNpcOverworldPose } from "./animation";
import type { Rect } from "./area-view";
import { makeShadowSprite } from "./battle-view";
import { interpolatePoint } from "./camera";
import { computeCutscenePoseTransform } from "./cutscene-render";
import {
  applyShadow, renderCalmedCritterNpc, spriteFigures, type EntityLayerContainers,
} from "./entity-critters";
import {
  composePose, NEUTRAL_POSE, npcLivingPose, resolveCharacterWalkCycleUnits, walkPose,
} from "./motion";
import { isAdultNpc, type NpcLifeController } from "./npc-life";
import { computeNpcPose, computeNpcShadow, resolveNpcWalkOrIdleFrame } from "./overworld-render";
import type { VfxTextures } from "./vfx-textures";

export type NpcFrameInfo = { id: string; frame: string; facing: string };

/** Checks whether a character has a loaded `pose_*` animation in its companion atlas. */
export function hasCharacterPoseAnimation(characterId: string, animation: string): boolean {
  if (!animation.startsWith("pose_")) return true;
  const atlasId = poseAtlasIdForCharacter(characterId);
  const frames = atlasId === null
    ? undefined
    : Assets.get<Spritesheet | undefined>(`${atlasId}-poses`)?.animations[animation];
  return frames !== undefined && frames.length > 0;
}

/** Resolves a character texture from its companion pose atlas or base spritesheet. */
export function resolveCharacterTexture(
  characterId: string, animation: string, frame: number,
): Texture | undefined {
  if (animation.startsWith("pose_")) {
    const atlasId = poseAtlasIdForCharacter(characterId);
    const poseTexture = atlasId === null
      ? undefined
      : Assets.get<Spritesheet | undefined>(`${atlasId}-poses`)?.animations[animation]?.[frame];
    if (poseTexture !== undefined) return poseTexture;
    return Assets.get<Spritesheet | undefined>(`${characterId}-sheet`)?.animations.idle_down?.[0];
  }
  const sheet = Assets.get<Spritesheet | undefined>(`${characterId}-sheet`);
  return sheet?.animations[animation]?.[frame];
}

type MountedNpc = {
  npc: Area["npcs"][number];
  sprite: Sprite;
  shadow: Sprite | null;
  clubhouseVisitor?: boolean;
};

/**
 * Owns overworld NPC sprite pools (area residents, calmed sanctuary critters,
 * and clubhouse visitors), contact shadows, stroll/breathing/cutscene/pose
 * rendering, and figure bounding rects.
 */
export class EntityNpcLayer {
  private npcSprites: MountedNpc[] = [];
  private npcFrames: NpcFrameInfo[] = [];

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly layers: EntityLayerContainers,
  ) {}

  clear(): void {
    for (const { sprite, shadow } of this.npcSprites) {
      sprite.destroy();
      shadow?.destroy();
    }
    this.npcSprites = [];
  }

  private createEntry(
    npc: Area["npcs"][number],
    options?: { hidden?: boolean; clubhouseVisitor?: boolean },
  ): MountedNpc {
    const sprite = new Sprite();
    sprite.label = `npc:${npc.id}`;
    sprite.scale.set(0.5);
    if (options?.hidden === true) sprite.visible = false;
    this.layers.depth.addChild(sprite);
    let shadow: Sprite | null = null;
    if (npc.id !== "bus-stop") {
      shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:npc:${npc.id}`);
      shadow.visible = false;
      this.layers.shadowLayer.addChild(shadow);
    }
    return {
      npc, sprite, shadow,
      ...(options?.clubhouseVisitor === true ? { clubhouseVisitor: true } : {}),
    };
  }

  mountNpcs(area: Area): void {
    this.clear();
    this.npcSprites = area.npcs.map((npc) => this.createEntry(npc));
    if (area.id !== "clubhouse") return;
    const footprint = CLUBHOUSE_VISITOR_FOOTPRINT.map(([x, y]): [number, number] => [x, y]);
    for (const visitor of CLUBHOUSE_VISITORS) {
      this.npcSprites.push(this.createEntry({
        id: visitor.id,
        point: { x: CLUBHOUSE_VISITOR_POINT.x, y: CLUBHOUSE_VISITOR_POINT.y },
        facing: "right", footprint, knot: visitor.knot, prompt: "Talk",
      }, { hidden: true, clubhouseVisitor: true }));
    }
  }

  figures(): Rect[] {
    return spriteFigures(this.npcSprites.map(({ sprite }) => sprite));
  }

  renderNpcs(
    state: State, shadowAlpha: number, livingMotion: boolean,
    npcLife: NpcLifeSnapshot, lifeController: NpcLifeController,
    previousState?: State, alpha = 1, reducedMotion = false,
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
        const next = { x: csOverride.x, y: csOverride.y };
        livePos = alpha < 1 && prevCsOverride?.x !== undefined && prevCsOverride.y !== undefined
          ? interpolatePoint({ x: prevCsOverride.x, y: prevCsOverride.y }, next, alpha)
          : next;
      } else {
        livePos = holdHome ? npc.point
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
      const hasPose = npcPose !== null && hasCharacterPoseAnimation(npc.id, npcPose.animation);
      const poseTexture = hasPose
        ? resolveCharacterTexture(npc.id, npcPose.animation, npcPose.frame)
        : undefined;
      const walkCycleUnits = resolveCharacterWalkCycleUnits(this.world, npc.id);
      const fallback = poseTexture !== undefined ? null : resolveNpcWalkOrIdleFrame(
        sheet.data.animations, facing, character.idleTicks, state.tick,
        csOverride !== undefined && isMoving, liveDistance, walkCycleUnits,
      );
      const mirror = poseTexture !== undefined && npcPose !== null
        ? npcPose.mirror : (fallback?.mirror ?? false);
      const name = poseTexture !== undefined && npcPose !== null
        ? npcPose.animation : fallback?.frameName;
      const texture = poseTexture ?? (name === undefined ? undefined : sheet.textures[name]);
      if (name === undefined || texture === undefined) continue;
      sprite.texture = texture;
      if (texture.defaultAnchor !== undefined) sprite.anchor.copyFrom(texture.defaultAnchor);
      const s = character.scale ?? 0.5;
      const attnPose = entry === undefined
        ? null
        : npcLivingPose(
            entry.personality, entry.attention, state.tick, npcIndex, attentionAge, turnAge,
          );
      const basePose = !livingMotion || npc.id === "bus-stop"
        ? NEUTRAL_POSE
        : npc.id.startsWith("fairy-")
          ? computeNpcPose(npc.id, npcIndex, state.tick, livingMotion)
          : isMoving
            ? walkPose(liveDistance, walkCycleUnits, true)
            : attnPose !== null && (entry?.attention !== "idle" || areaTicks >= 48)
              ? attnPose
              : computeNpcPose(npc.id, npcIndex, state.tick, livingMotion);
      const livingPose = isMoving && livingMotion && !reducedMotion &&
        attnPose !== null && entry?.attention !== "idle"
        ? composePose(basePose, attnPose)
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
        applyShadow(shadow, computeNpcShadow(
          npc.id, livePos, pose, shadowAlpha, isAdultNpc(this.world, npc.id),
        ));
      }
      frames.push({ id: npc.id, frame: name, facing });
    }
    this.npcFrames = frames;
  }

  get frameInfo(): NpcFrameInfo[] { return this.npcFrames; }
}

import { Sprite } from "pixi.js";
import type { CutsceneActorOverride, State, World } from "../core";
import type { CozyWeatherKind } from "../core/weather";
import { makeShadowSprite } from "./battle-view";
import {
  animalCompanionNapPose, companionWeatherIdleReaction, resolveCompanionSkyWeather,
} from "./companion-weather-idle";
import { computeCutscenePoseTransform } from "./cutscene-render";
import { applyShadow, type EntityLayerContainers } from "./entity-critters";
import { hasCharacterPoseAnimation, resolveCharacterTexture } from "./entity-npcs";
import { composePose } from "./motion";
import { liftShadowScale, type PartyFollowerTransform } from "./overworld-render";
import type { PlaygroundActorOverride } from "./playground-render";
import { computeTitleEntityPose } from "./title-life";
import type { VfxTextures } from "./vfx-textures";

export type PartyRenderPools = {
  sprites: Map<string, Sprite>; shadows: Map<string, Sprite>; skyPlayGlints: Sprite[];
};

export type PartyMemberRenderParams = {
  member: State["party"][number]; content: NonNullable<World["party"][string]>; index: number;
  state: State; sprite: Sprite; shadow: Sprite | undefined; transform: PartyFollowerTransform;
  csMember: CutsceneActorOverride | undefined; pgMember: PlaygroundActorOverride | undefined;
  livingMotion: boolean; activePet: { id: string; elapsed: number } | null; activeRest: boolean;
  titleClock: number; weather: CozyWeatherKind; skyPlayGlint: Sprite | undefined;
};

export type PartyMemberRenderResult = {
  frame: { id: string; animation: string; frame: number }; skyPlayActive: boolean;
};

/** Allocates companion sprites, contact shadows, and weather sky-play glints into their layers. */
export function createPartyRenderPools(
  world: World, vfx: VfxTextures, layers: EntityLayerContainers,
): PartyRenderPools {
  const sprites = new Map<string, Sprite>();
  const shadows = new Map<string, Sprite>();
  const skyPlayGlints: Sprite[] = [];
  for (const id of Object.keys(world.party)) {
    const sprite = new Sprite();
    sprite.label = id; sprite.visible = false;
    sprites.set(id, sprite); layers.depth.addChild(sprite);
    const shadow = makeShadowSprite(vfx.contactShadow, `shadow:${id}`);
    shadow.visible = false;
    shadows.set(id, shadow); layers.shadowLayer.addChild(shadow);
  }
  for (let i = 0; i < 3; i += 1) {
    const glint = new Sprite(vfx.sparkle);
    glint.label = `party:sky-play:${i}`; glint.anchor.set(0.5); glint.visible = false;
    skyPlayGlints.push(glint); layers.emissiveLayer.addChild(glint);
  }
  return { sprites, shadows, skyPlayGlints };
}

/** Resolves a companion's texture, playground/cutscene/title/sky-play pose, glint, and shadow. */
export function applyPartyMemberRender(params: PartyMemberRenderParams): PartyMemberRenderResult {
  const {
    member, content, index, state, sprite, shadow, transform, csMember, pgMember,
    livingMotion, activePet, activeRest, titleClock, weather, skyPlayGlint,
  } = params;
  const texture = resolveCharacterTexture(member.id, transform.animation, transform.frame);
  if (texture === undefined)
    throw new Error(`Missing ${member.id} frame ${transform.animation}:${transform.frame}`);
  if (pgMember !== undefined) {
    const pgAnim = `pose_${pgMember.pose}`;
    const chosen = (hasCharacterPoseAnimation(member.id, pgAnim)
      ? resolveCharacterTexture(member.id, pgAnim, 0) : texture) ?? texture;
    sprite.texture = chosen;
    if (chosen.defaultAnchor !== undefined) sprite.anchor.copyFrom(chosen.defaultAnchor);
    const s = content.scale ?? 0.5;
    sprite.position.set(pgMember.x, pgMember.y - pgMember.lift);
    sprite.scale.set(pgMember.facing === "right" ? -s : s, s);
    sprite.rotation = pgMember.rotation; sprite.zIndex = pgMember.zIndex;
    if (shadow !== undefined) {
      const lift = liftShadowScale(-pgMember.lift);
      applyShadow(shadow, {
        x: pgMember.x, y: pgMember.y, width: transform.shadow.width * lift,
        height: transform.shadow.height * lift, alpha: transform.shadow.alpha * lift,
      });
    }
    return { frame: { id: member.id, animation: pgAnim, frame: 0 }, skyPlayActive: false };
  }
  const csPose = csMember?.pose !== undefined
    ? computeCutscenePoseTransform(csMember.pose, csMember.poseTicks ?? 0, !livingMotion)
    : null;
  const isPetting = activePet !== null && activePet.id === member.id;
  const napPose = !isPetting && !activeRest && csPose === null && titleClock === 0 &&
    state.cutscene === undefined && state.dialogue === null && state.battle === null
    ? animalCompanionNapPose(member.id, member.stillTicks, state.tick, !livingMotion)
    : null;
  const skyPlay = napPose === null && !isPetting && !activeRest && csPose === null &&
    titleClock === 0 && state.cutscene === undefined
    ? companionWeatherIdleReaction(
        member.id, resolveCompanionSkyWeather(state.area, weather),
        member.motion.moving, state.tick, !livingMotion,
      ) : null;
  if (skyPlay !== null && skyPlayGlint !== undefined) {
    skyPlayGlint.visible = true; skyPlayGlint.width = 28; skyPlayGlint.height = 28;
    skyPlayGlint.tint = skyPlay.glintTint; skyPlayGlint.alpha = skyPlay.glintAlpha;
    skyPlayGlint.position.set(
      transform.x + skyPlay.pose.offsetX,
      transform.y - content.box.height + skyPlay.glintOffsetY,
    );
  }
  const extra = titleClock > 0 && livingMotion
    ? computeTitleEntityPose(member.id === "maddie" ? "maddie" : "party", titleClock, index)
    : null;
  const baseExtra = csPose !== null && extra !== null
    ? composePose(csPose, extra) : (csPose ?? extra);
  const idlePose = napPose ?? skyPlay?.pose ?? null;
  const extraPose = baseExtra !== null && idlePose !== null
    ? composePose(baseExtra, idlePose) : (baseExtra ?? idlePose);
  sprite.texture = texture;
  if (texture.defaultAnchor === undefined) throw new Error(`${member.id} anchor missing`);
  sprite.anchor.copyFrom(texture.defaultAnchor);
  sprite.position.set(
    transform.x + (extraPose?.offsetX ?? 0), transform.y + (extraPose?.offsetY ?? 0),
  );
  sprite.scale.set(
    transform.scaleX * (extraPose?.scaleX ?? 1), transform.scaleY * (extraPose?.scaleY ?? 1),
  );
  sprite.rotation = transform.rotation + (extraPose?.rotation ?? 0);
  sprite.zIndex = transform.zIndex;
  if (shadow !== undefined) {
    const lift = extraPose !== null ? liftShadowScale(extraPose.offsetY) : 1;
    applyShadow(shadow, extraPose !== null ? {
      x: transform.shadow.x, y: transform.shadow.y,
      width: transform.shadow.width * lift, height: transform.shadow.height * lift,
      alpha: transform.shadow.alpha * lift,
    } : transform.shadow);
  }
  return {
    frame: { id: member.id, animation: transform.animation, frame: transform.frame },
    skyPlayActive: skyPlay !== null,
  };
}

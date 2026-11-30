import {
  cutsceneSpriteIds, faeBox, npcLivePoint, type Area, type CutsceneTempActor, type Point,
  type State, type World,
} from "../core";
import { assetUrl } from "../platform/assets";
import { isAdultNpc } from "./npc-life";
import type { EntityAtlas } from "./overworld-render";

export {
  CUTSCENE_LETTERBOX_MAX_PX,
  computeCutsceneBurstParticles,
  computeCutscenePoseTransform,
  computeLetterboxHeight,
  cutsceneEmoteTextureKey,
  type CutsceneBurstParticle,
  type CutsceneRenderInfo,
  type CutsceneUpdateParams,
} from "./cutscene-math-fx";

export function resolveCutsceneEmoteAnchor(
  world: World, state: State, actorKey: string, playerPos: Point,
): { x: number; y: number } | null {
  if (actorKey === "fae") {
    return { x: playerPos.x, y: playerPos.y - (faeBox.height + 24) };
  }
  if (actorKey.startsWith("party:")) {
    const key = actorKey.slice("party:".length);
    const member = /^\d+$/.test(key)
      ? state.party[Number(key)]
      : state.party.find((item) => item.id === key);
    if (member === undefined) return null;
    const content = world.party[member.id];
    const height = content?.sits
      ? Math.max(88, content.box.height + 28)
      : Math.max(148, (content?.box.height ?? 116) + 22);
    return { x: member.x, y: member.y - (height + 18) };
  }
  if (actorKey.startsWith("npc:")) {
    const id = actorKey.slice("npc:".length);
    const override = state.cutscene?.actorOverrides[actorKey];
    const npc = world.areas[state.area]?.npcs.find((item) => item.id === id);
    let pos: Point | null = null;
    if (override?.x !== undefined && override.y !== undefined) {
      pos = { x: override.x, y: override.y };
    } else if (npc !== undefined) {
      const live = npcLivePoint(state, npc);
      pos = { x: live.x, y: live.y };
    }
    if (pos === null) return null;
    const headOffset =
      npc?.visibleWhenCalmed !== undefined
        ? (world.critters[npc.visibleWhenCalmed]?.overworldHeight ?? 114) + 18
        : id === "oliver" || id.startsWith("fairy-")
          ? 102
          : isAdultNpc(world, id)
            ? 168
            : 154;
    return { x: pos.x, y: pos.y - headOffset };
  }
  const tempId = actorKey.startsWith("temp:") ? actorKey.slice("temp:".length) : actorKey;
  const temp = state.cutscene?.tempActors.find((item) => item.id === tempId);
  if (temp === undefined) return null;
  const partyContent = world.party[temp.sprite];
  const baseHeight =
    partyContent !== undefined
      ? partyContent.box.height
      : isAdultNpc(world, temp.sprite)
        ? 148
        : 138;
  const headOffset = Math.round(baseHeight * (temp.scale / 0.5)) + 18;
  return { x: temp.x, y: temp.y - headOffset };
}

export function cutsceneAreaAtlases(
  world: World, area: Area, existing: readonly EntityAtlas[],
): EntityAtlas[] {
  const seen = new Set(existing.map((entry) => entry.alias));
  const extra: EntityAtlas[] = [];
  for (const script of Object.values(world.cutscenes)) {
    if (script.area !== area.id) continue;
    for (const spriteId of cutsceneSpriteIds(script)) {
      if (world.party[spriteId] !== undefined) continue;
      const alias = `${spriteId}-sheet`;
      if (seen.has(alias)) continue;
      const character = world.characters[spriteId];
      if (character !== undefined) {
        seen.add(alias);
        extra.push({ alias, src: assetUrl(character.atlas) });
      }
    }
  }
  return extra;
}

export function resolveTempActorFrame(
  animations: Readonly<Record<string, readonly string[]>> | undefined,
  actor: CutsceneTempActor,
  walkCycleUnits = 126,
): { frameName: string | undefined; mirror: boolean } {
  if (actor.moving && animations !== undefined) {
    const wanted = `walk_${actor.facing}`;
    const mirror =
      actor.facing === "right" &&
      animations[wanted] === undefined &&
      animations.walk_left !== undefined;
    const anim = mirror
      ? "walk_left"
      : animations[wanted] !== undefined
        ? wanted
        : undefined;
    if (anim !== undefined) {
      const names = animations[anim] ?? [];
      if (names.length > 0) {
        const stride = walkCycleUnits > 0 ? walkCycleUnits : 126;
        const index = Math.floor((actor.distance / stride) * names.length) % names.length;
        return { frameName: names[index] ?? names[0], mirror };
      }
    }
  }
  const wantedIdle = `idle_${actor.facing}`;
  const hasExplicitRight = actor.facing === "right" && animations?.[wantedIdle] !== undefined;
  const mirror = actor.facing === "right" && !hasExplicitRight;
  const idleAnim =
    actor.facing === "right" && animations?.idle_left !== undefined && !hasExplicitRight
      ? "idle_left"
      : animations?.[wantedIdle] !== undefined ? wantedIdle : "idle_down";
  const names = animations?.[idleAnim] ?? [];
  return { frameName: names[0], mirror };
}

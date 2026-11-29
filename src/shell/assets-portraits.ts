import { Assets, type Spritesheet } from "pixi.js";
import { CLUBHOUSE_VISITORS, type Area, type World } from "../core";
import { assetUrl } from "../platform/assets";
import {
  atlasImage, atlasImagePath, parseAtlasJson, type AtlasImage, type AtlasJson,
} from "../ui/atlas";
import {
  cropPortraitFrame, isExpressionPortraitAtlas, PORTRAIT_ATLASES, speakerPortraitSource,
  type PortraitExpression,
} from "../ui/portraits";
import { BADGES_ATLAS, BATTLE_CHECKS_V2_ATLAS, FAE_ATLAS, FISH_ATLAS } from "./asset-touch";

export type AtlasPortraitStoreOptions = {
  world: World;
  invalidate: () => void;
};

export type AtlasPortraitStore = {
  decodeOnce: (file: string) => Promise<void>;
  ensureAtlasMeta: (file: string) => Promise<AtlasJson>;
  hasAtlasMeta: (file: string) => boolean;
  domAtlas: (file: string) => Promise<AtlasJson>;
  decodeAtlasImage: (file: string) => Promise<void>;
  atlasFrame: (file: string, frameName: string) => AtlasImage | null;
  stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  prizeArt: (frameName: string) => AtlasImage | null;
  speakerPortrait: (speaker: string | null, expression?: PortraitExpression) => AtlasImage | null;
  fishArt: (frameName: string) => AtlasImage | null;
  badgeArt: (frameName: string) => AtlasImage | null;
  toyArt: (frameName: string) => AtlasImage | null;
  checkV2Art: (frameName: string) => AtlasImage | null;
  seedCoreSheets: () => void;
  cacheAreaNpcPortraits: (area: Area) => void;
  preloadCoreAtlasMeta: () => Promise<void>;
  warmBootBattleAtlases: () => Promise<void>;
};

/** Unique critter atlas paths for a set of Encore boss IDs. */
export function encoreBossAtlases(
  world: Pick<World, "critters">,
  bossIds: readonly string[],
): string[] {
  const atlases = new Set<string>();
  for (const id of bossIds) {
    const critter = world.critters[id];
    if (critter !== undefined) atlases.add(critter.atlas);
  }
  return [...atlases];
}

/**
 * Owns lazy DOM atlas JSON metadata caching, single-decode image warming,
 * portrait/critter/prize/fish/badge/toy frame crop resolvers, and boot meta preloads.
 */
export function createAtlasPortraitStore(
  options: AtlasPortraitStoreOptions,
): AtlasPortraitStore {
  const { world, invalidate } = options;

  // DOM image decode cache: each image decodes at most once, only when needed.
  const decodedImages = new Map<string, Promise<void>>();
  const decodeOnce = (file: string): Promise<void> => {
    const existing = decodedImages.get(file);
    if (existing !== undefined) return existing;
    const promise = (async () => {
      const image = new Image();
      image.src = assetUrl(file);
      await image.decode();
    })();
    decodedImages.set(file, promise);
    return promise;
  };

  // Tiny atlas JSON metadata cache (~1 KB per sheet, zero GPU VRAM).
  const atlasJsonCache = new Map<string, AtlasJson>();
  const atlasJsonPending = new Map<string, Promise<AtlasJson>>();
  const ensureAtlasMeta = (file: string): Promise<AtlasJson> => {
    const cached = atlasJsonCache.get(file);
    if (cached !== undefined) return Promise.resolve(cached);
    const pending = atlasJsonPending.get(file);
    if (pending !== undefined) return pending;
    const promise = (async () => {
      const response = await fetch(assetUrl(file));
      if (!response.ok) throw new Error(`Failed to load ${file}`);
      const parsed = parseAtlasJson(await response.json(), file);
      atlasJsonCache.set(file, parsed);
      return parsed;
    })();
    atlasJsonPending.set(file, promise);
    return promise;
  };

  const hasAtlasMeta = (file: string): boolean => atlasJsonCache.has(file);

  const domAtlas = async (file: string): Promise<AtlasJson> => {
    const data = await ensureAtlasMeta(file);
    await decodeOnce(atlasImagePath(file, data));
    return data;
  };

  const decodeAtlasImage = async (file: string): Promise<void> => {
    const cached = atlasJsonCache.get(file) ?? Assets.get<Spritesheet | undefined>(file)?.data;
    const data = cached ?? await ensureAtlasMeta(file);
    await decodeOnce(atlasImagePath(file, data));
  };

  const atlasFrame = (file: string, frameName: string): AtlasImage | null => {
    const data = atlasJsonCache.get(file) ?? Assets.get<Spritesheet | undefined>(file)?.data;
    return data === undefined
      ? null
      : atlasImage(data, assetUrl(atlasImagePath(file, data)), frameName);
  };

  const stickerArt = (critterId: string, frameName: string): AtlasImage | null => {
    const critter = world.critters[critterId];
    return critter === undefined ? null : atlasFrame(critter.atlas, frameName);
  };

  const resolvePortraitFromSource = (
    source: ReturnType<typeof speakerPortraitSource>,
  ): AtlasImage | null => {
    if (source === null) return null;
    const data =
      atlasJsonCache.get(source.atlas) ?? Assets.get<Spritesheet | undefined>(source.atlas)?.data;
    if (data === undefined) {
      void ensureAtlasMeta(source.atlas)
        .then((loaded) => decodeOnce(atlasImagePath(source.atlas, loaded)))
        .then(invalidate)
        .catch(() => undefined);
      return null;
    }
    if (data.frames[source.frame] === undefined) return null;
    const image = atlasImage(data, assetUrl(atlasImagePath(source.atlas, data)), source.frame);
    return { ...image, frame: cropPortraitFrame(image.frame, source.cropMode) };
  };

  const speakerPortrait = (
    speaker: string | null,
    expression?: PortraitExpression,
  ): AtlasImage | null => {
    const primary = speakerPortraitSource(world, speaker, expression);
    const resolved = resolvePortraitFromSource(primary);
    if (resolved !== null) return resolved;
    if (expression !== undefined && primary !== null && isExpressionPortraitAtlas(primary.atlas)) {
      return resolvePortraitFromSource(speakerPortraitSource(world, speaker));
    }
    return null;
  };

  const prizeArt = (frameName: string): AtlasImage | null =>
    atlasFrame(world.arcade.atlas, frameName);
  const fishArt = (frameName: string): AtlasImage | null => atlasFrame(FISH_ATLAS, frameName);
  const badgeArt = (frameName: string): AtlasImage | null => atlasFrame(BADGES_ATLAS, frameName);

  const toyArt = (frameName: string): AtlasImage | null => {
    const atlas = world.battle.toyAtlas;
    const sheet = Assets.get<Spritesheet | undefined>(atlas);
    const rect = sheet?.data.frames[frameName]?.frame;
    const size = sheet?.data.meta.size;
    if (sheet === undefined || rect === undefined || size === undefined) return null;
    return {
      src: assetUrl(atlasImagePath(atlas, sheet.data)),
      frame: { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
      atlas: { w: size.w, h: size.h },
    };
  };

  const checkV2Art = (frameName: string): AtlasImage | null =>
    atlasFrame(BATTLE_CHECKS_V2_ATLAS, frameName);

  const seedCoreSheets = (): void => {
    const faeSheet = Assets.get<Spritesheet | undefined>("fae-sheet");
    if (faeSheet !== undefined) atlasJsonCache.set(FAE_ATLAS, faeSheet.data);
    for (const [id, member] of Object.entries(world.party)) {
      const sheet = Assets.get<Spritesheet | undefined>(`${id}-sheet`);
      if (sheet !== undefined) atlasJsonCache.set(member.atlas, sheet.data);
    }
  };

  const cacheAreaNpcPortraits = (area: Area): void => {
    const ids = area.npcs.map((npc) => npc.id);
    if (area.id === "clubhouse") {
      for (const visitor of CLUBHOUSE_VISITORS) ids.push(visitor.id);
    }
    for (const id of ids) {
      const character = world.characters[id];
      if (character === undefined || atlasJsonCache.has(character.atlas)) continue;
      const sheet = Assets.get<Spritesheet | undefined>(`${id}-sheet`);
      if (sheet !== undefined) atlasJsonCache.set(character.atlas, sheet.data);
    }
  };

  const preloadCoreAtlasMeta = async (): Promise<void> => {
    const critterJsonFiles = [
      ...new Set(Object.values(world.critters).map((critter) => critter.atlas)),
    ];
    await Promise.all([
      ...PORTRAIT_ATLASES.map((atlas) => ensureAtlasMeta(atlas)),
      ensureAtlasMeta(world.arcade.atlas),
      ensureAtlasMeta(BATTLE_CHECKS_V2_ATLAS),
      ensureAtlasMeta(BADGES_ATLAS),
      ...critterJsonFiles.map((file) => ensureAtlasMeta(file)),
    ]);
  };

  const warmBootBattleAtlases = async (): Promise<void> => {
    await Promise.all([
      decodeAtlasImage(FAE_ATLAS),
      decodeAtlasImage(world.battle.toyAtlas),
      decodeAtlasImage(BATTLE_CHECKS_V2_ATLAS),
    ]);
  };

  return {
    decodeOnce, ensureAtlasMeta, hasAtlasMeta, domAtlas, decodeAtlasImage, atlasFrame,
    stickerArt, prizeArt, speakerPortrait, fishArt, badgeArt, toyArt, checkV2Art, seedCoreSheets,
    cacheAreaNpcPortraits, preloadCoreAtlasMeta, warmBootBattleAtlases,
  };
}

import { Assets } from "pixi.js";
import type { Area, World } from "../core";
import { cutsceneAreaAtlases } from "../render/cutscene-math";
import { areaEntityAtlases } from "../render/overworld-render";
import { AreaAssetManager, mipmapSheet } from "../render/view-loader";

/**
 * The DOM shell crops portraits, toys and rewards out of the painted sprite sheets, so the 3D
 * page still loads those sheets. It skips the painted ground and props, which it never shows.
 */
export function createPortraitSheets(world: World) {
  const manager = new AreaAssetManager(world);
  let current: string[] = []; let previous: string[] = [];
  const kept = new Set(Object.keys(world.party).map((id) => `${id}-sheet`));
  const atlases = (area: Area) => {
    const own = areaEntityAtlases(world, area);
    return [...own, ...cutsceneAreaAtlases(world, area, own)];
  };
  return {
    ready: manager.loadPermanentSheets(),
    critter: (id: string): Promise<void> => manager.ensureCritterAtlas(id),
    prefetch: (area: Area): void => {
      void Promise.all(atlases(area).map((entry) => mipmapSheet(entry.alias, entry.src)))
        .catch(() => { /* The arrival loads them again and reports any failure. */ });
    },
    enter: async (area: Area): Promise<void> => {
      const next = atlases(area);
      await Promise.all(next.map((entry) => mipmapSheet(entry.alias, entry.src)));
      const names = next.map((entry) => entry.alias);
      const stale = previous.filter(
        (name) => !kept.has(name) && !names.includes(name) && !current.includes(name),
      );
      previous = current; current = names;
      await Promise.all(stale.map((name) => Assets.unload(name)));
    },
    loaded: (): string[] => [...new Set([...current, ...previous])],
  };
}

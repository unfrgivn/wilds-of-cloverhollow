import "./portrait-medallion.css";
import type { HeartToHeartId } from "../core/heart-to-hearts";
import { assetUrl } from "../platform/assets";
import {
  applyAtlasCrop, atlasImage, atlasImagePath, parseAtlasJson, type AtlasJson,
} from "./atlas";
import type { DiscoveryIconKind } from "./discovery-card";
import { element, setAttribute } from "./dom";
import {
  cropPortraitFrame, expressionAtlasForCast, PORTRAIT_ATLASES,
  type ExpressionCastId, type PortraitExpression,
} from "./portraits";

export type PortraitMedallionOptions = { size?: number; className?: string; accent?: string };

const ENCORE_BOSS_CAST: Readonly<Record<string, ExpressionCastId>> = {
  "arcade-keeper": "arcade-keeper", lifeguard: "lifeguard", "lodge-keeper": "lodge-keeper",
  "art-teacher": "art-teacher", principal: "principal", "taco-chef": "taco-chef",
};

const atlasCache = new Map<string, AtlasJson>();
const atlasPending = new Map<string, Promise<AtlasJson | null>>();

function loadPortraitAtlas(file: string): Promise<AtlasJson | null> {
  const cached = atlasCache.get(file);
  if (cached !== undefined) return Promise.resolve(cached);
  const pending = atlasPending.get(file);
  if (pending !== undefined) return pending;
  if (typeof fetch !== "function") return Promise.resolve(null);
  const promise = (async (): Promise<AtlasJson | null> => {
    try {
      const response = await fetch(assetUrl(file));
      if (!response.ok) return null;
      const parsed = parseAtlasJson(await response.json(), file);
      atlasCache.set(file, parsed);
      return parsed;
    } catch {
      return null;
    } finally {
      atlasPending.delete(file);
    }
  })();
  atlasPending.set(file, promise);
  return promise;
}

/** Lazily preloads & caches both watercolor portrait atlases once per page session. */
export function preloadPortraitMedallions(): Promise<void> {
  return Promise.all(PORTRAIT_ATLASES.map((file) => loadPortraitAtlas(file))).then(() => undefined);
}

/** Maps a Dream Encore boss ID to its watercolor bust cast ID (strict §1.2 Milo guard). */
export function encoreBossPortraitCast(bossId: string, revealed: boolean): ExpressionCastId | null {
  if (bossId === "hooded-kid") return revealed ? "milo" : null;
  return ENCORE_BOSS_CAST[bossId] ?? null;
}

/** Maps a Party Heart-to-Heart scene ID to its participant cast IDs (§1.2 spoiler-safe). */
export function heartToHeartPortraitCast(
  id: HeartToHeartId, unlocked: boolean,
): readonly ExpressionCastId[] {
  switch (id) {
    case "fae-maddie": return ["fae", "maddie"];
    case "fae-sue": return ["fae", "sue"];
    case "fae-jordan": return ["fae", "jordan"];
    case "sue-jordan": return ["sue", "jordan"];
    case "clubhouse-trio": return ["fae", "sue", "jordan"];
    case "sanctuary-encore": return unlocked ? ["fae", "maddie", "milo"] : [];
  }
}

/** Maps a Valley Chronicle Town Quest ID to its watercolor quest-giver cast ID. */
export function chronicleQuestPortraitCast(questId: string): ExpressionCastId | null {
  if (questId === "star-chart") return "barnaby";
  return questId === "kite-chain" ? "rosie" : null;
}

/** Maps a New Discovery card kind to its mentor/companion portrait cast and expression. */
export function discoveryPortraitCast(
  kind: DiscoveryIconKind,
): { castIds: readonly ExpressionCastId[]; expression: PortraitExpression } {
  switch (kind) {
    case "lantern": return { castIds: ["jordan"], expression: "happy" };
    case "lasso": return { castIds: ["coach"], expression: "happy" };
    case "flute": return { castIds: ["fae"], expression: "happy" };
    case "charm-pins": return { castIds: ["fae", "maddie"], expression: "happy" };
    case "dual-combos": return { castIds: ["sue", "jordan"], expression: "happy" };
    case "clubhouse-garden": return { castIds: ["fae"], expression: "happy" };
    case "encore-shrine": return { castIds: ["fern"], expression: "happy" };
    case "skills": return { castIds: ["fae", "maddie"], expression: "happy" };
    case "valley-map": return { castIds: ["fae", "jordan"], expression: "happy" };
  }
}

function applyMedallionCrop(
  node: HTMLSpanElement, sheet: AtlasJson, file: string,
  castId: ExpressionCastId, expression: PortraitExpression,
): void {
  const frameName = `${castId}_${expression}`;
  if (sheet.frames[frameName] === undefined) return;
  const image = atlasImage(sheet, assetUrl(atlasImagePath(file, sheet)), frameName);
  applyAtlasCrop(node, { ...image, frame: cropPortraitFrame(image.frame, "bust") });
  setAttribute(node, "data-portrait-loaded", "true");
}

/** Creates a circular hand-inked watercolor bust portrait medallion (`aria-hidden`). */
export function createPortraitMedallion(
  castId: ExpressionCastId, expression: PortraitExpression, options?: PortraitMedallionOptions,
): HTMLSpanElement {
  const cls = options?.className ? `portrait-medallion ${options.className}` : "portrait-medallion";
  const node = element("span", cls);
  setAttribute(node, "aria-hidden", "true");
  setAttribute(node, "data-cast", castId);
  setAttribute(node, "data-expression", expression);
  if (options?.size !== undefined) node.style.setProperty("--medallion-size", `${options.size}px`);
  if (options?.accent !== undefined) node.style.setProperty("--medallion-accent", options.accent);
  const atlasFile = expressionAtlasForCast(castId);
  const cached = atlasCache.get(atlasFile);
  if (cached !== undefined) applyMedallionCrop(node, cached, atlasFile, castId, expression);
  else void loadPortraitAtlas(atlasFile).then((sheet) => {
    if (sheet !== null) applyMedallionCrop(node, sheet, atlasFile, castId, expression);
  });
  return node;
}

/** Creates an overlapping stack of circular hand-inked watercolor portrait medallions. */
export function createPortraitMedallionStack(
  castIds: readonly ExpressionCastId[], expression: PortraitExpression,
  options?: { size?: number; className?: string },
): HTMLSpanElement {
  const cls = options?.className
    ? `portrait-medallion-stack ${options.className}`
    : "portrait-medallion-stack";
  const stack = element("span", cls);
  setAttribute(stack, "aria-hidden", "true");
  for (const castId of castIds)
    stack.append(createPortraitMedallion(castId, expression, { size: options?.size }));
  return stack;
}

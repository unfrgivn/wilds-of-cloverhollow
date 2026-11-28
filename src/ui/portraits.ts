import type { World } from "../core";
import type { AtlasFrame } from "./atlas";
import {
  CHARACTER_MAP,
  CRITTER_KEYWORDS,
  CRITTER_PERSON_MAP,
  EXPRESSION_CAST_SPEAKERS,
  FAIRY_MAP,
  FAIRY_SPEAKERS,
  FAMILY_SPEAKERS,
  FRIEND_SPEAKERS,
  MYSTERY_SPEAKERS,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  SCHOOL_SPEAKERS,
  SIGN_SPEAKERS,
  TOWN_SPEAKERS,
  WAVE_D_EXPRESSION_CAST_IDS,
  type ExpressionCastId,
  type PortraitCropMode,
  type PortraitExpression,
  type PortraitSource,
  type SpeakerAccent,
} from "./portraits-data";

export {
  CORE_EXPRESSION_CAST_IDS,
  EXPRESSION_CAST_IDS,
  PORTRAIT_ATLASES,
  PORTRAIT_EXPRESSIONS,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  WAVE_D_EXPRESSION_CAST_IDS,
  type ExpressionCastId,
  type PortraitCropMode,
  type PortraitExpression,
  type PortraitSource,
  type SpeakerAccent,
} from "./portraits-data";

const WAVE_D_EXPRESSION_CAST_SET: ReadonlySet<string> = new Set(WAVE_D_EXPRESSION_CAST_IDS);

export function expressionAtlasForCast(castId: ExpressionCastId): string {
  return WAVE_D_EXPRESSION_CAST_SET.has(castId) ? PORTRAITS_CAST_ATLAS : PORTRAITS_ATLAS;
}

export function isExpressionPortraitAtlas(atlas: string): boolean {
  return atlas === PORTRAITS_ATLAS || atlas === PORTRAITS_CAST_ATLAS;
}

export function isPortraitExpression(value: string): value is PortraitExpression {
  return (
    value === "neutral" ||
    value === "happy" ||
    value === "worried" ||
    value === "determined" ||
    value === "surprised"
  );
}

/** Extracts an explicit `# expr: <expression>` Ink tag if present and valid. */
export function parseExpressionTag(tags: readonly string[]): PortraitExpression | null {
  for (let index = tags.length - 1; index >= 0; index -= 1) {
    const raw = tags[index];
    if (raw === undefined) continue;
    const match = /^expr:\s*([a-z-]+)$/i.exec(raw.trim());
    const candidate = match?.[1]?.toLowerCase();
    if (candidate !== undefined && isPortraitExpression(candidate)) {
      return candidate;
    }
  }
  return null;
}

/** Resolves the active portrait expression from Ink tags with a safe fallback. */
export function resolveExpressionTag(
  tags: readonly string[],
  fallback: PortraitExpression = "neutral",
): PortraitExpression {
  return parseExpressionTag(tags) ?? fallback;
}

/**
 * Resolves a speaker to their bespoke Art Wave A2 / D1 multi-expression watercolor
 * bust portrait, or returns `null` for cast members without an expression sheet.
 */
export function expressionPortraitSource(
  speaker: string | null,
  expression: PortraitExpression = "neutral",
): PortraitSource | null {
  if (speaker === null) return null;
  const key = speaker.trim().toLowerCase();
  const castId = EXPRESSION_CAST_SPEAKERS[key];
  if (castId === undefined) return null;
  return {
    atlas: expressionAtlasForCast(castId),
    frame: `${castId}_${expression}`,
    cropMode: "bust",
  };
}

function accentForKey(key: string): SpeakerAccent | null {
  if (key === "fae") return "fae";
  if (FAMILY_SPEAKERS.has(key)) return "family";
  if (FRIEND_SPEAKERS.has(key)) return "friend";
  if (SCHOOL_SPEAKERS.has(key)) return "school";
  if (TOWN_SPEAKERS.has(key)) return "town";
  if (FAIRY_SPEAKERS.has(key) || key.includes("fairy")) return "fairy";
  if (MYSTERY_SPEAKERS.has(key)) return "mystery";
  return null;
}

export function speakerAccent(speaker: string | null): SpeakerAccent {
  if (speaker === null) return "default";
  const key = speaker.trim().toLowerCase();
  if (key.length === 0 || SIGN_SPEAKERS.has(key)) return "default";
  const direct = accentForKey(key);
  if (direct !== null) return direct;
  if (key.startsWith("fizzy ")) {
    const unfizzed = key.slice(6).trim();
    if (unfizzed.length > 0) {
      const base = accentForKey(unfizzed);
      if (base !== null) return base;
    }
  }
  if (CRITTER_KEYWORDS.some((word) => key.includes(word))) return "critter";
  return "default";
}

function characterSource(
  world: World,
  id: string,
  frame: string,
  cropMode: PortraitCropMode,
): PortraitSource | null {
  const character = world.characters[id];
  if (character === undefined) return null;
  return { atlas: character.atlas, frame, cropMode };
}

function partySource(
  world: World,
  id: string,
  frame: string,
  cropMode: PortraitCropMode,
): PortraitSource | null {
  const member = world.party[id];
  if (member === undefined) return null;
  return { atlas: member.atlas, frame, cropMode };
}

function critterSource(world: World, id: string): PortraitSource | null {
  const critter = world.critters[id];
  if (critter === undefined) return null;
  return { atlas: critter.atlas, frame: "calm_idle_01", cropMode: "critter" };
}

export function speakerPortraitSource(
  world: World,
  speaker: string | null,
  expression?: PortraitExpression,
): PortraitSource | null {
  if (speaker === null) return null;
  const key = speaker.trim().toLowerCase();
  if (key.length === 0 || key === "mysterious voice" || key === "???" || SIGN_SPEAKERS.has(key)) {
    return null;
  }
  if (expression !== undefined) {
    const expressive = expressionPortraitSource(speaker, expression);
    if (expressive !== null) return expressive;
  }
  if (key === "fae") {
    return { atlas: "assets/characters/fae/fae.json", frame: "down_idle_01", cropMode: "kid" };
  }
  if (key === "dream memory shrine") {
    return {
      atlas: "assets/props/encore-shrine/encore-shrine.json",
      frame: "star-trophy",
      cropMode: "bust",
    };
  }
  if (key === "maddie") {
    return partySource(world, "maddie", "down_idle_01", "critter");
  }
  const mappedChar = CHARACTER_MAP[key];
  if (mappedChar !== undefined) {
    const [id, cropMode] = mappedChar;
    return (
      characterSource(world, id, "down_idle_01", cropMode) ??
      partySource(world, id, "down_idle_01", cropMode)
    );
  }
  const fairyId = FAIRY_MAP[key];
  if (fairyId !== undefined) {
    return characterSource(world, fairyId, "idle_down_01", "small");
  }
  const critterPersonId = CRITTER_PERSON_MAP[key];
  if (critterPersonId !== undefined) {
    return critterSource(world, critterPersonId);
  }
  for (const critter of Object.values(world.critters)) {
    if (
      critter.calmName.toLowerCase() === key ||
      critter.name.toLowerCase() === key ||
      critter.sticker.name.toLowerCase() === key
    ) {
      return { atlas: critter.atlas, frame: "calm_idle_01", cropMode: "critter" };
    }
  }
  return null;
}

function clampRect(
  frame: AtlasFrame,
  offsetX: number,
  offsetY: number,
  width: number,
  height: number,
): AtlasFrame {
  const w = Math.max(1, Math.min(frame.w, Math.round(width)));
  const h = Math.max(1, Math.min(frame.h, Math.round(height)));
  const x = Math.max(frame.x, Math.min(frame.x + frame.w - w, Math.round(frame.x + offsetX)));
  const y = Math.max(frame.y, Math.min(frame.y + frame.h - h, Math.round(frame.y + offsetY)));
  return { x, y, w, h };
}

export function cropPortraitFrame(frame: AtlasFrame, mode: PortraitCropMode): AtlasFrame {
  if (mode === "bust") {
    return clampRect(frame, frame.w * 0.06, frame.h * 0.04, frame.w * 0.88, frame.h * 0.88);
  }
  if (mode === "kid") {
    if (frame.w >= 440) {
      return clampRect(frame, frame.w * 0.31, frame.h * 0.33, frame.w * 0.38, frame.h * 0.38);
    }
    return clampRect(frame, frame.w * 0.29, frame.h * 0.21, frame.w * 0.42, frame.h * 0.42);
  }
  if (mode === "adult") {
    return clampRect(frame, frame.w * 0.3, frame.h * 0.2, frame.w * 0.4, frame.h * 0.4);
  }
  if (mode === "small") {
    return clampRect(frame, frame.w * 0.26, frame.h * 0.45, frame.w * 0.48, frame.h * 0.48);
  }
  if (frame.w <= 280) {
    return clampRect(frame, frame.w * 0.26, frame.h * 0.45, frame.w * 0.48, frame.h * 0.48);
  }
  return clampRect(frame, frame.w * 0.14, frame.h * 0.14, frame.w * 0.72, frame.h * 0.72);
}

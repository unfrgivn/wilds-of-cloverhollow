import type { World } from "../core";
import type { AtlasFrame } from "./atlas";

export type SpeakerAccent =
  | "fae"
  | "family"
  | "friend"
  | "town"
  | "school"
  | "fairy"
  | "critter"
  | "mystery"
  | "default";

export type PortraitExpression =
  | "neutral"
  | "happy"
  | "worried"
  | "determined"
  | "surprised";

export const PORTRAIT_EXPRESSIONS: readonly PortraitExpression[] = [
  "neutral",
  "happy",
  "worried",
  "determined",
  "surprised",
];

export const PORTRAITS_ATLAS = "assets/portraits/portraits.json";
export const PORTRAITS_CAST_ATLAS = "assets/portraits/portraits-cast.json";
export const PORTRAIT_ATLASES = [PORTRAITS_ATLAS, PORTRAITS_CAST_ATLAS] as const;

export const CORE_EXPRESSION_CAST_IDS = [
  "fae",
  "maddie",
  "sue",
  "jordan",
  "milo",
  "mom",
  "dad",
  "barnaby",
  "teacher",
  "nurse",
] as const;

export const WAVE_D_EXPRESSION_CAST_IDS = [
  "taco-chef",
  "principal",
  "arcade-keeper",
  "lodge-keeper",
  "lifeguard",
  "art-teacher",
  "coach",
  "buster",
  "fern",
  "rosie",
  "pippin",
  "penny",
] as const;

export const EXPRESSION_CAST_IDS = [
  ...CORE_EXPRESSION_CAST_IDS,
  ...WAVE_D_EXPRESSION_CAST_IDS,
] as const;

export type ExpressionCastId = (typeof EXPRESSION_CAST_IDS)[number];

const WAVE_D_EXPRESSION_CAST_SET: ReadonlySet<string> = new Set(WAVE_D_EXPRESSION_CAST_IDS);

export function expressionAtlasForCast(castId: ExpressionCastId): string {
  return WAVE_D_EXPRESSION_CAST_SET.has(castId) ? PORTRAITS_CAST_ATLAS : PORTRAITS_ATLAS;
}

export function isExpressionPortraitAtlas(atlas: string): boolean {
  return atlas === PORTRAITS_ATLAS || atlas === PORTRAITS_CAST_ATLAS;
}

export type PortraitCropMode = "kid" | "adult" | "small" | "critter" | "bust";

export type PortraitSource = {
  atlas: string;
  frame: string;
  cropMode: PortraitCropMode;
};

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

const EXPRESSION_CAST_SPEAKERS: Record<string, ExpressionCastId> = {
  fae: "fae",
  maddie: "maddie",
  sue: "sue",
  jordan: "jordan",
  milo: "milo",
  mom: "mom",
  dad: "dad",
  "grandpa barnaby": "barnaby",
  barnaby: "barnaby",
  "ms. maple": "teacher",
  "ms. clover": "teacher",
  teacher: "teacher",
  "nurse holly": "nurse",
  "nurse clover": "nurse",
  nurse: "nurse",
  holly: "nurse",
  "chef mateo": "taco-chef",
  "fizzy chef mateo": "taco-chef",
  "taco chef": "taco-chef",
  "mr. bell": "principal",
  "fizzy mr. bell": "principal",
  principal: "principal",
  "mr. pip": "arcade-keeper",
  "fizzy mr. pip": "arcade-keeper",
  "arcade keeper": "arcade-keeper",
  "mrs. flurry": "lodge-keeper",
  "fizzy mrs. flurry": "lodge-keeper",
  "lodge keeper": "lodge-keeper",
  "ms. coral": "lifeguard",
  "fizzy ms. coral": "lifeguard",
  lifeguard: "lifeguard",
  "ms. rowan": "art-teacher",
  "fizzy ms. rowan": "art-teacher",
  "art teacher": "art-teacher",
  "coach ash": "coach",
  coach: "coach",
  buster: "buster",
  "ranger fern": "fern",
  fern: "fern",
  rosie: "rosie",
  "grocer pippin": "pippin",
  grocer: "pippin",
  pippin: "pippin",
  "scooper penny": "penny",
  scoops: "penny",
  penny: "penny",
};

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

const FAMILY_SPEAKERS = new Set(["mom", "dad", "oliver", "maddie"]);
const FRIEND_SPEAKERS = new Set([
  "sue",
  "jordan",
  "milo",
  "rosie",
  "toby",
  "sammy",
  "pippa",
  "leo",
  "maya",
  "nora",
  "sunny",
  "wren",
  "tuck",
  "kai",
  "poppy",
  "gemma",
  "theo",
  "danny",
  "pond pup",
  "acorn squirrel",
  "ribbon bunny",
]);
const SCHOOL_SPEAKERS = new Set([
  "ms. clover",
  "ms. maple",
  "teacher",
  "nurse holly",
  "nurse clover",
  "nurse",
  "holly",
  "coach ash",
  "coach",
  "ms. reed",
  "ms. willow",
  "music teacher",
  "ms. rowan",
  "art teacher",
  "mr. bell",
  "principal",
  "custodian bert",
  "bert",
]);
const TOWN_SPEAKERS = new Set([
  "chef bea",
  "chef mateo",
  "fizzy chef mateo",
  "grandpa barnaby",
  "barnaby",
  "bree",
  "ranger fern",
  "fern",
  "ms. coral",
  "lifeguard",
  "mrs. flurry",
  "lodge keeper",
  "mr. pip",
  "arcade keeper",
  "baker",
  "grocer",
  "grocer pippin",
  "pippin",
  "scoops",
  "scooper penny",
  "penny",
  "cocoa seller",
  "buster",
  "bay keeper",
  "pass keeper",
  "flora",
  "captain sal",
  "sal",
  "hiker lark",
  "lark",
  "mina",
  "otis",
  "professor pebble",
  "pebble",
  "ranger moss",
  "moss",
  "mailman gus",
  "gus",
  "grandma hazel",
  "hazel",
  "bram",
  "star-watcher sage",
  "sage",
  "clara",
  "bramble",
  "mrs. marigold",
  "marigold",
]);
const FAIRY_SPEAKERS = new Set([
  "lavender", "mint", "sky", "peach", "dream memory shrine",
]);
const MYSTERY_SPEAKERS = new Set([
  "hooded kid",
  "fizzy kid",
  "purple hood",
  "kid in purple",
  "mysterious voice",
  "???",
]);
const SIGN_SPEAKERS = new Set([
  "sign",
  "notice board",
  "chalkboard",
  "sanctuary board",
  "flyer",
  "glow note",
  "trail note",
]);
const CRITTER_KEYWORDS = [
  "frog",
  "pup",
  "cat",
  "bird",
  "squirrel",
  "hamster",
  "gull",
  "raccoon",
  "owl",
  "bunny",
  "lamb",
  "hedgehog",
  "crab",
  "penguin",
  "bat",
  "mole",
] as const;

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

const CHARACTER_MAP: Record<string, readonly [string, PortraitCropMode]> = {
  mom: ["mom", "adult"],
  dad: ["dad", "adult"],
  oliver: ["oliver", "small"],
  sue: ["sue", "kid"],
  jordan: ["jordan", "kid"],
  milo: ["milo", "kid"],
  rosie: ["rosie", "kid"],
  toby: ["toby", "kid"],
  "hooded kid": ["hooded-kid", "kid"],
  "purple hood": ["hooded-kid", "kid"],
  "kid in purple": ["hooded-kid", "kid"],
  "chef bea": ["chef", "adult"],
  baker: ["chef", "adult"],
  "grandpa barnaby": ["barnaby", "adult"],
  barnaby: ["barnaby", "adult"],
  bree: ["bree", "adult"],
  "ranger fern": ["fern", "adult"],
  fern: ["fern", "adult"],
  buster: ["buster", "adult"],
  "bay keeper": ["bay-keeper", "adult"],
  "pass keeper": ["pass-keeper", "adult"],
  "cocoa seller": ["pass-keeper", "adult"],
  "grocer pippin": ["pippin", "adult"],
  grocer: ["pippin", "adult"],
  pippin: ["pippin", "adult"],
  "scooper penny": ["penny", "adult"],
  scoops: ["penny", "adult"],
  penny: ["penny", "adult"],
  "ms. clover": ["teacher", "adult"],
  "ms. maple": ["teacher", "adult"],
  teacher: ["teacher", "adult"],
  "nurse holly": ["nurse", "adult"],
  "nurse clover": ["nurse", "adult"],
  nurse: ["nurse", "adult"],
  holly: ["nurse", "adult"],
  "coach ash": ["coach", "adult"],
  coach: ["coach", "adult"],
  "ms. reed": ["music-teacher", "adult"],
  "ms. willow": ["music-teacher", "adult"],
  "music teacher": ["music-teacher", "adult"],
  flora: ["flora", "adult"],
  "captain sal": ["sal", "adult"],
  sal: ["sal", "adult"],
  "hiker lark": ["lark", "adult"],
  lark: ["lark", "adult"],
  mina: ["mina", "adult"],
  otis: ["otis", "adult"],
  "professor pebble": ["pebble", "adult"],
  pebble: ["pebble", "adult"],
  "ranger moss": ["moss", "adult"],
  moss: ["moss", "adult"],
  sammy: ["sammy", "kid"],
  pippa: ["pippa", "kid"],
  leo: ["leo", "kid"],
  maya: ["maya", "kid"],
  nora: ["nora", "kid"],
  sunny: ["sunny", "kid"],
  "mailman gus": ["gus", "adult"],
  gus: ["gus", "adult"],
  "grandma hazel": ["hazel", "adult"],
  hazel: ["hazel", "adult"],
  bram: ["bram", "adult"],
  wren: ["wren", "kid"],
  tuck: ["tuck", "kid"],
  kai: ["kai", "kid"],
  "star-watcher sage": ["sage", "adult"],
  sage: ["sage", "adult"],
  clara: ["clara", "adult"],
  bramble: ["bramble", "adult"],
  "custodian bert": ["bert", "adult"],
  bert: ["bert", "adult"],
  poppy: ["poppy", "kid"],
  gemma: ["gemma", "kid"],
  theo: ["theo", "kid"],
  "mrs. marigold": ["marigold", "adult"],
  marigold: ["marigold", "adult"],
  danny: ["danny", "kid"],
};

const FAIRY_MAP: Record<string, string> = {
  lavender: "fairy-lavender",
  "lavender fairy": "fairy-lavender",
  mint: "fairy-mint",
  "mint fairy": "fairy-mint",
  sky: "fairy-sky",
  "sky fairy": "fairy-sky",
  peach: "fairy-peach",
  "peach fairy": "fairy-peach",
};

const CRITTER_PERSON_MAP: Record<string, string> = {
  "ms. rowan": "art-teacher",
  "art teacher": "art-teacher",
  "mr. bell": "principal",
  principal: "principal",
  "ms. coral": "lifeguard",
  lifeguard: "lifeguard",
  "mrs. flurry": "lodge-keeper",
  "lodge keeper": "lodge-keeper",
  "mr. pip": "arcade-keeper",
  "arcade keeper": "arcade-keeper",
  "chef mateo": "taco-chef",
  "fizzy chef mateo": "taco-chef",
};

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

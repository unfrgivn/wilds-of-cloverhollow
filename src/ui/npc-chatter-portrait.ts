import "./npc-chatter-portrait.css";
import type { NpcChatterTone } from "../core/types";
import { element } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import {
  EXPRESSION_CAST_SPEAKERS,
  type ExpressionCastId,
  type PortraitExpression,
} from "./portraits-data";

const NPC_ID_CAST: Readonly<Record<string, ExpressionCastId>> = {
  fae: "fae", maddie: "maddie", sue: "sue", jordan: "jordan",
  milo: "milo", "milo-hoodie": "milo", mom: "mom", dad: "dad",
  barnaby: "barnaby", teacher: "teacher", maple: "teacher",
  nurse: "nurse", holly: "nurse",
  "taco-chef": "taco-chef", mateo: "taco-chef",
  principal: "principal", bell: "principal",
  "arcade-keeper": "arcade-keeper", pip: "arcade-keeper",
  "lodge-keeper": "lodge-keeper", flurry: "lodge-keeper",
  lifeguard: "lifeguard", coral: "lifeguard",
  "art-teacher": "art-teacher", rowan: "art-teacher",
  coach: "coach", ash: "coach", buster: "buster",
  fern: "fern", rosie: "rosie", pippin: "pippin", penny: "penny",
};

const EXTRA_SPEAKER_CAST: Readonly<Record<string, ExpressionCastId>> = {
  "principal mr. bell": "principal",
  "principal bell": "principal",
};

const MASKED_NPC_IDS: ReadonlySet<string> = new Set([
  "hooded-kid", "hooded_kid", "purple-hood", "mystery-hood", "stranger", "fizzy-kid",
]);

const MASKED_SPEAKERS: ReadonlySet<string> = new Set([
  "???", "stranger", "hooded kid", "purple hood", "kid in purple", "fizzy kid", "mysterious voice",
]);

/** Maps a living-world ambient NPC chatter tone to its reactive watercolor bust expression. */
export function npcChatterExpression(tone: NpcChatterTone): PortraitExpression {
  switch (tone) {
    case "worry": return "worried";
    case "lantern": return "surprised";
    case "warm":
    case "music":
    case "banter": return "happy";
    case "normal": return "neutral";
  }
}

/**
 * Resolves a portrait-backed NPC or speaker name to its `ExpressionCastId`, returning `null`
 * for non-portrait townsfolk and strictly preserving `spec.md` §1.2 pre-reveal Milo secrecy.
 */
export function npcChatterPortraitCast(
  npcId: string,
  speakerName: string,
): ExpressionCastId | null {
  const idKey = npcId.trim().toLowerCase();
  const speakerKey = speakerName.trim().toLowerCase();
  if (MASKED_NPC_IDS.has(idKey) || MASKED_SPEAKERS.has(speakerKey)) return null;
  const fromId = NPC_ID_CAST[idKey];
  if (fromId !== undefined) return fromId;
  const fromSpeaker = EXPRESSION_CAST_SPEAKERS[speakerKey] ?? EXTRA_SPEAKER_CAST[speakerKey];
  if (fromSpeaker !== undefined) return fromSpeaker;
  if (speakerKey.includes("milo")) return "milo";
  return null;
}

export type ChatterPortraitSlot = {
  root: HTMLSpanElement;
  sync: (npcId: string, speakerName: string, tone: NpcChatterTone) => boolean;
};

/** Creates a 0-churn cached circular watercolor portrait slot for `.npc-chatter-header`. */
export function createChatterPortraitSlot(): ChatterPortraitSlot {
  const root = element("span", "npc-chatter-portrait");
  root.setAttribute("aria-hidden", "true");
  root.hidden = true;
  let lastKey = "";
  let preloaded = false;
  const sync = (npcId: string, speakerName: string, tone: NpcChatterTone): boolean => {
    const castId = npcChatterPortraitCast(npcId, speakerName);
    if (castId === null) {
      if (lastKey !== "") { lastKey = ""; root.replaceChildren(); }
      root.hidden = true;
      return false;
    }
    const expr = npcChatterExpression(tone);
    const key = `${castId}|${expr}`;
    if (key !== lastKey) {
      lastKey = key;
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      root.replaceChildren(
        createPortraitMedallion(castId, expr, { size: 22, className: "npc-chatter-medallion" }),
      );
    }
    root.hidden = false;
    return true;
  };
  return { root, sync };
}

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
  "fae", "maddie", "sue", "jordan", "milo", "mom", "dad", "barnaby", "teacher", "nurse",
] as const;

export const WAVE_D_EXPRESSION_CAST_IDS = [
  "taco-chef", "principal", "arcade-keeper", "lodge-keeper", "lifeguard", "art-teacher",
  "coach", "buster", "fern", "rosie", "pippin", "penny",
] as const;

export const EXPRESSION_CAST_IDS = [
  ...CORE_EXPRESSION_CAST_IDS,
  ...WAVE_D_EXPRESSION_CAST_IDS,
] as const;

export type ExpressionCastId = (typeof EXPRESSION_CAST_IDS)[number];

export type PortraitCropMode = "kid" | "adult" | "small" | "critter" | "bust";

export type PortraitSource = {
  atlas: string;
  frame: string;
  cropMode: PortraitCropMode;
};

export const EXPRESSION_CAST_SPEAKERS: Record<string, ExpressionCastId> = {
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

export const FAMILY_SPEAKERS = new Set(["mom", "dad", "oliver", "maddie"]);

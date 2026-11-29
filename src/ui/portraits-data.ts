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

export const FRIEND_SPEAKERS = new Set([
  "sue", "jordan", "milo", "rosie", "toby", "sammy", "pippa", "leo", "maya", "nora", "sunny",
  "wren", "tuck", "kai", "poppy", "gemma", "theo", "danny", "pond pup", "acorn squirrel",
  "ribbon bunny",
]);

export const SCHOOL_SPEAKERS = new Set([
  "ms. clover", "ms. maple", "teacher", "nurse holly", "nurse clover", "nurse", "holly",
  "coach ash", "coach", "ms. reed", "ms. willow", "music teacher", "ms. rowan", "art teacher",
  "mr. bell", "principal", "custodian bert", "bert", "caretaker bramble",
  "fizzy caretaker bramble",
]);

export const TOWN_SPEAKERS = new Set([
  "chef bea", "chef mateo", "fizzy chef mateo", "grandpa barnaby", "barnaby", "bree",
  "ranger fern", "fern", "ms. coral", "lifeguard", "mrs. flurry", "lodge keeper", "mr. pip",
  "arcade keeper", "baker", "grocer", "grocer pippin", "pippin", "scoops", "scooper penny",
  "penny", "cocoa seller", "buster", "bay keeper", "pass keeper", "flora", "captain sal", "sal",
  "hiker lark", "lark", "mina", "otis", "professor pebble", "pebble", "ranger moss", "moss",
  "mailman gus", "gus", "grandma hazel", "hazel", "bram", "star-watcher sage", "sage", "clara",
  "bramble", "mrs. marigold", "marigold", "millkeeper bram", "fizzy millkeeper bram",
  "captain holt", "fizzy captain holt", "captain anchor", "fizzy captain anchor",
  "sculptor marina", "fizzy sculptor marina",
]);

export const FAIRY_SPEAKERS = new Set([
  "lavender", "mint", "sky", "peach", "dream memory shrine",
]);

export const MYSTERY_SPEAKERS = new Set([
  "hooded kid", "fizzy kid", "purple hood", "kid in purple", "mysterious voice", "???",
]);

export const SIGN_SPEAKERS = new Set([
  "sign", "notice board", "chalkboard", "sanctuary board", "flyer", "glow note", "trail note",
]);

export const CRITTER_KEYWORDS = [
  "frog", "pup", "cat", "bird", "squirrel", "hamster", "gull", "raccoon",
  "owl", "bunny", "lamb", "hedgehog", "crab", "penguin", "bat", "mole", "fox", "badger", "stag",
  "moth", "otter", "pelican",
] as const;

export const CHARACTER_MAP: Record<string, readonly [string, PortraitCropMode]> = {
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

export const FAIRY_MAP: Record<string, string> = {
  lavender: "fairy-lavender",
  "lavender fairy": "fairy-lavender",
  mint: "fairy-mint",
  "mint fairy": "fairy-mint",
  sky: "fairy-sky",
  "sky fairy": "fairy-sky",
  peach: "fairy-peach",
  "peach fairy": "fairy-peach",
};

export const CRITTER_PERSON_MAP: Record<string, string> = {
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
  "captain holt": "ski-captain",
  "fizzy captain holt": "ski-captain",
  "captain anchor": "harbor-master",
  "fizzy captain anchor": "harbor-master",
  "sculptor marina": "glass-sculptor",
  "fizzy sculptor marina": "glass-sculptor",
};

import type { PortraitCropMode } from "./portraits-catalog";
export {
  CORE_EXPRESSION_CAST_IDS, EXPRESSION_CAST_IDS, EXPRESSION_CAST_SPEAKERS, FAMILY_SPEAKERS,
  PORTRAIT_ATLASES, PORTRAIT_EXPRESSIONS, PORTRAITS_ATLAS, PORTRAITS_CAST_ATLAS,
  WAVE_D_EXPRESSION_CAST_IDS, type ExpressionCastId, type PortraitCropMode,
  type PortraitExpression, type PortraitSource, type SpeakerAccent,
} from "./portraits-catalog";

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

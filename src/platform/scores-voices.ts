import type { VoiceProfile } from "./voices";

export const NARRATION_VOICE: VoiceProfile = {
  wave: "sine",
  notes: [330, 349, 392],
  duration: 0.036,
  gain: 0.028,
};

export const FALLBACK_VOICE: VoiceProfile = {
  wave: "triangle",
  notes: [349, 392, 440, 392],
  duration: 0.048,
  gain: 0.048,
};

export const FAIRY_VOICE: VoiceProfile = {
  wave: "sine",
  notes: [784, 988, 1175, 1319],
  duration: 0.054,
  gain: 0.044,
  harmonic: 2,
};

export const MYSTERY_VOICE: VoiceProfile = {
  wave: "sine",
  notes: [294, 311, 349],
  duration: 0.056,
  gain: 0.048,
  glide: 0.94,
};

export const BIRD_CRITTER_VOICE: VoiceProfile = {
  wave: "sine",
  notes: [659, 784, 880, 988],
  duration: 0.042,
  gain: 0.046,
  glide: 1.1,
};

export const BOOPY_CRITTER_VOICE: VoiceProfile = {
  wave: "triangle",
  notes: [294, 330, 392, 440],
  duration: 0.048,
  gain: 0.052,
  glide: 1.06,
};

export const BOUNCY_CRITTER_VOICE: VoiceProfile = {
  wave: "triangle",
  notes: [494, 554, 587, 659],
  duration: 0.044,
  gain: 0.05,
  glide: 1.08,
};

export const EXTENDED_NAMED_VOICES: Readonly<Record<string, VoiceProfile>> = {
  sammy: {
    wave: "triangle", notes: [440, 523, 587, 659], duration: 0.042, gain: 0.052, glide: 1.05,
  },
  pippa: { wave: "sine", notes: [523, 587, 659, 740], duration: 0.043, gain: 0.05, glide: 1.06 },
  leo: { wave: "triangle", notes: [392, 440, 494, 523], duration: 0.046, gain: 0.05 },
  maya: { wave: "sine", notes: [466, 523, 587, 659], duration: 0.044, gain: 0.05 },
  nora: { wave: "sine", notes: [494, 554, 659, 698], duration: 0.043, gain: 0.049, glide: 1.04 },
  sunny: {
    wave: "triangle", notes: [440, 494, 554, 587], duration: 0.046, gain: 0.05, harmonic: 1.5,
  },
  "mailman gus": { wave: "triangle", notes: [208, 247, 294, 262], duration: 0.055, gain: 0.054 },
  "grandma hazel": { wave: "sine", notes: [330, 370, 415, 392], duration: 0.054, gain: 0.051 },
  bram: {
    wave: "triangle", notes: [294, 349, 440, 392], duration: 0.049, gain: 0.052, harmonic: 1.5,
  },
  wren: { wave: "sine", notes: [523, 587, 698, 659], duration: 0.044, gain: 0.049 },
  tuck: {
    wave: "triangle", notes: [466, 554, 622, 698], duration: 0.042, gain: 0.051, glide: 1.07,
  },
  kai: { wave: "triangle", notes: [415, 494, 554, 523], duration: 0.045, gain: 0.05, glide: 1.03 },
  "star-watcher sage": {
    wave: "sine", notes: [311, 370, 440, 466], duration: 0.056, gain: 0.05, harmonic: 1.5,
  },
  clara: { wave: "sine", notes: [349, 415, 466, 440], duration: 0.052, gain: 0.051 },
  bramble: { wave: "triangle", notes: [277, 330, 392, 349], duration: 0.047, gain: 0.053 },
  "custodian bert": { wave: "triangle", notes: [175, 208, 233, 220], duration: 0.059, gain: 0.055 },
  poppy: {
    wave: "triangle", notes: [494, 587, 659, 740], duration: 0.041, gain: 0.051, glide: 1.06,
  },
  gemma: { wave: "sine", notes: [554, 622, 698, 784], duration: 0.043, gain: 0.05 },
  theo: { wave: "triangle", notes: [370, 440, 494, 466], duration: 0.047, gain: 0.049 },
  "mrs. marigold": { wave: "sine", notes: [349, 392, 440, 415], duration: 0.052, gain: 0.052 },
  danny: {
    wave: "triangle", notes: [466, 523, 587, 659], duration: 0.043, gain: 0.05, glide: 1.06,
  },
  "captain anchor": { wave: "triangle", notes: [196, 233, 262, 220], duration: 0.056, gain: 0.056 },
  "sculptor marina": {
    wave: "sine", notes: [415, 494, 587, 523], duration: 0.048, gain: 0.05, harmonic: 1.5,
  },
};

export const VOICE_ALIASES: Readonly<Record<string, string>> = {
  barnaby: "grandpa barnaby",
  principal: "mr. bell",
  coach: "coach ash",
  "lodge keeper": "mrs. flurry",
  "ms. maple": "ms. clover",
  teacher: "ms. clover",
  holly: "nurse holly",
  "nurse clover": "nurse holly",
  nurse: "nurse holly",
  "art teacher": "ms. rowan",
  "ms. willow": "ms. reed",
  "music teacher": "ms. reed",
  lifeguard: "ms. coral",
  fern: "ranger fern",
  "arcade keeper": "mr. pip",
  pippin: "grocer pippin",
  penny: "scooper penny",
  sal: "captain sal",
  lark: "hiker lark",
  pebble: "professor pebble",
  moss: "ranger moss",
  gus: "mailman gus",
  hazel: "grandma hazel",
  sage: "star-watcher sage",
  bert: "custodian bert",
  marigold: "mrs. marigold",
  "ski captain": "captain holt",
};

export const BIRD_KEYWORDS = ["bird", "gull", "owl", "penguin", "bat", "moth", "pelican"] as const;
export const BOOPY_KEYWORDS = ["frog", "mole", "raccoon", "crab", "badger", "stag"] as const;
export const BOUNCY_KEYWORDS = [
  "pup", "cat", "squirrel", "hamster", "bunny", "lamb", "hedgehog", "fox", "otter",
] as const;

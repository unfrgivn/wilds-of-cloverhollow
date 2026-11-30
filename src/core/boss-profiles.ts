import {
  EXPANSION_BOSS_PHASE2_PROFILES, type BossPhase2Profile,
} from "./boss-profiles-expansion";

export type { BossPhase2Profile };

const GYM_PUP_PROFILE: BossPhase2Profile = {
  id: "gym-pup", bossName: "Coach Ash's Gym Pup", phaseTitle: "Championship Rally!",
  signatureLine: "Whistle blows! Gym Pup picks up the stadium tempo!",
  moodTint: 0x3b8a6b, waveATint: 0x5ab88d, waveBTint: 0xf4c95d, spotlightTint: 0xffe49c,
  accentHex: "#3b8a6b", rhythmLabel: "Fastball Flurry",
  signatureCheck: {
    kind: "catch", travelTicks: 38, arrivals: [44, 66, 88, 110, 132],
    toys: ["tennis-ball-01", "tennis-ball-02"],
  },
};

export const BOSS_PHASE2_PROFILES: Readonly<Record<string, BossPhase2Profile>> = {
  gull: {
    id: "gull",
    bossName: "Grumpy Gull",
    phaseTitle: "Gale-Force Encore!",
    signatureLine: "The sea breeze kicks up! Grumpy Gull swoops off with a shiny picnic snack!",
    moodTint: 0x4b749f,
    waveATint: 0x73a3cc,
    waveBTint: 0xf2c864,
    spotlightTint: 0xfff0be,
    accentHex: "#4b749f",
    rhythmLabel: "Picnic Snag Lasso",
    signatureCheck: {
      kind: "spin-snag",
      spinsNeeded: 6,
      spinTicks: 144,
      snagTicks: 76,
      targetTick: 48,
      greatWindow: 6,
      goodWindow: 13,
    },
  },
  "arcade-keeper": {
    id: "arcade-keeper",
    bossName: "Mr. Pip",
    phaseTitle: "Jackpot Fever!",
    signatureLine: "Bonus round! Mr. Pip's ticket slots light up in neon gold!",
    moodTint: 0x9b3b8c,
    waveATint: 0xd95fb8,
    waveBTint: 0xffcf56,
    spotlightTint: 0xffe394,
    accentHex: "#b8459e",
    rhythmLabel: "Whack-a-Ticket Rush",
    signatureCheck: { kind: "whack", pops: 5, stayTicks: 26, gapTicks: 8 },
  },
  "gym-pup": GYM_PUP_PROFILE,
  coach: GYM_PUP_PROFILE,
  "art-teacher": {
    id: "art-teacher",
    bossName: "Ms. Rowan",
    phaseTitle: "Masterpiece Swirl!",
    signatureLine: "Ms. Rowan dips her brush in bright marigold! Paint dries fast!",
    moodTint: 0x6d4ea3,
    waveATint: 0x9c79d4,
    waveBTint: 0xf6b74c,
    spotlightTint: 0xffe5b4,
    accentHex: "#6d4ea3",
    rhythmLabel: "Quick-Dry Brushstroke",
    signatureCheck: {
      kind: "trace",
      dryTicks: 152,
      brushSpeed: 22,
      reachRadius: 105,
      paths: [
        {
          id: "marigold-star",
          points: [
            { x: 500, y: 260 }, { x: 605, y: 600 }, { x: 325, y: 395 },
            { x: 675, y: 395 }, { x: 395, y: 600 }, { x: 500, y: 260 },
          ],
        },
        {
          id: "palette-swirl",
          points: [
            { x: 500, y: 500 }, { x: 500, y: 220 }, { x: 780, y: 350 },
            { x: 710, y: 690 }, { x: 330, y: 780 }, { x: 200, y: 420 },
          ],
        },
      ],
    },
  },
  "lodge-keeper": {
    id: "lodge-keeper",
    bossName: "Mrs. Flurry",
    phaseTitle: "Blizzard Cocoa Rush!",
    signatureLine: "Mrs. Flurry swirls a snowy flurry straight from the pass!",
    moodTint: 0x3b7c99,
    waveATint: 0x74b5d1,
    waveBTint: 0xe6a76c,
    spotlightTint: 0xe3f4ff,
    accentHex: "#3b7c99",
    rhythmLabel: "Blizzard Swirl Flurry",
    signatureCheck: {
      kind: "lean", puffTicks: 40, starts: [36, 94, 148], forces: [2, 3], steer: 5, spring: 3,
    },
  },
  lifeguard: {
    id: "lifeguard",
    bossName: "Ms. Coral",
    phaseTitle: "High-Tide Whistle!",
    signatureLine: "Ms. Coral blows her seashell whistle! Beach balls volley fast!",
    moodTint: 0xc95a6d,
    waveATint: 0xef8394,
    waveBTint: 0x56b9c2,
    spotlightTint: 0xffd7cf,
    accentHex: "#c95a6d",
    rhythmLabel: "High-Tide Surf Volley",
    signatureCheck: {
      kind: "catch", travelTicks: 36, arrivals: [42, 64, 86, 108, 130],
      toys: ["beach-ball-01", "beach-ball-02", "beach-ball-03"],
    },
  },
  principal: {
    id: "principal",
    bossName: "Mr. Bell",
    phaseTitle: "Pop-Quiz Overtime!",
    signatureLine:
      "The hall bell chimes! Mr. Bell's hall passes whirl skyward, spin and snag them!",
    moodTint: 0x3f5485,
    waveATint: 0x6882b8,
    waveBTint: 0xe8b954,
    spotlightTint: 0xfff1c4,
    accentHex: "#3f5485",
    rhythmLabel: "Hall-Pass Lasso Snag",
    signatureCheck: {
      kind: "spin-snag", spinsNeeded: 7, spinTicks: 148, snagTicks: 76,
      targetTick: 48, greatWindow: 6, goodWindow: 12,
    },
  },
  "taco-chef": {
    id: "taco-chef",
    bossName: "Chef Mateo",
    phaseTitle: "Sizzling Fiesta!",
    signatureLine: "Order up! Chef Mateo shuffles three sizzling taco cloches in double time!",
    moodTint: 0xc84b3e,
    waveATint: 0xeb785d,
    waveBTint: 0x97c74a,
    spotlightTint: 0xffe0a8,
    accentHex: "#c84b3e",
    rhythmLabel: "Cloche Shell Shuffle",
    signatureCheck: {
      kind: "which-one", showTicks: 30, shuffles: 4, swapTicks: 18, pickTicks: 120,
    },
  },
  "hooded-kid": {
    id: "hooded-kid",
    bossName: "The Hooded Kid",
    phaseTitle: "Swirling Sketchstorm!",
    signatureLine: "Purple scribbles spiral skyward in a dazzling sketchbook storm!",
    moodTint: 0x5c3c8c,
    waveATint: 0x9663cc,
    waveBTint: 0xe267a5,
    spotlightTint: 0xe8c7ff,
    accentHex: "#6f44a8",
    rhythmLabel: "Chaos Sketch Rush",
    signatureCheck: {
      kind: "trace",
      dryTicks: 156,
      brushSpeed: 22,
      reachRadius: 105,
      paths: [
        {
          id: "sketchstorm-star",
          points: [
            { x: 500, y: 240 }, { x: 615, y: 610 }, { x: 315, y: 385 },
            { x: 685, y: 385 }, { x: 385, y: 610 }, { x: 500, y: 240 },
          ],
        },
        {
          id: "sketchstorm-spiral",
          points: [
            { x: 500, y: 180 }, { x: 790, y: 480 }, { x: 500, y: 780 },
            { x: 240, y: 500 }, { x: 500, y: 310 }, { x: 670, y: 490 },
          ],
        },
      ],
    },
  },
  ...EXPANSION_BOSS_PHASE2_PROFILES,
};

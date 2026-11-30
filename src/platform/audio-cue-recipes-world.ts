import type { AudioRecipe } from "./audio-recipes";

export type WorldSoundCue =
  | "door" | "area-arrive" | "coin" | "item" | "sticker" | "lantern-on" | "lantern-off"
  | "claw-move" | "claw-drop" | "claw-grab" | "claw-miss" | "prize-won"
  | "skee-aim" | "skee-roll" | "skee-score" | "skee-hundred"
  | "mole-pop" | "mole-boop" | "mole-whiff"
  | "comet-move" | "comet-star" | "comet-bump"
  | "cook-start" | "cook-frozen" | "cook-ding"
  | "fish-cast" | "fish-nibble" | "fish-bite" | "fish-reel" | "fish-catch"
  | "taco-top" | "taco-oops" | "taco-order" | "tickets-won";

/** Synthesized Web Audio cue recipes for overworld exploration, rewards, and minigames. */
export const worldCueRecipes: Record<WorldSoundCue, AudioRecipe> = {
  door: [
    { wave: "triangle", frequency: 440, endFrequency: 240, offset: 0, duration: 0.2, gain: 0.095 },
    { wave: "sine", frequency: 220, offset: 0.04, duration: 0.16, gain: 0.04 },
    { wave: "noise", lowpass: 950, offset: 0.03, duration: 0.14, gain: 0.018 },
  ],
  "area-arrive": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.12, gain: 0.085 },
    { wave: "triangle", frequency: 659, offset: 0.09, duration: 0.15, gain: 0.09 },
    { wave: "sine", frequency: 1047, offset: 0.15, duration: 0.18, gain: 0.045 },
  ],
  coin: [
    { wave: "triangle", frequency: 988, offset: 0, duration: 0.07, gain: 0.075 },
    { wave: "sine", frequency: 1319, offset: 0.065, duration: 0.14, gain: 0.085 },
    { wave: "sine", frequency: 2637, offset: 0.065, duration: 0.09, gain: 0.025 },
  ],
  item: [
    { wave: "triangle", frequency: 622, offset: 0, duration: 0.1, gain: 0.08 },
    { wave: "triangle", frequency: 784, offset: 0.08, duration: 0.14, gain: 0.09 },
    { wave: "sine", frequency: 1175, offset: 0.14, duration: 0.15, gain: 0.045 },
  ],
  sticker: [
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.11, gain: 0.09, attack: 0.004 },
    { wave: "triangle", frequency: 659.25, offset: 0.06, duration: 0.11, gain: 0.09,
      attack: 0.004 },
    { wave: "triangle", frequency: 783.99, offset: 0.12, duration: 0.12, gain: 0.095,
      attack: 0.004 },
    { wave: "sine", frequency: 987.77, offset: 0.18, duration: 0.13, gain: 0.09, attack: 0.004 },
    { wave: "sine", frequency: 1046.5, offset: 0.24, duration: 0.24, gain: 0.1, attack: 0.004 },
    { wave: "sine", frequency: 2093, offset: 0.26, duration: 0.2, gain: 0.032, attack: 0.004 },
  ],
  "lantern-on": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.1, gain: 0.07 },
    { wave: "sine", frequency: 784, offset: 0.09, duration: 0.2, gain: 0.08 },
  ],
  "lantern-off": [
    { wave: "sine", frequency: 784, offset: 0, duration: 0.1, gain: 0.065 },
    { wave: "triangle", frequency: 392, offset: 0.09, duration: 0.18, gain: 0.07 },
  ],
  "claw-move": [{ wave: "triangle", frequency: 220, offset: 0, duration: 0.08, gain: 0.05 }],
  "claw-drop": [
    { wave: "triangle", frequency: 180, endFrequency: 110, offset: 0, duration: 0.16, gain: 0.06 },
  ],
  "claw-grab": [{ wave: "triangle", frequency: 660, offset: 0, duration: 0.1, gain: 0.07 }],
  "claw-miss": [
    { wave: "triangle", frequency: 220, endFrequency: 180, offset: 0, duration: 0.12, gain: 0.05 },
  ],
  "prize-won": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.1, gain: 0.08 },
    { wave: "triangle", frequency: 784, offset: 0.09, duration: 0.14, gain: 0.09 },
    { wave: "sine", frequency: 1047, offset: 0.18, duration: 0.2, gain: 0.065 },
  ],
  "skee-aim": [{ wave: "triangle", frequency: 330, offset: 0, duration: 0.06, gain: 0.05 }],
  "skee-roll": [
    { wave: "triangle", frequency: 150, endFrequency: 95, offset: 0, duration: 0.4, gain: 0.05 },
  ],
  "skee-score": [
    { wave: "triangle", frequency: 440, offset: 0, duration: 0.08, gain: 0.06 },
    { wave: "triangle", frequency: 660, offset: 0.08, duration: 0.12, gain: 0.07 },
  ],
  "skee-hundred": [
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.09, gain: 0.08, attack: 0.003 },
    {
      wave: "triangle", frequency: 659.25, offset: 0.055, duration: 0.095, gain: 0.085,
      attack: 0.003,
    },
    {
      wave: "triangle", frequency: 783.99, offset: 0.11, duration: 0.105, gain: 0.09,
      attack: 0.003,
    },
    { wave: "sine", frequency: 1046.5, offset: 0.165, duration: 0.14, gain: 0.095, attack: 0.003 },
    { wave: "sine", frequency: 1318.51, offset: 0.22, duration: 0.24, gain: 0.095, attack: 0.004 },
    { wave: "sine", frequency: 2637, offset: 0.235, duration: 0.19, gain: 0.032, attack: 0.004 },
  ],
  "mole-pop": [
    { wave: "triangle", frequency: 392, endFrequency: 587, offset: 0, duration: 0.09, gain: 0.05 },
  ],
  "mole-boop": [
    { wave: "square", frequency: 880, endFrequency: 1320, offset: 0, duration: 0.065, gain: 0.036 },
    {
      wave: "triangle", frequency: 1320, endFrequency: 990, offset: 0.065, duration: 0.08,
      gain: 0.05,
    },
  ],
  "mole-whiff": [
    { wave: "triangle", frequency: 260, endFrequency: 200, offset: 0, duration: 0.07, gain: 0.04 },
  ],
  "comet-move": [{ wave: "triangle", frequency: 260, offset: 0, duration: 0.08, gain: 0.04 }],
  "comet-star": [{ wave: "triangle", frequency: 880, offset: 0, duration: 0.09, gain: 0.06 }],
  "comet-bump": [{ wave: "noise", offset: 0, duration: 0.08, gain: 0.04, lowpass: 500 }],
  "cook-start": [
    { wave: "triangle", frequency: 220, endFrequency: 260, offset: 0, duration: 0.09, gain: 0.05 },
  ],
  "cook-frozen": [
    { wave: "triangle", frequency: 330, endFrequency: 247, offset: 0, duration: 0.11, gain: 0.05 },
  ],
  "cook-ding": [
    { wave: "sine", frequency: 1319, offset: 0, duration: 0.3, gain: 0.095, attack: 0.002 },
    { wave: "sine", frequency: 2637, offset: 0, duration: 0.16, gain: 0.038, attack: 0.002 },
    { wave: "sine", frequency: 3951, offset: 0, duration: 0.09, gain: 0.016, attack: 0.002 },
    { wave: "triangle", frequency: 1047, offset: 0.11, duration: 0.14, gain: 0.06, attack: 0.004 },
    { wave: "sine", frequency: 1568, offset: 0.19, duration: 0.23, gain: 0.075, attack: 0.004 },
  ],
  "fish-cast": [
    { wave: "noise", offset: 0, duration: 0.08, gain: 0.016, lowpass: 1500 },
    { wave: "triangle", frequency: 310, endFrequency: 560, offset: 0, duration: 0.11, gain: 0.06 },
    {
      wave: "sine", frequency: 520, endFrequency: 280, offset: 0.12, duration: 0.065, gain: 0.065,
    },
    {
      wave: "sine", frequency: 310, endFrequency: 640, offset: 0.185, duration: 0.085, gain: 0.07,
    },
  ],
  "fish-nibble": [
    { wave: "sine", frequency: 440, endFrequency: 660, offset: 0, duration: 0.06, gain: 0.055 },
    { wave: "sine", frequency: 540, endFrequency: 784, offset: 0.075, duration: 0.07, gain: 0.06 },
  ],
  "fish-bite": [
    { wave: "noise", offset: 0, duration: 0.075, gain: 0.025, lowpass: 1900 },
    { wave: "triangle", frequency: 587, endFrequency: 880, offset: 0, duration: 0.11, gain: 0.09 },
    { wave: "sine", frequency: 1175, offset: 0.065, duration: 0.13, gain: 0.085 },
    { wave: "sine", frequency: 1760, offset: 0.11, duration: 0.12, gain: 0.05 },
  ],
  "fish-reel": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.055, gain: 0.065 },
    { wave: "triangle", frequency: 659, offset: 0.045, duration: 0.055, gain: 0.065 },
    { wave: "sine", frequency: 784, offset: 0.09, duration: 0.085, gain: 0.07 },
  ],
  "fish-catch": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.1, gain: 0.085 },
    { wave: "triangle", frequency: 659, offset: 0.07, duration: 0.1, gain: 0.085 },
    { wave: "triangle", frequency: 784, offset: 0.14, duration: 0.11, gain: 0.09 },
    { wave: "sine", frequency: 988, offset: 0.21, duration: 0.14, gain: 0.085 },
    { wave: "sine", frequency: 1175, offset: 0.28, duration: 0.24, gain: 0.09 },
    { wave: "sine", frequency: 1568, offset: 0.31, duration: 0.18, gain: 0.045 },
  ],
  "taco-top": [
    { wave: "noise", offset: 0, duration: 0.032, gain: 0.018, lowpass: 3200, attack: 0.002 },
    {
      wave: "triangle", frequency: 587.33, endFrequency: 783.99, offset: 0, duration: 0.085,
      gain: 0.078, attack: 0.003,
    },
    { wave: "sine", frequency: 783.99, offset: 0.025, duration: 0.065, gain: 0.048, attack: 0.003 },
  ],
  "taco-oops": [
    {
      wave: "triangle", frequency: 340, endFrequency: 235, offset: 0, duration: 0.11,
      gain: 0.055, attack: 0.003,
    },
    {
      wave: "sine", frequency: 170, endFrequency: 130, offset: 0, duration: 0.085,
      gain: 0.024, attack: 0.003,
    },
  ],
  "taco-order": [
    { wave: "sine", frequency: 1568, offset: 0, duration: 0.24, gain: 0.085, attack: 0.002 },
    { wave: "sine", frequency: 3136, offset: 0, duration: 0.13, gain: 0.032, attack: 0.002 },
    {
      wave: "triangle", frequency: 783.99, offset: 0.06, duration: 0.095, gain: 0.072,
      attack: 0.003,
    },
    {
      wave: "triangle", frequency: 987.77, offset: 0.13, duration: 0.105, gain: 0.078,
      attack: 0.003,
    },
    { wave: "sine", frequency: 1174.66, offset: 0.2, duration: 0.16, gain: 0.082, attack: 0.003 },
  ],
  "tickets-won": [
    { wave: "triangle", frequency: 784, offset: 0, duration: 0.07, gain: 0.07, attack: 0.003 },
    { wave: "triangle", frequency: 880, offset: 0.05, duration: 0.07, gain: 0.075, attack: 0.003 },
    { wave: "triangle", frequency: 1047, offset: 0.1, duration: 0.08, gain: 0.08, attack: 0.003 },
    { wave: "triangle", frequency: 1175, offset: 0.15, duration: 0.09, gain: 0.085, attack: 0.003 },
    { wave: "sine", frequency: 1568, offset: 0.2, duration: 0.2, gain: 0.09, attack: 0.003 },
    { wave: "sine", frequency: 3136, offset: 0.215, duration: 0.15, gain: 0.028, attack: 0.003 },
  ],
};

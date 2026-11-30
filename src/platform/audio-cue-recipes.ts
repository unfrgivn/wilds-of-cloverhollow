import type { SoundCue } from "../core";
import { worldCueRecipes } from "./audio-cue-recipes-world";
import type { AudioRecipe } from "./audio-recipes";
import { footstepCueRecipes } from "./footstep-foley";
import { stingerCueRecipes } from "./stingers";

export const soundCueRecipes: Record<SoundCue, AudioRecipe> = {
  ...footstepCueRecipes,
  ...stingerCueRecipes,
  ...worldCueRecipes,
  "dialogue-open": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.11, gain: 0.11 },
    { wave: "sine", frequency: 587, offset: 0.04, duration: 0.1, gain: 0.05 },
  ],
  "dialogue-advance": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.09, gain: 0.09 },
    { wave: "sine", frequency: 784, offset: 0.02, duration: 0.07, gain: 0.035 },
  ],
  "dialogue-blip": [{ wave: "triangle", frequency: 523, offset: 0, duration: 0.04, gain: 0.042 }],
  "dialogue-close": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.08, gain: 0.08 },
    { wave: "triangle", frequency: 330, offset: 0.05, duration: 0.11, gain: 0.09 },
  ],
  "choice-move": [{ wave: "triangle", frequency: 466, offset: 0, duration: 0.07, gain: 0.075 }],
  "choice-select": [
    { wave: "triangle", frequency: 587, offset: 0, duration: 0.1, gain: 0.11 },
    { wave: "sine", frequency: 880, offset: 0.045, duration: 0.11, gain: 0.055 },
  ],
  "journal-open": [
    { wave: "noise", offset: 0, duration: 0.06, gain: 0.016, lowpass: 1800, attack: 0.006 },
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.1, gain: 0.09, attack: 0.004 },
    { wave: "triangle", frequency: 523, offset: 0.075, duration: 0.14, gain: 0.095, attack: 0.004 },
  ],
  "journal-close": [
    { wave: "noise", offset: 0, duration: 0.05, gain: 0.014, lowpass: 1400, attack: 0.006 },
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.09, gain: 0.075, attack: 0.004 },
    { wave: "triangle", frequency: 330, offset: 0.075, duration: 0.13, gain: 0.075, attack: 0.004 },
  ],
  "battle-start": [
    { wave: "triangle", frequency: 220, endFrequency: 440, offset: 0, duration: 0.22, gain: 0.1 },
    { wave: "sine", frequency: 659, offset: 0.18, duration: 0.14, gain: 0.065 },
    { wave: "sine", frequency: 880, offset: 0.25, duration: 0.14, gain: 0.05 },
  ],
  "level-up": [
    { wave: "triangle", frequency: 261.63, offset: 0, duration: 0.46, gain: 0.065, attack: 0.008 },
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.09, gain: 0.085, attack: 0.003 },
    { wave: "triangle", frequency: 587.33, offset: 0.055, duration: 0.09, gain: 0.085,
      attack: 0.003 },
    { wave: "triangle", frequency: 659.25, offset: 0.11, duration: 0.095, gain: 0.09,
      attack: 0.003 },
    { wave: "triangle", frequency: 783.99, offset: 0.165, duration: 0.1, gain: 0.095,
      attack: 0.003 },
    { wave: "sine", frequency: 880, offset: 0.22, duration: 0.11, gain: 0.09, attack: 0.003 },
    { wave: "sine", frequency: 1046.5, offset: 0.275, duration: 0.15, gain: 0.095, attack: 0.003 },
    { wave: "sine", frequency: 1318.51, offset: 0.33, duration: 0.22, gain: 0.095, attack: 0.004 },
    { wave: "sine", frequency: 2093, offset: 0.34, duration: 0.18, gain: 0.032, attack: 0.004 },
  ],
  "battle-command": [{ wave: "triangle", frequency: 494, offset: 0, duration: 0.095, gain: 0.085 }],
  "battle-together": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.11, gain: 0.095 },
    { wave: "triangle", frequency: 659, offset: 0.055, duration: 0.11, gain: 0.095 },
    { wave: "triangle", frequency: 784, offset: 0.11, duration: 0.12, gain: 0.1 },
    { wave: "triangle", frequency: 988, offset: 0.165, duration: 0.13, gain: 0.1 },
    { wave: "sine", frequency: 1175, offset: 0.22, duration: 0.18, gain: 0.095 },
    { wave: "sine", frequency: 1568, offset: 0.275, duration: 0.26, gain: 0.09 },
    { wave: "sine", frequency: 2349, offset: 0.29, duration: 0.18, gain: 0.035 },
  ],
  "battle-hit": [
    { wave: "noise", offset: 0, duration: 0.055, gain: 0.024, lowpass: 1200 },
    { wave: "triangle", frequency: 247, offset: 0.02, duration: 0.12, gain: 0.07 },
  ],
  "battle-great": [
    { wave: "triangle", frequency: 587.33, offset: 0, duration: 0.09, gain: 0.08, attack: 0.004 },
    { wave: "triangle", frequency: 783.99, offset: 0.06, duration: 0.1, gain: 0.085,
      attack: 0.004 },
    { wave: "sine", frequency: 1174.66, offset: 0.12, duration: 0.18, gain: 0.09, attack: 0.004 },
  ],
  "battle-miss": [
    { wave: "noise", offset: 0, duration: 0.06, gain: 0.022, lowpass: 1000 },
    { wave: "triangle", frequency: 330, endFrequency: 185, offset: 0.01, duration: 0.16,
      gain: 0.075 },
  ],
  "battle-recover": [
    { wave: "sine", frequency: 523.25, offset: 0, duration: 0.14, gain: 0.068, attack: 0.01 },
    { wave: "triangle", frequency: 659.25, offset: 0.06, duration: 0.14, gain: 0.062,
      attack: 0.008 },
    { wave: "sine", frequency: 783.99, offset: 0.12, duration: 0.16, gain: 0.072, attack: 0.008 },
    { wave: "sine", frequency: 1046.5, offset: 0.18, duration: 0.18, gain: 0.064, attack: 0.01 },
    { wave: "triangle", frequency: 1567.98, offset: 0.2, duration: 0.14, gain: 0.026,
      attack: 0.012 },
  ],
  "battle-beat": [
    { wave: "sine", frequency: 880, offset: 0, duration: 0.075, gain: 0.055 },
    { wave: "sine", frequency: 1320, offset: 0.01, duration: 0.055, gain: 0.025 },
  ],
  "battle-win": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.12, gain: 0.09 },
    { wave: "triangle", frequency: 659, offset: 0.1, duration: 0.12, gain: 0.09 },
    { wave: "triangle", frequency: 784, offset: 0.2, duration: 0.12, gain: 0.1 },
    { wave: "triangle", frequency: 1047, offset: 0.3, duration: 0.22, gain: 0.1 },
    { wave: "sine", frequency: 1319, offset: 0.34, duration: 0.22, gain: 0.045 },
  ],
  "battle-run": [
    { wave: "triangle", frequency: 330, endFrequency: 220, offset: 0, duration: 0.16, gain: 0.07 },
  ],
  "battle-rest": [{ wave: "triangle", frequency: 262, offset: 0, duration: 0.16, gain: 0.07 }],
  "battle-faint": [
    { wave: "triangle", frequency: 659.25, offset: 0, duration: 0.14, gain: 0.06, attack: 0.008 },
    { wave: "sine", frequency: 1318.51, offset: 0, duration: 0.09, gain: 0.02, attack: 0.006 },
    {
      wave: "triangle", frequency: 587.33, offset: 0.1, duration: 0.14, gain: 0.058, attack: 0.008,
    },
    { wave: "sine", frequency: 523.25, offset: 0.2, duration: 0.16, gain: 0.062, attack: 0.008 },
    { wave: "triangle", frequency: 440, offset: 0.3, duration: 0.2, gain: 0.055, attack: 0.01 },
    { wave: "sine", frequency: 440, offset: 0.3, duration: 0.2, gain: 0.045, attack: 0.01 },
  ],
  "chime-red": [
    { wave: "sine", frequency: 523, offset: 0, duration: 0.28, gain: 0.11 },
    { wave: "sine", frequency: 1569, offset: 0, duration: 0.09, gain: 0.027 },
  ],
  "chime-yellow": [
    { wave: "sine", frequency: 659, offset: 0, duration: 0.28, gain: 0.11 },
    { wave: "sine", frequency: 1977, offset: 0, duration: 0.09, gain: 0.027 },
  ],
  "chime-green": [
    { wave: "sine", frequency: 784, offset: 0, duration: 0.28, gain: 0.11 },
    { wave: "sine", frequency: 2352, offset: 0, duration: 0.09, gain: 0.027 },
  ],
  "chime-blue": [
    { wave: "sine", frequency: 1047, offset: 0, duration: 0.34, gain: 0.12 },
    { wave: "sine", frequency: 3141, offset: 0, duration: 0.11, gain: 0.03 },
  ],
  flute: [
    { wave: "noise", lowpass: 1400, offset: 0, duration: 0.2, gain: 0.008 },
    {
      wave: "sine", frequency: 784, endFrequency: 880, offset: 0, duration: 0.25, gain: 0.07,
      vibrato: { rate: 5, depth: 2 },
    },
    { wave: "noise", lowpass: 1400, offset: 0.23, duration: 0.2, gain: 0.008 },
    {
      wave: "sine", frequency: 880, endFrequency: 988, offset: 0.23, duration: 0.25, gain: 0.07,
      vibrato: { rate: 5, depth: 2 },
    },
    { wave: "noise", lowpass: 1400, offset: 0.46, duration: 0.22, gain: 0.008 },
    {
      wave: "sine", frequency: 988, endFrequency: 1175, offset: 0.46, duration: 0.27, gain: 0.075,
      vibrato: { rate: 5, depth: 2 },
    },
    { wave: "noise", lowpass: 1400, offset: 0.71, duration: 0.3, gain: 0.008 },
    {
      wave: "sine", frequency: 1175, endFrequency: 1170, offset: 0.71, duration: 0.42, gain: 0.08,
      vibrato: { rate: 5, depth: 3 },
    },
  ],
  "flute-red": [
    { wave: "noise", lowpass: 1400, offset: 0, duration: 0.16, gain: 0.008 },
    {
      wave: "sine", frequency: 523, endFrequency: 540, offset: 0, duration: 0.22, gain: 0.065,
      vibrato: { rate: 5, depth: 2 },
    },
  ],
  "flute-yellow": [
    { wave: "noise", lowpass: 1400, offset: 0, duration: 0.16, gain: 0.008 },
    {
      wave: "sine", frequency: 659, endFrequency: 680, offset: 0, duration: 0.22, gain: 0.065,
      vibrato: { rate: 5, depth: 2 },
    },
  ],
  "flute-green": [
    { wave: "noise", lowpass: 1400, offset: 0, duration: 0.16, gain: 0.008 },
    {
      wave: "sine", frequency: 784, endFrequency: 800, offset: 0, duration: 0.22, gain: 0.065,
      vibrato: { rate: 5, depth: 2 },
    },
  ],
  "flute-blue": [
    { wave: "noise", lowpass: 1400, offset: 0, duration: 0.16, gain: 0.008 },
    {
      wave: "sine", frequency: 1047, endFrequency: 1060, offset: 0, duration: 0.25, gain: 0.07,
      vibrato: { rate: 5, depth: 2 },
    },
  ],
  "lasso-twirl": [
    { wave: "noise", offset: 0, duration: 0.08, gain: 0.018, lowpass: 1600 },
    { wave: "triangle", frequency: 340, endFrequency: 740, offset: 0, duration: 0.14, gain: 0.085 },
    {
      wave: "triangle", frequency: 520, endFrequency: 980, offset: 0.09, duration: 0.11,
      gain: 0.075,
    },
    { wave: "sine", frequency: 1175, offset: 0.16, duration: 0.16, gain: 0.08 },
    { wave: "sine", frequency: 1760, offset: 0.19, duration: 0.12, gain: 0.045 },
  ],
};

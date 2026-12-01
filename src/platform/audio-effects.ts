import type { AudioRecipe } from "./audio-recipes";

export type CompanionAudioEffect =
  | "pet-cat" | "pet-pup" | "pet-squirrel" | "pet-bunny"
  | "rest-sit" | "camera-shutter"
  | "title-move" | "title-start" | "page-turn"
  | "card-open" | "card-close"
  | "toggle-on" | "toggle-off" | "tool-sparkle"
  | "paper-flip" | "sticker-peel" | "atlas-pin"
  | "beach-ball-boop" | "pebble-skip" | "shop-bell" | "arcade-bell" | "sanctuary-hop"
  | "ribbon-earned" | "gem-found" | "heart-shared" | "party-join" | "skill-learned"
  | "travel-bus" | "travel-boat" | "travel-lift"
  | "garden-water" | "garden-plant" | "workbench-craft"
  | "camp-recover" | "camp-snack" | "rest-heal";

// Companion petting, cozy resting, and storybook UI foley kept in the platform shell.
export const effectRecipes: Record<CompanionAudioEffect, AudioRecipe> = {
  "pet-cat": [
    { wave: "sine", frequency: 520, endFrequency: 680, offset: 0, duration: 0.22,
      gain: 0.08, attack: 0.015, vibrato: { rate: 18, depth: 14 } },
    { wave: "triangle", frequency: 260, endFrequency: 310, offset: 0.02, duration: 0.2,
      gain: 0.032, attack: 0.02, vibrato: { rate: 22, depth: 8 } },
  ],
  "pet-pup": [
    { wave: "triangle", frequency: 360, endFrequency: 490, offset: 0,
      duration: 0.095, gain: 0.085, attack: 0.004 },
    { wave: "triangle", frequency: 420, endFrequency: 580, offset: 0.11,
      duration: 0.115, gain: 0.09, attack: 0.004 },
  ],
  "pet-squirrel": [
    { wave: "sine", frequency: 780, endFrequency: 960, offset: 0,
      duration: 0.07, gain: 0.075, attack: 0.003 },
    { wave: "sine", frequency: 960, endFrequency: 880, offset: 0.07,
      duration: 0.07, gain: 0.07, attack: 0.003 },
    { wave: "sine", frequency: 880, endFrequency: 1020, offset: 0.14,
      duration: 0.08, gain: 0.065, attack: 0.003 },
  ],
  "pet-bunny": [
    { wave: "sine", frequency: 660, endFrequency: 840, offset: 0,
      duration: 0.11, gain: 0.075, attack: 0.005 },
    { wave: "sine", frequency: 760, endFrequency: 920, offset: 0.12,
      duration: 0.09, gain: 0.055, attack: 0.005 },
  ],
  "rest-sit": [
    { wave: "triangle", frequency: 349.23, offset: 0, duration: 0.34, gain: 0.065, attack: 0.02 },
    { wave: "sine", frequency: 440, offset: 0.055, duration: 0.32, gain: 0.055, attack: 0.02 },
    { wave: "sine", frequency: 523.25, offset: 0.11, duration: 0.34, gain: 0.05, attack: 0.02 },
  ],
  "camera-shutter": [
    { wave: "noise", offset: 0, duration: 0.022, gain: 0.055, lowpass: 3400, attack: 0.001 },
    { wave: "triangle", frequency: 1180, endFrequency: 520, offset: 0,
      duration: 0.024, gain: 0.045, attack: 0.001 },
    { wave: "noise", offset: 0.042, duration: 0.024, gain: 0.048, lowpass: 2800, attack: 0.001 },
    { wave: "triangle", frequency: 940, endFrequency: 420, offset: 0.042,
      duration: 0.026, gain: 0.038, attack: 0.001 },
    { wave: "noise", offset: 0.055, duration: 0.065, gain: 0.02, lowpass: 1100, attack: 0.006 },
  ],
  "title-move": [
    { wave: "triangle", frequency: 494, endFrequency: 523, offset: 0,
      duration: 0.055, gain: 0.06, attack: 0.003 },
  ],
  "title-start": [
    { wave: "triangle", frequency: 523, offset: 0, duration: 0.14, gain: 0.068, attack: 0.004 },
    { wave: "triangle", frequency: 659, offset: 0.055, duration: 0.15, gain: 0.07, attack: 0.004 },
    { wave: "sine", frequency: 784, offset: 0.11, duration: 0.17, gain: 0.072, attack: 0.004 },
    { wave: "sine", frequency: 1046.5, offset: 0.165, duration: 0.24, gain: 0.075, attack: 0.005 },
    { wave: "sine", frequency: 2093, offset: 0.18, duration: 0.18, gain: 0.022, attack: 0.005 },
  ],
  "page-turn": [
    { wave: "noise", offset: 0, duration: 0.06, gain: 0.018, lowpass: 1700, attack: 0.006 },
    { wave: "triangle", frequency: 587, endFrequency: 659, offset: 0.014,
      duration: 0.05, gain: 0.055, attack: 0.003 },
  ],
  "card-open": [
    { wave: "noise", offset: 0, duration: 0.042, gain: 0.015, lowpass: 2100, attack: 0.004 },
    { wave: "sine", frequency: 523, endFrequency: 659, offset: 0.008,
      duration: 0.075, gain: 0.06, attack: 0.004 },
  ],
  "card-close": [
    { wave: "noise", offset: 0, duration: 0.038, gain: 0.013, lowpass: 1500, attack: 0.004 },
    { wave: "sine", frequency: 587, endFrequency: 440, offset: 0.008,
      duration: 0.068, gain: 0.054, attack: 0.004 },
  ],
  "toggle-on": [
    { wave: "triangle", frequency: 440, endFrequency: 659, offset: 0,
      duration: 0.065, gain: 0.062, attack: 0.003 },
  ],
  "toggle-off": [
    { wave: "triangle", frequency: 523, endFrequency: 392, offset: 0,
      duration: 0.062, gain: 0.055, attack: 0.003 },
  ],
  "tool-sparkle": [
    { wave: "sine", frequency: 659, offset: 0, duration: 0.14, gain: 0.055, attack: 0.004 },
    { wave: "sine", frequency: 880, offset: 0.055, duration: 0.15, gain: 0.05, attack: 0.004 },
    { wave: "sine", frequency: 1318.5, offset: 0.11, duration: 0.2, gain: 0.045, attack: 0.004 },
  ],
  "paper-flip": [
    { wave: "noise", offset: 0, duration: 0.048, gain: 0.017, lowpass: 1900, attack: 0.006 },
    { wave: "noise", offset: 0.032, duration: 0.052, gain: 0.015, lowpass: 1250, attack: 0.008 },
    { wave: "triangle", frequency: 360, endFrequency: 260, offset: 0.008,
      duration: 0.036, gain: 0.042, attack: 0.004 },
    { wave: "sine", frequency: 587, endFrequency: 659, offset: 0.026,
      duration: 0.055, gain: 0.034, attack: 0.005 },
  ],
  "sticker-peel": [
    { wave: "noise", offset: 0, duration: 0.058, gain: 0.019, lowpass: 2350, attack: 0.005 },
    { wave: "sine", frequency: 440, endFrequency: 660, offset: 0.01,
      duration: 0.068, gain: 0.044, attack: 0.004 },
    { wave: "triangle", frequency: 659, endFrequency: 784, offset: 0.046,
      duration: 0.052, gain: 0.048, attack: 0.003 },
  ],
  "atlas-pin": [
    { wave: "triangle", frequency: 420, endFrequency: 285, offset: 0,
      duration: 0.038, gain: 0.052, attack: 0.003 },
    { wave: "noise", offset: 0.004, duration: 0.036, gain: 0.016, lowpass: 1450, attack: 0.004 },
    { wave: "sine", frequency: 880, endFrequency: 988, offset: 0.012,
      duration: 0.085, gain: 0.038, attack: 0.003 },
  ],
  "beach-ball-boop": [
    { wave: "sine", frequency: 210, endFrequency: 390, offset: 0,
      duration: 0.065, gain: 0.072, attack: 0.004 },
    { wave: "sine", frequency: 390, endFrequency: 260, offset: 0.055,
      duration: 0.075, gain: 0.058, attack: 0.004 },
  ],
  "pebble-skip": [
    { wave: "sine", frequency: 1180, endFrequency: 1020, offset: 0,
      duration: 0.07, gain: 0.056, attack: 0.003 },
    { wave: "sine", frequency: 940, endFrequency: 820, offset: 0.13,
      duration: 0.075, gain: 0.052, attack: 0.003 },
    { wave: "sine", frequency: 720, endFrequency: 560, offset: 0.25,
      duration: 0.09, gain: 0.048, attack: 0.003 },
    { wave: "noise", offset: 0.25, duration: 0.065, gain: 0.022, lowpass: 1650, attack: 0.006 },
  ],
  "shop-bell": [
    { wave: "triangle", frequency: 1318.5, offset: 0, duration: 0.22, gain: 0.058, attack: 0.004 },
    { wave: "sine", frequency: 2637, offset: 0.006, duration: 0.16, gain: 0.024, attack: 0.004 },
    { wave: "sine", frequency: 987.8, offset: 0.11, duration: 0.27, gain: 0.062, attack: 0.005 },
    { wave: "triangle", frequency: 1975.5, offset: 0.12, duration: 0.2, gain: 0.022,
      attack: 0.005 },
  ],
  "arcade-bell": [
    { wave: "triangle", frequency: 880, offset: 0, duration: 0.1, gain: 0.058, attack: 0.003 },
    { wave: "triangle", frequency: 1175, offset: 0.075, duration: 0.11, gain: 0.06, attack: 0.003 },
    { wave: "sine", frequency: 1568, offset: 0.15, duration: 0.13, gain: 0.054, attack: 0.004 },
  ],
  "sanctuary-hop": [
    { wave: "sine", frequency: 587, endFrequency: 880, offset: 0,
      duration: 0.11, gain: 0.064, attack: 0.004 },
    { wave: "triangle", frequency: 784, endFrequency: 1046.5, offset: 0.045,
      duration: 0.095, gain: 0.036, attack: 0.004 },
  ],
  "ribbon-earned": [
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.13, gain: 0.068, attack: 0.004 },
    { wave: "triangle", frequency: 659.3, offset: 0.06, duration: 0.14, gain: 0.07, attack: 0.004 },
    { wave: "sine", frequency: 784, offset: 0.12, duration: 0.15, gain: 0.072, attack: 0.004 },
    { wave: "sine", frequency: 987.8, offset: 0.18, duration: 0.17, gain: 0.074, attack: 0.004 },
    { wave: "sine", frequency: 1046.5, offset: 0.24, duration: 0.18, gain: 0.078, attack: 0.005 },
  ],
  "gem-found": [
    { wave: "sine", frequency: 659.25, offset: 0, duration: 0.14, gain: 0.062, attack: 0.003 },
    { wave: "sine", frequency: 987.77, offset: 0.05, duration: 0.15, gain: 0.066, attack: 0.003 },
    { wave: "sine", frequency: 1318.51, offset: 0.1, duration: 0.17, gain: 0.072, attack: 0.003 },
    { wave: "sine", frequency: 1661.22, offset: 0.15, duration: 0.22, gain: 0.076, attack: 0.004 },
    { wave: "triangle", frequency: 2637, offset: 0.16, duration: 0.2, gain: 0.028, attack: 0.004 },
  ],
  "heart-shared": [
    { wave: "triangle", frequency: 349.23, offset: 0, duration: 0.26, gain: 0.06, attack: 0.014 },
    { wave: "triangle", frequency: 440, offset: 0.06, duration: 0.25, gain: 0.062, attack: 0.012 },
    { wave: "sine", frequency: 523.25, offset: 0.12, duration: 0.26, gain: 0.066, attack: 0.012 },
    { wave: "sine", frequency: 659.25, offset: 0.18, duration: 0.28, gain: 0.07, attack: 0.012 },
    { wave: "sine", frequency: 880, offset: 0.24, duration: 0.3, gain: 0.074, attack: 0.014 },
  ],
  "party-join": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.11, gain: 0.072, attack: 0.004 },
    { wave: "triangle", frequency: 493.88, offset: 0.065, duration: 0.11, gain: 0.074,
      attack: 0.004 },
    { wave: "triangle", frequency: 587.33, offset: 0.13, duration: 0.11, gain: 0.076,
      attack: 0.004 },
    { wave: "sine", frequency: 783.99, offset: 0.195, duration: 0.24, gain: 0.08, attack: 0.004 },
    { wave: "sine", frequency: 987.77, offset: 0.205, duration: 0.23, gain: 0.044, attack: 0.008 },
    { wave: "triangle", frequency: 196, offset: 0.195, duration: 0.26, gain: 0.036, attack: 0.01 },
  ],
  "skill-learned": [
    { wave: "sine", frequency: 523.25, offset: 0, duration: 0.13, gain: 0.06, attack: 0.003 },
    { wave: "sine", frequency: 659.25, offset: 0.045, duration: 0.14, gain: 0.064, attack: 0.003 },
    { wave: "sine", frequency: 783.99, offset: 0.09, duration: 0.15, gain: 0.068, attack: 0.003 },
    { wave: "sine", frequency: 987.77, offset: 0.135, duration: 0.16, gain: 0.072, attack: 0.003 },
    { wave: "sine", frequency: 1174.66, offset: 0.18, duration: 0.19, gain: 0.076, attack: 0.004 },
    { wave: "sine", frequency: 1567.98, offset: 0.22, duration: 0.25, gain: 0.068, attack: 0.004 },
  ],
  "travel-bus": [
    { wave: "triangle", frequency: 440, offset: 0, duration: 0.13, gain: 0.068, attack: 0.006 },
    { wave: "triangle", frequency: 554.37, offset: 0.11, duration: 0.21, gain: 0.072,
      attack: 0.006 },
    { wave: "sine", frequency: 220, offset: 0.02, duration: 0.28, gain: 0.044, attack: 0.012 },
  ],
  "travel-boat": [
    { wave: "noise", offset: 0, duration: 0.19, gain: 0.028, lowpass: 1100, attack: 0.016 },
    { wave: "sine", frequency: 659.25, endFrequency: 784, offset: 0.05,
      duration: 0.14, gain: 0.058, attack: 0.005 },
    { wave: "sine", frequency: 880, offset: 0.14, duration: 0.2, gain: 0.056, attack: 0.005 },
  ],
  "travel-lift": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.28, gain: 0.048, attack: 0.01 },
    { wave: "sine", frequency: 1318.5, offset: 0.01, duration: 0.22, gain: 0.062, attack: 0.003 },
    { wave: "sine", frequency: 1975.5, offset: 0.1, duration: 0.24, gain: 0.044, attack: 0.004 },
  ],
  "garden-water": [
    { wave: "noise", offset: 0, duration: 0.2, gain: 0.024, lowpass: 1400, attack: 0.012 },
    { wave: "sine", frequency: 783.99, offset: 0.03, duration: 0.13, gain: 0.056, attack: 0.004 },
    { wave: "sine", frequency: 987.77, offset: 0.095, duration: 0.135, gain: 0.06, attack: 0.004 },
    { wave: "sine", frequency: 1174.66, offset: 0.16, duration: 0.14, gain: 0.064, attack: 0.004 },
  ],
  "garden-plant": [
    { wave: "noise", offset: 0, duration: 0.045, gain: 0.022, lowpass: 950, attack: 0.005 },
    { wave: "triangle", frequency: 260, endFrequency: 392, offset: 0.01,
      duration: 0.11, gain: 0.068, attack: 0.004 },
    { wave: "sine", frequency: 659.25, offset: 0.09, duration: 0.13, gain: 0.062, attack: 0.004 },
  ],
  "workbench-craft": [
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.13, gain: 0.064, attack: 0.004 },
    { wave: "triangle", frequency: 659.25, offset: 0.055, duration: 0.14, gain: 0.068,
      attack: 0.004 },
    { wave: "sine", frequency: 783.99, offset: 0.11, duration: 0.15, gain: 0.07, attack: 0.004 },
    { wave: "sine", frequency: 1046.5, offset: 0.17, duration: 0.19, gain: 0.074, attack: 0.005 },
    { wave: "triangle", frequency: 2093, offset: 0.19, duration: 0.15, gain: 0.024, attack: 0.005 },
  ],
  "camp-recover": [
    { wave: "sine", frequency: 523.25, offset: 0, duration: 0.14, gain: 0.058, attack: 0.005 },
    { wave: "sine", frequency: 659.25, offset: 0.055, duration: 0.15, gain: 0.062, attack: 0.005 },
    { wave: "sine", frequency: 783.99, offset: 0.11, duration: 0.16, gain: 0.066, attack: 0.005 },
    { wave: "sine", frequency: 1046.5, offset: 0.165, duration: 0.195, gain: 0.07, attack: 0.006 },
    { wave: "triangle", frequency: 2093, offset: 0.18, duration: 0.16, gain: 0.024, attack: 0.006 },
  ],
  "camp-snack": [
    { wave: "noise", offset: 0, duration: 0.048, gain: 0.032, lowpass: 1800, attack: 0.003 },
    { wave: "noise", offset: 0.055, duration: 0.038, gain: 0.022, lowpass: 1800, attack: 0.003 },
    { wave: "sine", frequency: 659.25, offset: 0.065, duration: 0.125, gain: 0.058, attack: 0.004 },
    { wave: "sine", frequency: 880, offset: 0.125, duration: 0.135, gain: 0.064, attack: 0.004 },
  ],
  "rest-heal": [
    { wave: "sine", frequency: 523.25, offset: 0, duration: 0.18, gain: 0.06, attack: 0.006 },
    { wave: "sine", frequency: 659.25, offset: 0.055, duration: 0.19, gain: 0.064, attack: 0.006 },
    { wave: "sine", frequency: 783.99, offset: 0.11, duration: 0.2, gain: 0.066, attack: 0.006 },
    { wave: "sine", frequency: 987.77, offset: 0.165, duration: 0.21, gain: 0.068, attack: 0.006 },
    { wave: "sine", frequency: 1046.5, offset: 0.22, duration: 0.2, gain: 0.072, attack: 0.006 },
    { wave: "triangle", frequency: 261.63, offset: 0.03, duration: 0.36, gain: 0.034,
      attack: 0.015 },
  ],
};

/** Read-only shell effect recipe lookup for audio craft verification. */
export function effectRecipe(effect: CompanionAudioEffect): AudioRecipe {
  return effectRecipes[effect];
}

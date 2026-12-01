import type { AudioRecipe } from "./audio-recipes";

export type DramaAudioEffect =
  | "gem-found" | "heart-shared" | "party-join" | "skill-learned"
  | "boss-phase2" | "ally-revive" | "bubble-block" | "shield-up"
  | "arcade-best" | "counter-bell" | "encore-sparkle" | "treat-saver"
  | "encore-trophy";

// Bespoke overworld celebration & battle drama Web Audio fanfares (zero-cycle split).
export const dramaEffectRecipes: Record<DramaAudioEffect, AudioRecipe> = {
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
  "boss-phase2": [
    { wave: "triangle", frequency: 293.66, offset: 0, duration: 0.12, gain: 0.072, attack: 0.005 },
    { wave: "triangle", frequency: 349.23, offset: 0.065, duration: 0.12, gain: 0.075,
      attack: 0.005 },
    { wave: "triangle", frequency: 440, offset: 0.13, duration: 0.13, gain: 0.078, attack: 0.005 },
    { wave: "triangle", frequency: 587.33, offset: 0.195, duration: 0.16, gain: 0.082,
      attack: 0.005 },
    { wave: "sine", frequency: 698.46, offset: 0.255, duration: 0.28, gain: 0.084, attack: 0.006 },
    { wave: "sine", frequency: 1174.66, offset: 0.27, duration: 0.24, gain: 0.032, attack: 0.008 },
  ],
  "ally-revive": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.22, gain: 0.062, attack: 0.01 },
    { wave: "sine", frequency: 493.88, offset: 0.05, duration: 0.24, gain: 0.066, attack: 0.01 },
    { wave: "sine", frequency: 587.33, offset: 0.1, duration: 0.26, gain: 0.07, attack: 0.01 },
    { wave: "sine", frequency: 739.99, offset: 0.15, duration: 0.28, gain: 0.074, attack: 0.01 },
    { wave: "sine", frequency: 987.77, offset: 0.2, duration: 0.32, gain: 0.078, attack: 0.012 },
  ],
  "bubble-block": [
    { wave: "noise", offset: 0, duration: 0.036, gain: 0.026, lowpass: 2400, attack: 0.003 },
    { wave: "sine", frequency: 523.25, endFrequency: 659.25, offset: 0.008, duration: 0.085,
      gain: 0.066, attack: 0.004 },
    { wave: "sine", frequency: 783.99, endFrequency: 932.33, offset: 0.055, duration: 0.095,
      gain: 0.072, attack: 0.004 },
    { wave: "sine", frequency: 1046.5, endFrequency: 1318.51, offset: 0.105, duration: 0.14,
      gain: 0.076, attack: 0.004 },
  ],
  "shield-up": [
    { wave: "triangle", frequency: 329.63, offset: 0, duration: 0.24, gain: 0.062, attack: 0.008 },
    { wave: "triangle", frequency: 493.88, offset: 0.045, duration: 0.24, gain: 0.066,
      attack: 0.008 },
    { wave: "sine", frequency: 659.25, offset: 0.09, duration: 0.26, gain: 0.072, attack: 0.008 },
    { wave: "sine", frequency: 783.99, offset: 0.135, duration: 0.28, gain: 0.076, attack: 0.008 },
  ],
  "arcade-best": [
    { wave: "triangle", frequency: 523.25, offset: 0, duration: 0.1, gain: 0.066, attack: 0.003 },
    { wave: "triangle", frequency: 659.25, offset: 0.05, duration: 0.1, gain: 0.07,
      attack: 0.003 },
    { wave: "triangle", frequency: 783.99, offset: 0.1, duration: 0.1, gain: 0.074,
      attack: 0.003 },
    { wave: "sine", frequency: 880, offset: 0.155, duration: 0.11, gain: 0.076, attack: 0.003 },
    { wave: "sine", frequency: 1046.5, offset: 0.21, duration: 0.24, gain: 0.082, attack: 0.004 },
    { wave: "sine", frequency: 2093, offset: 0.22, duration: 0.2, gain: 0.028, attack: 0.004 },
  ],
  "counter-bell": [
    { wave: "triangle", frequency: 880, offset: 0, duration: 0.18, gain: 0.072, attack: 0.002 },
    { wave: "sine", frequency: 1318.51, offset: 0.01, duration: 0.16, gain: 0.056, attack: 0.002 },
    { wave: "triangle", frequency: 1760, offset: 0.095, duration: 0.24, gain: 0.078,
      attack: 0.002 },
    { wave: "sine", frequency: 2637.02, offset: 0.1, duration: 0.19, gain: 0.026, attack: 0.003 },
  ],
  "encore-sparkle": [
    { wave: "sine", frequency: 698.46, offset: 0, duration: 0.14, gain: 0.064, attack: 0.003 },
    { wave: "sine", frequency: 880, offset: 0.05, duration: 0.15, gain: 0.068, attack: 0.003 },
    { wave: "sine", frequency: 1046.5, offset: 0.1, duration: 0.17, gain: 0.074, attack: 0.003 },
    { wave: "sine", frequency: 1396.91, offset: 0.15, duration: 0.26, gain: 0.08, attack: 0.004 },
  ],
  "treat-saver": [
    { wave: "triangle", frequency: 587.33, offset: 0, duration: 0.12, gain: 0.062, attack: 0.003 },
    { wave: "sine", frequency: 739.99, offset: 0.05, duration: 0.13, gain: 0.066, attack: 0.003 },
    { wave: "sine", frequency: 880, offset: 0.1, duration: 0.15, gain: 0.07, attack: 0.003 },
    { wave: "sine", frequency: 1174.66, offset: 0.15, duration: 0.22, gain: 0.074, attack: 0.004 },
  ],
  "encore-trophy": [
    { wave: "triangle", frequency: 392, offset: 0, duration: 0.16, gain: 0.066, attack: 0.004 },
    { wave: "triangle", frequency: 493.88, offset: 0.055, duration: 0.17, gain: 0.07,
      attack: 0.004 },
    { wave: "sine", frequency: 587.33, offset: 0.11, duration: 0.19, gain: 0.074, attack: 0.004 },
    { wave: "sine", frequency: 739.99, offset: 0.165, duration: 0.21, gain: 0.078, attack: 0.004 },
    { wave: "sine", frequency: 880, offset: 0.22, duration: 0.24, gain: 0.08, attack: 0.005 },
    { wave: "sine", frequency: 1174.66, offset: 0.275, duration: 0.3, gain: 0.084, attack: 0.005 },
  ],
};

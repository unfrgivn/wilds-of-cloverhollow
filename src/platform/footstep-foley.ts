import type { Surface } from "../core";
import type { AudioRecipe, AudioSegment } from "./audio-recipes";
import { footstepPitchFactor } from "./voices";
export const FOOTSTEP_SURFACES: readonly Surface[] = [
  "grass", "sand", "wood", "snow", "stone", "tile", "carpet",
];
export type FootstepCue = `footstep-${Surface}`;
/** Real steps recorded for each surface, so a walk is not one step over and over. */
export const FOOTSTEP_TAKES = 4;
export const footstepClipPaths = (surface: Surface): string[] =>
  Array.from({ length: FOOTSTEP_TAKES }, (_, i) =>
    `assets/audio/footsteps/${surface}-${i + 1}.mp3`);

/** The take after `last`: any of the others, never the same one twice running. */
export function nextFootstepTake(last: number, tick: number): number {
  const others = FOOTSTEP_TAKES - 1;
  const skip = Math.min(others - 1, Math.floor(stepUnit(tick, 0x6d2b79f5) * others));
  return (last + 1 + skip) % FOOTSTEP_TAKES;
}

const FOOTSTEP_CUE_SURFACE: Readonly<Record<FootstepCue, Surface>> = {
  "footstep-grass": "grass", "footstep-sand": "sand", "footstep-wood": "wood",
  "footstep-snow": "snow", "footstep-stone": "stone", "footstep-tile": "tile",
  "footstep-carpet": "carpet",
};
export function isFootstepCue(value: string): value is FootstepCue {
  return Object.hasOwn(FOOTSTEP_CUE_SURFACE, value);
}
export function footstepSurfaceOf(cue: FootstepCue): Surface {
  return FOOTSTEP_CUE_SURFACE[cue];
}

export const footstepCueRecipes: Readonly<Record<FootstepCue, AudioRecipe>> = {
  "footstep-grass": [
    { wave: "noise", offset: 0, duration: 0.056, gain: 0.02, lowpass: 1420, attack: 0.006 },
    { wave: "noise", offset: 0.012, duration: 0.044, gain: 0.013, lowpass: 2350, attack: 0.005 },
    {
      wave: "sine", frequency: 136, endFrequency: 92, offset: 0.004, duration: 0.048,
      gain: 0.016, attack: 0.004,
    },
    { wave: "noise", offset: 0.036, duration: 0.042, gain: 0.012, lowpass: 1120, attack: 0.006 },
  ],
  "footstep-sand": [
    { wave: "noise", offset: 0, duration: 0.068, gain: 0.021, lowpass: 1950, attack: 0.008 },
    { wave: "noise", offset: 0.014, duration: 0.064, gain: 0.015, lowpass: 2900, attack: 0.009 },
    {
      wave: "sine", frequency: 112, endFrequency: 76, offset: 0.005, duration: 0.052,
      gain: 0.015, attack: 0.005,
    },
    { wave: "noise", offset: 0.042, duration: 0.056, gain: 0.011, lowpass: 1550, attack: 0.008 },
  ],
  "footstep-wood": [
    { wave: "noise", offset: 0, duration: 0.024, gain: 0.016, lowpass: 1950, attack: 0.002 },
    {
      wave: "triangle", frequency: 172, endFrequency: 110, offset: 0, duration: 0.062,
      gain: 0.028, attack: 0.003,
    },
    {
      wave: "sine", frequency: 106, endFrequency: 84, offset: 0.003, duration: 0.058,
      gain: 0.018, attack: 0.004,
    },
    {
      wave: "sine", frequency: 420, endFrequency: 386, offset: 0.016, duration: 0.044,
      gain: 0.008, attack: 0.006,
    },
    {
      wave: "triangle", frequency: 235, endFrequency: 175, offset: 0.034, duration: 0.032,
      gain: 0.014, attack: 0.003,
    },
  ],
  "footstep-snow": [
    { wave: "noise", offset: 0, duration: 0.048, gain: 0.021, lowpass: 2850, attack: 0.004 },
    { wave: "noise", offset: 0.016, duration: 0.058, gain: 0.019, lowpass: 1550, attack: 0.005 },
    {
      wave: "triangle", frequency: 148, endFrequency: 96, offset: 0.006, duration: 0.046,
      gain: 0.013, attack: 0.004,
    },
    {
      wave: "sine", frequency: 1240, endFrequency: 1480, offset: 0.02, duration: 0.032,
      gain: 0.007, attack: 0.005,
    },
    { wave: "noise", offset: 0.044, duration: 0.054, gain: 0.012, lowpass: 1150, attack: 0.007 },
  ],
  "footstep-stone": [
    {
      wave: "triangle", frequency: 295, endFrequency: 208, offset: 0, duration: 0.036,
      gain: 0.024, attack: 0.002,
    },
    {
      wave: "sine", frequency: 178, endFrequency: 132, offset: 0.002, duration: 0.038,
      gain: 0.018, attack: 0.002,
    },
    { wave: "noise", offset: 0, duration: 0.032, gain: 0.017, lowpass: 2450, attack: 0.002 },
    {
      wave: "triangle", frequency: 340, endFrequency: 255, offset: 0.028, duration: 0.026,
      gain: 0.013, attack: 0.002,
    },
  ],
  "footstep-tile": [
    { wave: "noise", offset: 0, duration: 0.024, gain: 0.015, lowpass: 2750, attack: 0.002 },
    {
      wave: "triangle", frequency: 368, endFrequency: 262, offset: 0, duration: 0.03,
      gain: 0.021, attack: 0.002,
    },
    {
      wave: "sine", frequency: 740, endFrequency: 610, offset: 0.003, duration: 0.034,
      gain: 0.009, attack: 0.002,
    },
    {
      wave: "triangle", frequency: 425, endFrequency: 320, offset: 0.026, duration: 0.024,
      gain: 0.013, attack: 0.002,
    },
  ],
  "footstep-carpet": [
    {
      wave: "sine", frequency: 96, endFrequency: 70, offset: 0.002, duration: 0.048,
      gain: 0.017, attack: 0.005,
    },
    { wave: "noise", offset: 0, duration: 0.046, gain: 0.018, lowpass: 640, attack: 0.006 },
    {
      wave: "triangle", frequency: 130, endFrequency: 94, offset: 0.008, duration: 0.042,
      gain: 0.012, attack: 0.006,
    },
    { wave: "noise", offset: 0.03, duration: 0.038, gain: 0.01, lowpass: 820, attack: 0.007 },
  ],
};

export type FootstepStepVariation = {
  pitchFactor: number;
  timbreFactor: number;
  gainFactor: number;
  heelToeSpread: number;
};

function stepUnit(tick: number, salt: number): number {
  const step = Math.trunc(tick);
  let hash = Math.imul((step ^ salt) | 0, 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return hash / 0xffffffff;
}

/** Deterministic per-step pitch, timbre, gain, and heel-toe spread variation (zero Math.random). */
export function footstepStepVariation(tick: number): FootstepStepVariation {
  return {
    pitchFactor: footstepPitchFactor(tick),
    timbreFactor: Number((0.88 + stepUnit(tick, 0x7f4a7c15) * 0.24).toFixed(4)),
    gainFactor: Number((0.9 + stepUnit(tick, 0x2c1b3c6d) * 0.18).toFixed(4)),
    heelToeSpread: Number((0.92 + stepUnit(tick, 0x517cc1b7) * 0.16).toFixed(4)),
  };
}

/** Applies deterministic variation to a surface's multi-layer procedural footstep recipe. */
export function varyFootstepRecipe(surface: Surface, tick: number): AudioSegment[] {
  const recipe = footstepCueRecipes[`footstep-${surface}`];
  const variation = footstepStepVariation(tick);
  return recipe.map((segment) => {
    const offset = Number((segment.offset * variation.heelToeSpread).toFixed(4));
    const gain = Number((segment.gain * variation.gainFactor).toFixed(5));
    if (segment.wave === "noise") {
      return {
        ...segment,
        offset,
        gain,
        lowpass: Number((segment.lowpass * variation.timbreFactor).toFixed(2)),
      };
    }
    return {
      ...segment,
      offset,
      gain,
      frequency: Number((segment.frequency * variation.pitchFactor).toFixed(2)),
      endFrequency:
        segment.endFrequency === undefined
          ? undefined
          : Number((segment.endFrequency * variation.pitchFactor).toFixed(2)),
    };
  });
}

const SURFACE_CLIP_PROFILE: Readonly<Record<Surface, { cutoffHz: number; gain: number }>> = {
  grass: { cutoffHz: 3400, gain: 0.13 },
  sand: { cutoffHz: 3800, gain: 0.12 },
  wood: { cutoffHz: 3100, gain: 0.14 },
  snow: { cutoffHz: 4200, gain: 0.13 },
  stone: { cutoffHz: 3600, gain: 0.13 },
  tile: { cutoffHz: 4000, gain: 0.12 },
  carpet: { cutoffHz: 1800, gain: 0.11 },
};

export type FootstepClipBank = {
  play: (surface: Surface, destination: AudioNode, tick: number) => boolean;
};

/** Loads a surface's recorded steps the first time it is walked on, and plays them in turn. */
export function createFootstepClipBank(audio: AudioContext): FootstepClipBank {
  const takes = new Map<Surface, AudioBuffer[]>();
  const loading = new Set<Surface>();
  let last = 0;
  const load = async (path: string): Promise<AudioBuffer> => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return audio.decodeAudioData(await res.arrayBuffer());
  };
  const loadSurface = (surface: Surface): void => {
    if (loading.has(surface) || typeof fetch !== "function") return;
    loading.add(surface);
    void Promise.all(footstepClipPaths(surface).map(load))
      .then((buffers) => takes.set(surface, buffers))
      .catch(() => undefined);
  };
  return {
    play: (surface, destination, tick) => {
      last = nextFootstepTake(last, tick);
      const buffer = takes.get(surface)?.[last];
      if (buffer === undefined) {
        loadSurface(surface);
        return false;
      }
      const variation = footstepStepVariation(tick);
      const profile = SURFACE_CLIP_PROFILE[surface];
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = variation.pitchFactor;
      const gain = audio.createGain();
      gain.gain.value = profile.gain * variation.gainFactor;
      const filter =
        typeof audio.createBiquadFilter === "function" ? audio.createBiquadFilter() : null;
      if (filter !== null) {
        filter.type = "lowpass";
        filter.frequency.value = profile.cutoffHz * variation.timbreFactor;
        source.connect(filter).connect(gain).connect(destination);
      } else {
        source.connect(gain).connect(destination);
      }
      source.onended = () => {
        source.disconnect();
        filter?.disconnect();
        gain.disconnect();
      };
      source.start(audio.currentTime);
      return true;
    },
  };
}

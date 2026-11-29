import { STINGER_CUES, type StingerCue } from "../core";
import type { InstrumentVoice } from "./scores-helpers";

export type StingerId = StingerCue;

export const STINGER_IDS: readonly StingerId[] = STINGER_CUES;

export type StingerNote = {
  voice: InstrumentVoice;
  offsetSec: number;
  midi: number;
  durationSec: number;
  gain: number;
  velocity: number;
  pan?: number;
};

export type StingerArrangement = {
  durationSec: number;
  filterStartHz: number;
  filterEndHz: number;
  filterQ: number;
  reverbMix: number;
  notes: readonly StingerNote[];
};

function note(
  voice: InstrumentVoice,
  offsetSec: number,
  midi: number,
  durationSec: number,
  gain: number,
  velocity: number,
  pan?: number,
): StingerNote {
  return pan === undefined
    ? { voice, offsetSec, midi, durationSec, gain, velocity }
    : { voice, offsetSec, midi, durationSec, gain, velocity, pan };
}

export const STINGER_ARRANGEMENTS: Readonly<Record<StingerId, StingerArrangement>> = {
  // 1. Warm sunlit music-box morning chime (F major rising sunrise arpeggio & bell shimmer)
  "stinger-dawn": {
    durationSec: 1.85,
    filterStartHz: 2600,
    filterEndHz: 6200,
    filterQ: 0.7,
    reverbMix: 0.28,
    notes: [
      note("pad", 0, 53, 1.55, 0.16, 0.68),
      note("pad", 0, 60, 1.55, 0.14, 0.64),
      note("harp", 0, 65, 0.55, 0.24, 0.72, -0.24),
      note("harp", 0.14, 69, 0.55, 0.24, 0.74, -0.18),
      note("harp", 0.28, 72, 0.62, 0.25, 0.76, -0.12),
      note("harp", 0.44, 77, 0.85, 0.26, 0.78, -0.16),
      note("celesta", 0.18, 77, 0.48, 0.22, 0.7, 0.22),
      note("celesta", 0.36, 81, 0.52, 0.23, 0.74, 0.26),
      note("celesta", 0.56, 84, 0.66, 0.24, 0.78, 0.3),
      note("celesta", 0.78, 89, 0.92, 0.22, 0.76, 0.28),
      note("flute", 0.48, 77, 0.42, 0.24, 0.72, -0.06),
      note("flute", 0.86, 81, 0.86, 0.26, 0.76, -0.06),
    ],
  },
  // 2. Playful mischievous minor pizzicato + purple sparkle flourish (D minor)
  "stinger-hood": {
    durationSec: 1.55,
    filterStartHz: 3100,
    filterEndHz: 5400,
    filterQ: 0.8,
    reverbMix: 0.24,
    notes: [
      note("woodblock", 0, 74, 0.08, 0.18, 0.68, 0.22),
      note("harp", 0.02, 50, 0.2, 0.28, 0.78, -0.26),
      note("harp", 0.18, 53, 0.2, 0.26, 0.74, -0.22),
      note("woodblock", 0.34, 79, 0.08, 0.19, 0.72, 0.24),
      note("harp", 0.34, 57, 0.22, 0.28, 0.8, -0.18),
      note("harp", 0.52, 58, 0.24, 0.28, 0.82, -0.24),
      note("harp", 0.72, 57, 0.38, 0.26, 0.76, -0.2),
      note("celesta", 0.62, 81, 0.22, 0.22, 0.74, 0.26),
      note("celesta", 0.74, 82, 0.22, 0.23, 0.76, 0.3),
      note("celesta", 0.86, 86, 0.56, 0.25, 0.82, 0.34),
      note("celesta", 0.98, 81, 0.48, 0.19, 0.68, 0.18),
    ],
  },
  // 3. Joyful RPG "Friend Joined!" marimba + warm brassy piano/flute fanfare (C major)
  "stinger-party-join": {
    durationSec: 2.15,
    filterStartHz: 3400,
    filterEndHz: 7800,
    filterQ: 0.65,
    reverbMix: 0.26,
    notes: [
      note("marimba", 0, 60, 0.14, 0.28, 0.8, 0.16),
      note("marimba", 0.12, 64, 0.14, 0.28, 0.82, 0.18),
      note("marimba", 0.24, 67, 0.16, 0.3, 0.85, 0.2),
      note("bass", 0.38, 48, 0.36, 0.28, 0.82),
      note("piano", 0.38, 60, 0.42, 0.26, 0.8, -0.18),
      note("piano", 0.38, 64, 0.42, 0.24, 0.78, -0.14),
      note("flute", 0.38, 72, 0.34, 0.28, 0.84, -0.06),
      note("flute", 0.72, 74, 0.22, 0.27, 0.82, -0.04),
      note("flute", 0.94, 76, 0.26, 0.28, 0.84, -0.04),
      note("bass", 1.18, 48, 0.82, 0.28, 0.84),
      note("piano", 1.18, 64, 0.82, 0.26, 0.82, -0.18),
      note("piano", 1.18, 67, 0.82, 0.26, 0.82, -0.12),
      note("flute", 1.18, 79, 0.84, 0.3, 0.86, -0.05),
      note("celesta", 1.24, 84, 0.52, 0.24, 0.82, 0.28),
      note("celesta", 1.38, 88, 0.68, 0.24, 0.82, 0.32),
    ],
  },
  // 4. Shimmering 3-instrument Lantern (celesta), Lasso (harp), Flute triad ascending into wonder
  "stinger-seal-open": {
    durationSec: 2.55,
    filterStartHz: 2200,
    filterEndHz: 7400,
    filterQ: 0.7,
    reverbMix: 0.34,
    notes: [
      note("pad", 0, 53, 2.15, 0.18, 0.72),
      note("pad", 0.2, 60, 2.0, 0.16, 0.7),
      note("harp", 0, 65, 0.62, 0.25, 0.76, -0.3),
      note("harp", 0.18, 69, 0.64, 0.25, 0.78, -0.24),
      note("harp", 0.36, 71, 0.7, 0.26, 0.8, -0.18),
      note("celesta", 0.48, 77, 0.68, 0.24, 0.76, 0.24),
      note("celesta", 0.66, 81, 0.72, 0.25, 0.78, 0.28),
      note("celesta", 0.86, 83, 0.78, 0.26, 0.8, 0.32),
      note("flute", 0.92, 77, 0.52, 0.26, 0.78, -0.06),
      note("flute", 1.38, 84, 1.05, 0.28, 0.82, -0.06),
      note("harp", 1.38, 72, 1.0, 0.25, 0.78, -0.26),
      note("celesta", 1.46, 89, 0.96, 0.24, 0.8, 0.3),
    ],
  },
  // 5. Tender warm cello-register (bass + pad) & celesta/harp reconciliation (C minor -> Eb major)
  "stinger-milo-reveal": {
    durationSec: 2.65,
    filterStartHz: 1900,
    filterEndHz: 5800,
    filterQ: 0.65,
    reverbMix: 0.32,
    notes: [
      note("bass", 0, 48, 0.78, 0.26, 0.76),
      note("pad", 0, 60, 1.15, 0.16, 0.68),
      note("pad", 0, 63, 1.15, 0.15, 0.66),
      note("harp", 0.08, 67, 0.68, 0.22, 0.7, -0.26),
      note("celesta", 0.32, 79, 0.62, 0.22, 0.72, 0.24),
      note("bass", 0.76, 50, 0.54, 0.26, 0.76),
      note("harp", 0.78, 65, 0.62, 0.22, 0.72, -0.2),
      note("celesta", 0.96, 77, 0.58, 0.22, 0.72, 0.26),
      note("bass", 1.28, 51, 1.22, 0.28, 0.8),
      note("pad", 1.28, 63, 1.24, 0.18, 0.72),
      note("pad", 1.28, 67, 1.24, 0.17, 0.7),
      note("harp", 1.32, 70, 1.12, 0.24, 0.76, -0.24),
      note("celesta", 1.48, 79, 0.74, 0.23, 0.76, 0.28),
      note("celesta", 1.72, 82, 0.86, 0.24, 0.78, 0.32),
    ],
  },
};

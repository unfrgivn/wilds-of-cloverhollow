import {
  applyExpressionProsody,
  blipFrequency,
  expressionVoiceModifier,
  NEUTRAL_PROSODY,
  voiceForSpeaker,
  type BlipSynth,
  type VoiceExpression,
  type VoiceProfile,
} from "./voices";

export type VoiceTimbreInfo = {
  waveLabel: string;
  registerLabel: string;
  badge: string;
  medianHz: number;
};

export type VoiceGreetingStep = {
  offsetSec: number;
  blip: BlipSynth;
};

export type VoiceAuditionHandler = (speaker: string, expression: VoiceExpression) => boolean;

const GREETING_SYLLABLES = ["H", "e", "l", "o"] as const;
const BASE_OFFSETS_SEC = [0, 0.078, 0.156, 0.242] as const;

let voiceAuditionHandler: VoiceAuditionHandler | null = null;

function medianNoteHz(notes: readonly number[]): number {
  if (notes.length === 0) return 440;
  const sorted = [...notes].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const hi = sorted[mid] ?? 440;
  if (sorted.length % 2 === 1) return Number(hi.toFixed(1));
  const lo = sorted[mid - 1] ?? hi;
  return Number(((lo + hi) / 2).toFixed(1));
}

function waveDisplayLabel(wave: string): string {
  if (wave === "sine") return "Sine";
  if (wave === "square") return "Square";
  if (wave === "sawtooth") return "Sawtooth";
  return "Triangle";
}

function instrumentFeel(profile: VoiceProfile, medianHz: number): string {
  if (profile.glide !== undefined && profile.glide > 1.13) return "Purr-Chime";
  if (profile.glide !== undefined && profile.glide > 1.05) return "Piccolo";
  if (profile.harmonic !== undefined && profile.harmonic >= 1.4) return "Flute-Chime";
  const wave: string = profile.wave;
  if (wave === "sine") return "Ocarina";
  if (wave === "square") return "Music Box";
  if (wave === "sawtooth") return "Reed Horn";
  if (medianHz < 260) return "Warm Bassoon";
  if (medianHz >= 470) return "Alto Flute";
  return "Clarinet";
}

/**
 * Derives a truthful, human-readable musical timbre descriptor directly from a
 * speaker's synthesized `VoiceProfile` acoustics (`wave`, `notes`, `glide`, `harmonic`).
 */
export function describeVoiceTimbre(speaker: string): VoiceTimbreInfo {
  const profile = voiceForSpeaker(speaker);
  const medianHz = medianNoteHz(profile.notes);
  const waveLabel = waveDisplayLabel(profile.wave);
  const instrument = instrumentFeel(profile, medianHz);
  const registerLabel =
    profile.glide !== undefined && profile.glide > 1.13
      ? "Sweet"
      : medianHz >= 640
        ? "Sparkly"
        : medianHz >= 470
          ? "Bright"
          : medianHz >= 310
            ? "Warm"
            : "Deep";
  const badge =
    registerLabel === "Warm" && instrument.startsWith("Warm ")
      ? instrument
      : `${registerLabel} ${instrument}`;
  return { waveLabel, registerLabel, badge, medianHz };
}

/**
 * Builds a 4-syllable musical greeting cadence (`"H"`, `"e"`, `"l"`, `"o"`) shaped
 * live by the selected portrait expression's prosody and tempo scaling.
 */
export function buildVoiceGreetingCadence(
  speaker: string,
  expression: VoiceExpression,
): readonly VoiceGreetingStep[] {
  const mod = expressionVoiceModifier(expression);
  const prosody = applyExpressionProsody(NEUTRAL_PROSODY, expression);
  const steps: VoiceGreetingStep[] = [];
  for (let index = 0; index < GREETING_SYLLABLES.length; index += 1) {
    const char = GREETING_SYLLABLES[index] ?? "H";
    const blip = blipFrequency(speaker, index, char, prosody);
    if (blip === null) continue;
    const baseOffset = BASE_OFFSETS_SEC[index] ?? index * 0.08;
    steps.push({
      offsetSec: Number((baseOffset * mod.durationScale).toFixed(4)),
      blip,
    });
  }
  return steps;
}

/** Registers (or clears with `null`) the live Web Audio bridge for character voice auditions. */
export function registerVoiceAudition(handler: VoiceAuditionHandler | null): void {
  voiceAuditionHandler = handler;
}

/** Plays a 4-syllable expression-shaped greeting through the registered Web Audio handler. */
export function auditionCharacterVoice(
  speaker: string,
  expression: VoiceExpression,
): boolean {
  return voiceAuditionHandler !== null ? voiceAuditionHandler(speaker, expression) : false;
}

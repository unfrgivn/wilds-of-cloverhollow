import type { MusicTrack, SoundCue } from "../core";
import { soundCueRecipes, type AudioRecipe, type AudioSegment } from "./audio-recipes";
import { footstepSurfaceOf, isFootstepCue, varyFootstepRecipe } from "./footstep-foley";
import { blipFrequency, trackScaleNotes, type BlipSynth } from "./voices";

/** Picks the spoken dialogue character at `revealed`, falling back across punctuation/spaces. */
export function extractBlipChar(
  text: string | undefined,
  revealed: number | undefined,
): string | undefined {
  if (text === undefined || revealed === undefined || revealed <= 0) return undefined;
  const current = text[revealed - 1];
  const previous = revealed >= 2 ? text[revealed - 2] : undefined;
  return current !== undefined && /^[\s.,!?;:\u2014\u2013-]$/.test(current)
    ? previous
    : current;
}

/** Converts a synthesized voice blip into primary plus optional harmonic segments. */
export function voiceBlipSegments(
  blip: BlipSynth,
  duration: number,
  gain: number,
  attack: number,
  harmonicGainScale: number,
): AudioSegment[] {
  const segments: AudioSegment[] = [{
    wave: blip.wave,
    frequency: blip.frequency,
    endFrequency: blip.endFrequency,
    offset: 0,
    duration,
    gain,
    attack,
  }];
  if (blip.harmonic !== undefined) {
    segments.push({
      wave: "sine",
      frequency: blip.frequency * blip.harmonic,
      endFrequency:
        blip.endFrequency === undefined ? undefined : blip.endFrequency * blip.harmonic,
      offset: 0,
      duration: duration * 0.85,
      gain: gain * harmonicGainScale,
      attack,
    });
  }
  return segments;
}

/** Builds the quiet two-layer voice chirp used for ambient NPC chatter bubbles. */
export function ambientChatterSegments(speaker: string): AudioSegment[] | null {
  const blip = blipFrequency(speaker, speaker.length, speaker[0]);
  if (blip === null) return null;
  return voiceBlipSegments(blip, 0.038, blip.gain * 0.32, 0.004, 0.25);
}

/** Synthesizes scale-aligned menu cursor, battle-command, and confirm chimes for `track`. */
export function scaleChoiceRecipe(
  track: MusicTrack,
  cue: "choice-move" | "battle-command" | "choice-select",
  tick: number,
  choiceIndex?: number,
): AudioSegment[] {
  const scale = trackScaleNotes(track);
  if (cue === "choice-select") {
    const root = scale[0] ?? 523.25;
    const fifth = scale[3] ?? 783.99;
    return [
      { wave: "triangle", frequency: root, offset: 0, duration: 0.095, gain: 0.1 },
      { wave: "sine", frequency: fifth, offset: 0.045, duration: 0.115, gain: 0.075 },
    ];
  }
  const raw = choiceIndex ?? tick;
  const index = ((Math.trunc(raw) % scale.length) + scale.length) % scale.length;
  const note = scale[index] ?? 523.25;
  const isCommand = cue === "battle-command";
  return [
    {
      wave: "triangle", frequency: note, offset: 0,
      duration: isCommand ? 0.09 : 0.072, gain: isCommand ? 0.082 : 0.074, attack: 0.003,
    },
    {
      wave: "sine", frequency: note * 2, offset: 0,
      duration: isCommand ? 0.055 : 0.045, gain: 0.022, attack: 0.003,
    },
  ];
}

/** Scales every tone frequency and noise lowpass cutoff in `recipe` by `factor`. */
export function scaleRecipePitch(recipe: AudioRecipe, factor: number): AudioSegment[] {
  return recipe.map((segment) =>
    segment.wave === "noise"
      ? { ...segment, lowpass: segment.lowpass * factor }
      : {
          ...segment,
          frequency: segment.frequency * factor,
          endFrequency:
            segment.endFrequency === undefined ? undefined : segment.endFrequency * factor,
        },
  );
}

/** Resolves choice, footstep-surface, and static sound cue recipes for playback. */
export function resolveCueRecipe(
  cue: Exclude<SoundCue, "dialogue-blip">,
  track: MusicTrack,
  tick: number,
  choiceIndex?: number,
): AudioRecipe {
  if (cue === "choice-move" || cue === "battle-command" || cue === "choice-select") {
    return scaleChoiceRecipe(track, cue, tick, choiceIndex);
  }
  if (isFootstepCue(cue)) {
    return varyFootstepRecipe(footstepSurfaceOf(cue), tick);
  }
  return soundCueRecipes[cue];
}

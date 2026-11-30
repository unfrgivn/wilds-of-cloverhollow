import type { MusicTrack } from "../core";
import {
  battleTensionNotes, lanternShimmerNote, nextBarAdaptiveState, TENSION_PERCUSSION_BOOST,
} from "./music-mix";
import { phraseDynamics, rampParam, type ScheduledNote } from "./music-synth";
import type { InstrumentVoice, PlayableTrack, Score } from "./scores";

export type CompiledScore = {
  score: Score; totalSteps: number; stepSeconds: number; byStep: Map<number, ScheduledNote[]>;
};

export type TrackChannel = {
  gain: GainNode; voiceTargets: Readonly<Record<InstrumentVoice, AudioNode>>;
  lanternGain: GainNode; lanternTarget: AudioNode; tensionGain: GainNode;
  panners: StereoPannerNode[];
};

export type StepScheduleInput = {
  compiled: CompiledScore;
  channel: TrackChannel;
  currentTrack: MusicTrack;
  currentStep: number;
  loopCount: number;
  nextStepTime: number;
  desiredLantern: boolean;
  committedLantern: boolean;
  desiredTension: boolean;
  committedTension: boolean;
  scheduleVoice: (target: AudioNode, note: ScheduledNote, start: number, duration: number) => void;
};

export type StepScheduleResult = {
  currentStep: number;
  loopCount: number;
  nextStepTime: number;
  committedLantern: boolean;
  committedTension: boolean;
};

export const DUCK_FILTER_OPEN_HZ = 18000;
export const DUCK_FILTER_DUCKED_HZ = 2600;
export const FRESH_START_TRACKS: ReadonlySet<PlayableTrack> = new Set([
  "title", "taco", "battle", "boss", "encore", "talk", "hearts", "mystery", "morning",
]);
const SPARKLE_VELOCITY_SCALE = 0.16;

export function duckFilterCutoff(duck: boolean): number {
  return duck ? DUCK_FILTER_DUCKED_HZ : DUCK_FILTER_OPEN_HZ;
}

export function resumeBarStep(
  track: PlayableTrack, savedStep: number | undefined, totalSteps: number, stepsPerBar: number,
): number {
  if (
    FRESH_START_TRACKS.has(track) || savedStep === undefined || !Number.isFinite(savedStep) ||
    !Number.isFinite(totalSteps) || totalSteps <= 0 ||
    !Number.isFinite(stepsPerBar) || stepsPerBar <= 0
  ) return 0;
  const wrapped = ((Math.floor(savedStep) % totalSteps) + totalSteps) % totalSteps;
  return Math.floor(wrapped / stepsPerBar) * stepsPerBar;
}

export function isPlayableTrack(track: MusicTrack): track is PlayableTrack {
  return track !== "silent";
}

export function compileScore(score: Score): CompiledScore {
  const totalSteps = score.stepsPerBar * score.bars;
  const byStep = new Map<number, ScheduledNote[]>();
  for (const track of score.tracks) {
    for (const [step, midi, durationSteps, velocity] of track.notes) {
      const key = Math.floor(step);
      let list = byStep.get(key);
      if (list === undefined) { list = []; byStep.set(key, list); }
      list.push({ voice: track.voice, gain: track.gain, midi, durationSteps, velocity });
    }
  }
  return { score, totalSteps, stepSeconds: 60 / score.bpm / 4, byStep };
}

export function scheduleScoreStep(input: StepScheduleInput): StepScheduleResult {
  const { compiled, channel, currentTrack, scheduleVoice } = input;
  let { currentStep, loopCount, nextStepTime, committedLantern, committedTension } = input;
  const stepsPerBar = compiled.score.stepsPerBar;
  const stepInBar = currentStep % stepsPerBar;
  const barIndex = Math.floor(currentStep / stepsPerBar) + loopCount * compiled.score.bars;

  const nextLantern = nextBarAdaptiveState(committedLantern, input.desiredLantern, stepInBar, true);
  if (nextLantern !== committedLantern) {
    committedLantern = nextLantern;
    rampParam(channel.lanternGain.gain, committedLantern ? 1 : 0, nextStepTime, 0.45);
  }
  const nextTension = nextBarAdaptiveState(
    committedTension, input.desiredTension, stepInBar, false,
  );
  if (nextTension !== committedTension) {
    committedTension = nextTension;
    rampParam(channel.tensionGain.gain, committedTension ? 1 : 0, nextStepTime, 0.25);
  }

  const events = compiled.byStep.get(currentStep);
  if (events !== undefined) {
    for (const note of events) {
      const dynamics = phraseDynamics(
        currentStep, compiled.totalSteps, loopCount, note.voice, note.midi,
      );
      const noteStart = nextStepTime + dynamics.microDelaySec;
      const noteDuration = note.durationSteps * compiled.stepSeconds;
      const tensionScale =
        committedTension && (note.voice === "shaker" || note.voice === "woodblock")
          ? TENSION_PERCUSSION_BOOST
          : 1;
      const shapedVelocity = note.velocity * dynamics.gainScale * tensionScale;
      scheduleVoice(
        channel.voiceTargets[note.voice],
        { ...note, velocity: shapedVelocity },
        noteStart,
        noteDuration,
      );
      if (dynamics.sparkleMidi !== null) {
        scheduleVoice(
          channel.voiceTargets.celesta,
          {
            voice: "celesta",
            gain: note.gain,
            midi: dynamics.sparkleMidi,
            durationSteps: note.durationSteps,
            velocity: shapedVelocity * SPARKLE_VELOCITY_SCALE,
          },
          noteStart + 0.012,
          noteDuration,
        );
      }
    }
  }
  if (isPlayableTrack(currentTrack)) {
    if (committedTension) {
      for (const extra of battleTensionNotes(currentTrack, stepInBar, stepsPerBar, barIndex)) {
        scheduleVoice(
          channel.tensionGain, extra, nextStepTime, extra.durationSteps * compiled.stepSeconds,
        );
      }
    }
    if (committedLantern) {
      const shimmer = lanternShimmerNote(currentTrack, stepInBar, stepsPerBar, barIndex);
      if (shimmer !== null) {
        scheduleVoice(
          channel.lanternTarget, shimmer, nextStepTime,
          shimmer.durationSteps * compiled.stepSeconds,
        );
      }
    }
  }
  nextStepTime += compiled.stepSeconds;
  const nextStep = currentStep + 1;
  if (nextStep >= compiled.totalSteps) {
    currentStep = 0;
    loopCount += 1;
  } else {
    currentStep = nextStep;
  }
  return { currentStep, loopCount, nextStepTime, committedLantern, committedTension };
}

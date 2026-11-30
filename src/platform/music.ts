import type { MusicTrack } from "../core";
import { JOURNAL_DUCK_GAIN, JOURNAL_FILTER_HZ } from "./music-mix";
import {
  compileScore, DUCK_FILTER_DUCKED_HZ, DUCK_FILTER_OPEN_HZ, duckFilterCutoff, FRESH_START_TRACKS,
  isPlayableTrack, resumeBarStep, scheduleScoreStep, type CompiledScore, type TrackChannel,
} from "./music-scheduler";
import {
  phraseDynamics, rampParam, scheduleInstrumentNote, VOICE_PAN,
  type PhraseDynamics, type ScheduledNote,
} from "./music-synth";
import { scores, type InstrumentVoice, type PlayableTrack } from "./scores";

export {
  DUCK_FILTER_DUCKED_HZ, DUCK_FILTER_OPEN_HZ, duckFilterCutoff, FRESH_START_TRACKS,
  phraseDynamics, resumeBarStep, VOICE_PAN, type PhraseDynamics,
};

export type MusicPlayer = {
  setState: (next: {
    track: MusicTrack; duck: boolean; journalWarm?: boolean;
    lanternLayer?: boolean; tensionLayer?: boolean;
  }) => void;
  setMix: (next: { active: boolean; gain: number }) => void;
  isPlaying: () => boolean; sync: () => void;
};

const INTERVAL_MS = 50; const LOOKAHEAD_SEC = 0.12; const CROSSFADE_SEC = 0.55;
const DUCK_RAMP_SEC = 0.3; const DUCK_GAIN = 0.55; const DUCK_FILTER_Q = 0.55;

export function createMusicPlayer(context: AudioContext, destination: AudioNode): MusicPlayer {
  const compiled = new Map<PlayableTrack, CompiledScore>();
  const getCompiled = (track: PlayableTrack): CompiledScore => {
    const existing = compiled.get(track);
    if (existing !== undefined) return existing;
    const built = compileScore(scores[track]); compiled.set(track, built); return built;
  };

  let noiseBuffer: AudioBuffer | null = null;
  const getNoise = (): AudioBuffer => {
    if (noiseBuffer !== null) return noiseBuffer;
    const length = Math.max(1, Math.floor(context.sampleRate * 0.25));
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) channel[index] = Math.random() * 2 - 1;
    return noiseBuffer;
  };

  const masterGain = context.createGain(); masterGain.gain.value = 0;
  const duckGain = context.createGain(); duckGain.gain.value = 1;
  let duckFilter: BiquadFilterNode | null = null;
  if (typeof context.createBiquadFilter === "function") {
    duckFilter = context.createBiquadFilter(); duckFilter.type = "lowpass";
    duckFilter.Q.value = DUCK_FILTER_Q; duckFilter.frequency.value = DUCK_FILTER_OPEN_HZ;
    duckGain.connect(duckFilter).connect(masterGain);
  } else duckGain.connect(masterGain);
  masterGain.connect(destination);

  const savedSteps = new Map<PlayableTrack, number>();
  let currentTrack: MusicTrack = "silent"; let currentDuck = false;
  let currentJournalWarm = false; let desiredLantern = false; let committedLantern = false;
  let desiredTension = false; let committedTension = false;
  let mixActive = false; let mixGain = 0; let lastMasterTarget = -1;
  let trackChannel: TrackChannel | null = null; let activeCompiled: CompiledScore | null = null;
  let currentStep = 0; let loopCount = 0; let nextStepTime = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  const createTrackChannel = (now: number, fadeInSec: number): TrackChannel => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + fadeInSec);
    gain.connect(duckGain);

    const panners: StereoPannerNode[] = [];
    const supportsPan = typeof context.createStereoPanner === "function";
    const targetFor = (voice: InstrumentVoice): AudioNode => {
      const pan = VOICE_PAN[voice];
      if (!supportsPan || pan === 0) return gain;
      const panner = context.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      panner.connect(gain);
      panners.push(panner);
      return panner;
    };

    const lanternGain = context.createGain();
    lanternGain.gain.setValueAtTime(committedLantern ? 1 : 0, now);
    lanternGain.connect(gain);
    let lanternTarget: AudioNode = lanternGain;
    if (supportsPan) {
      const lanternPanner = context.createStereoPanner();
      lanternPanner.pan.setValueAtTime(0.26, now);
      lanternPanner.connect(lanternGain);
      panners.push(lanternPanner);
      lanternTarget = lanternPanner;
    }

    const tensionGain = context.createGain();
    tensionGain.gain.setValueAtTime(committedTension ? 1 : 0, now);
    tensionGain.connect(gain);

    const voiceTargets: Readonly<Record<InstrumentVoice, AudioNode>> = {
      piano: targetFor("piano"), celesta: targetFor("celesta"),
      marimba: targetFor("marimba"), harp: targetFor("harp"),
      flute: targetFor("flute"), bass: targetFor("bass"),
      pad: targetFor("pad"), chip: targetFor("chip"),
      shaker: targetFor("shaker"), woodblock: targetFor("woodblock"),
    };
    return { gain, voiceTargets, lanternGain, lanternTarget, tensionGain, panners };
  };

  const scheduleVoice = (
    target: AudioNode, note: ScheduledNote, start: number, duration: number,
  ): void => { scheduleInstrumentNote(context, target, note, start, duration, getNoise); };

  const canRun = (): boolean =>
    context.state === "running" && mixActive && isPlayableTrack(currentTrack);

  const fadeOutChannel = (channel: TrackChannel | null): void => {
    if (channel === null) return;
    rampParam(channel.gain.gain, 0, context.currentTime, CROSSFADE_SEC);
    setTimeout(() => {
      for (const panner of channel.panners) panner.disconnect();
      channel.lanternGain.disconnect();
      channel.tensionGain.disconnect();
      channel.gain.disconnect();
    }, Math.ceil((CROSSFADE_SEC + 0.15) * 1000));
  };

  const stopScheduler = (): void => {
    if (timer !== null) { clearInterval(timer); timer = null; }
  };

  const tickScheduler = (): void => {
    if (!canRun() || activeCompiled === null || trackChannel === null) { stopScheduler(); return; }
    const now = context.currentTime;
    if (nextStepTime < now - 0.1) nextStepTime = now + 0.03;
    const horizon = now + LOOKAHEAD_SEC;
    while (nextStepTime < horizon) {
      const next = scheduleScoreStep({
        compiled: activeCompiled, channel: trackChannel, currentTrack, currentStep, loopCount,
        nextStepTime, desiredLantern, committedLantern, desiredTension, committedTension,
        scheduleVoice,
      });
      currentStep = next.currentStep; loopCount = next.loopCount; nextStepTime = next.nextStepTime;
      committedLantern = next.committedLantern; committedTension = next.committedTension;
    }
  };

  const startStepFor = (track: PlayableTrack, score: CompiledScore): number =>
    resumeBarStep(track, savedSteps.get(track), score.totalSteps, score.score.stepsPerBar);

  const sync = (): void => {
    const now = context.currentTime;
    const targetGain = mixActive && isPlayableTrack(currentTrack) ? mixGain : 0;
    if (targetGain !== lastMasterTarget) {
      lastMasterTarget = targetGain;
      rampParam(masterGain.gain, targetGain, now, 0.12);
    }
    if (!canRun()) { stopScheduler(); return; }
    if (trackChannel === null && isPlayableTrack(currentTrack)) {
      activeCompiled = getCompiled(currentTrack);
      committedLantern = desiredLantern;
      committedTension = desiredTension;
      trackChannel = createTrackChannel(now, 0.2);
      currentStep = startStepFor(currentTrack, activeCompiled);
      loopCount = 0;
      nextStepTime = now + 0.04;
    }
    if (timer === null) {
      nextStepTime = now + 0.04;
      tickScheduler();
      timer = setInterval(tickScheduler, INTERVAL_MS);
    }
  };

  return {
    setState: (next) => {
      const nextJournalWarm = next.journalWarm ?? false;
      if (next.duck !== currentDuck || nextJournalWarm !== currentJournalWarm) {
        currentDuck = next.duck;
        currentJournalWarm = nextJournalWarm;
        const now = context.currentTime;
        const targetDuckGain = currentJournalWarm
          ? JOURNAL_DUCK_GAIN
          : currentDuck ? DUCK_GAIN : 1;
        rampParam(duckGain.gain, targetDuckGain, now, DUCK_RAMP_SEC);
        if (duckFilter !== null) {
          const targetCutoff = currentJournalWarm
            ? JOURNAL_FILTER_HZ
            : duckFilterCutoff(currentDuck);
          rampParam(duckFilter.frequency, targetCutoff, now, DUCK_RAMP_SEC);
        }
      }
      const nextLantern = next.lanternLayer ?? false;
      if (desiredLantern && !nextLantern) {
        desiredLantern = false;
        committedLantern = false;
        if (trackChannel !== null) {
          rampParam(trackChannel.lanternGain.gain, 0, context.currentTime, 0.4);
        }
      } else {
        desiredLantern = nextLantern;
      }
      desiredTension = next.tensionLayer ?? false;

      if (next.track === currentTrack) { sync(); return; }
      if (isPlayableTrack(currentTrack) && !FRESH_START_TRACKS.has(currentTrack)) {
        savedSteps.set(currentTrack, currentStep);
      }
      const hadTrack = trackChannel !== null;
      fadeOutChannel(trackChannel);
      trackChannel = null;
      currentTrack = next.track;
      activeCompiled = isPlayableTrack(currentTrack) ? getCompiled(currentTrack) : null;
      currentStep =
        isPlayableTrack(currentTrack) && activeCompiled !== null
          ? startStepFor(currentTrack, activeCompiled)
          : 0;
      loopCount = 0;
      if (canRun() && activeCompiled !== null) {
        const now = context.currentTime;
        committedLantern = desiredLantern;
        committedTension = desiredTension;
        trackChannel = createTrackChannel(now, hadTrack ? CROSSFADE_SEC : 0.2);
        nextStepTime = now + 0.04;
      }
      sync();
    },
    setMix: (next) => { mixActive = next.active; mixGain = next.gain; sync(); },
    isPlaying: () => canRun(),
    sync,
  };
}

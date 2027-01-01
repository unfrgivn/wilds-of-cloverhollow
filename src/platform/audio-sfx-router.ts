import { isStingerCue, type MusicTrack, type SoundCue } from "../core";
import {
  ambientChatterSegments, createNoiseBuffer, resolveCueRecipe, scheduleRecipe, voiceBlipSegments,
} from "./audio-playback";
import {
  effectRecipes, type AudioRecipe, type AudioSegment, type CompanionAudioEffect,
} from "./audio-recipes";
import { gainForAudioLevel, type AudioLevel } from "./audio-settings";
import { footstepSurfaceOf, isFootstepCue, type FootstepClipBank } from "./footstep-foley";
import { playStinger, registerStingerAudition, type StingerId } from "./stingers";
import { buildVoiceGreetingCadence, registerVoiceAudition } from "./voice-audition";
import type { VoiceExpression } from "./voices";

export type SoundLogEntry = { tick: number; cue: SoundCue; played: boolean };
export type SoundPlayContext = {
  speaker?: string | null; text?: string; revealed?: number;
  choiceIndex?: number; expression?: VoiceExpression; inPause?: boolean;
};
// WebKit adds "interrupted" (no gesture yet, or the audio session was taken)
// to the standard states, so the DOM type doesn't cover what it reports.
export type AudioState = "running" | "suspended" | "interrupted" | "closed" | "unavailable";

export type AudioSfxRouterDeps = {
  getContext: () => AudioContext | null; getMaster: () => GainNode | null;
  getFootstepBank: () => FootstepClipBank | null; getTrack: () => MusicTrack;
  isMuted: () => boolean; getLevel: () => AudioLevel;
  isPageVisible: () => boolean; unlock: () => void;
  dialogueBlipRecipe: (tick: number, info?: SoundPlayContext) => AudioSegment[] | null;
};

export type AudioSfxRouter = {
  play: (cue: SoundCue, tick: number, info?: SoundPlayContext) => SoundLogEntry;
  playSoundCue: (cue: SoundCue, tick: number, info?: SoundPlayContext) => boolean;
  playCompanionEffect: (effect: CompanionAudioEffect) => void;
  playAmbientChatter: (speaker: string) => void;
  effects: () => readonly CompanionAudioEffect[]; clearEffects: () => void;
  log: () => SoundLogEntry[]; registerAuditions: () => void; disposeAuditions: () => void;
};

/** Normalizes WebAudio's context state (including WebKit's "interrupted") into AudioState. */
export function audioContextStateOf(audio: AudioContext | null): AudioState {
  if (audio === null) return "unavailable";
  const state: string = audio.state;
  return state === "running" || state === "closed" || state === "interrupted" ? state : "suspended";
}

/** Returns true when a foregrounded page should resume a suspended or interrupted audio context. */
export function shouldResumeAudioOnVisible(hidden: boolean, state: AudioState): boolean {
  return !hidden && (state === "interrupted" || state === "suspended");
}

export type ClockReading = { wallMs: number; audioSec: number };

/**
 * Whether a context that claims to be running has stopped. iOS can stop the audio unit under it:
 * the state stays "running" while `currentTime` stands still (WebKit bugs 263627 and 276687).
 */
export function audioClockStalled(before: ClockReading, now: ClockReading): boolean {
  const wallSec = (now.wallMs - before.wallMs) / 1000;
  return wallSec >= 1 && now.audioSec - before.audioSec < wallSec * 0.1;
}

/** Synthesizes and schedules one sound cue onto the running WebAudio master bus. */
export function dispatchSoundCue(
  audio: AudioContext, master: GainNode, noiseBuffer: (ctx: AudioContext) => AudioBuffer,
  footstepBank: FootstepClipBank | null, track: MusicTrack, cue: SoundCue, tick: number,
  dialogueBlipRecipe: (t: number, ctx?: SoundPlayContext) => AudioSegment[] | null,
  info?: SoundPlayContext,
): boolean {
  if (isStingerCue(cue)) { playStinger(audio, master, noiseBuffer, cue); return true; }
  if (isFootstepCue(cue) && footstepBank?.play(footstepSurfaceOf(cue), master, tick) === true) {
    return true;
  }
  const recipe: AudioRecipe | null = cue === "dialogue-blip"
    ? dialogueBlipRecipe(tick, info)
    : resolveCueRecipe(cue, track, tick, info?.choiceIndex);
  if (recipe !== null) scheduleRecipe(audio, master, noiseBuffer, recipe);
  return true;
}

/** Schedules one companion/UI procedural audio effect onto the running WebAudio master bus. */
export function dispatchCompanionEffect(
  audio: AudioContext, master: GainNode, noiseBuffer: (ctx: AudioContext) => AudioBuffer,
  effect: CompanionAudioEffect,
): void {
  scheduleRecipe(audio, master, noiseBuffer, effectRecipes[effect]);
}

/** Creates the stateful SFX cue, companion-effect, ambient chatter, and audition router. */
export function createAudioSfxRouter(deps: AudioSfxRouterDeps): AudioSfxRouter {
  let noise: AudioBuffer | null = null;
  const entries: SoundLogEntry[] = [];
  const playedEffects: CompanionAudioEffect[] = [];

  // One shared quarter second of white noise; segments are shorter and just play its head.
  const noiseBuffer = (audio: AudioContext): AudioBuffer => (noise ??= createNoiseBuffer(audio));

  const runningBus = (): { audio: AudioContext; master: GainNode } | null => {
    const audio = deps.getContext();
    const master = deps.getMaster();
    return audio !== null && master !== null && audioContextStateOf(audio) === "running"
      ? { audio, master } : null;
  };

  const record = (tick: number, cue: SoundCue, played: boolean): SoundLogEntry => {
    const entry = { tick, cue, played };
    entries.push(entry);
    if (entries.length > 120) entries.shift();
    return entry;
  };

  const playSoundCue = (cue: SoundCue, tick: number, info?: SoundPlayContext): boolean => {
    if (deps.isMuted()) return false;
    deps.unlock();
    const bus = runningBus();
    return bus !== null && dispatchSoundCue(
      bus.audio, bus.master, noiseBuffer, deps.getFootstepBank(), deps.getTrack(),
      cue, tick, deps.dialogueBlipRecipe, info,
    );
  };

  const playCompanionEffect = (effect: CompanionAudioEffect): void => {
    if (deps.isMuted()) return;
    deps.unlock();
    const bus = runningBus();
    if (bus === null) return;
    dispatchCompanionEffect(bus.audio, bus.master, noiseBuffer, effect);
    playedEffects.push(effect);
    if (playedEffects.length > 64) playedEffects.shift();
  };

  const playAmbientChatter = (speaker: string): void => {
    if (deps.isMuted() || !deps.isPageVisible()) return;
    const bus = runningBus();
    const segs = bus === null ? null : ambientChatterSegments(speaker);
    if (bus !== null && segs !== null) scheduleRecipe(bus.audio, bus.master, noiseBuffer, segs);
  };

  const registerAuditions = (): void => {
    registerStingerAudition((id: StingerId): boolean => {
      const played = playSoundCue(id, 0); record(0, id, played); return played;
    });
    registerVoiceAudition((speaker: string, expression: VoiceExpression): boolean => {
      if (deps.isMuted() || gainForAudioLevel(deps.getLevel()) <= 0) return false;
      deps.unlock();
      const bus = runningBus();
      if (bus === null) return false;
      const now = bus.audio.currentTime;
      for (const step of buildVoiceGreetingCadence(speaker, expression)) {
        const segs = voiceBlipSegments(step.blip, step.blip.duration, step.blip.gain, 0.003, 0.3);
        scheduleRecipe(bus.audio, bus.master, noiseBuffer, segs, now + step.offsetSec);
      }
      return true;
    });
  };

  return {
    play: (cue, tick, info) => record(tick, cue, playSoundCue(cue, tick, info)),
    playSoundCue, playCompanionEffect, playAmbientChatter,
    effects: () => playedEffects.slice(), clearEffects: () => { playedEffects.length = 0; },
    log: () => entries.slice(), registerAuditions,
    disposeAuditions: () => { registerStingerAudition(null); registerVoiceAudition(null); },
  };
}

import { trackTitles, type AmbienceBed, type MusicTrack, type SoundCue,
  type SoundtrackState } from "../core";
import { DEFAULT_AUDIO_LEVEL, DEFAULT_MUSIC_LEVEL, gainForAmbienceLevel, gainForAudioLevel,
  gainForMusicLevel, readAudioPreferences, writeAudioPreferences,
  type AudioLevel } from "./audio-settings";
import { createAmbiencePlayer, type AmbiencePlayer } from "./ambience";
import { createAudioOutputGraph, extractBlipChar, voiceBlipSegments } from "./audio-playback";
import { effectRecipe, soundCueRecipe, type AudioRecipe, type AudioSegment,
  type CompanionAudioEffect } from "./audio-recipes";
import { audioClockStalled, audioContextStateOf, createAudioSfxRouter, dispatchCompanionEffect,
  dispatchSoundCue, shouldResumeAudioOnVisible, type AudioSfxRouter, type AudioSfxRouterDeps,
  type AudioState, type ClockReading, type SoundLogEntry,
  type SoundPlayContext } from "./audio-sfx-router";
import { createFootstepClipBank, type FootstepClipBank } from "./footstep-foley";
import { createMusicPlayer, type MusicPlayer } from "./music";
import { AMBIENCE_OPEN_FILTER_HZ, DUCK_FILTER_HZ, NORMAL_DUCK_GAIN, OPEN_FILTER_HZ,
  projectMusicMix, type MusicAdaptiveState } from "./music-mix";
import { createPreferenceStore } from "./preference-store";
import { applyExpressionProsody, blipFrequency, dialogueProsody } from "./voices";
import { resolveSoundtrackWeather, type ActiveWeatherKind } from "./weather-ambience";
export { audioClockStalled, audioContextStateOf, createAudioSfxRouter, dispatchCompanionEffect,
  dispatchSoundCue,
  effectRecipe, projectMusicMix, resolveSoundtrackWeather, shouldResumeAudioOnVisible,
  soundCueRecipe, type AudioRecipe, type AudioSegment, type AudioSfxRouter,
  type AudioSfxRouterDeps, type AudioState, type CompanionAudioEffect, type MusicAdaptiveState,
  type SoundLogEntry, type SoundPlayContext };
export type MusicDebugInfo = {
  track: MusicTrack; ambience: AmbienceBed; weather: ActiveWeatherKind;
  duck: boolean; title: string; playing: boolean; muted: boolean;
  level: AudioLevel; ambienceMuted: boolean;
  adaptive: {
    journalWarm: boolean; lanternLayer: boolean; tensionLayer: boolean; filterCutoffHz: number;
  };
};
const DEFAULT_ADAPTIVE_STATE: MusicAdaptiveState = {
  journalWarm: false, lanternLayer: false, tensionLayer: false,
  filterCutoffHz: OPEN_FILTER_HZ, duckGain: 1,
  ambienceFilterHz: AMBIENCE_OPEN_FILTER_HZ, ambienceGainScale: 1,
};
export type AudioController = {
  play: (cue: SoundCue, tick: number, context?: SoundPlayContext) => SoundLogEntry;
  playAmbientChatter: (speaker: string) => void;
  playEffect: (effect: CompanionAudioEffect) => void;
  effects: () => readonly CompanionAudioEffect[]; clearEffects: () => void;
  toggle: () => void; muted: () => boolean;
  setLevel: (level: AudioLevel) => void; level: () => AudioLevel;
  setSoundtrack: (next: SoundtrackState, adaptive?: MusicAdaptiveState) => void;
  setWeather: (weather: ActiveWeatherKind) => void; setFountain: (nearness: number) => void;
  toggleMusic: () => void; musicMuted: () => boolean;
  setMusicLevel: (level: AudioLevel) => void; musicLevel: () => AudioLevel;
  toggleAmbience: () => void; ambienceMuted: () => boolean;
  music: () => MusicDebugInfo; log: () => SoundLogEntry[];
  state: () => AudioState; clock: () => number; dispose: () => void;
};
const preferenceKey = "cloverhollow-audio";

// The context is made at boot and resumed at every chance: browsers keep it
// suspended until a key, click, or tap (a gamepad press never counts), while
// the iOS app's web view lets it run at once (Capacitor clears
// `mediaTypesRequiringUserActionForPlayback`), so a pad-only player there
// hears the game from the start. WebKit's default `ambient` session lets the
// ring/silent switch mute it, as a game's sound should.
export function createAudio(
  onStateChange: (state: AudioState) => void = () => undefined,
): AudioController {
  let muted = false; let level: AudioLevel = DEFAULT_AUDIO_LEVEL;
  let musicMuted = false; let musicLevel: AudioLevel = DEFAULT_MUSIC_LEVEL;
  let ambienceMuted = false;
  let soundtrack: SoundtrackState = {
    track: "silent", ambience: "none", duck: false, title: trackTitles.silent,
  };
  let adaptiveState: MusicAdaptiveState = DEFAULT_ADAPTIVE_STATE;
  let currentWeather: ActiveWeatherKind = "clear";
  const store = createPreferenceStore(preferenceKey);
  let context: AudioContext | null = null; let master: GainNode | null = null;
  let musicPlayer: MusicPlayer | null = null; let ambiencePlayer: AmbiencePlayer | null = null;
  let footstepBank: FootstepClipBank | null = null;

  const pageVisible = (): boolean => typeof document === "undefined" || !document.hidden;

  const syncPlayers = (): void => {
    const visible = pageVisible();
    musicPlayer?.setMix({
      active: visible && !muted && !musicMuted, gain: gainForMusicLevel(musicLevel),
    });
    ambiencePlayer?.setMix({
      active: visible && !muted && !ambienceMuted, gain: gainForAmbienceLevel(musicLevel),
    });
  };

  const persist = (): void => {
    void store.save(writeAudioPreferences({ muted, level, musicMuted, musicLevel, ambienceMuted }));
  };
  const commitPref = (update: () => void): void => {
    store.markDirty(); update();
    if (store.isLoaded()) persist();
  };
  const applyLevel = (next: AudioLevel): void => {
    level = next;
    if (master !== null) master.gain.value = gainForAudioLevel(level);
  };

  const toggle = (): void => commitPref(() => { muted = !muted; syncPlayers(); });
  const setLevel = (next: AudioLevel): void => commitPref(() => applyLevel(next));
  const toggleMusic = (): void => commitPref(() => { musicMuted = !musicMuted; syncPlayers(); });
  const setMusicLevel = (next: AudioLevel): void =>
    commitPref(() => { musicLevel = next; syncPlayers(); });
  const toggleAmbience = (): void =>
    commitPref(() => { ambienceMuted = !ambienceMuted; syncPlayers(); });

  const syncSoundtrackPlayers = (): void => {
    musicPlayer?.setState({
      track: soundtrack.track, duck: soundtrack.duck,
      journalWarm: adaptiveState.journalWarm, lanternLayer: adaptiveState.lanternLayer,
      tensionLayer: adaptiveState.tensionLayer,
    });
    ambiencePlayer?.setBed(soundtrack.ambience);
    ambiencePlayer?.setWarmFilter(adaptiveState.journalWarm);
  };

  const setSoundtrack = (next: SoundtrackState, adaptive?: MusicAdaptiveState): void => {
    const nextAdaptive: MusicAdaptiveState = adaptive ?? {
      ...DEFAULT_ADAPTIVE_STATE,
      filterCutoffHz: next.duck ? DUCK_FILTER_HZ : OPEN_FILTER_HZ,
      duckGain: next.duck ? NORMAL_DUCK_GAIN : 1,
    };
    if (
      next.track === soundtrack.track && next.ambience === soundtrack.ambience &&
      next.duck === soundtrack.duck && nextAdaptive.journalWarm === adaptiveState.journalWarm &&
      nextAdaptive.lanternLayer === adaptiveState.lanternLayer &&
      nextAdaptive.tensionLayer === adaptiveState.tensionLayer
    ) return;
    soundtrack = next; adaptiveState = nextAdaptive; syncSoundtrackPlayers();
  };

  const setWeather = (next: ActiveWeatherKind): void => {
    if (next === currentWeather) return;
    currentWeather = next; ambiencePlayer?.setWeather(next);
  };

  const ensureContext = (): AudioContext | null => {
    if (context !== null) return context;
    const Constructor = globalThis.AudioContext;
    if (Constructor === undefined) return null;
    context = new Constructor();
    const graph = createAudioOutputGraph(context, gainForAudioLevel(level));
    master = graph.master;
    musicPlayer = createMusicPlayer(context, graph.musicOutput);
    ambiencePlayer = createAmbiencePlayer(context, graph.ambienceOutput);
    footstepBank = createFootstepClipBank(context);
    syncSoundtrackPlayers(); ambiencePlayer.setWeather(currentWeather); syncPlayers();
    return context;
  };

  let reading: ClockReading | null = null;
  const clockStalled = (audio: AudioContext): boolean => {
    const now = { wallMs: performance.now(), audioSec: audio.currentTime };
    if (reading !== null && now.wallMs - reading.wallMs < 1000) return false;
    const stalled = reading !== null && audioClockStalled(reading, now);
    reading = stalled ? null : now;
    return stalled;
  };

  const unlock = (): void => {
    const audio = ensureContext();
    // A refused resume (no gesture yet) rejects in some browsers; the next gesture or cue retries.
    const state = audioContextStateOf(audio);
    if (audio !== null && state !== "running" && state !== "closed") {
      audio.resume().then(() => syncPlayers()).catch(() => undefined);
    } else if (audio !== null && state === "running" && clockStalled(audio)) {
      // Resuming a context that says it is running does nothing, so it is suspended first.
      audio.suspend().then(() => audio.resume()).then(() => syncPlayers()).catch(() => undefined);
    }
  };

  const dialogueBlipRecipe = (tick: number, info?: SoundPlayContext): AudioSegment[] | null => {
    if (info?.inPause === true) return null;
    const text = info?.text; const revealed = info?.revealed;
    const char = extractBlipChar(text, revealed);
    const prosody = applyExpressionProsody(dialogueProsody(text, revealed), info?.expression);
    const blip = blipFrequency(info?.speaker ?? null, revealed ?? tick, char, prosody);
    return blip === null ? null : voiceBlipSegments(blip, blip.duration, blip.gain, 0.002, 0.28);
  };

  const sfx = createAudioSfxRouter({
    getContext: () => context, getMaster: () => master, getFootstepBank: () => footstepBank,
    getTrack: () => soundtrack.track, isMuted: () => muted, getLevel: () => level,
    isPageVisible: pageVisible, unlock, dialogueBlipRecipe,
  });

  let hasUserGesture = false;
  const unlockFromGesture = (): void => { hasUserGesture = true; unlock(); };
  // Left running in the background, iOS can hand the context back silent, so it is put down
  // on the way out and picked up on the way in.
  const handleVisible = (): void => {
    reading = null;
    if (document.hidden && context !== null && context.state === "running") {
      // Back before the suspend finished: nothing else would pick it up again.
      context.suspend().then(() => { if (pageVisible()) unlock(); }).catch(() => undefined);
    }
    const current = audioContextStateOf(context);
    if (shouldResumeAudioOnVisible(document.hidden, current) &&
      (current === "interrupted" || hasUserGesture)) unlock();
    syncPlayers();
  };

  const booted = ensureContext();
  if (booted === null) onStateChange(audioContextStateOf(booted));
  else {
    if (audioContextStateOf(booted) === "running") hasUserGesture = true;
    booted.addEventListener("statechange", () => {
      reading = null;
      if (audioContextStateOf(booted) === "running") hasUserGesture = true;
      syncPlayers(); onStateChange(audioContextStateOf(booted));
    });
    onStateChange(audioContextStateOf(booted)); unlock();
  }
  window.addEventListener("pointerdown", unlockFromGesture, { passive: true });
  window.addEventListener("touchstart", unlockFromGesture, { passive: true });
  window.addEventListener("keydown", (event) => {
    unlockFromGesture();
    if (
      !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
      event.code === "KeyM" && !event.shiftKey &&
      !(event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null)
    ) toggle();
  });
  document.addEventListener("visibilitychange", handleVisible);
  window.addEventListener("pageshow", handleVisible);
  void store.load((value) => {
    if (store.isDirty()) persist();
    else {
      const preferences = readAudioPreferences(value);
      muted = preferences.muted; applyLevel(preferences.level);
      musicMuted = preferences.musicMuted; musicLevel = preferences.musicLevel;
      ambienceMuted = preferences.ambienceMuted; syncPlayers();
    }
  });
  sfx.registerAuditions();

  return {
    play: sfx.play, playAmbientChatter: sfx.playAmbientChatter,
    playEffect: sfx.playCompanionEffect, effects: sfx.effects, clearEffects: sfx.clearEffects,
    toggle, muted: () => muted, setLevel, level: () => level,
    setSoundtrack, setWeather, setFountain: (nearness) => ambiencePlayer?.setFountain(nearness),
    toggleMusic, musicMuted: () => musicMuted,
    setMusicLevel, musicLevel: () => musicLevel,
    toggleAmbience, ambienceMuted: () => ambienceMuted,
    music: () => ({
      track: soundtrack.track, ambience: soundtrack.ambience, weather: currentWeather,
      duck: soundtrack.duck, title: soundtrack.title,
      playing: audioContextStateOf(context) === "running" && pageVisible() && !muted &&
        !musicMuted && soundtrack.track !== "silent",
      muted: musicMuted, level: musicLevel, ambienceMuted,
      adaptive: {
        journalWarm: adaptiveState.journalWarm, lanternLayer: adaptiveState.lanternLayer,
        tensionLayer: adaptiveState.tensionLayer, filterCutoffHz: adaptiveState.filterCutoffHz,
      },
    }),
    log: sfx.log, state: () => audioContextStateOf(context),
    clock: () => context?.currentTime ?? 0, dispose: sfx.disposeAuditions,
  };
}

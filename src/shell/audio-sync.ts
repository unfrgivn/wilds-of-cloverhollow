import {
  soundCues, type JukeboxTrack, type SoundCue, type SoundtrackState, type State, type World,
} from "../core";
import {
  projectMusicMix, resolveSoundtrackWeather, type AudioController, type CompanionAudioEffect,
} from "../platform/audio";
import type { Haptics } from "../platform/haptics";
import { getHomeRecordTrack, subscribeHomeRecord } from "../platform/home-record-prefs";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { shopBellForAreaEntry } from "../render/micro-delights";
import type { JukeboxMeta } from "../ui/journal";
import {
  buildSoundContext, createToolEventChimeSync, didSwitchBattleTarget, hapticForTick,
  resolveSoundtrack,
} from "./feedback";

export type AudioSyncDeps = {
  world: World; sound: AudioController; haptics: Haptics; qaEnabled: boolean;
  isHarnessStepping: () => boolean; invalidate: () => void;
};

export type AudioSyncController = {
  lightHaptic: () => void; celebrateHaptic: () => void;
  playCue: (cue: SoundCue, tick: number) => void; playEffect: (e: CompanionAudioEffect) => void;
  playToggleFeedback: (on: boolean) => void; homeRecordTrack: () => JukeboxTrack | null;
  bindToggle: (toggle: () => void, isOn: () => boolean) => () => void;
  syncSoundtrack: (
    state: State, jukeboxTrack: JukeboxTrack | null, titleOrQaOpen: boolean,
  ) => { soundtrack: SoundtrackState; jukebox: JukeboxMeta };
  syncToolChime: (
    state: State, overworldFree: boolean, paused: boolean, activeToolEventId?: string | null,
  ) => void;
  playAreaEntryBell: (previousArea: string, nextArea: string, live: boolean) => void;
  emitCues: (previous: State, next: State) => SoundCue[];
  emitTickFeedback: (previous: State, next: State, goldenCooked: boolean) => SoundCue[];
  reset: () => void;
};

/** Coordinates shell step sound cues, music/ambience/weather projection, chimes, and haptics. */
export function createAudioSync(deps: AudioSyncDeps): AudioSyncController {
  const { world, sound, haptics, qaEnabled, isHarnessStepping, invalidate } = deps;
  const lightHaptic = (): void => { if (!isHarnessStepping()) haptics.trigger("light"); };
  const celebrateHaptic = (): void => { if (!isHarnessStepping()) haptics.trigger("celebrate"); };
  const playCue = (cue: SoundCue, tick: number): void => { sound.play(cue, tick); };
  const playEffect = (effect: CompanionAudioEffect): void => { sound.playEffect(effect); };
  const playToggleFeedback = (on: boolean): void => {
    sound.playEffect(on ? "toggle-on" : "toggle-off"); lightHaptic();
  };
  const bindToggle = (toggle: () => void, isOn: () => boolean): (() => void) => () => {
    toggle(); playToggleFeedback(isOn()); invalidate();
  };
  subscribeHomeRecord((t, user) => { if (user) playToggleFeedback(t !== null); invalidate(); });
  const toolEventChime = createToolEventChimeSync(() => {
    sound.playEffect("tool-sparkle"); lightHaptic();
  });
  const emitCues = (previous: State, next: State): SoundCue[] => {
    const soundContext = buildSoundContext(next);
    const cues = soundCues(previous, next, world);
    for (const cue of cues) {
      const played = sound.play(cue, next.tick, soundContext);
      if (qaEnabled) console.log(`[cloverhollow] sound ${JSON.stringify(played)}`);
    }
    return cues;
  };
  return {
    lightHaptic, celebrateHaptic, playCue, playEffect, playToggleFeedback, bindToggle,
    homeRecordTrack: getHomeRecordTrack,
    syncSoundtrack: (state, jukeboxTrack, titleOrQaOpen) => {
      const resolved = resolveSoundtrack(
        world, state, jukeboxTrack, titleOrQaOpen, getHomeRecordTrack(),
      );
      const { track, duck } = resolved.soundtrack;
      sound.setSoundtrack(resolved.soundtrack, projectMusicMix(world, state, {
        titleOpen: titleOrQaOpen, jukeboxActive: jukeboxTrack !== null, track, duck,
      }));
      sound.setWeather(resolveSoundtrackWeather(state, getCozyWeatherMode(), titleOrQaOpen));
      return resolved;
    },
    syncToolChime: (state, overworldFree, paused, activeToolEventId) => toolEventChime.sync(
      state.area, overworldFree && state.area !== "harness" && state.transition === null,
      !paused && !isHarnessStepping(), activeToolEventId ?? null,
    ),
    playAreaEntryBell: (previousArea, nextArea, live) => {
      const bell = live ? shopBellForAreaEntry(previousArea, nextArea) : null;
      if (bell !== null) sound.playEffect(bell);
    },
    emitCues,
    emitTickFeedback: (previous, next, goldenCooked) => {
      const cues = emitCues(previous, next);
      if (didSwitchBattleTarget(previous, next)) sound.playEffect("atlas-pin");
      if (!isHarnessStepping()) {
        const haptic = hapticForTick(previous, next, cues, { goldenCooked, world });
        if (haptic !== null) haptics.trigger(haptic);
      }
      return cues;
    },
    reset: () => toolEventChime.reset(),
  };
}

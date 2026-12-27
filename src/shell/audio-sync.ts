import {
  fountainNearness,
  soundCues, type Battle, type JukeboxTrack, type SoundCue, type SoundtrackState, type State,
  type World,
} from "../core";
import {
  projectMusicMix, resolveSoundtrackWeather, type AudioController, type CompanionAudioEffect,
} from "../platform/audio";
import type { HapticKind, Haptics } from "../platform/haptics";
import { getHomeRecordTrack, subscribeHomeRecord } from "../platform/home-record-prefs";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { shopBellForAreaEntry } from "../motion/sanctuary";
import type { JukeboxMeta } from "../ui/journal";
import {
  buildSoundContext, createToolEventChimeSync, didSwitchBattleTarget, enteredBossPhase2,
  hapticForTick, resolveSoundtrack,
} from "./feedback";

export type BattleDramaState = Pick<State, "battle"> & { encore?: State["encore"] };

function countRestingMembers(vitals: Battle["partyVitals"]): number {
  if (vitals === undefined) return 0;
  return Object.values(vitals).filter((member) => member.life <= 0).length;
}

const COUNTER_BELL_RE = /Counter Bell/i;
const ENCORE_RIBBON_RE = /Encore Ribbon/i;
const TREAT_SAVER_RE = /Treat Saver/i;
const HAPTIC_RANK: Readonly<Record<HapticKind, number>> = { light: 1, medium: 2, celebrate: 3 };

function strongerHaptic(a: HapticKind | null, b: HapticKind | null): HapticKind | null {
  if (a === null) return b;
  if (b === null) return a;
  return HAPTIC_RANK[b] > HAPTIC_RANK[a] ? b : a;
}

/** Projects a battle/encore tick transition to its bespoke drama fanfare, or null. */
export function battleDramaEffectForTick(
  previous: BattleDramaState,
  next: BattleDramaState,
  world?: Pick<World, "critters">,
): CompanionAudioEffect | null {
  if ((next.encore?.trophies.length ?? 0) > (previous.encore?.trophies.length ?? 0)) {
    return "encore-trophy";
  }
  const prev = previous.battle;
  const curr = next.battle;
  if (prev === null || curr === null || prev.critterId !== curr.critterId) return null;
  if (enteredBossPhase2(prev, curr, world)) return "boss-phase2";
  if (
    prev.partyVitals !== undefined && curr.partyVitals !== undefined &&
    countRestingMembers(curr.partyVitals) < countRestingMembers(prev.partyVitals)
  ) return "ally-revive";
  if (
    prev.phase !== "burstResult" && curr.phase === "burstResult" &&
    (prev.statuses?.bubbled ?? 0) > 0 && (curr.statuses?.bubbled ?? 0) <= 0
  ) return "bubble-block";
  if (prev.phase !== "result" && curr.phase === "result" && curr.command === "skill:clover-shield")
    return "shield-up";
  if (prev.phase !== "burstResult" && curr.phase === "burstResult" &&
    COUNTER_BELL_RE.test(curr.message)) return "counter-bell";
  if (prev.phase !== "result" && curr.phase === "result" && ENCORE_RIBBON_RE.test(curr.message))
    return "encore-sparkle";
  if (prev.phase !== "result" && curr.phase === "result" && TREAT_SAVER_RE.test(curr.message))
    return "treat-saver";
  return null;
}

/** Projects a Battle Drama audio effect to its matching tactile haptic, or null. */
export function hapticForBattleDrama(effect: CompanionAudioEffect | null): HapticKind | null {
  if (
    effect === "encore-trophy" || effect === "boss-phase2" ||
    effect === "ally-revive" || effect === "encore-sparkle"
  ) return "celebrate";
  if (effect === "counter-bell") return "medium";
  if (effect === "bubble-block" || effect === "shield-up" || effect === "treat-saver")
    return "light";
  return null;
}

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
      sound.setFountain(titleOrQaOpen ? 0 : fountainNearness(state));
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
      const drama = battleDramaEffectForTick(previous, next, world);
      if (drama !== null) sound.playEffect(drama);
      if (!isHarnessStepping()) {
        const haptic = strongerHaptic(
          hapticForTick(previous, next, cues, { goldenCooked, world }),
          hapticForBattleDrama(drama),
        );
        if (haptic !== null) haptics.trigger(haptic);
      }
      return cues;
    },
    reset: () => toolEventChime.reset(),
  };
}

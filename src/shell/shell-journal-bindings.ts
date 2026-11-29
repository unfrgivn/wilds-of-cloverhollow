import {
  purchaseBadge, toggleBadge, type JukeboxTrack, type State, type TextSpeed, type World,
} from "../core";
import type { AudioController } from "../platform/audio";
import type { AudioLevel } from "../platform/audio-settings";
import type { GameSettingsController } from "../platform/game-settings";
import { getHomeRecordTrack } from "../platform/home-record-prefs";
import type { JournalControl } from "../ui/journal";
import { stepJukeboxTrack } from "./feedback";

export type ShellToggleFactory = (
  toggle: () => void,
  isOn: () => boolean,
) => () => void;

export type JournalBindingDeps = {
  world: World; journal: JournalControl; sound: AudioController;
  gameSettings: GameSettingsController; getState: () => State;
  applyBadgeState?: (next: State) => void; getJukeboxTrack: () => JukeboxTrack | null;
  setJukeboxTrack: (track: JukeboxTrack | null) => void; isTitleOrQaOpen: () => boolean;
  lightHaptic: () => void; playToggleFeedback: (on: boolean) => void;
  bindToggle: ShellToggleFactory; invalidate: () => void; onToggleWayfinder?: () => void;
};

/** Wires journal audio, settings, atlas, weather, badge, and jukebox callbacks. */
export function bindJournalCallbacks(deps: JournalBindingDeps): void {
  const {
    journal, sound, gameSettings, invalidate, lightHaptic, playToggleFeedback, bindToggle,
  } = deps;
  const withInvalidate = <Args extends unknown[]>(
    fn: (...args: Args) => void,
  ): ((...args: Args) => void) => (...args: Args): void => {
    fn(...args);
    invalidate();
  };

  const playPageTurn = (): void => { sound.playEffect("page-turn"); lightHaptic(); };
  const playPaperFlip = (): void => { sound.playEffect("paper-flip"); lightHaptic(); };
  journal.onPageChange(playPageTurn);
  journal.onMapSelect((on) => {
    sound.playEffect(on ? "atlas-pin" : "sticker-peel");
    lightHaptic();
  });
  journal.onMapFilter(playPaperFlip);
  journal.onJukeboxFilter(playPaperFlip);
  journal.onOverlayStep(playPageTurn);
  journal.onOverlayChange((open) => {
    sound.playEffect(open ? "card-open" : "card-close");
    if (open) lightHaptic();
  });
  journal.onWeatherSelect((mode) => {
    sound.playEffect(mode === "clear" ? "toggle-off" : "tool-sparkle");
    lightHaptic();
    invalidate();
  });
  journal.onToggleBadge((id) => {
    const current = deps.getState();
    if (!current.journalOpen || deps.applyBadgeState === undefined) return;
    const next = toggleBadge(deps.world, current, id);
    if (next === current) return;
    deps.applyBadgeState(next);
    playToggleFeedback(next.equippedBadges?.includes(id) === true);
    invalidate();
  });
  journal.onBuyBadge((id) => {
    const current = deps.getState();
    if (!current.journalOpen || deps.applyBadgeState === undefined) return;
    const next = purchaseBadge(deps.world, current, id);
    if (next === current) return;
    deps.applyBadgeState(next);
    sound.play("item", next.tick);
    lightHaptic();
    invalidate();
  });
  journal.onToggleAudio(withInvalidate(() => {
    sound.toggle();
    if (!sound.muted()) playToggleFeedback(true);
  }));
  journal.onSetAudioLevel(withInvalidate((level: AudioLevel) => sound.setLevel(level)));
  journal.onToggleMusic(bindToggle(sound.toggleMusic, () => !sound.musicMuted()));
  journal.onSetMusicLevel(withInvalidate((level: AudioLevel) => sound.setMusicLevel(level)));
  journal.onToggleAmbience(bindToggle(sound.toggleAmbience, () => !sound.ambienceMuted()));
  journal.onStepTrack((delta) => {
    const current = deps.getState();
    if (!current.journalOpen) return;
    const nextTrack = stepJukeboxTrack(
      deps.world, current, deps.getJukeboxTrack(), delta, deps.isTitleOrQaOpen(),
      getHomeRecordTrack(),
    );
    if (nextTrack === null) return;
    deps.setJukeboxTrack(nextTrack);
    invalidate();
  });
  journal.onSelectJukeboxTrack((track) => {
    if (!deps.getState().journalOpen || deps.isTitleOrQaOpen()) return;
    deps.setJukeboxTrack(track);
    playToggleFeedback(true);
    invalidate();
  });
  journal.onResetJukebox(() => {
    if (deps.getJukeboxTrack() === null) return;
    deps.setJukeboxTrack(null);
    sound.playEffect("sticker-peel");
    lightHaptic();
    invalidate();
  });
  journal.onToggleGentleTiming(
    bindToggle(gameSettings.toggleGentleTiming, gameSettings.gentleTiming),
  );
  journal.onToggleKeyHints(bindToggle(gameSettings.toggleKeyHints, gameSettings.keyHints));
  if (deps.onToggleWayfinder !== undefined) journal.onToggleWayfinder(deps.onToggleWayfinder);
  journal.onCycleTextSpeed(
    bindToggle(gameSettings.cycleTextSpeed, () => gameSettings.textSpeed() !== "cozy"),
  );
  journal.onToggleReducedMotion(
    bindToggle(gameSettings.toggleReducedMotion, gameSettings.reducedMotion),
  );
}

export type QaSettingsBindingDeps = {
  gameSettings: GameSettingsController; sound: AudioController; bindToggle: ShellToggleFactory;
  playToggleFeedback: (on: boolean) => void; invalidate: () => void; photoMode: () => boolean;
  canPhotoMode: () => boolean; setPhotoMode: (on: boolean) => void;
  isNavOverlayVisible: () => boolean; setNavOverlayVisible: (on: boolean) => boolean;
};

/** Builds the QA console settings adapter wired to sound, accessibility, photo, and nav toggles. */
export function createQaSettingsBindings(deps: QaSettingsBindingDeps) {
  const { gameSettings, sound, bindToggle, playToggleFeedback, invalidate } = deps;
  const withInvalidate = <Args extends unknown[]>(
    fn: (...args: Args) => void,
  ): ((...args: Args) => void) => (...args: Args): void => {
    fn(...args);
    invalidate();
  };
  return {
    gentleTiming: gameSettings.gentleTiming,
    toggleGentleTiming: bindToggle(gameSettings.toggleGentleTiming, gameSettings.gentleTiming),
    keyHints: gameSettings.keyHints,
    toggleKeyHints: bindToggle(gameSettings.toggleKeyHints, gameSettings.keyHints),
    reducedMotion: gameSettings.reducedMotion,
    toggleReducedMotion: bindToggle(gameSettings.toggleReducedMotion, gameSettings.reducedMotion),
    muted: sound.muted,
    toggleMute: withInvalidate(() => {
      sound.toggle();
      if (!sound.muted()) playToggleFeedback(true);
    }),
    textSpeed: gameSettings.textSpeed,
    setTextSpeed: withInvalidate((speed: TextSpeed) => {
      gameSettings.setTextSpeed(speed);
      playToggleFeedback(speed !== "cozy");
    }),
    photoMode: deps.photoMode,
    canPhotoMode: deps.canPhotoMode,
    setPhotoMode: deps.setPhotoMode,
    navOverlay: deps.isNavOverlayVisible,
    toggleNavOverlay: (): void => {
      const next = deps.setNavOverlayVisible(!deps.isNavOverlayVisible());
      playToggleFeedback(next);
      invalidate();
    },
  };
}

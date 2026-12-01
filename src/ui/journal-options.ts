import { setAttribute, setText } from "./dom";
import {
  bindOptionsCallbacks, defaultOptionsCallbacks, formatJukeboxLabel, journalControlsLines,
  makeJournalButton, makeOptionRow, syncOptionToggle, syncSlider, textSpeedLabel, wireSlider,
  type JukeboxMeta, type JournalControlTools, type JournalControlsLines,
  type JournalControlsTools, type JournalInputMode, type JournalOptionsCallbacks,
  type JournalOptionsHandlers, type JournalOptionsView,
} from "./journal-options-controls";
import { buildJournalOptionsDom, makeSliderButton } from "./journal-options-dom";
import type { AudioLevel } from "../platform/audio-settings";
import type { JukeboxTrack } from "../core/music";

export {
  bindOptionsCallbacks, defaultOptionsCallbacks, formatJukeboxLabel, journalControlsLines,
  makeJournalButton, makeOptionRow, makeSliderButton, syncOptionToggle, syncSlider,
  textSpeedLabel, wireSlider,
  type JukeboxMeta, type JournalControlTools, type JournalControlsLines,
  type JournalControlsTools, type JournalInputMode, type JournalOptionsCallbacks,
  type JournalOptionsHandlers, type JournalOptionsView,
};

export type JournalOptionsPage = {
  root: HTMLElement; soundPage: HTMLElement; playPage: HTMLElement; jukebox: HTMLElement;
  handlers: JournalOptionsHandlers;
  toggleAudio: () => void; setAudioLevel: (level: AudioLevel) => void;
  stepTrack: (delta: -1 | 1) => void; selectTrack: (track: JukeboxTrack) => void;
  resetJukebox: () => void; resetJukeboxIfBrowsing: () => boolean;
  render: (view: JournalOptionsView) => void;
};

/** Creates the two-page open-book OPTIONS spread (Sound & Music on the left, Gameplay right). */
export function createJournalOptionsPage(options: {
  sliderSteppers: Map<EventTarget, (direction: -1 | 1) => void>;
  onMirrorAudioLevel: (level: AudioLevel) => void;
}): JournalOptionsPage {
  const {
    optionsPage, soundPage, playPage, jukebox, prevTrack, nowPlaying, nextTrack,
    optSfx, optSfxSlider, optMusic, musicSlider, optAmbience, optGentle, optHints,
    optWayfinder, optTextSpeed, optReducedMotion, controlsCard, controlsLine,
    controlsTools, photoBtn,
  } = buildJournalOptionsDom();

  let jukeboxBrowsing = false;
  const callbacks = defaultOptionsCallbacks();
  optSfx.addEventListener("click", () => callbacks.onToggleAudio());
  optMusic.addEventListener("click", () => callbacks.onToggleMusic());
  optAmbience.addEventListener("click", () => callbacks.onToggleAmbience());
  prevTrack.addEventListener("click", () => callbacks.onStepTrack(-1));
  nextTrack.addEventListener("click", () => callbacks.onStepTrack(1));
  nowPlaying.addEventListener("click", () => {
    if (jukeboxBrowsing) callbacks.onResetJukebox();
  });
  nowPlaying.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault(); event.stopPropagation();
      if (jukeboxBrowsing) callbacks.onResetJukebox();
    }
  });
  jukebox.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); event.stopPropagation();
      if (!event.repeat) callbacks.onStepTrack(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  optGentle.addEventListener("click", () => callbacks.onToggleGentleTiming());
  optHints.addEventListener("click", () => callbacks.onToggleKeyHints());
  optWayfinder.addEventListener("click", () => callbacks.onToggleWayfinder());
  optTextSpeed.addEventListener("click", () => callbacks.onCycleTextSpeed());
  optReducedMotion.addEventListener("click", () => callbacks.onToggleReducedMotion());
  photoBtn.addEventListener("click", () => callbacks.onEnterPhotoMode());
  options.sliderSteppers.set(
    optSfxSlider.button,
    wireSlider(optSfxSlider.button, optSfxSlider.value, () => (next) => {
      options.onMirrorAudioLevel(next);
      callbacks.onSetAudioLevel(next);
    }),
  );
  options.sliderSteppers.set(
    musicSlider.button,
    wireSlider(musicSlider.button, musicSlider.value, () => callbacks.onSetMusicLevel),
  );
  return {
    root: optionsPage, soundPage, playPage, jukebox, handlers: bindOptionsCallbacks(callbacks),
    toggleAudio: () => callbacks.onToggleAudio(),
    setAudioLevel: (next) => {
      syncSlider(optSfxSlider.button, optSfxSlider.value, next); callbacks.onSetAudioLevel(next);
    },
    stepTrack: (delta) => callbacks.onStepTrack(delta),
    selectTrack: (track) => callbacks.onSelectJukeboxTrack(track),
    resetJukebox: () => callbacks.onResetJukebox(),
    resetJukeboxIfBrowsing: () => !jukeboxBrowsing ? false : (callbacks.onResetJukebox(), true),
    render: (view) => {
      setText(nowPlaying, `♫ ${view.nowPlaying}`);
      jukeboxBrowsing = view.jukebox?.active === true;
      const jukeboxLabel = formatJukeboxLabel(view.nowPlaying, view.jukebox);
      nowPlaying.classList.toggle("is-browsing", jukeboxBrowsing);
      setAttribute(nowPlaying, "data-browsing", String(jukeboxBrowsing));
      setAttribute(nowPlaying, "aria-label", jukeboxLabel);
      setAttribute(
        nowPlaying, "title",
        jukeboxBrowsing ? "Return to area music (Enter / R)" : jukeboxLabel,
      );
      syncOptionToggle(optSfx, !view.muted);
      syncSlider(optSfxSlider.button, optSfxSlider.value, view.level);
      syncOptionToggle(optMusic, !view.musicMuted);
      syncSlider(musicSlider.button, musicSlider.value, view.musicLevel);
      syncOptionToggle(optAmbience, !view.ambienceMuted);
      syncOptionToggle(optGentle, view.gentleTiming);
      syncOptionToggle(optHints, view.keyHints);
      syncOptionToggle(optWayfinder, view.wayfinderEnabled !== false);
      setText(optTextSpeed, textSpeedLabel(view.textSpeed));
      setAttribute(optTextSpeed, "data-speed", view.textSpeed);
      syncOptionToggle(optReducedMotion, view.reducedMotion);
      const controls = journalControlsLines(view.inputMode ?? "keyboard", {
        hasLantern: view.hasLantern,
        hasFlute: view.hasFlute,
        hasLasso: view.hasLasso === true,
      });
      setText(controlsLine, controls.primary);
      controlsTools.hidden = controls.tools.length === 0;
      setText(controlsTools, controls.tools);
      const showPhoto = view.canPhoto === true;
      photoBtn.hidden = !showPhoto;
      controlsCard.classList.toggle("has-photo", showPhoto);
    },
  };
}

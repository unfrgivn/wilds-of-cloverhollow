import { element, setAttribute, setText } from "./dom";
import {
  bindOptionsCallbacks, defaultOptionsCallbacks, formatJukeboxLabel, journalControlsLines,
  makeJournalButton, makeOptionRow, syncOptionToggle, syncSlider, textSpeedLabel, wireSlider,
  type JukeboxMeta, type JournalControlTools, type JournalControlsLines,
  type JournalControlsTools, type JournalInputMode, type JournalOptionsCallbacks,
  type JournalOptionsHandlers, type JournalOptionsView,
} from "./journal-options-controls";
import { cameraIcon } from "./postcard";
import type { AudioLevel } from "../platform/audio-settings";
import type { JukeboxTrack } from "../core/music";

export {
  bindOptionsCallbacks, defaultOptionsCallbacks, formatJukeboxLabel, journalControlsLines,
  makeJournalButton, makeOptionRow, syncOptionToggle, syncSlider, textSpeedLabel, wireSlider,
  type JukeboxMeta, type JournalControlTools, type JournalControlsLines,
  type JournalControlsTools, type JournalInputMode, type JournalOptionsCallbacks,
  type JournalOptionsHandlers, type JournalOptionsView,
};

export type JournalOptionsPage = {
  root: HTMLElement;
  soundPage: HTMLElement;
  playPage: HTMLElement;
  jukebox: HTMLElement;
  handlers: JournalOptionsHandlers;
  toggleAudio: () => void;
  setAudioLevel: (level: AudioLevel) => void;
  stepTrack: (delta: -1 | 1) => void;
  selectTrack: (track: JukeboxTrack) => void;
  resetJukebox: () => void;
  resetJukeboxIfBrowsing: () => boolean;
  render: (view: JournalOptionsView) => void;
};

export function makeSliderButton(className: string, ariaLabel: string): {
  button: HTMLButtonElement;
  value: HTMLSpanElement;
} {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("role", "slider");
  button.setAttribute("aria-label", ariaLabel);
  button.setAttribute("aria-valuemin", "25");
  button.setAttribute("aria-valuemax", "100");
  button.setAttribute("aria-orientation", "horizontal");
  button.title = `${ariaLabel} (← / → · Home / End)`;
  const value = element("span", "journal-volume-value");
  button.append(value);
  return { button, value };
}

/** Creates the two-page open-book OPTIONS spread (Sound & Music on the left, Gameplay right). */
export function createJournalOptionsPage(options: {
  sliderSteppers: Map<EventTarget, (direction: -1 | 1) => void>;
  onMirrorAudioLevel: (level: AudioLevel) => void;
}): JournalOptionsPage {
  const optionsPage = element("section", "journal-options-page");
  const soundPage = element("section", "journal-options-sound-page");
  const optionsHead = element("div", "journal-options-head");
  const optionsHeading = element("h2", "journal-heading");
  optionsHeading.textContent = "SOUND & MUSIC";
  const jukebox = element("div", "journal-jukebox");
  jukebox.setAttribute("role", "group");
  jukebox.setAttribute("aria-label", "Music Box");
  jukebox.tabIndex = -1;
  const prevTrack = makeJournalButton(
    "journal-jukebox-btn journal-jukebox-prev",
    "Previous track",
    "‹",
  );
  prevTrack.title = "Previous track ([ / ←)";
  const nowPlaying = element("button", "journal-now-playing");
  nowPlaying.type = "button";
  nowPlaying.title = "Return to area music (Enter / R)";
  nowPlaying.setAttribute("aria-live", "polite");
  nowPlaying.setAttribute("aria-atomic", "true");
  const nextTrack = makeJournalButton(
    "journal-jukebox-btn journal-jukebox-next",
    "Next track",
    "›",
  );
  nextTrack.title = "Next track (] / →)";
  jukebox.append(prevTrack, nowPlaying, nextTrack);
  optionsHead.append(optionsHeading, jukebox);

  const soundList = element("div", "journal-options-list");
  const optSfx = makeJournalButton("journal-opt-toggle journal-opt-sfx", "Toggle sound effects");
  optSfx.title = "Toggle sound effects (M)";
  const optSfxSlider = makeSliderButton(
    "journal-opt-slider journal-opt-sfx-slider",
    "Sound effects volume",
  );
  const optMusic = makeJournalButton("journal-opt-toggle journal-opt-music", "Toggle music");
  optMusic.title = "Toggle music";
  const musicSlider = makeSliderButton("journal-opt-slider journal-music-slider", "Music volume");
  const optAmbience = makeJournalButton(
    "journal-opt-toggle journal-opt-ambience",
    "Toggle ambience",
  );
  optAmbience.title = "Toggle world ambience";
  soundList.append(
    makeOptionRow("Sound Effects", null, [optSfx, optSfxSlider.button]),
    makeOptionRow("Music", null, [optMusic, musicSlider.button]),
    makeOptionRow("Ambience", "Waves, wind, birds & hearth", [optAmbience]),
  );
  soundPage.append(optionsHead, soundList);

  const playPage = element("section", "journal-options-play-page");
  const playHead = element("div", "journal-options-play-head");
  const playHeading = element("h2", "journal-heading");
  playHeading.textContent = "GAMEPLAY";
  playHead.append(playHeading);

  const playList = element("div", "journal-options-list");
  const optGentle = makeJournalButton(
    "journal-opt-toggle journal-opt-gentle",
    "Toggle gentle timing",
  );
  optGentle.title = "Toggle Gentle Timing (luckier battle checks)";
  const optHints = makeJournalButton("journal-opt-toggle journal-opt-hints", "Toggle key hints");
  optHints.title = "Toggle overworld Key Hints";
  const optWayfinder = makeJournalButton(
    "journal-opt-toggle journal-option-wayfinder",
    "Toggle guiding butterfly",
  );
  optWayfinder.title = "Toggle Guiding Butterfly & Maddie hints (H)";
  const optTextSpeed = makeJournalButton(
    "journal-opt-toggle journal-option-text-speed",
    "Cycle text speed",
  );
  optTextSpeed.title = "Cycle text speed (Cozy / Brisk / Instant)";
  const optReducedMotion = makeJournalButton(
    "journal-opt-toggle journal-option-reduced-motion",
    "Toggle reduced motion",
  );
  optReducedMotion.title = "Toggle Reduced Motion";
  const wayfinderRow = makeOptionRow(
    "Guiding Butterfly",
    "Golden butterfly & Maddie hints",
    [optWayfinder],
  );
  wayfinderRow.classList.add("journal-opt-row-wide");
  playList.append(
    makeOptionRow("Gentle Timing", "Luckier Great & dodge odds in battles", [optGentle]),
    makeOptionRow("Key Hints", "Show keys while exploring", [optHints]),
    wayfinderRow,
    makeOptionRow("Text Speed", "How fast story and battle lines appear", [optTextSpeed]),
    makeOptionRow(
      "Reduced Motion",
      "Calms animations, shakes, and fluttering effects",
      [optReducedMotion],
    ),
  );

  const controlsCard = element("div", "journal-controls-card");
  const controlsTitle = element("div", "journal-controls-title");
  controlsTitle.textContent = "CONTROLS";
  const controlsLine = element("div", "journal-controls-line");
  controlsLine.style.fontSize = "10.5px";
  const controlsTools = element("div", "journal-controls-line journal-controls-tools");
  controlsTools.hidden = true;
  const photoBtn = makeJournalButton("journal-photo-btn", "Enter Photo Mode");
  photoBtn.title = "Enter Photo Mode (P)";
  photoBtn.hidden = true;
  const photoLabel = element("span", "journal-photo-btn-label");
  photoLabel.textContent = "Photo Mode";
  photoBtn.append(cameraIcon(), photoLabel);
  controlsCard.append(controlsTitle, controlsLine, controlsTools, photoBtn);
  playPage.append(playHead, playList, controlsCard);

  optionsPage.append(soundPage, playPage);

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
      event.preventDefault();
      event.stopPropagation();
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
    root: optionsPage,
    soundPage,
    playPage,
    jukebox,
    handlers: bindOptionsCallbacks(callbacks),
    toggleAudio: () => callbacks.onToggleAudio(),
    setAudioLevel: (next) => {
      syncSlider(optSfxSlider.button, optSfxSlider.value, next);
      callbacks.onSetAudioLevel(next);
    },
    stepTrack: (delta) => callbacks.onStepTrack(delta),
    selectTrack: (track) => callbacks.onSelectJukeboxTrack(track),
    resetJukebox: () => callbacks.onResetJukebox(),
    resetJukeboxIfBrowsing: () => {
      if (!jukeboxBrowsing) return false;
      callbacks.onResetJukebox();
      return true;
    },
    render: (view) => {
      setText(nowPlaying, `♫ ${view.nowPlaying}`);
      jukeboxBrowsing = view.jukebox?.active === true;
      const jukeboxLabel = formatJukeboxLabel(view.nowPlaying, view.jukebox);
      nowPlaying.classList.toggle("is-browsing", jukeboxBrowsing);
      setAttribute(nowPlaying, "data-browsing", String(jukeboxBrowsing));
      setAttribute(nowPlaying, "aria-label", jukeboxLabel);
      setAttribute(
        nowPlaying,
        "title",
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

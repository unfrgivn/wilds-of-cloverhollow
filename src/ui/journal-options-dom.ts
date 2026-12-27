import { element, setStyle } from "./dom";
import { makeJournalButton, makeOptionRow } from "./journal-options-controls";
import { cameraIcon } from "./postcard";

export type SliderButtonRefs = { button: HTMLButtonElement; value: HTMLSpanElement };

export type JournalOptionsDom = {
  optionsPage: HTMLElement; soundPage: HTMLElement; playPage: HTMLElement;
  jukebox: HTMLElement; prevTrack: HTMLButtonElement; nowPlaying: HTMLButtonElement;
  nextTrack: HTMLButtonElement; optSfx: HTMLButtonElement; optSfxSlider: SliderButtonRefs;
  optMusic: HTMLButtonElement; musicSlider: SliderButtonRefs; optAmbience: HTMLButtonElement;
  optGentle: HTMLButtonElement; optHints: HTMLButtonElement; optWayfinder: HTMLButtonElement;
  optTextSpeed: HTMLButtonElement; optReducedMotion: HTMLButtonElement;
  controlsCard: HTMLDivElement; controlsLine: HTMLDivElement; controlsTools: HTMLDivElement;
  photoBtn: HTMLButtonElement;
};

export function makeSliderButton(className: string, ariaLabel: string): SliderButtonRefs {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("role", "slider");
  button.setAttribute("aria-label", ariaLabel);
  button.setAttribute("aria-valuemin", "25");
  button.setAttribute("aria-valuemax", "100");
  button.setAttribute("aria-valuenow", "100");
  button.setAttribute("aria-orientation", "horizontal");
  button.title = `${ariaLabel} (← / → · Home / End)`;
  const value = element("span", "journal-volume-value");
  button.append(value);
  return { button, value };
}

/** Builds the two-page open-book OPTIONS spread DOM (Sound & Music left, Gameplay right). */
export function buildJournalOptionsDom(): JournalOptionsDom {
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
    "journal-jukebox-btn journal-jukebox-prev", "Previous track", "‹",
  );
  prevTrack.title = "Previous track ([ / ←)";
  const nowPlaying = element("button", "journal-now-playing");
  nowPlaying.type = "button";
  nowPlaying.title = "Return to area music (Enter / R)";
  nowPlaying.setAttribute("aria-live", "polite");
  nowPlaying.setAttribute("aria-atomic", "true");
  const nextTrack = makeJournalButton(
    "journal-jukebox-btn journal-jukebox-next", "Next track", "›",
  );
  nextTrack.title = "Next track (] / →)";
  jukebox.append(prevTrack, nowPlaying, nextTrack);
  optionsHead.append(optionsHeading, jukebox);
  const soundList = element("div", "journal-options-list");
  const optSfx = makeJournalButton("journal-opt-toggle journal-opt-sfx", "Toggle sound effects");
  optSfx.title = "Toggle sound effects (M)";
  const optSfxSlider = makeSliderButton(
    "journal-opt-slider journal-opt-sfx-slider", "Sound effects volume",
  );
  const optMusic = makeJournalButton("journal-opt-toggle journal-opt-music", "Toggle music");
  optMusic.title = "Toggle music";
  const musicSlider = makeSliderButton("journal-opt-slider journal-music-slider", "Music volume");
  const optAmbience = makeJournalButton(
    "journal-opt-toggle journal-opt-ambience", "Toggle ambience",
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
    "journal-opt-toggle journal-opt-gentle", "Toggle gentle timing",
  );
  optGentle.title = "Toggle Gentle Timing (luckier battle checks)";
  const optHints = makeJournalButton("journal-opt-toggle journal-opt-hints", "Toggle key hints");
  optHints.title = "Toggle overworld Key Hints";
  const optWayfinder = makeJournalButton(
    "journal-opt-toggle journal-option-wayfinder", "Toggle guiding butterfly",
  );
  optWayfinder.title = "Toggle Guiding Butterfly & Maddie hints (H)";
  const optTextSpeed = makeJournalButton(
    "journal-opt-toggle journal-option-text-speed", "Cycle text speed",
  );
  optTextSpeed.title = "Cycle text speed (Cozy / Brisk / Instant)";
  const optReducedMotion = makeJournalButton(
    "journal-opt-toggle journal-option-reduced-motion", "Toggle reduced motion",
  );
  optReducedMotion.title = "Toggle Reduced Motion";
  const wayfinderRow = makeOptionRow(
    "Guiding Butterfly", document.documentElement.dataset.view === "3d"
      ? "Arrow to your next stop & Maddie hints" : "Golden butterfly & Maddie hints",
    [optWayfinder],
  );
  wayfinderRow.classList.add("journal-opt-row-wide");
  playList.append(
    makeOptionRow("Gentle Timing", "Luckier Great & dodge odds in battles", [optGentle]),
    makeOptionRow("Key Hints", "Show keys while exploring", [optHints]),
    wayfinderRow,
    makeOptionRow("Text Speed", "How fast story and battle lines appear", [optTextSpeed]),
    makeOptionRow(
      "Reduced Motion", "Calms animations, shakes, and fluttering effects", [optReducedMotion],
    ),
  );

  const controlsCard = element("div", "journal-controls-card");
  const controlsTitle = element("div", "journal-controls-title");
  controlsTitle.textContent = "CONTROLS";
  const controlsLine = element("div", "journal-controls-line");
  setStyle(controlsLine, "font-size", "10.5px");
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
  return {
    optionsPage, soundPage, playPage, jukebox, prevTrack, nowPlaying, nextTrack,
    optSfx, optSfxSlider, optMusic, musicSlider, optAmbience, optGentle, optHints,
    optWayfinder, optTextSpeed, optReducedMotion, controlsCard, controlsLine,
    controlsTools, photoBtn,
  };
}

import { element, setAttribute, setText } from "./dom";
import { AUDIO_LEVELS, type AudioLevel } from "../platform/audio-settings";
import type { JukeboxTrack } from "../core/music";
import type { TextSpeed } from "../core/sim";

export type JukeboxMeta = {
  active: boolean;
  index: number;
  total: number;
};

export type JournalInputMode = "keyboard" | "gamepad";

export type JournalControlTools = {
  hasLantern: boolean;
  hasFlute: boolean;
  hasLasso: boolean;
};

export type JournalControlsTools = JournalControlTools;

export type JournalControlsLines = {
  primary: string;
  tools: string;
};

export type JournalOptionsView = {
  muted: boolean;
  level: AudioLevel;
  musicMuted: boolean;
  musicLevel: AudioLevel;
  ambienceMuted: boolean;
  nowPlaying: string;
  jukebox?: JukeboxMeta;
  gentleTiming: boolean;
  keyHints: boolean;
  wayfinderEnabled?: boolean;
  textSpeed: TextSpeed;
  reducedMotion: boolean;
  hasLantern: boolean;
  hasFlute: boolean;
  hasLasso?: boolean;
  inputMode?: JournalInputMode;
  canPhoto?: boolean;
};

export type JournalOptionsCallbacks = {
  onToggleAudio: () => void;
  onSetAudioLevel: (level: AudioLevel) => void;
  onToggleMusic: () => void;
  onSetMusicLevel: (level: AudioLevel) => void;
  onToggleAmbience: () => void;
  onStepTrack: (delta: -1 | 1) => void;
  onSelectJukeboxTrack: (track: JukeboxTrack) => void;
  onResetJukebox: () => void;
  onToggleGentleTiming: () => void;
  onToggleKeyHints: () => void;
  onToggleWayfinder: () => void;
  onCycleTextSpeed: () => void;
  onToggleReducedMotion: () => void;
  onEnterPhotoMode: () => void;
};

export type JournalOptionsHandlers = {
  onToggleAudio: (callback: () => void) => void;
  onSetAudioLevel: (callback: (level: AudioLevel) => void) => void;
  onToggleMusic: (callback: () => void) => void;
  onSetMusicLevel: (callback: (level: AudioLevel) => void) => void;
  onToggleAmbience: (callback: () => void) => void;
  onStepTrack: (callback: (delta: -1 | 1) => void) => void;
  onSelectJukeboxTrack: (callback: (track: JukeboxTrack) => void) => void;
  onResetJukebox: (callback: () => void) => void;
  onToggleGentleTiming: (callback: () => void) => void;
  onToggleKeyHints: (callback: () => void) => void;
  onToggleWayfinder: (callback: () => void) => void;
  onCycleTextSpeed: (callback: () => void) => void;
  onToggleReducedMotion: (callback: () => void) => void;
  onEnterPhotoMode: (callback: () => void) => void;
};

/** Returns a safe default callback table for Journal OPTIONS controls. */
export function defaultOptionsCallbacks(): JournalOptionsCallbacks {
  const noop = (): void => undefined;
  return {
    onToggleAudio: noop,
    onSetAudioLevel: noop,
    onToggleMusic: noop,
    onSetMusicLevel: noop,
    onToggleAmbience: noop,
    onStepTrack: noop,
    onSelectJukeboxTrack: noop,
    onResetJukebox: noop,
    onToggleGentleTiming: noop,
    onToggleKeyHints: noop,
    onToggleWayfinder: noop,
    onCycleTextSpeed: noop,
    onToggleReducedMotion: noop,
    onEnterPhotoMode: noop,
  };
}

/** Creates handler-registration setters backed by a mutable options callback table. */
export function bindOptionsCallbacks(
  callbacks: JournalOptionsCallbacks,
): JournalOptionsHandlers {
  return {
    onToggleAudio: (cb) => { callbacks.onToggleAudio = cb; },
    onSetAudioLevel: (cb) => { callbacks.onSetAudioLevel = cb; },
    onToggleMusic: (cb) => { callbacks.onToggleMusic = cb; },
    onSetMusicLevel: (cb) => { callbacks.onSetMusicLevel = cb; },
    onToggleAmbience: (cb) => { callbacks.onToggleAmbience = cb; },
    onStepTrack: (cb) => { callbacks.onStepTrack = cb; },
    onSelectJukeboxTrack: (cb) => { callbacks.onSelectJukeboxTrack = cb; },
    onResetJukebox: (cb) => { callbacks.onResetJukebox = cb; },
    onToggleGentleTiming: (cb) => { callbacks.onToggleGentleTiming = cb; },
    onToggleKeyHints: (cb) => { callbacks.onToggleKeyHints = cb; },
    onToggleWayfinder: (cb) => { callbacks.onToggleWayfinder = cb; },
    onCycleTextSpeed: (cb) => { callbacks.onCycleTextSpeed = cb; },
    onToggleReducedMotion: (cb) => { callbacks.onToggleReducedMotion = cb; },
    onEnterPhotoMode: (cb) => { callbacks.onEnterPhotoMode = cb; },
  };
}

/** Formats the Journal OPTIONS Controls reference lines for keyboard or gamepad play. */
export function journalControlsLines(
  inputMode: JournalInputMode,
  tools: JournalControlTools,
): JournalControlsLines {
  if (inputMode === "gamepad") {
    const toolParts: string[] = [];
    if (tools.hasLantern) toolParts.push("Lantern: X");
    if (tools.hasFlute) toolParts.push("Flute: RB");
    if (tools.hasLasso) toolParts.push("Lasso: LB");
    toolParts.push("Photo / Guide: View");
    return {
      primary: "Move: Stick / D-Pad · Talk: A · Back: B · Journal: Y",
      tools: toolParts.join(" · "),
    };
  }
  const toolParts: string[] = [];
  if (tools.hasLantern) toolParts.push("Lantern: L");
  if (tools.hasFlute) toolParts.push("Flute: F");
  if (tools.hasLasso) toolParts.push("Lasso: R");
  return {
    primary: "Move: Arrows / WASD · Talk: Z · Journal: J · Mute: M",
    tools: toolParts.join(" · "),
  };
}

/** Formats the accessible label and tooltip for the Music Box now-playing pill. */
export function formatJukeboxLabel(nowPlaying: string, meta?: JukeboxMeta): string {
  if (meta !== undefined && meta.active && meta.total > 0) {
    return (
      `Track ${meta.index + 1} of ${meta.total}: ${nowPlaying} ` +
      "— press Left or Right to browse, Enter to return to area theme"
    );
  }
  return `Now playing: ${nowPlaying} — press Left or Right to browse Music Box`;
}

export type SliderKeyEvent = {
  key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean;
  preventDefault(): void; stopPropagation(): void;
};
export type SliderControlTarget = {
  getAttribute(name: string): string | null; setAttribute(name: string, value: string): void;
  addEventListener(type: "click", listener: () => void): void;
  addEventListener(type: "keydown", listener: (event: SliderKeyEvent) => void): void;
};
export type SliderValueTarget = { textContent: string | null };

export function syncSlider(
  slider: Pick<SliderControlTarget, "getAttribute" | "setAttribute">,
  valueNode: SliderValueTarget, level: AudioLevel,
): void {
  const percent = String(Math.round(level * 100)); const label = `${percent}%`;
  if (slider.getAttribute("aria-valuenow") !== percent) {
    slider.setAttribute("aria-valuenow", percent);
  }
  if (slider.getAttribute("aria-valuetext") !== label) slider.setAttribute("aria-valuetext", label);
  if (valueNode.textContent !== label) valueNode.textContent = label;
}

export function wireSlider(
  slider: SliderControlTarget,
  valueNode: SliderValueTarget,
  onChange: () => (level: AudioLevel) => void,
): (direction: -1 | 1) => void {
  const apply = (next: AudioLevel): void => {
    syncSlider(slider, valueNode, next);
    onChange()(next);
  };
  const stepLevel = (direction: -1 | 1): void => {
    const current = Number(slider.getAttribute("aria-valuenow"));
    const index = AUDIO_LEVELS.findIndex((candidate) => candidate * 100 === current);
    const start = index === -1 ? AUDIO_LEVELS.length - 1 : index;
    const nextIndex = (start + direction + AUDIO_LEVELS.length) % AUDIO_LEVELS.length;
    const next = AUDIO_LEVELS[nextIndex];
    if (next !== undefined) apply(next);
  };
  slider.addEventListener("click", () => stepLevel(1));
  slider.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown" || event.key === "PageDown") {
      event.preventDefault();
      event.stopPropagation();
      stepLevel(-1);
    } else if (event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "PageUp") {
      event.preventDefault();
      event.stopPropagation();
      stepLevel(1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      apply(event.key === "Home" ? AUDIO_LEVELS[0] : AUDIO_LEVELS[3]);
    }
  });
  return stepLevel;
}

export function makeJournalButton(
  className: string,
  ariaLabel: string,
  text?: string,
): HTMLButtonElement {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", ariaLabel);
  if (text !== undefined) button.textContent = text;
  return button;
}

export function syncOptionToggle(button: HTMLButtonElement, enabled: boolean): void {
  setText(button, enabled ? "on" : "off");
  button.classList.toggle("is-muted", !enabled);
  setAttribute(button, "aria-pressed", String(enabled));
}

export function textSpeedLabel(speed: TextSpeed): string {
  if (speed === "brisk") return "Brisk";
  if (speed === "instant") return "Instant";
  return "Cozy";
}

export function makeOptionRow(
  titleText: string,
  subtitleText: string | null,
  controls: HTMLElement[],
): HTMLDivElement {
  const row = element("div", "journal-opt-row");
  const copy = element("div", "journal-opt-copy");
  const title = element("div", "journal-opt-label");
  title.textContent = titleText;
  copy.append(title);
  if (subtitleText !== null) {
    const sub = element("div", "journal-opt-sub");
    sub.textContent = subtitleText;
    copy.append(sub);
  }
  const right = element("div", "journal-opt-controls");
  right.append(...controls);
  row.append(copy, right);
  return row;
}

import { element, setAttribute, setText } from "./dom";
import { AUDIO_LEVELS, type AudioLevel } from "../platform/audio-settings";
import type { TextSpeed } from "../core/sim";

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

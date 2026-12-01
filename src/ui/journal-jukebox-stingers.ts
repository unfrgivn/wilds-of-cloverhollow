import "./journal-jukebox-stingers.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import { makeButton, makeEqualizer } from "./journal-jukebox-card";
import {
  auditionStinger, STINGER_ALBUM, type StingerAlbumMeta, type StingerId,
} from "../platform/stingers";

export const STINGER_FILTER_LABEL = `✦ Stingers · ${STINGER_ALBUM.length}`;

export function formatStingerDuration(durationSec: number): string {
  return `${durationSec.toFixed(1)}s`;
}

export type StingerDeckState = {
  activeId: () => StingerId | null;
  trigger: (meta: StingerAlbumMeta, btn: HTMLButtonElement) => boolean;
  stop: () => void;
};

/** Tracks the active stinger audition ring, playing badge, polite announcement, and cleanup. */
export function createStingerDeckState(liveNode: HTMLElement | null): StingerDeckState {
  let activeId: StingerId | null = null;
  let activeBtn: HTMLButtonElement | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const setCardPlaying = (btn: HTMLButtonElement, playing: boolean): void => {
    btn.classList.toggle("is-auditioning", playing);
    setAttribute(btn, "aria-pressed", String(playing));
    const pill = btn.querySelector<HTMLElement>(".journal-stinger-playing");
    if (pill !== null) pill.hidden = !playing;
    if (!playing) {
      btn.querySelector<HTMLElement>(".journal-stinger-progress-fill")?.classList.remove(
        "is-sweeping",
      );
    }
  };

  const clearActive = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (activeBtn !== null) {
      setCardPlaying(activeBtn, false);
      activeBtn = null;
    }
    activeId = null;
  };

  const trigger = (meta: StingerAlbumMeta, btn: HTMLButtonElement): boolean => {
    clearActive();
    const played = auditionStinger(meta.id);
    const durationMs = Math.max(200, Math.round(meta.durationSec * 1000));
    activeId = meta.id;
    activeBtn = btn;
    setStyle(btn, "--stinger-duration", `${durationMs}ms`);
    setCardPlaying(btn, true);
    const fill = btn.querySelector<HTMLElement>(".journal-stinger-progress-fill");
    if (fill !== null) {
      fill.classList.remove("is-sweeping");
      void fill.offsetWidth;
      fill.classList.add("is-sweeping");
    }
    if (liveNode !== null) {
      setText(
        liveNode,
        `Playing stinger: ${meta.title} (${formatStingerDuration(meta.durationSec)})`,
      );
    }
    timer = setTimeout(clearActive, durationMs);
    return played;
  };

  const stop = (): void => {
    clearActive();
    if (liveNode !== null) setText(liveNode, "");
  };

  return { activeId: () => activeId, trigger, stop };
}

/** Builds a die-cut Cutscene Stinger audition card (zero SVG elements, >= 44 px touch target). */
export function buildStingerCard(
  meta: StingerAlbumMeta,
  onAudition: (meta: StingerAlbumMeta, btn: HTMLButtonElement) => void,
): HTMLButtonElement {
  const numLabel = String(meta.number).padStart(2, "0");
  const durationLabel = formatStingerDuration(meta.durationSec);
  const btn = makeButton(
    "journal-stinger-card",
    `Play cutscene stinger ${numLabel}: ${meta.title}, ${meta.scene}, ${durationLabel}`,
  );
  btn.title = `Play stinger ${numLabel}: ${meta.title} (${durationLabel})`;
  setAttribute(btn, "role", "listitem");
  setAttribute(btn, "data-stinger", meta.id);
  setAttribute(btn, "aria-pressed", "false");
  setStyle(btn, "border-left-color", meta.accent);

  const top = element("span", "journal-stinger-top", btn);
  const lead = element("span", "journal-stinger-lead", top);
  const badge = element("span", "journal-stinger-badge", lead);
  badge.textContent = `✦ ${numLabel}`;
  setStyle(badge, "border-color", meta.accent);
  element("span", "journal-stinger-title", lead).textContent = meta.title;

  const badges = element("span", "journal-stinger-badges", top);
  const playingChip = element("span", "journal-stinger-playing", badges);
  playingChip.append(makeEqualizer(), document.createTextNode("♪ Playing"));
  playingChip.hidden = true;
  element("span", "journal-stinger-scene", badges).textContent = meta.scene;
  element("span", "journal-stinger-duration", badges).textContent = durationLabel;

  const bottom = element("span", "journal-stinger-bottom", btn);
  element("span", "journal-stinger-mood", bottom).textContent = meta.mood;
  element("span", "journal-stinger-instruments", bottom).textContent = meta.instruments;

  const progress = element("span", "journal-stinger-progress", btn);
  setAttribute(progress, "aria-hidden", "true");
  element("span", "journal-stinger-progress-fill", progress);

  btn.addEventListener("click", () => onAudition(meta, btn));
  return btn;
}

export type StingerDeck = {
  buttons: readonly HTMLButtonElement[];
  setVisible: (visible: boolean) => void;
  stop: () => void;
};

/** Mounts the 5-card Cutscene Stingers Audition Deck and polite live-status node in the Album. */
export function createStingerDeck(grid: HTMLElement, card: HTMLElement): StingerDeck {
  const liveNode = element("div", "journal-stinger-live", card);
  setAttribute(liveNode, "role", "status");
  setAttribute(liveNode, "aria-live", "polite");
  setAttribute(liveNode, "aria-atomic", "true");

  const list = element("div", "journal-stinger-deck", grid);
  setAttribute(list, "role", "list");
  setAttribute(list, "aria-label", "Dramatic Cutscene Stingers");
  list.hidden = true;

  const state = createStingerDeckState(liveNode);
  const buttons = STINGER_ALBUM.map((meta) =>
    buildStingerCard(meta, (entry, btn) => {
      state.trigger(entry, btn);
    }),
  );
  list.append(...buttons);

  return {
    buttons,
    setVisible: (visible: boolean) => {
      list.hidden = !visible;
      if (!visible) state.stop();
    },
    stop: state.stop,
  };
}

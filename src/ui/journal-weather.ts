import "./journal-weather.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalBracketDelta, modalDigitIndex,
  stepGridCardIndex,
} from "./journal-nav";
import {
  createWeatherEmblem, MODE_META, weatherBattleForecastNote, weatherCompanionPlayNote,
  weatherEmblemMarkup, weatherFishForecastNote,
} from "./journal-weather-art";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import {
  COZY_WEATHER_MODES, weatherEffects, weatherModeLabel, type CozyWeatherMode,
} from "../core/weather";
import {
  getCozyWeatherMode, setCozyWeatherMode, subscribeCozyWeather,
} from "../platform/weather-prefs";

export {
  createWeatherEmblem, weatherBattleForecastNote, weatherCompanionPlayNote, weatherEmblemMarkup,
  weatherFishForecastNote,
};
export type JournalWeatherAlmanac = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (returnTarget?: HTMLElement | null) => void;
  sync: () => void; close: () => void; clear: () => void;
  isOpen: () => boolean; stepTab: (delta: -1 | 1) => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean;
};
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
function makeEffectRow(parent: Element, keyLabel: string): HTMLSpanElement {
  const row = element("div", "journal-weather-effect-row", parent);
  element("span", "journal-weather-effect-key", row).textContent = keyLabel;
  return element("span", "journal-weather-effect-val", row);
}
function makeButton(className: string, ariaLabel?: string, text = ""): HTMLButtonElement {
  const btn = element("button", className); btn.type = "button";
  if (ariaLabel !== undefined) btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text; return btn;
}

/** Creates the storybook Valley Sky Almanac modal for Fae's Journal. */
export function createJournalWeatherAlmanac(options?: {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onSelectMode?: (mode: CozyWeatherMode) => void;
}): JournalWeatherAlmanac {
  const overlay = element("div", "journal-weather-overlay"); overlay.hidden = true;
  const card = element("article", "journal-weather-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Valley Sky Almanac");
  const head = element("div", "journal-weather-head", card);
  const titleWrap = element("div", "journal-weather-title-wrap", head);
  const title = element("h3", "journal-weather-title"); title.textContent = "VALLEY SKY ALMANAC";
  const activePill = element("span", "journal-weather-pill");
  const resetBtn = makeButton("journal-weather-reset", "Return to Auto Biome Cycle", "↺ Auto");
  resetBtn.title = "Reset sky weather to Auto biome schedule (R)"; resetBtn.hidden = true;
  const curator = createPortraitMedallion("fern", "happy",
    { size: 34, className: "journal-weather-curator" });
  titleWrap.append(curator, createWeatherEmblem("auto"), title, activePill, resetBtn);
  const closeBtn = makeButton("journal-weather-close", "Close Valley Sky Almanac", "×");
  closeBtn.title = "Close Valley Sky Almanac (Esc)"; head.append(closeBtn);
  const grid = element("div", "journal-weather-grid", card);
  setAttribute(grid, "role", "group"); setAttribute(grid, "aria-label", "Valley sky mode");
  const modeButtons = new Map<CozyWeatherMode, HTMLButtonElement>();
  COZY_WEATHER_MODES.forEach((mode, idx) => {
    const btn = makeButton("journal-weather-option");
    setAttribute(btn, "data-weather-mode", mode); setAttribute(btn, "aria-pressed", "false");
    btn.title =
      `${weatherModeLabel(mode)} (${idx + 1}) — ${MODE_META[mode].sub}` +
      ` · ${weatherBattleForecastNote(mode)}`;
    const copy = element("span", "journal-weather-option-copy");
    element("span", "journal-weather-option-label", copy).textContent = weatherModeLabel(mode);
    element("span", "journal-weather-option-sub", copy).textContent = MODE_META[mode].sub;
    const keycap = element("span", "journal-weather-key");
    setAttribute(keycap, "aria-hidden", "true"); keycap.textContent = String(idx + 1);
    btn.append(createWeatherEmblem(mode, "journal-weather-option-svg"), copy, keycap);
    btn.addEventListener("click", () => selectMode(mode));
    grid.append(btn); modeButtons.set(mode, btn);
  });
  const effectsCard = element("section", "journal-weather-effects", card);
  setAttribute(effectsCard, "aria-live", "polite");
  setAttribute(effectsCard, "aria-atomic", "true");
  const effectsHead = element("div", "journal-weather-effects-head", effectsCard);
  const effectsEyebrow = element("span", "journal-weather-effects-eyebrow", effectsHead);
  element("span", "journal-weather-effects-note", effectsHead).textContent =
    "Indoors stays sheltered & cozy";
  const fishVal = makeEffectRow(effectsCard, "Fish Forecast");
  const gardenVal = makeEffectRow(effectsCard, "Garden Dew");
  const moodVal = makeEffectRow(effectsCard, "Valley Mood");
  const battleVal = makeEffectRow(effectsCard, "Battle Calm");
  const playVal = makeEffectRow(effectsCard, "Party Play");
  const treasuresBtn = makeButton("journal-weather-btn",
    "Open Valley Sky Almanac", "☀ Sky Almanac");
  treasuresBtn.title = "Open Ranger Fern's Valley Sky Almanac";
  let openState = false; let returnFocusEl: HTMLElement | null = null;
  const selectMode = (mode: CozyWeatherMode): void => {
    if (getCozyWeatherMode() !== mode) { setCozyWeatherMode(mode); options?.onSelectMode?.(mode); }
    modeButtons.get(mode)?.focus({ preventScroll: true });
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const len = COZY_WEATHER_MODES.length;
    const cur = Math.max(0, COZY_WEATHER_MODES.indexOf(getCozyWeatherMode()));
    const nextMode = COZY_WEATHER_MODES[(cur + delta + len) % len];
    if (nextMode === undefined) return false;
    selectMode(nextMode); return true;
  };
  const sync = (): void => {
    const active = getCozyWeatherMode(); resetBtn.hidden = active === "auto";
    setText(activePill, weatherModeLabel(active)); setAttribute(card, "data-weather-mode", active);
    for (const [m, b] of modeButtons) setAttribute(b, "aria-pressed", String(m === active));
    setStyle(effectsCard, "border-left-color", MODE_META[active].accent);
    setText(fishVal, weatherFishForecastNote(active));
    setText(battleVal, weatherBattleForecastNote(active));
    setText(playVal, weatherCompanionPlayNote(active));
    if (active === "auto") {
      setText(effectsEyebrow, "SKY FORECAST · AUTO BIOME CYCLE");
      setText(gardenVal, "+1 Garden Dew whenever a Rainbow Sunshower rolls through.");
      setText(moodVal, "Alpine peaks catch snow flurries while Woods glow with fireflies."); return;
    }
    const fx = weatherEffects(active);
    setText(effectsEyebrow, `SKY FORECAST · ${weatherModeLabel(active).toUpperCase()}`);
    setText(gardenVal, fx.gardenDewBonus > 0
      ? `+${fx.gardenDewBonus} Clubhouse Garden Dew bonus during sunshowers!`
      : "Steady cozy growth (sunshowers bring +1 extra garden dew).");
    setText(moodVal, fx.moodNote);
  };
  const clear = (): void => {
    returnFocusEl = null;
    if (openState || !overlay.hidden) { openState = false; overlay.hidden = true; }
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  resetBtn.addEventListener("click", () => {
    const hadFocus = document.activeElement === resetBtn;
    selectMode("auto");
    if (hadFocus) modeButtons.get("auto")?.focus({ preventScroll: true });
  });
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
  subscribeCozyWeather(sync); sync();
  const open = (returnTarget?: HTMLElement | null): void => {
    const wasOpen = openState; options?.onBeforeOpen?.(); void preloadPortraitMedallions();
    if (!openState) returnFocusEl = returnTarget ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    openState = true; overlay.hidden = false; sync(); card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const focusModeAt = (idx: number): void => {
    const mode = COZY_WEATHER_MODES[idx];
    const btn = mode === undefined ? undefined : modeButtons.get(mode);
    btn?.focus({ preventScroll: true }); btn?.scrollIntoView?.({ block: "nearest" });
  };
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key, code } = event;
    if (isModalDismissKey(event)) { stop(); close(); return true; }
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const bracket = modalBracketDelta(event);
    if (bracket !== 0) { stop(); stepTab(bracket); return true; }
    if (event.repeat && noMod &&
      (key === "[" || key === "]" || code === "BracketLeft" || code === "BracketRight")) {
      stop(); return true;
    }
    if (!event.repeat && !event.shiftKey && noMod && code === "KeyR") {
      stop(); selectMode("auto"); return true;
    }
    const digitIdx = modalDigitIndex(event, COZY_WEATHER_MODES.length);
    const target = digitIdx === -1 ? undefined : COZY_WEATHER_MODES[digitIdx];
    if (target !== undefined) { stop(); selectMode(target); return true; }
    const activeEl = document.activeElement;
    if (isModalActivateKey(event) && activeEl instanceof HTMLButtonElement &&
      card.contains(activeEl)) { stop(); activeEl.click(); return true; }
    if (noMod && (key === "PageDown" || key === "PageUp")) {
      stop(); applyModalScrollKey([card], key); return true;
    }
    if (noMod && !event.shiftKey && (key === "Home" || key === "End")) {
      stop(); focusModeAt(key === "Home" ? 0 : COZY_WEATHER_MODES.length - 1);
      applyModalScrollKey([card], key); return true;
    }
    if (noMod) {
      const idx = COZY_WEATHER_MODES.findIndex((m) => modeButtons.get(m) === activeEl);
      const cols = typeof window !== "undefined" && window.innerWidth <= 900 ? 2 : 3;
      const next = stepGridCardIndex(idx, COZY_WEATHER_MODES.length, key, cols);
      if (next !== null) { stop(); focusModeAt(next); }
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}

export type JournalNavDirection = "up" | "down" | "left" | "right";
export type JournalNavPage = "notes" | "map" | "options";

export type ModalScrollAction = { mode: "delta" | "top" | "bottom"; amount: number };

/** Maps a keyboard scroll key to a modal vertical scroll action, or null for non-scroll keys. */
export function modalScrollDelta(key: string, pageHeight: number): ModalScrollAction | null {
  const safeHeight = Number.isFinite(pageHeight) ? pageHeight : 0;
  const pageStep = Math.max(120, Math.round(safeHeight * 0.75));
  switch (key) {
    case "ArrowDown": return { mode: "delta", amount: 72 };
    case "ArrowUp": return { mode: "delta", amount: -72 };
    case "PageDown": return { mode: "delta", amount: pageStep };
    case "PageUp": return { mode: "delta", amount: -pageStep };
    case "Home": return { mode: "top", amount: 0 };
    case "End": return { mode: "bottom", amount: 0 };
    default: return null;
  }
}

/** Applies a scroll key to the first overflowing modal container (or first non-null). */
export function applyModalScrollKey(
  containers: readonly (HTMLElement | null)[],
  key: string,
): boolean {
  let target: HTMLElement | null = null;
  for (const container of containers) {
    if (container === null) continue;
    if (container.scrollHeight > container.clientHeight + 1) {
      target = container;
      break;
    }
    if (target === null) target = container;
  }
  if (target === null) return false;
  const action = modalScrollDelta(key, target.clientHeight);
  if (action === null) return false;
  const maxScroll = Math.max(0, target.scrollHeight - target.clientHeight);
  if (action.mode === "top") target.scrollTop = 0;
  else if (action.mode === "bottom") target.scrollTop = maxScroll;
  else target.scrollTop = Math.max(0, Math.min(maxScroll, target.scrollTop + action.amount));
  return true;
}

/** Steps an index forward or backward across a list with wrap-around. */
export function cycleIndex(current: number, length: number, delta: -1 | 1): number {
  if (length <= 0) return -1;
  if (current < 0 || current >= length) return delta > 0 ? 0 : length - 1;
  return (((current + delta) % length) + length) % length;
}

/** Steps a 2D grid card index across Arrow/Home/End keys with clean wrap-around, or null. */
export function stepGridCardIndex(
  currentIndex: number, count: number, key: string, cols: number,
): number | null {
  if (count <= 0) return null;
  const wrap = (n: number): number => ((n % count) + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowRight") return currentIndex === -1 ? 0 : wrap(currentIndex + 1);
  if (key === "ArrowLeft") return currentIndex === -1 ? count - 1 : wrap(currentIndex - 1);
  if (key === "ArrowDown") return currentIndex === -1 ? 0 : wrap(currentIndex + cols);
  if (key === "ArrowUp") return currentIndex === -1 ? count - 1 : wrap(currentIndex - cols);
  return null;
}

export type ModalDigitKeyEvent = {
  code: string; key?: string; repeat?: boolean;
  ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean;
};

/** Maps unmodified, non-repeating Digit1..Digit9 (or "1".."9") to [0, max), or -1. */
export function modalDigitIndex(event: ModalDigitKeyEvent, max: number): number {
  if (
    max <= 0 || event.repeat === true || event.ctrlKey === true || event.metaKey === true ||
    event.altKey === true || event.shiftKey === true
  ) return -1;
  const digit = event.code.startsWith("Digit")
    ? Number(event.code.slice(5))
    : event.key !== undefined && /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
  return digit >= 1 && digit <= max ? digit - 1 : -1;
}

/** Maps unmodified non-repeating `,`/`.` or media keys to `-1 | 1`, else `0`. */
export function optionsTrackStep(event: ModalDigitKeyEvent): -1 | 0 | 1 {
  if (
    event.repeat === true || event.ctrlKey === true ||
    event.metaKey === true || event.altKey === true
  ) return 0;
  if (
    (event.shiftKey !== true && event.code === "Comma") ||
    event.key === "," || event.key === "MediaTrackPrevious"
  ) return -1;
  if (
    (event.shiftKey !== true && event.code === "Period") ||
    event.key === "." || event.key === "MediaTrackNext"
  ) return 1;
  return 0;
}

/** Converts a right-stick vertical axis reading into a smooth per-tick pixel scroll delta. */
export function computeJournalScrollDelta(
  axisY: number,
  deadZone = 0.25,
  maxPixelsPerTick = 9,
): number {
  if (maxPixelsPerTick <= 0 || deadZone >= 1) return 0;
  const magnitude = Math.abs(axisY);
  if (magnitude <= deadZone) return 0;
  const scaled = ((magnitude - deadZone) / (1 - deadZone)) * maxPixelsPerTick;
  const clamped = Math.min(maxPixelsPerTick, scaled);
  return axisY < 0 ? -clamped : clamped;
}

/** Picks whether vertical scrolling on the NOTES spread targets notes or stickers. */
export function pickNotesScrollTarget(options: {
  deltaY: number; notesFocused: boolean; notesScrollTop: number; notesMaxScroll: number;
  stickersScrollTop: number; stickersMaxScroll: number;
}): "notes" | "stickers" | null {
  const {
    deltaY, notesFocused, notesScrollTop, notesMaxScroll, stickersScrollTop, stickersMaxScroll,
  } = options;
  if (deltaY === 0) return null;
  const canScroll = (top: number, max: number, dy: number): boolean =>
    max > 0 && (dy > 0 ? top < max - 1 : top > 1);
  const canNotes = canScroll(notesScrollTop, notesMaxScroll, deltaY);
  const canStickers = canScroll(stickersScrollTop, stickersMaxScroll, deltaY);
  if (notesFocused) {
    if (canNotes) return "notes";
    return canStickers ? "stickers" : null;
  }
  if (canStickers) return "stickers";
  return canNotes ? "notes" : null;
}

/** Returns true when a Journal DOM control is visible and enabled for focus cycling. */
export function isElementVisible(node: HTMLElement): boolean {
  if (
    node.hidden ||
    node.closest("[hidden]") !== null ||
    node.getAttribute("aria-disabled") === "true" ||
    (typeof HTMLButtonElement !== "undefined" && node instanceof HTMLButtonElement && node.disabled)
  ) {
    return false;
  }
  return (
    typeof window === "undefined" ||
    !node.isConnected ||
    typeof window.getComputedStyle !== "function" ||
    window.getComputedStyle(node).display !== "none"
  );
}

/** Returns computed CSS Grid column track count, or null if headless or unresolvable. */
export function computedGridColumns(grid: HTMLElement): number | null {
  if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") return null;
  const raw = window.getComputedStyle(grid).gridTemplateColumns.trim();
  if (raw === "" || raw === "none" || raw.includes("(")) return null;
  return Math.max(1, raw.split(/\s+/).length);
}

/** True for Escape or unmodified Backspace / X / B modal dismiss keys. */
export function isModalDismissKey(event: ModalDigitKeyEvent): boolean {
  const key = event.key ?? "";
  if (key === "Escape" || event.code === "Escape") return true;
  if (event.ctrlKey === true || event.metaKey === true || event.altKey === true) return false;
  return (
    key === "Backspace" || event.code === "Backspace" ||
    key === "x" || key === "X" || event.code === "KeyX" ||
    key === "b" || key === "B" || event.code === "KeyB"
  );
}

/** True for unmodified, non-repeating Enter or Space button-activation keys. */
export function isModalActivateKey(event: ModalDigitKeyEvent): boolean {
  if (
    event.repeat === true || event.ctrlKey === true ||
    event.metaKey === true || event.altKey === true
  ) return false;
  const key = event.key ?? "";
  return key === "Enter" || key === " ";
}

/** Maps unmodified, non-repeating `[` / `]` (BracketLeft / BracketRight) to -1 | 0 | 1. */
export function modalBracketDelta(event: ModalDigitKeyEvent): -1 | 0 | 1 {
  if (
    event.repeat === true || event.ctrlKey === true ||
    event.metaKey === true || event.altKey === true || event.shiftKey === true
  ) return 0;
  if (event.code === "BracketLeft" || event.key === "[") return -1;
  if (event.code === "BracketRight" || event.key === "]") return 1;
  return 0;
}

/** Maps non-repeating N/Shift+N or unmodified ,/. to a revealed-land step delta (-1 | 0 | 1). */
export function mapLandStepDelta(event: ModalDigitKeyEvent): -1 | 0 | 1 {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return 0;
  if (event.code === "KeyN") return event.shiftKey ? -1 : 1;
  if (!event.shiftKey && (event.code === "Comma" || event.key === ",")) return -1;
  return !event.shiftKey && (event.code === "Period" || event.key === ".") ? 1 : 0;
}

export type ToolbarFocusable = {
  hidden?: boolean | "until-found";
  disabled?: boolean;
  focus: (opts?: { preventScroll?: boolean }) => void;
};

/** Roves focus horizontally across visible enabled toolbar/filter buttons (Arrows/Home/End). */
export function stepToolbarButtonFocus(
  buttons: readonly ToolbarFocusable[],
  active: unknown,
  key: string,
): boolean {
  if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") {
    return false;
  }
  const visible = buttons.filter((b) => !b.hidden && !b.disabled);
  const idx = visible.findIndex((b) => b === active);
  if (idx === -1 || visible.length === 0) return false;
  const next = key === "Home" ? 0 : key === "End" ? visible.length - 1
    : key === "ArrowRight" ? (idx + 1) % visible.length
      : (idx - 1 + visible.length) % visible.length;
  visible[next]?.focus({ preventScroll: true });
  return true;
}

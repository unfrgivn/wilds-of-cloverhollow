import type { Direction } from "../core";
import { element } from "./dom";
import {
  buildFluteWheelView, fluteNoteGlyph, fluteWheelPortraitExpression, fluteWheelShortcutAction,
  fluteWheelStatusText, NOTE_GLYPHS, NOTE_NAMES, NOTE_ORDER,
  type FluteWheelShortcutAction, type FluteWheelView,
} from "./flute-wheel-model";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import "./flute-wheel.css";

export {
  buildFluteWheelView, fluteNoteGlyph, fluteWheelPortraitExpression, fluteWheelShortcutAction,
  fluteWheelStatusText, NOTE_GLYPHS, NOTE_NAMES, NOTE_ORDER,
  type FluteWheelShortcutAction, type FluteWheelView,
};

const NOTE_DIR_LABELS: Readonly<Record<Direction, string>> = {
  up: "Up", right: "Right", down: "Down", left: "Left",
};
const NOTE_DIR_KEYS: Readonly<Record<Direction, string>> = {
  up: "↑ / W", right: "→ / D", down: "↓ / S", left: "← / A",
};

/** Formats the Harmony Flute Shrine Wheel live melody progress pill (`♪ N/M` or `♪ Matched!`). */
export function formatFluteProgressPill(
  enteredCount: number, totalCount: number, status: FluteWheelView["status"],
): string {
  if (status === "matched") return "♪ Matched!";
  const total = Math.max(1, totalCount);
  return `♪ ${Math.min(Math.max(0, enteredCount), total)}/${total}`;
}

export type FluteWheelOverlay = {
  render: (view: FluteWheelView) => void;
  onNote: (callback: (index: number) => void) => void;
  onClose: (callback: () => void) => void;
  hide: () => void;
};

/** Mounts the die-cut Harmony Flute Wheel dialog into `root`. */
export function createFluteWheel(root: HTMLElement): FluteWheelOverlay {
  const panel = element("section", "sticker-ui flute-wheel");
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Harmony Flute"); panel.tabIndex = -1; panel.hidden = true;

  const head = element("div", "flute-wheel-head");
  const titleWrap = element("div", "flute-wheel-title-wrap");
  const title = element("h2", "flute-wheel-title", titleWrap);
  title.textContent = "Harmony Flute";
  const progressPill = element("span", "flute-wheel-progress-pill", titleWrap);
  progressPill.setAttribute("aria-hidden", "true");
  const closeBtn = element("button", "flute-wheel-close");
  closeBtn.type = "button"; closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close Harmony Flute");
  closeBtn.title = "Close Harmony Flute (Esc / B)";
  head.append(titleWrap, closeBtn);

  const clue = element("div", "flute-wheel-clue"); clue.setAttribute("role", "img");
  const orbs = element("div", "flute-wheel-orbs");
  orbs.setAttribute("role", "progressbar"); orbs.setAttribute("aria-valuemin", "0");
  orbs.setAttribute("aria-valuemax", "3"); orbs.setAttribute("aria-valuenow", "0");
  orbs.setAttribute("aria-label", "Harmony Flute melody progress: 0 of 3 notes played");

  const statusEl = element("p", "flute-wheel-status");
  statusEl.setAttribute("role", "status"); statusEl.setAttribute("aria-live", "polite");
  statusEl.setAttribute("aria-atomic", "true");

  const compass = element("div", "flute-wheel-compass");
  const center = element("span", "flute-wheel-center", compass);
  center.setAttribute("aria-hidden", "true"); center.textContent = "♪";

  let noteHandler: (index: number) => void = () => undefined;
  let closeHandler: () => void = () => undefined;

  const buttons = NOTE_ORDER.map((note, idx) => {
    const btn = element("button", "flute-wheel-btn");
    btn.type = "button"; btn.dataset.note = note;
    btn.setAttribute("aria-label", `Play ${NOTE_NAMES[note]} note (${NOTE_DIR_LABELS[note]})`);
    btn.title = `Play ${NOTE_NAMES[note]} (${idx + 1} / ${NOTE_DIR_KEYS[note]})`;
    const keyBadge = element("span", "flute-wheel-key");
    keyBadge.setAttribute("aria-hidden", "true"); keyBadge.textContent = String(idx + 1);
    const glyph = element("span", "flute-wheel-glyph");
    glyph.setAttribute("aria-hidden", "true"); glyph.textContent = NOTE_GLYPHS[note];
    const name = element("span", "flute-wheel-name"); name.textContent = NOTE_NAMES[note];
    btn.append(keyBadge, glyph, name);
    btn.addEventListener("click", () => noteHandler(idx));
    compass.append(btn);
    return { note, el: btn };
  });

  closeBtn.addEventListener("click", () => closeHandler());
  panel.append(head, clue, orbs, statusEl, compass);
  root.append(panel);

  window.addEventListener(
    "keydown",
    (event) => {
      if (panel.hidden) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select") !== null
      ) return;
      if (event.repeat) {
        const noOsMod = !event.ctrlKey && !event.metaKey && !event.altKey;
        const isEsc = event.code === "Escape" || event.key === "Escape";
        const isDismiss =
          event.code === "Backspace" || event.key === "Backspace" ||
          event.code === "KeyB" || event.key === "b" || event.key === "B" ||
          event.code === "KeyX" || event.key === "x" || event.key === "X";
        if (noOsMod && (isEsc || (!event.shiftKey && isDismiss))) {
          event.preventDefault(); event.stopPropagation();
        }
        return;
      }
      const action = fluteWheelShortcutAction(event);
      if (action === null) return;
      event.preventDefault(); event.stopPropagation();
      if (action.kind === "note") noteHandler(action.index);
      else closeHandler();
    },
    true,
  );

  let lastKey = "";
  let returnFocusEl: HTMLElement | null = null;
  let portraitExpression: PortraitExpression | null = null;
  let portraitNode: HTMLSpanElement | null = null;

  const syncPortrait = (expr: PortraitExpression): void => {
    if (expr === portraitExpression && portraitNode !== null) return;
    const next = createPortraitMedallion("fae", expr, { className: "flute-wheel-portrait" });
    if (portraitNode !== null) portraitNode.replaceWith(next);
    else titleWrap.prepend(next);
    portraitNode = next;
    portraitExpression = expr;
  };

  const syncDataset = (open: boolean): void => {
    if (open) document.documentElement.dataset.fluteWheel = "open";
    else delete document.documentElement.dataset.fluteWheel;
  };

  const hide = (): void => {
    const restoreFocus =
      returnFocusEl !== null && returnFocusEl.isConnected &&
      document.activeElement !== null && panel.contains(document.activeElement)
        ? returnFocusEl
        : null;
    returnFocusEl = null;
    panel.hidden = true;
    panel.classList.remove("is-matched", "is-wrong");
    progressPill.classList.remove("is-matched", "is-wrong");
    syncDataset(false);
    lastKey = "";
    restoreFocus?.focus({ preventScroll: true });
  };

  const render = (view: FluteWheelView): void => {
    if (!view.visible) {
      if (!panel.hidden || document.documentElement.dataset.fluteWheel !== undefined) hide();
      return;
    }
    const wasHidden = panel.hidden;
    syncDataset(true);
    const key =
      `${view.bellId}|${view.hintLabel}|${view.hidden}|${view.sequence.join(",")}|` +
      `${view.entered.join(",")}|${view.status}|${view.lastNote ?? ""}|${view.noteSeq}`;
    if (key === lastKey && !wasHidden) return;
    lastKey = key;

    if (wasHidden) {
      void preloadPortraitMedallions();
      returnFocusEl =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    syncPortrait(fluteWheelPortraitExpression(view.status));
    panel.hidden = false;
    if (wasHidden) panel.focus({ preventScroll: true });
    panel.classList.toggle("is-matched", view.status === "matched");
    panel.classList.toggle("is-wrong", view.status === "wrong");

    const clueLabel = view.hintLabel || "Melody clue";
    clue.setAttribute("aria-label", clueLabel); clue.title = clueLabel;
    clue.replaceChildren(
      ...view.sequence.map((note, index) => {
        const dot = element("span", "flute-wheel-clue-dot");
        if (!view.hidden) dot.dataset.note = note;
        dot.setAttribute("aria-hidden", "true");
        dot.textContent = view.hidden ? "?" : fluteNoteGlyph(note);
        const isDone =
          view.status === "matched" || (view.status === "listening" && index < view.entered.length);
        const isNext = view.status === "listening" && index === view.entered.length;
        dot.classList.toggle("is-done", isDone);
        dot.classList.toggle("is-next", isNext);
        return dot;
      }),
    );

    const total = Math.max(1, view.sequence.length);
    const clampedEntered =
      view.status === "matched" ? total : Math.min(Math.max(0, view.entered.length), total);
    const pillText = formatFluteProgressPill(view.entered.length, total, view.status);
    progressPill.textContent = pillText;
    progressPill.classList.toggle("is-matched", view.status === "matched");
    progressPill.classList.toggle("is-wrong", view.status === "wrong");
    const orbsLabel = `Harmony Flute melody progress: ${clampedEntered} of ${total} notes played`;
    orbs.setAttribute("aria-valuemax", String(total));
    orbs.setAttribute("aria-valuenow", String(clampedEntered));
    orbs.setAttribute("aria-valuetext", pillText);
    orbs.setAttribute("aria-label", orbsLabel); orbs.title = orbsLabel;

    const orbCount = Math.max(3, view.sequence.length);
    const orbNodes: HTMLSpanElement[] = [];
    for (let i = 0; i < orbCount; i += 1) {
      const orb = element("span", "flute-wheel-orb");
      orb.setAttribute("aria-hidden", "true");
      const note = view.entered[i];
      if (note !== undefined) {
        orb.classList.add("is-filled"); orb.dataset.note = note;
        orb.textContent = fluteNoteGlyph(note);
      }
      orbNodes.push(orb);
    }
    orbs.replaceChildren(...orbNodes);

    statusEl.textContent = fluteWheelStatusText(view);
    statusEl.classList.toggle("is-matched", view.status === "matched");
    statusEl.classList.toggle("is-wrong", view.status === "wrong");
    for (const button of buttons) {
      button.el.classList.toggle("is-last", view.lastNote === button.note && view.noteSeq > 0);
    }
  };
  return {
    render, hide,
    onNote: (callback) => { noteHandler = callback; },
    onClose: (callback) => { closeHandler = callback; },
  };
}

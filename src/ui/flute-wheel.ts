import type { Direction, State, World } from "../core";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import "./flute-wheel.css";

export type FluteWheelView = {
  visible: boolean;
  bellId: string;
  hintLabel: string;
  sequence: readonly Direction[];
  entered: readonly Direction[];
  status: "listening" | "matched" | "wrong";
  lastNote: Direction | null;
  noteSeq: number;
};

export type FluteWheelShortcutAction = { kind: "note"; index: number } | { kind: "close" };

const NOTE_GLYPHS: Readonly<Record<Direction, string>> = {
  up: "▲",
  right: "▶\uFE0E",
  down: "▼",
  left: "◀\uFE0E",
};

const NOTE_NAMES: Readonly<Record<Direction, string>> = {
  up: "Red",
  right: "Yellow",
  down: "Green",
  left: "Blue",
};

const COMPASS_BUTTONS: readonly {
  index: number;
  note: Direction;
  glyph: string;
  name: string;
  aria: string;
}[] = [
  { index: 0, note: "up", glyph: NOTE_GLYPHS.up, name: "Red", aria: "Play Red note (Up)" },
  {
    index: 1,
    note: "right",
    glyph: NOTE_GLYPHS.right,
    name: "Yellow",
    aria: "Play Yellow note (Right)",
  },
  {
    index: 2,
    note: "down",
    glyph: NOTE_GLYPHS.down,
    name: "Green",
    aria: "Play Green note (Down)",
  },
  { index: 3, note: "left", glyph: NOTE_GLYPHS.left, name: "Blue", aria: "Play Blue note (Left)" },
];

/** Maps live Harmony Flute Wheel status to Fae's reactive watercolor portrait expression. */
export function fluteWheelPortraitExpression(
  status: FluteWheelView["status"],
): PortraitExpression {
  if (status === "matched") return "happy";
  if (status === "wrong") return "worried";
  return "determined";
}

/** Returns the WCAG 1.4.1 non-color-only directional glyph for a Harmony Flute note. */
export function fluteNoteGlyph(note: Direction): string {
  return NOTE_GLYPHS[note];
}

/** Formats the polite live VoiceOver & visible status line for the Harmony Flute Wheel. */
export function fluteWheelStatusText(
  view: Pick<FluteWheelView, "sequence" | "entered" | "status" | "lastNote">,
): string {
  if (view.status === "matched") return "♪ Harmony matched! The shrine awakens!";
  if (view.status === "wrong") return "Oops — try that melody again!";
  if (view.entered.length === 0) {
    return `Play the ${Math.max(1, view.sequence.length)}-note melody`;
  }
  const lastNote = view.lastNote ?? view.entered[view.entered.length - 1] ?? "up";
  const lastName = NOTE_NAMES[lastNote];
  const total = Math.max(view.entered.length, view.sequence.length);
  return `Played ${lastName} (${view.entered.length}/${total})`;
}

/** Maps unmodified Digit1–4, KeyB, & Backspace shortcuts while the Flute Wheel is open. */
export function fluteWheelShortcutAction(event: {
  key: string; code: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean;
  shiftKey?: boolean;
}): FluteWheelShortcutAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return null;
  if (event.code === "Digit1" || event.key === "1") return { kind: "note", index: 0 };
  if (event.code === "Digit2" || event.key === "2") return { kind: "note", index: 1 };
  if (event.code === "Digit3" || event.key === "3") return { kind: "note", index: 2 };
  if (event.code === "Digit4" || event.key === "4") return { kind: "note", index: 3 };
  if (
    event.code === "KeyB" || event.key === "b" || event.key === "B" ||
    event.code === "Backspace" || event.key === "Backspace"
  ) {
    return { kind: "close" };
  }
  return null;
}

const HIDDEN_VIEW: FluteWheelView = {
  visible: false, bellId: "", hintLabel: "", sequence: [], entered: [],
  status: "listening", lastNote: null, noteSeq: 0,
};

/** Pure projection from world + state into the Harmony Flute Wheel overlay model. */
export function buildFluteWheelView(world: World, state: State): FluteWheelView {
  const wheel = state.puzzleArea?.fluteWheel;
  const overworldVisible =
    state.battle === null &&
    state.arcade === null &&
    state.dialogue === null &&
    state.cutscene === undefined &&
    !state.journalOpen &&
    state.finale === null;
  if (wheel === undefined || !overworldVisible) return HIDDEN_VIEW;
  const bell = world.areas[state.area]?.puzzles?.bells?.find((item) => item.id === wheel.bellId);
  const sequence = bell?.sequence ?? [];
  const hintLabel =
    bell?.hintLabel ?? sequence.map((note) => NOTE_NAMES[note]).join(" · ");
  return {
    visible: true,
    bellId: wheel.bellId,
    hintLabel,
    sequence,
    entered: wheel.entered,
    status: wheel.status,
    lastNote: wheel.lastNote ?? null,
    noteSeq: wheel.noteSeq,
  };
}

export type FluteWheelOverlay = {
  render: (view: FluteWheelView) => void;
  onNote: (callback: (index: number) => void) => void;
  onClose: (callback: () => void) => void;
  hide: () => void;
};

/** Mounts the die-cut Harmony Flute Wheel dialog into `root`. */
export function createFluteWheel(root: HTMLElement): FluteWheelOverlay {
  const panel = document.createElement("section");
  panel.className = "sticker-ui flute-wheel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Harmony Flute");
  panel.tabIndex = -1;
  panel.hidden = true;

  const head = document.createElement("div");
  head.className = "flute-wheel-head";
  const titleWrap = document.createElement("div");
  titleWrap.className = "flute-wheel-title-wrap";
  const title = document.createElement("h2");
  title.className = "flute-wheel-title";
  title.textContent = "Harmony Flute";
  titleWrap.append(title);
  const closeBtn = document.createElement("button");
  closeBtn.className = "flute-wheel-close";
  closeBtn.type = "button";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close Harmony Flute");
  head.append(titleWrap, closeBtn);

  const clue = document.createElement("div");
  clue.className = "flute-wheel-clue";
  clue.setAttribute("role", "img");
  const orbs = document.createElement("div");
  orbs.className = "flute-wheel-orbs";
  orbs.setAttribute("aria-live", "polite");
  orbs.setAttribute("aria-atomic", "true");

  const statusEl = document.createElement("p");
  statusEl.className = "flute-wheel-status";
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.setAttribute("aria-atomic", "true");

  const compass = document.createElement("div");
  compass.className = "flute-wheel-compass";
  const center = document.createElement("span");
  center.className = "flute-wheel-center";
  center.setAttribute("aria-hidden", "true");
  center.textContent = "♪";
  compass.append(center);

  let noteHandler: (index: number) => void = () => undefined;
  let closeHandler: () => void = () => undefined;

  const buttons = COMPASS_BUTTONS.map((spec) => {
    const btn = document.createElement("button");
    btn.className = "flute-wheel-btn";
    btn.type = "button";
    btn.dataset.note = spec.note;
    btn.setAttribute("aria-label", spec.aria);
    const keyBadge = document.createElement("span");
    keyBadge.className = "flute-wheel-key";
    keyBadge.setAttribute("aria-hidden", "true");
    keyBadge.textContent = String(spec.index + 1);
    const glyph = document.createElement("span");
    glyph.className = "flute-wheel-glyph";
    glyph.setAttribute("aria-hidden", "true");
    glyph.textContent = spec.glyph;
    const name = document.createElement("span");
    name.className = "flute-wheel-name";
    name.textContent = spec.name;
    btn.append(keyBadge, glyph, name);
    btn.addEventListener("click", () => noteHandler(spec.index));
    compass.append(btn);
    return { note: spec.note, el: btn };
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
      event.preventDefault();
      event.stopPropagation();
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
      returnFocusEl !== null &&
      returnFocusEl.isConnected &&
      document.activeElement !== null &&
      panel.contains(document.activeElement)
        ? returnFocusEl
        : null;
    returnFocusEl = null;
    panel.hidden = true;
    panel.classList.remove("is-matched", "is-wrong");
    syncDataset(false);
    lastKey = "";
    restoreFocus?.focus({ preventScroll: true });
  };

  const render = (view: FluteWheelView): void => {
    if (!view.visible) {
      if (!panel.hidden || document.documentElement.dataset.fluteWheel !== undefined) {
        hide();
      }
      return;
    }
    const wasHidden = panel.hidden;
    syncDataset(true);
    const key =
      `${view.bellId}|${view.hintLabel}|${view.sequence.join(",")}|` +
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

    clue.setAttribute("aria-label", view.hintLabel || "Melody clue");
    clue.replaceChildren(
      ...view.sequence.map((note, index) => {
        const dot = document.createElement("span");
        dot.className = "flute-wheel-clue-dot";
        dot.dataset.note = note;
        dot.setAttribute("aria-hidden", "true");
        dot.textContent = fluteNoteGlyph(note);
        const isDone =
          view.status === "matched" || (view.status === "listening" && index < view.entered.length);
        const isNext = view.status === "listening" && index === view.entered.length;
        dot.classList.toggle("is-done", isDone);
        dot.classList.toggle("is-next", isNext);
        return dot;
      }),
    );

    const orbCount = Math.max(3, view.sequence.length);
    const orbNodes: HTMLSpanElement[] = [];
    for (let i = 0; i < orbCount; i += 1) {
      const orb = document.createElement("span");
      orb.className = "flute-wheel-orb";
      orb.setAttribute("aria-hidden", "true");
      const note = view.entered[i];
      if (note !== undefined) {
        orb.classList.add("is-filled");
        orb.dataset.note = note;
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
    render,
    onNote: (callback) => { noteHandler = callback; },
    onClose: (callback) => { closeHandler = callback; },
    hide,
  };
}

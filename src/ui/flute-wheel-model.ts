import {
  isPuzzleSolved, type Direction, type ResonanceBellStyle, type State, type World,
} from "../core";
import type { PortraitExpression } from "./portraits";

export type FluteWheelView = {
  visible: boolean;
  bellId: string;
  hintLabel: string;
  sequence: readonly Direction[];
  entered: readonly Direction[];
  status: "listening" | "matched" | "wrong";
  lastNote: Direction | null;
  noteSeq: number;
  style: ResonanceBellStyle;
  /** The melody is not known yet, so the clue shows question marks. */
  hidden: boolean;
};

export type FluteWheelShortcutAction = { kind: "note"; index: number } | { kind: "close" };

export const NOTE_ORDER: readonly Direction[] = ["up", "right", "down", "left"];

export const NOTE_GLYPHS: Readonly<Record<Direction, string>> = {
  up: "▲",
  right: "▶\uFE0E",
  down: "▼",
  left: "◀\uFE0E",
};

export const NOTE_NAMES: Readonly<Record<Direction, string>> = {
  up: "Red",
  right: "Yellow",
  down: "Green",
  left: "Blue",
};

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
  view: Pick<FluteWheelView, "sequence" | "entered" | "status" | "lastNote"> &
    Partial<Pick<FluteWheelView, "style" | "hidden">>,
): string {
  if (view.status === "matched") {
    return view.style === "shrine"
      ? "♪ Harmony matched! The shrine awakens!" : "♪ Harmony matched! That's the song!";
  }
  if (view.status === "wrong") return "Oops — try that melody again!";
  if (view.entered.length === 0) {
    if (view.hidden === true) return "Find the song first";
    return `Play the ${Math.max(1, view.sequence.length)}-note melody`;
  }
  const lastNote = view.lastNote ?? view.entered[view.entered.length - 1] ?? "up";
  const lastName = NOTE_NAMES[lastNote];
  const total = Math.max(view.entered.length, view.sequence.length);
  return `Played ${lastName} (${view.entered.length}/${total})`;
}

/** Maps unmodified Digit1–4, KeyB, & Backspace shortcuts while the Flute Wheel is open. */
export function fluteWheelShortcutAction(event: {
  key: string;
  code: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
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
  visible: false,
  bellId: "",
  hintLabel: "",
  sequence: [],
  entered: [],
  status: "listening",
  lastNote: null,
  noteSeq: 0,
  style: "bell",
  hidden: false,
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
  // A lucky guess still counts, and shows what was played.
  const hidden = bell?.clueFrom !== undefined && wheel.status !== "matched" &&
    !isPuzzleSolved(world, state, bell.clueFrom);
  const hintLabel = hidden ? "Melody clue not found yet"
    : bell?.hintLabel ?? sequence.map((note) => NOTE_NAMES[note]).join(" · ");
  return {
    visible: true,
    bellId: wheel.bellId,
    hintLabel,
    sequence,
    entered: wheel.entered,
    status: wheel.status,
    lastNote: wheel.lastNote ?? null,
    noteSeq: wheel.noteSeq,
    style: bell?.style ?? "bell",
    hidden,
  };
}

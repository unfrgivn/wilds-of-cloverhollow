import type { AtlasImage } from "./atlas";
import type { BattleCheckV2View } from "./battle-checks-v2";
import { setAttribute, setStyle, setText } from "./dom";
import type { HudInputMode } from "./hud-hints";
import { resolveCatchDirection, resolveLeanDirection } from "./pointer-hold";
import type { ChainLook, EchoNote, PeekabooStatus, Point } from "../core";

export {
  chainIcon, peekabooEyesIcon, peekabooStarIcon, starIcon, swooshIcon,
} from "./battle-checks-icons";

export type TimingGrade = "great" | "good" | "miss";

type CheckViewBase = {
  grade: TimingGrade | null;
  hint: string | null;
  hintAt: { x: number; y: number };
};

export type BattleCheckView =
  | (CheckViewBase & {
      kind: "ring";
      x: number; y: number; radius: number; progress: number; target: number;
    })
  | (CheckViewBase & {
      kind: "charge";
      x: number; y: number; width: number; height: number; fill: number;
      great: [number, number]; good: [number, number];
    })
  | (CheckViewBase & {
      kind: "chain";
      from: { x: number; y: number }; to: { x: number; y: number }; radius: number;
      beats: { appeared: boolean; progress: number; result: "pending" | "hit" | "miss" }[];
      look: ChainLook;
    })
  | (CheckViewBase & {
      kind: "catch";
      lanes: [number, number, number]; fromX: number; catcherX: number;
      radius: number; catcher: number;
      toys: {
        appeared: boolean; progress: number; lane: number;
        result: "pending" | "hit" | "miss";
        image: AtlasImage | null; width: number; height: number;
      }[];
    })
  | (CheckViewBase & {
      kind: "lean";
      track: { x: number; y: number; width: number; height: number };
      balance: number;
      wind: { x: number; rows: number[]; length: number };
      puffs: {
        blowing: boolean; progress: number; force: number;
        result: "pending" | "hit" | "miss";
      }[];
    })
  | (CheckViewBase & {
      kind: "trace";
      rect: { x: number; y: number; width: number; height: number };
      brush: { x: number; y: number };
      points: { x: number; y: number }[];
      checkpoint: number; dry: number;
      results: ("pending" | "hit" | "miss")[];
    })
  | (CheckViewBase & {
      kind: "peekaboo";
      track: { x: number; y: number; width: number; height: number };
      progress: number; status: PeekabooStatus;
      peeks: ("pending" | "cleared" | "spotted")[];
    })
  | (CheckViewBase & {
      kind: "echo";
      x: number; y: number; phase: "demo" | "input";
      sequence: EchoNote[];
      results: ("pending" | "hit" | "miss")[];
      litNote: EchoNote | null; demoIndex: number; entered: number; time: number;
    })
  | BattleCheckV2View;

export const GRADE_GAP = 6;
export const PUFF_SPACING = 18;
export const PUFF_GAP = 10;
export const SWOOSH_CYCLES = 3;

export const gradeLabels: Record<TimingGrade, string> = {
  great: "GREAT!",
  good: "GOOD!",
  miss: "MISS",
};

export const peekabooLabels: Record<PeekabooStatus, string> = {
  safe: "LOOKING AWAY · HOLD!",
  warning: "TURN SOON...",
  watching: "WATCHING · FREEZE!",
};

export const echoChimeMeta: readonly {
  note: EchoNote;
  key: string;
  label: string;
  arrow: string;
  dir: string;
}[] = [
  { note: 0, key: "red", label: "Red", arrow: "↑", dir: "Up" },
  { note: 1, key: "yellow", label: "Yellow", arrow: "→", dir: "Right" },
  { note: 2, key: "green", label: "Green", arrow: "↓", dir: "Down" },
  { note: 3, key: "blue", label: "Blue", arrow: "←", dir: "Left" },
];

/**
 * Adapts Minigame (Claw, Skee-Ball, Boop-a-Mole, Comet Cruise, Microwave,
 * Fishing, Taco Truck) and Battle Check hint copy for Steam Deck / Gamepad
 * while keeping keyboard copy 100% unchanged.
 */
export function adaptHintForInputMode(hint: string, inputMode: HudInputMode = "keyboard"): string {
  if (inputMode !== "gamepad") return hint;
  return hint
    .replace(
      "Up Beans · Right Cheese · Down Salsa · Left Avocado.",
      "D-Pad ↑ Beans · → Cheese · ↓ Salsa · ← Avocado.",
    )
    .replace(
      "Catch the stars and slip past the space rocks!",
      "Catch the stars with Stick / D-Pad and dodge space rocks!",
    )
    .replace(/\bHold to\b/g, "Hold A to")
    .replace(/\bPress to\b/g, "Press A to")
    .replace(/\bTap to\b/g, "Tap A to")
    .replace(/\bConfirm\b/g, "A")
    .replace(/\bconfirm\b/g, "A")
    .replace(/\bEsc\b/g, "B")
    .replace(/\bLeft \/ Right\b/g, "Stick / D-Pad")
    .replace(/\bArrows\b/g, "Stick / D-Pad")
    .replace(/\bSpace\b/g, "A")
    .replace(/\bZ\b/g, "A");
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function tracePathData(points: readonly { x: number; y: number }[]): string {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");
}

export function resolveCheckPointerDirection(
  view: BattleCheckView | null,
  clientX: number,
  clientY: number,
): Point {
  if (view === null) return { x: 0, y: 0 };
  if (view.kind === "catch") {
    return resolveCatchDirection(clientY, view.lanes[0], view.lanes[2], view.lanes.length);
  }
  if (view.kind === "lean") {
    return resolveLeanDirection(clientX, view.track.x);
  }
  return { x: 0, y: 0 };
}

export function renderGrade(
  node: HTMLElement, value: TimingGrade | null, x: number, y: number,
): void {
  node.hidden = value === null;
  if (value === null) return;
  setStyle(node, "left", `${x}px`);
  setStyle(node, "top", `${y}px`);
  setAttribute(node, "class", `battle-grade battle-grade-${value}`);
  setText(node, gradeLabels[value]);
}

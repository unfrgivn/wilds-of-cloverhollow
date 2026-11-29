import type { Point, WhackSlot } from "../core";
import type { AtlasImage } from "./atlas";
import type { TimingGrade } from "./battle-checks-helpers";
import type { HudInputMode } from "./hud-hints";

export type BattleCheckV2View =
  | {
      kind: "which-one";
      x: number;
      y: number;
      cupSize: number;
      cupSpacing: number;
      phase: "show" | "shuffle" | "pick";
      hidingCup: number;
      cupSlots: [number, number, number];
      activeSwap: { pair: [number, number]; progress: number } | null;
      cursor: number;
      picked: number | null;
      targetSlot: number;
      time: number;
      revealProgress: number;
      cups: readonly (AtlasImage | null)[];
      star: AtlasImage | null;
      grade: TimingGrade | null;
      hint: string | null;
      hintAt: { x: number; y: number };
    }
  | {
      kind: "whack";
      x: number;
      y: number;
      slotSize: number;
      spread: number;
      activeSlot: WhackSlot | null;
      activeIndex: number;
      activeProgress: number;
      results: ("pending" | "hit" | "miss")[];
      lastSwing: { slot: WhackSlot; hit: boolean } | null;
      art: { slot: AtlasImage | null; pop: AtlasImage | null; hit: AtlasImage | null };
      grade: TimingGrade | null;
      hint: string | null;
      hintAt: { x: number; y: number };
    }
  | {
      kind: "spin-snag";
      rect: { x: number; y: number; width: number; height: number };
      phase: "spin" | "snag";
      turns: number;
      spinsNeeded: number;
      lastSector: number;
      spinTime: number;
      snagProgress: number;
      snagTarget: number;
      greatWindow: [number, number];
      goodWindow: [number, number];
      coil: AtlasImage | null;
      grade: TimingGrade | null;
      hint: string | null;
      hintAt: { x: number; y: number };
    };

export type BattleCheckV2Callbacks = {
  onChooseSlot: (slot: number) => void;
  onWhackSlot: (slotIndex: number) => void;
  onSpinArrow: (dir: Point) => void;
  onSnagConfirm: () => void;
  onSpinPointer: (phase: "down" | "move" | "up", event: PointerEvent) => void;
};

export type WhackSlotMeta = {
  index: number; slot: WhackSlot; dx: number; dy: number; label: string;
};

export const WHACK_SLOT_META: readonly WhackSlotMeta[] = [
  { index: 0, slot: "up", dx: 0, dy: -1, label: "Up ticket slot" },
  { index: 1, slot: "right", dx: 1, dy: 0, label: "Right ticket slot" },
  { index: 2, slot: "down", dx: 0, dy: 1, label: "Down ticket slot" },
  { index: 3, slot: "left", dx: -1, dy: 0, label: "Left ticket slot" },
  { index: 4, slot: "middle", dx: 0, dy: 0, label: "Center ticket slot" },
];

export type SpinPetalMeta = {
  sector: number; key: string; arrow: string; label: string; dir: Point;
};

export const SPIN_PETALS: readonly SpinPetalMeta[] = [
  { sector: 0, key: "up", arrow: "↑", label: "Spin up", dir: { x: 0, y: -1 } },
  { sector: 1, key: "right", arrow: "→", label: "Spin right", dir: { x: 1, y: 0 } },
  { sector: 2, key: "down", arrow: "↓", label: "Spin down", dir: { x: 0, y: 1 } },
  { sector: 3, key: "left", arrow: "←", label: "Spin left", dir: { x: -1, y: 0 } },
];

/** Returns the adaptive keyboard/gamepad keycap for a Whack-a-Ticket slot. */
export function whackKeyCap(slot: WhackSlot, inputMode: HudInputMode = "keyboard"): string {
  if (slot === "up") return "↑";
  if (slot === "right") return "→";
  if (slot === "down") return "↓";
  if (slot === "left") return "←";
  return inputMode === "gamepad" ? "A" : "Z";
}

/** Returns the adaptive Spin-Snag action button label for keyboard or gamepad. */
export function spinSnagButtonLabel(
  snagReady: boolean,
  inputMode: HudInputMode = "keyboard",
): string {
  if (!snagReady) return "SPIN!";
  return inputMode === "gamepad" ? "SNAG! [A]" : "SNAG!";
}

/** Returns the status callout text for a Which-One cup-shuffle phase. */
export function whichOnePhaseLabel(phase: "show" | "shuffle" | "pick"): string {
  if (phase === "show") return "WATCH!";
  return phase === "shuffle" ? "SHUFFLING..." : "PICK A CUP!";
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function imageKey(image: AtlasImage | null): string {
  if (image === null) return "";
  return `${image.src}|${image.frame.x},${image.frame.y},${image.frame.w},${image.frame.h}`;
}

export function reducedMotionOn(): boolean {
  return document.documentElement.dataset.reducedMotion === "on" ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export type AccessiblePointerEvent = { preventDefault: () => void; stopPropagation: () => void };
export type AccessibleClickEvent = { readonly detail: number };
export type AccessibleKeyEvent = {
  readonly key: string;
  readonly repeat?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};

export type AccessibleActionButtonTarget = {
  readonly disabled: boolean;
  readonly hidden: boolean | string;
  addEventListener: {
    (type: "pointerdown", listener: (event: AccessiblePointerEvent) => void): void;
    (type: "click", listener: (event: AccessibleClickEvent) => void): void;
    (type: "keydown", listener: (event: AccessibleKeyEvent) => void): void;
  };
};

/** Binds WCAG 2.1.1 pointerdown + VoiceOver click (detail===0) + Enter/Space keydown parity. */
export function bindAccessibleActionButton(
  button: AccessibleActionButtonTarget,
  onActivate: () => void,
  options?: { stopPropagation?: boolean },
): void {
  const canFire = (): boolean => !button.disabled && button.hidden === false;
  button.addEventListener("pointerdown", (event) => {
    if (!canFire()) return;
    event.preventDefault();
    if (options?.stopPropagation === true) event.stopPropagation();
    onActivate();
  });
  button.addEventListener("click", (event) => {
    if (event.detail === 0 && canFire()) onActivate();
  });
  button.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.key === "Enter" || event.key === " ") && event.repeat !== true && canFire()) {
      event.preventDefault();
      event.stopPropagation();
      onActivate();
    }
  });
}

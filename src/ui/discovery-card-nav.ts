import type { DiscoveryIconKind } from "./discovery-card-art";
import { modalBracketDelta, modalDigitIndex } from "./journal-nav";

export type DiscoveryStepKeyEvent = {
  key: string; code: string; repeat?: boolean;
  ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean;
};

export type DiscoveryCardStepView = {
  index: number; total: number; badge: string; heading: string;
  body: string; counter: string; headings: readonly string[];
};

export type DiscoveryCardView = {
  open: boolean; id: DiscoveryIconKind; title: string; subtitle: string; description: string;
  accent: string; tint: string; inputMode: "keyboard" | "gamepad" | "touch";
  controlBadge: string; controlInstruction: string; dismissLabel: string; dismissHint: string;
  step?: DiscoveryCardStepView | null; showBack?: boolean;
};

export type DiscoveryCardOverlay = {
  isOpen: () => boolean; open: (view: DiscoveryCardView, trigger?: HTMLElement | null) => void;
  render: (view: DiscoveryCardView | null) => void;
  close: (options?: { restoreFocus?: boolean }) => void;
  onDismiss: (callback: () => void) => void; onPrimary?: (callback: () => void) => void;
  onBack?: (callback: () => void) => void;
  onSelectStep?: (callback: (index: number) => void) => void;
};

/** Maps unmodified walkthrough step shortcuts (1-9, [/], Home/End, tablist arrows) to index. */
export function discoveryCardStepJump(
  event: DiscoveryStepKeyEvent, step: { index: number; total: number } | null, inTablist: boolean,
): number | null {
  if (step === null || step.total <= 1 || event.repeat === true || event.ctrlKey === true ||
    event.metaKey === true || event.altKey === true || event.shiftKey === true) return null;
  const digit = modalDigitIndex(event, step.total);
  if (digit !== -1) return digit;
  const bracket = modalBracketDelta(event);
  if (bracket !== 0) return Math.max(0, Math.min(step.total - 1, step.index + bracket));
  if (event.key === "Home" || event.code === "Home") return 0;
  if (event.key === "End" || event.code === "End") return step.total - 1;
  if (inTablist) {
    if (event.key === "ArrowLeft" || event.code === "ArrowLeft")
      return (step.index - 1 + step.total) % step.total;
    if (event.key === "ArrowRight" || event.code === "ArrowRight")
      return (step.index + 1) % step.total;
  }
  return null;
}

export function isStepJumpRepeatKey(event: DiscoveryStepKeyEvent): boolean {
  return event.repeat === true && !event.ctrlKey && !event.metaKey && !event.altKey && (
    /^Digit[1-9]$/.test(event.code) || event.code === "BracketLeft" ||
    event.code === "BracketRight" || event.code === "Home" || event.code === "End"
  );
}

/** Builds a zero-churn render signature for a DiscoveryCardView. */
export function discoveryCardSignature(view: DiscoveryCardView): string {
  const step = view.step ?? null;
  const stepSig = step === null
    ? "single"
    : `${step.index}/${step.total}|${step.badge}|${step.heading}|` +
      `${step.body}|${view.showBack === true}`;
  return `${view.id}|${view.title}|${view.subtitle}|${view.description}|` +
    `${view.accent}|${view.tint}|${view.inputMode}|${view.controlBadge}|` +
    `${view.controlInstruction}|${view.dismissLabel}|${view.dismissHint}|${stepSig}`;
}

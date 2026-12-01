import "./discovery-card.css";
import "./discovery-card-polish.css";
import { createIconSvg, createPortraitBadge, type DiscoveryIconKind } from "./discovery-card-art";
import { element, setAttribute, setStyle, setText } from "./dom";
import { modalBracketDelta, modalDigitIndex } from "./journal-nav";
import { preloadPortraitMedallions } from "./portrait-medallion";

export type { DiscoveryIconKind };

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

const isStepJumpRepeatKey = (event: DiscoveryStepKeyEvent): boolean =>
  event.repeat === true && !event.ctrlKey && !event.metaKey && !event.altKey && (
    /^Digit[1-9]$/.test(event.code) || event.code === "BracketLeft" ||
    event.code === "BracketRight" || event.code === "Home" || event.code === "End"
  );

/**
 * Mounts the celebratory die-cut hand-inked watercolor "New Discovery!" modal
 * card with WCAG dialog semantics, focus restoration, adaptive input badges,
 * live walkthrough progress bar, and `>= 44 CSS px` iOS touch parity.
 */
export function createDiscoveryCard(root: HTMLElement): DiscoveryCardOverlay {
  const backdrop = element("div", "sticker-ui discovery-backdrop", root);
  backdrop.hidden = true;

  const card = element("section", "discovery-card", backdrop);
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "discovery-card-title");
  card.setAttribute("aria-describedby", "discovery-card-desc");
  card.tabIndex = -1;

  const ribbon = element("div", "discovery-ribbon", card);
  const starLeft = element("span", "discovery-ribbon-star", ribbon);
  starLeft.setAttribute("aria-hidden", "true"); starLeft.textContent = "★";
  const ribbonText = element("span", "discovery-ribbon-label", ribbon);
  ribbonText.textContent = "NEW DISCOVERY!";
  const starRight = element("span", "discovery-ribbon-star", ribbon);
  starRight.setAttribute("aria-hidden", "true"); starRight.textContent = "★";

  const hero = element("div", "discovery-hero", card);
  const medallion = element("div", "discovery-medallion", hero);
  const copy = element("div", "discovery-copy", hero);
  const meta = element("div", "discovery-meta", copy);
  const subtitle = element("span", "discovery-subtitle", meta);
  const stepCounter = element("span", "discovery-step-counter", meta);
  stepCounter.setAttribute("aria-live", "polite");
  stepCounter.setAttribute("aria-atomic", "true");
  stepCounter.hidden = true;
  const title = element("h2", "discovery-title", copy);
  title.id = "discovery-card-title";
  const desc = element("p", "discovery-desc", copy);
  desc.id = "discovery-card-desc";

  const control = element("div", "discovery-control", card);
  const controlBadge = element("kbd", "discovery-control-badge", control);
  const controlText = element("span", "discovery-control-text", control);

  const stepPanel = element("div", "discovery-step-panel", card);
  stepPanel.hidden = true;
  const stepProgress = element("div", "discovery-step-progress", stepPanel);
  stepProgress.setAttribute("role", "progressbar"); stepProgress.hidden = true;
  stepProgress.setAttribute("aria-valuemin", "1");
  stepProgress.setAttribute("aria-valuemax", "3");
  stepProgress.setAttribute("aria-valuenow", "1");
  stepProgress.setAttribute("aria-valuetext", "Step 1 of 3");
  stepProgress.setAttribute("aria-label", "Walkthrough step 1 of 3");
  const stepProgressFill = element("span", "discovery-step-progress-fill", stepProgress);
  stepProgressFill.setAttribute("aria-hidden", "true");
  const stepHeader = element("div", "discovery-step-header", stepPanel);
  const stepBadge = element("kbd", "discovery-step-badge", stepHeader);
  const stepHeading = element("h3", "discovery-step-heading", stepHeader);
  const stepBody = element("p", "discovery-step-body", stepPanel);
  stepBody.id = "discovery-step-body";

  const actions = element("div", "discovery-actions", card);
  const navRow = element("div", "discovery-nav-row", actions);
  const backBtn = element("button", "discovery-back-btn", navRow);
  backBtn.type = "button"; backBtn.textContent = "← Back"; backBtn.hidden = true;
  backBtn.title = "Previous walkthrough step (← / [)";
  const stepDots = element("div", "discovery-step-dots", navRow);
  stepDots.setAttribute("role", "tablist"); stepDots.hidden = true;
  stepDots.setAttribute("aria-label", "Walkthrough steps");
  const dismissBtn = element("button", "discovery-dismiss-btn", navRow);
  dismissBtn.type = "button"; dismissBtn.textContent = "Got it!";
  dismissBtn.title = "Next step or close (Enter / Space)";
  const dismissHint = element("span", "discovery-dismiss-hint", actions);

  let openState = false, activeStep: DiscoveryCardStepView | null = null;
  let lastIcon: DiscoveryIconKind | null = null, lastSig = "";
  let dotButtons: HTMLButtonElement[] = [], previousFocus: HTMLElement | null = null;
  let dismissHandler: () => void = () => undefined, primaryHandler: (() => void) | null = null;
  let backHandler: () => void = () => undefined;
  let selectStepHandler: (index: number) => void = () => undefined;

  const fireDismiss = (): void => { if (openState) dismissHandler(); };
  const firePrimary = (): void => {
    if (!openState) return;
    if (primaryHandler !== null) primaryHandler(); else dismissHandler();
  };

  const syncDotCount = (count: number): void => {
    if (dotButtons.length === count) return;
    dotButtons = [];
    stepDots.replaceChildren();
    for (let index = 0; index < count; index += 1) {
      const dot = element("button", "discovery-step-dot", stepDots);
      dot.type = "button"; dot.setAttribute("role", "tab"); dot.dataset.stepIndex = String(index);
      const pip = element("span", "discovery-step-dot-pip", dot);
      pip.setAttribute("aria-hidden", "true");
      dot.addEventListener("click", (event) => {
        event.stopPropagation(); if (openState) selectStepHandler(index);
      });
      dotButtons.push(dot);
    }
  };

  backBtn.addEventListener("click", (e) => { e.stopPropagation(); if (openState) backHandler(); });
  dismissBtn.addEventListener("click", (e) => { e.stopPropagation(); firePrimary(); });
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) fireDismiss(); });

  const onKeydown = (event: KeyboardEvent): void => {
    if (!openState || activeStep === null) return;
    const active = document.activeElement;
    const inTablist = active instanceof HTMLElement && stepDots.contains(active);
    const nextIdx = discoveryCardStepJump(event, activeStep, inTablist);
    if (nextIdx !== null) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      if (nextIdx !== activeStep.index) selectStepHandler(nextIdx);
      if (inTablist) dotButtons[nextIdx]?.focus({ preventScroll: true });
      return;
    }
    if (isStepJumpRepeatKey(event)) {
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("keydown", onKeydown, true);

  const applyView = (view: DiscoveryCardView): void => {
    const step = view.step ?? null;
    activeStep = step;
    const stepSig = step === null
      ? "single"
      : `${step.index}/${step.total}|${step.badge}|${step.heading}|` +
        `${step.body}|${view.showBack === true}`;
    const sig =
      `${view.id}|${view.title}|${view.subtitle}|${view.description}|` +
      `${view.accent}|${view.tint}|${view.inputMode}|${view.controlBadge}|` +
      `${view.controlInstruction}|${view.dismissLabel}|${view.dismissHint}|${stepSig}`;
    if (sig === lastSig) return;
    lastSig = sig;
    setAttribute(card, "data-discovery-id", view.id);
    setAttribute(card, "data-input-mode", view.inputMode);
    setAttribute(card, "data-walkthrough", step !== null ? "true" : "false");
    setAttribute(
      card, "aria-describedby", step !== null ? "discovery-step-body" : "discovery-card-desc",
    );
    setStyle(card, "--disc-accent", view.accent); setStyle(card, "--disc-tint", view.tint);
    if (lastIcon !== view.id) {
      lastIcon = view.id;
      medallion.replaceChildren(createIconSvg(view.id), createPortraitBadge(view.id));
    }
    setText(subtitle, view.subtitle); setText(title, view.title); setText(desc, view.description);
    setAttribute(control, "data-input-mode", view.inputMode);
    setText(controlBadge, view.controlBadge); setText(controlText, view.controlInstruction);
    setText(dismissBtn, view.dismissLabel); setText(dismissHint, view.dismissHint);

    if (step !== null) {
      desc.hidden = true; control.hidden = true;
      stepCounter.hidden = false; setText(stepCounter, step.counter);
      stepPanel.hidden = false;
      const total = Math.max(1, step.total), current = step.index + 1;
      const stepTitle = `Walkthrough step ${current} of ${total}`;
      stepProgress.hidden = false;
      setAttribute(stepProgress, "aria-valuemax", String(total));
      setAttribute(stepProgress, "aria-valuenow", String(current));
      setAttribute(stepProgress, "aria-valuetext", `Step ${current} of ${total}`);
      setAttribute(stepProgress, "aria-label", stepTitle);
      setAttribute(stepProgress, "title", stepTitle);
      setStyle(stepProgressFill, "width", `${Math.round((current / total) * 100)}%`);
      setAttribute(stepPanel, "data-input-mode", view.inputMode);
      setText(stepBadge, step.badge); setText(stepHeading, step.heading);
      setText(stepBody, step.body);
      const showBack = view.showBack === true;
      if (!showBack && document.activeElement === backBtn) {
        dismissBtn.focus({ preventScroll: true });
      }
      backBtn.hidden = !showBack; stepDots.hidden = false;
      syncDotCount(step.total);
      for (let index = 0; index < dotButtons.length; index += 1) {
        const dot = dotButtons[index];
        if (dot === undefined) continue;
        setAttribute(dot, "aria-selected", index === step.index ? "true" : "false");
        const stepLabel = step.headings[index] ?? `Step ${index + 1}`;
        setAttribute(dot, "aria-label", `Step ${index + 1} of ${step.total}: ${stepLabel}`);
        dot.title = `${stepLabel} (${index + 1})`;
      }
    } else {
      desc.hidden = false; control.hidden = false;
      stepCounter.hidden = true; stepProgress.hidden = true;
      stepPanel.hidden = true; backBtn.hidden = true; stepDots.hidden = true;
    }
  };

  const open = (view: DiscoveryCardView, trigger?: HTMLElement | null): void => {
    if (!openState) {
      const active = document.activeElement;
      previousFocus = trigger ??
        (active instanceof HTMLElement && active !== document.body && !backdrop.contains(active)
          ? active : null);
    }
    openState = true;
    void preloadPortraitMedallions();
    applyView(view);
    backdrop.hidden = false;
    dismissBtn.focus({ preventScroll: true });
  };

  const close = (options?: { restoreFocus?: boolean }): void => {
    if (!openState) return;
    openState = false; activeStep = null; backdrop.hidden = true;
    const toRestore = previousFocus; previousFocus = null;
    if (
      options?.restoreFocus !== false && toRestore !== null &&
      toRestore.isConnected && toRestore.offsetParent !== null
    ) toRestore.focus({ preventScroll: true });
  };

  return {
    isOpen: () => openState, open, close,
    render: (view) => {
      if (view === null || !view.open) { if (openState) close({ restoreFocus: false }); return; }
      if (!openState) open(view); else applyView(view);
    },
    onDismiss: (callback) => { dismissHandler = callback; },
    onPrimary: (callback) => { primaryHandler = callback; },
    onBack: (callback) => { backHandler = callback; },
    onSelectStep: (callback) => { selectStepHandler = callback; },
  };
}

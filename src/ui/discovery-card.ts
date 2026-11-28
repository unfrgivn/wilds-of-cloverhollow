import "./discovery-card.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  createPortraitMedallion,
  createPortraitMedallionStack,
  discoveryPortraitCast,
  preloadPortraitMedallions,
} from "./portrait-medallion";

export type DiscoveryIconKind =
  | "lantern"
  | "lasso"
  | "flute"
  | "dash"
  | "charm-pins"
  | "dual-combos"
  | "clubhouse-garden"
  | "encore-shrine";

export type DiscoveryCardStepView = {
  index: number;
  total: number;
  badge: string;
  heading: string;
  body: string;
  counter: string;
  headings: readonly string[];
};

export type DiscoveryCardView = {
  open: boolean;
  id: DiscoveryIconKind;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  tint: string;
  inputMode: "keyboard" | "gamepad" | "touch";
  controlBadge: string;
  controlInstruction: string;
  dismissLabel: string;
  dismissHint: string;
  step?: DiscoveryCardStepView | null;
  showBack?: boolean;
};

export type DiscoveryCardOverlay = {
  isOpen: () => boolean;
  open: (view: DiscoveryCardView, trigger?: HTMLElement | null) => void;
  render: (view: DiscoveryCardView | null) => void;
  close: (options?: { restoreFocus?: boolean }) => void;
  onDismiss: (callback: () => void) => void;
  onPrimary?: (callback: () => void) => void;
  onBack?: (callback: () => void) => void;
  onSelectStep?: (callback: (index: number) => void) => void;
};

const SVG_NS = "http://www.w3.org/2000/svg";

// Hand-inked 64x64 storybook medallion illustrations (warm #47321f ink outlines,
// pastel watercolor fills, golden star sparkles) matching Wilds of Cloverhollow's sticker style.
const DISCOVERY_ICON_MARKUP: Readonly<Record<DiscoveryIconKind, string>> = {
  lantern:
    '<circle cx="32" cy="36" r="22" fill="#e6d4ff" opacity="0.72"/>' +
    '<path d="M24 16 C24 9 40 9 40 16" fill="none" stroke="#47321f" ' +
    'stroke-width="2.6" stroke-linecap="round"/>' +
    '<rect x="21" y="16" width="22" height="5.5" rx="2.5" fill="#f3c552" ' +
    'stroke="#47321f" stroke-width="2.2"/>' +
    '<path d="M22 21.5 L19 46 C19 48.5 21 50 24 50 H40 C43 50 45 48.5 45 46 L42 21.5 Z" ' +
    'fill="#c59cf5" stroke="#47321f" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<ellipse cx="32" cy="35" rx="7.5" ry="10.5" fill="#f8eeff"/>' +
    '<path d="M32 27.5 L34 33 L39.5 35 L34 37 L32 42.5 L30 37 L24.5 35 L30 33 Z" ' +
    'fill="#ffe47a" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<rect x="20" y="49" width="24" height="5.5" rx="2.5" fill="#e3a844" ' +
    'stroke="#47321f" stroke-width="2.2"/>' +
    '<path d="M12 24 L13.8 27.2 L17 29 L13.8 30.8 L12 34 L10.2 30.8 L7 29 L10.2 27.2 Z" ' +
    'fill="#ffe47a" stroke="#47321f" stroke-width="1.1"/>' +
    '<path d="M52 21 L53.3 23.6 L56 25 L53.3 26.4 L52 29 L50.7 26.4 L48 25 L50.7 23.6 Z" ' +
    'fill="#fff2b2" stroke="#47321f" stroke-width="1.1"/>',

  lasso:
    '<path d="M23.2 28.58 C20.36 25.12 22.19 19.78 27.74 15.34 ' +
    'C33.3 10.91 41.3 8.39 47.57 9.1 C53.84 9.81 56.95 13.59 55.28 18.47 ' +
    'C53.6 23.35 47.52 28.21 40.21 30.51 C32.91 32.81 26.04 32.03 23.2 28.58 Z" ' +
    'fill="none" stroke="#47321f" stroke-width="8.4" stroke-linejoin="round"/>' +
    '<path d="M23.2 28.58 C17.6 32.8 18.4 39.2 27.6 41.6 C37.2 44 36.4 53.6 20.8 51.6" ' +
    'fill="none" stroke="#47321f" stroke-width="8.4" stroke-linecap="round"/>' +
    '<path d="M23.2 28.58 C20.36 25.12 22.19 19.78 27.74 15.34" ' +
    'fill="none" stroke="#ef7e9d" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M27.74 15.34 C33.3 10.91 41.3 8.39 47.57 9.1" ' +
    'fill="none" stroke="#f7c948" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M47.57 9.1 C53.84 9.81 56.95 13.59 55.28 18.47" ' +
    'fill="none" stroke="#6cc98a" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M55.28 18.47 C53.6 23.35 47.52 28.21 40.21 30.51" ' +
    'fill="none" stroke="#5fc0e3" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M40.21 30.51 C32.91 32.81 26.04 32.03 23.2 28.58" ' +
    'fill="none" stroke="#b48be8" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M23.2 28.58 C20.4 30.69 19.2 33.35 19.85 35.77" ' +
    'fill="none" stroke="#ef7e9d" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M19.85 35.77 C20.5 38.2 23 40.4 27.6 41.6" ' +
    'fill="none" stroke="#f7c948" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M27.6 41.6 C32.4 42.8 34.6 45.8 33.65 48.25" ' +
    'fill="none" stroke="#6cc98a" stroke-width="4.4" stroke-linecap="round"/>' +
    '<path d="M33.65 48.25 C32.7 50.7 28.6 52.6 20.8 51.6" ' +
    'fill="none" stroke="#5fc0e3" stroke-width="4.4" stroke-linecap="round"/>' +
    '<ellipse cx="23.2" cy="28.58" rx="5.8" ry="4" transform="rotate(-22 23.2 28.58)" ' +
    'fill="#f3ce95" stroke="#47321f" stroke-width="2.6"/>' +
    '<path d="M21.8 25.2 L24.6 32" fill="none" stroke="#47321f" ' +
    'stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M17.2 43.8 L19.14 48.13 L23.86 48.64 L20.34 51.82 L21.31 56.46 ' +
    'L17.2 54.1 L13.09 56.46 L14.06 51.82 L10.54 48.64 L15.26 48.13 Z" ' +
    'fill="#f5cb5c" stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path d="M51 40 L52.6 43.2 L55.8 44.8 L52.6 46.4 L51 49.6 L49.4 46.4 ' +
    'L46.2 44.8 L49.4 43.2 Z" ' +
    'fill="#ffe68a" stroke="#47321f" stroke-width="1.3" stroke-linejoin="round"/>',

  flute:
    '<g transform="rotate(-26 32 34)">' +
    '<rect x="7" y="29" width="50" height="9" rx="4.5" fill="#d9eef5" ' +
    'stroke="#47321f" stroke-width="2.4"/>' +
    '<rect x="10" y="31" width="44" height="2.4" rx="1.2" fill="#ffffff" opacity="0.8"/>' +
    '<circle cx="17" cy="33.5" r="2.2" fill="#f5c654" stroke="#47321f" stroke-width="1.4"/>' +
    '<circle cx="27" cy="33.5" r="2" fill="#7ecce6" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="34" cy="33.5" r="2" fill="#a2ce8f" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="41" cy="33.5" r="2" fill="#f2b2c6" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="48" cy="33.5" r="2" fill="#f5dc82" stroke="#47321f" stroke-width="1.3"/>' +
    '</g>' +
    '<path d="M23 24 V13 L32 11 V21" fill="none" stroke="#47321f" ' +
    'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="20.5" cy="24.5" r="3.2" fill="#f2b2c6" stroke="#47321f" stroke-width="1.8"/>' +
    '<circle cx="29.5" cy="21.5" r="3.2" fill="#7ecce6" stroke="#47321f" stroke-width="1.8"/>' +
    '<path d="M46 42 V32 L53 30.5 V39.5" fill="none" stroke="#47321f" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="43.8" cy="42.5" r="2.9" fill="#ffe27a" stroke="#47321f" stroke-width="1.7"/>',

  dash:
    '<path d="M10 25 H24 M7 34 H20 M12 43 H23" fill="none" stroke="#7ecce6" ' +
    'stroke-width="3.2" stroke-linecap="round"/>' +
    '<path d="M24 44 C24 34 30 27 36 22 L42 29 C46 31 54 32 55 38 ' +
    'C56 44 52 47 45 47 H27 C24.8 47 24 45.8 24 44 Z" ' +
    'fill="#a2ce8f" stroke="#47321f" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M24 44 H54 C54 47.5 51 49 46 49 H27 C24.5 49 24 47 24 44 Z" ' +
    'fill="#fffdf7" stroke="#47321f" stroke-width="2.1"/>' +
    '<path d="M25 32 C18 25 19 16 29 15 C26 20 29 22 33 21 C30 25 30 29 25 32 Z" ' +
    'fill="#fff6cf" stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<path d="M36 29 L40 31 M38 33 L42 35" stroke="#fffdf7" ' +
    'stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M49 15 L50.8 18.6 L54.4 20.4 L50.8 22.2 L49 25.8 ' +
    'L47.2 22.2 L43.6 20.4 L47.2 18.6 Z" ' +
    'fill="#ffe27a" stroke="#47321f" stroke-width="1.3" stroke-linejoin="round"/>',

  "charm-pins":
    '<polygon points="24,38 18,55 26,50.5 31.5,55 31.5,40" fill="#ef8fa6" ' +
    'stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<polygon points="40,38 46,55 38,50.5 32.5,55 32.5,40" fill="#ef8fa6" ' +
    'stroke="#47321f" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<circle cx="32" cy="27" r="18" fill="#fcefc8" stroke="#47321f" stroke-width="2.6"/>' +
    '<circle cx="32" cy="27" r="14" fill="none" stroke="#e4b448" stroke-width="2"/>' +
    '<polygon points="32,14.5 35.6,22.2 44,23.1 37.8,28.8 39.6,37.2 ' +
    '32,33 24.4,37.2 26.2,28.8 20,23.1 28.4,22.2" ' +
    'fill="#f8c846" stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<circle cx="23.5" cy="18.5" r="2.2" fill="#ffffff" opacity="0.85"/>',

  "dual-combos":
    '<path d="M24 44 C13 36 10 30 11.5 24.5 C13.2 18.5 20.5 17.8 24 23 ' +
    'C27.5 17.8 34.8 18.5 36.5 24.5 C38 30 35 36 24 44 Z" ' +
    'fill="#f29cb8" stroke="#47321f" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<path d="M40 48 C29.5 40.5 26.5 35 28 29.8 C29.6 24.2 36.5 23.6 40 28.5 ' +
    'C43.5 23.6 50.4 24.2 52 29.8 C53.5 35 50.5 40.5 40 48 Z" ' +
    'fill="#96d7e8" stroke="#47321f" stroke-width="2.3" stroke-linejoin="round"/>' +
    '<path d="M32 10 L34.6 17.4 L42 20 L34.6 22.6 L32 30 L29.4 22.6 L22 20 L29.4 17.4 Z" ' +
    'fill="#ffe27a" stroke="#47321f" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<circle cx="15" cy="15" r="2.2" fill="#ffe68a" stroke="#47321f" stroke-width="1.1"/>' +
    '<circle cx="51" cy="17" r="2.2" fill="#ffe68a" stroke="#47321f" stroke-width="1.1"/>',

  "clubhouse-garden":
    '<path d="M14 40 H50 L47 53 H17 Z" fill="#c98e5b" ' +
    'stroke="#47321f" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<rect x="11" y="35" width="42" height="6.5" rx="3" fill="#dfb07e" ' +
    'stroke="#47321f" stroke-width="2.3"/>' +
    '<path d="M32 35 V23" stroke="#47321f" stroke-width="2.6" stroke-linecap="round"/>' +
    '<path d="M32 31 C24 31 19 26 19 21 C25 20 30 24 32 31 Z" fill="#89c97a" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<path d="M32 31 C40 31 45 26 45 21 C39 20 34 24 32 31 Z" fill="#a2d98f" ' +
    'stroke="#47321f" stroke-width="2.1" stroke-linejoin="round"/>' +
    '<circle cx="32" cy="18" r="8.5" fill="#ffd452" stroke="#47321f" stroke-width="2.3"/>' +
    '<circle cx="29.5" cy="15.5" r="2.2" fill="#fff8d6"/>' +
    '<path d="M49 12 L50.6 15.2 L53.8 16.8 L50.6 18.4 L49 21.6 ' +
    'L47.4 18.4 L44.2 16.8 L47.4 15.2 Z" ' +
    'fill="#ffe68a" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>',

  "encore-shrine":
    '<path d="M16 52 V28 C16 17 23 12 32 12 C41 12 48 17 48 28 V52 Z" ' +
    'fill="#efe6d4" stroke="#47321f" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M22 52 V30 C22 23 26.5 19 32 19 C37.5 19 42 23 42 30 V52 Z" ' +
    'fill="#d9c2f7" stroke="#47321f" stroke-width="2.1"/>' +
    '<rect x="11" y="50" width="42" height="5.5" rx="2.5" fill="#d8c3a5" ' +
    'stroke="#47321f" stroke-width="2.2"/>' +
    '<polygon points="32,23 34.4,28.4 40.2,29 35.8,32.9 37.1,38.6 ' +
    '32,35.6 26.9,38.6 28.2,32.9 23.8,29 29.6,28.4" ' +
    'fill="#ffe27a" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
    '<circle cx="19" cy="12" r="2.8" fill="#ffe68a" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="32" cy="7.5" r="3.4" fill="#ffd24d" stroke="#47321f" stroke-width="1.4"/>' +
    '<circle cx="45" cy="12" r="2.8" fill="#ffe68a" stroke="#47321f" stroke-width="1.3"/>',
};

function createIconSvg(kind: DiscoveryIconKind): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "discovery-icon");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = DISCOVERY_ICON_MARKUP[kind];
  return svg;
}

function createPortraitBadge(kind: DiscoveryIconKind): HTMLSpanElement {
  const { castIds, expression } = discoveryPortraitCast(kind);
  const badge = element("span", "discovery-portrait-badge");
  setAttribute(badge, "aria-hidden", "true");
  if (castIds.length > 1) {
    setAttribute(badge, "data-stack", "true");
    badge.append(createPortraitMedallionStack(castIds, expression, { size: 24 }));
  } else if (castIds[0] !== undefined) {
    badge.append(createPortraitMedallion(castIds[0], expression, { size: 28 }));
  }
  return badge;
}

/**
 * Mounts the celebratory die-cut hand-inked watercolor "New Discovery!" modal
 * card with WCAG dialog semantics, focus restoration, adaptive input badges,
 * and `>= 44 CSS px` iOS touch parity.
 */
export function createDiscoveryCard(root: HTMLElement): DiscoveryCardOverlay {
  const backdrop = element("div", "sticker-ui discovery-backdrop", root);
  backdrop.hidden = true;

  const card = element("section", "discovery-card", backdrop);
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "discovery-card-title");
  card.setAttribute("aria-describedby", "discovery-card-desc");
  card.tabIndex = -1;

  const ribbon = element("div", "discovery-ribbon", card);
  const starLeft = element("span", "discovery-ribbon-star", ribbon);
  starLeft.setAttribute("aria-hidden", "true");
  starLeft.textContent = "★";
  const ribbonText = element("span", "discovery-ribbon-label", ribbon);
  ribbonText.textContent = "NEW DISCOVERY!";
  const starRight = element("span", "discovery-ribbon-star", ribbon);
  starRight.setAttribute("aria-hidden", "true");
  starRight.textContent = "★";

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
  const stepHeader = element("div", "discovery-step-header", stepPanel);
  const stepBadge = element("kbd", "discovery-step-badge", stepHeader);
  const stepHeading = element("h3", "discovery-step-heading", stepHeader);
  const stepBody = element("p", "discovery-step-body", stepPanel);
  stepBody.id = "discovery-step-body";

  const actions = element("div", "discovery-actions", card);
  const navRow = element("div", "discovery-nav-row", actions);
  const backBtn = element("button", "discovery-back-btn", navRow);
  backBtn.type = "button";
  backBtn.textContent = "← Back";
  backBtn.hidden = true;
  const stepDots = element("div", "discovery-step-dots", navRow);
  stepDots.setAttribute("role", "tablist");
  stepDots.setAttribute("aria-label", "Walkthrough steps");
  stepDots.hidden = true;
  const dismissBtn = element("button", "discovery-dismiss-btn", navRow);
  dismissBtn.type = "button";
  dismissBtn.textContent = "Got it!";
  const dismissHint = element("span", "discovery-dismiss-hint", actions);

  let openState = false;
  let lastIcon: DiscoveryIconKind | null = null;
  let lastSig = "";
  let dotButtons: HTMLButtonElement[] = [];
  let previousFocus: HTMLElement | null = null;
  let dismissHandler: () => void = () => undefined;
  let primaryHandler: (() => void) | null = null;
  let backHandler: () => void = () => undefined;
  let selectStepHandler: (index: number) => void = () => undefined;

  const fireDismiss = (): void => {
    if (!openState) return;
    dismissHandler();
  };

  const firePrimary = (): void => {
    if (!openState) return;
    if (primaryHandler !== null) primaryHandler();
    else dismissHandler();
  };

  const syncDotCount = (count: number): void => {
    if (dotButtons.length === count) return;
    dotButtons = [];
    stepDots.replaceChildren();
    for (let index = 0; index < count; index += 1) {
      const dot = element("button", "discovery-step-dot", stepDots);
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.dataset.stepIndex = String(index);
      const pip = element("span", "discovery-step-dot-pip", dot);
      pip.setAttribute("aria-hidden", "true");
      dot.addEventListener("click", (event) => {
        event.stopPropagation();
        if (!openState) return;
        selectStepHandler(index);
      });
      dotButtons.push(dot);
    }
  };

  backBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!openState) return;
    backHandler();
  });
  dismissBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    firePrimary();
  });
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) fireDismiss();
  });

  const applyView = (view: DiscoveryCardView): void => {
    const step = view.step ?? null;
    const stepSig =
      step === null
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
      card,
      "aria-describedby",
      step !== null ? "discovery-step-body" : "discovery-card-desc",
    );
    setStyle(card, "--disc-accent", view.accent);
    setStyle(card, "--disc-tint", view.tint);
    if (lastIcon !== view.id) {
      lastIcon = view.id;
      medallion.replaceChildren(createIconSvg(view.id), createPortraitBadge(view.id));
    }
    setText(subtitle, view.subtitle);
    setText(title, view.title);
    setText(desc, view.description);
    setAttribute(control, "data-input-mode", view.inputMode);
    setText(controlBadge, view.controlBadge);
    setText(controlText, view.controlInstruction);
    setText(dismissBtn, view.dismissLabel);
    setText(dismissHint, view.dismissHint);

    if (step !== null) {
      desc.hidden = true;
      control.hidden = true;
      stepCounter.hidden = false;
      setText(stepCounter, step.counter);
      stepPanel.hidden = false;
      setAttribute(stepPanel, "data-input-mode", view.inputMode);
      setText(stepBadge, step.badge);
      setText(stepHeading, step.heading);
      setText(stepBody, step.body);
      const showBack = view.showBack === true;
      if (!showBack && document.activeElement === backBtn) {
        dismissBtn.focus({ preventScroll: true });
      }
      backBtn.hidden = !showBack;
      stepDots.hidden = false;
      syncDotCount(step.total);
      for (let index = 0; index < dotButtons.length; index += 1) {
        const dot = dotButtons[index];
        if (dot === undefined) continue;
        const selected = index === step.index;
        setAttribute(dot, "aria-selected", selected ? "true" : "false");
        const stepLabel = step.headings[index] ?? `Step ${index + 1}`;
        setAttribute(dot, "aria-label", `Step ${index + 1} of ${step.total}: ${stepLabel}`);
      }
    } else {
      desc.hidden = false;
      control.hidden = false;
      stepCounter.hidden = true;
      stepPanel.hidden = true;
      backBtn.hidden = true;
      stepDots.hidden = true;
    }
  };

  const open = (view: DiscoveryCardView, trigger?: HTMLElement | null): void => {
    if (!openState) {
      const active = document.activeElement;
      previousFocus =
        trigger ??
        (active instanceof HTMLElement && active !== document.body && !backdrop.contains(active)
          ? active
          : null);
    }
    openState = true;
    void preloadPortraitMedallions();
    applyView(view);
    backdrop.hidden = false;
    dismissBtn.focus({ preventScroll: true });
  };

  const close = (options?: { restoreFocus?: boolean }): void => {
    if (!openState) return;
    openState = false;
    backdrop.hidden = true;
    const toRestore = previousFocus;
    previousFocus = null;
    if (
      options?.restoreFocus !== false &&
      toRestore !== null &&
      toRestore.isConnected &&
      toRestore.offsetParent !== null
    ) {
      toRestore.focus({ preventScroll: true });
    }
  };

  return {
    isOpen: () => openState,
    open,
    render: (view) => {
      if (view === null || !view.open) {
        if (openState) close({ restoreFocus: false });
        return;
      }
      if (!openState) open(view);
      else applyView(view);
    },
    close,
    onDismiss: (callback) => {
      dismissHandler = callback;
    },
    onPrimary: (callback) => {
      primaryHandler = callback;
    },
    onBack: (callback) => {
      backHandler = callback;
    },
    onSelectStep: (callback) => {
      selectStepHandler = callback;
    },
  };
}

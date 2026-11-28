import "./save-bookmarks.css";
import type { ActionFrame } from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import type { SlotIndex, SlotSummary } from "../shell/save-slots";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";

const BOOKMARK_SLOTS: readonly SlotIndex[] = [1, 2, 3];

export type SaveBookmarkFeedbackCue =
  | "open" | "close" | "prompt-open" | "prompt-close" | "select" | "copy" | "erase";

/** Maps Save Bookmarks dialog interactions to warm storybook UI foley effects. */
export function saveBookmarkFeedbackEffect(cue: SaveBookmarkFeedbackCue): CompanionAudioEffect {
  if (cue === "open" || cue === "prompt-open") return "card-open";
  if (cue === "close" || cue === "prompt-close") return "card-close";
  if (cue === "select") return "paper-flip";
  if (cue === "copy") return "toggle-on";
  return "sticker-peel";
}

export type SaveBookmarkPortrait = { id: string; name: string; image: AtlasImage | null };
export type SaveBookmarkCardView = {
  summary: SlotSummary; active: boolean; portraits: readonly SaveBookmarkPortrait[];
};
export type SaveBookmarksView = {
  open: boolean; activeSlot: SlotIndex;
  slots: readonly [SaveBookmarkCardView, SaveBookmarkCardView, SaveBookmarkCardView];
  inputMode?: "keyboard" | "gamepad"; touchActive?: boolean;
};
export type SaveBookmarksCallbacks = {
  onPlay: (slot: SlotIndex) => void; onStartFresh: (slot: SlotIndex) => void;
  onCopy: (from: SlotIndex, to: SlotIndex) => void; onErase: (slot: SlotIndex) => void;
  onClose: () => void; onNavigate?: () => void;
  onFeedback?: (cue: SaveBookmarkFeedbackCue) => void;
};
export type SaveBookmarksOverlay = {
  render: (view: SaveBookmarksView) => void; isOpen: () => boolean;
  open: (trigger?: HTMLElement | null) => void; close: (opts?: { restoreFocus?: boolean }) => void;
  announce: (message: string) => void; handleKeydown: (event: KeyboardEvent) => boolean;
  stepGamepad: (frame: ActionFrame, previous: ActionFrame) => boolean;
};

type CardAction = "play" | "copy" | "erase" | "start-fresh";
type PromptState = null | { kind: "erase"; slot: SlotIndex } | { kind: "copy"; from: SlotIndex };
type PortraitNodes = { wrap: HTMLSpanElement; img: HTMLSpanElement; initial: HTMLSpanElement };
type CardNodes = {
  slot: SlotIndex; root: HTMLElement; activeBadge: HTMLSpanElement; crownPill: HTMLSpanElement;
  occupied: HTMLDivElement; swatch: HTMLSpanElement; area: HTMLDivElement; meta: HTMLDivElement;
  portraits: readonly PortraitNodes[]; stickersVal: HTMLSpanElement; gemsVal: HTMLSpanElement;
  ribbonsVal: HTMLSpanElement; crownBanner: HTMLDivElement; crownBannerText: HTMLSpanElement;
  empty: HTMLDivElement;
  occupiedActions: HTMLDivElement; playBtn: HTMLButtonElement; copyBtn: HTMLButtonElement;
  eraseBtn: HTMLButtonElement; freshBtn: HTMLButtonElement;
};
type IconKind = "ribbon" | "pin" | "stickers" | "gems" | "ribbons" | "book" | "crown";
type NavAction = "up" | "down" | "left" | "right" | "confirm" | "cancel";

export function saveBookmarksFooterHint(
  inputMode: "keyboard" | "gamepad",
  touchActive: boolean,
): string {
  if (touchActive) return "Tap a bookmark to play, copy, or clear";
  if (inputMode === "gamepad") return "D-Pad Move · A Select · Y Copy · B Back";
  return "Arrows Move · Enter Select · C Copy · Esc Close";
}

function attrs(node: Element, map: Record<string, string>): void {
  for (const [k, v] of Object.entries(map)) node.setAttribute(k, v);
}

function hiddenEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls: string, parent: Element, text?: string,
): HTMLElementTagNameMap[K] {
  const node = element(tag, cls, parent);
  if (text !== undefined) node.textContent = text;
  node.hidden = true;
  return node;
}

const INK = "#47321f";

function iconSvg(kind: IconKind): SVGSVGElement {
  const cfg: Record<IconKind, [string, string]> = {
    ribbon: ["save-bookmarks-emblem", "0 0 26 30"],
    pin: ["save-bookmark-swatch-icon", "0 0 20 20"],
    stickers: ["save-bookmark-stat-icon", "0 0 14 14"],
    gems: ["save-bookmark-stat-icon", "0 0 14 14"],
    ribbons: ["save-bookmark-stat-icon", "0 0 14 14"],
    book: ["save-bookmark-empty-icon", "0 0 34 28"],
    crown: ["save-bookmark-crown-svg", "0 0 18 14"],
  };
  const [cls, viewBox] = cfg[kind];
  const svg = svgElement("svg", cls);
  attrs(svg, { viewBox, "aria-hidden": "true" });
  const path = (d: string, fill: string, w: string): void => attrs(svgElement("path", "", svg), {
    d, fill, stroke: INK, "stroke-width": w, "stroke-linejoin": "round",
  });
  const circle = (cx: string, cy: string, r: string, fill: string, w?: string): void =>
    attrs(svgElement("circle", "", svg), {
      cx, cy, r, fill, ...(w === undefined ? {} : { stroke: INK, "stroke-width": w }),
    });
  if (kind === "ribbon") {
    path("M4 3 H22 V27 L13 21 L4 27 Z", "#a2ce8f", "2.2");
    path("M13 7.5 L14.6 11 L18.4 11.4 L15.5 13.9 L16.4 17.6 " +
      "L13 15.6 L9.6 17.6 L10.5 13.9 L7.6 11.4 L11.4 11 Z", "#ffe68a", "1.4");
  } else if (kind === "pin") {
    path("M10 2.5 C6.7 2.5 4.2 5 4.2 8.2 C4.2 12.2 10 17.6 10 17.6 " +
      "C10 17.6 15.8 12.2 15.8 8.2 C15.8 5 13.3 2.5 10 2.5 Z", "#fffdf7", "1.8");
    circle("10", "8.2", "2.4", INK);
  } else if (kind === "stickers") {
    path("M7 1.3 L8.7 4.8 L12.5 5.3 L9.7 8 L10.4 11.8 " +
      "L7 10 L3.6 11.8 L4.3 8 L1.5 5.3 L5.3 4.8 Z", "#f5dc82", "1.3");
  } else if (kind === "gems") {
    path("M7 1.2 L12 5.8 L7 12.8 L2 5.8 Z", "#addbd8", "1.3");
  } else if (kind === "ribbons") {
    circle("7", "5.5", "3.8", "#f2b2c6", "1.3");
    path("M5 8.8 L4 12.8 L7 11.2 L10 12.8 L9 8.8", "none", "1.3");
  } else if (kind === "crown") {
    path("M2 11.5 L3.5 4.2 L6.8 7.6 L9 2.4 L11.2 7.6 L14.5 4.2 L16 11.5 Z", "#ffd24d", "1.5");
  } else {
    path("M17 6 C13 4 7 4 3 6 V23 C7 21 13 21 17 23 Z", "#fbf6e8", "1.9");
    path("M17 6 C21 4 27 4 31 6 V23 C27 21 21 21 17 23 Z", "#fffdf7", "1.9");
  }
  return svg;
}

const stepSlot = (slot: SlotIndex, delta: -1 | 1): SlotIndex =>
  BOOKMARK_SLOTS[(BOOKMARK_SLOTS.indexOf(slot) + delta + 3) % 3] ?? 1;
const cardForSlot = (view: SaveBookmarksView, slot: SlotIndex): SaveBookmarkCardView =>
  view.slots[slot - 1] ?? view.slots[0];

function viewSignature(
  view: SaveBookmarksView, prompt: PromptState, selectedSlot: SlotIndex, statusText: string,
): string {
  const slotsSig = view.slots.map((entry) => {
    const s = entry.summary;
    const pSig = entry.portraits
      .map((p) => `${p.id}:${p.image?.src ?? ""}:${p.image?.frame.x ?? -1}`).join(",");
    return [
      s.slot, s.occupied ? 1 : 0, entry.active ? 1 : 0, s.areaLabel, s.landName ?? "",
      s.landAccent, s.savedLabel ?? "", s.stickerCount, s.stickerTotal, s.gemCount, s.gemTotal,
      s.ribbonCount, s.ribbonTotal, s.crown, pSig,
    ].join("~");
  }).join("|");
  const pKind = prompt === null ? "n" : prompt.kind === "erase"
    ? `e:${prompt.slot}` : `c:${prompt.from}`;
  return `${view.activeSlot}#${view.inputMode ?? "keyboard"}#${view.touchActive ? 1 : 0}#` +
    `${selectedSlot}#${pKind}#${statusText}#${slotsSig}`;
}

function buildCardNodes(
  slot: SlotIndex, list: HTMLElement, onSelect: (slot: SlotIndex) => void,
  onAction: (slot: SlotIndex, action: CardAction, btn: HTMLButtonElement) => void,
): CardNodes {
  const root = element("article", "save-bookmark-card", list);
  root.setAttribute("role", "listitem");
  root.dataset.slot = String(slot);

  const ribbon = element("div", "save-bookmark-ribbon", root);
  element("span", "save-bookmark-label", ribbon).textContent = `Bookmark ${slot}`;
  const badges = element("span", "save-bookmark-badges", ribbon);
  const activeBadge = hiddenEl("span", "save-bookmark-active-badge", badges, "Active");
  const crownPill = hiddenEl("span", "save-bookmark-crown-pill", badges);

  const body = element("div", "save-bookmark-body", root);
  const occupied = element("div", "save-bookmark-occupied", body);
  const location = element("div", "save-bookmark-location", occupied);
  const swatch = element("span", "save-bookmark-swatch", location);
  swatch.append(iconSvg("pin"));
  const locCopy = element("div", "save-bookmark-loc-copy", location);
  const area = element("div", "save-bookmark-area", locCopy);
  const meta = element("div", "save-bookmark-meta", locCopy);

  const party = element("div", "save-bookmark-party", occupied);
  party.setAttribute("aria-label", "Party");
  const portraits: PortraitNodes[] = Array.from({ length: 4 }, () => {
    const wrap = hiddenEl("span", "save-bookmark-portrait", party);
    return {
      wrap,
      img: hiddenEl("span", "save-bookmark-portrait-img", wrap),
      initial: hiddenEl("span", "save-bookmark-portrait-initial", wrap),
    };
  });

  const stats = element("div", "save-bookmark-stats", occupied);
  const makeStat = (kind: "stickers" | "gems" | "ribbons"): HTMLSpanElement => {
    const pill = element("span", "save-bookmark-stat", stats);
    pill.dataset.stat = kind;
    pill.append(iconSvg(kind));
    return element("span", "save-bookmark-stat-val", pill);
  };
  const stickersVal = makeStat("stickers");
  const gemsVal = makeStat("gems");
  const ribbonsVal = makeStat("ribbons");
  const crownBanner = hiddenEl("div", "save-bookmark-crown-banner", occupied);
  crownBanner.append(iconSvg("crown"));
  const crownBannerText = element("span", "save-bookmark-crown-text", crownBanner);

  const empty = hiddenEl("div", "save-bookmark-empty", body);
  empty.append(iconSvg("book"));
  element("div", "save-bookmark-empty-title", empty).textContent = "Empty Bookmark";
  element("div", "save-bookmark-empty-sub", empty).textContent =
    "Open page · ready for a new journey";

  const actions = element("div", "save-bookmark-actions", root);
  const occupiedActions = element("div", "save-bookmark-occupied-actions", actions);
  const makeBtn = (cls: string, action: CardAction, text: string, parent: HTMLElement) => {
    const btn = element("button", `save-bookmark-btn ${cls}`, parent);
    btn.type = "button"; btn.dataset.action = action; btn.dataset.slot = String(slot);
    btn.textContent = text;
    btn.addEventListener("focus", () => onSelect(slot));
    btn.addEventListener("click", () => onAction(slot, action, btn));
    return btn;
  };
  const playBtn = makeBtn("is-play", "play", "Play", occupiedActions);
  const secondary = element("div", "save-bookmark-secondary", occupiedActions);
  const copyBtn = makeBtn("is-copy", "copy", "Copy", secondary);
  const eraseBtn = makeBtn("is-erase", "erase", "Erase", secondary);
  const freshBtn = makeBtn("is-fresh", "start-fresh", "Start Fresh Here", actions);
  freshBtn.hidden = true;

  return {
    slot, root, activeBadge, crownPill, occupied, swatch, area, meta, portraits,
    stickersVal, gemsVal, ribbonsVal, crownBanner, crownBannerText, empty, occupiedActions,
    playBtn, copyBtn, eraseBtn, freshBtn,
  };
}

function updateCardDom(nodes: CardNodes, entry: SaveBookmarkCardView, selected: SlotIndex): void {
  const s = entry.summary;
  nodes.root.classList.toggle("is-active", entry.active);
  nodes.root.classList.toggle("is-selected", nodes.slot === selected);
  nodes.activeBadge.hidden = !entry.active;
  nodes.crownPill.hidden = s.crown === "none";
  if (s.crown !== "none") {
    setText(nodes.crownPill, s.crown === "legend" ? "★ Legend" : "★ Explorer");
  }
  nodes.occupied.hidden = !s.occupied; nodes.empty.hidden = s.occupied;
  nodes.occupiedActions.hidden = !s.occupied; nodes.freshBtn.hidden = s.occupied;
  if (!s.occupied) return;

  setStyle(nodes.swatch, "--land-accent", s.landAccent);
  setText(nodes.area, s.areaLabel);
  const distinctLand = s.landName !== null &&
    s.landName.trim().toLowerCase() !== s.areaLabel.trim().toLowerCase()
    ? s.landName
    : null;
  const metaParts = [distinctLand, s.savedLabel].filter((v) => v !== null && v.length > 0);
  setText(nodes.meta, metaParts.join(" · ") || "Saved bookmark");
  nodes.portraits.forEach((slotNode, idx) => {
    const portrait = entry.portraits[idx];
    if (portrait === undefined) { slotNode.wrap.hidden = true; return; }
    slotNode.wrap.hidden = false;
    setAttribute(slotNode.wrap, "data-member", portrait.id);
    setAttribute(slotNode.wrap, "title", portrait.name);
    setAttribute(slotNode.wrap, "aria-label", portrait.name);
    if (portrait.image !== null) {
      slotNode.img.hidden = false; slotNode.initial.hidden = true;
      applyAtlasCrop(slotNode.img, portrait.image);
    } else {
      slotNode.img.hidden = true; slotNode.initial.hidden = false;
      setText(slotNode.initial, portrait.name.slice(0, 1).toUpperCase());
    }
  });
  setText(nodes.stickersVal, `${s.stickerCount}/${s.stickerTotal}`);
  setText(nodes.gemsVal, `${s.gemCount}/${s.gemTotal}`);
  setText(nodes.ribbonsVal, `${s.ribbonCount}/${s.ribbonTotal}`);
  nodes.crownBanner.hidden = s.crown === "none";
  if (s.crown !== "none") {
    setText(nodes.crownBannerText,
      s.crown === "legend" ? "16/16 Valley Legend" : "100% Valley Explorer");
  }
}

export function createSaveBookmarks(
  root: HTMLElement,
  callbacks: SaveBookmarksCallbacks,
): SaveBookmarksOverlay {
  let openFlag = false; let needsInitialFocus = false; let selectedSlot: SlotIndex = 1;
  let prompt: PromptState = null; let triggerEl: HTMLElement | null = null;
  let promptTriggerEl: HTMLElement | null = null; let lastView: SaveBookmarksView | null = null;
  let lastSignature: string | null = null; let statusText = "";

  const overlay = hiddenEl("section", "save-bookmarks-overlay", root);
  attrs(overlay, {
    role: "dialog", "aria-modal": "true", "aria-labelledby": "save-bookmarks-title",
  });
  const card = element("div", "save-bookmarks-card", overlay);
  card.tabIndex = -1;
  const head = element("div", "save-bookmarks-head", card);
  const titleWrap = element("div", "save-bookmarks-title-wrap", head);
  titleWrap.append(iconSvg("ribbon"));
  const titleEl = element("h2", "save-bookmarks-title", titleWrap);
  titleEl.id = "save-bookmarks-title"; titleEl.textContent = "SAVE BOOKMARKS";
  const countPill = element("span", "save-bookmarks-count", titleWrap);
  const closeBtn = element("button", "save-bookmarks-close", head);
  closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close save bookmarks");
  closeBtn.textContent = "×";

  const list = element("div", "save-bookmarks-list", card);
  list.setAttribute("role", "list");
  const foot = element("div", "save-bookmarks-foot", card);
  const statusEl = element("p", "save-bookmarks-status", foot);
  attrs(statusEl, { role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const hintEl = element("p", "save-bookmarks-hint", foot);

  const promptOverlay = hiddenEl("div", "save-bookmarks-prompt", card);
  attrs(promptOverlay, {
    role: "alertdialog", "aria-modal": "true", "aria-labelledby": "save-bookmarks-prompt-title",
  });
  const promptCard = element("div", "save-bookmarks-prompt-card", promptOverlay);
  const promptTitle = element("h3", "save-bookmarks-prompt-title", promptCard);
  promptTitle.id = "save-bookmarks-prompt-title";
  const promptBody = element("p", "save-bookmarks-prompt-body", promptCard);
  const promptActions = element("div", "save-bookmarks-prompt-actions", promptCard);
  const makePromptBtn = (cls: string, action: string, label: string): HTMLButtonElement => {
    const btn = hiddenEl("button", `save-bookmarks-prompt-btn ${cls}`, promptActions, label);
    btn.type = "button"; btn.dataset.promptAction = action;
    return btn;
  };
  const keepBtn = makePromptBtn("is-primary", "cancel", "Keep bookmark");
  const confirmEraseBtn = makePromptBtn("is-danger", "confirm-erase", "Yes, clear it");
  const copyTargetBtns: readonly [HTMLButtonElement, HTMLButtonElement] = [
    makePromptBtn("is-primary", "copy-target", ""),
    makePromptBtn("is-primary", "copy-target", ""),
  ];
  const cancelCopyBtn = makePromptBtn("", "cancel", "Cancel");

  const focusNode = (node: HTMLElement | null): void => {
    if (node !== null && !node.hidden && node.isConnected) node.focus({ preventScroll: true });
  };
  const cardNodesFor = (slot: SlotIndex): CardNodes => cards[slot - 1] ?? cards[0];
  const cardPrimaryButton = (slot: SlotIndex): HTMLButtonElement => {
    const nodes = cardNodesFor(slot);
    return nodes.occupiedActions.hidden ? nodes.freshBtn : nodes.playBtn;
  };
  const cardVisibleButtons = (slot: SlotIndex): HTMLButtonElement[] => {
    const nodes = cardNodesFor(slot);
    return nodes.occupiedActions.hidden
      ? [nodes.freshBtn] : [nodes.playBtn, nodes.copyBtn, nodes.eraseBtn];
  };
  const promptVisibleButtons = (): HTMLButtonElement[] =>
    [keepBtn, confirmEraseBtn, copyTargetBtns[0], copyTargetBtns[1], cancelCopyBtn]
      .filter((b) => !b.hidden);
  const syncSelected = (): void => {
    for (const item of cards) item.root.classList.toggle("is-selected", item.slot === selectedSlot);
  };

  const renderPrompt = (): void => {
    if (prompt === null || lastView === null) { promptOverlay.hidden = true; return; }
    promptOverlay.hidden = false;
    if (prompt.kind === "erase") {
      const s = cardForSlot(lastView, prompt.slot).summary;
      setText(promptTitle, `Clear Bookmark ${prompt.slot}?`);
      setText(promptBody, `Your adventure in ${s.areaLabel} (${s.stickerCount} ` +
        `sticker${s.stickerCount === 1 ? "" : "s"}) will be cleared. ` +
        "Your other bookmarks stay safe!");
      promptActions.classList.add("is-row");
      keepBtn.hidden = false; confirmEraseBtn.hidden = false;
      copyTargetBtns[0].hidden = true; copyTargetBtns[1].hidden = true; cancelCopyBtn.hidden = true;
      return;
    }
    const fromSlot = prompt.from;
    setText(promptTitle, `Copy Bookmark ${fromSlot}`);
    setText(
      promptBody,
      `Choose a bookmark page to copy ${cardForSlot(lastView, fromSlot).summary.areaLabel} onto:`,
    );
    promptActions.classList.remove("is-row");
    keepBtn.hidden = true; confirmEraseBtn.hidden = true;
    BOOKMARK_SLOTS.filter((s) => s !== fromSlot).forEach((targetSlot, idx) => {
      const btn = copyTargetBtns[idx];
      if (btn === undefined || lastView === null) return;
      const target = cardForSlot(lastView, targetSlot).summary;
      btn.hidden = false; btn.dataset.target = String(targetSlot);
      setText(btn, target.occupied
        ? `Bookmark ${targetSlot} · Replace (${target.areaLabel})`
        : `Bookmark ${targetSlot} · Empty page`);
    });
    cancelCopyBtn.hidden = false;
  };

  const openPrompt = (next: Exclude<PromptState, null>, btn: HTMLButtonElement | null): void => {
    prompt = next; promptTriggerEl = btn; lastSignature = null;
    renderPrompt();
    focusNode(next.kind === "erase" ? keepBtn : copyTargetBtns[0]);
    callbacks.onFeedback?.("prompt-open");
  };
  const dismissPrompt = (restore = true): void => {
    const restoreTarget = promptTriggerEl;
    prompt = null; promptTriggerEl = null; promptOverlay.hidden = true; lastSignature = null;
    if (!restore) return;
    callbacks.onFeedback?.("prompt-close");
    if (restoreTarget !== null && !restoreTarget.hidden && restoreTarget.isConnected) {
      focusNode(restoreTarget);
    } else focusNode(cardPrimaryButton(selectedSlot));
  };

  const onCardAction = (slot: SlotIndex, action: CardAction, btn: HTMLButtonElement): void => {
    selectedSlot = slot; syncSelected();
    if (action === "play") callbacks.onPlay(slot);
    else if (action === "start-fresh") callbacks.onStartFresh(slot);
    else if (action === "copy") openPrompt({ kind: "copy", from: slot }, btn);
    else openPrompt({ kind: "erase", slot }, btn);
  };
  const onCardSelect = (slot: SlotIndex): void => {
    const changed = openFlag && !needsInitialFocus && prompt === null && slot !== selectedSlot;
    selectedSlot = slot; syncSelected();
    if (changed) callbacks.onFeedback?.("select");
  };
  const cards: readonly [CardNodes, CardNodes, CardNodes] = [
    buildCardNodes(1, list, onCardSelect, onCardAction),
    buildCardNodes(2, list, onCardSelect, onCardAction),
    buildCardNodes(3, list, onCardSelect, onCardAction),
  ];

  closeBtn.addEventListener("click", () => callbacks.onClose());
  overlay.addEventListener("click", (e) => {
    if (e.target !== overlay) return;
    if (prompt !== null) dismissPrompt();
    else callbacks.onClose();
  });
  promptOverlay.addEventListener("click", (e) => {
    if (e.target === promptOverlay) dismissPrompt();
  });
  keepBtn.addEventListener("click", () => dismissPrompt());
  cancelCopyBtn.addEventListener("click", () => dismissPrompt());
  confirmEraseBtn.addEventListener("click", () => {
    if (prompt?.kind !== "erase") return;
    const slot = prompt.slot; dismissPrompt(false);
    callbacks.onErase(slot); focusNode(cardPrimaryButton(slot));
  });
  for (const targetBtn of copyTargetBtns) {
    targetBtn.addEventListener("click", () => {
      if (prompt?.kind !== "copy") return;
      const from = prompt.from; const raw = Number(targetBtn.dataset.target);
      const to: SlotIndex = raw === 2 ? 2 : raw === 3 ? 3 : 1;
      dismissPrompt(false); callbacks.onCopy(from, to); focusNode(cardPrimaryButton(from));
    });
  }

  const cycleButtons = (btns: readonly HTMLButtonElement[], delta: -1 | 1): void => {
    if (btns.length === 0) return;
    const idx = btns.findIndex((b) => b === document.activeElement);
    focusNode(btns[idx < 0 ? 0 : (idx + delta + btns.length) % btns.length] ?? btns[0] ?? null);
    callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  };
  const moveSlot = (delta: -1 | 1): void => {
    selectedSlot = stepSlot(selectedSlot, delta); syncSelected();
    focusNode(cardPrimaryButton(selectedSlot));
    callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  };
  const openCopyForSelected = (): boolean => {
    if (lastView === null || !cardForSlot(lastView, selectedSlot).summary.occupied) return false;
    openPrompt({ kind: "copy", from: selectedSlot }, cardNodesFor(selectedSlot).copyBtn);
    return true;
  };
  const performNav = (action: NavAction): void => {
    if (prompt !== null) {
      if (action === "cancel") dismissPrompt();
      else if (action === "left" || action === "up") cycleButtons(promptVisibleButtons(), -1);
      else if (action === "right" || action === "down") cycleButtons(promptVisibleButtons(), 1);
      else {
        const btns = promptVisibleButtons();
        (btns.find((b) => b === document.activeElement) ?? btns[0])?.click();
      }
      return;
    }
    if (action === "cancel") callbacks.onClose();
    else if (action === "down") moveSlot(1);
    else if (action === "up") moveSlot(-1);
    else if (action === "left" || action === "right") {
      const delta: -1 | 1 = action === "right" ? 1 : -1;
      const btns = cardVisibleButtons(selectedSlot);
      if (btns.length <= 1) moveSlot(delta);
      else cycleButtons(btns, delta);
    } else {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && card.contains(active) && !active.hidden) {
        active.click();
      } else cardPrimaryButton(selectedSlot).click();
    }
  };

  return {
    isOpen: () => openFlag,
    open: (trigger) => {
      triggerEl = trigger !== undefined ? trigger
        : document.activeElement instanceof HTMLElement ? document.activeElement : null;
      prompt = null; promptTriggerEl = null; promptOverlay.hidden = true;
      openFlag = true; needsInitialFocus = true; overlay.hidden = false; lastSignature = null;
      if (lastView !== null) {
        selectedSlot = lastView.activeSlot; syncSelected();
        focusNode(cardPrimaryButton(selectedSlot));
      }
    },
    close: (options) => {
      const restore = options?.restoreFocus ?? true;
      prompt = null; promptTriggerEl = null; promptOverlay.hidden = true;
      openFlag = false; needsInitialFocus = false; overlay.hidden = true; lastSignature = null;
      const target = triggerEl; triggerEl = null;
      if (restore && target !== null && target.isConnected) {
        target.focus({ preventScroll: true });
      } else if (
        document.activeElement instanceof HTMLElement &&
        overlay.contains(document.activeElement)
      ) {
        document.activeElement.blur();
      }
    },
    announce: (message) => {
      statusText = message; setText(statusEl, message); lastSignature = null;
    },
    render: (view) => {
      lastView = view;
      if (!view.open) {
        if (openFlag || !overlay.hidden) {
          openFlag = false; needsInitialFocus = false; prompt = null; promptTriggerEl = null;
          promptOverlay.hidden = true; overlay.hidden = true; lastSignature = null;
        }
        return;
      }
      if (!openFlag) { openFlag = true; needsInitialFocus = true; selectedSlot = view.activeSlot; }
      overlay.hidden = false;
      const sig = viewSignature(view, prompt, selectedSlot, statusText);
      if (sig === lastSignature && !needsInitialFocus) return;
      lastSignature = sig;
      setText(countPill, `${view.slots.filter((e) => e.summary.occupied).length} / 3 Filled`);
      updateCardDom(cards[0], view.slots[0], selectedSlot);
      updateCardDom(cards[1], view.slots[1], selectedSlot);
      updateCardDom(cards[2], view.slots[2], selectedSlot);
      renderPrompt();
      setText(statusEl, statusText);
      setText(
        hintEl,
        saveBookmarksFooterHint(view.inputMode ?? "keyboard", view.touchActive ?? false),
      );
      if (needsInitialFocus) {
        needsInitialFocus = false; selectedSlot = view.activeSlot; syncSelected();
        focusNode(cardPrimaryButton(selectedSlot));
      } else if (prompt === null) {
        const active = document.activeElement;
        const outside = !(active instanceof HTMLElement) || !card.contains(active) ||
          active.offsetParent === null;
        if (outside) focusNode(cardPrimaryButton(selectedSlot));
      }
    },
    handleKeydown: (event) => {
      if (!openFlag || event.ctrlKey || event.metaKey || event.altKey || event.code === "Tab") {
        return false;
      }
      const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
      const navMap: Record<string, NavAction> = {
        Escape: "cancel", KeyX: "cancel", ArrowUp: "up", ArrowDown: "down",
        ArrowLeft: "left", ArrowRight: "right", Enter: "confirm", Space: "confirm", KeyZ: "confirm",
      };
      const nav = navMap[event.code];
      if (nav !== undefined) { performNav(nav); return stop(); }
      if (prompt === null && (event.code === "Home" || event.code === "End")) {
        const nextSlot: SlotIndex = event.code === "Home" ? 1 : 3;
        const changed = nextSlot !== selectedSlot;
        selectedSlot = nextSlot; syncSelected(); focusNode(cardPrimaryButton(selectedSlot));
        if (changed) { callbacks.onFeedback?.("select"); callbacks.onNavigate?.(); }
        return stop();
      }
      if (prompt === null && event.code === "KeyC") return openCopyForSelected() ? stop() : false;
      return false;
    },
    stepGamepad: (frame, prev) => {
      if (!openFlag) return false;
      if (frame.cancel && !prev.cancel) { performNav("cancel"); return true; }
      if (frame.move.y > 0.5 && prev.move.y <= 0.5) { performNav("down"); return true; }
      if (frame.move.y < -0.5 && prev.move.y >= -0.5) { performNav("up"); return true; }
      if (frame.move.x > 0.5 && prev.move.x <= 0.5) { performNav("right"); return true; }
      if (frame.move.x < -0.5 && prev.move.x >= -0.5) { performNav("left"); return true; }
      if (frame.confirm && !prev.confirm) { performNav("confirm"); return true; }
      if (prompt === null && frame.menu && !prev.menu) {
        if (!openCopyForSelected()) callbacks.onClose();
        return true;
      }
      return false;
    },
  };
}

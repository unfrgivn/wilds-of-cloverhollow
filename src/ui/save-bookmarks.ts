import "./save-bookmarks.css";
import type { ActionFrame } from "../core";
import type { SlotIndex } from "../shell/save-slots";
import { element, setText } from "./dom";
import {
  attrs, buildCardNodes, hiddenEl, iconSvg, saveBookmarkFeedbackEffect, saveBookmarksFooterHint,
  updateCardDom, viewSignature, type CardAction, type CardNodes, type PromptState,
  type SaveBookmarkCardView, type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait,
  type SaveBookmarksView,
} from "./save-bookmarks-card";

export {
  saveBookmarkFeedbackEffect, saveBookmarksFooterHint, type SaveBookmarkCardView,
  type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait, type SaveBookmarksView,
};

const BOOKMARK_SLOTS: readonly SlotIndex[] = [1, 2, 3];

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
  stepGamepad: (frame: ActionFrame, previous: ActionFrame, bumperStep?: -1 | 0 | 1) => boolean;
};

type NavAction = "up" | "down" | "left" | "right" | "confirm" | "cancel";

const stepSlot = (slot: SlotIndex, delta: -1 | 1): SlotIndex =>
  BOOKMARK_SLOTS[(BOOKMARK_SLOTS.indexOf(slot) + delta + 3) % 3] ?? 1;
const cardForSlot = (view: SaveBookmarksView, slot: SlotIndex): SaveBookmarkCardView =>
  view.slots[slot - 1] ?? view.slots[0];

export function createSaveBookmarks(
  root: HTMLElement, callbacks: SaveBookmarksCallbacks,
): SaveBookmarksOverlay {
  let openFlag = false; let needsInitialFocus = false; let selectedSlot: SlotIndex = 1;
  let prompt: PromptState = null; let triggerEl: HTMLElement | null = null;
  let promptTriggerEl: HTMLElement | null = null; let lastView: SaveBookmarksView | null = null;
  let lastSignature: string | null = null; let statusText = "";

  const overlay = hiddenEl("section", "save-bookmarks-overlay", root);
  attrs(overlay, {
    role: "dialog", "aria-modal": "true", "aria-labelledby": "save-bookmarks-title",
  });
  const card = element("div", "save-bookmarks-card", overlay); card.tabIndex = -1;
  const head = element("div", "save-bookmarks-head", card);
  const titleWrap = element("div", "save-bookmarks-title-wrap", head);
  titleWrap.append(iconSvg("ribbon"));
  const titleEl = element("h2", "save-bookmarks-title", titleWrap);
  titleEl.id = "save-bookmarks-title"; titleEl.textContent = "SAVE BOOKMARKS";
  const countPill = element("span", "save-bookmarks-count", titleWrap);
  const closeBtn = element("button", "save-bookmarks-close", head);
  closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close save bookmarks");
  closeBtn.textContent = "×"; closeBtn.title = "Close Save Bookmarks (Esc / B)";
  const list = element("div", "save-bookmarks-list", card); list.setAttribute("role", "list");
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
    btn.type = "button"; btn.dataset.promptAction = action; return btn;
  };
  const keepBtn = makePromptBtn("is-primary", "cancel", "Keep bookmark");
  const confirmEraseBtn = makePromptBtn("is-danger", "confirm-erase", "Yes, clear it");
  const copyTargetBtns: readonly [HTMLButtonElement, HTMLButtonElement] = [
    makePromptBtn("is-primary", "copy-target", ""), makePromptBtn("is-primary", "copy-target", ""),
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
    const fromLabel = cardForSlot(lastView, fromSlot).summary.areaLabel;
    setText(promptBody, `Choose a bookmark page to copy ${fromLabel} onto:`);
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
  for (const targetBtn of copyTargetBtns) targetBtn.addEventListener("click", () => {
    if (prompt?.kind !== "copy") return;
    const from = prompt.from; const raw = Number(targetBtn.dataset.target);
    const to: SlotIndex = raw === 2 ? 2 : raw === 3 ? 3 : 1;
    dismissPrompt(false); callbacks.onCopy(from, to); focusNode(cardPrimaryButton(from));
  });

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
      } else if (document.activeElement instanceof HTMLElement &&
        overlay.contains(document.activeElement)) document.activeElement.blur();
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
      const hint = saveBookmarksFooterHint(view.inputMode ?? "keyboard", view.touchActive ?? false);
      setText(statusEl, statusText); setText(hintEl, hint);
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
      if (
        !openFlag || event.code === "Tab" ||
        ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape")
      ) return false;
      const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
      if (event.repeat && (["Escape", "Backspace", "KeyX", "KeyB", "Enter", "Space", "KeyZ"]
        .includes(event.code) || (!event.shiftKey && ["BracketLeft", "BracketRight", "Digit1",
        "Digit2", "Digit3", "Home", "End", "KeyC"].includes(event.code)))) return stop();
      const navMap: Record<string, NavAction> = {
        Escape: "cancel", KeyX: "cancel", KeyB: "cancel", Backspace: "cancel", ArrowUp: "up",
        ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "confirm",
        Space: "confirm", KeyZ: "confirm",
      };
      const unshiftedNav: Record<string, NavAction> = {
        KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
        BracketLeft: "up", BracketRight: "down",
      };
      const nav = navMap[event.code] ?? (!event.shiftKey ? unshiftedNav[event.code] : undefined);
      if (nav !== undefined) { performNav(nav); return stop(); }
      const slotMap: Record<string, SlotIndex> = { Home: 1, End: 3, Digit1: 1, Digit2: 2,
        Digit3: 3 };
      const nextSlot = prompt === null && !event.shiftKey ? slotMap[event.code] : undefined;
      if (nextSlot !== undefined) {
        const changed = nextSlot !== selectedSlot;
        selectedSlot = nextSlot; syncSelected(); focusNode(cardPrimaryButton(selectedSlot));
        if (changed) { callbacks.onFeedback?.("select"); callbacks.onNavigate?.(); }
        return stop();
      }
      if (prompt === null && !event.shiftKey && event.code === "KeyC")
        return openCopyForSelected() ? stop() : false;
      return false;
    },
    stepGamepad: (frame, prev, bumperStep = 0) => {
      if (!openFlag) return false;
      if (frame.cancel && !prev.cancel) { performNav("cancel"); return true; }
      if (bumperStep === 1) { performNav("down"); return true; }
      if (bumperStep === -1) { performNav("up"); return true; }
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

import "./save-bookmarks.css";
import type { ActionFrame } from "../core";
import type { SlotIndex } from "../shell/save-slots";
import { element, setText } from "./dom";
import { attrs, buildCardNodes, hiddenEl, iconSvg, saveBookmarkFeedbackEffect,
  saveBookmarksFooterHint, updateCardDom, viewSignature, type CardAction, type CardNodes,
  type PromptState, type SaveBookmarkCardView, type SaveBookmarkFeedbackCue,
  type SaveBookmarkPortrait, type SaveBookmarksView } from "./save-bookmarks-card";
export { saveBookmarkFeedbackEffect, saveBookmarksFooterHint, type SaveBookmarkCardView,
  type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait, type SaveBookmarksView };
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
  root: HTMLElement, callbacks: SaveBookmarksCallbacks): SaveBookmarksOverlay {
  let openFlag = false, needsInitialFocus = false, selectedSlot: SlotIndex = 1;
  let prompt: PromptState = null, triggerEl: HTMLElement | null = null;
  let promptTriggerEl: HTMLElement | null = null, lastView: SaveBookmarksView | null = null;
  let lastSignature: string | null = null, statusText = "";
  const overlay = hiddenEl("section", "save-bookmarks-overlay", root);
  attrs(overlay,
    { role: "dialog", "aria-modal": "true", "aria-labelledby": "save-bookmarks-title" });
  const card = element("div", "save-bookmarks-card", overlay),
    head = element("div", "save-bookmarks-head", card),
    titleWrap = element("div", "save-bookmarks-title-wrap", head);
  card.tabIndex = -1; titleWrap.append(iconSvg("ribbon"));
  const titleEl = element("h2", "save-bookmarks-title", titleWrap),
    countPill = element("span", "save-bookmarks-count", titleWrap),
    closeBtn = element("button", "save-bookmarks-close", head);
  titleEl.id = "save-bookmarks-title"; titleEl.textContent = "SAVE BOOKMARKS";
  closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close save bookmarks");
  closeBtn.textContent = "×"; closeBtn.title = "Close Save Bookmarks (Esc / B)";
  const list = element("div", "save-bookmarks-list", card),
    foot = element("div", "save-bookmarks-foot", card),
    statusEl = element("p", "save-bookmarks-status", foot),
    hintEl = element("p", "save-bookmarks-hint", foot);
  list.setAttribute("role", "list");
  attrs(statusEl, { role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const promptOverlay = hiddenEl("div", "save-bookmarks-prompt", card);
  attrs(promptOverlay, { role: "alertdialog", "aria-modal": "true",
    "aria-labelledby": "save-bookmarks-prompt-title" });
  const promptCard = element("div", "save-bookmarks-prompt-card", promptOverlay),
    promptTitle = element("h3", "save-bookmarks-prompt-title", promptCard),
    promptBody = element("p", "save-bookmarks-prompt-body", promptCard),
    promptActions = element("div", "save-bookmarks-prompt-actions", promptCard);
  promptTitle.id = "save-bookmarks-prompt-title";
  const makePromptBtn = (cls: string, action: string, label: string): HTMLButtonElement => {
    const btn = hiddenEl("button", `save-bookmarks-prompt-btn ${cls}`, promptActions, label);
    btn.type = "button"; btn.dataset.promptAction = action; return btn;
  };
  const keepBtn = makePromptBtn("is-primary", "cancel", "Keep bookmark"),
    confirmEraseBtn = makePromptBtn("is-danger", "confirm-erase", "Yes, clear it"),
    copyTargetBtns: readonly [HTMLButtonElement, HTMLButtonElement] = [
      makePromptBtn("is-primary", "copy-target", ""),
      makePromptBtn("is-primary", "copy-target", "")],
    cancelCopyBtn = makePromptBtn("", "cancel", "Cancel"),
    focusNode = (node: HTMLElement | null): void => {
      if (node !== null && !node.hidden && node.isConnected) node.focus({ preventScroll: true });
    }, cardNodesFor = (slot: SlotIndex): CardNodes => cards[slot - 1] ?? cards[0],
    cardPrimaryButton = (slot: SlotIndex): HTMLButtonElement => {
      const n = cardNodesFor(slot); return n.occupiedActions.hidden ? n.freshBtn : n.playBtn;
    }, cardVisibleButtons = (slot: SlotIndex): HTMLButtonElement[] => {
      const n = cardNodesFor(slot);
      return n.occupiedActions.hidden ? [n.freshBtn] : [n.playBtn, n.copyBtn, n.eraseBtn];
    }, promptVisibleButtons = (): HTMLButtonElement[] =>
      [keepBtn, confirmEraseBtn, copyTargetBtns[0], copyTargetBtns[1], cancelCopyBtn]
        .filter((b) => !b.hidden),
    syncSelected = (): void => {
      for (const c of cards) c.root.classList.toggle("is-selected", c.slot === selectedSlot);
    }, renderPrompt = (): void => {
      if (prompt === null || lastView === null) { promptOverlay.hidden = true; return; }
      promptOverlay.hidden = false;
      if (prompt.kind === "erase") {
        const s = cardForSlot(lastView, prompt.slot).summary;
        setText(promptTitle, `Clear Bookmark ${prompt.slot}?`);
        setText(promptBody, `Your adventure in ${s.areaLabel} (${s.stickerCount} ` +
          `sticker${s.stickerCount === 1 ? "" : "s"}) will be cleared. ` +
          "Your other bookmarks stay safe!");
        promptActions.classList.add("is-row"); keepBtn.hidden = false;
        confirmEraseBtn.hidden = false; copyTargetBtns[0].hidden = true;
        copyTargetBtns[1].hidden = true; cancelCopyBtn.hidden = true; return;
      }
      const fromSlot = prompt.from, fromLabel = cardForSlot(lastView, fromSlot).summary.areaLabel;
      setText(promptTitle, `Copy Bookmark ${fromSlot}`);
      setText(promptBody, `Choose a bookmark page to copy ${fromLabel} onto:`);
      promptActions.classList.remove("is-row"); keepBtn.hidden = true;
      confirmEraseBtn.hidden = true;
      BOOKMARK_SLOTS.filter((s) => s !== fromSlot).forEach((targetSlot, idx) => {
        const btn = copyTargetBtns[idx]; if (btn === undefined || lastView === null) return;
        const target = cardForSlot(lastView, targetSlot).summary;
        btn.hidden = false; btn.dataset.target = String(targetSlot);
        setText(btn, target.occupied ? `Bookmark ${targetSlot} · Replace (${target.areaLabel})`
          : `Bookmark ${targetSlot} · Empty page`);
      });
      cancelCopyBtn.hidden = false;
    }, openPrompt = (next: Exclude<PromptState, null>, btn: HTMLButtonElement | null): void => {
      prompt = next; promptTriggerEl = btn; lastSignature = null; renderPrompt();
      focusNode(next.kind === "erase" ? keepBtn : copyTargetBtns[0]);
      callbacks.onFeedback?.("prompt-open");
    }, resetPrompt = (): void => {
      prompt = null; promptTriggerEl = null; promptOverlay.hidden = true; lastSignature = null;
    };
  const dismissPrompt = (restore = true): void => {
    const restoreTarget = promptTriggerEl; resetPrompt();
    if (!restore) return;
    callbacks.onFeedback?.("prompt-close");
    if (restoreTarget !== null && !restoreTarget.hidden && restoreTarget.isConnected)
      focusNode(restoreTarget); else focusNode(cardPrimaryButton(selectedSlot));
  };
  const onCardAction = (slot: SlotIndex, act: CardAction, btn: HTMLButtonElement): void => {
    selectedSlot = slot; syncSelected();
    if (act === "play") callbacks.onPlay(slot);
    else if (act === "start-fresh") callbacks.onStartFresh(slot);
    else openPrompt(act === "copy" ? { kind: "copy", from: slot } : { kind: "erase", slot }, btn);
  };
  const onCardSelect = (slot: SlotIndex): void => {
    const changed = openFlag && !needsInitialFocus && prompt === null && slot !== selectedSlot;
    selectedSlot = slot; syncSelected(); if (changed) callbacks.onFeedback?.("select");
  };
  const mkCard = (s: SlotIndex): CardNodes => buildCardNodes(s, list, onCardSelect, onCardAction);
  const cards: readonly [CardNodes, CardNodes, CardNodes] = [mkCard(1), mkCard(2), mkCard(3)];
  closeBtn.addEventListener("click", () => callbacks.onClose());
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) { if (prompt !== null) dismissPrompt(); else callbacks.onClose(); }
  });
  promptOverlay.addEventListener("click", (e) => {
    if (e.target === promptOverlay) dismissPrompt();
  });
  for (const btn of [keepBtn, cancelCopyBtn]) btn.addEventListener("click", () => dismissPrompt());
  confirmEraseBtn.addEventListener("click", () => {
    if (prompt?.kind !== "erase") return;
    const slot = prompt.slot; dismissPrompt(false);
    callbacks.onErase(slot); focusNode(cardPrimaryButton(slot));
  });
  for (const targetBtn of copyTargetBtns) targetBtn.addEventListener("click", () => {
    if (prompt?.kind !== "copy") return;
    const from = prompt.from, raw = Number(targetBtn.dataset.target);
    const to: SlotIndex = raw === 2 ? 2 : raw === 3 ? 3 : 1;
    dismissPrompt(false); callbacks.onCopy(from, to); focusNode(cardPrimaryButton(from));
  });
  const cycleButtons = (btns: readonly HTMLButtonElement[], delta: -1 | 1): void => {
    if (btns.length === 0) return;
    const idx = btns.findIndex((b) => b === document.activeElement);
    focusNode(btns[idx < 0 ? 0 : (idx + delta + btns.length) % btns.length] ?? btns[0] ?? null);
    callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  };
  const nav = (s: SlotIndex) => {
    selectedSlot = s; syncSelected(); focusNode(cardPrimaryButton(selectedSlot));
  };
  const moveSlot = (delta: -1 | 1): void => {
    nav(stepSlot(selectedSlot, delta)); callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  }, openCopyForSelected = (): boolean => {
    if (lastView === null || !cardForSlot(lastView, selectedSlot).summary.occupied) return false;
    openPrompt({ kind: "copy", from: selectedSlot }, cardNodesFor(selectedSlot).copyBtn);
    return true;
  }, performNav = (action: NavAction): void => {
    if (prompt !== null) {
      if (action === "cancel") dismissPrompt();
      else if (action === "left" || action === "up") cycleButtons(promptVisibleButtons(), -1);
      else if (action === "right" || action === "down") cycleButtons(promptVisibleButtons(), 1);
      else {
        const b = promptVisibleButtons();
        (b.find((el) => el === document.activeElement) ?? b[0])?.click();
      }
      return;
    }
    if (action === "cancel") callbacks.onClose();
    else if (action === "down" || action === "up") moveSlot(action === "down" ? 1 : -1);
    else if (action === "left" || action === "right") {
      const delta: -1 | 1 = action === "right" ? 1 : -1, btns = cardVisibleButtons(selectedSlot);
      if (btns.length <= 1) moveSlot(delta); else cycleButtons(btns, delta);
    } else {
      const a = document.activeElement;
      if (a instanceof HTMLButtonElement && card.contains(a) && !a.hidden) a.click();
      else cardPrimaryButton(selectedSlot).click();
    }
  };
  return {
    isOpen: () => openFlag,
    open: (trigger) => {
      triggerEl = trigger !== undefined ? trigger
        : document.activeElement instanceof HTMLElement ? document.activeElement : null;
      resetPrompt(); openFlag = true; needsInitialFocus = true; overlay.hidden = false;
      if (lastView !== null) nav(lastView.activeSlot);
    },
    close: (options) => {
      const restore = options?.restoreFocus ?? true, target = triggerEl; triggerEl = null;
      resetPrompt(); openFlag = false; needsInitialFocus = false; overlay.hidden = true;
      if (restore && target !== null && target.isConnected) target.focus({ preventScroll: true });
      else if (document.activeElement instanceof HTMLElement &&
        overlay.contains(document.activeElement)) document.activeElement.blur();
    },
    announce: (msg) => { statusText = msg; setText(statusEl, msg); lastSignature = null; },
    render: (view) => {
      lastView = view;
      if (!view.open) {
        if (!openFlag && overlay.hidden) return;
        openFlag = false; needsInitialFocus = false; overlay.hidden = true; resetPrompt(); return;
      }
      if (!openFlag) { openFlag = true; needsInitialFocus = true; selectedSlot = view.activeSlot; }
      overlay.hidden = false;
      const sig = viewSignature(view, prompt, selectedSlot, statusText);
      if (sig === lastSignature && !needsInitialFocus) return;
      lastSignature = sig;
      setText(countPill, `${view.slots.filter((e) => e.summary.occupied).length} / 3 Filled`);
      for (const i of [0, 1, 2] as const) updateCardDom(cards[i], view.slots[i], selectedSlot);
      renderPrompt();
      const hint = saveBookmarksFooterHint(view.inputMode ?? "keyboard", view.touchActive ?? false);
      setText(statusEl, statusText); setText(hintEl, hint);
      if (needsInitialFocus) { needsInitialFocus = false; nav(view.activeSlot); }
      else if (prompt === null) {
        const a = document.activeElement;
        if (!(a instanceof HTMLElement) || !card.contains(a) || a.offsetParent === null)
          focusNode(cardPrimaryButton(selectedSlot));
      }
    },
    handleKeydown: (event) => {
      if (!openFlag || event.code === "Tab" ||
        ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape")) return false;
      const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
      if (event.repeat && (["Escape", "Backspace", "KeyX", "KeyB", "Enter", "Space", "KeyZ"]
        .includes(event.code) || (!event.shiftKey && ["BracketLeft", "BracketRight", "Digit1",
        "Digit2", "Digit3", "Home", "End", "KeyC"].includes(event.code)))) return stop();
      const navMap: Record<string, NavAction> = {
        Escape: "cancel", KeyX: "cancel", KeyB: "cancel", Backspace: "cancel", ArrowUp: "up",
        ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "confirm",
        Space: "confirm", KeyZ: "confirm",
      }, unshiftedNav: Record<string, NavAction> = {
        KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right",
        BracketLeft: "up", BracketRight: "down",
      }, nav = navMap[event.code] ?? (!event.shiftKey ? unshiftedNav[event.code] : undefined);
      if (nav !== undefined) { performNav(nav); return stop(); }
      const slotMap: Record<string, SlotIndex> =
        { Home: 1, End: 3, Digit1: 1, Digit2: 2, Digit3: 3 },
        nextSlot = prompt === null && !event.shiftKey ? slotMap[event.code] : undefined;
      if (nextSlot !== undefined) {
        const changed = nextSlot !== selectedSlot;
        selectedSlot = nextSlot; syncSelected(); focusNode(cardPrimaryButton(selectedSlot));
        if (changed) { callbacks.onFeedback?.("select"); callbacks.onNavigate?.(); }
        return stop();
      }
      return prompt === null && !event.shiftKey && event.code === "KeyC" && openCopyForSelected()
        ? stop() : false;
    },
    stepGamepad: (frame, prev, bumperStep = 0) => {
      if (!openFlag) return false;
      if (frame.cancel && !prev.cancel) return (performNav("cancel"), true);
      if (bumperStep === 1 || (frame.move.y > 0.5 && prev.move.y <= 0.5))
        return (performNav("down"), true);
      if (bumperStep === -1 || (frame.move.y < -0.5 && prev.move.y >= -0.5))
        return (performNav("up"), true);
      if (frame.move.x > 0.5 && prev.move.x <= 0.5) return (performNav("right"), true);
      if (frame.move.x < -0.5 && prev.move.x >= -0.5) return (performNav("left"), true);
      if (frame.confirm && !prev.confirm) return (performNav("confirm"), true);
      if (prompt === null && frame.menu && !prev.menu)
        return (openCopyForSelected() || callbacks.onClose(), true);
      return false;
    }, };
}

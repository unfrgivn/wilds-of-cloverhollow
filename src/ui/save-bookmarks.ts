import "./save-bookmarks.css"; import type { ActionFrame } from "../core";
import type { SlotIndex } from "../shell/save-slots"; import { setText } from "./dom";
import { buildCardNodes, saveBookmarkFeedbackEffect, saveBookmarksFooterHint, updateCardDom,
  viewSignature, type CardAction, type CardNodes, type PromptState, type SaveBookmarkCardView,
  type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait, type SaveBookmarksView,
} from "./save-bookmarks-card";
import { BOOKMARK_SLOTS, buildSaveBookmarksShell, cardForSlot, cardPrimaryButton,
  cardVisibleButtons, focusBookmarkNode, promptVisibleButtons, renderSaveBookmarksPrompt,
} from "./save-bookmarks-shell";
export { saveBookmarkFeedbackEffect, saveBookmarksFooterHint, type SaveBookmarkCardView,
  type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait, type SaveBookmarksView };
export type SaveBookmarksCallbacks = { onPlay: (slot: SlotIndex) => void;
  onStartFresh: (slot: SlotIndex) => void; onCopy: (from: SlotIndex, to: SlotIndex) => void;
  onErase: (slot: SlotIndex) => void; onClose: () => void; onNavigate?: () => void;
  onFeedback?: (cue: SaveBookmarkFeedbackCue) => void; };
export type SaveBookmarksOverlay = { render: (view: SaveBookmarksView) => void;
  isOpen: () => boolean; open: (trigger?: HTMLElement | null) => void;
  close: (opts?: { restoreFocus?: boolean }) => void; announce: (message: string) => void;
  handleKeydown: (event: KeyboardEvent) => boolean;
  stepGamepad: (frame: ActionFrame, previous: ActionFrame, bumperStep?: -1 | 0 | 1) => boolean; };
type NavAction = "up" | "down" | "left" | "right" | "confirm" | "cancel";
const stepSlot = (slot: SlotIndex, delta: -1 | 1): SlotIndex =>
  BOOKMARK_SLOTS[(BOOKMARK_SLOTS.indexOf(slot) + delta + 3) % 3] ?? 1;
export function createSaveBookmarks(
  root: HTMLElement, callbacks: SaveBookmarksCallbacks): SaveBookmarksOverlay {
  let openFlag = false, needsInitialFocus = false, selectedSlot: SlotIndex = 1,
    prompt: PromptState = null, triggerEl: HTMLElement | null = null,
    promptTriggerEl: HTMLElement | null = null, lastView: SaveBookmarksView | null = null,
    lastSignature: string | null = null, statusText = "";
  const shell = buildSaveBookmarksShell(root),
    { overlay, card, countPill, closeBtn, list, statusEl, hintEl, promptOverlay,
      keepBtn, confirmEraseBtn, copyTargetBtns, cancelCopyBtn } = shell,
    cardNodesFor = (slot: SlotIndex): CardNodes => cards[slot - 1] ?? cards[0],
    primaryBtn = (slot: SlotIndex): HTMLButtonElement => cardPrimaryButton(cardNodesFor(slot)),
    syncSelected = (): void => {
      for (const c of cards) c.root.classList.toggle("is-selected", c.slot === selectedSlot);
    }, openPrompt = (next: Exclude<PromptState, null>, btn: HTMLButtonElement | null): void => {
      prompt = next; promptTriggerEl = btn; lastSignature = null;
      renderSaveBookmarksPrompt(shell, prompt, lastView);
      focusBookmarkNode(next.kind === "erase" ? keepBtn : copyTargetBtns[0]);
      callbacks.onFeedback?.("prompt-open");
    }, resetPrompt = (): void => {
      prompt = null; promptTriggerEl = null; promptOverlay.hidden = true; lastSignature = null;
    }, dismissPrompt = (restore = true): void => {
      const restoreTarget = promptTriggerEl; resetPrompt();
      if (!restore) return;
      callbacks.onFeedback?.("prompt-close");
      if (restoreTarget !== null && !restoreTarget.hidden && restoreTarget.isConnected)
        focusBookmarkNode(restoreTarget); else focusBookmarkNode(primaryBtn(selectedSlot));
    }, onCardAction = (slot: SlotIndex, act: CardAction, btn: HTMLButtonElement): void => {
      selectedSlot = slot; syncSelected();
      if (act === "play") callbacks.onPlay(slot);
      else if (act === "start-fresh") callbacks.onStartFresh(slot);
      else openPrompt(act === "copy" ? { kind: "copy", from: slot } : { kind: "erase", slot }, btn);
    }, onCardSelect = (slot: SlotIndex): void => {
      const changed = openFlag && !needsInitialFocus && prompt === null && slot !== selectedSlot;
      selectedSlot = slot; syncSelected(); if (changed) callbacks.onFeedback?.("select");
    }, mkCard = (s: SlotIndex): CardNodes => buildCardNodes(s, list, onCardSelect, onCardAction),
    cards: readonly [CardNodes, CardNodes, CardNodes] = [mkCard(1), mkCard(2), mkCard(3)];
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
    callbacks.onErase(slot); focusBookmarkNode(primaryBtn(slot));
  });
  for (const targetBtn of copyTargetBtns) targetBtn.addEventListener("click", () => {
    if (prompt?.kind !== "copy") return;
    const from = prompt.from, raw = Number(targetBtn.dataset.target),
      to: SlotIndex = raw === 2 ? 2 : raw === 3 ? 3 : 1;
    dismissPrompt(false); callbacks.onCopy(from, to); focusBookmarkNode(primaryBtn(from));
  });
  const cycleButtons = (btns: readonly HTMLButtonElement[], delta: -1 | 1): void => {
    if (btns.length === 0) return;
    const i = btns.findIndex((b) => b === document.activeElement);
    focusBookmarkNode(btns[i < 0 ? 0 : (i + delta + btns.length) % btns.length] ?? btns[0] ?? null);
    callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  }, nav = (s: SlotIndex) => {
    selectedSlot = s; syncSelected(); focusBookmarkNode(primaryBtn(selectedSlot));
  }, moveSlot = (delta: -1 | 1): void => {
    nav(stepSlot(selectedSlot, delta)); callbacks.onFeedback?.("select"); callbacks.onNavigate?.();
  }, openCopyForSelected = (): boolean => {
    if (lastView === null || !cardForSlot(lastView, selectedSlot).summary.occupied) return false;
    openPrompt({ kind: "copy", from: selectedSlot }, cardNodesFor(selectedSlot).copyBtn);
    return true;
  }, performNav = (action: NavAction): void => {
    if (prompt !== null) {
      const pBtns = promptVisibleButtons(shell);
      if (action === "cancel") dismissPrompt();
      else if (action === "left" || action === "up") cycleButtons(pBtns, -1);
      else if (action === "right" || action === "down") cycleButtons(pBtns, 1);
      else (pBtns.find((el) => el === document.activeElement) ?? pBtns[0])?.click();
      return;
    }
    if (action === "cancel") callbacks.onClose();
    else if (action === "down" || action === "up") moveSlot(action === "down" ? 1 : -1);
    else if (action === "left" || action === "right") {
      const delta: -1 | 1 = action === "right" ? 1 : -1,
        btns = cardVisibleButtons(cardNodesFor(selectedSlot));
      if (btns.length <= 1) moveSlot(delta); else cycleButtons(btns, delta);
    } else {
      const a = document.activeElement;
      if (a instanceof HTMLButtonElement && card.contains(a) && !a.hidden) a.click();
      else primaryBtn(selectedSlot).click();
    }
  };
  return { isOpen: () => openFlag, open: (trigger) => {
      triggerEl = trigger !== undefined ? trigger
        : document.activeElement instanceof HTMLElement ? document.activeElement : null;
      resetPrompt(); openFlag = true; needsInitialFocus = true; overlay.hidden = false;
      if (lastView !== null) nav(lastView.activeSlot);
    }, close: (options) => {
      const restore = options?.restoreFocus ?? true, target = triggerEl; triggerEl = null;
      resetPrompt(); openFlag = false; needsInitialFocus = false; overlay.hidden = true;
      if (restore && target !== null && target.isConnected) target.focus({ preventScroll: true });
      else if (document.activeElement instanceof HTMLElement &&
        overlay.contains(document.activeElement)) document.activeElement.blur();
    }, announce: (msg) => { statusText = msg; setText(statusEl, msg); lastSignature = null; },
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
      renderSaveBookmarksPrompt(shell, prompt, lastView);
      const hint = saveBookmarksFooterHint(view.inputMode ?? "keyboard", view.touchActive ?? false);
      setText(statusEl, statusText); setText(hintEl, hint);
      if (needsInitialFocus) { needsInitialFocus = false; nav(view.activeSlot); }
      else if (prompt === null) {
        const a = document.activeElement;
        if (!(a instanceof HTMLElement) || !card.contains(a) || a.offsetParent === null)
          focusBookmarkNode(primaryBtn(selectedSlot));
      }
    }, handleKeydown: (event) => {
      if (!openFlag || event.code === "Tab" ||
        ((event.ctrlKey || event.metaKey || event.altKey) && event.code !== "Escape")) return false;
      const stop = (): true => { event.preventDefault(); event.stopPropagation(); return true; };
      if (event.repeat && (["Escape", "Backspace", "KeyX", "KeyB", "Enter", "Space", "KeyZ"]
        .includes(event.code) || (!event.shiftKey && ["BracketLeft", "BracketRight", "Digit1",
        "Digit2", "Digit3", "Home", "End", "KeyC"].includes(event.code)))) return stop();
      const navMap: Record<string, NavAction> = {
        Escape: "cancel", KeyX: "cancel", KeyB: "cancel", Backspace: "cancel", ArrowUp: "up",
        ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "confirm",
        Space: "confirm", KeyZ: "confirm" }, unshiftedNav: Record<string, NavAction> = {
        KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right", BracketLeft: "up",
        BracketRight: "down" };
      const nav = navMap[event.code] ?? (!event.shiftKey ? unshiftedNav[event.code] : undefined);
      if (nav !== undefined) { performNav(nav); return stop(); }
      const slotMap: Record<string, SlotIndex> = { Home: 1, End: 3, Digit1: 1, Digit2: 2,
        Digit3: 3 }, nextSlot = prompt || event.shiftKey ? undefined : slotMap[event.code];
      if (nextSlot !== undefined) {
        const changed = nextSlot !== selectedSlot;
        selectedSlot = nextSlot; syncSelected(); focusBookmarkNode(primaryBtn(selectedSlot));
        if (changed) { callbacks.onFeedback?.("select"); callbacks.onNavigate?.(); }
        return stop();
      }
      return prompt === null && !event.shiftKey && event.code === "KeyC" && openCopyForSelected()
        ? stop() : false;
    }, stepGamepad: (frame, prev, bumperStep = 0) => {
      if (!openFlag) return false;
      if (frame.cancel && !prev.cancel) return (performNav("cancel"), true);
      if (bumperStep === 1 || (frame.move.y > 0.5 && prev.move.y <= 0.5))
        return (performNav("down"), true);
      if (bumperStep === -1 || (frame.move.y < -0.5 && prev.move.y >= -0.5))
        return (performNav("up"), true);
      if (frame.move.x > 0.5 && prev.move.x <= 0.5) return (performNav("right"), true);
      if (frame.move.x < -0.5 && prev.move.x >= -0.5) return (performNav("left"), true);
      if (frame.confirm && !prev.confirm) return (performNav("confirm"), true);
      return prompt === null && frame.menu && !prev.menu
        ? (openCopyForSelected() || callbacks.onClose(), true) : false;
    } }; }

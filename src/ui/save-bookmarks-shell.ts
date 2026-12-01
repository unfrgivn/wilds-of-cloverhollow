import type { SlotIndex } from "../shell/save-slots"; import { element, setText } from "./dom";
import { attrs, hiddenEl, iconSvg, type CardNodes, type PromptState,
  type SaveBookmarkCardView, type SaveBookmarksView } from "./save-bookmarks-card";
export const BOOKMARK_SLOTS: readonly SlotIndex[] = [1, 2, 3];
export const cardForSlot = (view: SaveBookmarksView, slot: SlotIndex): SaveBookmarkCardView =>
  view.slots[slot - 1] ?? view.slots[0];
export type SaveBookmarksShell = {
  overlay: HTMLElement; card: HTMLDivElement; countPill: HTMLSpanElement;
  closeBtn: HTMLButtonElement; list: HTMLDivElement;
  statusEl: HTMLParagraphElement; hintEl: HTMLParagraphElement;
  promptOverlay: HTMLDivElement; promptTitle: HTMLHeadingElement;
  promptBody: HTMLParagraphElement; promptActions: HTMLDivElement;
  keepBtn: HTMLButtonElement; confirmEraseBtn: HTMLButtonElement;
  copyTargetBtns: readonly [HTMLButtonElement, HTMLButtonElement]; cancelCopyBtn: HTMLButtonElement;
};

/** Mounts the Save Bookmarks modal backdrop, card header, slot grid, footer, and confirm dialog. */
export function buildSaveBookmarksShell(root: HTMLElement): SaveBookmarksShell {
  const overlay = hiddenEl("section", "save-bookmarks-overlay", root);
  attrs(overlay,
    { role: "dialog", "aria-modal": "true", "aria-labelledby": "save-bookmarks-title" });
  const card = element("div", "save-bookmarks-card", overlay),
    head = element("div", "save-bookmarks-head", card),
    titleWrap = element("div", "save-bookmarks-title-wrap", head),
    titleEl = element("h2", "save-bookmarks-title", titleWrap),
    countPill = element("span", "save-bookmarks-count", titleWrap),
    closeBtn = element("button", "save-bookmarks-close", head),
    list = element("div", "save-bookmarks-list", card),
    foot = element("div", "save-bookmarks-foot", card),
    statusEl = element("p", "save-bookmarks-status", foot),
    hintEl = element("p", "save-bookmarks-hint", foot);
  card.tabIndex = -1; titleWrap.append(iconSvg("ribbon"));
  titleEl.id = "save-bookmarks-title"; titleEl.textContent = "SAVE BOOKMARKS";
  closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close save bookmarks");
  closeBtn.textContent = "×"; closeBtn.title = "Close Save Bookmarks (Esc / B)";
  list.setAttribute("role", "list");
  attrs(statusEl, { role: "status", "aria-live": "polite", "aria-atomic": "true" });
  const promptOverlay = hiddenEl("div", "save-bookmarks-prompt", card),
    promptCard = element("div", "save-bookmarks-prompt-card", promptOverlay),
    promptTitle = element("h3", "save-bookmarks-prompt-title", promptCard),
    promptBody = element("p", "save-bookmarks-prompt-body", promptCard),
    promptActions = element("div", "save-bookmarks-prompt-actions", promptCard);
  attrs(promptOverlay, { role: "alertdialog", "aria-modal": "true",
    "aria-labelledby": "save-bookmarks-prompt-title" });
  promptTitle.id = "save-bookmarks-prompt-title";
  const mkBtn = (cls: string, action: string, label: string): HTMLButtonElement => {
    const btn = hiddenEl("button", `save-bookmarks-prompt-btn ${cls}`, promptActions, label);
    btn.type = "button"; btn.dataset.promptAction = action; return btn;
  };
  return { overlay, card, countPill, closeBtn, list, statusEl, hintEl,
    promptOverlay, promptTitle, promptBody, promptActions,
    keepBtn: mkBtn("is-primary", "cancel", "Keep bookmark"),
    confirmEraseBtn: mkBtn("is-danger", "confirm-erase", "Yes, clear it"),
    copyTargetBtns: [mkBtn("is-primary", "copy-target", ""),
      mkBtn("is-primary", "copy-target", "")],
    cancelCopyBtn: mkBtn("", "cancel", "Cancel") };
}

export const focusBookmarkNode = (node: HTMLElement | null): void => {
  if (node !== null && !node.hidden && node.isConnected) node.focus({ preventScroll: true });
};
export const cardPrimaryButton = (n: CardNodes): HTMLButtonElement =>
  n.occupiedActions.hidden ? n.freshBtn : n.playBtn;
export const cardVisibleButtons = (n: CardNodes): HTMLButtonElement[] =>
  n.occupiedActions.hidden ? [n.freshBtn] : [n.playBtn, n.copyBtn, n.eraseBtn];
export const promptVisibleButtons = (s: SaveBookmarksShell): HTMLButtonElement[] =>
  [s.keepBtn, s.confirmEraseBtn, s.copyTargetBtns[0], s.copyTargetBtns[1], s.cancelCopyBtn]
    .filter((b) => !b.hidden);

export function renderSaveBookmarksPrompt(
  shell: SaveBookmarksShell, prompt: PromptState, view: SaveBookmarksView | null,
): void {
  if (prompt === null || view === null) { shell.promptOverlay.hidden = true; return; }
  shell.promptOverlay.hidden = false;
  if (prompt.kind === "erase") {
    const s = cardForSlot(view, prompt.slot).summary;
    setText(shell.promptTitle, `Clear Bookmark ${prompt.slot}?`);
    setText(shell.promptBody, `Your adventure in ${s.areaLabel} (${s.stickerCount} ` +
      `sticker${s.stickerCount === 1 ? "" : "s"}) will be cleared. ` +
      "Your other bookmarks stay safe!");
    shell.promptActions.classList.add("is-row"); shell.keepBtn.hidden = false;
    shell.confirmEraseBtn.hidden = false; shell.copyTargetBtns[0].hidden = true;
    shell.copyTargetBtns[1].hidden = true; shell.cancelCopyBtn.hidden = true; return;
  }
  const fromSlot = prompt.from, fromLabel = cardForSlot(view, fromSlot).summary.areaLabel;
  setText(shell.promptTitle, `Copy Bookmark ${fromSlot}`);
  setText(shell.promptBody, `Choose a bookmark page to copy ${fromLabel} onto:`);
  shell.promptActions.classList.remove("is-row");
  shell.keepBtn.hidden = true; shell.confirmEraseBtn.hidden = true;
  BOOKMARK_SLOTS.filter((s) => s !== fromSlot).forEach((targetSlot, idx) => {
    const btn = shell.copyTargetBtns[idx]; if (btn === undefined) return;
    const t = cardForSlot(view, targetSlot).summary;
    btn.hidden = false; btn.dataset.target = String(targetSlot);
    setText(btn, t.occupied ? `Bookmark ${targetSlot} · Replace (${t.areaLabel})`
      : `Bookmark ${targetSlot} · Empty page`);
  });
  shell.cancelCopyBtn.hidden = false;
}

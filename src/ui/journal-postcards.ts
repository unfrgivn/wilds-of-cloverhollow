import "./journal-postcards.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setText } from "./dom";
import {
  applyModalScrollKey, isModalActivateKey, isModalDismissKey, modalDigitIndex, stepGridCardIndex,
} from "./journal-nav";
import {
  buildPostcardFilterChips, createPostcardsFilterToolbar, EMPTY_ALBUM_MARKUP,
  filterSavedPostcards, HEADER_POSTCARD_ALBUM_MARKUP, imageToPngDataUrl, makePostcardButton,
  makePostcardSvg, resolveActivePostcardFilter, shortTileCaption, type PostcardFilterId,
} from "./journal-postcards-filters";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { deliverPostcard } from "./postcard";
import { createPostcardFrameBar } from "./postcard-frame-bar";
import {
  getPinnedPostcardId, getPostcardAlbum, POSTCARD_ALBUM_LIMIT, POSTCARD_FRAME_IDS,
  removePostcardFromAlbum, setPinnedPostcardId, setPostcardFrame, subscribePostcardAlbum,
  type SavedPostcard,
} from "../platform/postcard-album";
import { stepPostcardFrame } from "../platform/postcard-frames";
import { stepPostcardStamp } from "../platform/postcard-stamps";

export { EMPTY_ALBUM_MARKUP, HEADER_POSTCARD_ALBUM_MARKUP };
export type JournalPostcardsOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onAction?: () => void; onStep?: () => void;
  onPinChange?: (pinned: boolean) => void;
};
export type JournalPostcardsAlbum = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (returnTarget?: HTMLElement | null) => void; sync: () => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
export function createJournalPostcardsAlbum(options?: JournalPostcardsOptions):
  JournalPostcardsAlbum {
  const overlay = element("div", "journal-postcards-overlay"); overlay.hidden = true;
  const card = element("article", "journal-postcards-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Postcard Album");
  setAttribute(card, "data-album-mode", "grid"); setAttribute(card, "data-album-count", "0");
  const head = element("div", "journal-postcards-head", card);
  const titleWrap = element("div", "journal-postcards-title-wrap", head);
  element("h3", "journal-postcards-title", titleWrap).textContent = "POSTCARD ALBUM";
  const countPill = element("span", "journal-postcards-count", titleWrap);
  countPill.setAttribute("aria-live", "polite"); countPill.setAttribute("aria-atomic", "true");
  titleWrap.prepend(
    createPortraitMedallion("fae", "happy", { size: 32, className: "journal-postcards-curator" }),
    makePostcardSvg("journal-postcards-emblem", "0 0 32 32", HEADER_POSTCARD_ALBUM_MARKUP),
  );
  const closeBtn = makePostcardButton("journal-postcards-close", "Close Postcard Album", "×");
  head.append(closeBtn);
  const frameBar = createPostcardFrameBar(() => options?.onAction?.());
  card.append(frameBar.element);
  let activeFilter: PostcardFilterId = "all"; let visibleEntries: readonly SavedPostcard[] = [];
  const filterToolbar = createPostcardsFilterToolbar((nextFilter) => {
    if (activeFilter === nextFilter) return;
    activeFilter = nextFilter; lastGridSig = ""; renderState(true); options?.onStep?.();
  }); card.append(filterToolbar.root);
  const emptyBox = element("div", "journal-postcards-empty", card);
  emptyBox.append(makePostcardSvg("journal-postcards-empty-icon", "0 0 48 48", EMPTY_ALBUM_MARKUP));
  setText(element("p", "journal-postcards-empty-title", emptyBox), "No postcards tucked in yet!");
  element("p", "journal-postcards-empty-note", emptyBox).textContent =
    "Press P (or tap the camera in Options) to frame and snap a Cloverhollow memory.";
  const grid = element("div", "journal-postcards-grid", card); setAttribute(grid, "role", "list");
  const lightbox = element("div", "journal-postcards-lightbox", card); lightbox.hidden = true;
  const lbBar = element("div", "journal-lightbox-bar", lightbox);
  const lbBack = makePostcardButton(
    "journal-lightbox-back", "Back to Postcard Album", "← Back to Album");
  const lbNav = element("div", "journal-lightbox-nav");
  const lbPrev = makePostcardButton("journal-lightbox-prev", "Previous postcard", "‹");
  const lbPos = element("span", "journal-lightbox-pos");
  setAttribute(lbPos, "aria-live", "polite"); setAttribute(lbPos, "aria-atomic", "true");
  const lbNext = makePostcardButton("journal-lightbox-next", "Next postcard", "›");
  lbNav.append(lbPrev, lbPos, lbNext); lbBar.append(lbBack, lbNav);
  const lbContent = element("div", "journal-lightbox-content", lightbox);
  const lbImg = document.createElement("img");
  lbImg.className = "journal-lightbox-img"; lbImg.alt = ""; lbImg.draggable = false;
  element("div", "journal-lightbox-frame", lbContent).append(lbImg);
  const lbMeta = element("div", "journal-lightbox-meta", lbContent);
  const lbText = element("div", "journal-lightbox-text", lbMeta);
  const lbCaption = element("div", "journal-lightbox-caption", lbText);
  const lbSub = element("div", "journal-lightbox-sub", lbText);
  const lbStatus = element("span", "journal-lightbox-status", lbText);
  setAttribute(lbStatus, "role", "status"); setAttribute(lbStatus, "aria-live", "polite");
  setAttribute(lbStatus, "aria-atomic", "true"); lbStatus.hidden = true;
  const lbActions = element("div", "journal-lightbox-actions", lbMeta);
  const lbPin = makePostcardButton(
    "journal-postcard-pin-btn", "Pin to room walls", "☆ Pin to Room");
  lbPin.title = "Pin or unpin postcard to room walls (P)";
  setAttribute(lbPin, "aria-pressed", "false");
  const lbSave = makePostcardButton("journal-lightbox-save", "Save postcard as PNG", "Save PNG");
  lbSave.title = "Save postcard as PNG (S)";
  const lbRemove = makePostcardButton(
    "journal-lightbox-remove", "Remove postcard from album", "Remove");
  lbRemove.title = "Remove postcard from album"; lbActions.append(lbPin, lbSave, lbRemove);
  const treasuresBtn = makePostcardButton(
    "journal-postcards-btn", "Open Postcard Album", "📷 Photos");
  let openState = false; let entries: SavedPostcard[] = []; let selectedId: string | null = null;
  let lastGridSig = ""; let tileButtons: HTMLButtonElement[] = [];
  let returnFocusEl: HTMLElement | null = null; let statusTimer = 0;
  const lightboxPool = (): readonly SavedPostcard[] =>
    visibleEntries.length > 0 ? visibleEntries : entries;
  const clearStatus = (): void => {
    window.clearTimeout(statusTimer); statusTimer = 0;
    lbStatus.textContent = ""; lbStatus.hidden = true;
  };
  const showStatus = (message: string): void => {
    window.clearTimeout(statusTimer); lbStatus.textContent = message; lbStatus.hidden = false;
    statusTimer = window.setTimeout(clearStatus, 1800);
  };
  const syncPinBtn = (entryId: string, pinnedId: string | null): void => {
    const pinned = pinnedId === entryId;
    setText(lbPin, pinned ? "★ Pinned in Room" : "☆ Pin to Room");
    setAttribute(lbPin, "aria-pressed", pinned ? "true" : "false");
    setAttribute(lbPin, "aria-label", `${pinned ? "Unpin" : "Pin"} postcard ${
      pinned ? "from" : "to"} Bedroom and Clubhouse walls`);
    lbPin.classList.toggle("is-pinned", pinned);
  };
  const thumb = (item: SavedPostcard, idx: number, pinnedId: string | null): HTMLButtonElement => {
    const isPinned = item.id === pinnedId;
    const btn = makePostcardButton("journal-postcard-tile", `View postcard: ${item.caption}`);
    setAttribute(btn, "role", "listitem"); setAttribute(btn, "data-postcard-id", item.id);
    setAttribute(btn, "data-postcard-tilt", idx % 2 === 0 ? "left" : "right");
    btn.classList.toggle("is-pinned", isPinned);
    const img = document.createElement("img");
    img.className = "journal-postcard-thumb"; img.src = item.dataUrl;
    img.alt = item.caption; img.draggable = false;
    const wrap = element("span", "journal-postcard-thumb-wrap", btn); wrap.append(img);
    if (isPinned) element("span", "journal-postcard-pinned-tag", wrap).textContent = "★ In Room";
    const copy = element("span", "journal-postcard-tile-copy", btn);
    setText(element("span", "journal-postcard-tile-caption", copy), shortTileCaption(item.caption));
    if (item.subcaption.length > 0)
      setText(element("span", "journal-postcard-tile-sub", copy), item.subcaption);
    btn.addEventListener("click", () => {
      selectedId = item.id; clearStatus(); renderState();
      options?.onAction?.(); lbBack.focus({ preventScroll: true });
    });
    return btn;
  };
  const renderState = (forceGrid = false): void => {
    const count = entries.length; const pinnedId = getPinnedPostcardId();
    setText(treasuresBtn, count > 0 ? `📷 Photos · ${count}` : "📷 Photos");
    const aria = `Open Postcard Album, ${count} of ${POSTCARD_ALBUM_LIMIT} saved`;
    setAttribute(treasuresBtn, "aria-label", aria);
    setAttribute(card, "data-album-count", String(count));
    setText(countPill, `${count}/${POSTCARD_ALBUM_LIMIT}`);
    countPill.classList.toggle("is-full", count >= POSTCARD_ALBUM_LIMIT);
    if (!openState) { if (!overlay.hidden) { overlay.hidden = true; clearStatus(); } return; }
    overlay.hidden = false;
    const chips = buildPostcardFilterChips(entries, pinnedId);
    activeFilter = resolveActivePostcardFilter(chips, activeFilter);
    visibleEntries = filterSavedPostcards(entries, activeFilter, pinnedId);
    const pool = lightboxPool();
    const activeIdx = selectedId === null ? -1 : pool.findIndex((e) => e.id === selectedId);
    if (selectedId !== null && activeIdx === -1) selectedId = null;
    const inLightbox = selectedId !== null && activeIdx !== -1;
    setAttribute(card, "data-album-mode", inLightbox ? "lightbox" : "grid");
    frameBar.element.hidden = inLightbox; if (!inLightbox) frameBar.sync();
    filterToolbar.root.hidden = inLightbox || count === 0;
    if (!filterToolbar.root.hidden) filterToolbar.sync(entries, pinnedId, activeFilter);
    emptyBox.hidden = inLightbox || count > 0; grid.hidden = inLightbox || count === 0;
    lightbox.hidden = !inLightbox;
    if (inLightbox) {
      const cur = pool[activeIdx]; if (cur === undefined) return;
      if (lbImg.src !== cur.dataUrl) lbImg.src = cur.dataUrl;
      lbImg.alt = cur.caption; setText(lbCaption, cur.caption);
      lbSub.hidden = cur.subcaption.length === 0; setText(lbSub, cur.subcaption);
      setText(lbPos, `${activeIdx + 1} / ${pool.length}`);
      lbPrev.disabled = pool.length < 2; lbNext.disabled = pool.length < 2;
      syncPinBtn(cur.id, pinnedId); return;
    }
    const itemsSig = visibleEntries.map((e) => `${e.id}:${e.caption}:${e.subcaption}`).join("|");
    const sig = `${activeFilter}|${pinnedId ?? ""}|${itemsSig}`;
    if (!forceGrid && sig === lastGridSig) return;
    lastGridSig = sig; tileButtons = visibleEntries.map((item, idx) => thumb(item, idx, pinnedId));
    grid.replaceChildren(...tileButtons);
  };
  const sync = (): void => { entries = getPostcardAlbum(); renderState(); };
  const backToGrid = (restoreId?: string | null): void => {
    const id = restoreId ?? selectedId; selectedId = null; clearStatus(); renderState();
    options?.onAction?.();
    (tileButtons.find((b) => b.dataset.postcardId === id) ?? card).focus({ preventScroll: true });
  };
  const jumpLightbox = (target: SavedPostcard | undefined): void => {
    if (target === undefined || selectedId === target.id) return;
    selectedId = target.id; clearStatus(); renderState(); options?.onStep?.();
  };
  const stepLightbox = (delta: -1 | 1): void => {
    const pool = lightboxPool(); if (selectedId === null || pool.length < 2) return;
    const i = pool.findIndex((item) => item.id === selectedId);
    if (i !== -1) jumpLightbox(pool[(i + delta + pool.length) % pool.length]);
  };
  const clear = (): void => {
    returnFocusEl = null; selectedId = null; activeFilter = "all"; clearStatus();
    if (!openState && overlay.hidden) return; openState = false; overlay.hidden = true;
  };
  const closeModal = (): void => {
    if (!openState && overlay.hidden) return; const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };
  const close = (): void => { if (openState) (selectedId !== null ? backToGrid : closeModal)(); };
  lbBack.addEventListener("click", () => backToGrid());
  lbPrev.addEventListener("click", () => stepLightbox(-1));
  lbNext.addEventListener("click", () => stepLightbox(1));
  lbPin.addEventListener("click", () => {
    const cur = entries.find((item) => item.id === selectedId); if (cur === undefined) return;
    const nextId = setPinnedPostcardId(getPinnedPostcardId() === cur.id ? null : cur.id);
    const pinned = nextId === cur.id; options?.onPinChange?.(pinned);
    showStatus(pinned ? "Pinned in Bedroom & Clubhouse!" : "Unpinned from room walls");
    lastGridSig = ""; renderState(true);
  });
  lbSave.addEventListener("click", () => {
    const cur = entries.find((item) => item.id === selectedId); if (cur === undefined) return;
    options?.onAction?.();
    const img = { dataUrl: imageToPngDataUrl(lbImg, cur.dataUrl),
      filename: cur.filename, caption: cur.caption };
    const preferShare = document.documentElement.dataset.touch === "on";
    void deliverPostcard(img, { preferShare }).then((d) => {
      if (d === "shared" || d === "downloaded")
        showStatus(d === "shared" ? "Postcard shared!" : "PNG saved!");
    });
  });
  lbRemove.addEventListener("click", () => {
    if (selectedId === null) return;
    const removedId = selectedId; selectedId = null; clearStatus();
    entries = removePostcardFromAlbum(removedId); lastGridSig = ""; renderState(true);
    options?.onAction?.(); (tileButtons[0] ?? card).focus({ preventScroll: true });
  });
  closeBtn.addEventListener("click", closeModal);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) closeModal(); });
  subscribePostcardAlbum((next) => { entries = next; lastGridSig = ""; renderState(true); });
  sync();
  const open = (returnTarget?: HTMLElement | null): void => {
    const wasOpen = openState; options?.onBeforeOpen?.();
    const act = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!openState) returnFocusEl = returnTarget ?? act;
    openState = true; selectedId = null; activeFilter = "all"; clearStatus();
    void preloadPortraitMedallions();
    entries = getPostcardAlbum(); lastGridSig = ""; renderState(true);
    card.focus({ preventScroll: true }); if (!wasOpen) options?.onVisibilityChange?.(true);
  };
  const focusFrame = (frameId: string): void => {
    options?.onAction?.(); if (selectedId !== null) return;
    const sel = `.journal-frame-btn[data-frame-id="${frameId}"]`;
    frameBar.element.querySelector<HTMLButtonElement>(sel)?.focus({ preventScroll: true });
  };
  const stepTab = (d: -1 | 1): boolean =>
    openState ? (focusFrame(stepPostcardFrame(d)), true) : false;
  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (key !== "Backspace" && isModalDismissKey(event)) { stop(); close(); return true; }
    const frameDelta = (key === "[" || event.code === "BracketLeft") && noMod ? -1
      : (key === "]" || event.code === "BracketRight") && noMod ? 1 : 0;
    if (frameDelta !== 0) { stop(); if (!event.repeat) stepTab(frameDelta); return true; }
    const digitIdx = modalDigitIndex(event, POSTCARD_FRAME_IDS.length);
    const digitFrame = digitIdx === -1 ? undefined : POSTCARD_FRAME_IDS[digitIdx];
    if (digitFrame !== undefined) { stop(); focusFrame(setPostcardFrame(digitFrame)); return true; }
    if (noMod && (key === "t" || key === "T")) {
      stop();
      if (!event.repeat) { stepPostcardStamp(event.shiftKey ? -1 : 1); options?.onAction?.(); }
      return true;
    }
    const activeEl = document.activeElement;
    if (isModalActivateKey(event) && activeEl instanceof HTMLButtonElement &&
      card.contains(activeEl)) { stop(); activeEl.click(); return true; }
    if (selectedId !== null) {
      if (noMod && key === "Backspace") { stop(); backToGrid(); return true; }
      if (!event.repeat) {
        if (noMod && (key === "p" || key === "P")) { stop(); lbPin.click(); return true; }
        if (noMod && (key === "s" || key === "S")) { stop(); lbSave.click(); return true; }
      }
      if (key === "ArrowLeft") { stop(); stepLightbox(-1); }
      else if (key === "ArrowRight") { stop(); stepLightbox(1); }
      else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
        if (activeFilter !== "all" && noMod && (key === "Home" || key === "End")) {
          const pool = lightboxPool();
          if (pool.length > 1) jumpLightbox(key === "Home" ? pool[0] : pool[pool.length - 1]);
        } else if (noMod && entries.length > 1 && (key === "Home" || key === "End"))
          jumpLightbox(key === "Home" ? entries[0] : entries[entries.length - 1]);
        const btns = [lbBack, lbPin, lbSave, lbRemove, closeBtn]
          .filter((b) => !b.disabled && !b.hidden);
        if (btns.length > 0) {
          const i = btns.findIndex((b) => b === document.activeElement);
          const next = key === "Home" ? 0 : key === "End" ? btns.length - 1
            : key === "ArrowDown" ? (i + 1) % btns.length : (i <= 0 ? btns.length - 1 : i - 1);
          stop(); btns[next]?.focus({ preventScroll: true });
        }
      }
      return true;
    }
    if (noMod && key === "Backspace") { stop(); close(); return true; }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const fBtns = filterToolbar.root.hidden ? []
      : [...filterToolbar.root.querySelectorAll<HTMLButtonElement>(".journal-postcards-filter")]
        .filter((b) => !b.hidden && !b.disabled);
    if (fBtns.length > 1 && noMod && !event.repeat && (key === "f" || key === "F")) {
      const cur = Math.max(0, fBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true"));
      stop(); fBtns[(cur + (event.shiftKey ? -1 : 1) + fBtns.length) % fBtns.length]?.click();
      return true;
    }
    const fIdx = activeEl instanceof HTMLButtonElement ? fBtns.indexOf(activeEl) : -1;
    if (fIdx !== -1 && noMod && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
      const target = key === "Home" ? 0 : key === "End" ? fBtns.length - 1
        : (fIdx + (key === "ArrowRight" ? 1 : -1) + fBtns.length) % fBtns.length;
      stop(); fBtns[target]?.focus({ preventScroll: true }); return true;
    }
    const len = tileButtons.length; if (len === 0) return true;
    const idx = tileButtons.findIndex((btn) => btn === document.activeElement);
    const cols = window.innerWidth <= 900 || window.innerHeight <= 500 ? 2 : 3;
    const next = stepGridCardIndex(idx, len, key, cols);
    if (next !== null) {
      stop(); const target = tileButtons[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
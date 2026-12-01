import "./journal-postcards.css"; import "./journal-curator-medallions.css";
import { element, setAttribute, setText } from "./dom"; import { applyModalScrollKey,
  isModalActivateKey, isModalDismissKey, modalBracketDelta, modalDigitIndex,
  stepGridCardIndex } from "./journal-nav"; import { buildPostcardFilterChips,
  createPostcardsFilterToolbar, EMPTY_ALBUM_MARKUP, filterSavedPostcards,
  HEADER_POSTCARD_ALBUM_MARKUP, imageToPngDataUrl, makePostcardButton, makePostcardSvg,
  resolveActivePostcardFilter, shortTileCaption,
  type PostcardFilterId } from "./journal-postcards-filters"; import { createPortraitMedallion,
  preloadPortraitMedallions } from "./portrait-medallion"; import { deliverPostcard } from
  "./postcard"; import { createPostcardFrameBar } from "./postcard-frame-bar";
import { getPinnedPostcardId, getPostcardAlbum, POSTCARD_ALBUM_LIMIT, POSTCARD_FRAME_IDS,
  removePostcardFromAlbum, setPinnedPostcardId, setPostcardFrame, subscribePostcardAlbum,
  type SavedPostcard } from "../platform/postcard-album"; import { stepPostcardFrame } from
  "../platform/postcard-frames"; import { stepPostcardStamp } from "../platform/postcard-stamps";
export { EMPTY_ALBUM_MARKUP, HEADER_POSTCARD_ALBUM_MARKUP };
export type JournalPostcardsOptions = { onBeforeOpen?: () => void;
  onVisibilityChange?: (open: boolean) => void; onClose?: () => void; onAction?: () => void;
  onStep?: () => void; onPinChange?: (pinned: boolean) => void };
export type JournalPostcardsAlbum = { overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (returnTarget?: HTMLElement | null) => void; sync: () => void; close: () => void;
  clear: () => void; isOpen: () => boolean; stepTab: (delta: -1 | 1) => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean };
const isFocusable = (n: HTMLElement | null): n is HTMLElement =>
  !!n && n.isConnected && n.closest("[hidden]") === null;
export function createJournalPostcardsAlbum(o?: JournalPostcardsOptions): JournalPostcardsAlbum {
  const el = element, sa = setAttribute, options = o,
    overlay = el("div", "journal-postcards-overlay"),
    card = el("article", "journal-postcards-card", overlay),
    head = el("div", "journal-postcards-head", card),
    titleWrap = el("div", "journal-postcards-title-wrap", head),
    countPill = el("span", "journal-postcards-count", titleWrap), mkBtn = makePostcardButton,
    closeBtn = mkBtn("journal-postcards-close", "Close Postcard Album", "×"),
    frameBar = createPostcardFrameBar(() => options?.onAction?.());
  overlay.hidden = true; card.tabIndex = -1; sa(card, "role", "dialog");
  sa(card, "aria-modal", "true"); sa(card, "aria-label", "Postcard Album");
  sa(card, "data-album-mode", "grid"); sa(card, "data-album-count", "0");
  el("h3", "journal-postcards-title", titleWrap).textContent = "POSTCARD ALBUM";
  titleWrap.append(countPill); sa(countPill, "aria-live", "polite");
  sa(countPill, "aria-atomic", "true"); titleWrap.prepend(
    createPortraitMedallion("fae", "happy", { size: 32, className: "journal-postcards-curator" }),
    makePostcardSvg("journal-postcards-emblem", "0 0 32 32", HEADER_POSTCARD_ALBUM_MARKUP));
  head.append(closeBtn); card.append(frameBar.element);
  let activeFilter: PostcardFilterId = "all", visibleEntries: readonly SavedPostcard[] = [];
  const lb = (k: string, p: HTMLElement, t: "div" | "span" = "div") =>
      el(t, `journal-lightbox-${k}`, p),
    filterToolbar = createPostcardsFilterToolbar((nextFilter) => {
      if (activeFilter === nextFilter) return;
      activeFilter = nextFilter; lastGridSig = ""; renderState(true); options?.onStep?.();
    }), emptyBox = el("div", "journal-postcards-empty", card),
    grid = el("div", "journal-postcards-grid", card),
    lightbox = el("div", "journal-postcards-lightbox", card), lbBar = lb("bar", lightbox),
    lbBack = mkBtn("journal-lightbox-back", "Back to Postcard Album", "← Back to Album"),
    lbNav = el("div", "journal-lightbox-nav"), lbPos = el("span", "journal-lightbox-pos"),
    lbPrev = mkBtn("journal-lightbox-prev", "Previous postcard", "‹"),
    lbNext = mkBtn("journal-lightbox-next", "Next postcard", "›"),
    lbContent = lb("content", lightbox), lbImg = document.createElement("img"),
    lbMeta = lb("meta", lbContent), lbText = lb("text", lbMeta), lbCaption = lb("caption", lbText),
    lbSub = lb("sub", lbText), lbStatus = lb("status", lbText, "span"),
    lbActions = lb("actions", lbMeta),
    lbPin = mkBtn("journal-postcard-pin-btn", "Pin to room walls", "☆ Pin to Room"),
    lbSave = mkBtn("journal-lightbox-save", "Save postcard as PNG", "Save PNG"),
    lbRemove = mkBtn("journal-lightbox-remove", "Remove postcard from album", "Remove"),
    treasuresBtn = mkBtn("journal-postcards-btn", "Open Postcard Album", "📷 Photos");
  card.append(filterToolbar.root); emptyBox.append(makePostcardSvg("journal-postcards-empty-icon",
    "0 0 48 48", EMPTY_ALBUM_MARKUP)); setText(el("p", "journal-postcards-empty-title", emptyBox),
    "No postcards tucked in yet!"); el("p", "journal-postcards-empty-note", emptyBox).textContent =
    "Press P (or tap the camera in Options) to frame and snap a Cloverhollow memory.";
  sa(grid, "role", "list"); lightbox.hidden = true; sa(lbPos, "role", "status");
  sa(lbPos, "aria-live", "polite"); sa(lbPos, "aria-atomic", "true");
  lbNav.append(lbPrev, lbPos, lbNext); lbBar.append(lbBack, lbNav);
  lbImg.className = "journal-lightbox-img"; lbImg.alt = ""; lbImg.draggable = false;
  el("div", "journal-lightbox-frame", lbContent).append(lbImg); sa(lbStatus, "role", "status");
  sa(lbStatus, "aria-live", "polite"); sa(lbStatus, "aria-atomic", "true"); lbStatus.hidden = true;
  lbBack.title = "Back to Postcard Album (Esc)"; lbPrev.title = "Previous postcard (← / [)";
  lbNext.title = "Next postcard (→ / ])"; lbPin.title = "Pin or unpin postcard to room walls (P)";
  sa(lbPin, "aria-pressed", "false"); lbSave.title = "Save postcard as PNG (S)";
  lbRemove.title = "Remove postcard from album"; lbActions.append(lbPin, lbSave, lbRemove);
  let openState = false, entries: SavedPostcard[] = [], selectedId: string | null = null,
    lastGridSig = "", tileButtons: HTMLButtonElement[] = [],
    returnFocusEl: HTMLElement | null = null, statusTimer = 0;
  const lightboxPool = (): readonly SavedPostcard[] => visibleEntries.length > 0 ? visibleEntries
    : entries, clearStatus = (): void => { window.clearTimeout(statusTimer); statusTimer = 0;
    lbStatus.textContent = ""; lbStatus.hidden = true; },
  showStatus = (message: string): void => { window.clearTimeout(statusTimer);
    lbStatus.textContent = message; lbStatus.hidden = false;
    statusTimer = window.setTimeout(clearStatus, 1800); },
  syncPinBtn = (entryId: string, pinnedId: string | null): void => {
    const pinned = pinnedId === entryId;
    setText(lbPin, pinned ? "★ Pinned in Room" : "☆ Pin to Room");
    sa(lbPin, "aria-pressed", pinned ? "true" : "false");
    sa(lbPin, "aria-label",
      `${pinned ? "Unpin" : "Pin"} postcard ${pinned ? "from" : "to"} Bedroom and Clubhouse walls`);
    lbPin.classList.toggle("is-pinned", pinned); },
  thumb = (item: SavedPostcard, idx: number, pinnedId: string | null): HTMLButtonElement => {
    const isPinned = item.id === pinnedId, wrap = el("span", "journal-postcard-thumb-wrap"),
      btn = mkBtn("journal-postcard-tile", `View postcard: ${item.caption}`),
      img = document.createElement("img"), copy = el("span", "journal-postcard-tile-copy");
    btn.append(wrap, copy); sa(btn, "role", "listitem"); sa(btn, "data-postcard-id", item.id);
    sa(btn, "data-postcard-tilt", idx % 2 === 0 ? "left" : "right");
    btn.title = `View postcard: ${item.caption}`; btn.classList.toggle("is-pinned", isPinned);
    img.className = "journal-postcard-thumb"; img.src = item.dataUrl; img.alt = item.caption;
    img.draggable = false; wrap.append(img);
    if (isPinned) el("span", "journal-postcard-pinned-tag", wrap).textContent = "★ In Room";
    setText(el("span", "journal-postcard-tile-caption", copy), shortTileCaption(item.caption));
    if (item.subcaption.length > 0)
      setText(el("span", "journal-postcard-tile-sub", copy), item.subcaption);
    btn.addEventListener("click", () => { selectedId = item.id; clearStatus(); renderState();
      options?.onAction?.(); focus(lbBack); }); return btn; },
  renderState = (forceGrid = false): void => {
    const count = entries.length, pinnedId = getPinnedPostcardId();
    setText(treasuresBtn, count > 0 ? `📷 Photos · ${count}` : "📷 Photos");
    sa(treasuresBtn, "aria-label",
      `Open Postcard Album, ${count} of ${POSTCARD_ALBUM_LIMIT} saved`);
    sa(card, "data-album-count", String(count));
    setText(countPill, `${count}/${POSTCARD_ALBUM_LIMIT}`);
    countPill.classList.toggle("is-full", count >= POSTCARD_ALBUM_LIMIT);
    if (!openState) { if (!overlay.hidden) { overlay.hidden = true; clearStatus(); } return; }
    overlay.hidden = false; const chips = buildPostcardFilterChips(entries, pinnedId);
    activeFilter = resolveActivePostcardFilter(chips, activeFilter);
    visibleEntries = filterSavedPostcards(entries, activeFilter, pinnedId);
    const pool = lightboxPool(), activeIdx = selectedId === null ? -1
      : pool.findIndex((e) => e.id === selectedId);
    if (selectedId !== null && activeIdx === -1) selectedId = null;
    const inLightbox = selectedId !== null && activeIdx !== -1;
    sa(card, "data-album-mode", inLightbox ? "lightbox" : "grid"); lightbox.hidden = !inLightbox;
    frameBar.element.hidden = inLightbox; if (!inLightbox) frameBar.sync();
    filterToolbar.root.hidden = inLightbox || count === 0;
    if (!filterToolbar.root.hidden) filterToolbar.sync(entries, pinnedId, activeFilter);
    emptyBox.hidden = inLightbox || count > 0; grid.hidden = inLightbox || count === 0;
    if (inLightbox) { const cur = pool[activeIdx]; if (cur === undefined) return;
      if (lbImg.src !== cur.dataUrl) lbImg.src = cur.dataUrl; lbImg.alt = cur.caption;
      setText(lbCaption, cur.caption); lbSub.hidden = cur.subcaption.length === 0;
      setText(lbSub, cur.subcaption); setText(lbPos, `${activeIdx + 1} / ${pool.length}`);
      sa(lbPos, "title",
        `Postcard ${activeIdx + 1} of ${pool.length} — ArrowLeft / ArrowRight to browse`);
      lbPrev.disabled = pool.length < 2; lbNext.disabled = pool.length < 2;
      syncPinBtn(cur.id, pinnedId); return; }
    const sig = `${activeFilter}|${pinnedId ?? ""}|${visibleEntries.map((e) =>
      `${e.id}:${e.caption}:${e.subcaption}`).join("|")}`;
    if (!forceGrid && sig === lastGridSig) return;
    lastGridSig = sig; tileButtons = visibleEntries.map((item, idx) => thumb(item, idx, pinnedId));
    grid.replaceChildren(...tileButtons);
  }, sync = (): void => { entries = getPostcardAlbum(); renderState(); },
    backToGrid = (restoreId?: string | null): void => {
      const id = restoreId ?? selectedId; selectedId = null; clearStatus(); renderState();
      options?.onAction?.(); focus(tileButtons.find((b) => b.dataset.postcardId === id) ?? card);
    }, jumpLightbox = (target: SavedPostcard | undefined): void => {
      if (target === undefined || selectedId === target.id) return;
      selectedId = target.id; clearStatus(); renderState(); options?.onStep?.();
    }, stepLightbox = (delta: -1 | 1): void => {
      const pool = lightboxPool(); if (selectedId === null || pool.length < 2) return;
      const i = pool.findIndex((item) => item.id === selectedId);
      if (i !== -1) jumpLightbox(pool[(i + delta + pool.length) % pool.length]);
    }, clear = (): void => {
      returnFocusEl = null; selectedId = null; activeFilter = "all"; clearStatus();
      if (!openState && overlay.hidden) return; openState = false; overlay.hidden = true;
    }, closeModal = (): void => {
      if (!openState && overlay.hidden) return; const target = returnFocusEl; clear();
      options?.onClose?.(); options?.onVisibilityChange?.(false);
      if (isFocusable(target)) focus(target);
    }, close = (): void => { if (openState) (selectedId !== null ? backToGrid : closeModal)(); },
    onClick = (n: HTMLElement, fn: () => void) => n.addEventListener("click", fn),
    focus = (n?: HTMLElement | null) => n?.focus({ preventScroll: true }),
    currentSelected = () => entries.find((item) => item.id === selectedId);
  onClick(lbBack, () => backToGrid()); onClick(lbPrev, () => stepLightbox(-1));
  onClick(lbNext, () => stepLightbox(1)); onClick(closeBtn, closeModal);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeModal(); });
  onClick(lbPin, () => { const cur = currentSelected(); if (cur === undefined) return;
    const pinned = setPinnedPostcardId(getPinnedPostcardId() === cur.id ? null : cur.id) === cur.id;
    options?.onPinChange?.(pinned); lastGridSig = ""; renderState(true);
    showStatus(pinned ? "Pinned in Bedroom & Clubhouse!" : "Unpinned from room walls"); });
  onClick(lbSave, () => {
    const cur = currentSelected(); if (cur === undefined) return; options?.onAction?.();
    void deliverPostcard({ dataUrl: imageToPngDataUrl(lbImg, cur.dataUrl), filename: cur.filename,
      caption: cur.caption }, { preferShare: document.documentElement.dataset.touch === "on" })
      .then((d) => { if (d === "shared" || d === "downloaded")
        showStatus(d === "shared" ? "Postcard shared!" : "PNG saved!"); }); });
  onClick(lbRemove, () => { if (selectedId === null) return; const id = selectedId;
    selectedId = null; clearStatus(); entries = removePostcardFromAlbum(id); lastGridSig = "";
    renderState(true); options?.onAction?.(); focus(tileButtons[0] ?? card); });
  subscribePostcardAlbum((n) => { entries = n; lastGridSig = ""; renderState(true); }); sync();
  const open = (ret?: HTMLElement | null): void => { const wasOpen = openState;
    options?.onBeforeOpen?.(); if (!openState) returnFocusEl = ret ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    openState = true; selectedId = null; activeFilter = "all"; clearStatus();
    void preloadPortraitMedallions(); entries = getPostcardAlbum(); lastGridSig = "";
    renderState(true); focus(card); if (!wasOpen) options?.onVisibilityChange?.(true);
  }, focusFrame = (frameId: string): void => { options?.onAction?.();
    if (selectedId === null) focus(frameBar.element.querySelector<HTMLButtonElement>(
      `.journal-frame-btn[data-frame-id="${frameId}"]`)); },
  stepTab = (d: -1 | 1): boolean => openState ? (focusFrame(stepPostcardFrame(d)), true) : false,
    handleKeydown = (event: KeyboardEvent): boolean => { if (!openState) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); }, { key } = event,
      noMod = !event.ctrlKey && !event.metaKey && !event.altKey, active = document.activeElement;
    if (key !== "Backspace" && isModalDismissKey(event))
      { stop(); if (!event.repeat) close(); return true; }
    if (event.repeat && noMod && !event.shiftKey &&
      (event.code === "BracketLeft" || event.code === "BracketRight")) { stop(); return true; }
    const frameDelta = modalBracketDelta(event);
    if (frameDelta !== 0) { stop(); stepTab(frameDelta); return true; }
    const dIdx = modalDigitIndex(event, POSTCARD_FRAME_IDS.length),
      dFrame = dIdx === -1 ? undefined : POSTCARD_FRAME_IDS[dIdx];
    if (dFrame !== undefined) { stop(); focusFrame(setPostcardFrame(dFrame)); return true; }
    if (noMod && (key === "t" || key === "T")) { stop(); if (!event.repeat)
      { stepPostcardStamp(event.shiftKey ? -1 : 1); options?.onAction?.(); } return true; }
    if (isModalActivateKey(event) && active instanceof HTMLButtonElement &&
      card.contains(active)) { stop(); active.click(); return true; }
    if (selectedId !== null) {
      if (noMod && key === "Backspace") { stop(); if (!event.repeat) backToGrid(); return true; }
      if (!event.repeat && noMod && (key === "p" || key === "P" || key === "s" || key === "S"))
        { stop(); (key === "p" || key === "P" ? lbPin : lbSave).click(); return true; }
      if (key === "ArrowLeft" || key === "ArrowRight")
        { stop(); stepLightbox(key === "ArrowRight" ? 1 : -1); }
      else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
        if (noMod && (key === "Home" || key === "End")) {
          const pool = activeFilter !== "all" ? lightboxPool() : entries;
          if (pool.length > 1) jumpLightbox(key === "Home" ? pool[0] : pool[pool.length - 1]);
        }
        const btns = [lbBack, lbPin, lbSave, lbRemove, closeBtn].filter((b) => !b.disabled &&
          !b.hidden), i = btns.findIndex((b) => b === active), next = key === "Home" ? 0
            : key === "End" ? btns.length - 1 : key === "ArrowDown" ? (i + 1) % btns.length
            : (i <= 0 ? btns.length - 1 : i - 1);
        if (btns.length > 0) { stop(); focus(btns[next]); }
      } return true;
    }
    if (noMod && key === "Backspace") { stop(); if (!event.repeat) close(); return true; }
    if (key === "PageDown" || key === "PageUp")
      { stop(); applyModalScrollKey([grid, card], key); return true; }
    const fBtns = filterToolbar.root.hidden ? [] : [...filterToolbar.root.querySelectorAll<
      HTMLButtonElement>(".journal-postcards-filter")].filter((b) => !b.hidden && !b.disabled),
      fIdx = active instanceof HTMLButtonElement ? fBtns.indexOf(active) : -1;
    if (fBtns.length > 1 && noMod && !event.repeat && (key === "f" || key === "F")) {
      const cur = Math.max(0, fBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true"));
      stop(); fBtns[(cur + (event.shiftKey ? -1 : 1) + fBtns.length) % fBtns.length]?.click();
      return true;
    } else if (fIdx !== -1 && noMod && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
      const t = key === "Home" ? 0 : key === "End" ? fBtns.length - 1
        : (fIdx + (key === "ArrowRight" ? 1 : -1) + fBtns.length) % fBtns.length;
      stop(); focus(fBtns[t]); return true;
    }
    const len = tileButtons.length; if (len === 0) return true;
    const idx = tileButtons.findIndex((btn) => btn === active),
      cols = window.innerWidth <= 900 || window.innerHeight <= 500 ? 2 : 3,
      next = stepGridCardIndex(idx, len, key, cols);
    if (next !== null) { stop(); focus(tileButtons[next]);
      tileButtons[next]?.scrollIntoView?.({ block: "nearest" }); } return true;
  }; return { overlay, treasuresBtn, open, sync, close, clear, isOpen: () => openState, stepTab,
    handleKeydown }; }
import "./journal-postcards.css";
import "./journal-curator-medallions.css";
import { element, setAttribute, setText } from "./dom";
import { applyModalScrollKey, isModalDismissKey, modalDigitIndex } from "./journal-nav";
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
const SVG_NS = "http://www.w3.org/2000/svg";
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

/** Pure inner SVG markup for the hand-inked camera-album header emblem (no SVG text nodes). */
export const HEADER_POSTCARD_ALBUM_MARKUP =
  '<rect x="11.2" y="4.2" width="15.8" height="12.6" rx="2.4" transform="rotate(9 19 10.5)" ' +
  'fill="#fff9e8" stroke="#47321f" stroke-width="1.5"/>' +
  '<rect x="13.4" y="6.3" width="11.2" height="7.4" rx="1.2" transform="rotate(9 19 10)" ' +
  'fill="#b6dfb5" stroke="#47321f" stroke-width="1.15"/>' +
  '<path d="M 4.4 13.6 C 4.4 12.2 5.5 11.2 6.8 11.2 H 9.6 L 11.1 8.8 C 11.5 8.2 12.1 7.9 12.8 ' +
  '7.9 H 16.4 C 17.1 7.9 17.7 8.2 18.1 8.8 L 19.6 11.2 H 22.4 C 23.7 11.2 24.8 12.2 24.8 13.6 ' +
  'V 24.4 C 24.8 25.8 23.7 26.8 22.4 26.8 H 6.8 C 5.5 26.8 4.4 25.8 4.4 24.4 Z" fill="#f5d594" ' +
  'stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<circle cx="14.6" cy="18.9" r="4.6" fill="#9fd8ff" stroke="#47321f" stroke-width="1.6"/>' +
  '<circle cx="13.1" cy="17.3" r="1.25" fill="#fffdf7"/>' +
  '<circle cx="21.1" cy="14.5" r="1.2" fill="#47321f"/>' +
  '<path d="M 27.6 15.8 L 28.4 17.6 L 30.2 18.4 L 28.4 19.2 L 27.6 21 L 26.8 19.2 L 25 18.4 ' +
  'L 26.8 17.6 Z" fill="#ffe478" stroke="#47321f" stroke-width="0.95" stroke-linejoin="round"/>';

/** Pure inner SVG markup for the empty-album camera illustration (no SVG text nodes). */
export const EMPTY_ALBUM_MARKUP =
  '<rect x="6" y="8" width="36" height="28" rx="4.5" fill="#fbf3dc" stroke="#47321f" ' +
  'stroke-width="1.6" stroke-dasharray="3.2 2.4"/>' +
  '<path d="M 12.2 18.2 C 12.2 16.6 13.5 15.4 15.1 15.4 H 18.2 L 19.9 12.7 C 20.4 12 21.1 11.6 ' +
  '21.9 11.6 H 26.1 C 26.9 11.6 27.6 12 28.1 12.7 L 29.8 15.4 H 32.9 C 34.5 15.4 35.8 16.6 35.8 ' +
  '18.2 V 29.2 C 35.8 30.8 34.5 32 32.9 32 H 15.1 C 13.5 32 12.2 30.8 12.2 29.2 Z" ' +
  'fill="#f7dca1" stroke="#47321f" stroke-width="1.7" stroke-linejoin="round"/>' +
  '<circle cx="24" cy="23.8" r="5.1" fill="#a8ddf8" stroke="#47321f" stroke-width="1.65"/>' +
  '<circle cx="22.3" cy="22.1" r="1.4" fill="#fffdf7"/>' +
  '<circle cx="31.4" cy="19.1" r="1.3" fill="#47321f"/>' +
  '<path d="M 38.6 9.8 L 39.6 12.2 L 42 13.2 L 39.6 14.2 L 38.6 16.6 L 37.6 14.2 L 35.2 13.2 ' +
  'L 37.6 12.2 Z" fill="#ffe57a" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>';
function makeSvg(className: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}
function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}
const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;
const shortTileCaption = (caption: string): string =>
  caption.replace(/\s*·\s*Wilds of Cloverhollow$/i, "").trim() || caption.trim();
function imageToPngDataUrl(img: HTMLImageElement, fallback: string): string {
  if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return fallback;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d"); if (ctx === null) return fallback;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const encoded = canvas.toDataURL("image/png");
  return encoded.startsWith("data:image/png;base64,") ? encoded : fallback;
}

export function createJournalPostcardsAlbum(
  options?: JournalPostcardsOptions,
): JournalPostcardsAlbum {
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
    makeSvg("journal-postcards-emblem", "0 0 32 32", HEADER_POSTCARD_ALBUM_MARKUP),
  );
  const closeBtn = makeButton("journal-postcards-close", "Close Postcard Album", "×");
  head.append(closeBtn);
  const frameBar = createPostcardFrameBar(() => options?.onAction?.());
  card.append(frameBar.element);
  const emptyBox = element("div", "journal-postcards-empty", card);
  emptyBox.append(makeSvg("journal-postcards-empty-icon", "0 0 48 48", EMPTY_ALBUM_MARKUP));
  setText(element("p", "journal-postcards-empty-title", emptyBox), "No postcards tucked in yet!");
  element("p", "journal-postcards-empty-note", emptyBox).textContent =
    "Press P (or tap the camera in Options) to frame and snap a Cloverhollow memory.";
  const grid = element("div", "journal-postcards-grid", card);
  setAttribute(grid, "role", "list");
  const lightbox = element("div", "journal-postcards-lightbox", card); lightbox.hidden = true;
  const lbBar = element("div", "journal-lightbox-bar", lightbox);
  const lbBack = makeButton("journal-lightbox-back", "Back to Postcard Album", "← Back to Album");
  const lbNav = element("div", "journal-lightbox-nav");
  const lbPrev = makeButton("journal-lightbox-prev", "Previous postcard", "‹");
  const lbPos = element("span", "journal-lightbox-pos");
  setAttribute(lbPos, "aria-live", "polite"); setAttribute(lbPos, "aria-atomic", "true");
  const lbNext = makeButton("journal-lightbox-next", "Next postcard", "›");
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
  const lbPin = makeButton("journal-postcard-pin-btn", "Pin to room walls", "☆ Pin to Room");
  setAttribute(lbPin, "aria-pressed", "false");
  const lbSave = makeButton("journal-lightbox-save", "Save postcard as PNG", "Save PNG");
  const lbRemove = makeButton("journal-lightbox-remove", "Remove postcard from album", "Remove");
  lbActions.append(lbPin, lbSave, lbRemove);
  const treasuresBtn = makeButton("journal-postcards-btn", "Open Postcard Album", "📷 Photos");
  let openState = false; let entries: SavedPostcard[] = []; let selectedId: string | null = null;
  let lastGridSig = ""; let tileButtons: HTMLButtonElement[] = [];
  let returnFocusEl: HTMLElement | null = null; let statusTimer = 0;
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
    const btn = makeButton("journal-postcard-tile", `View postcard: ${item.caption}`);
    setAttribute(btn, "role", "listitem");
    setAttribute(btn, "data-postcard-id", item.id);
    setAttribute(btn, "data-postcard-tilt", idx % 2 === 0 ? "left" : "right");
    btn.classList.toggle("is-pinned", isPinned);
    const img = document.createElement("img");
    img.className = "journal-postcard-thumb"; img.src = item.dataUrl;
    img.alt = item.caption; img.draggable = false;
    const wrap = element("span", "journal-postcard-thumb-wrap", btn); wrap.append(img);
    if (isPinned) element("span", "journal-postcard-pinned-tag", wrap).textContent = "★ In Room";
    const copy = element("span", "journal-postcard-tile-copy", btn);
    element("span", "journal-postcard-tile-caption", copy).textContent =
      shortTileCaption(item.caption);
    if (item.subcaption.length > 0)
      element("span", "journal-postcard-tile-sub", copy).textContent = item.subcaption;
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
    const activeIdx = selectedId === null ? -1 : entries.findIndex((e) => e.id === selectedId);
    if (selectedId !== null && activeIdx === -1) selectedId = null;
    const inLightbox = selectedId !== null && activeIdx !== -1;
    setAttribute(card, "data-album-mode", inLightbox ? "lightbox" : "grid");
    frameBar.element.hidden = inLightbox;
    if (!inLightbox) frameBar.sync();
    emptyBox.hidden = inLightbox || count > 0; grid.hidden = inLightbox || count === 0;
    lightbox.hidden = !inLightbox;
    if (inLightbox) {
      const cur = entries[activeIdx]; if (cur === undefined) return;
      if (lbImg.src !== cur.dataUrl) lbImg.src = cur.dataUrl;
      lbImg.alt = cur.caption; setText(lbCaption, cur.caption);
      lbSub.hidden = cur.subcaption.length === 0; setText(lbSub, cur.subcaption);
      setText(lbPos, `${activeIdx + 1} / ${count}`);
      lbPrev.disabled = count < 2; lbNext.disabled = count < 2; syncPinBtn(cur.id, pinnedId);
      return;
    }
    const itemsSig = entries.map((e) => `${e.id}:${e.caption}:${e.subcaption}`).join("|");
    const sig = `${pinnedId ?? ""}|${itemsSig}`;
    if (!forceGrid && sig === lastGridSig) return;
    lastGridSig = sig; tileButtons = entries.map((item, idx) => thumb(item, idx, pinnedId));
    grid.replaceChildren(...tileButtons);
  };
  const sync = (): void => { entries = getPostcardAlbum(); renderState(); };
  const backToGrid = (restoreId?: string | null): void => {
    const focusId = restoreId ?? selectedId;
    selectedId = null; clearStatus(); renderState(); options?.onAction?.();
    const target = tileButtons.find((btn) => btn.dataset.postcardId === focusId) ?? card;
    target.focus({ preventScroll: true });
  };
  const jumpLightbox = (target: SavedPostcard | undefined): void => {
    if (target === undefined || selectedId === target.id) return;
    selectedId = target.id; clearStatus(); renderState(); options?.onStep?.();
  };
  const stepLightbox = (delta: -1 | 1): void => {
    if (selectedId === null || entries.length < 2) return;
    const i = entries.findIndex((item) => item.id === selectedId);
    if (i !== -1) jumpLightbox(entries[(i + delta + entries.length) % entries.length]);
  };
  const clear = (): void => {
    returnFocusEl = null; selectedId = null; clearStatus();
    if (!openState && overlay.hidden) return; openState = false; overlay.hidden = true;
  };
  const closeModal = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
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
    void deliverPostcard(img, { preferShare: document.documentElement.dataset.touch === "on" })
      .then((d) => {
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
    openState = true; selectedId = null; clearStatus(); void preloadPortraitMedallions();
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
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key } = event; const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (key !== "Backspace" && isModalDismissKey(event)) { stop(); close(); return true; }
    const frameDelta = (key === "[" || event.code === "BracketLeft") && noMod ? -1
      : (key === "]" || event.code === "BracketRight") && noMod ? 1 : 0;
    if (frameDelta !== 0) { stop(); stepTab(frameDelta); return true; }
    const digitIdx = modalDigitIndex(event, POSTCARD_FRAME_IDS.length);
    const digitFrame = digitIdx === -1 ? undefined : POSTCARD_FRAME_IDS[digitIdx];
    if (digitFrame !== undefined) { stop(); focusFrame(setPostcardFrame(digitFrame)); return true; }
    if (noMod && (key === "t" || key === "T")) {
      stop(); stepPostcardStamp(event.shiftKey ? -1 : 1); options?.onAction?.(); return true;
    }
    const activeEl = document.activeElement;
    if ((key === "Enter" || key === " ") && activeEl instanceof HTMLButtonElement &&
      card.contains(activeEl)) { stop(); activeEl.click(); return true; }
    if (selectedId !== null) {
      if (noMod && key === "Backspace") { stop(); backToGrid(); return true; }
      if (noMod && (key === "p" || key === "P")) { stop(); lbPin.click(); return true; }
      if (noMod && (key === "s" || key === "S")) { stop(); lbSave.click(); return true; }
      if (key === "ArrowLeft") { stop(); stepLightbox(-1); }
      else if (key === "ArrowRight") { stop(); stepLightbox(1); }
      else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
        if (noMod && entries.length > 1 && (key === "Home" || key === "End"))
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
    const len = tileButtons.length;
    if (len === 0) return true;
    const idx = tileButtons.findIndex((btn) => btn === document.activeElement);
    const cols = window.innerWidth <= 900 || window.innerHeight <= 500 ? 2 : 3;
    const next = key === "Home" ? 0 : key === "End" ? len - 1
      : key === "ArrowRight" ? (idx === -1 ? 0 : (idx + 1) % len)
      : key === "ArrowLeft" ? (idx === -1 ? len - 1 : (idx - 1 + len) % len)
      : key === "ArrowDown" ? (idx === -1 ? 0 : (idx + cols) % len)
      : key === "ArrowUp" ? (idx === -1 ? len - 1 : (idx - cols + len) % len) : null;
    if (next !== null) {
      stop(); const target = tileButtons[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
    }
    return true;
  };
  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
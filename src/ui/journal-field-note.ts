import { applyAtlasCrop } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, heartMarkup, icon, keepsakeIcon } from "./icons";
import { createJournalArcadeLedger } from "./journal-arcade";
import { createJournalBadgesShowcase } from "./journal-badges";
import { createBlessingPlaque } from "./journal-blessings";
import { createJournalCastYearbook } from "./journal-cast";
import {
  focusRestoreSelector, inspectableShelfIds, jumpInspectedItem, prizeFieldNoteData,
  resolveFieldNote, stepInspectedItem, type FieldNoteData, type InspectedJournalItem,
  type JournalFieldNotePrize, type JournalFieldNoteSource,
} from "./journal-field-note-data";
import { createJournalChronicle } from "./journal-chronicle";
import { createJournalEncoreCase } from "./journal-encore";
import { createJournalGemsLedger } from "./journal-gems-ledger";
import { createJournalHeartsAlbum } from "./journal-hearts";
import { createJournalJukeboxAlbum } from "./journal-jukebox";
import { createJournalPostcardsAlbum } from "./journal-postcards";
import type { JournalNavDirection } from "./journal-nav";
import {
  activateOverlayButton, scrollOverlayContainer, stepOverlayFocus,
} from "./journal-overlay-nav";
import { createJournalRibbonsShowcase } from "./journal-ribbons";
import { createJournalSkillBook } from "./journal-skill-book";
import { createJournalTreasuresCard, isTreasuresDismissKey } from "./journal-treasures-card";
import { createJournalWeatherAlmanac } from "./journal-weather";
import { createJournalWorldAtlas } from "./journal-world-atlas";
import type { JukeboxTrack } from "../core/music";
import { evaluateMeritRibbonsFromJournal } from "../core/ribbons";
import type { CozyWeatherMode } from "../core/weather";

export {
  fieldNoteBlurb, fishFieldNote, focusRestoreSelector, inspectableShelfIds, jumpInspectedItem,
  keepsakeFieldNote, prizeFieldNote, prizeFieldNoteData, resolveFieldNote, stepInspectedItem,
  stickerFieldNote, treasuresSignature, type FieldNoteData, type InspectedJournalItem,
  type JournalFieldNoteFish, type JournalFieldNotePrize, type JournalFieldNoteSource,
  type JournalFieldNoteSticker, type PrizeFieldNoteMeta,
} from "./journal-field-note-data";

export type JournalFieldOverlays = {
  fieldBackdrop: HTMLDivElement; treasuresBackdrop: HTMLDivElement;
  gemsOverlay: HTMLDivElement; ribbonsOverlay: HTMLDivElement; ribbonsBanner: HTMLButtonElement;
  pinsOverlay: HTMLDivElement; pinsBanner: HTMLButtonElement;
  inspect: (item: InspectedJournalItem, view: JournalFieldNoteSource | null) => void;
  openPrize: (prize: JournalFieldNotePrize, view?: JournalFieldNoteSource | null) => void;
  openTreasures: (view: JournalFieldNoteSource | null) => void;
  openGems: (view: JournalFieldNoteSource | null, returnTarget?: HTMLElement | null) => void;
  openRibbons: (view: JournalFieldNoteSource | null, returnTarget?: HTMLElement | null) => void;
  openPins: (view: JournalFieldNoteSource | null, returnTarget?: HTMLElement | null) => void;
  syncFieldNote: (view: JournalFieldNoteSource) => void;
  syncTreasures: (view: JournalFieldNoteSource) => void;
  syncGems: (view: JournalFieldNoteSource) => void;
  syncRibbons: (view: JournalFieldNoteSource, anchor?: Element) => void;
  syncPins: (view: JournalFieldNoteSource, anchor?: Element) => void;
  syncAll: (view: JournalFieldNoteSource, ribbonsAnchor?: Element) => void;
  stepFieldNote: (delta: -1 | 1) => boolean;
  navigateOverlay: (direction: JournalNavDirection) => boolean;
  activateOverlay: () => boolean; scrollOverlay: (deltaY: number) => boolean;
  closeFieldNote: () => void; closeTreasures: () => void;
  closeGems: () => void; closeRibbons: () => void;
  closePins: () => void; isPinsOpen: () => boolean; closeAll: () => void;
  hasOpen: () => boolean; dismiss: () => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean;
};

function makeOverlayButton(cls: string, label: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", label); btn.textContent = text;
  return btn;
}
function makeFieldRow(keyText: string, valueNode: HTMLElement, pills = false) {
  const row = element("div", pills ? "journal-field-row is-pills" : "journal-field-row");
  const key = element("span", "journal-field-key");
  key.textContent = keyText; row.append(key, valueNode);
  return { row, key };
}
const activeFocusElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null;
const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

export function createJournalFieldOverlays(options?: {
  focusRoot?: HTMLElement; onVisibilityChange?: (open: boolean) => void; onStep?: () => void;
  onWeatherSelect?: (mode: CozyWeatherMode) => void;
  onSelectTrack?: (track: JukeboxTrack) => void; onResetTrack?: () => void;
  onJukeboxFilter?: () => void; onBadgesFilter?: () => void;
  onPostcardPinChange?: (pinned: boolean) => void;
  onToggleBadge?: (id: string) => void; onBuyBadge?: (id: string) => void;
}): JournalFieldOverlays {
  const fieldBackdrop = element("div", "journal-field-backdrop"); fieldBackdrop.hidden = true;
  const fieldCard = element("article", "journal-field-note"); fieldCard.tabIndex = -1;
  fieldCard.setAttribute("role", "dialog"); fieldCard.setAttribute("aria-modal", "true");
  fieldCard.setAttribute("aria-label", "Critter field note");
  const fieldClose = makeOverlayButton("journal-field-close", "Close field note", "×");
  const fieldLeft = element("div", "journal-field-left");
  const fieldSpecimen = element("div", "journal-field-specimen");
  const fieldPortrait = element("div", "journal-field-portrait die-cut");
  fieldPortrait.setAttribute("role", "img");
  const fieldCharm = element("div", "journal-field-charm");
  fieldCharm.setAttribute("role", "img"); fieldCharm.hidden = true;
  fieldSpecimen.append(fieldPortrait, fieldCharm);
  const fieldOldFriend = element("span", "journal-field-old-friend");
  fieldOldFriend.textContent = "★ Old Friend"; fieldOldFriend.hidden = true;
  const fieldPager = element("div", "journal-field-pager"); fieldPager.hidden = true;
  const fieldPrev = makeOverlayButton(
    "journal-field-nav journal-field-prev", "Previous entry", "‹",
  );
  const fieldCounter = element("span", "journal-field-counter");
  fieldCounter.setAttribute("aria-live", "polite");
  fieldCounter.setAttribute("aria-atomic", "true");
  const fieldNext = makeOverlayButton("journal-field-nav journal-field-next", "Next entry", "›");
  fieldPager.append(fieldPrev, fieldCounter, fieldNext);
  fieldLeft.append(fieldSpecimen, fieldOldFriend, fieldPager);
  const fieldBody = element("div", "journal-field-body"),
    fieldName = element("h3", "journal-field-name"),
    fieldSub = element("div", "journal-field-sub"),
    fieldMeta = element("div", "journal-field-meta");
  const fieldLands = element("span", "journal-field-val journal-field-lands");
  const fieldCalms = element("span", "journal-field-val journal-field-calms");
  const fieldFeelings = element("div", "journal-field-feelings"),
    fieldLoves = element("div", "journal-field-loves"),
    fieldBlurb = element("p", "journal-field-blurb");
  const fieldFoundRow = makeFieldRow("Found in", fieldLands),
    fieldDetailRow = makeFieldRow("Calmed", fieldCalms),
    fieldFeelingsRow = makeFieldRow("Feelings", fieldFeelings, true),
    fieldLovesRow = makeFieldRow("Loves", fieldLoves, true);
  fieldMeta.append(fieldFoundRow.row, fieldDetailRow.row, fieldFeelingsRow.row, fieldLovesRow.row);
  const blessingPlaque = createBlessingPlaque();
  fieldBody.append(fieldName, fieldSub, fieldMeta, fieldBlurb, blessingPlaque.root);
  fieldCard.append(fieldClose, fieldLeft, fieldBody); fieldBackdrop.append(fieldCard);

  let fieldSignature = ""; let inspectedItem: InspectedJournalItem | null = null;
  let latestView: JournalFieldNoteSource | null = null;
  let fieldReturnFocusEl: HTMLElement | null = null; let lastNotifiedOpen = false;
  const onVisibilityChange = options?.onVisibilityChange; const onStep = options?.onStep;

  const restoreFieldFocus = (
    item: InspectedJournalItem | null, fallback: HTMLElement | null,
  ): void => {
    const selector = focusRestoreSelector(item);
    const root = options?.focusRoot ?? fieldBackdrop.parentElement;
    if (selector !== null && root !== null) {
      const slot = root.querySelector(selector);
      if (slot instanceof HTMLElement && slot.tabIndex >= 0 && isFocusableTarget(slot)) {
        slot.focus({ preventScroll: true }); return;
      }
    }
    if (isFocusableTarget(fallback)) fallback.focus({ preventScroll: true });
  };

  const clearFieldNote = (): void => {
    fieldReturnFocusEl = null;
    if (inspectedItem === null && fieldBackdrop.hidden) return;
    inspectedItem = null; fieldSignature = "";
    fieldPager.hidden = true; blessingPlaque.hide(); fieldBackdrop.hidden = true;
  };
  const PEER_KEYS = [
    "chronicle", "skills", "arcade", "cast", "atlas", "jukebox",
    "encore", "hearts", "weather", "ribbons", "postcards", "pins",
  ] as const;
  type TreasuresPeer = (typeof PEER_KEYS)[number];
  const returnToTreasures: Record<TreasuresPeer, boolean> = {
    chronicle: false, skills: false, arcade: false, cast: false, atlas: false, weather: false,
    ribbons: false, hearts: false, encore: false, jukebox: false, postcards: false, pins: false,
  };
  const treasures = createJournalTreasuresCard({ onVisibilityChange: () => syncVisibility(),
    onStep: options?.onStep });
  const attachOverlay = (overlay: HTMLElement): void => {
    const host = options?.focusRoot ?? treasures.backdrop.parentElement;
    if (host !== null && overlay.parentElement !== host) host.append(overlay);
  };
  const clearPeers = (keep?: TreasuresPeer | "gems"): void => {
    clearFieldNote();
    if (keep === "gems" || keep === undefined) treasures.clear();
    if (keep !== "gems") gemsLedger.clear();
    for (const key of PEER_KEYS)
      if (keep !== key) { returnToTreasures[key] = false; peerModals[key].clear(); }
  };
  const peerHooks = (key: TreasuresPeer) => ({
    onBeforeOpen: () => clearPeers(key),
    onClose: () => {
      if (returnToTreasures[key] && treasures.isOpen()) treasures.setCovered(false);
      returnToTreasures[key] = false;
    },
    onVisibilityChange: () => syncVisibility(),
  });
  const weatherAlmanac = createJournalWeatherAlmanac({ ...peerHooks("weather"),
    onSelectMode: options?.onWeatherSelect });
  const ribbonsShowcase = createJournalRibbonsShowcase(peerHooks("ribbons"));
  const heartsAlbum = createJournalHeartsAlbum(peerHooks("hearts"));
  const encoreCase = createJournalEncoreCase(peerHooks("encore"));
  const jukeboxAlbum = createJournalJukeboxAlbum({
    ...peerHooks("jukebox"), onSelectTrack: options?.onSelectTrack,
    onResetTrack: options?.onResetTrack, onFilterChange: options?.onJukeboxFilter,
  });
  const postcardsAlbum = createJournalPostcardsAlbum({
    ...peerHooks("postcards"), onAction: options?.onJukeboxFilter,
    onStep: options?.onStep, onPinChange: options?.onPostcardPinChange,
  });
  const badgesShowcase = createJournalBadgesShowcase({
    ...peerHooks("pins"), onToggleBadge: (id) => options?.onToggleBadge?.(id),
    onBuyBadge: (id) => options?.onBuyBadge?.(id), onFilterChange: options?.onBadgesFilter,
  });
  const chronicle = createJournalChronicle({ ...peerHooks("chronicle"),
    onTabChange: options?.onJukeboxFilter });
  const skillBook = createJournalSkillBook({ ...peerHooks("skills"), onStep: options?.onStep });
  const arcade = createJournalArcadeLedger({ ...peerHooks("arcade"), onStep: options?.onStep });
  const cast = createJournalCastYearbook({ ...peerHooks("cast"),
    onStep: options?.onStep, onFilterChange: options?.onJukeboxFilter });
  const worldAtlas = createJournalWorldAtlas({ ...peerHooks("atlas"), onStep: options?.onStep,
    onFilterChange: options?.onJukeboxFilter, onSelectTrack: options?.onSelectTrack });
  const peerModals = {
    chronicle, skills: skillBook, arcade, cast, atlas: worldAtlas, weather: weatherAlmanac,
    ribbons: ribbonsShowcase, hearts: heartsAlbum, encore: encoreCase,
    jukebox: jukeboxAlbum, postcards: postcardsAlbum, pins: badgesShowcase,
  };
  treasures.shelf.append(
    chronicle.treasuresBtn, skillBook.treasuresBtn, cast.treasuresBtn,
    heartsAlbum.treasuresBtn, badgesShowcase.treasuresBtn, ribbonsShowcase.treasuresBtn,
    encoreCase.treasuresBtn, arcade.treasuresBtn, worldAtlas.treasuresBtn,
    jukeboxAlbum.treasuresBtn, postcardsAlbum.treasuresBtn, weatherAlmanac.treasuresBtn,
  );
  const gemsLedger = createJournalGemsLedger({ onBeforeOpen: () => clearPeers("gems"),
    onVisibilityChange: () => syncVisibility() });
  type ChildModal = {
    overlay: HTMLElement; isOpen: () => boolean; close: () => void;
    handleKeydown: (event: KeyboardEvent) => boolean; stepTab?: (delta: -1 | 1) => boolean;
  };
  const childModals: readonly ChildModal[] = [
    chronicle, skillBook, arcade, cast, worldAtlas, badgesShowcase, postcardsAlbum, jukeboxAlbum,
    encoreCase, heartsAlbum, weatherAlmanac, ribbonsShowcase, gemsLedger,
  ];
  const hasOpen = (): boolean =>
    treasures.isOpen() || inspectedItem !== null || childModals.some((modal) => modal.isOpen());
  const isTreasuresCovered = (): boolean =>
    PEER_KEYS.some((key) => returnToTreasures[key] && peerModals[key].isOpen());
  const syncVisibility = (): void => {
    const nowOpen = hasOpen();
    if (nowOpen !== lastNotifiedOpen) { lastNotifiedOpen = nowOpen; onVisibilityChange?.(nowOpen); }
  };
  const syncPager = (view: JournalFieldNoteSource | null): void => {
    if (inspectedItem === null || view === null) { fieldPager.hidden = true; return; }
    const ids = inspectableShelfIds(view, inspectedItem.kind);
    const index = ids.indexOf(inspectedItem.id);
    if (ids.length < 2 || index === -1) { fieldPager.hidden = true; return; }
    fieldPager.hidden = false; setText(fieldCounter, `${index + 1} / ${ids.length}`);
  };
  const closeFieldNote = (): void => {
    const closingItem = inspectedItem; const returnTarget = fieldReturnFocusEl;
    clearFieldNote(); syncVisibility(); restoreFieldFocus(closingItem, returnTarget);
  };
  const closeTreasures = (): void => treasures.close();
  const syncTreasures = (view: JournalFieldNoteSource): void => {
    treasures.setCovered(isTreasuresCovered()); treasures.sync(view);
  };

  const applyFieldNote = (data: FieldNoteData, view: JournalFieldNoteSource | null): void => {
    fieldBackdrop.hidden = false; syncPager(view);
    if (data.signature === fieldSignature) return;
    fieldSignature = data.signature;
    setAttribute(fieldCard, "aria-label", data.ariaLabel);
    setAttribute(fieldCard, "data-field-kind", data.kind);
    fieldSpecimen.classList.toggle("is-rare", data.rare);
    fieldPortrait.hidden = data.portraitHidden; fieldCharm.hidden = data.charmId === null;
    if (data.portraitImage !== null) applyAtlasCrop(fieldPortrait, data.portraitImage);
    if (data.portraitAriaLabel !== null)
      setAttribute(fieldPortrait, "aria-label", data.portraitAriaLabel);
    if (data.charmId !== null) {
      fieldCharm.replaceChildren(keepsakeIcon(data.charmId));
      setAttribute(fieldCharm, "aria-label", data.name);
    }
    setText(fieldName, data.name); setText(fieldSub, data.subtitle);
    fieldOldFriend.hidden = !data.oldFriend;
    setText(fieldFoundRow.key, data.foundKey); setText(fieldLands, data.foundValue);
    setText(fieldDetailRow.key, data.detailKey); setText(fieldCalms, data.detailValue);
    fieldFeelingsRow.row.hidden = data.feelings === null;
    fieldLovesRow.row.hidden = data.favouriteTreats === null;
    if (data.feelings !== null) fieldFeelings.replaceChildren(...data.feelings.map((f) => {
      const pill = element("span", "journal-field-feeling");
      pill.append(icon(feelingMarkup[f.id], "journal-field-feeling-icon"), f.label); return pill;
    }));
    const loves = data.favouriteTreats;
    if (loves !== null) fieldLoves.replaceChildren(...loves.map((t) => {
      const pill = element("span", "journal-field-love-pill");
      pill.append(icon(heartMarkup, "journal-field-heart"), t); return pill;
    }));
    setText(fieldBlurb, data.blurb);
    if (data.blessingId !== null) blessingPlaque.update(data.blessingId);
    else blessingPlaque.hide();
  };

  const syncFieldNote = (view: JournalFieldNoteSource): void => {
    latestView = view;
    if (inspectedItem === null) {
      fieldPager.hidden = true; if (!fieldBackdrop.hidden) fieldBackdrop.hidden = true; return;
    }
    const data = resolveFieldNote(view, inspectedItem);
    if (data === null) { clearFieldNote(); return; }
    applyFieldNote(data, view);
  };
  const stepFieldNote = (delta: -1 | 1): boolean => {
    for (const modal of childModals) if (modal.isOpen()) return modal.stepTab?.(delta) ?? false;
    if (treasures.isOpen()) return treasures.stepShelf(delta);
    if (fieldBackdrop.hidden || inspectedItem === null || latestView === null) return false;
    const stepped = stepInspectedItem(latestView, inspectedItem, delta);
    if (stepped === null) return false;
    inspectedItem = stepped.next; syncFieldNote(latestView); onStep?.(); return true;
  };
  const jumpFieldNote = (edge: "first" | "last"): void => {
    if (fieldBackdrop.hidden || inspectedItem === null || latestView === null) return;
    const jumped = jumpInspectedItem(latestView, inspectedItem, edge);
    if (jumped !== null) { inspectedItem = jumped.next; syncFieldNote(latestView); onStep?.(); }
  };
  const syncRibbons = (view: JournalFieldNoteSource, anchor?: Element): void => {
    const summary = evaluateMeritRibbonsFromJournal(view);
    const hasProgress = (view.stickersOwned ?? 0) > 0 || summary.earned > 0;
    ribbonsShowcase.syncTriggers(summary, view.keepsakes !== undefined && hasProgress, anchor);
  };
  const prepareTreasuresReturn = (
    key: TreasuresPeer, returnTarget: HTMLElement | null | undefined, btn: HTMLButtonElement,
  ): void => {
    const fromTreasures = treasures.isOpen() && returnTarget === btn;
    returnToTreasures[key] = fromTreasures;
    if (fromTreasures) treasures.setCovered(true); else treasures.clear();
  };
  const openRibbons = (view: JournalFieldNoteSource | null, target?: HTMLElement | null): void => {
    const source = view ?? latestView; if (source === null) return;
    prepareTreasuresReturn("ribbons", target, ribbonsShowcase.treasuresBtn);
    ribbonsShowcase.open(evaluateMeritRibbonsFromJournal(source), target);
  };
  const syncPins = (view: JournalFieldNoteSource, anchor?: Element): void =>
    badgesShowcase.syncTriggers(view.badges, anchor);
  const openPins = (view: JournalFieldNoteSource | null, target?: HTMLElement | null): void => {
    const source = view ?? latestView; if (source?.badges === undefined) return;
    attachOverlay(badgesShowcase.overlay);
    prepareTreasuresReturn("pins", target, badgesShowcase.treasuresBtn);
    badgesShowcase.open(source.badges, target);
  };

  fieldPrev.addEventListener("click", () => { stepFieldNote(-1); });
  fieldNext.addEventListener("click", () => { stepFieldNote(1); });
  fieldClose.addEventListener("click", closeFieldNote);
  fieldBackdrop.addEventListener("click", (e) => {
    if (e.target === fieldBackdrop) closeFieldNote();
  });
  for (const [p, open] of [[ribbonsShowcase, openRibbons], [badgesShowcase, openPins]] as const) {
    p.treasuresBtn.addEventListener("click", () => open(latestView, p.treasuresBtn));
    p.banner.addEventListener("click", () => open(latestView, p.banner));
  }
  for (const [key, launch] of [
    ["weather", (b: HTMLButtonElement) => weatherAlmanac.open(b)],
    ["hearts", (b: HTMLButtonElement) => heartsAlbum.open(latestView?.heartToHearts, b)],
    ["encore", (b: HTMLButtonElement) => encoreCase.open(latestView?.encoreSummary, b)],
    ["jukebox", (b: HTMLButtonElement) => jukeboxAlbum.open(latestView, b)],
    ["postcards", (b: HTMLButtonElement) => postcardsAlbum.open(b)],
    ["chronicle", (b: HTMLButtonElement) => chronicle.open(latestView?.chronicle, b)],
    ["skills", (b: HTMLButtonElement) => skillBook.open(latestView?.skillBook, b)],
    ["arcade", (b: HTMLButtonElement) => arcade.open(latestView, b)],
    ["cast", (b: HTMLButtonElement) => cast.open(latestView?.castDirectory, b)],
    ["atlas", (b: HTMLButtonElement) => worldAtlas.open(latestView?.worldAtlas, b)],
  ] as const) {
    const peer = peerModals[key];
    peer.treasuresBtn.addEventListener("click", () => {
      attachOverlay(peer.overlay); returnToTreasures[key] = treasures.isOpen();
      if (treasures.isOpen()) treasures.setCovered(true);
      launch(peer.treasuresBtn);
    });
  }

  const closeAll = (): void => { clearPeers(); lastNotifiedOpen = false; };
  const topOverlay = (): HTMLElement | null =>
    childModals.find((modal) => modal.isOpen())?.overlay ??
    (treasures.isOpen() ? treasures.backdrop : inspectedItem !== null ? fieldBackdrop : null);
  const dismiss = (): boolean => {
    for (const modal of childModals) { if (modal.isOpen()) { modal.close(); return true; } }
    if (treasures.isOpen()) { closeTreasures(); return true; }
    if (inspectedItem !== null) { closeFieldNote(); return true; }
    return false;
  };
  const focusFieldAndSync = (): void => {
    if (!fieldBackdrop.hidden) fieldCard.focus({ preventScroll: true }); syncVisibility();
  };

  return {
    fieldBackdrop, treasuresBackdrop: treasures.backdrop,
    gemsOverlay: gemsLedger.overlay, ribbonsOverlay: ribbonsShowcase.overlay,
    ribbonsBanner: ribbonsShowcase.banner,
    pinsOverlay: badgesShowcase.overlay, pinsBanner: badgesShowcase.banner,
    inspect: (item, view) => {
      if (inspectedItem === null) fieldReturnFocusEl = activeFocusElement();
      inspectedItem = item; if (view !== null) syncFieldNote(view); focusFieldAndSync();
    },
    openPrize: (prize, view) => {
      if (!prize.owned || prize.image === null) return;
      if (inspectedItem === null) fieldReturnFocusEl = activeFocusElement();
      inspectedItem = { kind: "prize", id: prize.id };
      if (view !== undefined && view !== null) syncFieldNote(view);
      else applyFieldNote(prizeFieldNoteData(prize), null); focusFieldAndSync();
    },
    openTreasures: (view) => { treasures.setCovered(isTreasuresCovered()); treasures.open(view); },
    openGems: (view, returnTarget) => { gemsLedger.open(view?.starGems, returnTarget); },
    openRibbons, openPins, syncFieldNote, syncTreasures,
    syncGems: (view) => gemsLedger.sync(view.starGems), syncRibbons, syncPins,
    syncAll: (view, ribbonsAnchor) => {
      syncFieldNote(view); gemsLedger.sync(view.starGems);
      syncRibbons(view, ribbonsAnchor); heartsAlbum.sync(view.heartToHearts);
      encoreCase.sync(view.encoreSummary); jukeboxAlbum.sync(view); postcardsAlbum.sync();
      chronicle.sync(view.chronicle); skillBook.sync(view.skillBook); arcade.sync(view);
      cast.sync(view.castDirectory); worldAtlas.sync(view.worldAtlas);
      syncPins(view, ribbonsShowcase.banner.isConnected ? ribbonsShowcase.banner : ribbonsAnchor);
      syncTreasures(view);
    },
    stepFieldNote,
    navigateOverlay: (dir) => {
      if (inspectedItem !== null && (dir === "left" || dir === "right"))
        return stepFieldNote(dir === "right" ? 1 : -1);
      const root = topOverlay(); return root !== null && stepOverlayFocus(root, dir);
    },
    activateOverlay: () => { const r = topOverlay(); return !!r && activateOverlayButton(r); },
    scrollOverlay: (dy) => { const r = topOverlay(); return !!r && scrollOverlayContainer(r, dy); },
    closeFieldNote, closeTreasures, closeAll, hasOpen, dismiss,
    closeGems: () => gemsLedger.close(), closeRibbons: () => ribbonsShowcase.close(),
    closePins: () => badgesShowcase.close(), isPinsOpen: () => badgesShowcase.isOpen(),
    handleKeydown: (event) => {
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
      if (childModals.some((modal) => modal.handleKeydown(event))) return true;
      if (treasures.handleKeydown(event)) return true;
      if (inspectedItem === null) return false;
      const unmod = !event.ctrlKey && !event.metaKey && !event.altKey;
      const { key, code } = event;
      const delta: -1 | 1 | 0 =
        key === "ArrowLeft" || (unmod && (key === "[" || code === "BracketLeft")) ? -1
        : key === "ArrowRight" || (unmod && (key === "]" || code === "BracketRight")) ? 1 : 0;
      if (isTreasuresDismissKey(event)) {
        event.preventDefault(); event.stopPropagation(); closeFieldNote();
      } else if (key === "Backspace" && unmod) {
        event.preventDefault(); event.stopPropagation(); closeFieldNote();
      } else if (!fieldBackdrop.hidden && delta !== 0) {
        event.preventDefault(); event.stopPropagation(); stepFieldNote(delta);
      } else if (!fieldBackdrop.hidden && unmod && (key === "Home" || key === "End")) {
        event.preventDefault(); event.stopPropagation();
        jumpFieldNote(key === "Home" ? "first" : "last");
      }
      return true;
    },
  };
}

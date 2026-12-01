import { element, setAttribute, setText } from "./dom";
import { createTreasuresBlessingsStrip } from "./journal-blessings";
import { treasuresSignature, type JournalFieldNoteSource } from "./journal-field-note-data";
import {
  createJournalMeterBar, type JournalMeterBar, type JournalMeterTone,
} from "./journal-meter-bar";
import {
  applyModalScrollKey, cycleIndex, isModalActivateKey, isModalDismissKey, modalDigitIndex,
} from "./journal-nav";
import {
  buildTreasuresCatchPill, buildTreasuresKeepsakeCard, createTreasuresMasteryBar,
} from "./journal-treasures-mastery";
import "./journal-treasures-shelf.css";
import { isKeepsakeId } from "../core/blessings";

export type JournalTreasuresCardOptions = { onVisibilityChange?: () => void; onStep?: () => void };

export type JournalTreasuresCard = {
  backdrop: HTMLDivElement; card: HTMLElement; titleWrap: HTMLDivElement; shelf: HTMLElement;
  sync: (view: JournalFieldNoteSource) => void;
  open: (view: JournalFieldNoteSource | null) => void;
  close: () => void; clear: () => void; setCovered: (covered: boolean) => void;
  isOpen: () => boolean; stepShelf: (delta: -1 | 1) => boolean;
  handleKeydown: (event: KeyboardEvent) => boolean; focusCard: () => void;
};

function makeTreasuresSection(
  titleText: string, bodyClass: string, meterTone: JournalMeterTone, meterSubject: string,
): { section: HTMLElement; count: HTMLSpanElement; meter: JournalMeterBar; body: HTMLDivElement } {
  const section = element("section", "journal-treasures-section");
  const head = element("div", "journal-treasures-section-head");
  element("span", "journal-treasures-section-title", head).textContent = titleText;
  const count = element("span", "journal-treasures-count", head);
  const meter = createJournalMeterBar(head, meterTone, meterSubject);
  meter.root.classList.add("is-inline", "is-shelf");
  const body = element("div", bodyClass, section);
  section.prepend(head);
  return { section, count, meter, body };
}

function makeStampPill(label: string, stamped: boolean): HTMLSpanElement {
  const pill = element("span", stamped ? "journal-stamp-pill is-stamped" : "journal-stamp-pill");
  pill.textContent = `${stamped ? "✓" : "○"} ${label}`;
  pill.title = `${label}: ${stamped ? "Stamped!" : "Visit by Star-Line Bus to stamp"}`;
  return pill;
}

const activeFocusElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null;

const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

export const formatTreasuresHubCount = (count: number): string =>
  count <= 0 ? "" : count === 1 ? "1 Album & Guide" : `${count} Albums & Guides`;

export function isTreasuresDismissKey(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">,
): boolean {
  const { key, ctrlKey, metaKey, altKey } = event;
  return isModalDismissKey({ code: "", key, ctrlKey, metaKey, altKey });
}

export function stepTreasuresShelfIndex(
  current: number, count: number, key: "ArrowLeft" | "ArrowRight" | "Home" | "End",
): number {
  if (count <= 0) return -1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return cycleIndex(current, count, key === "ArrowRight" ? 1 : -1);
}

function isLauncherReady(shelf: HTMLElement, btn: HTMLButtonElement): boolean {
  if (btn.hidden || btn.disabled || btn.getAttribute("aria-disabled") === "true") return false;
  for (let p = btn.parentElement; p !== null && p !== shelf; p = p.parentElement) {
    if (p.hidden) return false;
  }
  return true;
}

const shelfLaunchers = (shelf: HTMLElement): HTMLButtonElement[] =>
  [...shelf.querySelectorAll<HTMLButtonElement>("button")].filter((b) => isLauncherReady(shelf, b));

function syncShelfButtonTitles(shelf: HTMLElement): void {
  for (const btn of shelf.querySelectorAll<HTMLButtonElement>("button")) {
    const label = btn.getAttribute("aria-label")?.trim() ?? "";
    if (label !== "" && (btn.title === "" || btn.dataset.shelfTitleSynced === "true")) {
      setAttribute(btn, "title", label); setAttribute(btn, "data-shelf-title-synced", "true");
    }
  }
}

/** Creates the Field Treasures modal card (Collections Hub, stamps, blessings, keepsakes). */
export function createJournalTreasuresCard(
  options?: JournalTreasuresCardOptions,
): JournalTreasuresCard {
  const backdrop = element("div", "journal-treasures-backdrop"); backdrop.hidden = true;
  const card = element("article", "journal-treasures-card"); card.tabIndex = -1;
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Field treasures");

  const closeBtn = element("button", "journal-treasures-close");
  closeBtn.type = "button"; closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", "Close field treasures");
  closeBtn.title = "Close Field Treasures (Esc)";

  const head = element("div", "journal-treasures-head");
  const titleWrap = element("div", "journal-treasures-title-wrap");
  const title = element("h3", "journal-treasures-title"); title.textContent = "FIELD TREASURES";
  const hubCount = element("span", "journal-treasures-hub-count"); hubCount.hidden = true;
  titleWrap.append(title, hubCount); head.append(titleWrap, closeBtn);

  const masteryBar = createTreasuresMasteryBar();
  const shelf = element("nav", "journal-treasures-shelf");
  shelf.setAttribute("role", "toolbar"); shelf.hidden = true;
  shelf.setAttribute("aria-label", "Valley collections and guides");

  const stamps = element("div", "journal-treasures-stamps"); stamps.hidden = true;
  const blessings = createTreasuresBlessingsStrip();
  const keepsakesSec = makeTreasuresSection(
    "CLUBHOUSE KEEPSAKES", "journal-keepsakes-grid", "lavender", "Clubhouse keepsakes unlocked",
  );
  const catchSec = makeTreasuresSection(
    "BUBBLEGUM BAY CATCH BOOK", "journal-catch-row", "sky", "Bubblegum Bay fish caught",
  );
  card.append(
    head, masteryBar.root, shelf, stamps, blessings.root, keepsakesSec.section, catchSec.section,
  );
  backdrop.append(card);

  let openState = false; let covered = false;
  let lastSignature = ""; let returnFocusEl: HTMLElement | null = null;
  const focusCard = (): void => { card.focus({ preventScroll: true }); };

  const clear = (): void => {
    returnFocusEl = null; covered = false;
    if (!openState && backdrop.hidden) return;
    openState = false; backdrop.hidden = true;
  };
  const close = (): void => {
    const returnTarget = returnFocusEl;
    clear(); options?.onVisibilityChange?.();
    if (isFocusableTarget(returnTarget)) returnTarget.focus({ preventScroll: true });
  };
  const setCovered = (nextCovered: boolean): void => {
    covered = nextCovered;
    if (openState) backdrop.hidden = covered;
  };
  const syncShelfMeta = (): void => {
    const count = shelfLaunchers(shelf).length;
    shelf.hidden = count === 0; hubCount.hidden = count === 0;
    if (count > 0) setText(hubCount, formatTreasuresHubCount(count));
    syncShelfButtonTitles(shelf);
  };

  const sync = (view: JournalFieldNoteSource): void => {
    const summary = view.treasures;
    if (!openState || summary === undefined || !summary.hasAny) {
      if (!backdrop.hidden) clear();
      return;
    }
    backdrop.hidden = covered;
    syncShelfMeta();
    masteryBar.sync(view);
    const signature = treasuresSignature(summary);
    if (signature === lastSignature) return;
    lastSignature = signature;

    stamps.hidden = !summary.stamps.started;
    if (summary.stamps.started) {
      const stripLabel = element("span", "journal-stamps-label");
      stripLabel.textContent = "STAR-LINE STAMP CARD";
      const nodes: HTMLElement[] = [
        stripLabel, makeStampPill("Bay Wave Stamp", summary.stamps.bay),
        makeStampPill("Pass Pine Stamp", summary.stamps.pass),
      ];
      if (summary.stamps.complete) {
        const badge = element("span", "journal-stamp-complete");
        badge.textContent = "★ Star-Line Explorer!";
        nodes.push(badge);
      }
      stamps.replaceChildren(...nodes);
    } else stamps.replaceChildren();

    const keepsakesText = `${summary.unlockedKeepsakes}/${summary.totalKeepsakes}`;
    setText(keepsakesSec.count, keepsakesText);
    keepsakesSec.meter.update(summary.unlockedKeepsakes, summary.totalKeepsakes, keepsakesText);
    blessings.update(
      summary.keepsakes.filter((item) => item.unlocked).map((item) => item.id).filter(isKeepsakeId),
    );
    keepsakesSec.body.replaceChildren(...summary.keepsakes.map(buildTreasuresKeepsakeCard));

    const catchText = `${summary.caughtFish}/${summary.totalFish}`;
    setText(catchSec.count, catchText);
    catchSec.meter.update(summary.caughtFish, summary.totalFish, catchText);
    catchSec.body.replaceChildren(...summary.catches.map(buildTreasuresCatchPill));
  };

  const open = (view: JournalFieldNoteSource | null): void => {
    if (view?.treasures?.hasAny !== true) return;
    if (!openState) returnFocusEl = activeFocusElement();
    openState = true;
    sync(view);
    if (!backdrop.hidden) focusCard();
    options?.onVisibilityChange?.();
  };

  const stepShelfFocus = (key: "ArrowLeft" | "ArrowRight" | "Home" | "End"): boolean => {
    const launchers = shelfLaunchers(shelf);
    const active = activeFocusElement();
    const cur = active instanceof HTMLButtonElement ? launchers.indexOf(active) : -1;
    const target = launchers[stepTreasuresShelfIndex(cur, launchers.length, key)];
    if (target === undefined) return false;
    target.focus({ preventScroll: true });
    if (key === "Home") card.scrollTop = 0;
    else target.scrollIntoView?.({ block: "nearest" });
    if (target !== active) options?.onStep?.();
    return true;
  };

  const stepShelf = (delta: -1 | 1): boolean =>
    openState && !covered && stepShelfFocus(delta === 1 ? "ArrowRight" : "ArrowLeft");

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState || covered) return false;
    if ((event.ctrlKey || event.metaKey || event.altKey) && event.key !== "Escape") return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const { key } = event;
    const noMod = !event.ctrlKey && !event.metaKey && !event.altKey;
    const active = activeFocusElement();
    const digitIdx = modalDigitIndex(event, 9);
    if (isTreasuresDismissKey(event)) {
      stop(); close();
    } else if (digitIdx !== -1) {
      const target = shelfLaunchers(shelf)[digitIdx];
      if (target !== undefined && !target.hidden && !target.disabled) {
        stop(); target.click(); return true;
      }
    } else if (
      isModalActivateKey(event) && active instanceof HTMLButtonElement &&
      card.contains(active) && !active.hidden && !active.disabled
    ) {
      stop(); active.click();
    } else if (event.repeat && noMod && (key === "[" || key === "]" ||
      event.code === "BracketLeft" || event.code === "BracketRight")) { stop();
    } else if (key === "ArrowLeft" || (noMod && (key === "[" || event.code === "BracketLeft"))) {
      if (stepShelfFocus("ArrowLeft")) stop();
    } else if (key === "ArrowRight" || (noMod && (key === "]" || event.code === "BracketRight"))) {
      if (stepShelfFocus("ArrowRight")) stop();
    } else if (key === "Home" || key === "End") {
      if (stepShelfFocus(key) || applyModalScrollKey([card], key)) stop();
    } else if (applyModalScrollKey([card], key)) {
      stop();
    }
    return true;
  };

  closeBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (event) => { if (event.target === backdrop) close(); });

  return {
    backdrop, card, titleWrap, shelf, sync, open, close, clear, setCovered,
    isOpen: () => openState, stepShelf, handleKeydown, focusCard,
  };
}

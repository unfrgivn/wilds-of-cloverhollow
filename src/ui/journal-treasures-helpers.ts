import { element, setAttribute } from "./dom";
import {
  createJournalMeterBar,
  type JournalMeterBar,
  type JournalMeterTone,
} from "./journal-meter-bar";
import { cycleIndex, isModalDismissKey } from "./journal-nav";

export type JournalTreasuresCardOptions = {
  onVisibilityChange?: () => void;
  onStep?: () => void;
};

export function makeTreasuresSection(
  titleText: string,
  bodyClass: string,
  meterTone: JournalMeterTone,
  meterSubject: string,
): {
  section: HTMLElement;
  count: HTMLSpanElement;
  meter: JournalMeterBar;
  body: HTMLDivElement;
} {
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

export function makeStampPill(label: string, stamped: boolean): HTMLSpanElement {
  const pill = element(
    "span",
    stamped ? "journal-stamp-pill is-stamped" : "journal-stamp-pill",
  );
  pill.textContent = `${stamped ? "✓" : "○"} ${label}`;
  pill.title = `${label}: ${stamped ? "Stamped!" : "Visit by Star-Line Bus to stamp"}`;
  return pill;
}

export const activeFocusElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null;

export const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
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
  current: number,
  count: number,
  key: "ArrowLeft" | "ArrowRight" | "Home" | "End",
): number {
  if (count <= 0) return -1;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return cycleIndex(current, count, key === "ArrowRight" ? 1 : -1);
}

export function isLauncherReady(shelf: HTMLElement, btn: HTMLButtonElement): boolean {
  if (btn.hidden || btn.disabled || btn.getAttribute("aria-disabled") === "true") return false;
  for (let p = btn.parentElement; p !== null && p !== shelf; p = p.parentElement) {
    if (p.hidden) return false;
  }
  return true;
}

export const shelfLaunchers = (shelf: HTMLElement): HTMLButtonElement[] =>
  [...shelf.querySelectorAll<HTMLButtonElement>("button")].filter((b) =>
    isLauncherReady(shelf, b),
  );

export function syncShelfButtonTitles(shelf: HTMLElement): void {
  for (const btn of shelf.querySelectorAll<HTMLButtonElement>("button")) {
    const label = btn.getAttribute("aria-label")?.trim() ?? "";
    if (label !== "" && (btn.title === "" || btn.dataset.shelfTitleSynced === "true")) {
      setAttribute(btn, "title", label);
      setAttribute(btn, "data-shelf-title-synced", "true");
    }
  }
}

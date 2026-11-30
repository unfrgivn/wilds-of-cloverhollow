import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import { keepsakeIcon } from "./icons";
import {
  createJournalMeterBar, type JournalMeterBar, type JournalMeterTone,
} from "./journal-meter-bar";
import type { JournalKeepsake, KeepsakeId } from "../core/journal";

export type SlotShell = {
  root: HTMLDivElement; media: HTMLDivElement; unknown: HTMLDivElement; name: HTMLDivElement;
};
export type Slot = SlotShell & { imageKey: string };
export type KeepsakeSlot = SlotShell & { iconId: KeepsakeId | null };
export type CountedSection = {
  heading: HTMLHeadingElement; count: HTMLSpanElement; meter: JournalMeterBar;
  complete: HTMLSpanElement; grid: HTMLDivElement;
};
export type ImageShelfItem = {
  id: string; name: string; owned: boolean; image: AtlasImage | null;
};

export function createSlotShell(
  grid: HTMLElement, rootClass: string, mediaClass: string, unknownLabel: string,
  onInspect: () => void,
): SlotShell {
  const root = element("div", rootClass);
  const media = element("div", mediaClass); media.setAttribute("role", "img");
  const unknown = element("div", "journal-unknown"); unknown.textContent = "?";
  unknown.setAttribute("role", "img"); unknown.setAttribute("aria-label", unknownLabel);
  const name = element("div", "journal-name");
  root.append(media, unknown, name);
  root.addEventListener("click", () => onInspect());
  root.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault(); event.stopPropagation(); onInspect();
    }
  });
  grid.append(root);
  return { root, media, unknown, name };
}

export function syncSlotPool<T extends { root: HTMLElement }>(
  pool: T[], count: number, create: (index: number) => T,
): void {
  while (pool.length < count) pool.push(create(pool.length));
  while (pool.length > count) pool.pop()?.root.remove();
}

export function syncInspectableSlot(
  root: HTMLElement, inspectable: boolean, ariaLabel: string, tooltip = ariaLabel,
): void {
  root.classList.toggle("is-inspectable", inspectable);
  if (inspectable) {
    setAttribute(root, "tabindex", "0"); setAttribute(root, "role", "button");
    setAttribute(root, "aria-label", ariaLabel); setAttribute(root, "title", tooltip);
    return;
  }
  for (const attr of ["tabindex", "role", "aria-label", "title"]) {
    if (root.hasAttribute(attr)) root.removeAttribute(attr);
  }
}

export function makeCompleteRibbon(): HTMLSpanElement {
  const badge = element("span", "journal-complete-ribbon"); badge.textContent = "★ Complete!";
  return badge;
}

export function makeCountedSection(
  headingClass: string, gridClass: string, label: string,
  meterTone: JournalMeterTone, meterSubject: string,
): CountedSection {
  const heading = element("h3", headingClass);
  const count = element("span", "journal-section-count"); heading.append(label, count);
  const meter = createJournalMeterBar(heading, meterTone, meterSubject);
  meter.root.classList.add("is-inline", "is-shelf");
  return { heading, count, meter, complete: makeCompleteRibbon(), grid: element("div", gridClass) };
}

export function syncSlotBase(slot: SlotShell, owned: boolean, name: string): void {
  slot.media.hidden = !owned; slot.unknown.hidden = owned; slot.name.hidden = !owned;
  setText(slot.name, owned ? name : ""); setAttribute(slot.root, "data-owned", String(owned));
}

export function syncSlotVisual(
  slot: Slot, owned: boolean, name: string, image: AtlasImage | null,
): void {
  syncSlotBase(slot, owned, name);
  if (image === null) { slot.imageKey = ""; return; }
  setAttribute(slot.media, "aria-label", name);
  const key = `${image.src}#${image.frame.x},${image.frame.y},${image.frame.w},${image.frame.h}`;
  if (slot.imageKey !== key) { applyAtlasCrop(slot.media, image); slot.imageKey = key; }
}

export function syncChild(parent: Element, node: Element, show: boolean): void {
  if (show) { if (!node.isConnected) parent.append(node); }
  else if (node.isConnected) node.remove();
}

export function syncCountedHeader(
  anchor: HTMLElement, section: CountedSection, owned: number, total: number,
): boolean {
  const show = owned > 0;
  syncAttachedAfter(anchor, section.heading, show);
  syncAttachedAfter(section.heading, section.grid, show);
  if (show) {
    const label = `${owned}/${total}`;
    setText(section.count, label); section.meter.update(owned, total, label);
    syncChild(section.heading, section.complete, total > 0 && owned >= total);
  }
  return show;
}

export function syncImageShelf<T extends ImageShelfItem>(
  grid: HTMLElement, pool: Slot[], items: readonly T[],
  config: {
    dataAttr: string; unknownLabel: string; onInspect: (index: number) => void;
    isOwnedVisual: (item: T, image: AtlasImage | null) => boolean;
    isInspectable: (item: T, image: AtlasImage | null) => boolean;
    ariaLabel: (item: T) => string; afterSync?: (slot: Slot, item: T) => void;
  },
): void {
  syncSlotPool(pool, items.length, (index) => ({
    ...createSlotShell(
      grid, "journal-slot", "journal-sticker-image die-cut", config.unknownLabel,
      () => config.onInspect(index),
    ),
    imageKey: "",
  }));
  items.forEach((item, index) => {
    const slot = pool[index];
    if (slot === undefined) return;
    const image = item.owned ? item.image : null;
    setAttribute(slot.root, config.dataAttr, item.id);
    syncSlotVisual(slot, config.isOwnedVisual(item, image), item.name, image);
    syncInspectableSlot(slot.root, config.isInspectable(item, image), config.ariaLabel(item));
    config.afterSync?.(slot, item);
  });
}

export function syncKeepsakeSlot(slot: KeepsakeSlot, item: JournalKeepsake): void {
  syncSlotBase(slot, item.owned, item.name);
  setAttribute(slot.root, "data-keepsake", item.id);
  syncInspectableSlot(slot.root, item.owned, `Inspect ${item.name}`, item.source);
  if (item.owned) {
    setAttribute(slot.media, "aria-label", item.name);
    if (slot.iconId !== item.id) {
      slot.media.replaceChildren(keepsakeIcon(item.id)); slot.iconId = item.id;
    }
    return;
  }
  if (slot.iconId !== null) { slot.media.replaceChildren(); slot.iconId = null; }
}

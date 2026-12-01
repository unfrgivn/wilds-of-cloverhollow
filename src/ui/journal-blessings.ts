import "./journal-blessings.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import { cycleIndex } from "./journal-nav";
import {
  evaluateKeepsakeBlessingsFromIds, KEEPSAKE_BLESSING_IDS, keepsakeBlessingFor,
  type KeepsakeBlessingEntry,
} from "../core/blessings";
import type { KeepsakeId } from "../core/journal";

const svgNamespace = "http://www.w3.org/2000/svg";

export type JournalBlessingPlaque = {
  root: HTMLElement;
  update: (id: KeepsakeId) => void;
  hide: () => void;
};

export type JournalTreasuresBlessingsStrip = {
  root: HTMLDivElement;
  update: (ownedIds: readonly KeepsakeId[]) => void;
};

/** Pure accessible progress label for the Field Treasures Dream Blessings meter. */
export function formatBlessingsProgressLabel(active: number, total: number): string {
  return `Dream Blessings progress: ${active} of ${total} active`;
}

/** Pure inner SVG markup for a hand-inked sparkle star badge (zero `<text>` nodes). */
export function blessingStarMarkup(accent: string): string {
  return (
    `<path d="M 8.2 1.8 C 8.8 5.4 10.6 7.2 14.2 7.8 C 10.6 8.4 8.8 10.2 8.2 13.8 ` +
    `C 7.6 10.2 5.8 8.4 2.2 7.8 C 5.8 7.2 7.6 5.4 8.2 1.8 Z" ` +
    `fill="${accent}" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>` +
    `<circle cx="14.2" cy="13.8" r="1.45" fill="${accent}" stroke="#47321f" stroke-width="1"/>`
  );
}

/** Builds a hand-inked sparkle star SVG emblem tinted by a Keepsake Dream Blessing accent. */
export function createBlessingStarIcon(accent: string): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", "journal-blessing-star");
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = blessingStarMarkup(accent);
  return svg;
}

/** Creates the warm cream-and-gold Dream Blessing Plaque for Keepsake Field Note Cards. */
export function createBlessingPlaque(): JournalBlessingPlaque {
  const root = element("section", "journal-blessing-plaque");
  root.hidden = true;
  const eyebrowRow = element("div", "journal-blessing-eyebrow-row");
  const starSlot = element("span", "journal-blessing-star-slot");
  const eyebrow = element("span", "journal-blessing-eyebrow");
  eyebrowRow.append(starSlot, eyebrow);
  const mainRow = element("div", "journal-blessing-main");
  const title = element("span", "journal-blessing-title");
  const effect = element("span", "journal-blessing-effect");
  mainRow.append(title, effect);
  const summary = element("p", "journal-blessing-summary");
  root.append(eyebrowRow, mainRow, summary);

  return {
    root,
    update: (id) => {
      const blessing = keepsakeBlessingFor(id);
      root.hidden = false;
      setAttribute(root, "data-blessing", blessing.id);
      setAttribute(root, "data-category", blessing.category);
      setStyle(root, "border-left-color", blessing.accent);
      starSlot.replaceChildren(createBlessingStarIcon(blessing.accent));
      setText(eyebrow, `DREAM BLESSING · ${blessing.category.toUpperCase()}`);
      setText(title, blessing.title);
      setText(effect, blessing.effectNote);
      setText(summary, blessing.summary);
    },
    hide: () => { root.hidden = true; },
  };
}

/** Creates the compact Dream Blessings summary strip for the Journal Field Treasures Card. */
export function createTreasuresBlessingsStrip(): JournalTreasuresBlessingsStrip {
  const totalCount = KEEPSAKE_BLESSING_IDS.length;
  const root = element("div", "journal-treasures-blessings");
  const head = element("div", "journal-treasures-blessings-head");
  const label = element("span", "journal-treasures-blessings-label");
  const meter = element("div", "journal-blessings-meter");
  const initialLabel = formatBlessingsProgressLabel(0, totalCount);
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", String(totalCount));
  meter.setAttribute("aria-valuenow", "0");
  meter.setAttribute("aria-valuetext", `0/${totalCount} (0%)`);
  meter.setAttribute("aria-label", initialLabel);
  meter.setAttribute("title", initialLabel);
  const meterFill = element("div", "journal-blessings-meter-fill");
  meter.append(meterFill);
  head.append(label, meter);

  const chips = element("div", "journal-treasures-blessings-chips");
  chips.hidden = true;

  const inspector = element("div", "journal-blessing-inspector");
  inspector.setAttribute("role", "status");
  inspector.setAttribute("aria-live", "polite");
  inspector.setAttribute("aria-atomic", "true");
  inspector.hidden = true;
  const inspectorHead = element("div", "journal-blessing-inspector-head");
  const inspectorStar = element("span", "journal-blessing-inspector-star");
  const inspectorCat = element("span", "journal-blessing-inspector-cat");
  const inspectorTitle = element("span", "journal-blessing-inspector-title");
  const inspectorEffect = element("span", "journal-blessing-inspector-effect");
  inspectorHead.append(inspectorStar, inspectorCat, inspectorTitle, inspectorEffect);
  const inspectorSummary = element("p", "journal-blessing-inspector-summary");
  inspector.append(inspectorHead, inspectorSummary);
  root.append(head, chips, inspector);

  let selectedId: KeepsakeId | null = null;
  let lastOwnedKey: string | null = null;
  let activeEntries: readonly KeepsakeBlessingEntry[] = [];
  const chipButtons = new Map<KeepsakeId, HTMLButtonElement>();

  const syncInspector = (): void => {
    for (const [id, btn] of chipButtons) {
      setAttribute(btn, "aria-pressed", String(selectedId === id));
    }
    const chosen =
      selectedId === null ? undefined : activeEntries.find((entry) => entry.id === selectedId);
    if (chosen === undefined) { selectedId = null; inspector.hidden = true; return; }
    inspector.hidden = false;
    setAttribute(inspector, "data-blessing", chosen.id);
    setAttribute(inspector, "data-category", chosen.category);
    setStyle(inspector, "border-left-color", chosen.accent);
    inspectorStar.replaceChildren(createBlessingStarIcon(chosen.accent));
    setText(inspectorCat, chosen.category.toUpperCase());
    setText(inspectorTitle, chosen.title);
    setText(inspectorEffect, chosen.effectNote);
    setText(inspectorSummary, chosen.summary);
  };

  chips.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const k = event.key;
    const moveTo = (target: HTMLButtonElement | undefined): void => {
      if (target === undefined) return;
      event.preventDefault(); event.stopPropagation();
      target.focus({ preventScroll: true }); target.scrollIntoView?.({ block: "nearest" });
    };
    if (k === "ArrowUp") {
      const shelfBtns = root.closest(".journal-treasures-card")
        ?.querySelectorAll<HTMLButtonElement>(".journal-treasures-shelf button");
      const ready = shelfBtns === undefined ? [] : [...shelfBtns].filter((b) =>
        !b.hidden && !b.disabled && b.getAttribute("aria-disabled") !== "true" &&
        b.closest("[hidden]") === null);
      moveTo(ready[ready.length - 1]); return;
    }
    if (k !== "ArrowLeft" && k !== "ArrowRight" && k !== "Home" && k !== "End") return;
    const list = [...chipButtons.values()].filter((btn) => !btn.hidden && !btn.disabled);
    if (list.length === 0) return;
    const active = event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>(".journal-blessing-chip") : null;
    const idx = active === null ? -1 : list.indexOf(active);
    moveTo(k === "Home" ? list[0] : k === "End" ? list[list.length - 1]
      : list[cycleIndex(idx, list.length, k === "ArrowRight" ? 1 : -1)]);
  });

  return {
    root,
    update: (ownedIds) => {
      const summary = evaluateKeepsakeBlessingsFromIds(ownedIds);
      const activeBlessings = summary.blessings.filter((entry) => entry.active);
      const ownedKey = activeBlessings.map((entry) => entry.id).join(",");
      root.classList.toggle("is-complete", summary.complete);
      setAttribute(root, "data-complete", String(summary.complete));
      setAttribute(root, "data-active", String(summary.active));
      setText(
        label,
        summary.complete
          ? `★ ${summary.active}/${summary.total} All Dream Blessings Active!`
          : `✦ Dream Blessings · ${summary.active}/${summary.total} Active`,
      );
      const pct = summary.total > 0 ? Math.round((summary.active / summary.total) * 100) : 0;
      meter.classList.toggle("is-complete", summary.complete);
      setAttribute(meter, "aria-valuemax", String(summary.total));
      setAttribute(meter, "aria-valuenow", String(summary.active));
      setAttribute(meter, "aria-valuetext", `${summary.active}/${summary.total} (${pct}%)`);
      const progressLabel = formatBlessingsProgressLabel(summary.active, summary.total);
      setAttribute(meter, "aria-label", progressLabel);
      setAttribute(meter, "title", progressLabel);
      setStyle(meterFill, "width", `${pct}%`);

      activeEntries = activeBlessings;
      if (selectedId !== null && !activeBlessings.some((e) => e.id === selectedId))
        selectedId = null;
      if (ownedKey !== lastOwnedKey) {
        lastOwnedKey = ownedKey;
        chips.hidden = activeBlessings.length === 0;
        chipButtons.clear();
        chips.replaceChildren(
          ...activeBlessings.map((blessing) => {
            const chip = element("button", "journal-blessing-chip");
            chip.type = "button";
            setAttribute(chip, "data-blessing", blessing.id);
            setAttribute(chip, "aria-pressed", String(selectedId === blessing.id));
            setAttribute(chip, "aria-label", `Inspect ${blessing.title}: ${blessing.effectNote}`);
            chip.title = `${blessing.title} — ${blessing.effectNote}`;
            setStyle(chip, "--blessing-accent", blessing.accent);
            const dot = element("span", "journal-blessing-dot");
            dot.setAttribute("aria-hidden", "true");
            chip.append(dot, blessing.title);
            chip.addEventListener("click", () => {
              selectedId = selectedId === blessing.id ? null : blessing.id;
              syncInspector();
              if (!inspector.hidden) inspector.scrollIntoView?.({ block: "nearest" });
            });
            chipButtons.set(blessing.id, chip);
            return chip;
          }),
        );
      }
      syncInspector();
    },
  };
}

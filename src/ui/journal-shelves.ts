import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import type { JournalFieldNoteFish, JournalFieldNoteSticker } from "./journal-field-note";
import { createJournalMeterBar } from "./journal-meter-bar";
import {
  createSlotShell, makeCompleteRibbon, makeCountedSection, syncChild, syncCountedHeader,
  syncImageShelf, syncKeepsakeSlot, syncSlotPool, type KeepsakeSlot, type Slot,
} from "./journal-shelves-slots";
import { formatArcadeRecordPills, type MinigameRecords } from "../platform/minigame-records";
import type { JournalKeepsake } from "../core/journal";

export type JournalShelfSticker = JournalFieldNoteSticker & { bestiaryClue?: boolean };
export type JournalShelvesView = {
  tickets: number; stickers: JournalShelfSticker[]; prizes: JournalFieldNoteSticker[];
  arcadeRecords?: MinigameRecords; fish?: JournalFieldNoteFish[]; keepsakes?: JournalKeepsake[];
};
export type JournalShelvesCallbacks = {
  ticketsPill: { root: HTMLElement; count: HTMLSpanElement };
  onInspectSticker: (id: string) => void; onInspectPrize: (prize: JournalFieldNoteSticker) => void;
  onInspectFish: (id: string) => void; onInspectKeepsake: (id: string) => void;
  onInspectUnknownSticker?: (id: string) => void;
};
export type JournalShelvesResult = {
  lastAnchor: HTMLElement;
  fishOwned: number; fishTotal: number; keepsakesOwned: number; keepsakesTotal: number;
};
export type JournalShelvesControl = {
  root: HTMLElement; render: (view: JournalShelvesView) => JournalShelvesResult;
};

/** Builds and syncs Journal collection shelves (Stickers, Prizes, Fish, Keepsakes). */
export function createJournalShelves(callbacks: JournalShelvesCallbacks): JournalShelvesControl {
  const root = element("section", "journal-page journal-stickers-page");
  const stickersHeading = element("h2", "journal-heading");
  const stickersCount = element("span", "journal-section-count");
  stickersHeading.append("STICKERS", stickersCount);
  const stickersMeter = createJournalMeterBar(
    stickersHeading, "emerald", "Cloverhollow stickers collected",
  );
  stickersMeter.root.classList.add("is-inline", "is-shelf");
  const stickersComplete = makeCompleteRibbon();
  const grid = element("div", "journal-stickers");
  const prizesHeading = element("h3", "journal-prizes-heading");
  const prizesCount = element("span", "journal-section-count");
  prizesHeading.append("PRIZES", callbacks.ticketsPill.root, prizesCount);
  const prizesMeter = createJournalMeterBar(prizesHeading, "rose", "Arcade prizes won");
  prizesMeter.root.classList.add("is-inline", "is-shelf");
  const prizesComplete = makeCompleteRibbon();
  const prizesGrid = element("div", "journal-stickers journal-prizes");
  const recordsStrip = element("div", "journal-records-strip");
  recordsStrip.setAttribute("role", "region");
  recordsStrip.setAttribute("aria-label", "Arcade and fishing records");
  const fishSection = makeCountedSection(
    "journal-prizes-heading journal-fish-heading", "journal-stickers journal-fish", "FISH",
    "sky", "Bubblegum Bay fish caught",
  );
  const keepsakesSection = makeCountedSection(
    "journal-prizes-heading journal-keepsakes-heading", "journal-stickers journal-keepsakes",
    "KEEPSAKES", "lavender", "Cloverhollow keepsakes found",
  );
  root.append(stickersHeading, grid, prizesHeading, prizesGrid);

  let latestView: JournalShelvesView | null = null;
  let recordsSignature = "";
  const slots: Slot[] = []; const prizeSlots: Slot[] = [];
  const fishSlots: Slot[] = []; const keepsakeSlots: KeepsakeSlot[] = [];

  return {
    root,
    render: (view) => {
      latestView = view;
      setText(callbacks.ticketsPill.count, String(view.tickets));
      syncImageShelf(grid, slots, view.stickers, {
        dataAttr: "data-sticker", unknownLabel: "A sticker still to find",
        onInspect: (i) => {
          const cur = latestView?.stickers[i];
          if (cur?.owned && cur.fieldNote != null) callbacks.onInspectSticker(cur.id);
          else if (cur !== undefined && !cur.owned && cur.bestiaryClue === true) {
            callbacks.onInspectUnknownSticker?.(cur.id);
          }
        },
        isOwnedVisual: (_item, image) => image !== null,
        isInspectable: (item, image) =>
          (image !== null && item.fieldNote != null) || (!item.owned && item.bestiaryClue === true),
        ariaLabel: (item) =>
          item.owned ? `Inspect ${item.name}` : "Inspect mystery critter hint",
      });
      const stickersOwned = view.stickers.filter((s) => s.owned).length;
      const stickersLabel = `${stickersOwned}/${view.stickers.length}`;
      setText(stickersCount, stickersLabel);
      stickersMeter.update(stickersOwned, view.stickers.length, stickersLabel);
      const allStickers = view.stickers.length > 0 && stickersOwned >= view.stickers.length;
      stickersHeading.classList.toggle("is-complete", allStickers);
      syncChild(stickersHeading, stickersComplete, allStickers);
      syncImageShelf(prizesGrid, prizeSlots, view.prizes, {
        dataAttr: "data-prize", unknownLabel: "A prize still to win",
        onInspect: (i) => {
          const cur = latestView?.prizes[i];
          if (cur?.owned && cur.image !== null) callbacks.onInspectPrize(cur);
        },
        isOwnedVisual: (_item, image) => image !== null,
        isInspectable: (_item, image) => image !== null,
        ariaLabel: (item) => `Inspect ${item.name} prize note`,
      });
      const prizesOwned = view.prizes.filter((p) => p.owned).length;
      const prizesLabel = `${prizesOwned}/${view.prizes.length}`;
      setText(prizesCount, prizesLabel);
      prizesMeter.update(prizesOwned, view.prizes.length, prizesLabel);
      const allPrizes = view.prizes.length > 0 && prizesOwned >= view.prizes.length;
      syncChild(prizesHeading, prizesComplete, allPrizes);
      const pills = view.arcadeRecords ? formatArcadeRecordPills(view.arcadeRecords) : [];
      const showRecords = pills.length > 0;
      syncAttachedAfter(prizesGrid, recordsStrip, showRecords);
      if (showRecords) {
        const nextSig = pills.map((item) => `${item.id}:${item.value}`).join("|");
        if (nextSig !== recordsSignature) {
          recordsSignature = nextSig;
          recordsStrip.replaceChildren(
            Object.assign(element("span", "journal-records-label"), { textContent: "BESTS" }),
            ...pills.map((item) => {
              const pill = element("span", "journal-record-pill");
              setAttribute(pill, "data-record", item.id);
              pill.textContent = `★ ${item.label} · ${item.value}`;
              return pill;
            }),
          );
        }
      } else if (recordsSignature !== "") { recordsSignature = ""; recordsStrip.replaceChildren(); }
      const fishAnchor = showRecords ? recordsStrip : prizesGrid;
      const fishList = view.fish ?? [];
      const fishOwned = fishList.filter((item) => item.owned).length;
      const showFish = syncCountedHeader(fishAnchor, fishSection, fishOwned, fishList.length);
      if (showFish) {
        syncImageShelf(fishSection.grid, fishSlots, fishList, {
          dataAttr: "data-fish", unknownLabel: "A fish still to catch",
          onInspect: (i) => {
            const cur = latestView?.fish?.[i];
            if (cur?.owned) callbacks.onInspectFish(cur.id);
          },
          isOwnedVisual: (item) => item.owned, isInspectable: (item) => item.owned,
          ariaLabel: (item) => `Inspect ${item.name}`,
          afterSync: (slot, item) => slot.root.classList.toggle("is-rare", item.owned && item.rare),
        });
      }
      const keepsakesList = view.keepsakes ?? [];
      const keepsakesOwned = keepsakesList.filter((item) => item.owned).length;
      const keepsakesAnchor = showFish ? fishSection.grid : fishAnchor;
      const showKeepsakes = syncCountedHeader(
        keepsakesAnchor, keepsakesSection, keepsakesOwned, keepsakesList.length,
      );
      if (showKeepsakes) {
        syncSlotPool(keepsakeSlots, keepsakesList.length, (i) => ({
          ...createSlotShell(
            keepsakesSection.grid, "journal-slot journal-keepsake-slot", "journal-keepsake-charm",
            "A keepsake still to find", () => {
              const cur = latestView?.keepsakes?.[i];
              if (cur?.owned) callbacks.onInspectKeepsake(cur.id);
            },
          ),
          iconId: null,
        }));
        keepsakesList.forEach((item, i) => {
          if (keepsakeSlots[i] !== undefined) syncKeepsakeSlot(keepsakeSlots[i], item);
        });
      }
      return {
        lastAnchor: showKeepsakes ? keepsakesSection.grid : keepsakesAnchor,
        fishOwned, fishTotal: fishList.length, keepsakesOwned, keepsakesTotal: keepsakesList.length,
      };
    },
  };
}

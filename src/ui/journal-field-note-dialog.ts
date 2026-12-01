import type { FeelingId } from "../core/types";
import { applyAtlasCrop } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, heartMarkup, icon, keepsakeIcon } from "./icons";
import { createBlessingPlaque } from "./journal-blessings";
import { createFieldNoteExtraPlaque } from "./journal-field-note-extra";
import {
  focusRestoreSelector, inspectableShelfIds,
  type FieldNoteData, type InspectedJournalItem, type JournalFieldNoteSource,
} from "./journal-field-note-data";

export const FIELD_NOTE_FEELING_COUNTERS: Readonly<Record<FeelingId, string>> = {
  zoomy: "Play",
  curious: "Cast",
  bored: "Juggle",
  grumpy: "Soothe",
  hungry: "Snack",
};

/** Formats a desktop hover tooltip pairing a critter feeling with its tactical battle counter. */
export function formatFieldNoteFeelingTooltip(label: string, id: FeelingId): string {
  return `${label} feeling — counter with ${FIELD_NOTE_FEELING_COUNTERS[id]} in battle!`;
}

export function makeOverlayButton(cls: string, label: string, text: string): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", label); btn.textContent = text;
  return btn;
}

export function makeFieldRow(
  keyText: string, valueNode: HTMLElement, pills = false,
): { row: HTMLDivElement; key: HTMLSpanElement } {
  const row = element("div", pills ? "journal-field-row is-pills" : "journal-field-row");
  const key = element("span", "journal-field-key");
  key.textContent = keyText; row.append(key, valueNode);
  return { row, key };
}

export const activeFocusElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null;

const isFocusableTarget = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

export type FieldNoteDialogCallbacks = {
  onPrev: () => void; onNext: () => void; onClose: () => void;
};

export type FieldNoteDialog = {
  backdrop: HTMLDivElement;
  card: HTMLElement;
  applyData: (
    data: FieldNoteData, view: JournalFieldNoteSource | null, item: InspectedJournalItem | null,
  ) => void;
  hidePager: () => void;
  hide: () => void;
  focusCard: () => void;
  restoreFocus: (
    item: InspectedJournalItem | null, fallback: HTMLElement | null, focusRoot?: HTMLElement,
  ) => void;
};

/** Builds and syncs the storybook Field Note inspection modal card & pager controls. */
export function createFieldNoteDialog(callbacks: FieldNoteDialogCallbacks): FieldNoteDialog {
  const backdrop = element("div", "journal-field-backdrop"); backdrop.hidden = true;
  const card = element("article", "journal-field-note"); card.tabIndex = -1;
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-label", "Critter field note");

  const closeBtn = makeOverlayButton("journal-field-close", "Close field note", "×");
  closeBtn.title = "Close field note (Esc)";
  const left = element("div", "journal-field-left");
  const specimen = element("div", "journal-field-specimen");
  const portrait = element("div", "journal-field-portrait die-cut");
  const charm = element("div", "journal-field-charm");
  portrait.setAttribute("role", "img"); charm.setAttribute("role", "img");
  charm.hidden = true; specimen.append(portrait, charm);

  const oldFriend = element("span", "journal-field-old-friend");
  oldFriend.textContent = "★ Old Friend"; oldFriend.hidden = true;
  oldFriend.title = "Old Friend — calmed 3+ times! Extra warm bond in Cloverhollow.";

  const pager = element("div", "journal-field-pager"); pager.hidden = true;
  const prevBtn = makeOverlayButton("journal-field-nav journal-field-prev", "Previous entry", "‹");
  prevBtn.title = "Previous entry (← / [)";
  const counter = element("span", "journal-field-counter");
  counter.setAttribute("aria-live", "polite"); counter.setAttribute("aria-atomic", "true");
  const nextBtn = makeOverlayButton("journal-field-nav journal-field-next", "Next entry", "›");
  nextBtn.title = "Next entry (→ / ])";
  pager.append(prevBtn, counter, nextBtn);
  left.append(specimen, oldFriend, pager);

  const body = element("div", "journal-field-body"),
    nameEl = element("h3", "journal-field-name"), subEl = element("div", "journal-field-sub"),
    meta = element("div", "journal-field-meta"),
    lands = element("span", "journal-field-val journal-field-lands"),
    calms = element("span", "journal-field-val journal-field-calms"),
    feelings = element("div", "journal-field-feelings"),
    loves = element("div", "journal-field-loves"),
    blurb = element("p", "journal-field-blurb");
  const foundRow = makeFieldRow("Found in", lands), detailRow = makeFieldRow("Calmed", calms),
    feelingsRow = makeFieldRow("Feelings", feelings, true),
    lovesRow = makeFieldRow("Loves", loves, true);
  meta.append(foundRow.row, detailRow.row, feelingsRow.row, lovesRow.row);

  const blessingPlaque = createBlessingPlaque();
  const extraPlaque = createFieldNoteExtraPlaque();
  body.append(nameEl, subEl, meta, blurb, blessingPlaque.root, extraPlaque.root);
  card.append(closeBtn, left, body); backdrop.append(card);

  prevBtn.addEventListener("click", callbacks.onPrev);
  nextBtn.addEventListener("click", callbacks.onNext);
  closeBtn.addEventListener("click", callbacks.onClose);
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) callbacks.onClose();
  });

  let signature = "";
  const syncPager = (
    view: JournalFieldNoteSource | null, item: InspectedJournalItem | null,
  ): void => {
    if (item === null || view === null) { pager.hidden = true; return; }
    const ids = inspectableShelfIds(view, item.kind);
    const index = ids.indexOf(item.id);
    if (ids.length < 2 || index === -1) { pager.hidden = true; return; }
    pager.hidden = false; setText(counter, `${index + 1} / ${ids.length}`);
  };

  return {
    backdrop, card,
    applyData: (data, view, item) => {
      backdrop.hidden = false; syncPager(view, item);
      if (data.blessingId !== null) extraPlaque.hide();
      else extraPlaque.update(item, view);
      if (data.signature === signature) return;
      signature = data.signature;
      setAttribute(card, "aria-label", data.ariaLabel);
      setAttribute(card, "data-field-kind", data.kind);
      specimen.classList.toggle("is-rare", data.rare);
      if (data.rare) setAttribute(specimen, "title", "Rare Bubblegum Bay catch!");
      else if (specimen.hasAttribute("title")) specimen.removeAttribute("title");
      portrait.hidden = data.portraitHidden; charm.hidden = data.charmId === null;
      if (data.portraitImage !== null) applyAtlasCrop(portrait, data.portraitImage);
      if (data.portraitAriaLabel !== null) {
        setAttribute(portrait, "aria-label", data.portraitAriaLabel);
      }
      if (data.charmId !== null) {
        charm.replaceChildren(keepsakeIcon(data.charmId));
        setAttribute(charm, "aria-label", data.name);
      }
      setText(nameEl, data.name); setText(subEl, data.subtitle);
      oldFriend.hidden = !data.oldFriend;
      setText(foundRow.key, data.foundKey); setText(lands, data.foundValue);
      setText(detailRow.key, data.detailKey); setText(calms, data.detailValue);
      feelingsRow.row.hidden = data.feelings === null;
      lovesRow.row.hidden = data.favouriteTreats === null;
      if (data.feelings !== null) feelings.replaceChildren(...data.feelings.map((f) => {
        const pill = element("span", "journal-field-feeling");
        const counterTag = element("span", "journal-field-feeling-counter");
        counterTag.textContent = `→ ${FIELD_NOTE_FEELING_COUNTERS[f.id]}`;
        pill.title = formatFieldNoteFeelingTooltip(f.label, f.id);
        setAttribute(pill, "data-feeling", f.id);
        pill.append(icon(feelingMarkup[f.id], "journal-field-feeling-icon"), f.label, counterTag);
        return pill;
      }));
      if (data.favouriteTreats !== null) loves.replaceChildren(...data.favouriteTreats.map((t) => {
        const pill = element("span", "journal-field-love-pill");
        pill.title = `Favorite treat: share ${t} in battle for huge calm & rainbow hearts!`;
        pill.append(icon(heartMarkup, "journal-field-heart"), t); return pill;
      }));
      setText(blurb, data.blurb);
      if (data.blessingId !== null) blessingPlaque.update(data.blessingId);
      else blessingPlaque.hide();
    },
    hidePager: () => { pager.hidden = true; },
    hide: () => {
      signature = ""; pager.hidden = true; blessingPlaque.hide(); extraPlaque.hide();
      backdrop.hidden = true;
    },
    focusCard: () => { if (!backdrop.hidden) card.focus({ preventScroll: true }); },
    restoreFocus: (item, fallback, focusRoot) => {
      const s = focusRestoreSelector(item), root = focusRoot ?? backdrop.parentElement;
      if (s !== null && root !== null) {
        const slot = root.querySelector(s);
        if (slot instanceof HTMLElement && slot.tabIndex >= 0 && isFocusableTarget(slot)) {
          slot.focus({ preventScroll: true }); return;
        }
      }
      if (isFocusableTarget(fallback)) fallback.focus({ preventScroll: true });
    },
  };
}

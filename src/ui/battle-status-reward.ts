import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText } from "./dom";
import { icon } from "./icons";
import type { BattleStatusId } from "../core";

export type RewardStickerView = {
  visible: boolean;
  title: string;
  name: string;
  // Null outside a battle: the card keeps its last image while hidden.
  image: AtlasImage | null;
};

export type BattleStatusPillView = {
  id: BattleStatusId;
  label: string;
  target: "critter" | "party";
  turns: number;
  accent: string;
  description: string;
};

/** Bespoke zero-`<text>` inline SVG icons for the 5 cozy battle statuses (`0 0 20 20`). */
export const statusIconMarkup: Readonly<Record<BattleStatusId, string>> = {
  sleepy:
    '<path d="M12.6 3.2 A6.8 6.8 0 1 0 16.8 14.4 A5.2 5.2 0 1 1 12.6 3.2 Z" ' +
    'fill="#c8aef4" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<circle cx="14.6" cy="6.2" r="1.3" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>' +
    '<circle cx="16.8" cy="9.4" r="0.9" fill="#f6cf4f"/>',
  tangled:
    '<ellipse cx="10.2" cy="7.2" rx="6.2" ry="3.4" transform="rotate(-14 10.2 7.2)" ' +
    'fill="none" stroke="#47321f" stroke-width="1.6"/>' +
    '<ellipse cx="10" cy="12.2" rx="5.6" ry="3.1" transform="rotate(14 10 12.2)" ' +
    'fill="none" stroke="#e46e5a" stroke-width="1.6"/>' +
    '<path d="M6.4 15.8 C9 17.6 14 17.2 16.4 15.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="10" cy="9.8" r="1.8" fill="#f6cf4f" stroke="#47321f" stroke-width="1.1"/>',
  bubbled:
    '<circle cx="9.6" cy="10.6" r="6.8" fill="#bfeafb" stroke="#47321f" stroke-width="1.4"/>' +
    '<path d="M6.2 8.2 A4.2 4.2 0 0 1 10.4 5.8" fill="none" stroke="#fffdf7" ' +
    'stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="15.8" cy="5.2" r="2.2" fill="#e5f7ff" stroke="#47321f" stroke-width="1.1"/>',
  giddy:
    '<path d="M10 16.8 C4.8 13.2 3.2 10.6 4 7.8 C4.8 5 7.8 4.6 10 7.2 ' +
    'C12.2 4.6 15.2 5 16 7.8 C16.8 10.6 15.2 13.2 10 16.8 Z" ' +
    'fill="#f39ab8" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M15.6 2.2 L16.4 4.2 L18.4 5 L16.4 5.8 L15.6 7.8 L14.8 5.8 L12.8 5 L14.8 4.2 Z" ' +
    'fill="#f6cf4f" stroke="#47321f" stroke-width="0.9" stroke-linejoin="round"/>',
  distracted:
    '<path d="M10 10 C10 8.2 12.2 8.2 12.2 10 C12.2 12.4 8.6 12.8 7.8 10.4 ' +
    'C6.8 7.4 10.8 5.2 13.8 7.4 C16.4 9.2 15.8 13.8 12.2 15.4 ' +
    'C8.4 17 4.4 14.4 4.6 10" fill="none" stroke="#47321f" ' +
    'stroke-width="1.55" stroke-linecap="round"/>' +
    '<circle cx="15.6" cy="4.4" r="1.4" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>',
};

export function createRewardSticker(root: HTMLElement): {
  render: (view: RewardStickerView) => void;
  onConfirm: (callback: () => void) => void;
} {
  let confirmHandler: () => void = () => undefined;
  const card = element("section", "battle-reward");
  card.setAttribute("role", "status");
  card.tabIndex = 0;
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-atomic", "true");
  const title = element("div", "battle-reward-title");
  const image = element("div", "battle-reward-image die-cut");
  image.setAttribute("role", "img");
  const name = element("div", "battle-reward-name");
  card.append(title, image, name);
  card.hidden = true;
  card.addEventListener("click", () => { if (!card.hidden) confirmHandler(); });
  card.addEventListener("keydown", (event) => {
    if (card.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation(); confirmHandler();
    }
  });
  root.append(card);
  return {
    onConfirm: (callback) => { confirmHandler = callback; },
    render: (view) => {
      card.hidden = !view.visible;
      card.classList.toggle("is-visible", view.visible);
      if (view.visible) {
        const label = `${view.title}: ${view.name}`;
        setAttribute(card, "aria-label", label);
        setAttribute(card, "title", `${label} — Click or press Enter to continue`);
      } else {
        if (card.hasAttribute("aria-label")) card.removeAttribute("aria-label");
        if (card.hasAttribute("title")) card.removeAttribute("title");
      }
      setText(title, view.title);
      setText(name, view.name);
      setAttribute(image, "aria-label", view.name);
      if (view.image !== null) applyAtlasCrop(image, view.image);
    },
  };
}

/** Creates a side-aligned row of cozy battle status pills (`party` or `critter`). */
export function createStatusPills(
  root: HTMLElement,
  side: "party" | "critter",
): { root: HTMLDivElement; render: (items: readonly BattleStatusPillView[]) => void } {
  const row = element("div", `battle-status-row is-${side}`);
  row.setAttribute("role", "status");
  row.setAttribute("aria-live", "polite");
  row.setAttribute("aria-atomic", "true");
  row.hidden = true;
  root.append(row);
  let lastSig = "";
  return {
    root: row,
    render: (items) => {
      if (items.length === 0) {
        row.hidden = true;
        if (lastSig !== "") {
          lastSig = "";
          row.replaceChildren();
        }
        return;
      }
      row.hidden = false;
      const sig = items.map((item) => `${item.id}:${item.turns}`).join("|");
      if (sig === lastSig) return;
      lastSig = sig;
      row.replaceChildren(
        ...items.map((item) => {
          const pill = element("span", "battle-status-pill");
          const aria = `${item.label}, ${item.turns} ${item.turns === 1 ? "turn" : "turns"}: ` +
            item.description;
          pill.setAttribute("role", "status");
          setAttribute(pill, "data-status", item.id);
          setAttribute(pill, "data-turns", String(item.turns));
          setAttribute(pill, "title", item.description);
          setAttribute(pill, "aria-label", aria);
          const label = element("span", "battle-status-label");
          label.textContent = item.label;
          const turns = element("span", "battle-status-turns");
          turns.textContent = `${item.turns}t`;
          pill.append(icon(statusIconMarkup[item.id], "battle-status-icon"), label, turns);
          return pill;
        }),
      );
    },
  };
}

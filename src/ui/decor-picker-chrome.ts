import {
  activeClubhouseVisitor, eligibleClubhouseVisitors, type State, type World,
} from "../core";
import type { CompanionAudioEffect } from "../platform/audio-effects";
import { element } from "./dom";

export type DecorPickerRoom = "clubhouse" | "bedroom";
export type DecorPickerFeedback = "open" | "close" | "equip" | "buy" | "toggle" | "visitor";
export type DecorPickerShell = {
  backdrop: HTMLDivElement; modal: HTMLDivElement; statusEl: HTMLDivElement;
};

/** Maps Decor Picker interactions to warm storybook UI foley effects. */
export function decorFeedbackEffect(cue: DecorPickerFeedback): CompanionAudioEffect {
  if (cue === "open") return "card-open";
  if (cue === "close") return "card-close";
  if (cue === "buy") return "tool-sparkle";
  if (cue === "toggle") return "sticker-peel";
  return "atlas-pin";
}

/** Computes a deterministic UI render signature for the Room Decor Picker modal. */
export function decorRenderSignature(
  world: World, state: State, room: DecorPickerRoom, ambianceSig: string,
): string {
  const visitor = activeClubhouseVisitor(world, state);
  const eligible = eligibleClubhouseVisitors(world, state);
  const decor = state.decor;
  return [
    room, state.coins, state.tickets, state.prizes.join(","),
    decor?.swatch ?? "classic", decor?.unlockedSwatches?.join(",") ?? "",
    decor?.pedestals === true ? "1" : "0",
    decor?.bedroomSlots === undefined ? "auto" : decor.bedroomSlots.join(","),
    decor?.visitorOffset ?? 0, visitor?.id ?? "none", eligible.length, ambianceSig,
  ].join("|");
}

/** Returns true when the current game state permits the Room Decor Picker to stay open. */
export function canDecorPickerStayOpen(state: State, canStayOpen: boolean): boolean {
  const validRoom = state.area === "clubhouse" || state.area === "bedroom";
  return canStayOpen && validRoom && state.battle === null && state.dialogue === null &&
    state.arcade === null && !state.journalOpen &&
    state.transition === null && state.finale !== "credits";
}

/** Builds the outer dialog backdrop, modal card, and polite ARIA live status region. */
export function buildDecorPickerShell(root: HTMLElement): DecorPickerShell {
  const backdrop = element("div", "decor-picker-backdrop");
  backdrop.hidden = true;
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-labelledby", "decor-picker-title");
  const modal = element("div", "decor-picker-modal");
  modal.tabIndex = -1;
  const statusEl = element("div", "decor-picker-status");
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.setAttribute("aria-atomic", "true");
  backdrop.append(modal, statusEl);
  root.append(backdrop);
  return { backdrop, modal, statusEl };
}

/** Toggles the root `data-decor="open"` document attribute used for ambient HUD layering. */
export function syncDecorDocumentFlag(open: boolean): void {
  if (typeof document === "undefined") return;
  if (open) document.documentElement.dataset.decor = "open";
  else delete document.documentElement.dataset.decor;
}

/** Returns all visible enabled buttons currently mounted inside the Decor Picker modal. */
export function enabledDecorButtons(modal: HTMLElement): HTMLButtonElement[] {
  return Array.from(modal.querySelectorAll("button")).filter((btn) => !btn.disabled && !btn.hidden);
}

/** Returns the currently focused enabled Decor Picker button, or null if focus lies elsewhere. */
export function findFocusedDecorButton(modal: HTMLElement): HTMLButtonElement | null {
  if (typeof document === "undefined") return null;
  const active = document.activeElement;
  return active instanceof HTMLButtonElement && modal.contains(active) &&
    !active.disabled && !active.hidden ? active : null;
}

/** Focuses a Decor Picker button and scrolls it into view along the nearest edge. */
export function focusDecorButton(button: HTMLButtonElement): void {
  button.focus({ preventScroll: true });
  if (typeof button.scrollIntoView === "function") {
    button.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

/** Computes a stable selector identifying a Decor Picker button across DOM re-renders. */
export function decorButtonIdentity(button: HTMLButtonElement): string | null {
  const d = button.dataset;
  if (d.decorClose !== undefined) return "[data-decor-close]";
  if (d.swatchEquip !== undefined) return `[data-swatch-equip="${d.swatchEquip}"]`;
  if (d.swatchBuyCoins !== undefined) return `[data-swatch-buy-coins="${d.swatchBuyCoins}"]`;
  if (d.swatchBuyTickets !== undefined) {
    return `[data-swatch-buy-tickets="${d.swatchBuyTickets}"]`;
  }
  if (d.pedestalBuyCoins !== undefined) return "[data-pedestal-buy-coins]";
  if (d.pedestalBuyTickets !== undefined) return "[data-pedestal-buy-tickets]";
  if (d.shelfReset !== undefined) return "[data-shelf-reset]";
  if (d.shelfPrize !== undefined) return `[data-shelf-prize="${d.shelfPrize}"]`;
  if (d.cycleVisitor !== undefined) return "[data-cycle-visitor]";
  if (d.inviteVisitor !== undefined) return `[data-invite-visitor="${d.inviteVisitor}"]`;
  if (d.decorAmbiance !== undefined) return `[data-decor-ambiance="${d.decorAmbiance}"]`;
  return null;
}

/** Restores button focus after a Decor Picker DOM refresh using identity or index fallback. */
export function restoreDecorFocus(
  modal: HTMLElement, prevIdentity: string | null, prevIndex: number,
): void {
  const sameBtn =
    prevIdentity !== null ? modal.querySelector<HTMLButtonElement>(prevIdentity) : null;
  if (sameBtn !== null && !sameBtn.disabled && !sameBtn.hidden) {
    focusDecorButton(sameBtn);
    return;
  }
  const nextButtons = enabledDecorButtons(modal);
  const fallback = nextButtons.length > 0 && prevIndex >= 0
    ? nextButtons[Math.min(prevIndex, nextButtons.length - 1)] : undefined;
  if (fallback !== undefined) focusDecorButton(fallback);
  else modal.focus({ preventScroll: true });
}

/** Jumps focus to the first enabled button inside the Nth visible Decor Picker section. */
export function focusDecorSection(bodyEl: HTMLElement | null, index: number): boolean {
  if (bodyEl === null) return false;
  const sections = [...bodyEl.children].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.classList.contains("decor-section") && !child.hidden,
  );
  const sec = sections[index];
  if (sec === undefined) return false;
  const btn = sec.querySelector<HTMLButtonElement>("button:not([disabled]):not([hidden])");
  if (btn !== null) focusDecorButton(btn);
  else if (typeof sec.scrollIntoView === "function") sec.scrollIntoView({ block: "nearest" });
  return true;
}

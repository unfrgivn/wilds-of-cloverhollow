import "./title.css";
import { element, setAttribute, setText } from "./dom";
import { createTitleContinueMeta, type TitleContinueMeta } from "./title-continue-meta";
export type { TitleContinueMeta };
export type TitleChoiceId = "continue" | "new-game" | "confirm-yes" | "confirm-no";
export type TitleBookmarksTriggerView = {
  activeSlot: 1 | 2 | 3; occupiedSlots: readonly [boolean, boolean, boolean];
  inputMode?: "keyboard" | "gamepad"; touchActive?: boolean;
};
export type TitleView = {
  visible: boolean;
  /** fresh: no save (New game only); continue: a save exists; confirm: asking first. */
  mode: "fresh" | "continue" | "confirm"; selected: TitleChoiceId;
  /** Under Continue, e.g. "Town plaza · 1 sticker". */
  continueDetail: string; continueMeta?: TitleContinueMeta; bookmarks?: TitleBookmarksTriggerView;
};
type Option = { id: TitleChoiceId; button: HTMLButtonElement };
const svgNamespace = "http://www.w3.org/2000/svg";

// A four-leaf clover sprig for the upper-right corner of the wordmark plate.
function cloverIcon(): SVGSVGElement {
  const icon = document.createElementNS(svgNamespace, "svg");
  icon.setAttribute("class", "title-clover");
  icon.setAttribute("viewBox", "0 0 40 44");
  icon.setAttribute("aria-hidden", "true");
  const leaves = [[20, 11], [29, 20], [20, 29], [11, 20]];
  for (const [x = 0, y = 0] of leaves) {
    const leaf = document.createElementNS(svgNamespace, "circle");
    leaf.setAttribute("class", "title-clover-leaf");
    leaf.setAttribute("cx", String(x));
    leaf.setAttribute("cy", String(y));
    leaf.setAttribute("r", "8");
    icon.append(leaf);
  }
  const stem = document.createElementNS(svgNamespace, "path");
  stem.setAttribute("class", "title-clover-stem");
  stem.setAttribute("d", "M20 21 C21 30 25 37 31 42");
  icon.append(stem);
  return icon;
}

// A storybook wildflower and leaf sprig for the bottom-left corner of the plate.
function blossomIcon(): SVGSVGElement {
  const icon = document.createElementNS(svgNamespace, "svg");
  icon.setAttribute("class", "title-blossom");
  icon.setAttribute("viewBox", "0 0 42 40");
  icon.setAttribute("aria-hidden", "true");
  const stem = document.createElementNS(svgNamespace, "path");
  stem.setAttribute("class", "title-blossom-stem");
  stem.setAttribute("d", "M29 14 C23 20 15 24 7 29");
  icon.append(stem);
  const leaves: readonly [number, number, number, number, string][] = [
    [28, 24, 7, 4.4, "rotate(-24 28 24)"],
    [15, 13, 6.5, 4, "rotate(34 15 13)"],
  ];
  for (const [cx, cy, rx, ry, transform] of leaves) {
    const leaf = document.createElementNS(svgNamespace, "ellipse");
    leaf.setAttribute("class", "title-blossom-leaf");
    leaf.setAttribute("cx", String(cx));
    leaf.setAttribute("cy", String(cy));
    leaf.setAttribute("rx", String(rx));
    leaf.setAttribute("ry", String(ry));
    leaf.setAttribute("transform", transform);
    icon.append(leaf);
  }
  const petals: readonly [number, number][] = [
    [19, 15.8], [24.9, 20.1], [22.6, 27], [15.4, 27], [13.1, 20.1],
  ];
  for (const [cx, cy] of petals) {
    const petal = document.createElementNS(svgNamespace, "circle");
    petal.setAttribute("class", "title-blossom-petal");
    petal.setAttribute("cx", String(cx));
    petal.setAttribute("cy", String(cy));
    petal.setAttribute("r", "5.2");
    icon.append(petal);
  }
  const center = document.createElementNS(svgNamespace, "circle");
  center.setAttribute("class", "title-blossom-center");
  center.setAttribute("cx", "19");
  center.setAttribute("cy", "22");
  center.setAttribute("r", "4.2");
  icon.append(center);
  return icon;
}

// A mini pastel ribbon bookmark icon for the Save Slots trigger button.
function bookmarkRibbonIcon(): SVGSVGElement {
  const icon = document.createElementNS(svgNamespace, "svg");
  icon.setAttribute("class", "title-bookmarks-icon");
  icon.setAttribute("viewBox", "0 0 20 24");
  icon.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS(svgNamespace, "path");
  shape.setAttribute("class", "title-bookmarks-icon-fill");
  shape.setAttribute("d", "M3.5 2.5 H16.5 V21.5 L10 16.8 L3.5 21.5 Z");
  icon.append(shape);
  const dot = document.createElementNS(svgNamespace, "circle");
  dot.setAttribute("class", "title-bookmarks-icon-dot");
  dot.setAttribute("cx", "10");
  dot.setAttribute("cy", "8.6");
  dot.setAttribute("r", "2.1");
  icon.append(dot);
  return icon;
}

function optionButton(className: string, id: TitleChoiceId, label: string,
  detail: HTMLElement | null, choose: (id: TitleChoiceId) => void): Option {
  const button = element("button", className);
  button.type = "button"; button.dataset.id = id; button.setAttribute("role", "option");
  const text = element("span", `${className}-label`); text.textContent = label;
  button.append(text); if (detail !== null) button.append(detail);
  button.addEventListener("click", () => choose(id));
  return { id, button };
}

export function createTitleScreen(root: HTMLElement): {
  render: (view: TitleView) => void; onChoose: (callback: (id: TitleChoiceId) => void) => void;
  onQa: (callback: () => void) => void; onOpenBookmarks: (callback: () => void) => void;
  focusBookmarksTrigger: () => void;
} {
  let choose: (id: TitleChoiceId) => void = () => undefined;
  let qa: () => void = () => undefined;
  let openBookmarks: () => void = () => undefined;
  const chooseLater = (id: TitleChoiceId): void => choose(id);
  const screen = element("main", "title-screen");
  screen.hidden = true;
  const plate = element("div", "title-plate");
  const logo = element("h1", "title-logo");
  logo.textContent = "Wilds of Cloverhollow";
  // A long press on the logo opens the QA library. The timer opens it with the
  // finger still down; the release opens it too once the press has lasted long
  // enough, because a busy main thread can run the release before an overdue
  // timer, which would otherwise cancel it.
  const longPressMs = 650;
  let press: { at: number; timer: number } | null = null;
  const endPress = (): void => {
    if (press !== null) window.clearTimeout(press.timer);
    press = null;
  };
  logo.addEventListener("pointerdown", (event) => {
    endPress();
    const timer = window.setTimeout(() => { press = null; qa(); }, longPressMs);
    press = { at: event.timeStamp, timer };
  });
  logo.addEventListener("pointerup", (event) => {
    const held = press !== null && event.timeStamp - press.at >= longPressMs;
    endPress();
    if (held) qa();
  });
  logo.addEventListener("pointerleave", endPress);
  plate.append(logo, cloverIcon(), blossomIcon());
  const options = element("div", "title-options");
  options.setAttribute("role", "listbox");
  options.setAttribute("aria-label", "Start");
  const detail = element("small", "title-option-detail");
  const continueOption = optionButton("title-option", "continue", "Continue", detail,
    chooseLater);
  continueOption.button.title = "Continue saved adventure (Enter)";
  const continueMetaRow = createTitleContinueMeta();
  continueOption.button.append(continueMetaRow.root);
  const newGameOption = optionButton("title-option", "new-game", "New game", null, chooseLater);
  newGameOption.button.title = "Start a new adventure in Cloverhollow";
  options.append(continueOption.button, newGameOption.button);

  const bookmarksButton = element("button", "title-bookmarks-btn");
  bookmarksButton.type = "button";
  bookmarksButton.hidden = true;
  bookmarksButton.dataset.slot = "1";
  const bookmarksLabel = element("span", "title-bookmarks-label");
  bookmarksLabel.textContent = "Bookmark 1 · Save Slots";
  const bookmarksDots = element("span", "title-bookmarks-dots");
  bookmarksDots.setAttribute("aria-hidden", "true");
  const dotSlots: readonly (1 | 2 | 3)[] = [1, 2, 3];
  const bookmarkDots = dotSlots.map((slot) => {
    const dot = element("span", "title-bookmarks-dot", bookmarksDots);
    dot.dataset.slot = String(slot);
    return dot;
  });
  const bookmarksKey = element("span", "title-bookmarks-key");
  bookmarksKey.setAttribute("aria-hidden", "true");
  bookmarksKey.textContent = "B";
  bookmarksButton.append(bookmarkRibbonIcon(), bookmarksLabel, bookmarksDots, bookmarksKey);
  bookmarksButton.addEventListener("click", () => openBookmarks());
  screen.append(plate, options, bookmarksButton);

  const confirm = element("section", "title-confirm");
  confirm.hidden = true;
  confirm.setAttribute("role", "alertdialog");
  confirm.setAttribute("aria-modal", "true");
  const card = element("div", "title-confirm-card");
  const confirmText = element("p", "title-confirm-text");
  confirmText.id = "title-confirm-text";
  confirmText.textContent = "Start a new game? Your saved game will be replaced.";
  confirm.setAttribute("aria-labelledby", "title-confirm-text");
  confirm.addEventListener("click", (event) => {
    if (event.target === confirm) chooseLater("confirm-no");
  });
  const buttons = element("div", "title-confirm-buttons");
  buttons.setAttribute("role", "listbox"); buttons.setAttribute("aria-label", "Confirm new game");
  const yes = optionButton("title-confirm-button", "confirm-yes", "Yes, start over", null,
    chooseLater);
  yes.button.title = "Replace current save and start over";
  const no = optionButton("title-confirm-button", "confirm-no", "No, go back", null,
    chooseLater);
  no.button.title = "Keep current save and go back (Esc)";
  buttons.append(yes.button, no.button);
  card.append(confirmText, buttons); confirm.append(card); root.append(screen, confirm);
  const all = [continueOption, newGameOption, yes, no];
  let lastBookmarksSig: string | null = null;
  return {
    onChoose: (callback) => { choose = callback; },
    onQa: (callback) => { qa = callback; },
    onOpenBookmarks: (callback) => { openBookmarks = callback; },
    focusBookmarksTrigger: () => {
      if (!bookmarksButton.hidden && bookmarksButton.isConnected) {
        bookmarksButton.focus({ preventScroll: true });
      }
    },
    render: (view) => {
      screen.hidden = !view.visible;
      confirm.hidden = !view.visible || view.mode !== "confirm";
      // With no save there is no Continue at all (not merely hidden), so it
      // moves only when the mode changes, never on an identical render.
      if (view.mode === "fresh") {
        if (continueOption.button.parentElement === options) continueOption.button.remove();
      } else if (continueOption.button.parentElement !== options) {
        options.prepend(continueOption.button);
      }
      setText(detail, view.continueDetail);
      continueMetaRow.render(view.mode === "fresh" ? undefined : view.continueMeta);
      setAttribute(options, "aria-hidden", String(view.mode === "confirm"));
      for (const option of all)
        setAttribute(option.button, "aria-selected", String(option.id === view.selected));
      const bm = view.bookmarks;
      if (bm === undefined) {
        if (!bookmarksButton.hidden) bookmarksButton.hidden = true;
        lastBookmarksSig = null;
        return;
      }
      const mode = bm.inputMode ?? "keyboard";
      const touch = bm.touchActive === true;
      const hiddenByConfirm = view.mode === "confirm";
      const sig =
        `${bm.activeSlot}|${bm.occupiedSlots.join(",")}|${mode}|${touch ? 1 : 0}|` +
        `${hiddenByConfirm ? 1 : 0}`;
      if (sig === lastBookmarksSig) return;
      lastBookmarksSig = sig;
      bookmarksButton.hidden = false;
      setAttribute(bookmarksButton, "data-slot", String(bm.activeSlot));
      setAttribute(bookmarksButton, "aria-hidden", String(hiddenByConfirm));
      setAttribute(
        bookmarksButton,
        "title",
        `Open Storybook Save Bookmarks (${mode === "gamepad" ? "Y" : "B"})`,
      );
      bookmarksButton.tabIndex = hiddenByConfirm ? -1 : 0;
      setText(bookmarksLabel, `Bookmark ${bm.activeSlot} · Save Slots`);
      bookmarkDots.forEach((dot, idx) => {
        const slot = dotSlots[idx] ?? 1;
        dot.classList.toggle("is-filled", bm.occupiedSlots[idx] === true);
        dot.classList.toggle("is-active", slot === bm.activeSlot);
      });
      bookmarksKey.hidden = touch;
      if (!touch) setText(bookmarksKey, mode === "gamepad" ? "Y" : "B");
    },
  };
}

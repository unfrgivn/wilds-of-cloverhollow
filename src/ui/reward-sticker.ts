import "./reward-sticker.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setText } from "./dom";

export type RewardStickerView = {
  visible: boolean;
  title: string;
  name: string;
  // Null outside a battle: the card keeps its last image while hidden.
  image: AtlasImage | null;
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

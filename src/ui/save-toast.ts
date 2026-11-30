import "./save-toast.css";
import { element, setAttribute, svgElement } from "./dom";
import { createPausableToastTimer } from "./toast-pause";

export const SAVE_TOAST_DURATION_MS = 1800;

export type SaveToastSlot = 1 | 2 | 3;

export function formatSaveToastSlot(slot: SaveToastSlot): string {
  return `Slot ${slot}`;
}

export type SaveToast = {
  show: (slot?: SaveToastSlot) => void;
  hide: () => void;
  visible: () => boolean;
};

function makeQuillIcon(): SVGSVGElement {
  const svg = svgElement("svg", "save-toast-icon");
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  const vane = svgElement("path", "save-toast-quill-vane", svg);
  vane.setAttribute(
    "d",
    "M 14.8 2.6 C 10.6 2.8 7.0 5.3 5.2 9.4 L 6.6 10.8 C 10.7 9.6 14.2 6.8 14.8 2.6 Z",
  );
  const shaft = svgElement("path", "save-toast-quill-shaft", svg);
  shaft.setAttribute("d", "M 3.2 14.8 Q 7.6 10.4 13.4 4.2");
  const flourish = svgElement("path", "save-toast-quill-shaft", svg);
  flourish.setAttribute("d", "M 2.6 15.4 Q 5.2 14.6 7.8 15.2");
  return svg;
}

export function createSaveToast(root: HTMLElement): SaveToast {
  const toast = element("div", "sticker-ui save-toast", root);
  toast.classList.add("is-interactive");
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;

  const icon = makeQuillIcon();
  const label = element("span", "save-toast-label");
  label.textContent = "Saved";
  const slotBadge = element("span", "save-toast-slot");
  slotBadge.hidden = true;
  toast.append(icon, label, slotBadge);

  const toastTimer = createPausableToastTimer(toast, () => {
    toast.hidden = true;
  });

  const hide = (): void => {
    toast.hidden = true;
    toastTimer.clear();
  };

  toast.addEventListener("click", (event) => {
    if (toast.hidden) return;
    event.stopPropagation();
    hide();
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hide();
    }
  });

  const show = (slot?: SaveToastSlot): void => {
    toastTimer.clear();
    if (slot !== undefined) {
      toast.dataset.slot = String(slot);
      slotBadge.hidden = false;
      slotBadge.textContent = formatSaveToastSlot(slot);
    } else {
      delete toast.dataset.slot;
      slotBadge.hidden = true;
      slotBadge.textContent = "";
    }
    toast.hidden = false;
    toastTimer.start(SAVE_TOAST_DURATION_MS);
  };

  return {
    show,
    hide,
    visible: () => !toast.hidden,
  };
}

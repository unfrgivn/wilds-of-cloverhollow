import "./npc-chatter.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  buildTail, buildToneIcon, type NpcChatterPlacement, type NpcChatterTone, type NpcChatterView,
} from "./npc-chatter-icons";
import { createChatterPortraitSlot } from "./npc-chatter-portrait";
import type { Insets } from "./sticker";

export type { NpcChatterPlacement, NpcChatterTone, NpcChatterView };

const EDGE_MARGIN_X = 12;
const EDGE_MARGIN_TOP = 12;
const EDGE_MARGIN_BOTTOM = 18;
const TAIL_CORNER_INSET = 20;
const TOP_HEADROOM = 6;
const SIDE_GAP = 34;
const SIDE_HEAD_OFFSET_Y = 28;

export function clampChatterPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  insets: Insets,
): { x: number; y: number; tailOffset: number; placement: NpcChatterPlacement } {
  const halfW = width / 2;
  const leftLimit = insets.left + EDGE_MARGIN_X;
  const rightLimit = viewportWidth - insets.right - EDGE_MARGIN_X;
  const minX = leftLimit + halfW;
  const maxX = rightLimit - halfW;
  const minY = insets.top + EDGE_MARGIN_TOP + height;
  const maxY = viewportHeight - insets.bottom - EDGE_MARGIN_BOTTOM;

  if (y < minY + TOP_HEADROOM) {
    const rightCenter = Math.max(minX, x + SIDE_GAP + halfW);
    const leftCenter = Math.min(maxX, x - SIDE_GAP - halfW);
    const fitsRight = rightCenter + halfW <= rightLimit;
    const fitsLeft = leftCenter - halfW >= leftLimit;
    if (fitsRight || fitsLeft) {
      const placement: NpcChatterPlacement = fitsRight ? "right" : "left";
      const sideX = fitsRight ? rightCenter : leftCenter;
      const halfH = height / 2;
      const sideMinY = insets.top + EDGE_MARGIN_TOP + halfH;
      const sideMaxY = viewportHeight - insets.bottom - EDGE_MARGIN_BOTTOM - halfH;
      const sideY = sideMinY > sideMaxY
        ? sideMaxY
        : Math.min(sideMaxY, Math.max(sideMinY, y + SIDE_HEAD_OFFSET_Y));
      return { x: sideX, y: sideY, tailOffset: 0, placement };
    }
  }

  const clampedX = minX > maxX
    ? (minX + maxX) / 2
    : Math.min(maxX, Math.max(minX, x));
  const clampedY = minY > maxY
    ? maxY
    : Math.min(maxY, Math.max(minY, y));

  const maxTail = Math.max(0, halfW - TAIL_CORNER_INSET);
  const tailOffset = Math.min(maxTail, Math.max(-maxTail, x - clampedX));
  return { x: clampedX, y: clampedY, tailOffset, placement: "top" };
}

export function createNpcChatter(root: HTMLElement): {
  render: (view: NpcChatterView | null) => void;
} {
  const bubble = element("aside", "sticker-ui npc-chatter", root);
  bubble.setAttribute("aria-live", "off");
  bubble.hidden = true;

  const header = element("div", "npc-chatter-header", bubble);
  const portraitSlot = createChatterPortraitSlot();
  const icon = buildToneIcon();
  const speaker = element("span", "npc-chatter-speaker");
  header.append(portraitSlot.root, icon.svg, speaker);
  const text = element("div", "npc-chatter-text", bubble);
  bubble.append(buildTail());

  const probe = element("div", "", root);
  setStyle(probe, "position", "fixed");
  setStyle(probe, "inset", "0");
  setStyle(probe, "visibility", "hidden");
  setStyle(probe, "pointer-events", "none");
  setStyle(
    probe,
    "padding",
    "var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)",
  );
  const currentInsets = (): Insets => {
    const style = getComputedStyle(probe);
    const parse = (value: string): number => Number.parseFloat(value) || 0;
    return {
      top: parse(style.paddingTop),
      right: parse(style.paddingRight),
      bottom: parse(style.paddingBottom),
      left: parse(style.paddingLeft),
    };
  };

  let lastKey = "";
  let lastView: NpcChatterView | null = null;

  const apply = (view: NpcChatterView | null): void => {
    const shown = view !== null && view.visible && view.text !== "" && view.alpha > 0.01;
    bubble.hidden = !shown;
    if (!shown) {
      if (bubble.hasAttribute("aria-label")) bubble.removeAttribute("aria-label");
      return;
    }
    setAttribute(bubble, "aria-label", `${view.speakerName}: ${view.text}`);
    setAttribute(bubble, "data-tone", view.tone);
    setAttribute(bubble, "data-npc", view.npcId);
    const hasPortrait = portraitSlot.sync(view.npcId, view.speakerName, view.tone);
    bubble.classList.toggle("has-portrait", hasPortrait);
    icon.setTone(view.tone);
    setText(speaker, view.speakerName);
    setText(text, view.text);
    // Measure unconstrained at origin so right-edge coordinates never squeeze wrapping.
    setStyle(bubble, "left", "0px");
    setStyle(bubble, "top", "0px");
    const insets = currentInsets();
    const qx = Math.round(view.x * 2) / 2;
    const qy = Math.round(view.y * 2) / 2;
    const pos = clampChatterPosition(
      qx,
      qy,
      bubble.offsetWidth,
      bubble.offsetHeight,
      window.innerWidth,
      window.innerHeight,
      insets,
    );
    const halfW = bubble.offsetWidth / 2;
    const halfH = pos.placement === "top" ? bubble.offsetHeight : bubble.offsetHeight / 2;
    const snapX = Math.round(pos.x - halfW) + halfW;
    const snapY = Math.round(pos.y - halfH) + halfH;
    setAttribute(bubble, "data-side", pos.placement);
    setStyle(bubble, "left", `${snapX}px`);
    setStyle(bubble, "top", `${snapY}px`);
    setStyle(bubble, "--tail-offset", `${Math.round(pos.tailOffset)}px`);
    setStyle(bubble, "opacity", Math.max(0, Math.min(1, view.alpha)).toFixed(3));
  };

  const invalidate = (): void => {
    lastKey = "";
    if (lastView !== null && lastView.visible) apply(lastView);
  };
  window.addEventListener("resize", invalidate);
  document.fonts?.addEventListener("loadingdone", invalidate);
  void document.fonts?.ready.then(invalidate);

  return {
    render: (view) => {
      lastView = view;
      const shown =
        view !== null &&
        view.visible &&
        view.text !== "" &&
        view.alpha > 0.01;
      const key = shown
        ? `1|${view.npcId}|${view.speakerName}|${view.text}|${view.tone}|` +
          `${Math.round(view.x * 2)}|${Math.round(view.y * 2)}|` +
          `${Math.round(view.alpha * 1000)}|${window.innerWidth}x${window.innerHeight}`
        : "0";
      if (key === lastKey) return;
      lastKey = key;
      apply(view);
    },
  };
}

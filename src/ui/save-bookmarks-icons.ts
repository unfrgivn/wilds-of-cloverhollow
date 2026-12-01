import type { CompanionAudioEffect } from "../platform/audio";
import type { SlotIndex, SlotSummary } from "../shell/save-slots";
import type { AtlasImage } from "./atlas";
import { element, svgElement } from "./dom";
import type { BookmarkMasteryNodes } from "./save-bookmarks-mastery";

export type SaveBookmarkFeedbackCue =
  | "open" | "close" | "prompt-open" | "prompt-close" | "select" | "copy" | "erase";

export function saveBookmarkFeedbackEffect(cue: SaveBookmarkFeedbackCue): CompanionAudioEffect {
  if (cue === "open" || cue === "prompt-open") return "card-open";
  if (cue === "close" || cue === "prompt-close") return "card-close";
  return cue === "select" ? "paper-flip" : cue === "copy" ? "toggle-on" : "sticker-peel";
}

export type SaveBookmarkPortrait = { id: string; name: string; image: AtlasImage | null };
export type SaveBookmarkCardView = {
  summary: SlotSummary; active: boolean; portraits: readonly SaveBookmarkPortrait[];
};
export type SaveBookmarksView = {
  open: boolean; activeSlot: SlotIndex; inputMode?: "keyboard" | "gamepad"; touchActive?: boolean;
  slots: readonly [SaveBookmarkCardView, SaveBookmarkCardView, SaveBookmarkCardView];
};
export type CardAction = "play" | "copy" | "erase" | "start-fresh";
export type PromptState =
  | null | { kind: "erase"; slot: SlotIndex } | { kind: "copy"; from: SlotIndex };
export type PortraitNodes = {
  wrap: HTMLSpanElement; img: HTMLSpanElement; initial: HTMLSpanElement;
};
export type CardNodes = {
  slot: SlotIndex; root: HTMLElement; activeBadge: HTMLSpanElement; crownPill: HTMLSpanElement;
  occupied: HTMLDivElement; swatch: HTMLSpanElement; area: HTMLDivElement; meta: HTMLDivElement;
  actPill: HTMLSpanElement; metaText: HTMLSpanElement; mastery: BookmarkMasteryNodes;
  portraits: readonly PortraitNodes[]; stickersVal: HTMLSpanElement; gemsVal: HTMLSpanElement;
  ribbonsVal: HTMLSpanElement; crownBanner: HTMLDivElement; crownBannerText: HTMLSpanElement;
  empty: HTMLDivElement; occupiedActions: HTMLDivElement; playBtn: HTMLButtonElement;
  copyBtn: HTMLButtonElement; eraseBtn: HTMLButtonElement; freshBtn: HTMLButtonElement;
};
export type IconKind = "ribbon" | "pin" | "stickers" | "gems" | "ribbons" | "book" | "crown";

export function saveBookmarksFooterHint(
  inputMode: "keyboard" | "gamepad", touchActive: boolean,
): string {
  if (touchActive) return "Tap a bookmark to play, copy, or clear";
  return inputMode === "gamepad"
    ? "D-Pad Move · A Select · Y Copy · B Back"
    : "Arrows Move · Enter Select · C Copy · Esc Close";
}

export function attrs(node: Element, map: Record<string, string>): void {
  for (const [k, v] of Object.entries(map)) node.setAttribute(k, v);
}

export function hiddenEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls: string, parent: Element, text?: string,
): HTMLElementTagNameMap[K] {
  const node = element(tag, cls, parent);
  if (text !== undefined) node.textContent = text; node.hidden = true; return node;
}

const INK = "#47321f";

export function iconSvg(kind: IconKind): SVGSVGElement {
  const stat: [string, string] = ["save-bookmark-stat-icon", "0 0 14 14"];
  const cfg: Record<IconKind, [string, string]> = {
    ribbon: ["save-bookmarks-emblem", "0 0 26 30"], pin: ["save-bookmark-swatch-icon", "0 0 20 20"],
    stickers: stat, gems: stat, ribbons: stat,
    book: ["save-bookmark-empty-icon", "0 0 34 28"],
    crown: ["save-bookmark-crown-svg", "0 0 18 14"],
  };
  const [cls, viewBox] = cfg[kind];
  const svg = svgElement("svg", cls);
  attrs(svg, { viewBox, "aria-hidden": "true" });
  const path = (d: string, fill: string, w: string): void => attrs(svgElement("path", "", svg), {
    d, fill, stroke: INK, "stroke-width": w, "stroke-linejoin": "round",
  });
  const circle = (cx: string, cy: string, r: string, fill: string, w?: string): void =>
    attrs(svgElement("circle", "", svg), {
      cx, cy, r, fill, ...(w === undefined ? {} : { stroke: INK, "stroke-width": w }),
    });
  if (kind === "ribbon") {
    path("M4 3 H22 V27 L13 21 L4 27 Z", "#a2ce8f", "2.2");
    path("M13 7.5 L14.6 11 L18.4 11.4 L15.5 13.9 L16.4 17.6 " +
      "L13 15.6 L9.6 17.6 L10.5 13.9 L7.6 11.4 L11.4 11 Z", "#ffe68a", "1.4");
  } else if (kind === "pin") {
    path("M10 2.5 C6.7 2.5 4.2 5 4.2 8.2 C4.2 12.2 10 17.6 10 17.6 " +
      "C10 17.6 15.8 12.2 15.8 8.2 C15.8 5 13.3 2.5 10 2.5 Z", "#fffdf7", "1.8");
    circle("10", "8.2", "2.4", INK);
  } else if (kind === "stickers") {
    path("M7 1.3 L8.7 4.8 L12.5 5.3 L9.7 8 L10.4 11.8 " +
      "L7 10 L3.6 11.8 L4.3 8 L1.5 5.3 L5.3 4.8 Z", "#f5dc82", "1.3");
  } else if (kind === "gems") {
    path("M7 1.2 L12 5.8 L7 12.8 L2 5.8 Z", "#addbd8", "1.3");
  } else if (kind === "ribbons") {
    circle("7", "5.5", "3.8", "#f2b2c6", "1.3");
    path("M5 8.8 L4 12.8 L7 11.2 L10 12.8 L9 8.8", "none", "1.3");
  } else if (kind === "crown") {
    path("M2 11.5 L3.5 4.2 L6.8 7.6 L9 2.4 L11.2 7.6 L14.5 4.2 L16 11.5 Z", "#ffd24d", "1.5");
  } else {
    path("M17 6 C13 4 7 4 3 6 V23 C7 21 13 21 17 23 Z", "#fbf6e8", "1.9");
    path("M17 6 C21 4 27 4 31 6 V23 C27 21 21 21 17 23 Z", "#fffdf7", "1.9");
  }
  return svg;
}

export function viewSignature(
  view: SaveBookmarksView, prompt: PromptState, selectedSlot: SlotIndex, statusText: string,
): string {
  const slotsSig = view.slots.map((entry) => {
    const s = entry.summary;
    const pSig = entry.portraits
      .map((p) => `${p.id}:${p.image?.src ?? ""}:${p.image?.frame.x ?? -1}`).join(",");
    return [
      s.slot, s.occupied ? 1 : 0, entry.active ? 1 : 0, s.areaLabel, s.landName ?? "",
      s.landAccent, s.savedLabel ?? "", s.stickerCount, s.stickerTotal, s.gemCount, s.gemTotal,
      s.ribbonCount, s.ribbonTotal, s.crown, s.actNumber ?? 0, s.actLabel,
      s.actComplete ? 1 : 0, s.partyLevel ?? 0, s.masteryPercent ?? -1, pSig,
    ].join("~");
  }).join("|");
  const pKind = prompt === null ? "n" : prompt.kind === "erase"
    ? `e:${prompt.slot}` : `c:${prompt.from}`;
  return `${view.activeSlot}#${view.inputMode ?? "keyboard"}#${view.touchActive ? 1 : 0}#` +
    `${selectedSlot}#${pKind}#${statusText}#${slotsSig}`;
}

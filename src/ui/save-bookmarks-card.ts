import type { CompanionAudioEffect } from "../platform/audio";
import type { SlotIndex, SlotSummary } from "../shell/save-slots";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";
import {
  createBookmarkKeycap, createBookmarkMasteryNodes, formatSlotMasteryAriaSuffix,
  syncBookmarkMasteryNodes, type BookmarkMasteryNodes,
} from "./save-bookmarks-mastery";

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
type PortraitNodes = { wrap: HTMLSpanElement; img: HTMLSpanElement; initial: HTMLSpanElement };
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

export function buildCardNodes(
  slot: SlotIndex, list: HTMLElement, onSelect: (slot: SlotIndex) => void,
  onAction: (slot: SlotIndex, action: CardAction, btn: HTMLButtonElement) => void,
): CardNodes {
  const root = element("article", "save-bookmark-card", list);
  root.setAttribute("role", "listitem"); root.dataset.slot = String(slot);
  const ribbon = element("div", "save-bookmark-ribbon", root);
  ribbon.append(createBookmarkKeycap(slot));
  element("span", "save-bookmark-label", ribbon).textContent = `Bookmark ${slot}`;
  const badges = element("span", "save-bookmark-badges", ribbon);
  const activeBadge = hiddenEl("span", "save-bookmark-active-badge", badges, "Active");
  const crownPill = hiddenEl("span", "save-bookmark-crown-pill", badges);
  const body = element("div", "save-bookmark-body", root);
  const occupied = element("div", "save-bookmark-occupied", body);
  const location = element("div", "save-bookmark-location", occupied);
  const swatch = element("span", "save-bookmark-swatch", location); swatch.append(iconSvg("pin"));
  const locCopy = element("div", "save-bookmark-loc-copy", location);
  const area = element("div", "save-bookmark-area", locCopy);
  const meta = element("div", "save-bookmark-meta", locCopy);
  const actPill = hiddenEl("span", "save-bookmark-act-pill", meta);
  const mastery = createBookmarkMasteryNodes(); meta.append(mastery.level);
  const metaText = element("span", "save-bookmark-meta-text", meta);
  const party = element("div", "save-bookmark-party", occupied);
  setAttribute(party, "role", "group"); party.setAttribute("aria-label", "Party");
  const portraits: PortraitNodes[] = Array.from({ length: 4 }, () => {
    const wrap = hiddenEl("span", "save-bookmark-portrait", party);
    setAttribute(wrap, "role", "img");
    return {
      wrap, img: hiddenEl("span", "save-bookmark-portrait-img", wrap),
      initial: hiddenEl("span", "save-bookmark-portrait-initial", wrap),
    };
  });
  const stats = element("div", "save-bookmark-stats", occupied);
  const makeStat = (kind: "stickers" | "gems" | "ribbons"): HTMLSpanElement => {
    const pill = element("span", "save-bookmark-stat", stats);
    pill.dataset.stat = kind; pill.append(iconSvg(kind));
    return element("span", "save-bookmark-stat-val", pill);
  };
  const stickersVal = makeStat("stickers"), gemsVal = makeStat("gems"),
    ribbonsVal = makeStat("ribbons");
  occupied.append(mastery.mastery);
  const crownBanner = hiddenEl("div", "save-bookmark-crown-banner", occupied);
  crownBanner.append(iconSvg("crown"));
  const crownBannerText = element("span", "save-bookmark-crown-text", crownBanner);
  const empty = hiddenEl("div", "save-bookmark-empty", body); empty.append(iconSvg("book"));
  element("div", "save-bookmark-empty-title", empty).textContent = "Empty Bookmark";
  setText(element("div", "save-bookmark-empty-sub", empty), "Open page · ready for a new journey");
  const actions = element("div", "save-bookmark-actions", root),
    occupiedActions = element("div", "save-bookmark-occupied-actions", actions);
  const makeBtn = (cls: string, action: CardAction, text: string, parent: HTMLElement) => {
    const btn = element("button", `save-bookmark-btn ${cls}`, parent);
    btn.type = "button"; btn.dataset.action = action; btn.dataset.slot = String(slot);
    btn.textContent = text; btn.addEventListener("focus", () => onSelect(slot));
    btn.addEventListener("click", () => onAction(slot, action, btn)); return btn;
  };
  const playBtn = makeBtn("is-play", "play", "Play", occupiedActions);
  playBtn.title = `Play Bookmark ${slot} (Enter / ${slot})`;
  const secondary = element("div", "save-bookmark-secondary", occupiedActions);
  const copyBtn = makeBtn("is-copy", "copy", "Copy", secondary);
  copyBtn.title = `Copy Bookmark ${slot} to another slot (C)`;
  const eraseBtn = makeBtn("is-erase", "erase", "Erase", secondary);
  eraseBtn.title = `Erase Bookmark ${slot}`;
  const freshBtn = makeBtn("is-fresh", "start-fresh", "Start Fresh Here", actions);
  freshBtn.title = `Start Fresh in Bookmark ${slot} (Enter / ${slot})`; freshBtn.hidden = true;
  return {
    slot, root, activeBadge, crownPill, occupied, swatch, area, meta, actPill, metaText, mastery,
    portraits, stickersVal, gemsVal, ribbonsVal, crownBanner, crownBannerText, empty,
    occupiedActions, playBtn, copyBtn, eraseBtn, freshBtn,
  };
}

export function updateCardDom(
  nodes: CardNodes, entry: SaveBookmarkCardView, selected: SlotIndex,
): void {
  const s = entry.summary;
  nodes.root.classList.toggle("is-active", entry.active);
  nodes.root.classList.toggle("is-selected", nodes.slot === selected);
  nodes.activeBadge.hidden = !entry.active; nodes.crownPill.hidden = s.crown === "none";
  if (s.crown !== "none")
    setText(nodes.crownPill, s.crown === "legend" ? "★ Legend" : "★ Explorer");
  nodes.occupied.hidden = !s.occupied; nodes.empty.hidden = s.occupied;
  nodes.occupiedActions.hidden = !s.occupied; nodes.freshBtn.hidden = s.occupied;
  syncBookmarkMasteryNodes(nodes.mastery, s);
  if (!s.occupied) {
    nodes.actPill.hidden = true;
    setAttribute(nodes.root, "aria-label", `Bookmark ${nodes.slot}, Empty Bookmark`); return;
  }
  const cardAria = [
    `Bookmark ${nodes.slot}`, s.areaLabel, s.actLabel, entry.active ? "Active" : "",
  ].filter((v) => v.length > 0).join(", ") + formatSlotMasteryAriaSuffix(s);
  setAttribute(nodes.root, "aria-label", cardAria);
  setStyle(nodes.swatch, "--land-accent", s.landAccent); setText(nodes.area, s.areaLabel);
  nodes.actPill.hidden = s.actLabel === "";
  if (s.actLabel !== "") {
    setText(nodes.actPill, s.actLabel);
    setAttribute(nodes.actPill, "data-act", String(s.actNumber ?? 1));
    nodes.actPill.classList.toggle("is-complete", s.actComplete);
  }
  const sameLand = s.landName !== null &&
    s.landName.trim().toLowerCase() === s.areaLabel.trim().toLowerCase();
  const metaParts = [sameLand ? null : s.landName, s.savedLabel]
    .filter((v) => v !== null && v.length > 0);
  setText(nodes.metaText, metaParts.join(" · ") || "Saved bookmark");
  nodes.portraits.forEach((slotNode, idx) => {
    const portrait = entry.portraits[idx];
    if (portrait === undefined) { slotNode.wrap.hidden = true; return; }
    slotNode.wrap.hidden = false; setAttribute(slotNode.wrap, "data-member", portrait.id);
    setAttribute(slotNode.wrap, "title", portrait.name);
    setAttribute(slotNode.wrap, "aria-label", portrait.name);
    if (portrait.image !== null) {
      slotNode.img.hidden = false; slotNode.initial.hidden = true;
      applyAtlasCrop(slotNode.img, portrait.image);
    } else {
      slotNode.img.hidden = true; slotNode.initial.hidden = false;
      setText(slotNode.initial, portrait.name.slice(0, 1).toUpperCase());
    }
  });
  const stat = (val: HTMLSpanElement, n: number, total: number, label: string): void => {
    setText(val, `${n}/${total}`);
    const pill = val.parentElement, tip = `${label}: ${n} of ${total}`;
    if (pill !== null) { setAttribute(pill, "aria-label", tip); setAttribute(pill, "title", tip); }
  };
  stat(nodes.stickersVal, s.stickerCount, s.stickerTotal, "Stickers collected");
  stat(nodes.gemsVal, s.gemCount, s.gemTotal, "Rainbow Star Gems found");
  stat(nodes.ribbonsVal, s.ribbonCount, s.ribbonTotal, "Valley Merit Ribbons earned");
  nodes.crownBanner.hidden = s.crown === "none";
  const banner = s.crown === "legend"
    ? `${s.ribbonTotal}/${s.ribbonTotal} Valley Legend` : "100% Valley Explorer";
  if (s.crown !== "none") setText(nodes.crownBannerText, banner);
}

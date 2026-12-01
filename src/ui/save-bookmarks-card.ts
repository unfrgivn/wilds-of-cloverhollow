import type { SlotIndex } from "../shell/save-slots";
import { applyAtlasCrop } from "./atlas";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  hiddenEl, iconSvg,
  type CardAction, type CardNodes, type PortraitNodes, type SaveBookmarkCardView,
} from "./save-bookmarks-icons";
import {
  createBookmarkKeycap, createBookmarkMasteryNodes, formatSlotMasteryAriaSuffix,
  syncBookmarkMasteryNodes,
} from "./save-bookmarks-mastery";

export {
  attrs, hiddenEl, iconSvg, saveBookmarkFeedbackEffect, saveBookmarksFooterHint, viewSignature,
  type CardAction, type CardNodes, type IconKind, type PromptState, type SaveBookmarkCardView,
  type SaveBookmarkFeedbackCue, type SaveBookmarkPortrait, type SaveBookmarksView,
} from "./save-bookmarks-icons";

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

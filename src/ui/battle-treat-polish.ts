import "./battle-treat-polish.css";
import { isPartyCastId, type BattleTreatItem } from "./battle-command-icons";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type TreatDetailView = {
  visible: boolean; tag: string | null; tagKind: "revive" | "fav" | null; text: string;
};
export type TreatStockSummary = { total: number; label: string; hasRevive: boolean };
export type TreatTrayActor = { id: string; name: string };
export type BattleTreatTrayPolish = {
  sync: (
    actor: TreatTrayActor | undefined,
    selected: BattleTreatItem | undefined,
    items?: readonly BattleTreatItem[],
  ) => void;
};

function resolveTreatActorCast(actor?: TreatTrayActor): "fae" | "maddie" | "sue" | "jordan" | null {
  if (actor === undefined) return null;
  for (const raw of [actor.id, actor.name]) {
    const key = raw.trim().toLowerCase();
    if (isPartyCastId(key)) return key;
  }
  return null;
}

/** Summarizes carried Battle Treat Tray stock (excluding `"back"`) for the live header pill. */
export function summarizeTreatTrayStock(
  items: readonly BattleTreatItem[] | undefined,
): TreatStockSummary | null {
  if (items === undefined) return null;
  let total = 0; let hasRevive = false;
  for (const item of items) {
    if (item.id === "back") continue;
    const count = Math.max(0, item.count);
    total += count;
    if (item.revives === true && count > 0) hasRevive = true;
  }
  return { total, label: `🍪 ${total} ${total === 1 ? "Treat" : "Treats"}`, hasRevive };
}

/** Projects the live Selected-Treat Detail Footer view for the highlighted Treat Tray row. */
export function describeSelectedTreat(item: BattleTreatItem | undefined): TreatDetailView {
  if (item === undefined || item.id === "back" || item.description.trim() === "") {
    return { visible: false, tag: null, tagKind: null, text: "" };
  }
  const tag = item.revives === true && item.favourite
    ? "☕ Revives · ♥ Favorite!"
    : item.revives === true
      ? "☕ Revives Fallen Friend"
      : item.favourite ? "♥ Critter Favorite!" : null;
  const tagKind = item.revives === true ? "revive" : item.favourite ? "fav" : null;
  return { visible: true, tag, tagKind, text: item.description };
}

/** Mounts the acting friend's watercolor medallion header and live Selected-Treat Detail Footer. */
export function createTreatTrayPolish(
  trayTitle: HTMLElement,
  tray: HTMLElement,
): BattleTreatTrayPolish {
  const actorSlot = element("span", "battle-treat-actor-slot");
  setAttribute(actorSlot, "aria-hidden", "true");
  actorSlot.hidden = true;
  const titleText = element("span", "battle-treat-title-text");
  titleText.textContent = "TREATS";
  const stockPill = element("span", "battle-treat-stock-pill");
  setAttribute(stockPill, "role", "status");
  stockPill.hidden = true;
  trayTitle.replaceChildren(actorSlot, titleText, stockPill);

  const detail = element("div", "battle-treat-detail");
  setAttribute(detail, "id", "battle-treat-detail");
  setAttribute(detail, "role", "status");
  setAttribute(detail, "aria-live", "polite");
  setAttribute(detail, "aria-atomic", "true");
  detail.hidden = true;
  setAttribute(tray, "aria-describedby", "battle-treat-detail");
  const detailTag = element("span", "battle-treat-detail-tag");
  detailTag.hidden = true;
  const detailText = element("span", "battle-treat-detail-text");
  detail.append(detailTag, detailText);
  tray.append(detail);

  let preloaded = false;
  let lastActorKey = "";
  let lastStockKey = "-";
  let lastDetailKey = "";

  return {
    sync: (actor, selected, items) => {
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      const castId = resolveTreatActorCast(actor);
      const actorName = actor?.name.trim() ?? "";
      const actorKey = `${castId ?? ""}|${actorName}`;
      if (actorKey !== lastActorKey) {
        lastActorKey = actorKey;
        if (castId !== null) {
          actorSlot.replaceChildren(createPortraitMedallion(castId, "happy", {
            size: 22, className: "battle-treat-actor-medallion",
          }));
          actorSlot.hidden = false;
        } else { actorSlot.replaceChildren(); actorSlot.hidden = true; }
        setText(titleText, actorName.length > 0 ? `${actorName.toUpperCase()}'S TREATS` : "TREATS");
        setAttribute(tray, "aria-label", actorName.length > 0
          ? `${actorName}'s treats` : "Treat tray");
      }

      const stock = summarizeTreatTrayStock(items);
      const stockKey = stock === null ? "" : `${stock.total}|${stock.hasRevive ? 1 : 0}`;
      if (stockKey !== lastStockKey) {
        lastStockKey = stockKey;
        if (stock !== null) {
          const stockAria = `${stock.total} specialty treats in pack${
            stock.hasRevive ? " (includes revive tea)" : ""
          }`;
          stockPill.hidden = false;
          stockPill.classList.toggle("has-revive", stock.hasRevive);
          setText(stockPill, stock.label);
          setAttribute(stockPill, "aria-label", stockAria);
          setAttribute(stockPill, "title", stockAria);
        } else { stockPill.hidden = true; }
      }

      const view = describeSelectedTreat(selected);
      const detailKey =
        `${view.visible ? "1" : "0"}|${view.tagKind ?? ""}|${view.tag ?? ""}|${view.text}`;
      if (detailKey !== lastDetailKey) {
        lastDetailKey = detailKey;
        detail.hidden = !view.visible;
        detailTag.hidden = view.tag === null;
        setText(detailTag, view.tag ?? "");
        detailTag.classList.toggle("is-revive", view.tagKind === "revive");
        detailTag.classList.toggle("is-fav", view.tagKind === "fav");
        setText(detailText, view.text);
      }
    },
  };
}

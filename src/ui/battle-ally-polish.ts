import "./battle-ally-polish.css";
import { isPartyCastId, type BattleAllyTargetItem, type PartyCastId } from "./battle-command-icons";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type AllyDetailTagKind = "revive" | "all" | "low" | "ready";
export type AllyDetailView = {
  visible: boolean; tag: string | null; tagKind: AllyDetailTagKind | null; text: string;
};
export type AllyTrayActor = { id: string; name: string };
export type BattleAllyTrayPolish = {
  sync: (actor: AllyTrayActor | undefined, selected: BattleAllyTargetItem | undefined) => void;
};

const ALLY_TAG_KINDS: readonly AllyDetailTagKind[] = ["revive", "all", "low", "ready"];

function resolveAllyActorCast(actor?: AllyTrayActor): PartyCastId | null {
  if (actor === undefined) return null;
  for (const raw of [actor.id, actor.name]) {
    const key = raw.trim().toLowerCase();
    if (isPartyCastId(key)) return key;
  }
  return null;
}

function isLowHpDetail(detail: string): boolean {
  const m = /\bHP\s+(\d+)\s*\/\s*(\d+)\b/i.exec(detail);
  if (m?.[1] === undefined || m[2] === undefined) return false;
  const life = Number(m[1]); const max = Number(m[2]);
  return max > 0 && life > 0 && (life <= 1 || life * 2 <= max);
}

/** Projects the live Target Readiness Detail Footer view for the highlighted Ally Target row. */
export function describeSelectedAllyTarget(item: BattleAllyTargetItem | undefined): AllyDetailView {
  if (item === undefined || item.id === "back") {
    return { visible: false, tag: null, tagKind: null, text: "" };
  }
  const d = item.detail.trim();
  if (item.resting === true && !item.disabled) {
    return { visible: true, tag: "☕ Ready to Revive!", tagKind: "revive",
      text: `Brings ${item.label} right back into the fight!` };
  }
  if (item.id === "all") {
    return { visible: true, tag: "♥ Full Party", tagKind: "all",
      text: d !== "" ? `Shares care with all active friends (${d}).`
        : "Shares care with every active friend!" };
  }
  if (isLowHpDetail(d)) {
    return { visible: true, tag: "! Low HP", tagKind: "low",
      text: `${item.label} needs a boost (${d}).` };
  }
  return { visible: true, tag: "♥ Ready", tagKind: "ready",
    text: d !== "" ? `Helps ${item.label} (${d}).` : `Helps ${item.label}.` };
}

/** Mounts the acting friend's watercolor medallion header and live Target Readiness Footer. */
export function createAllyTrayPolish(
  allyTitle: HTMLElement, allyTray: HTMLElement,
): BattleAllyTrayPolish {
  const actorSlot = element("span", "battle-ally-actor-slot");
  setAttribute(actorSlot, "aria-hidden", "true"); actorSlot.hidden = true;
  const titleText = element("span", "battle-ally-title-text");
  titleText.textContent = "TARGET";
  allyTitle.replaceChildren(actorSlot, titleText);

  const detail = element("div", "battle-ally-detail");
  setAttribute(detail, "id", "battle-ally-detail"); setAttribute(detail, "role", "status");
  setAttribute(detail, "aria-live", "polite"); setAttribute(detail, "aria-atomic", "true");
  detail.hidden = true; setAttribute(allyTray, "aria-describedby", "battle-ally-detail");
  const detailTag = element("span", "battle-ally-detail-tag"); detailTag.hidden = true;
  const detailText = element("span", "battle-ally-detail-text");
  detail.append(detailTag, detailText); allyTray.append(detail);

  let preloaded = false; let lastActorKey = ""; let lastDetailKey = "";
  return {
    sync: (actor, selected) => {
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      const castId = resolveAllyActorCast(actor);
      const name = actor?.name.trim() ?? "";
      const actorKey = `${castId ?? ""}|${name}`;
      if (actorKey !== lastActorKey) {
        lastActorKey = actorKey;
        if (castId !== null) {
          actorSlot.replaceChildren(createPortraitMedallion(castId, "happy", {
            size: 22, className: "battle-ally-actor-medallion",
          }));
          actorSlot.hidden = false;
        } else { actorSlot.replaceChildren(); actorSlot.hidden = true; }
        setText(titleText, name.length > 0 ? `${name.toUpperCase()} · PICK ALLY` : "TARGET");
        setAttribute(allyTray, "aria-label",
          name.length > 0 ? `${name}: choose party target` : "Choose party target");
      }
      const view = describeSelectedAllyTarget(selected);
      const key = `${view.visible ? 1 : 0}|${view.tagKind ?? ""}|${view.tag ?? ""}|${view.text}`;
      if (key === lastDetailKey) return;
      lastDetailKey = key;
      detail.hidden = !view.visible;
      detailTag.hidden = view.tag === null;
      setText(detailTag, view.tag ?? "");
      for (const k of ALLY_TAG_KINDS) detailTag.classList.toggle(`is-${k}`, view.tagKind === k);
      setText(detailText, view.text);
    },
  };
}

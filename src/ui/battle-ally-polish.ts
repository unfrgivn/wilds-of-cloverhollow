import "./battle-ally-polish.css";
import { isPartyCastId, type BattleAllyTargetItem, type PartyCastId } from "./battle-command-icons";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type AllyDetailTagKind = "revive" | "all" | "low" | "ready";
export type AllyDetailView = {
  visible: boolean; tag: string | null; tagKind: AllyDetailTagKind | null; text: string;
};
export type AllyHpProgress = { life: number; max: number; percent: number; low: boolean };
export type AllyTriageKind = "revive" | "hurt" | "full";
export type AllyTriageSummary = { label: string; kind: AllyTriageKind; ariaLabel: string };
export type AllyTrayActor = { id: string; name: string };
export type BattleAllyTrayPolish = {
  sync: (actor: AllyTrayActor | undefined, selected: BattleAllyTargetItem | undefined,
    items?: readonly BattleAllyTargetItem[]) => void;
};

const ALLY_TAG_KINDS: readonly AllyDetailTagKind[] = ["revive", "all", "low", "ready"];
const ALLY_TRIAGE_KINDS: readonly AllyTriageKind[] = ["revive", "hurt", "full"];

function resolveAllyActorCast(actor?: AllyTrayActor): PartyCastId | null {
  if (actor === undefined) return null;
  for (const raw of [actor.id, actor.name]) {
    const key = raw.trim().toLowerCase();
    if (isPartyCastId(key)) return key;
  }
  return null;
}

/** Parses an Ally Target row's HP detail into inline progressbar bounds (`null` for All/Back). */
export function parseAllyHpProgress(detail: string, resting?: boolean): AllyHpProgress | null {
  const m = /\bHP\s+(\d+)\s*\/\s*(\d+)\b/i.exec(detail);
  if (resting === true) {
    return { life: 0, max: m?.[2] !== undefined ? Math.max(1, Number(m[2])) : 1, percent: 0,
      low: true };
  }
  if (m?.[1] === undefined || m[2] === undefined) return null;
  const max = Number(m[2]);
  if (max <= 0) return null;
  const life = Math.max(0, Math.min(max, Number(m[1])));
  return { life, max, percent: Math.round((life / max) * 100), low: life <= 1 || life * 2 <= max };
}

/** Summarizes resting/hurt party triage status across individual Ally Target rows. */
export function summarizeAllyTriage(
  items: readonly BattleAllyTargetItem[] | undefined,
): AllyTriageSummary | null {
  if (items === undefined) return null;
  let allies = 0; let resting = 0; let hurt = 0;
  for (const item of items) {
    if (item.id === "all" || item.id === "back") continue;
    allies += 1;
    if (item.resting === true) { resting += 1; continue; }
    const hp = parseAllyHpProgress(item.detail, false);
    if (hp !== null && hp.life < hp.max) hurt += 1;
  }
  if (allies === 0) return null;
  if (resting > 0) return { label: `☕ ${resting} Resting`, kind: "revive",
    ariaLabel: `${resting} resting friend${resting === 1 ? "" : "s"} need revival` };
  if (hurt > 0) return { label: `♥ ${hurt} Hurt`, kind: "hurt",
    ariaLabel: `${hurt} injured friend${hurt === 1 ? "" : "s"}` };
  return { label: "✓ All Full", kind: "full", ariaLabel: "All active friends at full HP" };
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
  const hp = parseAllyHpProgress(d);
  if (hp !== null && hp.life > 0 && hp.low) {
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
  const triagePill = element("span", "battle-ally-triage-pill");
  setAttribute(triagePill, "role", "status"); triagePill.hidden = true;
  allyTitle.replaceChildren(actorSlot, titleText, triagePill);

  const detail = element("div", "battle-ally-detail");
  setAttribute(detail, "id", "battle-ally-detail"); setAttribute(detail, "role", "status");
  setAttribute(detail, "aria-live", "polite"); setAttribute(detail, "aria-atomic", "true");
  detail.hidden = true; setAttribute(allyTray, "aria-describedby", "battle-ally-detail");
  const detailTag = element("span", "battle-ally-detail-tag"); detailTag.hidden = true;
  const detailText = element("span", "battle-ally-detail-text");
  detail.append(detailTag, detailText); allyTray.append(detail);

  let preloaded = false; let lastActorKey = ""; let lastTriageKey = "-"; let lastDetailKey = "";
  return {
    sync: (actor, selected, items) => {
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
      const triage = summarizeAllyTriage(items);
      const triageKey = triage === null ? "" : `${triage.kind}|${triage.label}|${triage.ariaLabel}`;
      if (triageKey !== lastTriageKey) {
        lastTriageKey = triageKey;
        if (triage !== null) {
          triagePill.hidden = false;
          setText(triagePill, triage.label);
          setAttribute(triagePill, "aria-label", triage.ariaLabel);
          setAttribute(triagePill, "title", triage.ariaLabel);
          for (const k of ALLY_TRIAGE_KINDS) {
            triagePill.classList.toggle(`is-${k}`, triage.kind === k);
          }
        } else { triagePill.hidden = true; }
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

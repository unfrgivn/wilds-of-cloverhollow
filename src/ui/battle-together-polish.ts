import "./battle-together-polish.css";
import type { BattleMemberVitalsView } from "../core";
import type { BattlePortraitItem } from "./battle-portraits";
import { element, setAttribute } from "./dom";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

export type TogetherCastId = "fae" | "maddie" | "sue" | "jordan";

export type TogetherButtonPolish = {
  sync: (
    ready: boolean,
    portraits?: readonly Pick<BattlePortraitItem, "id">[],
    partyVitals?: readonly Pick<BattleMemberVitalsView, "id" | "resting">[],
  ) => { castIds: TogetherCastId[] };
};

const TOGETHER_CAST_ORDER: readonly TogetherCastId[] = ["fae", "maddie", "sue", "jordan"];
const TOGETHER_CAST_NAMES: Readonly<Record<TogetherCastId, string>> = {
  fae: "Fae", maddie: "Maddie", sue: "Sue", jordan: "Jordan",
};
const isTogetherCastId = (id: string): id is TogetherCastId =>
  id === "fae" || id === "maddie" || id === "sue" || id === "jordan";

/** Resolves active non-resting party members for `Together!` in canonical order (`["fae"]` min). */
export function resolveTogetherPartyCast(
  portraits: readonly Pick<BattlePortraitItem, "id">[],
  partyVitals?: readonly Pick<BattleMemberVitalsView, "id" | "resting">[],
): TogetherCastId[] {
  const resting = new Set<string>();
  const present = new Set<TogetherCastId>();
  for (const member of partyVitals ?? []) {
    const key = member.id.trim().toLowerCase();
    if (member.resting === true) resting.add(key);
    if (isTogetherCastId(key)) present.add(key);
  }
  for (const item of portraits) {
    const key = item.id.trim().toLowerCase();
    if (isTogetherCastId(key)) present.add(key);
  }
  if (!resting.has("fae")) present.add("fae");
  const active = TOGETHER_CAST_ORDER.filter((id) => present.has(id) && !resting.has(id));
  return active.length > 0 ? active : ["fae"];
}

/** Formats the live `Together!` combo preview tooltip / aria-label for the active cast. */
export function formatTogetherComboTooltip(
  castIds: readonly TogetherCastId[], keyHint: string,
): string {
  const hint = keyHint.trim();
  const suffix = hint.length > 0 ? ` (${hint})` : "";
  if (castIds.length >= 4) return `Together! · Cloverhollow Harmony${suffix}`;
  if (castIds.length === 3) return `Together! · 3-Friend Synergy${suffix}`;
  if (castIds.length === 2) {
    const names = castIds.map((id) => TOGETHER_CAST_NAMES[id]);
    return `Together! · ${names.join(" & ")} Synergy${suffix}`;
  }
  return `Together!${suffix}`;
}

/** Mounts overlapping smiling watercolor medallions inside `.battle-together-btn` (0-churn). */
export function createTogetherButtonPolish(togetherBtn: HTMLButtonElement): TogetherButtonPolish {
  const medallions = element("span", "battle-together-medallions");
  setAttribute(medallions, "aria-hidden", "true");
  medallions.hidden = true;
  const labelNode = togetherBtn.querySelector(".battle-action-label");
  if (labelNode !== null) togetherBtn.insertBefore(medallions, labelNode);
  else togetherBtn.append(medallions);

  let preloaded = false;
  let lastKey = "";
  let lastCast: TogetherCastId[] = ["fae"];

  return {
    sync: (ready, portraits, partyVitals) => {
      const castIds = resolveTogetherPartyCast(portraits ?? [], partyVitals);
      const key = `${ready ? "1" : "0"}|${castIds.join(",")}`;
      if (key !== lastKey) {
        lastKey = key; lastCast = castIds;
        togetherBtn.classList.toggle("is-synergy-ready", ready);
        togetherBtn.classList.toggle("is-quad-harmony", ready && castIds.length >= 4);
        setAttribute(togetherBtn, "data-together-cast", castIds.join(","));
        if (ready) {
          if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
          medallions.replaceChildren(createPortraitMedallionStack(castIds, "happy", {
            size: 18, className: "battle-together-stack",
          }));
          medallions.hidden = false;
        } else { medallions.hidden = true; medallions.replaceChildren(); }
      }
      return { castIds: lastCast };
    },
  };
}

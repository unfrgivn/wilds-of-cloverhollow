import "./skill-toast.css";
import type { PartySkillBookSummary, SkillBookActorId, SkillScope } from "../core/skills";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export const SKILL_TOAST_DURATION_MS = 4200;
export type SkillToastEntry = {
  id: string; actorId: SkillBookActorId; actorName: string; label: string;
  unlockLevel: number; magicCost: number; scope: SkillScope; summary: string; isTier3: boolean;
};
export type SkillToastProgress = { learned: number; total: number };
export type SkillToast = {
  enqueue: (entries: readonly SkillToastEntry[], progress?: SkillToastProgress) => void;
  clear: () => void; visible: () => boolean; currentId: () => string | null;
};
type QueuedSkill = { entry: SkillToastEntry; progress?: SkillToastProgress };

const ACTOR_ACCENTS: Readonly<Record<SkillBookActorId, string>> = {
  fae: "#d4749d", maddie: "#d9934c", sue: "#5ca8c9", jordan: "#6f9e62",
};

/** Formats the live party skill mastery pill (radiant golden star banner at full 20/20). */
export function formatSkillToastProgress(learned: number, total: number): string {
  return learned >= total && total > 0 ? `★ ${learned}/${total}!` : `${learned}/${total}`;
}

/** Formats a skill's target scope into a crisp player-facing chip label. */
export function formatSkillToastScope(scope: SkillScope): string {
  if (scope === "party") return "Party";
  if (scope === "all") return "All Foes";
  if (scope === "splash") return "Splash";
  return scope === "ricochet" ? "Ricochet" : "1 Foe";
}

/** Diffs two party skill books for newly learned skills (returns [] on null baseline). */
export function newlyLearnedSkillToasts(
  previous: PartySkillBookSummary | null, next: PartySkillBookSummary,
): SkillToastEntry[] {
  if (previous === null) return [];
  const before = new Set<string>();
  for (const actor of previous.actors) {
    if (actor.joined) for (const skill of actor.skills) if (skill.learned) before.add(skill.id);
  }
  const learned: SkillToastEntry[] = [];
  for (const actor of next.actors) {
    if (!actor.joined) continue;
    const total = actor.skills.length;
    actor.skills.forEach((skill, index) => {
      if (!skill.learned || before.has(skill.id)) return;
      learned.push({
        id: skill.id, actorId: actor.id, actorName: actor.name, label: skill.label,
        unlockLevel: skill.unlockLevel, magicCost: skill.mpCost, scope: skill.scope,
        summary: skill.summary, isTier3: total >= 5 && index === total - 1,
      });
    });
  }
  return learned;
}

/** Die-cut celebration toast announcing newly learned Party Skills & Tier-3 Ultimates. */
export function createSkillToast(root: HTMLElement): SkillToast {
  const toast = element("div", "sticker-ui skill-toast is-interactive", root);
  toast.setAttribute("role", "status"); toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true"); setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss"); toast.hidden = true;

  const emblemWrap = element("span", "skill-toast-emblem", toast);
  const copy = element("span", "skill-toast-copy", toast);
  const head = element("span", "skill-toast-head", copy);
  const eyebrow = element("span", "skill-toast-eyebrow", head);
  const count = element("span", "skill-toast-count", head); count.hidden = true;
  const main = element("span", "skill-toast-main", copy);
  const title = element("span", "skill-toast-title", main);
  const owner = element("span", "skill-toast-owner", main);
  const meta = element("span", "skill-toast-meta", copy);
  const mpChip = element("span", "skill-toast-chip is-mp", meta);
  const scopeChip = element("span", "skill-toast-chip is-scope", meta);
  const summary = element("span", "skill-toast-summary", meta);

  const queue: QueuedSkill[] = [];
  let active: SkillToastEntry | null = null;
  let timer: number | null = null;
  let preloaded = false;

  const clearTimer = (): void => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
  };
  const isBlocked = (): boolean => {
    const d = toast.ownerDocument.documentElement.dataset;
    return d.discovery === "open" || d.cutscene === "open" || d.battle === "open";
  };
  const scheduleDismiss = (): void => {
    clearTimer();
    if (isBlocked()) {
      timer = window.setTimeout(() => { timer = null; scheduleDismiss(); }, 250); return;
    }
    timer = window.setTimeout(() => {
      timer = null; if (isBlocked()) scheduleDismiss(); else showNext();
    }, SKILL_TOAST_DURATION_MS);
  };
  const hideNow = (): void => {
    active = null; toast.hidden = true; toast.classList.remove("is-tier3");
    toast.removeAttribute("data-skill-id"); toast.removeAttribute("data-actor");
    emblemWrap.replaceChildren(); count.hidden = true; count.classList.remove("is-complete");
    setText(eyebrow, ""); setText(count, ""); setText(title, ""); setText(owner, "");
    setText(mpChip, ""); setText(scopeChip, ""); setText(summary, "");
  };
  const showNext = (): void => {
    clearTimer();
    const next = queue.shift();
    if (next === undefined) { hideNow(); return; }
    const { entry, progress } = next;
    if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
    active = entry;
    setAttribute(toast, "data-skill-id", entry.id);
    setAttribute(toast, "data-actor", entry.actorId);
    toast.classList.toggle("is-tier3", entry.isTier3);
    emblemWrap.replaceChildren(createPortraitMedallion(
      entry.actorId, entry.isTier3 ? "determined" : "happy",
      { size: 34, className: "skill-toast-medallion",
        accent: entry.isTier3 ? "#d4941e" : ACTOR_ACCENTS[entry.actorId] },
    ));
    setText(eyebrow, entry.isTier3 ? "★ TIER-3 ULTIMATE!" : "✦ NEW SKILL LEARNED!");
    if (progress !== undefined && progress.total > 0) {
      setText(count, formatSkillToastProgress(progress.learned, progress.total));
      count.classList.toggle("is-complete", progress.learned >= progress.total);
      count.hidden = false;
    } else { count.hidden = true; count.classList.remove("is-complete"); setText(count, ""); }
    setText(title, entry.isTier3 ? `${entry.label} ★` : entry.label);
    setText(owner, `${entry.actorName} · Lv ${entry.unlockLevel}`);
    setText(mpChip, entry.magicCost > 0 ? `${entry.magicCost} MP` : "Free");
    mpChip.classList.toggle("is-free", entry.magicCost <= 0);
    setText(scopeChip, formatSkillToastScope(entry.scope)); setText(summary, entry.summary);
    toast.hidden = false; scheduleDismiss();
  };
  toast.addEventListener("click", (event) => {
    if (!toast.hidden && active !== null) { event.stopPropagation(); showNext(); }
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || active === null || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); showNext();
    }
  });
  const enqueue = (entries: readonly SkillToastEntry[], progress?: SkillToastProgress): void => {
    for (const entry of entries) {
      if (active?.id !== entry.id && !queue.some((item) => item.entry.id === entry.id)) {
        queue.push({ entry, progress });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };
  return {
    enqueue, clear: () => { clearTimer(); queue.length = 0; hideNow(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}

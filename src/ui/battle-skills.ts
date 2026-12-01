import "./battle-skill-polish.css";
import type { FeelingId } from "../core";
import {
  formatBattleOptionTooltip, type BattleSkillItem, type SkillTrayRenderView,
} from "./battle-command-icons";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, icon } from "./icons";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export {
  commandIcon, commandIconMarkup, skillsCommandIconMarkup,
  type BattleSkillItem, type SkillTrayRenderView,
} from "./battle-command-icons";

type SkillActorCast = "fae" | "maddie" | "sue" | "jordan";
function resolveSkillActorCast(actorId?: string, actorName?: string): SkillActorCast | null {
  for (const raw of [actorId, actorName]) {
    const key = raw?.trim().toLowerCase();
    if (key === "fae" || key === "maddie" || key === "sue" || key === "jordan") return key;
  }
  return null;
}

/** Formats the acting friend's live MP meter pill (`✦ N/M MP`) for the Skill Tray header. */
export function formatSkillTrayMpPill(
  mp: number | undefined, mpMax: number | undefined,
): string | null {
  if (mp === undefined || mpMax === undefined || !Number.isFinite(mp) || !Number.isFinite(mpMax) ||
    mpMax <= 0) return null;
  const safeMax = Math.max(1, Math.floor(mpMax));
  const safeMp = Math.max(0, Math.min(safeMax, Math.floor(mp)));
  return `✦ ${safeMp}/${safeMax} MP`;
}

function isTier3BattleSkill(id: string): boolean {
  return id === "skill:prism-lullaby" || id === "skill:sunbeam-nap" ||
    id === "skill:bubble-reef-chorus" || id === "skill:trailblazer-campfire";
}

/** Screen-reader label for a Battle Skill Tray option button (`Attack` / `Spell` / `Back`). */
export function formatSkillOptionLabel(item: BattleSkillItem): string {
  if (item.id === "back") return "Back to battle commands";
  const baseKind = item.kind === "spell" ? "Spell" : "Attack";
  const kindLabel = isTier3BattleSkill(item.id) ? `Tier-3 ${baseKind}` : baseKind;
  const detail = item.detail.trim();
  const reason = item.disabled ? (item.disabledReason ?? "Not ready") : null;
  const normReason = reason?.toLowerCase().replace(/[()]/g, "") ?? "";
  const normDetail = detail.toLowerCase().replace(/[()]/g, "");
  const showDetail = detail.length > 0 && (reason === null || !normReason.includes(normDetail));
  const head = showDetail
    ? `${item.label}, ${kindLabel}, ${detail}` : `${item.label}, ${kindLabel}`;
  const desc = item.description.trim();
  const status = reason !== null
    ? (desc.length > 0 ? `Unavailable: ${reason}. ${desc}` : `Unavailable: ${reason}.`)
    : item.feeling !== null
      ? (desc.length > 0 ? `Matches feeling! ${desc}` : "Matches feeling!")
      : desc;
  return status.length > 0 ? `${head} — ${status}` : head;
}

/** Concise preview line shown under the battle prompt for the highlighted skill tray row. */
export function skillTrayPreview(item: BattleSkillItem, feelingLabel: string | null): string {
  if (item.id === "back") return "Return to the main battle menu.";
  if (item.disabled) return `${item.description} (${item.disabledReason ?? "Not ready"}.)`;
  if (item.feeling !== null && feelingLabel !== null)
    return `${item.description} Matches ${feelingLabel}!`;
  return item.description;
}

type SkillButton = {
  button: HTMLButtonElement; kind: HTMLSpanElement; name: HTMLSpanElement;
  badge: { node: HTMLSpanElement; feeling: FeelingId | null }; cost: HTMLSpanElement;
};
export type BattleSkillTray = {
  render: (view: SkillTrayRenderView) => void; pickByIndex: (index: number) => boolean;
};

/** Mounts the Battle Skill Tray listbox (`Attack` / `Spell` pills, feeling badge, MP/rest cost). */
export function createSkillTray(
  root: HTMLElement, onChoose: (index: number) => void,
): BattleSkillTray {
  const tray = element("div", "battle-skill-tray");
  tray.setAttribute("role", "listbox"); tray.setAttribute("aria-label", "Character skills");
  tray.hidden = true;
  const title = element("div", "battle-skill-title");
  title.setAttribute("aria-live", "polite"); title.setAttribute("aria-atomic", "true");
  const medallionSlot = element("span", "battle-skill-medallion-slot");
  medallionSlot.setAttribute("aria-hidden", "true"); medallionSlot.hidden = true;
  const titleText = element("span", "battle-skill-title-text");
  titleText.textContent = "SKILLS & SPELLS";
  const mpPill = element("span", "battle-skill-mp-pill");
  setAttribute(mpPill, "role", "meter"); setAttribute(mpPill, "aria-valuemin", "0");
  mpPill.hidden = true;
  title.append(medallionSlot, titleText, mpPill);
  const list = element("div", "battle-skill-list");
  const detail = element("div", "battle-skill-detail");
  setAttribute(detail, "id", "battle-skill-detail"); setAttribute(detail, "role", "status");
  setAttribute(detail, "aria-live", "polite"); setAttribute(detail, "aria-atomic", "true");
  detail.hidden = true; setAttribute(tray, "aria-describedby", "battle-skill-detail");
  tray.append(title, list, detail); root.append(tray);

  const buttons: SkillButton[] = [];
  let wasOpen = false, lastSelected = -1, lastActorCast: SkillActorCast | null = null;
  const addButton = (index: number): SkillButton => {
    const button = element("button", "battle-skill-item");
    button.type = "button"; button.setAttribute("role", "option");
    const kind = element("span", "battle-skill-kind"), name = element("span", "battle-skill-name");
    const badge = element("span", "battle-skill-badge"); badge.hidden = true;
    const cost = element("span", "battle-skill-cost");
    button.append(kind, name, badge, cost);
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") !== "true") onChoose(index);
    });
    list.append(button);
    return { button, kind, name, badge: { node: badge, feeling: null }, cost };
  };

  return {
    render: (view) => {
      if (view === null) {
        tray.hidden = true; detail.hidden = true; mpPill.hidden = true; setText(detail, "");
        wasOpen = false; lastSelected = -1; return;
      }
      if (!wasOpen) void preloadPortraitMedallions();
      tray.hidden = false;
      const actorCast = resolveSkillActorCast(view.actorId, view.actorName);
      if (actorCast !== lastActorCast) {
        lastActorCast = actorCast;
        if (actorCast !== null) {
          medallionSlot.replaceChildren(createPortraitMedallion(actorCast, "determined",
            { size: 22, className: "battle-skill-actor-medallion" }));
          medallionSlot.hidden = false;
        } else { medallionSlot.replaceChildren(); medallionSlot.hidden = true; }
      }
      const actorName = view.actorName?.trim();
      const hasActor = actorName !== undefined && actorName.length > 0;
      const labelName = hasActor ? actorName : "Character";
      setText(titleText, hasActor ? `${actorName.toUpperCase()}'S SKILLS` : "SKILLS & SPELLS");
      setAttribute(tray, "aria-label", hasActor ? `${actorName}'s skills` : "Character skills");
      const mpText = formatSkillTrayMpPill(view.actorMp, view.actorMpMax);
      if (mpText !== null && view.actorMp !== undefined && view.actorMpMax !== undefined) {
        const safeMax = Math.max(1, Math.floor(view.actorMpMax));
        const safeMp = Math.max(0, Math.min(safeMax, Math.floor(view.actorMp)));
        const mpLabel = `${labelName} Magic: ${safeMp} of ${safeMax} MP`;
        mpPill.hidden = false; mpPill.classList.toggle("is-low", safeMp === 0);
        setAttribute(mpPill, "aria-valuemax", String(safeMax));
        setAttribute(mpPill, "aria-valuenow", String(safeMp));
        setAttribute(mpPill, "aria-valuetext", `${safeMp}/${safeMax} MP`);
        setAttribute(mpPill, "aria-label", mpLabel); setAttribute(mpPill, "title", mpLabel);
        setText(mpPill, mpText);
      } else { mpPill.hidden = true; }
      while (buttons.length < view.items.length) buttons.push(addButton(buttons.length));
      while (buttons.length > view.items.length) buttons.pop()?.button.remove();
      view.items.forEach((item, index) => {
        const entry = buttons[index];
        if (entry === undefined) return;
        const isBack = item.id === "back", isTier3 = !isBack && isTier3BattleSkill(item.id);
        const kindKey = isBack ? "back" : (item.kind ?? "attack");
        setAttribute(entry.button, "data-skill", item.id);
        setAttribute(entry.button, "data-skill-kind", kindKey);
        if (isTier3) setAttribute(entry.button, "data-tier", "3");
        else entry.button.removeAttribute("data-tier");
        setAttribute(entry.button, "aria-selected", String(index === view.selected));
        setAttribute(entry.button, "aria-disabled", String(item.disabled));
        setAttribute(entry.button, "aria-label", formatSkillOptionLabel(item));
        setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"
          : formatBattleOptionTooltip(
            item.label, index, item.detail, item.disabledReason ?? item.description,
          ));
        entry.button.classList.toggle("is-back", isBack);
        entry.button.classList.toggle("is-tier3", isTier3);
        entry.button.classList.toggle("is-disabled", item.disabled);
        entry.button.classList.toggle("is-match",
          !isBack && !item.disabled && item.feeling !== null);
        setText(entry.name, item.label);
        if (isBack) {
          entry.kind.hidden = true; entry.cost.hidden = true;
          if (entry.badge.feeling !== null || !entry.badge.node.hidden) {
            entry.badge.node.hidden = true; entry.badge.node.replaceChildren();
            entry.badge.feeling = null;
          }
          return;
        }
        const kindValue = item.kind === "spell" ? "spell" : "attack";
        const kindText = kindValue === "spell" ? "Spell" : "Attack";
        entry.kind.hidden = false;
        setText(entry.kind, isTier3 ? `★ ${kindText}` : kindText);
        setAttribute(entry.kind, "data-kind", kindValue);
        entry.cost.hidden = item.detail.length === 0;
        setText(entry.cost, item.detail);
        entry.cost.classList.toggle("is-mp", !item.disabled && item.mpCost > 0);
        entry.cost.classList.toggle("is-disabled", item.disabled);
        if (entry.badge.feeling !== item.feeling) {
          entry.badge.node.hidden = item.feeling === null;
          entry.badge.node.replaceChildren(
            ...(item.feeling === null ? [] : [icon(feelingMarkup[item.feeling], "battle-icon")]),
          );
          entry.badge.feeling = item.feeling;
        }
      });
      const selectedItem = view.items[view.selected];
      const detailText = selectedItem === undefined ? "" : skillTrayPreview(selectedItem, null);
      detail.hidden = detailText.length === 0;
      setText(detail, detailText);
      if (!wasOpen || view.selected !== lastSelected)
        buttons[view.selected]?.button.scrollIntoView({ block: "nearest" });
      wasOpen = true; lastSelected = view.selected;
    },
    pickByIndex: (index) => {
      if (tray.hidden || index < 0) return false;
      const entry = buttons[index];
      if (entry === undefined || entry.button.hidden) return false;
      entry.button.click();
      return true;
    },
  };
}

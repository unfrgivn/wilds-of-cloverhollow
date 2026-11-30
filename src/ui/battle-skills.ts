import "./battle-skill-polish.css";
import type { FeelingId, SkillKind, SkillRole, SkillScope } from "../core";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, icon } from "./icons";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type BattleSkillItem = {
  id: string;
  label: string;
  kind: SkillKind | null;
  role: SkillRole | null;
  mpCost: number;
  restTurns: number;
  targetScope: SkillScope;
  disabled: boolean;
  disabledReason: string | null;
  detail: string;
  feeling: FeelingId | null;
  description: string;
};

export type SkillTrayRenderView = {
  items: readonly BattleSkillItem[];
  selected: number;
  actorId?: string;
  actorName?: string;
} | null;

type SkillActorCast = "fae" | "maddie" | "sue" | "jordan";

function resolveSkillActorCast(actorId?: string, actorName?: string): SkillActorCast | null {
  for (const raw of [actorId, actorName]) {
    const key = raw?.trim().toLowerCase();
    if (key === "fae" || key === "maddie" || key === "sue" || key === "jordan") return key;
  }
  return null;
}

/** Crisp zero-`<text>` 20x20 inline SVG spellbook + starburst icon for the `Skills` command. */
export const skillsCommandIconMarkup =
  '<path d="M2.6 15.6 V7.6 C4.8 6.6 7.8 6.8 10 8.2 C12.2 6.8 15.2 6.6 17.4 7.6 ' +
  'V15.6 C15.2 14.6 12.2 14.8 10 16.2 C7.8 14.8 4.8 14.6 2.6 15.6 Z" ' +
  'fill="#9ecaf2" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M10 8.2 V16.2" fill="none" stroke="#47321f" stroke-width="1.3" ' +
  'stroke-linecap="round"/>' +
  '<path d="M10 1.8 L11.1 4.6 L14 5.7 L11.1 6.8 L10 9.6 L8.9 6.8 L6 5.7 L8.9 4.6 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="1.15" stroke-linejoin="round"/>' +
  '<circle cx="15.6" cy="4.2" r="1.1" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>';

export const commandIconMarkup: Readonly<Record<string, string>> = {
  soothe:
    '<path d="M8.5 14.2 V5.2 L16.2 3.4 V12.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<ellipse cx="6.2" cy="14.4" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>' +
    '<ellipse cx="14" cy="12.6" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>',
  play:
    '<ellipse cx="10" cy="13.2" rx="4.4" ry="3.4" fill="#f4b37c" stroke="#47321f" ' +
    'stroke-width="1.4"/>' +
    '<circle cx="5.2" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="6.2" r="2" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="14.8" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>',
  cast:
    '<path d="M3.2 16.6 L11.4 8.4" fill="none" stroke="#47321f" stroke-width="1.8" ' +
    'stroke-linecap="round"/>' +
    '<path d="M13.6 2.6 L14.9 6 L18.4 7.2 L14.9 8.4 L13.6 11.8 L12.3 8.4 ' +
    'L8.8 7.2 L12.3 6 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.2" ' +
    'stroke-linejoin="round"/>',
  juggle:
    '<path d="M3.6 14.2 C5.2 6.8 14.8 6.8 16.4 14.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-dasharray="2 2.2" stroke-linecap="round"/>' +
    '<circle cx="4.6" cy="14.2" r="2.6" fill="#f3a5be" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="5.6" r="2.6" fill="#f6cf4f" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="15.4" cy="14.2" r="2.6" fill="#9bd5cb" stroke="#47321f" stroke-width="1.3"/>',
  recover:
    '<path d="M4.2 15.2 C4.6 7.8 10.2 3.8 16.4 3.8 C15.8 10.2 11.8 15.4 4.2 15.2 Z" ' +
    'fill="#9bd58c" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M4.8 14.8 C8 11.8 11.4 8.8 14.4 6.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M14.8 11.2 L15.6 13 L17.4 13.8 L15.6 14.6 L14.8 16.4 L14 14.6 ' +
    'L12.2 13.8 L14 13 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1" ' +
    'stroke-linejoin="round"/>',
  snack:
    '<path d="M10 6.2 C6.4 5.4 3.8 8.2 4.4 12.2 C5 15.8 7.8 17.6 10 16.4 ' +
    'C12.2 17.6 15 15.8 15.6 12.2 C16.2 8.2 13.6 5.4 10 6.2 Z" ' +
    'fill="#ef8fa6" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 6.2 C10.2 4.2 11.4 3 13 2.8" fill="none" stroke="#47321f" ' +
    'stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M10.4 5.4 C12.2 3.2 14.6 3.4 15.4 5 C13.6 6.2 11.8 6.2 10.4 5.4 Z" ' +
    'fill="#97c982" stroke="#47321f" stroke-width="1.1" stroke-linejoin="round"/>',
  talk:
    '<path d="M3.2 9.4 C3.2 5.8 6.2 3.6 10 3.6 C13.8 3.6 16.8 5.8 16.8 9.4 ' +
    'C16.8 12.8 13.8 15 10 15 L6.8 17 L7.2 14.4 C4.8 13.6 3.2 11.8 3.2 9.4 Z" ' +
    'fill="#fff3c4" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 12.2 C7.8 10.6 7.2 9.4 7.6 8.3 C8.1 7.2 9.2 7.2 10 8.3 ' +
    'C10.8 7.2 11.9 7.2 12.4 8.3 C12.8 9.4 12.2 10.6 10 12.2 Z" fill="#ef8fa6"/>',
  run:
    '<path d="M3.2 8 H12.4 C15.2 8 16.4 5.4 14.4 4.2 C12.8 3.2 11.4 4.4 11.8 5.8" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>' +
    '<path d="M4.8 12.6 H14.8 C17 12.6 17.6 15.2 15.8 16.2 C14.4 17 13 15.8 13.6 14.6" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>',
  skills: skillsCommandIconMarkup,
};

const fallbackCommandMarkup =
  '<path d="M10 2.4 L12.2 7.8 L17.6 10 L12.2 12.2 L10 17.6 L7.8 12.2 L2.4 10 L7.8 7.8 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="1.3" stroke-linejoin="round"/>';

export function commandIcon(commandId: string): SVGSVGElement {
  return icon(commandIconMarkup[commandId] ?? fallbackCommandMarkup, "battle-command-icon");
}

function isTier3BattleSkill(id: string): boolean {
  return (
    id === "skill:prism-lullaby" ||
    id === "skill:sunbeam-nap" ||
    id === "skill:bubble-reef-chorus" ||
    id === "skill:trailblazer-campfire"
  );
}

/** Screen-reader label for a Battle Skill Tray option button (`Attack` / `Spell` / `Back`). */
export function formatSkillOptionLabel(item: BattleSkillItem): string {
  if (item.id === "back") return "Back to battle commands";
  const baseKind = item.kind === "spell" ? "Spell" : "Attack";
  const kindLabel = isTier3BattleSkill(item.id) ? `Tier-3 ${baseKind}` : baseKind;
  const detail = item.detail.trim();
  const reason = item.disabled ? (item.disabledReason ?? "Not ready") : null;
  const normalizedReason = reason?.toLowerCase().replace(/[()]/g, "") ?? "";
  const normalizedDetail = detail.toLowerCase().replace(/[()]/g, "");
  const showDetail = detail.length > 0 &&
    (reason === null || !normalizedReason.includes(normalizedDetail));
  const head = showDetail
    ? `${item.label}, ${kindLabel}, ${detail}`
    : `${item.label}, ${kindLabel}`;
  const description = item.description.trim();
  let status: string;
  if (reason !== null) {
    status = description.length > 0
      ? `Unavailable: ${reason}. ${description}`
      : `Unavailable: ${reason}.`;
  } else if (item.feeling !== null) {
    status = description.length > 0 ? `Matches feeling! ${description}` : "Matches feeling!";
  } else {
    status = description;
  }
  return status.length > 0 ? `${head} — ${status}` : head;
}

/** Concise preview line shown under the battle prompt for the highlighted skill tray row. */
export function skillTrayPreview(item: BattleSkillItem, feelingLabel: string | null): string {
  if (item.id === "back") return "Return to the main battle menu.";
  if (item.disabled) {
    return `${item.description} (${item.disabledReason ?? "Not ready"}.)`;
  }
  if (item.feeling !== null && feelingLabel !== null) {
    return `${item.description} Matches ${feelingLabel}!`;
  }
  return item.description;
}

type SkillButton = {
  button: HTMLButtonElement;
  kind: HTMLSpanElement;
  name: HTMLSpanElement;
  badge: { node: HTMLSpanElement; feeling: FeelingId | null };
  cost: HTMLSpanElement;
};

export type BattleSkillTray = {
  render: (view: SkillTrayRenderView) => void;
  pickByIndex: (index: number) => boolean;
};

/** Mounts the Battle Skill Tray listbox (`Attack` / `Spell` pills, feeling badge, MP/rest cost). */
export function createSkillTray(
  root: HTMLElement,
  onChoose: (index: number) => void,
): BattleSkillTray {
  const tray = element("div", "battle-skill-tray");
  tray.setAttribute("role", "listbox");
  tray.setAttribute("aria-label", "Character skills");
  tray.hidden = true;
  const title = element("div", "battle-skill-title");
  title.setAttribute("aria-live", "polite");
  title.setAttribute("aria-atomic", "true");
  const medallionSlot = element("span", "battle-skill-medallion-slot");
  medallionSlot.setAttribute("aria-hidden", "true");
  medallionSlot.hidden = true;
  const titleText = element("span", "battle-skill-title-text");
  titleText.textContent = "SKILLS & SPELLS";
  title.append(medallionSlot, titleText);
  const list = element("div", "battle-skill-list");
  const detail = element("div", "battle-skill-detail");
  setAttribute(detail, "id", "battle-skill-detail");
  setAttribute(detail, "role", "status");
  setAttribute(detail, "aria-live", "polite");
  setAttribute(detail, "aria-atomic", "true");
  detail.hidden = true;
  setAttribute(tray, "aria-describedby", "battle-skill-detail");
  tray.append(title, list, detail);
  root.append(tray);

  const buttons: SkillButton[] = [];
  let wasOpen = false;
  let lastSelected = -1;
  let lastActorCast: SkillActorCast | null = null;
  const addButton = (index: number): SkillButton => {
    const button = element("button", "battle-skill-item");
    button.type = "button";
    button.setAttribute("role", "option");
    const kind = element("span", "battle-skill-kind");
    const name = element("span", "battle-skill-name");
    const badge = element("span", "battle-skill-badge");
    badge.hidden = true;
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
        tray.hidden = true;
        detail.hidden = true;
        setText(detail, "");
        wasOpen = false;
        lastSelected = -1;
        return;
      }
      if (!wasOpen) void preloadPortraitMedallions();
      tray.hidden = false;
      const actorCast = resolveSkillActorCast(view.actorId, view.actorName);
      if (actorCast !== lastActorCast) {
        lastActorCast = actorCast;
        if (actorCast !== null) {
          medallionSlot.replaceChildren(
            createPortraitMedallion(actorCast, "determined", {
              size: 22,
              className: "battle-skill-actor-medallion",
            }),
          );
          medallionSlot.hidden = false;
        } else {
          medallionSlot.replaceChildren();
          medallionSlot.hidden = true;
        }
      }
      const actorName = view.actorName?.trim();
      if (actorName !== undefined && actorName.length > 0) {
        setText(titleText, `${actorName.toUpperCase()}'S SKILLS`);
        setAttribute(tray, "aria-label", `${actorName}'s skills`);
      } else {
        setText(titleText, "SKILLS & SPELLS");
        setAttribute(tray, "aria-label", "Character skills");
      }
      while (buttons.length < view.items.length) buttons.push(addButton(buttons.length));
      while (buttons.length > view.items.length) buttons.pop()?.button.remove();
      view.items.forEach((item, index) => {
        const entry = buttons[index];
        if (entry === undefined) return;
        const isBack = item.id === "back";
        const isTier3 = !isBack && isTier3BattleSkill(item.id);
        const kindKey = isBack ? "back" : (item.kind ?? "attack");
        setAttribute(entry.button, "data-skill", item.id);
        setAttribute(entry.button, "data-skill-kind", kindKey);
        if (isTier3) setAttribute(entry.button, "data-tier", "3");
        else entry.button.removeAttribute("data-tier");
        setAttribute(entry.button, "aria-selected", String(index === view.selected));
        setAttribute(entry.button, "aria-disabled", String(item.disabled));
        setAttribute(entry.button, "aria-label", formatSkillOptionLabel(item));
        setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"
          : index < 6 ? `${item.label} (${index + 1})` : item.label);
        entry.button.classList.toggle("is-back", isBack);
        entry.button.classList.toggle("is-tier3", isTier3);
        entry.button.classList.toggle("is-disabled", item.disabled);
        entry.button.classList.toggle(
          "is-match",
          !isBack && !item.disabled && item.feeling !== null,
        );
        setText(entry.name, item.label);
        if (isBack) {
          entry.kind.hidden = true;
          entry.cost.hidden = true;
          if (entry.badge.feeling !== null || !entry.badge.node.hidden) {
            entry.badge.node.hidden = true;
            entry.badge.node.replaceChildren();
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
      if (!wasOpen || view.selected !== lastSelected) {
        buttons[view.selected]?.button.scrollIntoView({ block: "nearest" });
      }
      wasOpen = true;
      lastSelected = view.selected;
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

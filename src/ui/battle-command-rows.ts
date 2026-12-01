import { parseAllyHpProgress } from "./battle-ally-polish";
import {
  allyTargetPortraitExpression, formatAllyTargetLabel, formatBattleOptionTooltip, isPartyCastId,
  type BattleAllyTargetItem, type BattleTreatItem,
} from "./battle-command-icons";
import { element, setAttribute, setStyle, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import { createPortraitMedallion, createPortraitMedallionStack } from "./portrait-medallion";
import type { ExpressionCastId } from "./portraits";

export type TreatButton = {
  button: HTMLButtonElement; name: HTMLSpanElement; count: HTMLSpanElement; fav: HTMLSpanElement;
};
export type AllyTargetButton = {
  button: HTMLButtonElement; avatar: HTMLSpanElement; avatarKey: string;
  name: HTMLSpanElement; detail: HTMLElement;
  hpBar: HTMLSpanElement; hpFill: HTMLSpanElement;
};
export type BattleTreatTrayView = { items: BattleTreatItem[]; selected: number };

function addTreatButton(
  trayList: HTMLElement, index: number, choose: (index: number) => void,
): TreatButton {
  const button = element("button", "battle-treat-item");
  button.type = "button";
  button.setAttribute("role", "option");
  const name = element("span", "battle-treat-name");
  const fav = element("span", "battle-treat-fav");
  const favHeart = icon(heartMarkup, "battle-treat-heart");
  const favText = element("span", "battle-treat-fav-text");
  favText.textContent = "Fav!";
  fav.append(favHeart, favText);
  fav.hidden = true;
  const count = element("span", "battle-treat-count");
  button.append(name, fav, count);
  button.addEventListener("click", () => choose(index));
  trayList.append(button);
  return { button, name, count, fav };
}

function addAllyButton(
  allyList: HTMLElement, index: number, choose: (index: number) => void,
): AllyTargetButton {
  const button = element("button", "battle-treat-item battle-ally-target-item");
  button.type = "button";
  button.setAttribute("role", "option");
  const avatar = element("span", "battle-ally-avatar");
  avatar.setAttribute("aria-hidden", "true");
  avatar.hidden = true;
  const copy = element("span", "battle-ally-target-copy");
  const name = element("span", "battle-treat-name");
  const detail = element("small", "battle-ally-target-detail");
  const hpBar = element("span", "battle-ally-hp-bar");
  setAttribute(hpBar, "role", "progressbar");
  setAttribute(hpBar, "aria-valuemin", "0");
  hpBar.hidden = true;
  const hpFill = element("span", "battle-ally-hp-fill");
  setAttribute(hpFill, "aria-hidden", "true");
  hpBar.append(hpFill);
  copy.append(name, detail, hpBar);
  button.append(avatar, copy);
  button.addEventListener("click", () => { if (!button.disabled) choose(index); });
  allyList.append(button);
  return { button, avatar, avatarKey: "", name, detail, hpBar, hpFill };
}

export function syncTreatTrayRows(
  trayList: HTMLElement,
  buttons: TreatButton[],
  choose: (index: number) => void,
  trayView: BattleTreatTrayView,
): void {
  while (buttons.length < trayView.items.length) {
    buttons.push(addTreatButton(trayList, buttons.length, choose));
  }
  while (buttons.length > trayView.items.length) buttons.pop()?.button.remove();
  trayView.items.forEach((item, index) => {
    const entry = buttons[index];
    if (entry === undefined) return;
    const isBack = item.id === "back";
    setText(entry.name, item.label);
    setText(entry.count,
      isBack ? "" : item.revives === true ? `Revives · ×${item.count}` : `×${item.count}`);
    entry.count.hidden = isBack;
    entry.fav.hidden = !item.favourite;
    entry.button.classList.toggle("is-back", isBack);
    entry.button.classList.toggle("is-revive", item.revives === true);
    entry.button.classList.toggle("is-favourite", item.favourite);
    setAttribute(entry.button, "data-treat", item.id);
    setAttribute(entry.button, "aria-selected", String(index === trayView.selected));
    setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"
      : formatBattleOptionTooltip(
        item.label, index,
        item.favourite ? "♥ Favourite" : item.revives ? "Revives friend" : null, item.description,
      ));
  });
}

export function syncAllyTargetRows(
  allyList: HTMLElement,
  buttons: AllyTargetButton[],
  choose: (index: number) => void,
  allyView: readonly BattleAllyTargetItem[],
): void {
  while (buttons.length < allyView.length) {
    buttons.push(addAllyButton(allyList, buttons.length, choose));
  }
  while (buttons.length > allyView.length) buttons.pop()?.button.remove();
  const stackIds: ExpressionCastId[] = [];
  for (const candidate of allyView) {
    if (isPartyCastId(candidate.id) && stackIds.length < 2) stackIds.push(candidate.id);
  }
  allyView.forEach((item, index) => {
    const entry = buttons[index];
    if (entry === undefined) return;
    const isBack = item.id === "back";
    if (isPartyCastId(item.id)) {
      const expr = allyTargetPortraitExpression(item);
      const nextKey = `single:${item.id}:${expr}`;
      if (entry.avatarKey !== nextKey) {
        entry.avatar.replaceChildren(createPortraitMedallion(item.id, expr, {
          size: 26, className: "battle-ally-portrait",
        }));
        entry.avatarKey = nextKey;
      }
      entry.avatar.hidden = false;
    } else if (item.id === "all" && stackIds.length > 0) {
      const nextKey = `stack:${stackIds.join(",")}`;
      if (entry.avatarKey !== nextKey) {
        entry.avatar.replaceChildren(createPortraitMedallionStack(stackIds, "happy", {
          size: 20, className: "battle-ally-portrait-stack",
        }));
        entry.avatarKey = nextKey;
      }
      entry.avatar.hidden = false;
    } else {
      if (entry.avatarKey !== "") { entry.avatar.replaceChildren(); entry.avatarKey = ""; }
      entry.avatar.hidden = true;
    }
    setText(entry.name, item.label);
    setText(entry.detail, item.detail);
    entry.detail.hidden = item.detail === "";
    const hp = parseAllyHpProgress(item.detail, item.resting);
    if (hp !== null) {
      entry.hpBar.hidden = false;
      entry.hpBar.classList.toggle("is-low", hp.low);
      entry.hpBar.classList.toggle("is-resting", item.resting === true);
      setAttribute(entry.hpBar, "aria-valuemax", String(hp.max));
      setAttribute(entry.hpBar, "aria-valuenow", String(hp.life));
      setAttribute(entry.hpBar, "aria-valuetext", `${hp.life}/${hp.max} HP`);
      setAttribute(entry.hpBar, "aria-label", `${item.label} HP: ${hp.life} of ${hp.max}`);
      setStyle(entry.hpFill, "width", `${hp.percent}%`);
    } else {
      entry.hpBar.hidden = true;
    }
    entry.button.disabled = item.disabled;
    entry.button.classList.toggle("is-selected", item.selected);
    entry.button.classList.toggle("is-back", isBack);
    entry.button.classList.toggle("is-all", item.id === "all");
    entry.button.classList.toggle("is-resting", item.resting === true);
    entry.button.classList.toggle("is-revive-target", item.resting === true && !item.disabled);
    setAttribute(entry.button, "data-ally-target", item.id);
    setAttribute(entry.button, "aria-selected", String(item.selected));
    setAttribute(entry.button, "aria-disabled", String(item.disabled));
    setAttribute(entry.button, "aria-label", formatAllyTargetLabel(item));
    setAttribute(entry.button, "title", isBack ? "Back (Esc)"
      : formatBattleOptionTooltip(item.label, index, item.detail || null));
  });
}

import { applyAtlasCrop } from "./atlas";
import { createAllyTrayPolish } from "./battle-ally-polish";
import {
  allyTargetPortraitExpression, battleCommandPreview, drawFeeling, formatAllyTargetLabel,
  isPartyCastId, type BattleAllyTargetItem, type BattleCommand, type BattleTreatItem,
  type CommandMenuView,
} from "./battle-command-icons";
import { commandIcon, createSkillTray } from "./battle-skills";
import { createTreatTrayPolish } from "./battle-treat-polish";
import { element, setAttribute, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import {
  createPortraitMedallion, createPortraitMedallionStack, preloadPortraitMedallions,
} from "./portrait-medallion";
import type { ExpressionCastId } from "./portraits";
import type { FeelingId } from "../core";

export {
  allyTargetPortraitExpression, battleCommandPreview, drawFeeling, formatAllyTargetLabel,
  type BattleAllyTargetItem, type BattleCommand, type BattleTreatItem, type CommandMenuView,
};

type CommandButton = {
  button: HTMLButtonElement; icon: { node: HTMLSpanElement; id: string | null };
  label: HTMLSpanElement; detail: HTMLElement;
  badge: { node: HTMLSpanElement; feeling: FeelingId | null };
};
type TreatButton = {
  button: HTMLButtonElement; name: HTMLSpanElement; count: HTMLSpanElement; fav: HTMLSpanElement;
};
type AllyTargetButton = {
  button: HTMLButtonElement; avatar: HTMLSpanElement; avatarKey: string;
  name: HTMLSpanElement; detail: HTMLElement;
};
export type BattleCommandMenu = {
  render: (view: CommandMenuView) => void;
  onChoose: (callback: (index: number) => void) => void;
  pickByIndex: (index: number) => boolean;
};

export function createCommandMenu(root: HTMLElement): BattleCommandMenu {
  const menu = element("div", "battle-commands");
  menu.setAttribute("role", "listbox"); menu.setAttribute("aria-label", "Battle commands");
  menu.hidden = true;
  const turnHeader = element("div", "battle-turn-header");
  turnHeader.setAttribute("aria-live", "polite"); turnHeader.setAttribute("aria-atomic", "true");
  turnHeader.hidden = true;
  menu.append(turnHeader);

  const tray = element("div", "battle-treat-tray");
  tray.setAttribute("role", "listbox"); tray.setAttribute("aria-label", "Treat tray");
  tray.hidden = true;
  const trayTitle = element("div", "battle-treat-title");
  trayTitle.setAttribute("aria-live", "polite"); trayTitle.setAttribute("aria-atomic", "true");
  trayTitle.textContent = "TREATS";
  const trayList = element("div", "battle-treat-list");
  tray.append(trayTitle, trayList);
  const treatPolish = createTreatTrayPolish(trayTitle, tray);

  const allyTray = element("div", "battle-ally-target-tray");
  allyTray.setAttribute("role", "listbox");
  allyTray.setAttribute("aria-label", "Choose party target");
  allyTray.hidden = true;
  const allyTitle = element("div", "battle-ally-target-title");
  allyTitle.setAttribute("aria-live", "polite"); allyTitle.setAttribute("aria-atomic", "true");
  allyTitle.textContent = "TARGET";
  const allyList = element("div", "battle-treat-list");
  allyTray.append(allyTitle, allyList);
  const allyPolish = createAllyTrayPolish(allyTitle, allyTray);

  root.append(menu, tray, allyTray);

  let choose: (index: number) => void = () => undefined;
  let wasAllyOpen = false;
  const skillTray = createSkillTray(root, (index) => choose(index));
  const buttons: CommandButton[] = [];
  const treatButtons: TreatButton[] = [];
  const allyButtons: AllyTargetButton[] = [];

  const addButton = (index: number): CommandButton => {
    const button = element("button", "battle-command");
    button.type = "button";
    button.setAttribute("role", "option");
    const iconSlot = element("span", "battle-command-icon-slot");
    iconSlot.setAttribute("aria-hidden", "true");
    const copy = element("span", "battle-command-copy");
    const label = element("span", "battle-command-label");
    const detail = element("small", "battle-command-detail");
    copy.append(label, detail);
    const badge = element("span", "battle-command-badge");
    badge.hidden = true;
    button.append(iconSlot, copy, badge);
    button.addEventListener("click", () => { if (!button.disabled) choose(index); });
    menu.append(button);
    return {
      button,
      icon: { node: iconSlot, id: null },
      label,
      detail,
      badge: { node: badge, feeling: null },
    };
  };

  const addTreatButton = (index: number): TreatButton => {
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
  };

  const addAllyButton = (index: number): AllyTargetButton => {
    const button = element("button", "battle-treat-item battle-ally-target-item");
    button.type = "button";
    button.setAttribute("role", "option");
    const avatar = element("span", "battle-ally-avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.hidden = true;
    const copy = element("span", "battle-ally-target-copy");
    const name = element("span", "battle-treat-name");
    const detail = element("small", "battle-ally-target-detail");
    copy.append(name, detail);
    button.append(avatar, copy);
    button.addEventListener("click", () => { if (!button.disabled) choose(index); });
    allyList.append(button);
    return { button, avatar, avatarKey: "", name, detail };
  };

  const pickFrom = (list: readonly { button: HTMLButtonElement }[], index: number): boolean => {
    const btn = list[index]?.button;
    if (btn === undefined || btn.hidden || btn.disabled) return false;
    choose(index);
    return true;
  };

  return {
    onChoose: (callback) => { choose = callback; },
    pickByIndex: (index) =>
      index < 0 ? false
      : !allyTray.hidden ? pickFrom(allyButtons, index)
      : skillTray.pickByIndex(index) ? true
      : !tray.hidden ? pickFrom(treatButtons, index)
      : !menu.hidden ? pickFrom(buttons, index)
      : false,
    render: (view) => {
      const allyView = view.visible ? (view.allyTargetTray ?? null) : null;
      const showAlly = allyView !== null && allyView.length > 0;
      const skillTrayView = view.visible && !showAlly ? (view.skillTray ?? null) : null;
      const showSkillTray = skillTrayView !== null;
      const trayView =
        view.visible && !showAlly && !showSkillTray ? (view.treatTray ?? null) : null;
      const showTray = trayView !== null;
      menu.hidden = !view.visible || showTray || showSkillTray || showAlly;
      tray.hidden = !showTray;
      allyTray.hidden = !showAlly;
      if (showAlly) {
        if (!wasAllyOpen) void preloadPortraitMedallions();
        wasAllyOpen = true;
        setAttribute(allyTray, "data-ally-target-tray", "open");
      } else {
        wasAllyOpen = false;
        if (allyTray.hasAttribute("data-ally-target-tray")) {
          allyTray.removeAttribute("data-ally-target-tray");
        }
      }
      skillTray.render(
        showSkillTray
          ? {
              items: skillTrayView.items,
              selected: skillTrayView.selected,
              actorId: skillTrayView.actorId ?? view.activeActor?.id,
              actorName: skillTrayView.actorName ?? view.activeActor?.name,
            }
          : null,
      );
      if (showSkillTray) return;

      const actor = view.activeActor;
      if (actor !== undefined) {
        setText(turnHeader, `${actor.name.toUpperCase()}'S TURN`);
        setAttribute(turnHeader, "data-actor", actor.id);
        turnHeader.hidden = false;
        setAttribute(menu, "aria-label", `${actor.name}'s battle commands`);
      } else {
        turnHeader.hidden = true;
        setAttribute(menu, "aria-label", "Battle commands");
      }

      if (showAlly && allyView !== null) {
        while (allyButtons.length < allyView.length) {
          allyButtons.push(addAllyButton(allyButtons.length));
        }
        while (allyButtons.length > allyView.length) {
          allyButtons.pop()?.button.remove();
        }
        const stackIds: ExpressionCastId[] = [];
        for (const candidate of allyView) {
          if (isPartyCastId(candidate.id) && stackIds.length < 2) {
            stackIds.push(candidate.id);
          }
        }
        allyView.forEach((item, index) => {
          const entry = allyButtons[index];
          if (entry === undefined) return;
          const isBack = item.id === "back";
          if (isPartyCastId(item.id)) {
            const expr = allyTargetPortraitExpression(item);
            const nextKey = `single:${item.id}:${expr}`;
            if (entry.avatarKey !== nextKey) {
              entry.avatar.replaceChildren(
                createPortraitMedallion(item.id, expr, {
                  size: 26,
                  className: "battle-ally-portrait",
                }),
              );
              entry.avatarKey = nextKey;
            }
            entry.avatar.hidden = false;
          } else if (item.id === "all" && stackIds.length > 0) {
            const nextKey = `stack:${stackIds.join(",")}`;
            if (entry.avatarKey !== nextKey) {
              entry.avatar.replaceChildren(
                createPortraitMedallionStack(stackIds, "happy", {
                  size: 20,
                  className: "battle-ally-portrait-stack",
                }),
              );
              entry.avatarKey = nextKey;
            }
            entry.avatar.hidden = false;
          } else {
            if (entry.avatarKey !== "") {
              entry.avatar.replaceChildren();
              entry.avatarKey = "";
            }
            entry.avatar.hidden = true;
          }
          setText(entry.name, item.label);
          setText(entry.detail, item.detail);
          entry.detail.hidden = item.detail === "";
          entry.button.disabled = item.disabled;
          entry.button.classList.toggle("is-selected", item.selected);
          entry.button.classList.toggle("is-back", isBack);
          entry.button.classList.toggle("is-all", item.id === "all");
          entry.button.classList.toggle("is-resting", item.resting === true);
          const canRevive = item.resting === true && !item.disabled;
          entry.button.classList.toggle("is-revive-target", canRevive);
          setAttribute(entry.button, "data-ally-target", item.id);
          setAttribute(entry.button, "aria-selected", String(item.selected));
          setAttribute(entry.button, "aria-disabled", String(item.disabled));
          setAttribute(entry.button, "aria-label", formatAllyTargetLabel(item));
          setAttribute(entry.button, "title", isBack ? "Back (Esc)"
            : index < 6 ? `${item.label} (${index + 1})` : item.label);
        });
        allyPolish.sync(view.activeActor, allyView.find((item) => item.selected));
        return;
      }

      if (showTray) {
        while (treatButtons.length < trayView.items.length)
          treatButtons.push(addTreatButton(treatButtons.length));
        while (treatButtons.length > trayView.items.length)
          treatButtons.pop()?.button.remove();
        trayView.items.forEach((item, index) => {
          const entry = treatButtons[index];
          if (entry === undefined) return;
          const isBack = item.id === "back";
          setText(entry.name, item.label);
          setText(
            entry.count,
            isBack ? "" : item.revives === true ? `Revives · ×${item.count}` : `×${item.count}`,
          );
          entry.count.hidden = isBack;
          entry.fav.hidden = !item.favourite;
          entry.button.classList.toggle("is-back", isBack);
          entry.button.classList.toggle("is-revive", item.revives === true);
          entry.button.classList.toggle("is-favourite", item.favourite);
          setAttribute(entry.button, "data-treat", item.id);
          setAttribute(entry.button, "aria-selected", String(index === trayView.selected));
          setAttribute(entry.button, "title", isBack ? "Back to battle commands (Esc)"
            : index < 6 ? `${item.label} (${index + 1})` : item.label);
        });
        treatPolish.sync(view.activeActor, trayView.items[trayView.selected]);
        return;
      }

      while (buttons.length < view.commands.length) buttons.push(addButton(buttons.length));
      while (buttons.length > view.commands.length) buttons.pop()?.button.remove();
      view.commands.forEach((command, index) => {
        const item = buttons[index];
        if (item === undefined) return;
        const isCombo = command.combo === true;
        const comboArt = isCombo ? (command.comboArt ?? null) : null;
        const iconKey = comboArt !== null
          ? `${command.id}|${comboArt.src}:${comboArt.frame.x},${comboArt.frame.y}`
          : command.id;
        if (item.icon.id !== iconKey) {
          if (comboArt !== null) {
            const artNode = element("span", "battle-command-combo-art");
            applyAtlasCrop(artNode, comboArt);
            item.icon.node.replaceChildren(artNode);
          } else item.icon.node.replaceChildren(commandIcon(command.id));
          item.icon.id = iconKey;
        }
        setText(item.label, command.label);
        setText(item.detail, command.detail ?? "");
        item.detail.hidden = command.detail === null;
        item.detail.classList.toggle("is-combo-cost", isCombo);
        setAttribute(item.button, "aria-selected", String(index === view.selected));
        setAttribute(item.button, "aria-disabled", String(command.disabled));
        setAttribute(item.button, "title",
          index < 6 ? `${command.label} (${index + 1})` : command.label);
        item.button.disabled = command.disabled;
        item.button.classList.toggle("is-combo", isCombo);
        item.button.classList.toggle("is-match", command.feeling !== null);
        if (item.badge.feeling !== command.feeling) {
          drawFeeling(item.badge.node, command.feeling);
          item.badge.feeling = command.feeling;
        }
      });
    },
  };
}

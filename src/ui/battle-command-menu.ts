import { applyAtlasCrop } from "./atlas";
import { createAllyTrayPolish } from "./battle-ally-polish";
import {
  allyTargetPortraitExpression, battleCommandPreview, drawFeeling, formatAllyTargetLabel,
  formatBattleOptionTooltip,
  type BattleAllyTargetItem, type BattleCommand, type BattleTreatItem, type CommandMenuView,
} from "./battle-command-icons";
import {
  syncAllyTargetRows, syncTreatTrayRows, type AllyTargetButton, type TreatButton,
} from "./battle-command-rows";
import { commandIcon, createSkillTray } from "./battle-skills";
import { createTreatTrayPolish } from "./battle-treat-polish";
import { element, setAttribute, setText } from "./dom";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { FeelingId } from "../core";

export {
  allyTargetPortraitExpression, battleCommandPreview, drawFeeling, formatAllyTargetLabel,
  formatBattleOptionTooltip,
  type BattleAllyTargetItem, type BattleCommand, type BattleTreatItem, type CommandMenuView,
};

type CommandButton = {
  button: HTMLButtonElement; icon: { node: HTMLSpanElement; id: string | null };
  label: HTMLSpanElement; detail: HTMLElement;
  badge: { node: HTMLSpanElement; feeling: FeelingId | null };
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
  const emitChoose = (index: number): void => choose(index);
  let wasAllyOpen = false;
  const skillTray = createSkillTray(root, emitChoose);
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
      button, icon: { node: iconSlot, id: null }, label, detail,
      badge: { node: badge, feeling: null },
    };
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
      skillTray.render(showSkillTray ? {
        items: skillTrayView.items, selected: skillTrayView.selected,
        actorId: skillTrayView.actorId ?? view.activeActor?.id,
        actorName: skillTrayView.actorName ?? view.activeActor?.name,
        actorMp: skillTrayView.actorMp,
        actorMpMax: skillTrayView.actorMpMax,
      } : null);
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
        syncAllyTargetRows(allyList, allyButtons, emitChoose, allyView);
        allyPolish.sync(view.activeActor, allyView.find((item) => item.selected), allyView);
        return;
      }

      if (showTray) {
        syncTreatTrayRows(trayList, treatButtons, emitChoose, trayView);
        treatPolish.sync(view.activeActor, trayView.items[trayView.selected], trayView.items);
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
        setAttribute(item.button, "title", formatBattleOptionTooltip(
          command.label, index, command.detail,
          command.feeling !== null ? "Matches feeling!" : null,
        ));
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

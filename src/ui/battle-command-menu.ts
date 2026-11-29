import "./battle-ally-polish.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { commandIcon, createSkillTray, type SkillTrayRenderView } from "./battle-skills";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, heartMarkup, icon } from "./icons";
import {
  createPortraitMedallion,
  createPortraitMedallionStack,
  preloadPortraitMedallions,
} from "./portrait-medallion";
import type { ExpressionCastId, PortraitExpression } from "./portraits";
import type { AllyTargetItem, FeelingId } from "../core";

type PartyCastId = "fae" | "maddie" | "sue" | "jordan";

function isPartyCastId(id: string): id is PartyCastId {
  return id === "fae" || id === "maddie" || id === "sue" || id === "jordan";
}

export type BattleCommand = {
  id: string;
  label: string;
  detail: string | null;
  disabled: boolean;
  // The feeling this command answers this turn, shown as a badge.
  feeling: FeelingId | null;
  combo?: boolean;
  comboCost?: number;
  comboEmblem?: string;
  targetScope?: "single" | "splash" | "ricochet" | "all";
  comboArt?: AtlasImage | null;
};

export type BattleTreatItem = {
  id: string;
  label: string;
  count: number;
  favourite: boolean;
  description: string;
};

export type BattleAllyTargetItem = AllyTargetItem;

export type CommandMenuView = {
  visible: boolean;
  commands: BattleCommand[];
  selected: number;
  activeActor?: { id: string; name: string };
  treatTray?: {
    items: BattleTreatItem[];
    selected: number;
  } | null;
  skillTray?: SkillTrayRenderView;
  allyTargetTray?: BattleAllyTargetItem[] | null;
};

/** Draws a feeling's icon into its slot, or empties and hides the slot. */
export function drawFeeling(slot: HTMLElement, feeling: FeelingId | null): void {
  slot.hidden = feeling === null;
  slot.replaceChildren(...(feeling === null ? [] : [icon(feelingMarkup[feeling], "battle-icon")]));
}

/** Concise purposeful preview line shown under the battle prompt for the highlighted command. */
export function battleCommandPreview(
  command: BattleCommand,
  critterName: string,
  feelingLabel: string | null,
  multiFoe = false,
): string {
  if (command.disabled && command.detail !== null) {
    if (command.id === "snack") return "No snacks or treats left right now.";
    if (/\bMP\b/i.test(command.detail)) {
      return `Not enough Magic (${command.detail}) — use Breathe or a Snack!`;
    }
    return `Catching a breath (${command.detail}).`;
  }
  let base: string;
  if (command.id === "soothe") {
    base = `Hum a gentle tune to calm ${critterName}.`;
  } else if (command.id === "play") {
    base = "Maddie bounces in with a playful pounce!";
  } else if (command.id === "cast") {
    base = multiFoe
      ? "Sue casts a sparkling lure. Splashes adjacent foes!"
      : "Sue casts a sparkling lure to soothe the critter.";
  } else if (command.id === "juggle") {
    base = multiFoe
      ? "Jordan juggles glowing stars. Ricochets across targets!"
      : "Jordan juggles glowing stars to dazzle the critter.";
  } else if (command.id === "recover") {
    if (command.label === "Breathe") {
      base = "Take a slow breath to restore 1 MP and ready your move.";
    } else {
      const mpMatch = /^\+(\d+)\s*·\s*(\d+)\s*MP$/.exec(command.detail ?? "");
      if (mpMatch?.[1] !== undefined && mpMatch[2] !== undefined) {
        const leaves = mpMatch[1];
        const leafWord = leaves === "1" ? "leaf" : "leaves";
        base =
          `Cast Recover (${mpMatch[2]} MP) to restore ${leaves} ${leafWord} ` +
          "and ready your move.";
      } else {
        const amount = command.detail?.replace(/^\+/, "") ?? "energy";
        base = `Take a calm breath to restore ${amount} and ready your move.`;
      }
    }
  } else if (command.id === "snack") {
    base = "Share a snack or favourite treat.";
  } else if (command.id === "skills") {
    base = "Choose a learned attack or spell.";
  } else if (command.id === "talk") {
    base = "Listen closely and speak from the heart.";
  } else if (command.id === "run") {
    base = "Step back calmly to explore more.";
  } else if (command.id === "combo:yarn-ball-lullaby") {
    base = "Fae & Maddie weave a cozy yarn lullaby! +1 leaf & softer bursts!";
  } else if (command.id === "combo:bubblegum-lasso-spin") {
    base = "Fae & Sue spin a bubblegum lasso across every critter!";
  } else if (command.id === "combo:rainbow-splash-juggle") {
    base = "Sue & Jordan unleash a rainbow star volley across all foes!";
  } else if (command.id === "combo:cloverhollow-harmony") {
    base = "All four friends shine in harmony across the whole field! +1 leaf!";
  } else {
    base = `${command.label} helps calm ${critterName}.`;
  }
  if (command.feeling !== null && feelingLabel !== null) {
    return `${base} Matches ${feelingLabel}!`;
  }
  return base;
}

/** Maps an Ally Target Tray row to its health-reactive watercolor portrait expression. */
export function allyTargetPortraitExpression(
  item: Pick<BattleAllyTargetItem, "resting" | "disabled">,
): PortraitExpression {
  if (item.resting === true) return "worried";
  if (item.disabled === true) return "happy";
  return "neutral";
}

/** Accessible VoiceOver label for a Battle Ally Target Tray row without redundant status words. */
export function formatAllyTargetLabel(
  item: Pick<BattleAllyTargetItem, "id" | "label" | "detail" | "resting" | "disabled">,
): string {
  if (item.id === "back") return "Back to battle commands";
  const detail = item.detail.trim();
  const detailLower = detail.toLowerCase();
  const parts: string[] = [item.label.trim()];
  if (item.resting === true && !detailLower.includes("resting")) {
    parts.push("Resting");
  }
  if (detail.length > 0) {
    parts.push(detail);
  }
  if (
    item.disabled === true &&
    !detailLower.includes("full") &&
    !detailLower.includes("unavailable")
  ) {
    parts.push("unavailable");
  }
  return parts.filter((part) => part.length > 0).join(", ");
}

type CommandButton = {
  button: HTMLButtonElement;
  icon: { node: HTMLSpanElement; id: string | null };
  label: HTMLSpanElement;
  detail: HTMLElement;
  badge: { node: HTMLSpanElement; feeling: FeelingId | null };
};

type TreatButton = {
  button: HTMLButtonElement;
  name: HTMLSpanElement;
  count: HTMLSpanElement;
  fav: HTMLSpanElement;
};

type AllyTargetButton = {
  button: HTMLButtonElement;
  avatar: HTMLSpanElement;
  avatarKey: string;
  name: HTMLSpanElement;
  detail: HTMLElement;
};

export type BattleCommandMenu = {
  render: (view: CommandMenuView) => void;
  onChoose: (callback: (index: number) => void) => void;
  pickByIndex: (index: number) => boolean;
};

export function createCommandMenu(root: HTMLElement): BattleCommandMenu {
  const menu = element("div", "battle-commands");
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", "Battle commands");
  menu.hidden = true;
  const turnHeader = element("div", "battle-turn-header");
  turnHeader.setAttribute("aria-live", "polite");
  turnHeader.setAttribute("aria-atomic", "true");
  turnHeader.hidden = true;
  menu.append(turnHeader);

  const tray = element("div", "battle-treat-tray");
  tray.setAttribute("role", "listbox");
  tray.setAttribute("aria-label", "Treat tray");
  tray.hidden = true;
  const trayTitle = element("div", "battle-treat-title");
  trayTitle.setAttribute("aria-live", "polite");
  trayTitle.setAttribute("aria-atomic", "true");
  trayTitle.textContent = "TREATS";
  const trayList = element("div", "battle-treat-list");
  tray.append(trayTitle, trayList);

  const allyTray = element("div", "battle-ally-target-tray");
  allyTray.setAttribute("role", "listbox");
  allyTray.setAttribute("aria-label", "Choose party target");
  allyTray.hidden = true;
  const allyTitle = element("div", "battle-ally-target-title");
  allyTitle.setAttribute("aria-live", "polite");
  allyTitle.setAttribute("aria-atomic", "true");
  allyTitle.textContent = "TARGET";
  const allyList = element("div", "battle-treat-list");
  allyTray.append(allyTitle, allyList);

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
    button.addEventListener("click", () => {
      if (!button.disabled) choose(index);
    });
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
    button.addEventListener("click", () => {
      if (!button.disabled) choose(index);
    });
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
          setAttribute(entry.button, "data-ally-target", item.id);
          setAttribute(entry.button, "aria-selected", String(item.selected));
          setAttribute(entry.button, "aria-disabled", String(item.disabled));
          setAttribute(entry.button, "aria-label", formatAllyTargetLabel(item));
        });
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
          setText(entry.count, isBack ? "" : `×${item.count}`);
          entry.count.hidden = isBack;
          entry.fav.hidden = !item.favourite;
          entry.button.classList.toggle("is-back", isBack);
          setAttribute(entry.button, "data-treat", item.id);
          setAttribute(entry.button, "aria-selected", String(index === trayView.selected));
        });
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

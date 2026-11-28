import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { commandIcon, createSkillTray, type SkillTrayRenderView } from "./battle-skills";
import { element, setAttribute, setText } from "./dom";
import { feelingMarkup, heartMarkup, icon } from "./icons";
import type { FeelingId } from "../core";

export {
  createBattlePeekCard,
  createBossIntentSticker,
  createFoeFormationHud,
  createPhase2Banner,
  type BattleFoePlateItem,
  type BattleIntentItem,
  type BossPhase2BannerView,
} from "./battle-foes";
export {
  createRewardSticker,
  createStatusPills,
  statusIconMarkup,
  type BattleStatusPillView,
  type RewardStickerView,
} from "./battle-status-reward";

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
};

// What the critter feels (spec 8.1): this turn's, with its label; the next
// turn's; the turn after's once the lantern has peeked; whether this turn's
// choice answered it; and where its cloud floats.
export type FeelingBubbleView = {
  now: { id: FeelingId; label: string } | null;
  next: FeelingId | null;
  later: FeelingId | null;
  answered: boolean;
  // Where the cloud's top centre would like to be, in CSS px; CSS keeps it
  // below the HUD.
  x: number;
  y: number;
} | null;

// A mini-boss's wind-up (spec 8.1, Milestone 50): the feelings it shows at
// once, as round bubbles where the thought cloud would float, each popped or
// not; null hides them.
export type WindUpView = {
  bubbles: { id: FeelingId; label: string; popped: boolean }[];
  // Where the row's top centre would like to be, in CSS px; CSS keeps it
  // below the HUD, like the cloud.
  x: number;
  y: number;
} | null;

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
      : "Sue casts a sparkling lure. Hold to charge!";
  } else if (command.id === "juggle") {
    base = multiFoe
      ? "Jordan juggles glowing stars. Ricochets across targets!"
      : "Jordan juggles glowing stars. Tap on the beat!";
  } else if (command.id === "recover") {
    if (command.label === "Breathe") {
      base = "Take a slow breath to restore 1 MP and ready your move.";
    } else {
      const mpMatch = /^\+(\d+)\s*·\s*(\d+)\s*MP$/.exec(command.detail ?? "");
      if (mpMatch?.[1] !== undefined && mpMatch[2] !== undefined) {
        const leaves = mpMatch[1];
        const leafWord = leaves === "1" ? "leaf" : "leaves";
        base = `Cast Recover (${mpMatch[2]} MP) to restore ${leaves} ${leafWord} ` +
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

/** Draws a feeling's icon into its slot, or empties and hides the slot. */
function drawFeeling(slot: HTMLElement, feeling: FeelingId | null): void {
  slot.hidden = feeling === null;
  slot.replaceChildren(...(feeling === null ? [] : [icon(feelingMarkup[feeling], "battle-icon")]));
}

type CommandButton = {
  button: HTMLButtonElement;
  icon: { node: HTMLSpanElement; id: string | null };
  label: HTMLSpanElement;
  detail: HTMLElement;
  // The feeling badge drawn now, so it's redrawn only when it changes.
  badge: { node: HTMLSpanElement; feeling: FeelingId | null };
};

type TreatButton = {
  button: HTMLButtonElement;
  name: HTMLSpanElement;
  count: HTMLSpanElement;
  fav: HTMLSpanElement;
};

export function createCommandMenu(root: HTMLElement): {
  render: (view: CommandMenuView) => void;
  onChoose: (callback: (index: number) => void) => void;
} {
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
  root.append(menu, tray);
  let choose: (index: number) => void = () => undefined;
  const skillTray = createSkillTray(root, (index) => choose(index));
  const buttons: CommandButton[] = [];
  const treatButtons: TreatButton[] = [];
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
    // Disabled buttons never fire click; the check keeps that explicit.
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
  return {
    onChoose: (callback) => {
      choose = callback;
    },
    render: (view) => {
      const skillTrayView = view.visible ? (view.skillTray ?? null) : null;
      const showSkillTray = skillTrayView !== null;
      const trayView = view.visible && !showSkillTray ? (view.treatTray ?? null) : null;
      const showTray = trayView !== null;
      menu.hidden = !view.visible || showTray || showSkillTray;
      tray.hidden = !showTray;
      skillTray.render(
        showSkillTray
          ? {
              items: skillTrayView.items,
              selected: skillTrayView.selected,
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
      while (buttons.length < view.commands.length)
        buttons.push(addButton(buttons.length));
      while (buttons.length > view.commands.length)
        buttons.pop()?.button.remove();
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
          } else {
            item.icon.node.replaceChildren(commandIcon(command.id));
          }
          item.icon.id = iconKey;
        }
        setText(item.label, command.label);
        setText(item.detail, command.detail ?? "");
        item.detail.hidden = command.detail === null;
        item.detail.classList.toggle("is-combo-cost", isCombo);
        setAttribute(
          item.button,
          "aria-selected",
          String(index === view.selected),
        );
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

/**
 * The critter's thought cloud (spec 8.1): this turn's feeling, big, with its
 * label, and a trail of thought dots down toward the critter carrying what's
 * coming: the next turn's feeling in the middle dot and, once the lantern has
 * peeked, the one after in the smallest. A heart pops when this turn's
 * choice answered it.
 */
export function createFeelingBubble(root: HTMLElement): {
  render: (view: FeelingBubbleView) => void;
} {
  const bubble = element("div", "battle-feeling");
  const cloud = element("div", "battle-feeling-cloud");
  const nowIcon = element("span", "battle-feeling-icon");
  const label = element("span", "battle-feeling-label");
  const heart = element("span", "battle-feeling-heart");
  heart.append(icon(heartMarkup, "battle-icon"));
  cloud.append(nowIcon, label, heart);
  const nextDot = element("span", "battle-feeling-dot battle-feeling-next");
  const laterDot = element("span", "battle-feeling-dot battle-feeling-later");
  const nextIcon = element("span", "battle-feeling-dot-icon");
  const laterIcon = element("span", "battle-feeling-dot-icon");
  nextDot.append(nextIcon);
  laterDot.append(laterIcon);
  bubble.append(cloud, nextDot, laterDot);
  bubble.hidden = true;
  root.append(bubble);
  // What each icon slot shows now, so icons are redrawn only on change.
  const drawn = new Map<HTMLElement, FeelingId | null>();
  const show = (slot: HTMLElement, feeling: FeelingId | null): void => {
    if (drawn.has(slot) && drawn.get(slot) === feeling) return;
    drawFeeling(slot, feeling);
    drawn.set(slot, feeling);
  };
  return {
    render: (view) => {
      bubble.hidden = view === null || view.now === null;
      if (view === null || view.now === null) return;
      bubble.style.left = `${view.x}px`;
      bubble.style.setProperty("--feeling-y", `${view.y}px`);
      show(nowIcon, view.now.id);
      setText(label, view.now.label);
      show(nextIcon, view.next);
      show(laterIcon, view.later);
      laterDot.classList.toggle("is-peeked", view.later !== null);
      heart.hidden = !view.answered;
    },
  };
}

/**
 * A wind-up's bubbles: a feeling and its label in each, and a popped one a
 * faint dashed ring, so it's plain which are left to answer.
 */
export function createWindUpBubbles(root: HTMLElement): {
  render: (view: WindUpView) => void;
} {
  const row = element("div", "battle-windup");
  row.hidden = true;
  root.append(row);
  const bubbles: {
    node: HTMLElement;
    icon: HTMLElement;
    label: HTMLElement;
    feeling: FeelingId | null;
  }[] = [];
  return {
    render: (view) => {
      row.hidden = view === null || view.bubbles.length === 0;
      if (view === null) return;
      row.style.left = `${view.x}px`;
      row.style.setProperty("--feeling-y", `${view.y}px`);
      while (bubbles.length < view.bubbles.length) {
        const node = element("div", "battle-windup-bubble");
        const iconSlot = element("span", "battle-windup-icon");
        const label = element("span", "battle-windup-label");
        node.append(iconSlot, label);
        row.append(node);
        bubbles.push({ node, icon: iconSlot, label, feeling: null });
      }
      bubbles.forEach((bubble, index) => {
        const item = view.bubbles[index];
        bubble.node.hidden = item === undefined;
        if (item === undefined) return;
        if (bubble.feeling !== item.id) {
          drawFeeling(bubble.icon, item.id);
          bubble.feeling = item.id;
        }
        setText(bubble.label, item.label);
        bubble.node.classList.toggle("is-popped", item.popped);
      });
    },
  };
}

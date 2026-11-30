import "./battle-party-hud.css";
import type { BattleMemberVitalsView } from "../core";
import { applyAtlasCrop } from "./atlas";
import {
  battleLassoIcon, battlePartyHealthAlert, classifyBattleHealthState,
  isLowBattleLife, portraitBadgeIcon, type BattleHealthState,
} from "./battle-meter-icons";
import type { BattlePortraitItem } from "./battle-portraits";
import { element, setAttribute, setText } from "./dom";

export { createBattleEnergyMeter, type BattleEnergyMeter } from "./battle-energy-meter";
export {
  battleLassoIcon, battlePartyHealthAlert, classifyBattleHealthState, isLowBattleLife,
  type BattleHealthState,
};

type PortraitSlot = {
  card: HTMLDivElement; img: HTMLSpanElement; nameNode: HTMLSpanElement;
  alertBadge: HTMLSpanElement; restingBadge: HTMLSpanElement; vitalsRow: HTMLDivElement;
  hpBadge: HTMLSpanElement; hpBar: HTMLSpanElement; hpFill: HTMLSpanElement;
  enBadge: HTMLSpanElement; mpBadge: HTMLSpanElement; mpBar: HTMLSpanElement;
  mpFill: HTMLSpanElement; imageKey: string;
};

export type BattlePortraitStrip = {
  root: HTMLDivElement;
  render: (
    items: readonly BattlePortraitItem[], partyVitals?: readonly BattleMemberVitalsView[],
  ) => void;
};

const pctWidth = (current: number, max: number): string =>
  max <= 0 ? "0%" : `${Math.round(Math.max(0, Math.min(1, current / max)) * 100)}%`;
const syncWidth = (el: HTMLElement, width: string): void => {
  if (el.style.width !== width) el.style.width = width;
};

export type BattlePartyCardView = {
  name: string; healthState: BattleHealthState | null; resting: boolean; showAlert: boolean;
  hpText: string; mpText: string; enText: string; hpWidth: string; mpWidth: string;
  mpEmpty: boolean; ariaLabel: string;
};

/** Pure view-model projection for a single RPG Party Status Card in the top HUD. */
export function describeBattlePartyCard(
  item: Pick<BattlePortraitItem, "name" | "mood">,
  member?: BattleMemberVitalsView,
): BattlePartyCardView {
  const moodLabel = item.mood === "startled" ? "surprised" : item.mood;
  if (member === undefined) {
    return {
      name: item.name, healthState: null, resting: false, showAlert: false,
      hpText: "", mpText: "", enText: "", hpWidth: "0%", mpWidth: "0%", mpEmpty: true,
      ariaLabel: `${item.name}: ${moodLabel}`,
    };
  }
  const healthState: BattleHealthState = member.resting
    ? "resting"
    : classifyBattleHealthState(member.life, member.lifeMax);
  const resting = member.resting || healthState === "resting";
  const lifeAttr = `${member.life}/${member.lifeMax}`;
  const energyAttr = `${member.energy}/${member.energyMax}`;
  const magicAttr = `${member.magic}/${member.magicMax}`;
  const stateCue = resting
    ? "Resting"
    : healthState === "danger"
      ? `${moodLabel}, low HP`
      : moodLabel;
  return {
    name: item.name, healthState, resting, showAlert: healthState === "danger",
    hpText: `HP ${lifeAttr}`, mpText: `MP ${magicAttr}`, enText: `EN ${energyAttr}`,
    hpWidth: resting ? "0%" : pctWidth(member.life, member.lifeMax),
    mpWidth: pctWidth(member.magic, member.magicMax), mpEmpty: member.magic <= 0,
    ariaLabel: `${item.name}: ${stateCue}, HP ${lifeAttr}, EN ${energyAttr}, MP ${magicAttr}`,
  };
}

/** Builds the RPG Party Status Cards with portrait medallions, names, and HP/MP/EN cues. */
export function createBattlePortraitStrip(): BattlePortraitStrip {
  const portraits = element("div", "battle-portraits");
  setAttribute(portraits, "role", "group");
  portraits.setAttribute("aria-label", "Party vitals and mood");
  portraits.hidden = true;
  const alertLive = element("span", "battle-party-alert-live", portraits);
  setAttribute(alertLive, "role", "status");
  setAttribute(alertLive, "aria-live", "polite");
  setAttribute(alertLive, "aria-atomic", "true");
  const lastHealthStates = new Map<string, BattleHealthState>();
  const slots: PortraitSlot[] = [];

  const addSlot = (): PortraitSlot => {
    const card = element("div", "battle-portrait");
    setAttribute(card, "role", "group");
    const head = element("div", "battle-portrait-head");
    const ring = element("div", "battle-portrait-ring");
    const clip = element("span", "battle-portrait-clip");
    const img = element("span", "battle-portrait-img", clip);
    const badge = element("span", "battle-portrait-badge");
    badge.setAttribute("aria-hidden", "true");
    badge.append(portraitBadgeIcon());
    ring.append(clip, badge);

    const meta = element("div", "battle-portrait-meta");
    const title = element("div", "battle-portrait-title");
    const nameNode = element("span", "battle-portrait-name", title);

    const sub = element("div", "battle-portrait-sub");
    const restingBadge = element("span", "battle-portrait-resting");
    restingBadge.textContent = "Resting"; restingBadge.hidden = true;
    const enBadge = element("span", "battle-portrait-stat is-en");
    enBadge.hidden = true;
    const alertBadge = element("span", "battle-portrait-alert");
    alertBadge.textContent = "LOW!"; alertBadge.hidden = true;
    sub.append(restingBadge, enBadge, alertBadge);
    meta.append(title, sub);
    head.append(ring, meta);

    const vitalsRow = element("div", "battle-portrait-vitals");
    vitalsRow.hidden = true;

    const hpRow = element("div", "battle-party-bar-row is-hp");
    const hpBadge = element("span", "battle-portrait-stat is-hp");
    const hpBar = element("span", "battle-party-bar is-hp");
    setAttribute(hpBar, "role", "progressbar");
    setAttribute(hpBar, "aria-valuemin", "0");
    const hpFill = element("span", "battle-party-bar-fill");
    hpBar.append(hpFill);
    hpRow.append(hpBadge, hpBar);

    const mpRow = element("div", "battle-party-bar-row is-mp");
    const mpBadge = element("span", "battle-portrait-stat is-mp");
    const mpBar = element("span", "battle-party-bar is-mp");
    setAttribute(mpBar, "role", "progressbar");
    setAttribute(mpBar, "aria-valuemin", "0");
    const mpFill = element("span", "battle-party-bar-fill");
    mpBar.append(mpFill);
    mpRow.append(mpBadge, mpBar);

    vitalsRow.append(hpRow, mpRow);
    card.append(head, vitalsRow);
    portraits.append(card);
    return {
      card, img, nameNode, alertBadge, restingBadge, vitalsRow,
      hpBadge, hpBar, hpFill, enBadge, mpBadge, mpBar, mpFill, imageKey: "",
    };
  };

  return {
    root: portraits,
    render: (items, partyVitals) => {
      portraits.hidden = items.length === 0;
      while (slots.length < items.length) slots.push(addSlot());
      while (slots.length > items.length) slots.pop()?.card.remove();
      if (items.length === 0) {
        lastHealthStates.clear();
        setText(alertLive, "");
        return;
      }
      const rendered: { id: string; name: string; healthState: BattleHealthState }[] = [];
      items.forEach((item, index) => {
        const slot = slots[index];
        if (slot === undefined) return;
        const member = partyVitals?.find((entry) => entry.id === item.id);
        const cardView = describeBattlePartyCard(item, member);
        setAttribute(slot.card, "data-member", item.id);
        setAttribute(slot.card, "data-mood", item.mood);
        setAttribute(slot.card, "data-active", item.active ? "true" : "false");
        setAttribute(slot.card, "data-resting", cardView.resting ? "true" : "false");
        setText(slot.nameNode, cardView.name);
        slot.card.classList.toggle("is-active", item.active);
        slot.card.classList.toggle("is-resting", cardView.resting);
        slot.restingBadge.hidden = !cardView.resting;
        slot.alertBadge.hidden = !cardView.showAlert;

        if (member !== undefined && cardView.healthState !== null) {
          rendered.push({ id: item.id, name: cardView.name, healthState: cardView.healthState });
          const lifeAttr = `${member.life}/${member.lifeMax}`;
          const energyAttr = `${member.energy}/${member.energyMax}`;
          const magicAttr = `${member.magic}/${member.magicMax}`;
          setAttribute(slot.card, "data-health-state", cardView.healthState);
          setAttribute(slot.card, "data-life", lifeAttr);
          setAttribute(slot.card, "data-energy", energyAttr);
          setAttribute(slot.card, "data-magic", magicAttr);
          setAttribute(slot.hpBadge, "data-life", lifeAttr);
          setAttribute(slot.enBadge, "data-energy", energyAttr);
          setAttribute(slot.mpBadge, "data-magic", magicAttr);
          setText(slot.hpBadge, cardView.hpText);
          setText(slot.enBadge, cardView.enText);
          setText(slot.mpBadge, cardView.mpText);
          slot.enBadge.hidden = cardView.resting;
          syncWidth(slot.hpFill, cardView.hpWidth); syncWidth(slot.mpFill, cardView.mpWidth);
          const hpNow = member.resting ? 0 : Math.max(0, member.life);
          setAttribute(slot.hpBar, "aria-valuemax", String(Math.max(1, member.lifeMax)));
          setAttribute(slot.hpBar, "aria-valuenow", String(hpNow));
          setAttribute(
            slot.hpBar, "aria-label",
            `${item.name} HP: ${member.resting ? 0 : member.life} of ${member.lifeMax}`,
          );
          setAttribute(slot.hpBar, "aria-valuetext", member.resting ? "Resting" : lifeAttr);
          setAttribute(slot.mpBar, "aria-valuemax", String(Math.max(1, member.magicMax)));
          setAttribute(slot.mpBar, "aria-valuenow", String(Math.max(0, member.magic)));
          setAttribute(
            slot.mpBar, "aria-label", `${item.name} MP: ${member.magic} of ${member.magicMax}`,
          );
          setAttribute(slot.mpBar, "aria-valuetext", magicAttr);
          slot.mpBar.classList.toggle("is-empty", cardView.mpEmpty);
          slot.vitalsRow.hidden = false;
        } else {
          slot.vitalsRow.hidden = true;
          slot.enBadge.hidden = true;
          for (const attr of ["data-health-state", "data-life", "data-energy", "data-magic"]) {
            if (slot.card.hasAttribute(attr)) slot.card.removeAttribute(attr);
          }
        }
        setAttribute(slot.card, "aria-label", cardView.ariaLabel);
        setAttribute(slot.card, "title", cardView.ariaLabel);

        const key = item.image === null
          ? ""
          : `${item.image.src}|${item.image.frame.x},${item.image.frame.y},` +
            `${item.image.frame.w},${item.image.frame.h}`;
        if (slot.imageKey !== key) {
          slot.imageKey = key;
          if (item.image !== null) applyAtlasCrop(slot.img, item.image);
          else slot.img.style.backgroundImage = "";
        }
      });
      if (rendered.length === 0) {
        lastHealthStates.clear();
        setText(alertLive, "");
      } else {
        const alert = battlePartyHealthAlert(lastHealthStates, rendered);
        if (alert !== null) setText(alertLive, alert);
        lastHealthStates.clear();
        for (const entry of rendered) lastHealthStates.set(entry.id, entry.healthState);
      }
    },
  };
}

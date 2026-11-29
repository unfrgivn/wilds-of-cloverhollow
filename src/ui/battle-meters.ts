import "./battle-party-hud.css";
import type { BattleMemberVitalsView } from "../core";
import { applyAtlasCrop } from "./atlas";
import {
  battleLassoIcon, battlePartyHealthAlert, classifyBattleHealthState, energyBoltIcon,
  isLowBattleLife, leafIcon, magicStarIcon, portraitBadgeIcon, syncScaledIcons,
  type BattleHealthState,
} from "./battle-meter-icons";
import type { BattlePortraitItem } from "./battle-portraits";
import { element, setAttribute, setText } from "./dom";

export {
  battleLassoIcon, battlePartyHealthAlert, classifyBattleHealthState, isLowBattleLife,
  type BattleHealthState,
};

export type BattleEnergyMeter = {
  root: HTMLElement;
  render: (params: {
    actorName?: string;
    energy: number;
    energyMax: number;
    stamina?: number;
    staminaMax?: number;
    level: number;
    magic?: number;
    magicMax?: number;
  }) => void;
};

/** Builds the top-left battle actor Health + Energy (EN) + Magic (MP) sticker meter. */
export function createBattleEnergyMeter(): BattleEnergyMeter {
  const energy = element("section", "battle-meter battle-energy");
  const energyLabel = element("span", "battle-meter-label");
  energyLabel.textContent = "ENERGY";
  const energyRow = element("div", "battle-energy-row");
  energyRow.setAttribute("role", "meter");
  energyRow.setAttribute("aria-valuemin", "0");
  const leaves = element("div", "battle-leaves");
  const count = element("span", "battle-leaf-count");
  count.hidden = true;
  energyRow.append(leaves, count);

  const staminaRow = element("div", "battle-stamina-row");
  staminaRow.setAttribute("role", "meter");
  staminaRow.setAttribute("aria-valuemin", "0");
  staminaRow.hidden = true;
  const staminaLabel = element("span", "battle-stamina-label");
  staminaLabel.textContent = "EN";
  const staminaBolts = element("div", "battle-stamina-bolts");
  const staminaCount = element("span", "battle-stamina-count");
  staminaCount.hidden = true;
  staminaRow.append(staminaLabel, staminaBolts, staminaCount);

  const magicRow = element("div", "battle-magic-row");
  magicRow.setAttribute("role", "meter");
  magicRow.setAttribute("aria-valuemin", "0");
  magicRow.hidden = true;
  const magicLabel = element("span", "battle-magic-label");
  magicLabel.textContent = "MP";
  const magicStars = element("div", "battle-magic-stars");
  const magicCount = element("span", "battle-magic-count");
  magicCount.hidden = true;
  magicRow.append(magicLabel, magicStars, magicCount);

  energy.append(energyLabel, energyRow, staminaRow, magicRow);

  return {
    root: energy,
    render: (params) => {
      const life = syncScaledIcons(leaves, count, params.energy, params.energyMax, leafIcon);
      const low = isLowBattleLife(life.current, life.max);
      setAttribute(energy, "data-low-life", low ? "on" : "off");
      setAttribute(energyRow, "aria-valuemax", String(life.max));
      setAttribute(energyRow, "aria-valuenow", String(life.current));
      const lowSuffix = low ? ", low life — use Recover or Snack" : "";
      setAttribute(energyRow, "aria-label", `Life ${life.current} of ${life.max}${lowSuffix}`);
      const actor = params.actorName?.trim() ?? "";
      const title = actor !== "" ? actor.toUpperCase() : "ENERGY";
      setText(energyLabel, `${title}  Lv ${params.level}`);

      const staminaMax =
        params.staminaMax === undefined ? 0 : Math.max(0, Math.floor(params.staminaMax));
      const showStamina = params.staminaMax !== undefined && staminaMax > 0;
      staminaRow.hidden = !showStamina;
      let stamina: { current: number; max: number } | null = null;
      if (showStamina) {
        stamina = syncScaledIcons(
          staminaBolts,
          staminaCount,
          params.stamina ?? staminaMax,
          staminaMax,
          energyBoltIcon,
        );
        setAttribute(staminaRow, "aria-valuemax", String(stamina.max));
        setAttribute(staminaRow, "aria-valuenow", String(stamina.current));
        setAttribute(staminaRow, "aria-label", `Energy ${stamina.current} of ${stamina.max}`);
        setAttribute(staminaRow, "data-energy", `${stamina.current}/${stamina.max}`);
      }

      const magicMax =
        params.magicMax === undefined ? 0 : Math.max(0, Math.floor(params.magicMax));
      const showMagic = params.magicMax !== undefined && magicMax > 0;
      magicRow.hidden = !showMagic;
      let magic: { current: number; max: number } | null = null;
      if (showMagic) {
        magic = syncScaledIcons(
          magicStars,
          magicCount,
          params.magic ?? magicMax,
          magicMax,
          magicStarIcon,
        );
        setAttribute(magicRow, "aria-valuemax", String(magic.max));
        setAttribute(magicRow, "aria-valuenow", String(magic.current));
        setAttribute(magicRow, "aria-label", `Magic ${magic.current} of ${magic.max}`);
        setAttribute(magicRow, "data-magic", `${magic.current}/${magic.max}`);
      }

      if (actor !== "") {
        const parts = [`Health ${life.current} of ${life.max}`];
        if (stamina !== null) parts.push(`Energy ${stamina.current} of ${stamina.max}`);
        if (magic !== null) parts.push(`Magic ${magic.current} of ${magic.max}`);
        setAttribute(energy, "aria-label", `${actor} Lv ${params.level}: ${parts.join(", ")}`);
      } else {
        setAttribute(energy, "aria-label", `Energy ${params.energy} of ${life.max}`);
      }
    },
  };
}

type PortraitSlot = {
  card: HTMLDivElement;
  img: HTMLSpanElement;
  nameNode: HTMLSpanElement;
  alertBadge: HTMLSpanElement;
  restingBadge: HTMLSpanElement;
  vitalsRow: HTMLDivElement;
  hpBadge: HTMLSpanElement;
  hpFill: HTMLSpanElement;
  enBadge: HTMLSpanElement;
  mpBadge: HTMLSpanElement;
  mpBar: HTMLSpanElement;
  mpFill: HTMLSpanElement;
  imageKey: string;
};

export type BattlePortraitStrip = {
  root: HTMLDivElement;
  render: (
    items: readonly BattlePortraitItem[],
    partyVitals?: readonly BattleMemberVitalsView[],
  ) => void;
};

function pctWidth(current: number, max: number): string {
  if (max <= 0) return "0%";
  const ratio = Math.max(0, Math.min(1, current / max));
  return `${Math.round(ratio * 100)}%`;
}

export type BattlePartyCardView = {
  name: string;
  healthState: BattleHealthState | null;
  resting: boolean;
  showAlert: boolean;
  hpText: string;
  mpText: string;
  enText: string;
  hpWidth: string;
  mpWidth: string;
  mpEmpty: boolean;
  ariaLabel: string;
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
    name: item.name,
    healthState,
    resting,
    showAlert: healthState === "danger",
    hpText: `HP ${lifeAttr}`,
    mpText: `MP ${magicAttr}`,
    enText: `EN ${energyAttr}`,
    hpWidth: resting ? "0%" : pctWidth(member.life, member.lifeMax),
    mpWidth: pctWidth(member.magic, member.magicMax),
    mpEmpty: member.magic <= 0,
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
    alertBadge.textContent = "LOW!";
    alertBadge.hidden = true;
    sub.append(restingBadge, enBadge, alertBadge);
    meta.append(title, sub);
    head.append(ring, meta);

    const vitalsRow = element("div", "battle-portrait-vitals");
    vitalsRow.hidden = true;

    const hpRow = element("div", "battle-party-bar-row is-hp");
    const hpBadge = element("span", "battle-portrait-stat is-hp");
    const hpBar = element("span", "battle-party-bar is-hp");
    hpBar.setAttribute("aria-hidden", "true");
    const hpFill = element("span", "battle-party-bar-fill");
    hpBar.append(hpFill);
    hpRow.append(hpBadge, hpBar);

    const mpRow = element("div", "battle-party-bar-row is-mp");
    const mpBadge = element("span", "battle-portrait-stat is-mp");
    const mpBar = element("span", "battle-party-bar is-mp");
    mpBar.setAttribute("aria-hidden", "true");
    const mpFill = element("span", "battle-party-bar-fill");
    mpBar.append(mpFill);
    mpRow.append(mpBadge, mpBar);

    vitalsRow.append(hpRow, mpRow);
    card.append(head, vitalsRow);
    portraits.append(card);
    return {
      card, img, nameNode, alertBadge, restingBadge, vitalsRow,
      hpBadge, hpFill, enBadge, mpBadge, mpBar, mpFill, imageKey: "",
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
          if (slot.hpFill.style.width !== cardView.hpWidth) {
            slot.hpFill.style.width = cardView.hpWidth;
          }
          if (slot.mpFill.style.width !== cardView.mpWidth) {
            slot.mpFill.style.width = cardView.mpWidth;
          }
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

        const key =
          item.image === null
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

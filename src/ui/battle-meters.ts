import "./battle-party-hud.css";
import type { BattleMemberVitalsView } from "../core";
import { applyAtlasCrop } from "./atlas";
import type { BattlePortraitItem } from "./battle-portraits";
import { element, setAttribute, setText, svgElement } from "./dom";

const leafPath = "M 2 15 C 5 2, 15 1, 22 3 C 20 12, 12 18, 2 15 M 3 14 L 19 4";
const energyBoltPath = "M11.8 1.6 L4.2 11.2 H9.6 L8.2 18.4 L15.8 8.8 H10.4 Z";
const magicStarPath = "M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z";

function leafIcon(): SVGSVGElement {
  const icon = svgElement("svg", "battle-leaf");
  icon.setAttribute("viewBox", "0 0 24 18");
  icon.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-leaf-path");
  path.setAttribute("d", leafPath);
  icon.append(path);
  return icon;
}

function energyBoltIcon(): SVGSVGElement {
  const icon = svgElement("svg", "battle-stamina-bolt");
  icon.setAttribute("viewBox", "0 0 20 20");
  icon.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-stamina-bolt-path");
  path.setAttribute("d", energyBoltPath);
  icon.append(path);
  return icon;
}

function magicStarIcon(): SVGSVGElement {
  const icon = svgElement("svg", "battle-magic-star");
  icon.setAttribute("viewBox", "0 0 20 20");
  icon.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-magic-star-path");
  path.setAttribute("d", magicStarPath);
  icon.append(path);
  return icon;
}

function portraitBadgeIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-portrait-badge-svg");
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  const add = <K extends "path" | "circle">(
    parent: Element,
    tag: K,
    className: string,
    attributes: Record<string, string>,
  ): void => {
    const node = svgElement(tag, className);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
  };
  const eager = svgElement("g", "battle-portrait-icon-eager");
  add(eager, "path", "battle-portrait-badge-shape", {
    d: "M9 2 L10.8 7.2 L16 9 L10.8 10.8 L9 16 L7.2 10.8 L2 9 L7.2 7.2 Z",
  });
  const cheering = svgElement("g", "battle-portrait-icon-cheering");
  add(cheering, "path", "battle-portrait-badge-shape", {
    d: "M9 15 C4.2 11.4 2.8 8.8 3.5 6.4 C4.3 3.9 7.2 3.5 9 6 " +
      "C10.8 3.5 13.7 3.9 14.5 6.4 C15.2 8.8 13.8 11.4 9 15 Z",
  });
  const flustered = svgElement("g", "battle-portrait-icon-flustered");
  add(flustered, "path", "battle-portrait-badge-shape", {
    d: "M9 2.4 C11.4 6.2 13.4 8.8 13.4 11.4 C13.4 13.9 11.4 15.6 9 15.6 " +
      "C6.6 15.6 4.6 13.9 4.6 11.4 C4.6 8.8 6.6 6.2 9 2.4 Z",
  });
  add(flustered, "circle", "battle-portrait-badge-shine", { cx: "7.6", cy: "10.6", r: "1.1" });
  const radiant = svgElement("g", "battle-portrait-icon-radiant");
  add(radiant, "path", "battle-portrait-badge-shape", {
    d: "M9 1.8 L11.1 6.7 L16.4 7.2 L12.3 10.6 L13.6 15.8 L9 13 " +
      "L4.4 15.8 L5.7 10.6 L1.6 7.2 L6.9 6.7 Z",
  });
  const startled = svgElement("g", "battle-portrait-icon-startled");
  add(startled, "path", "battle-portrait-badge-shape", {
    d: "M7.5 2.4 H10.5 L9.9 10.6 H8.1 Z",
  });
  add(startled, "circle", "battle-portrait-badge-shape", { cx: "9", cy: "13.9", r: "1.6" });
  svg.append(eager, cheering, flustered, radiant, startled);
  return svg;
}

function syncScaledIcons(
  container: HTMLElement,
  countNode: HTMLElement,
  currentRaw: number,
  maxRaw: number,
  makeIcon: () => SVGSVGElement,
): { current: number; max: number } {
  const max = Math.max(0, Math.floor(maxRaw));
  const shown = Math.min(10, max);
  const current = Math.max(0, Math.min(max, Math.floor(currentRaw)));
  const filled =
    max <= 10
      ? current
      : current === 0
        ? 0
        : Math.min(10, Math.max(1, Math.round((current / max) * 10)));
  while (container.children.length < shown) container.append(makeIcon());
  while (container.children.length > shown) container.lastElementChild?.remove();
  container.classList.toggle("is-compact", max > 5 && max <= 10);
  container.classList.toggle("is-capped", max > 10);
  for (let index = 0; index < container.children.length; index += 1) {
    container.children.item(index)?.classList.toggle("is-full", index < filled);
  }
  countNode.hidden = max <= 10;
  setText(countNode, `${current}/${max}`);
  return { current, max };
}

export type BattleHealthState = "ok" | "caution" | "danger" | "resting";

/** Classifies a character's battle HP into ok, caution, danger, or resting cues. */
export function classifyBattleHealthState(life: number, lifeMax: number): BattleHealthState {
  const max = Math.max(0, Math.floor(lifeMax));
  const current = Math.max(0, Math.min(max, Math.floor(life)));
  if (max <= 0 || current <= 0) return "resting";
  if (current <= 1 || current / max <= 0.35) return "danger";
  if (current / max <= 0.5) return "caution";
  return "ok";
}

/** Returns true when Fae has 1 remaining leaf on a live battle energy meter. */
export function isLowBattleLife(energy: number, energyMax: number): boolean {
  const max = Math.max(0, Math.floor(energyMax));
  const current = Math.max(0, Math.min(max, Math.floor(energy)));
  return max > 0 && current > 0 && current <= 1;
}

/** Projects trouble/resting/revival health transitions into polite VoiceOver alerts. */
export function battlePartyHealthAlert(
  prev: ReadonlyMap<string, BattleHealthState>,
  next: readonly { id: string; name: string; healthState: BattleHealthState }[],
): string | null {
  const alerts: string[] = [];
  for (const member of next) {
    const before = prev.get(member.id);
    if (before === undefined) continue;
    const now = member.healthState;
    if (before !== "resting" && now === "resting") alerts.push(`${member.name} is resting!`);
    else if (before === "resting" && now !== "resting") alerts.push(`${member.name} is back up!`);
    else if (before !== "danger" && before !== "resting" && now === "danger") {
      alerts.push(`${member.name} is low on health!`);
    }
  }
  return alerts.length > 0 ? alerts.join(" ") : null;
}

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

const BATTLE_LASSO_LOOP =
  "M8.7 10.72 C7.63 9.42 8.32 7.42 10.4 5.75 C12.49 4.09 15.49 3.14 17.84 3.41 " +
  "C20.19 3.68 21.36 5.1 20.73 6.93 C20.1 8.76 17.82 10.58 15.08 11.44 " +
  "C12.34 12.3 9.76 12.01 8.7 10.72 Z";
const BATTLE_LASSO_TAIL =
  "M8.7 10.72 C6.6 12.3 6.9 14.7 10.35 15.6 C13.95 16.5 13.65 20.1 7.8 19.35";
const BATTLE_LASSO_ARCS: readonly [string, string][] = [
  ["coral", "M8.7 10.72 C7.63 9.42 8.32 7.42 10.4 5.75"],
  ["gold", "M10.4 5.75 C12.49 4.09 15.49 3.14 17.84 3.41"],
  ["mint", "M17.84 3.41 C20.19 3.68 21.36 5.1 20.73 6.93"],
  ["sky", "M20.73 6.93 C20.1 8.76 17.82 10.58 15.08 11.44"],
  ["lavender", "M15.08 11.44 C12.34 12.3 9.76 12.01 8.7 10.72"],
  ["coral", "M8.7 10.72 C7.65 11.51 7.2 12.51 7.44 13.42"],
  ["gold", "M7.44 13.42 C7.69 14.33 8.63 15.15 10.35 15.6"],
  ["mint", "M10.35 15.6 C12.15 16.05 12.98 17.18 12.62 18.09"],
  ["sky", "M12.62 18.09 C12.26 19.01 10.73 19.73 7.8 19.35"],
];
const BATTLE_LASSO_STAR =
  "M6.45 16.42 L7.18 18.05 L8.95 18.24 L7.63 19.43 L7.99 21.17 " +
  "L6.45 20.29 L4.91 21.17 L5.27 19.43 L3.95 18.24 L5.72 18.05 Z";

/** Inline SVG rainbow lasso icon for the Battle Lasso Assist button (`0 0 24 24`). */
export function battleLassoIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-lasso-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const loop = svgElement("path", "battle-lasso-loop");
  loop.setAttribute("d", BATTLE_LASSO_LOOP);
  const tail = svgElement("path", "battle-lasso-tail");
  tail.setAttribute("d", BATTLE_LASSO_TAIL);
  svg.append(loop, tail);
  for (const [band, d] of BATTLE_LASSO_ARCS) {
    const arc = svgElement("path", `battle-lasso-rope battle-lasso-band-${band}`);
    arc.setAttribute("d", d);
    svg.append(arc);
  }
  const knot = svgElement("ellipse", "battle-lasso-knot");
  knot.setAttribute("cx", "8.7");
  knot.setAttribute("cy", "10.72");
  knot.setAttribute("rx", "2.15");
  knot.setAttribute("ry", "1.45");
  knot.setAttribute("transform", "rotate(-22 8.7 10.72)");
  const star = svgElement("path", "battle-lasso-star");
  star.setAttribute("d", BATTLE_LASSO_STAR);
  svg.append(knot, star);
  return svg;
}

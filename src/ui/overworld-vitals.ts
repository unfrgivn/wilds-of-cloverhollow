import "./overworld-vitals.css";
import { element, setAttribute, setText, svgElement } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import { createPausableToastTimer } from "./toast-pause";

export const OVERWORLD_HEAL_TOAST_DURATION_MS = 2200;

/** Returns true when Fae is at 1 (or 0) leaf on a multi-leaf overworld meter. */
export function isLowOverworldLife(life: number, lifeMax: number): boolean {
  const max = Math.max(0, Math.floor(lifeMax));
  const current = Math.max(0, Math.min(max, Math.floor(life)));
  return max > 1 && current <= 1;
}

export type OverworldVitalsView = {
  visible: boolean;
  level: number;
  life: number;
  lifeMax: number;
  energy: number;
  energyMax: number;
  magic: number;
  magicMax: number;
};

export type OverworldVitalsControl = {
  render: (view: OverworldVitalsView) => void;
  showHealToast: (message: string) => void;
  hideHealToast: () => void;
  onClick: (callback: () => void) => void;
};

const leafPath = "M 2 15 C 5 2, 15 1, 22 3 C 20 12, 12 18, 2 15 M 3 14 L 19 4";
const energyBoltPath = "M11.8 1.6 L4.2 11.2 H9.6 L8.2 18.4 L15.8 8.8 H10.4 Z";
const magicStarPath = "M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z";

function overworldVitalIcon(
  cls: string, viewBox: string, pathCls: string, d: string,
): SVGSVGElement {
  const icon = svgElement("svg", cls);
  icon.setAttribute("viewBox", viewBox);
  icon.setAttribute("aria-hidden", "true");
  const path = svgElement("path", pathCls);
  path.setAttribute("d", d);
  icon.append(path);
  return icon;
}

const overworldLeafIcon = (): SVGSVGElement =>
  overworldVitalIcon("overworld-leaf", "0 0 24 18", "overworld-leaf-path", leafPath);
const overworldEnergyBoltIcon = (): SVGSVGElement =>
  overworldVitalIcon("overworld-energy-bolt", "0 0 20 20", "overworld-energy-bolt-path",
    energyBoltPath);
const overworldMagicStarIcon = (): SVGSVGElement =>
  overworldVitalIcon("overworld-magic-star", "0 0 20 20", "overworld-magic-star-path",
    magicStarPath);

function makeVitalsRow(iconsClass: string, badgeClass: string, badgeText?: string): {
  row: HTMLDivElement; icons: HTMLDivElement; count: HTMLSpanElement; badge: HTMLSpanElement;
} {
  const row = element("div", "overworld-vitals-row");
  row.setAttribute("role", "meter");
  row.setAttribute("aria-valuemin", "0");
  const icons = element("div", iconsClass);
  const count = element("span", "overworld-vitals-count");
  count.hidden = true;
  const badge = element("span", badgeClass);
  if (badgeText !== undefined) badge.textContent = badgeText;
  row.append(icons, count, badge);
  return { row, icons, count, badge };
}

function syncVitalsMeter(row: HTMLElement, label: string, current: number, max: number): void {
  setAttribute(row, "aria-valuemax", String(max));
  setAttribute(row, "aria-valuenow", String(current));
  setAttribute(row, "aria-valuetext", `${current}/${max}`);
  setAttribute(row, "aria-label", `${label} ${current} of ${max}`);
}

function syncIconBar(
  container: HTMLElement,
  countNode: HTMLElement,
  currentRaw: number,
  maxRaw: number,
  makeIcon: () => SVGSVGElement,
): { current: number; max: number } {
  const max = Math.max(0, Math.floor(maxRaw));
  const current = Math.max(0, Math.min(max, Math.floor(currentRaw)));
  const shown = Math.min(10, max);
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

export function createOverworldVitals(root: HTMLElement): OverworldVitalsControl {
  let clickHandler: () => void = () => undefined;

  const button = element("button", "sticker-ui overworld-vitals", root);
  button.type = "button";
  button.title = "Open Fae's Journal & Camp (J)";
  button.hidden = true;

  const {
    row: lifeRow, icons: leaves, count: leafCount, badge: levelPill,
  } = makeVitalsRow("overworld-leaves", "overworld-vitals-lv");
  const {
    row: energyRow, icons: energyBolts, count: energyCount,
  } = makeVitalsRow("overworld-energy-bolts", "overworld-vitals-en", "EN");
  const {
    row: magicRow, icons: magicStars, count: magicCount,
  } = makeVitalsRow("overworld-magic-stars", "overworld-vitals-mp", "MP");

  button.append(lifeRow, energyRow, magicRow);
  button.addEventListener("click", () => {
    if (!button.hidden) clickHandler();
  });

  const toast = element("div", "sticker-ui overworld-heal-toast is-interactive", root);
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;
  const toastText = element("span", "overworld-heal-toast-text", toast);
  let toastMedallionMounted = false;

  const toastTimer = createPausableToastTimer(toast, () => {
    toast.hidden = true;
  });

  const hideHealToast = (): void => {
    toast.hidden = true;
    toastTimer.clear();
  };

  toast.addEventListener("click", (event) => {
    if (toast.hidden) return;
    event.stopPropagation();
    hideHealToast();
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      hideHealToast();
    }
  });

  const showHealToast = (message: string): void => {
    toastTimer.clear();
    if (!toastMedallionMounted) {
      toastMedallionMounted = true;
      void preloadPortraitMedallions();
      toast.prepend(
        createPortraitMedallion("fae", "happy", {
          size: 22,
          className: "overworld-heal-toast-fae",
        }),
      );
    }
    setText(toastText, message);
    toast.hidden = false;
    toastTimer.start(OVERWORLD_HEAL_TOAST_DURATION_MS);
  };

  return {
    onClick: (callback) => {
      clickHandler = callback;
    },
    showHealToast,
    hideHealToast,
    render: (view) => {
      button.hidden = !view.visible;
      if (!view.visible) return;
      const life = syncIconBar(leaves, leafCount, view.life, view.lifeMax, overworldLeafIcon);
      const energy = syncIconBar(
        energyBolts, energyCount, view.energy, view.energyMax, overworldEnergyBoltIcon,
      );
      const magic = syncIconBar(
        magicStars, magicCount, view.magic, view.magicMax, overworldMagicStarIcon,
      );
      const low = isLowOverworldLife(life.current, life.max);
      syncVitalsMeter(lifeRow, "Life", life.current, life.max);
      syncVitalsMeter(energyRow, "Energy", energy.current, energy.max);
      syncVitalsMeter(magicRow, "Magic", magic.current, magic.max);
      setText(levelPill, `Lv ${view.level}`);
      setAttribute(button, "data-life", `${life.current}/${life.max}`);
      setAttribute(button, "data-energy", `${energy.current}/${energy.max}`);
      setAttribute(button, "data-magic", `${magic.current}/${magic.max}`);
      setAttribute(button, "data-low-life", low ? "on" : "off");
      const vitalsLabel =
        `Life ${life.current} of ${life.max}, Energy ${energy.current} of ${energy.max}, ` +
        `Magic ${magic.current} of ${magic.max}`;
      const lowSuffix = low ? ", low life — rest or open Camp to heal" : "";
      setAttribute(button, "aria-label", `${vitalsLabel}${lowSuffix}. Open Journal`);
    },
  };
}

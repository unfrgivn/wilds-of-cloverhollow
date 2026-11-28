import { element, setAttribute, setText, svgElement } from "./dom";

const leafPath = "M 2 15 C 5 2, 15 1, 22 3 C 20 12, 12 18, 2 15 M 3 14 L 19 4";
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

function magicStarIcon(): SVGSVGElement {
  const icon = svgElement("svg", "battle-magic-star");
  icon.setAttribute("viewBox", "0 0 20 20");
  icon.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-magic-star-path");
  path.setAttribute("d", magicStarPath);
  icon.append(path);
  return icon;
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

/** Returns true when Fae has 1 remaining leaf on a live battle energy meter. */
export function isLowBattleLife(energy: number, energyMax: number): boolean {
  const max = Math.max(0, Math.floor(energyMax));
  const current = Math.max(0, Math.min(max, Math.floor(energy)));
  return max > 0 && current > 0 && current <= 1;
}

export type BattleEnergyMeter = {
  root: HTMLElement;
  render: (params: {
    energy: number;
    energyMax: number;
    level: number;
    magic?: number;
    magicMax?: number;
  }) => void;
};

/** Builds the top-left battle ENERGY + MP sticker meter. */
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

  energy.append(energyLabel, energyRow, magicRow);

  return {
    root: energy,
    render: (params) => {
      const life = syncScaledIcons(leaves, count, params.energy, params.energyMax, leafIcon);
      const low = isLowBattleLife(life.current, life.max);
      setAttribute(energy, "data-low-life", low ? "on" : "off");
      setAttribute(energy, "aria-label", `Energy ${params.energy} of ${life.max}`);
      setAttribute(energyRow, "aria-valuemax", String(life.max));
      setAttribute(energyRow, "aria-valuenow", String(life.current));
      const lowSuffix = low ? ", low life — use Recover or Snack" : "";
      setAttribute(energyRow, "aria-label", `Life ${life.current} of ${life.max}${lowSuffix}`);
      setText(energyLabel, `ENERGY  Lv ${params.level}`);

      const magicMax = params.magicMax === undefined ? 0 : Math.max(0, Math.floor(params.magicMax));
      const showMagic = params.magicMax !== undefined && magicMax > 0;
      magicRow.hidden = !showMagic;
      if (showMagic) {
        const magic = syncScaledIcons(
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
    },
  };
}

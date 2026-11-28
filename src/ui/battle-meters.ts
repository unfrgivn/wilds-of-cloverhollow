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

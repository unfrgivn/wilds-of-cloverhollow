import { setText, svgElement } from "./dom";

const LEAF_PATH = "M 2 15 C 5 2, 15 1, 22 3 C 20 12, 12 18, 2 15 M 3 14 L 19 4";
const ENERGY_BOLT_PATH = "M11.8 1.6 L4.2 11.2 H9.6 L8.2 18.4 L15.8 8.8 H10.4 Z";
const MAGIC_STAR_PATH =
  "M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z";

const addPath = (cls: string, d: string): SVGPathElement => {
  const p = svgElement("path", cls);
  p.setAttribute("d", d);
  return p;
};

function singlePathIcon(
  svgClass: string, viewBox: string, pathClass: string, d: string,
): SVGSVGElement {
  const icon = svgElement("svg", svgClass);
  icon.setAttribute("viewBox", viewBox);
  icon.setAttribute("aria-hidden", "true");
  icon.append(addPath(pathClass, d));
  return icon;
}

export const leafIcon = (): SVGSVGElement =>
  singlePathIcon("battle-leaf", "0 0 24 18", "battle-leaf-path", LEAF_PATH);
export const energyBoltIcon = (): SVGSVGElement =>
  singlePathIcon("battle-stamina-bolt", "0 0 20 20", "battle-stamina-bolt-path", ENERGY_BOLT_PATH);
export const magicStarIcon = (): SVGSVGElement =>
  singlePathIcon("battle-magic-star", "0 0 20 20", "battle-magic-star-path", MAGIC_STAR_PATH);

type BadgeShape = readonly ["path" | "circle", string, Readonly<Record<string, string>>];

const PORTRAIT_BADGE_GROUPS: readonly (readonly [string, readonly BadgeShape[]])[] = [
  ["eager", [["path", "battle-portrait-badge-shape", {
    d: "M9 2 L10.8 7.2 L16 9 L10.8 10.8 L9 16 L7.2 10.8 L2 9 L7.2 7.2 Z",
  }]]],
  ["cheering", [["path", "battle-portrait-badge-shape", {
    d: "M9 15 C4.2 11.4 2.8 8.8 3.5 6.4 C4.3 3.9 7.2 3.5 9 6 " +
      "C10.8 3.5 13.7 3.9 14.5 6.4 C15.2 8.8 13.8 11.4 9 15 Z",
  }]]],
  ["flustered", [
    ["path", "battle-portrait-badge-shape", {
      d: "M9 2.4 C11.4 6.2 13.4 8.8 13.4 11.4 C13.4 13.9 11.4 15.6 9 15.6 " +
        "C6.6 15.6 4.6 13.9 4.6 11.4 C4.6 8.8 6.6 6.2 9 2.4 Z",
    }],
    ["circle", "battle-portrait-badge-shine", { cx: "7.6", cy: "10.6", r: "1.1" }],
  ]],
  ["radiant", [["path", "battle-portrait-badge-shape", {
    d: "M9 1.8 L11.1 6.7 L16.4 7.2 L12.3 10.6 L13.6 15.8 L9 13 " +
      "L4.4 15.8 L5.7 10.6 L1.6 7.2 L6.9 6.7 Z",
  }]]],
  ["startled", [
    ["path", "battle-portrait-badge-shape", { d: "M7.5 2.4 H10.5 L9.9 10.6 H8.1 Z" }],
    ["circle", "battle-portrait-badge-shape", { cx: "9", cy: "13.9", r: "1.6" }],
  ]],
];

export function portraitBadgeIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-portrait-badge-svg");
  svg.setAttribute("viewBox", "0 0 18 18");
  svg.setAttribute("aria-hidden", "true");
  for (const [mood, shapes] of PORTRAIT_BADGE_GROUPS) {
    const group = svgElement("g", `battle-portrait-icon-${mood}`);
    for (const [tag, className, attrs] of shapes) {
      const node = svgElement(tag, className);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      group.append(node);
    }
    svg.append(group);
  }
  return svg;
}

export function syncScaledIcons(
  container: HTMLElement, countNode: HTMLElement,
  currentRaw: number, maxRaw: number, makeIcon: () => SVGSVGElement,
): { current: number; max: number } {
  const max = Math.max(0, Math.floor(maxRaw));
  const shown = Math.min(10, max);
  const current = Math.max(0, Math.min(max, Math.floor(currentRaw)));
  const filled = max <= 10
    ? current
    : current === 0 ? 0 : Math.min(10, Math.max(1, Math.round((current / max) * 10)));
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
  svg.append(
    addPath("battle-lasso-loop", BATTLE_LASSO_LOOP),
    addPath("battle-lasso-tail", BATTLE_LASSO_TAIL),
  );
  for (const [band, d] of BATTLE_LASSO_ARCS) {
    svg.append(addPath(`battle-lasso-rope battle-lasso-band-${band}`, d));
  }
  const knot = svgElement("ellipse", "battle-lasso-knot");
  for (const [k, v] of [
    ["cx", "8.7"], ["cy", "10.72"], ["rx", "2.15"], ["ry", "1.45"],
    ["transform", "rotate(-22 8.7 10.72)"],
  ] as const) knot.setAttribute(k, v);
  svg.append(knot, addPath("battle-lasso-star", BATTLE_LASSO_STAR));
  return svg;
}

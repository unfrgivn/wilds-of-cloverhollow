const SVG_NS = "http://www.w3.org/2000/svg";

// One set of cut paper: flat shapes with straight, slightly crooked scissor edges and no
// outlines. They are read on the plum buttons, so every one leads with cream or gold.
const CREAM = "#fffaf0"; const GOLD = "#ffc93d"; const RED = "#f0617a"; const MINT = "#8fd9b6";
const LILAC = "#b79ade"; const PLUM = "#3b2a63"; const WOOD = "#e8a85c";

type Shape = readonly [fill: string, path: string, part?: string];

const ICONS = {
  journal: [
    [CREAM, "M3 7.4 L15.2 10 L15.4 27.6 L3.4 25 Z"],
    [CREAM, "M29 7.2 L16.8 10 L16.6 27.6 L28.6 25.2 Z"],
    [LILAC, "M5.6 13 L12.8 14.4 L12.6 16.4 L5.6 15 Z M5.6 18 L12.8 19.4 L12.6 21.4 L5.6 20 Z"],
    [RED, "M20 9.2 L25.4 8 L25.6 18.4 L22.8 15.8 L20.2 19.2 Z"],
  ],
  lantern: [
    [CREAM, "M12.6 5.4 L13.4 1.8 L18.8 1.6 L19.6 5.4 L17.4 5.6 L17 3.8 L15.2 3.8 L14.8 5.6 Z"],
    [GOLD, "M16 4.2 L27 11.8 L5.2 12 Z"],
    [LILAC, "M8.2 13.4 L23.8 13.2 L22.4 25 L9.8 25.2 Z", "lantern-icon-glass"],
    [GOLD, "M16.2 14.4 L19.8 19.8 L18.8 22.6 L16 23.8 L13.2 22.6 L12.4 19.8 Z"],
    [CREAM, "M7.8 13.2 L10.6 13.2 L12 25.2 L9.4 25.2 Z M21.6 13.2 L24.2 13.2 L22.6 25 L20.2 25 Z " +
      "M6.8 25.6 L25.4 25.4 L24.4 30 L7.8 30.2 Z"],
  ],
  flute: [
    [WOOD, "M1.8 24.6 L25.2 9.4 L29.4 15.8 L6 31 Z"],
    [RED, "M21.6 11.8 L24.4 10 L28.6 16.4 L25.8 18.2 Z"],
    [PLUM, "M9 23.6 L11.2 22.2 L12.6 24.4 L10.4 25.8 Z M13.4 20.8 L15.6 19.4 L17 21.6 L14.8 23 Z " +
      "M17.8 18 L20 16.6 L21.4 18.8 L19.2 20.2 Z"],
    [CREAM, "M10.6 2.6 L17.4 4.8 L16.4 7.8 L12.6 6.6 L12.4 13.4 L9.8 15.8 L6.2 15.2 L5.4 12.6 " +
      "L7.6 10.6 L10.2 11 Z"],
  ],
  lasso: [
    [GOLD, "M8 4.4 L17.4 1.8 L26.6 3.6 L31 9.4 L29 16 L20.4 20 L10.6 19 L4.6 14.4 L4.4 8.6 Z " +
      "M9.4 8.2 L8.6 12.2 L12.2 15.2 L19.6 16 L25.4 13.4 L27 9.6 L24.6 6.6 L17.8 5.4 L11.4 6.4 Z"],
    [GOLD, "M7.6 17.6 L11.4 18.4 L9.6 22.4 L12 24.6 L19 23.6 L22.4 26 L21.6 30.8 L18 30.4 " +
      "L18.6 27.4 L11.2 28.6 L6 25 L6 21.6 Z"],
    [CREAM, "M5.8 13.8 L12.6 15.2 L11.2 20.8 L4.6 19.2 Z"],
  ],
  turnLeft: [
    [CREAM, "M3 13.4 L12.4 4.6 L12.8 9.6 L21 9.8 L27 14.8 L28.2 22.6 L25.4 28 L20.6 26.2 " +
      "L22.4 22 L21.6 18.2 L19 16.6 L12.8 16.8 L13 21.8 Z"],
  ],
  turnRight: [
    [CREAM, "M29 13.4 L19.6 4.6 L19.2 9.6 L11 9.8 L5 14.8 L3.8 22.6 L6.6 28 L11.4 26.2 " +
      "L9.6 22 L10.4 18.2 L13 16.6 L19.2 16.8 L19 21.8 Z"],
  ],
  swap: [
    [CREAM, "M5 9.4 L19.4 9 L19.2 4.2 L29 12 L19.6 19.6 L19.6 14.8 L5.4 15 Z"],
    [GOLD, "M27 22.8 L12.6 22.6 L12.8 17.8 L3 25.4 L12.4 31 L12.4 28.4 L26.6 28.6 Z"],
  ],
} satisfies Record<string, readonly Shape[]>;

export type PopIconName = keyof typeof ICONS;

export function popIcon(name: PopIconName): SVGSVGElement {
  const icon = document.createElementNS(SVG_NS, "svg");
  icon.setAttribute("class", `pop-icon ${name}-icon`); icon.setAttribute("viewBox", "0 0 32 32");
  icon.setAttribute("aria-hidden", "true");
  for (const [fill, path, part] of ICONS[name]) {
    const node = document.createElementNS(SVG_NS, "path");
    node.setAttribute("d", path); node.setAttribute("fill", fill);
    node.setAttribute("fill-rule", "evenodd");
    if (part !== undefined) node.setAttribute("class", part);
    icon.append(node);
  }
  return icon;
}

export const journalIcon = (): SVGSVGElement => popIcon("journal");
export const lanternIcon = (): SVGSVGElement => popIcon("lantern");
export const fluteIcon = (): SVGSVGElement => popIcon("flute");
export const lassoIcon = (): SVGSVGElement => popIcon("lasso");

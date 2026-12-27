const SVG_NS = "http://www.w3.org/2000/svg";

// One set of cut paper: flat shapes with straight, slightly crooked scissor edges and no
// outlines. They are read on the plum buttons, so every one leads with cream or gold.
const CREAM = "#fffaf0"; const GOLD = "#ffc93d"; const RED = "#f0617a"; const MINT = "#8fd9b6";
const LILAC = "#b79ade"; const PLUM = "#3b2a63"; const WOOD = "#e8a85c";
const ORANGE = "#f89a27"; const SKY = "#5cc0ea";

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
    [WOOD, "M1.4 23 L25.2 3.4 L31 10.4 L7.2 30 Z"],
    [RED, "M22.4 5.7 L25.2 3.4 L31 10.4 L28.2 12.7 Z"],
    [CREAM, "M1.4 23 L6.4 18.9 L12.2 25.9 L7.2 30 Z"],
    [PLUM, "M4.8 24.4 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 Z " +
      "M11.3 19 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z " +
      "M16.3 14.9 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z " +
      "M21.3 10.8 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z"],
  ],
  lasso: [
    [SKY, "M20.8 18.5 L21.3 19.8 L21.5 20.9 L21.5 22.0 L21.3 23.0 L21.0 24.0 L20.4 24.9 " +
      "L19.6 25.8 L22.3 28.2 L23.4 27.1 L24.3 25.6 L24.9 24.0 L25.2 22.3 L25.2 20.6 " +
      "L24.8 18.8 L24.3 17.3 Z"],
    [MINT, "M19.9 25.4 L19.0 26.2 L17.9 26.8 L16.8 27.2 L15.5 27.5 L14.2 27.5 L12.7 27.4 " +
      "L11.2 27.1 L10.5 30.7 L12.2 31.1 L14.1 31.2 L16.0 31.1 L17.8 30.8 L19.5 30.2 " +
      "L21.0 29.3 L22.3 28.3 Z"],
    [RED, "M11.6 27.2 L10.1 26.7 L8.8 26.1 L7.5 25.3 L6.4 24.4 L5.4 23.4 L4.7 22.3 " +
      "L4.0 21.1 L0.7 22.8 L1.5 24.3 L2.6 25.8 L3.9 27.2 L5.4 28.4 L7.0 29.4 " +
      "L8.8 30.2 L10.5 30.8 Z"],
    [ORANGE, "M4.2 21.5 L3.7 20.2 L3.5 19.1 L3.5 18.0 L3.7 17.0 L4.0 16.0 L4.6 15.1 " +
      "L5.4 14.2 L2.7 11.8 L1.6 12.9 L0.7 14.4 L0.1 16.0 L-0.2 17.7 L-0.2 19.4 " +
      "L0.2 21.2 L0.7 22.7 Z"],
    [MINT, "M5.1 14.6 L6.0 13.8 L7.1 13.2 L8.2 12.8 L9.5 12.5 L10.8 12.5 L12.3 12.6 " +
      "L13.8 12.9 L14.5 9.3 L12.8 8.9 L10.9 8.8 L9.0 8.9 L7.2 9.2 L5.5 9.8 L4.0 10.7 " +
      "L2.7 11.7 Z"],
    [LILAC, "M13.4 12.8 L14.9 13.3 L16.2 13.9 L17.5 14.7 L18.6 15.6 L19.6 16.6 L20.3 17.7 " +
      "L21.0 18.9 L24.3 17.2 L23.5 15.7 L22.4 14.2 L21.1 12.8 L19.6 11.6 L18.0 10.6 " +
      "L16.2 9.8 L14.5 9.2 Z"],
    [LILAC, "M23.8 18.9 L24.3 18.3 L24.8 17.6 L25.3 16.7 L25.6 15.8 L25.9 14.8 L25.9 13.9 " +
      "L22.7 13.7 L22.7 14.3 L22.6 14.8 L22.4 15.4 L22.1 15.8 L21.8 16.3 L21.3 16.9 Z"],
    [RED, "M25.9 14.1 L25.9 13.2 L25.8 12.3 L25.6 11.4 L25.4 10.6 L25.2 9.9 L24.9 9.1 " +
      "L21.9 10.2 L22.1 10.9 L22.3 11.5 L22.5 12.2 L22.7 12.8 L22.7 13.4 L22.7 14.1 Z"],
    [ORANGE, "M25.0 9.4 L24.8 8.7 L24.6 8.2 L24.5 8.3 L24.3 8.6 L24.5 8.6 L25.2 8.5 " +
      "L24.9 5.4 L24.1 5.4 L22.8 5.8 L21.6 7.1 L21.5 8.6 L21.7 9.6 L22.0 10.4 Z"],
    [MINT, "M25.0 8.6 L25.9 8.4 L27.0 8.1 L27.9 7.4 L28.7 6.7 L29.2 5.8 L29.6 5.1 " +
      "L26.8 3.6 L26.5 4.2 L26.2 4.7 L25.9 5.0 L25.6 5.2 L25.2 5.3 L24.6 5.4 Z"],
    [SKY, "M29.5 5.3 L29.8 4.7 L30.1 4.1 L30.3 3.8 L30.6 3.6 L30.8 3.4 L31.3 3.4 " +
      "L30.7 0.2 L29.8 0.4 L28.7 0.9 L27.9 1.7 L27.4 2.5 L27.0 3.2 L26.6 3.9 Z"],
    [GOLD, "M24.0 15.1 L24.9 15.8 L25.6 18.2 L25.3 19.4 L21.2 20.8 L20.2 19.9 L19.5 17.5 " +
      "L19.8 16.4 Z"],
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

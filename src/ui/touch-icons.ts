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
    [RED, "M12.5 16.5 L10.8 16.3 L9.3 15.9 L8.0 15.3 L6.9 14.7 L6.1 14.0 L5.5 13.3 " +
      "L5.1 12.3 L1.6 14.0 L2.3 15.3 L3.4 16.6 L4.7 17.8 L6.3 18.7 L8.1 19.5 " +
      "L10.0 20.0 L11.9 20.3 Z"],
    [ORANGE, "M5.3 12.8 L5.0 11.9 L5.0 11.1 L5.2 10.3 L5.6 9.4 L6.3 8.5 L7.2 7.6 L8.5 6.7 " +
      "L6.3 3.6 L4.8 4.7 L3.5 6.0 L2.4 7.4 L1.6 9.0 L1.2 10.6 L1.2 12.3 L1.6 13.8 Z"],
    [GOLD, "M8.2 6.9 L9.6 6.1 L11.1 5.4 L12.8 4.8 L14.5 4.5 L16.3 4.2 L18.1 4.2 L19.9 4.3 " +
      "L20.2 0.5 L18.2 0.4 L16.0 0.4 L13.9 0.7 L11.8 1.2 L9.8 1.8 L7.9 2.7 L6.2 3.6 Z"],
    [MINT, "M19.5 4.3 L21.2 4.5 L22.7 4.9 L24.0 5.5 L25.1 6.1 L25.9 6.8 L26.5 7.5 " +
      "L26.9 8.5 L30.4 6.8 L29.7 5.5 L28.6 4.2 L27.3 3.0 L25.7 2.1 L23.9 1.3 " +
      "L22.0 0.8 L20.1 0.5 Z"],
    [SKY, "M26.7 8.0 L27.0 8.9 L27.0 9.7 L26.8 10.5 L26.4 11.4 L25.7 12.3 L24.8 13.2 " +
      "L23.5 14.1 L25.7 17.2 L27.2 16.1 L28.5 14.8 L29.6 13.4 L30.4 11.8 L30.8 10.2 " +
      "L30.8 8.5 L30.4 7.0 Z"],
    [LILAC, "M23.8 13.9 L22.4 14.7 L20.9 15.4 L19.2 16.0 L17.5 16.3 L15.7 16.6 L13.9 16.6 " +
      "L12.1 16.5 L11.8 20.3 L13.8 20.4 L16.0 20.4 L18.1 20.1 L20.2 19.6 L22.2 19.0 " +
      "L24.1 18.1 L25.8 17.2 Z"],
    [RED, "M10.7 17.5 L10.2 18.3 L9.7 19.2 L9.2 20.2 L8.8 21.1 L8.4 22.1 L8.2 23.1 " +
      "L11.5 24.0 L11.8 23.2 L12.1 22.4 L12.4 21.6 L12.8 20.9 L13.2 20.1 L13.7 19.3 Z"],
    [ORANGE, "M8.2 22.9 L8.0 23.9 L7.8 25.1 L7.8 26.3 L8.0 27.5 L8.6 28.8 L9.2 29.7 " +
      "L12.0 27.6 L11.6 27.1 L11.4 26.6 L11.3 26.0 L11.3 25.3 L11.4 24.6 L11.6 23.7 Z"],
    [GOLD, "M9.3 29.8 L10.2 30.6 L11.5 31.2 L12.7 31.5 L13.8 31.6 L15.0 31.5 L16.0 31.4 " +
      "L15.5 27.9 L14.7 28.1 L13.9 28.1 L13.2 28.0 L12.6 27.9 L12.1 27.7 L11.6 27.2 Z"],
    [MINT, "M15.9 31.4 L16.9 31.2 L18.1 30.8 L19.1 30.2 L20.0 29.5 L20.8 28.8 L21.5 28.0 " +
      "L19.0 25.6 L18.4 26.3 L17.8 26.8 L17.2 27.2 L16.6 27.6 L15.9 27.8 L15.2 28.0 Z"],
    [SKY, "M21.4 28.2 L22.0 27.5 L22.6 26.8 L23.2 26.2 L23.7 25.8 L24.3 25.4 L25.1 25.2 " +
      "L23.9 21.9 L22.8 22.3 L21.8 22.9 L20.9 23.6 L20.1 24.4 L19.4 25.1 L18.8 25.8 Z"],
    [LILAC, "M24.7 25.3 L25.4 25.1 L26.1 25.0 L26.9 25.0 L27.6 25.0 L28.4 25.2 L29.3 25.3 " +
      "L29.9 21.9 L29.0 21.7 L28.0 21.6 L27.0 21.5 L25.9 21.5 L24.8 21.7 L23.8 21.9 Z"],
    [CREAM, "M16.7 17.0 L16.7 18.6 L13.6 23.8 L11.9 24.7 L7.1 22.3 L6.6 20.6 L9.6 14.9 " +
      "L11.4 13.9 L14.2 14.8 Z"],
    [PLUM, "M15.9 20.0 L15.1 21.4 L12.5 20.9 L10.0 19.6 L8.1 17.5 L8.9 16.1 L11.0 18.2 " +
      "L13.2 19.3 Z"],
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

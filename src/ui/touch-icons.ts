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
    [WOOD, "M1.4 23 L25.2 3.4 L31 10.4 L7.2 30 Z"],
    [RED, "M22.4 5.7 L25.2 3.4 L31 10.4 L28.2 12.7 Z"],
    [CREAM, "M1.4 23 L6.4 18.9 L12.2 25.9 L7.2 30 Z"],
    [PLUM, "M4.8 24.4 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 Z " +
      "M11.3 19 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z " +
      "M16.3 14.9 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z " +
      "M21.3 10.8 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 Z"],
  ],
  lasso: [
    [GOLD, "M7.7 11.8 a11 10.6 0 1 0 22 0 a11 10.6 0 1 0 -22 0 Z M11.3 11.8 a7.4 7 0 1 0 " +
      "14.8 0 a7.4 7 0 1 0 -14.8 0 Z"],
    [GOLD, "M9.4 19.6 C2 23.4 1.4 31.4 11 31 C18.4 30.8 22 27 30.4 30 L31.2 26 " +
      "C22.6 22.6 17 27.4 11 27.4 C6 27.4 7.4 23.8 13 22 Z"],
    [CREAM, "M7.4 17.6 L12.2 13.2 L17.8 19.4 L13 23.8 Z"],
    [RED, "M9 16.2 L10.6 14.7 L16.2 20.9 L14.6 22.4 Z"],
  ],
  turnLeft: [
    [CREAM, "M4.3 11.8 L3.6 16.0 L4.3 20.2 L6.5 24.0 L9.8 26.7 L13.8 28.2 L18.2 28.2 L22.2 " +
      "26.7 L25.5 24.0 L27.7 20.2 L28.4 16.0 L27.7 11.8 L25.5 8.0 L22.2 5.3 L20.1 8.9 " +
      "L22.3 10.7 L23.7 13.2 L24.2 16.0 L23.7 18.8 L22.3 21.3 L20.1 23.1 L17.4 24.1 " +
      "L14.6 24.1 L11.9 23.1 L9.7 21.3 L8.3 18.8 L7.8 16.0 L8.3 13.2 Z"],
    [CREAM, "M24.8 2.9 L13.2 6.1 L18.8 11.9 Z"],
    [GOLD, "M12.4 16 a3.6 3.6 0 1 0 7.2 0 a3.6 3.6 0 1 0 -7.2 0 Z"],
  ],
  turnRight: [
    [CREAM, "M27.7 11.8 L28.4 16.0 L27.7 20.2 L25.5 24.0 L22.2 26.7 L18.2 28.2 L13.8 28.2 " +
      "L9.8 26.7 L6.5 24.0 L4.3 20.2 L3.6 16.0 L4.3 11.8 L6.5 8.0 L9.8 5.3 L11.9 8.9 " +
      "L9.7 10.7 L8.3 13.2 L7.8 16.0 L8.3 18.8 L9.7 21.3 L11.9 23.1 L14.6 24.1 L17.4 " +
      "24.1 L20.1 23.1 L22.3 21.3 L23.7 18.8 L24.2 16.0 L23.7 13.2 Z"],
    [CREAM, "M7.2 2.9 L18.8 6.1 L13.2 11.9 Z"],
    [GOLD, "M12.4 16 a3.6 3.6 0 1 0 7.2 0 a3.6 3.6 0 1 0 -7.2 0 Z"],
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

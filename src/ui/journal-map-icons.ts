import type { AtlasFilter } from "../core/journal";

export const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export type AtlasBadgeKind = "gem" | "boss" | "garden" | "complete-full" | "complete-stickers";

function createSvgIcon(viewBox: string, markup: string, className?: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  if (className !== undefined) svg.setAttribute("class", className);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = markup;
  return svg;
}

// The bus line's stop sign, as on the sprite: a gold star on a blue roundel atop a pole.
export function busStopIcon(): SVGSVGElement {
  return createSvgIcon(
    "0 0 20 30",
    '<rect x="9" y="14" width="2" height="15" rx="1" fill="#8a8f98" stroke="#47321f" ' +
      'stroke-width="0.8"/>' +
      '<circle cx="10" cy="9" r="8" fill="#3f7fc0" stroke="#47321f" stroke-width="1.2"/>' +
      '<path d="M10 3.6l1.6 3.3 3.6.5-2.6 2.5.6 3.6L10 11.8l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" ' +
      'fill="#f2c94c" stroke="#47321f" stroke-width="0.5"/>',
  );
}

export function atlasFilterIcon(filter: AtlasFilter): SVGSVGElement {
  const markup = filter === "all"
    ? '<circle cx="9" cy="9" r="7.2" fill="#fffaf2" stroke="#47321f" stroke-width="1.4"/>' +
      '<path d="M9 3.1l1.7 4.2 4.2 1.7-4.2 1.7L9 14.9l-1.7-4.2L3.1 9l4.2-1.7z" ' +
      'fill="#f2c94c" stroke="#47321f" stroke-width="1.1" stroke-linejoin="round"/>'
    : filter === "gems"
      ? '<path d="M9 2.2l5.6 4.4-5.6 9.2-5.6-9.2z" fill="#b580e8" stroke="#47321f" ' +
        'stroke-width="1.3" stroke-linejoin="round"/>' +
        '<path d="M9 2.2l2.4 4.4L9 15.8 6.6 6.6z" fill="#e8d4ff" opacity="0.72"/>'
      : filter === "bosses"
        ? '<path d="M9 2l1.8 3.2 3.6-.8-1.1 3.4 2.9 2.2-3.5 1 .4 3.6-3.1-1.9-3.1 1.9.4-3.6-3.5-1 ' +
          '2.9-2.2-1.1-3.4 3.6.8z" fill="#eb82a8" stroke="#47321f" stroke-width="1.2" ' +
          'stroke-linejoin="round"/>' +
          '<circle cx="9" cy="9.2" r="2.1" fill="#fff5d8" stroke="#47321f" stroke-width="1"/>'
        : '<rect x="8.2" y="10.2" width="1.6" height="6.2" rx="0.8" fill="#8a8f98" ' +
          'stroke="#47321f" stroke-width="0.7"/>' +
          '<circle cx="9" cy="6.8" r="5.1" fill="#3f7fc0" stroke="#47321f" stroke-width="1.2"/>' +
          '<path d="M9 3.6l1 2.1 2.3.3-1.6 1.6.4 2.2L9 8.7l-2.1 1.1.4-2.2-1.6-1.6 2.3-.3z" ' +
          'fill="#f2c94c"/>';
  return createSvgIcon("0 0 18 18", markup, "journal-atlas-filter-icon");
}

export function atlasBadgeIcon(kind: AtlasBadgeKind): SVGSVGElement {
  const petals = [[8, 3.8], [11.6, 6.4], [10.2, 10.6], [5.8, 10.6], [4.4, 6.4]]
    .map(([cx, cy]) =>
      `<circle cx="${cx}" cy="${cy}" r="2.35" fill="#fff5b8" stroke="#47321f" stroke-width="1"/>`,
    )
    .join("");
  const markup = kind === "gem"
    ? '<path d="M8 1.8l4.8 3.8L8 14.2 3.2 5.6z" fill="#b580e8" stroke="#47321f" ' +
      'stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M8 1.8l2 3.8L8 14.2 6 5.6z" fill="#f3e8ff" opacity="0.78"/>'
    : kind === "boss"
      ? '<path d="M8 1.8l1.6 2.8 3.1-.7-.9 3 2.5 1.9-3 .9.3 3.1L8 11.2 4.4 12.8l.3-3.1-3-.9 ' +
        '2.5-1.9-.9-3 3.1.7z" fill="#eb7fa8" stroke="#47321f" stroke-width="1.15" ' +
        'stroke-linejoin="round"/>' +
        '<circle cx="8" cy="8.2" r="1.9" fill="#fff5d8" stroke="#47321f" stroke-width="0.9"/>'
      : kind === "garden"
        ? '<path d="M5.4 14.3c-2-.3-3.1-1.6-2.7-3 1.4-.2 2.7.8 3.1 2.4z' +
          'M10.6 14.3c2-.3 3.1-1.6 2.7-3-1.4-.2-2.7.8-3.1 2.4z" ' +
          'fill="#4fa85b" stroke="#47321f" stroke-width="1" stroke-linejoin="round"/>' +
          petals +
          '<circle cx="8" cy="7.5" r="2.2" fill="#f3a642" stroke="#47321f" stroke-width="1"/>'
        : kind === "complete-full"
          ? '<path d="M8 1.7l1.9 3.9 4.3.6-3.1 3 .7 4.2L8 11.4l-3.8 2 .7-4.2-3.1-3 4.3-.6z" ' +
            'fill="#f2c94c" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>'
          : '<path d="M3.2 8.4l3.1 3.1 6.5-6.6" fill="none" stroke="#47321f" stroke-width="2.1" ' +
            'stroke-linecap="round" stroke-linejoin="round"/>';
  return createSvgIcon("0 0 16 16", markup);
}

export function busRoutePath(
  from: { id: string; x: number; y: number },
  to: { id: string; x: number; y: number },
): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const key = [from.id, to.id].sort().join("-");
  const bend = key === "bay-cloverhollow" ? 0.16 : key === "cloverhollow-pass" ? -0.32 : 0.14;
  const cx = Math.round(mx - dy * bend);
  const cy = Math.round(my + dx * bend);
  return `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
}

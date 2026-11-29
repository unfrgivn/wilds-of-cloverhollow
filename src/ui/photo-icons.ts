import { svgElement } from "./dom";

/** Hand-inked inline SVG framed-postcard stationery emblem for Photo Mode touch controls. */
export function photoFrameIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-frame-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");

  const mat = svgElement("rect", "photo-frame-icon-mat", icon);
  mat.setAttribute("x", "2.4");
  mat.setAttribute("y", "3.8");
  mat.setAttribute("width", "19.2");
  mat.setAttribute("height", "16.4");
  mat.setAttribute("rx", "2.8");

  const win = svgElement("rect", "photo-frame-icon-window", icon);
  win.setAttribute("x", "5.3");
  win.setAttribute("y", "6.5");
  win.setAttribute("width", "13.4");
  win.setAttribute("height", "8.2");
  win.setAttribute("rx", "1.2");

  const line = svgElement("path", "photo-frame-icon-line", icon);
  line.setAttribute("d", "M5.8 17.3 H13.4");

  const star = svgElement("path", "photo-frame-icon-star", icon);
  star.setAttribute(
    "d",
    "M17.6 15.4 L18.2 16.7 L19.5 17.3 L18.2 17.9 L17.6 19.2 L17 17.9 L15.7 17.3 L17 16.7 Z",
  );

  return icon;
}

/** Hand-inked inline SVG perforated postage-stamp emblem for Photo Mode touch controls. */
export function photoStampIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-stamp-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const edge = svgElement("rect", "photo-stamp-icon-edge", icon);
  edge.setAttribute("x", "3.6"); edge.setAttribute("y", "2.6");
  edge.setAttribute("width", "16.8"); edge.setAttribute("height", "18.8");
  edge.setAttribute("rx", "2.4");
  const inner = svgElement("rect", "photo-stamp-icon-inner", icon);
  inner.setAttribute("x", "6.2"); inner.setAttribute("y", "5.2");
  inner.setAttribute("width", "11.6"); inner.setAttribute("height", "13.6");
  inner.setAttribute("rx", "1.4");
  const emblem = svgElement("path", "photo-stamp-icon-emblem", icon);
  emblem.setAttribute(
    "d",
    "M12 7.8 L13.1 10.7 L16 11.8 L13.1 12.9 L12 15.8 L10.9 12.9 L8 11.8 L10.9 10.7 Z",
  );
  return icon;
}

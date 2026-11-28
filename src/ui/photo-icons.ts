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

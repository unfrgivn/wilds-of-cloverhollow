import { svgElement } from "./dom";

export { photoFrameIcon, photoStampIcon } from "./photo-icons";

/** Hand-inked inline SVG camera icon shared by touch Photo Mode controls (zero `<text>` nodes). */
export function cameraIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-camera-icon");
  icon.setAttribute("viewBox", "0 0 28 28"); icon.setAttribute("aria-hidden", "true");
  const body = svgElement("path", "photo-camera-body", icon);
  body.setAttribute(
    "d",
    "M4.5 10.5 C4.5 9.2 5.6 8.2 6.9 8.2 H9.3 L10.7 6.1 C11.1 5.5 11.7 5.2 12.4 5.2 H15.6 " +
      "C16.3 5.2 16.9 5.5 17.3 6.1 L18.7 8.2 H21.1 C22.4 8.2 23.5 9.2 23.5 10.5 V19.6 " +
      "C23.5 20.9 22.4 22 21.1 22 H6.9 C5.6 22 4.5 20.9 4.5 19.6 Z",
  );
  const lens = svgElement("circle", "photo-camera-lens", icon);
  lens.setAttribute("cx", "14"); lens.setAttribute("cy", "15"); lens.setAttribute("r", "4.1");
  const glint = svgElement("circle", "photo-camera-glint", icon);
  glint.setAttribute("cx", "12.5"); glint.setAttribute("cy", "13.5");
  glint.setAttribute("r", "1.1");
  const flash = svgElement("circle", "photo-camera-flash", icon);
  flash.setAttribute("cx", "19.8"); flash.setAttribute("cy", "11.2");
  flash.setAttribute("r", "1.15");
  return icon;
}

/** Hand-inked inline SVG sky cycler icon shared by Photo Mode touch controls (zero `<text>`). */
export function weatherSkyIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-sky-icon");
  icon.setAttribute("viewBox", "0 0 28 28"); icon.setAttribute("aria-hidden", "true");
  const sun = svgElement("circle", "photo-sky-sun", icon);
  sun.setAttribute("cx", "18.2"); sun.setAttribute("cy", "10.2"); sun.setAttribute("r", "4.4");
  const rays = svgElement("path", "photo-sky-rays", icon);
  rays.setAttribute("d", "M18.2 3.4 V4.9 M23.4 5.4 L22.3 6.5 M24.8 10.2 H23.3");
  const cloud = svgElement("path", "photo-sky-cloud", icon);
  cloud.setAttribute(
    "d",
    "M7.6 21.4 H19.2 C21.3 21.4 22.9 19.8 22.9 17.8 C22.9 15.9 21.5 14.4 19.6 14.2 " +
      "C19.1 11.7 16.9 9.9 14.2 9.9 C11.3 9.9 8.9 12.1 8.7 14.9 " +
      "C6.6 15.2 5.1 16.9 5.1 18.9 C5.1 20.3 6.2 21.4 7.6 21.4 Z",
  );
  const sparkle = svgElement("path", "photo-sky-sparkle", icon);
  sparkle.setAttribute(
    "d",
    "M6.8 6.2 L7.6 8.1 L9.5 8.9 L7.6 9.7 L6.8 11.6 L6 9.7 L4.1 8.9 L6 8.1 Z",
  );
  return icon;
}

/** Hand-inked inline SVG 3x3 viewfinder framing grid icon for Photo Mode touch controls. */
export function gridIcon(): SVGSVGElement {
  const icon = svgElement("svg", "photo-touch-grid-icon");
  icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true");
  const frame = svgElement("rect", "photo-grid-icon-frame", icon);
  frame.setAttribute("x", "3.2"); frame.setAttribute("y", "3.2");
  frame.setAttribute("width", "17.6"); frame.setAttribute("height", "17.6");
  frame.setAttribute("rx", "2.8");
  const lines = svgElement("path", "photo-grid-icon-lines", icon);
  lines.setAttribute("d", "M9.1 3.5 V20.5 M14.9 3.5 V20.5 M3.5 9.1 H20.5 M3.5 14.9 H20.5");
  return icon;
}

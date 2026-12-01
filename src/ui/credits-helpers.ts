import type { PostcardStampId } from "../platform/postcard-stamps";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { svgElement } from "./dom";

export type CreditsEntryView = {
  section: "friends" | "met"; name: string; image: AtlasImage | null;
};
export type CreditsPostcardView = { src: string; alt: string; caption: string };
export const DEFAULT_ENDING_POSTCARD: CreditsPostcardView = {
  src: "assets/ending/morning-postcard.webp",
  alt: "Fae, Maddie, Milo, Sue, and Jordan walking together along " +
    "Cloverhollow's sunlit lane beneath drifting petals.",
  caption: "Morning walk to school · Cloverhollow",
};
export type CreditsSavePostcardPayload = { image: HTMLImageElement; summary: readonly string[] };
export type CreditsView = {
  visible: boolean; entries: CreditsEntryView[];
  summary?: readonly string[]; postcard?: CreditsPostcardView | null;
};
export type CreditsOverlay = {
  render: (view: CreditsView) => void; onClose: (callback: () => void) => void;
  onSavePostcard: (callback: (payload: CreditsSavePostcardPayload) => void) => void;
  onFrameStep: (callback: () => void) => void; scrollStep: (delta: -1 | 1) => void;
};

const CREDIT_PORTRAIT_SRC_RE = /(?:^|\/)portraits(?:-cast)?\.webp(?:[?#]|$)/;
const isCreditPortraitImage = (image: AtlasImage | null): boolean =>
  image !== null && CREDIT_PORTRAIT_SRC_RE.test(image.src);

/** Renders the decorative 4-leaf clover corner stamp SVG for the ending postcard. */
export function cloverStampSvg(): SVGSVGElement {
  const svg = svgElement("svg", "credits-postcard-stamp-svg");
  svg.setAttribute("viewBox", "0 0 36 40"); svg.setAttribute("aria-hidden", "true");
  const field = svgElement("rect", "credits-stamp-field", svg);
  field.setAttribute("x", "3"); field.setAttribute("y", "3"); field.setAttribute("rx", "3");
  field.setAttribute("width", "30"); field.setAttribute("height", "34");
  const stem = svgElement("path", "credits-stamp-stem", svg);
  stem.setAttribute("d", "M18 20 C19 26 22 30 26 33");
  for (const [cx, cy] of [[18, 12], [25, 19], [18, 26], [11, 19]] as const) {
    const leaf = svgElement("circle", "credits-stamp-leaf", svg);
    leaf.setAttribute("cx", String(cx)); leaf.setAttribute("cy", String(cy));
    leaf.setAttribute("r", "5.5");
  }
  const center = svgElement("circle", "credits-stamp-dot", svg);
  center.setAttribute("cx", "18"); center.setAttribute("cy", "19");
  center.setAttribute("r", "2.1"); return svg;
}

function makeStampBase(fieldClass: string): SVGSVGElement {
  const svg = svgElement("svg", "credits-postcard-stamp-svg");
  svg.setAttribute("viewBox", "0 0 36 40"); svg.setAttribute("aria-hidden", "true");
  const field = svgElement("rect", `credits-stamp-field ${fieldClass}`, svg);
  field.setAttribute("x", "3"); field.setAttribute("y", "3"); field.setAttribute("rx", "3");
  field.setAttribute("width", "30"); field.setAttribute("height", "34");
  return svg;
}

const PAW_TOES = [
  [10.6, 18.2, -20], [15.3, 13.5, -7], [20.7, 13.5, 7], [25.4, 18.2, 20],
] as const;

const MUSIC_HEADS = [[12.2, 26.2], [22.2, 23.4]] as const;

/** Renders the live hand-inked corner postage stamp SVG for the active PostcardStampId. */
export function creditsPostcardStampSvg(stamp: PostcardStampId): SVGSVGElement {
  if (stamp === "none" || stamp === "clover") return cloverStampSvg();
  if (stamp === "paw") {
    const svg = makeStampBase("credits-stamp-field-paw");
    const pad = svgElement("ellipse", "credits-stamp-paw", svg);
    pad.setAttribute("cx", "18"); pad.setAttribute("cy", "24.2");
    pad.setAttribute("rx", "6.6"); pad.setAttribute("ry", "5.1");
    const shine = svgElement("circle", "credits-stamp-shine", svg);
    shine.setAttribute("cx", "16.2"); shine.setAttribute("cy", "22.8");
    shine.setAttribute("r", "1.4");
    for (const [cx, cy, rot] of PAW_TOES) {
      const toe = svgElement("ellipse", "credits-stamp-paw", svg);
      toe.setAttribute("cx", String(cx)); toe.setAttribute("cy", String(cy));
      toe.setAttribute("rx", "2.3"); toe.setAttribute("ry", "3.2");
      toe.setAttribute("transform", `rotate(${rot} ${cx} ${cy})`);
    }
    return svg;
  }
  if (stamp === "star") {
    const svg = makeStampBase("credits-stamp-field-star");
    const star = svgElement("polygon", "credits-stamp-star", svg);
    star.setAttribute(
      "points",
      "18,9.8 20.8,16.2 27.7,16.8 22.5,21.5 24,28.3 18,24.7 12,28.3 13.5,21.5 8.3,16.8 15.2,16.2",
    );
    const facet = svgElement("path", "credits-stamp-star-facet", svg);
    facet.setAttribute(
      "d",
      "M18 15.6 L19.2 18.4 L22 19.6 L19.2 20.8 L18 23.6 L16.8 20.8 L14 19.6 L16.8 18.4 Z",
    );
    return svg;
  }
  const svg = makeStampBase("credits-stamp-field-music");
  const beam = svgElement("path", "credits-stamp-music-beam", svg);
  beam.setAttribute("d", "M14.5 25.5 V14.2 L24.5 11.4 V22.4 M14.5 17 L24.5 14.2");
  for (const [cx, cy] of MUSIC_HEADS) {
    const head = svgElement("ellipse", "credits-stamp-music", svg);
    head.setAttribute("cx", String(cx)); head.setAttribute("cy", String(cy));
    head.setAttribute("rx", "3.4"); head.setAttribute("ry", "2.5");
    head.setAttribute("transform", `rotate(-18 ${cx} ${cy})`);
  }
  const spark = svgElement("path", "credits-stamp-music-spark", svg);
  spark.setAttribute(
    "d",
    "M9.8 9.8 L10.5 11.5 L12.2 12.2 L10.5 12.9 L9.8 14.6 L9.1 12.9 L7.4 12.2 L9.1 11.5 Z",
  );
  return svg;
}

/** Builds journey summary pill list items for the ending credits footer. */
export function renderCreditsSummaryItems(summary: readonly string[]): HTMLLIElement[] {
  return summary.map((text) => {
    const item = document.createElement("li");
    item.className = text.startsWith("★ ") ? "credits-summary-pill is-master"
      : "credits-summary-pill";
    item.textContent = text;
    item.title = text;
    return item;
  });
}

/** Builds a single cast/critter sticker entry for the ending credits wall. */
export function renderCreditsEntry(entry: CreditsEntryView): HTMLLIElement {
  const item = document.createElement("li"), image = document.createElement("div");
  item.className = `credits-entry credits-entry-${entry.section}`;
  item.title = entry.section === "friends"
    ? `${entry.name} — Cloverhollow Friend` : `${entry.name} — Met along the way`;
  const atlas = entry.image;
  image.className = isCreditPortraitImage(atlas)
    ? "credits-entry-image credits-entry-portrait" : "credits-entry-image die-cut";
  if (atlas !== null) applyAtlasCrop(image, atlas);
  const label = document.createElement("span");
  label.className = "credits-entry-name"; label.textContent = entry.name;
  item.append(image, label);
  return item;
}

/** Preloads and decodes all credits sticker atlases plus the ending postcard image. */
export function decodeCreditsMedia(
  entries: readonly CreditsEntryView[],
  postcard: CreditsPostcardView | null,
  postcardImg: HTMLImageElement,
): { images: HTMLImageElement[]; ready: Promise<PromiseSettledResult<void>[]> } {
  const sources = new Set(
    entries.flatMap((entry) => (entry.image === null ? [] : [entry.image.src])),
  );
  if (postcard !== null) sources.add(postcard.src);
  const images = [...sources].map((src) => {
    const image = new Image(); image.src = src; return image;
  });
  const pending = images.map((image) => image.decode());
  if (postcard !== null) pending.push(postcardImg.decode());
  return { images, ready: Promise.allSettled(pending) };
}

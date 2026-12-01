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

/** Builds journey summary pill list items for the ending credits footer. */
export function renderCreditsSummaryItems(summary: readonly string[]): HTMLLIElement[] {
  return summary.map((text) => {
    const item = document.createElement("li");
    item.className = text.startsWith("★ ") ? "credits-summary-pill is-master"
      : "credits-summary-pill";
    item.textContent = text;
    return item;
  });
}

/** Builds a single cast/critter sticker entry for the ending credits wall. */
export function renderCreditsEntry(entry: CreditsEntryView): HTMLLIElement {
  const item = document.createElement("li"), image = document.createElement("div");
  item.className = `credits-entry credits-entry-${entry.section}`;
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

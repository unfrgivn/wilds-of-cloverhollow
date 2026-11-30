import "./credits.css";
import {
  getPostcardFrame, POSTCARD_FRAME_IDS, postcardFrameSpec, setPostcardFrame, stepPostcardFrame,
  subscribePostcardFrame, type PostcardFrameId,
} from "../platform/postcard-frames";
import { getPostcardStamp, POSTCARD_STAMP_META, stepPostcardStamp,
  subscribePostcardStamp, type PostcardStampId } from "../platform/postcard-stamps";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import { element, svgElement } from "./dom";
import { applyModalScrollKey, modalBracketDelta, modalDigitIndex } from "./journal-nav";

export type CreditsEntryView = {
  section: "friends" | "met"; name: string; image: AtlasImage | null;
};
export type CreditsPostcardView = { src: string; alt: string; caption: string };

export const DEFAULT_ENDING_POSTCARD: CreditsPostcardView = {
  src: "assets/ending/morning-postcard.webp",
  alt:
    "Fae, Maddie, Milo, Sue, and Jordan walking together along " +
    "Cloverhollow's sunlit lane beneath drifting petals.",
  caption: "Morning walk to school · Cloverhollow",
};

export type CreditsSavePostcardPayload = { image: HTMLImageElement; summary: readonly string[] };

export type CreditsView = {
  visible: boolean;
  entries: CreditsEntryView[];
  summary?: readonly string[];
  postcard?: CreditsPostcardView | null;
};

const CREDIT_PORTRAIT_SRC_RE = /(?:^|\/)portraits(?:-cast)?\.webp(?:[?#]|$)/;

function isCreditPortraitImage(image: AtlasImage | null): boolean {
  return image !== null && CREDIT_PORTRAIT_SRC_RE.test(image.src);
}

function cloverStampSvg(): SVGSVGElement {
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
  center.setAttribute("r", "2.1");
  return svg;
}

export type CreditsOverlay = {
  render: (view: CreditsView) => void;
  onClose: (callback: () => void) => void;
  onSavePostcard: (callback: (payload: CreditsSavePostcardPayload) => void) => void;
  onFrameStep: (callback: () => void) => void;
  scrollStep: (delta: -1 | 1) => void;
};

export function createCredits(root: HTMLElement): CreditsOverlay {
  let closeHandler: () => void = () => undefined;
  let savePostcardHandler: (payload: CreditsSavePostcardPayload) => void = () => undefined;
  let frameStepHandler: () => void = () => undefined;
  let latestSummary: readonly string[] = [];
  let suppressStampAnnounce = false;
  const screen = element("section", "credits-screen");
  screen.setAttribute("role", "dialog"); screen.setAttribute("aria-modal", "true");
  screen.setAttribute("aria-label", "Credits"); screen.tabIndex = -1; screen.hidden = true;
  const triggerSavePostcard = (): void => {
    if (screen.hidden || postcardFigure.hidden) return;
    savePostcardHandler({ image: postcardImg, summary: latestSummary });
  };
  const handleCreditsKey = (event: KeyboardEvent): void => {
    const unmodified = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (
      unmodified &&
      (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "PageDown" ||
        event.key === "PageUp" || event.key === "Home" || event.key === "End")
    ) {
      event.preventDefault(); event.stopPropagation();
      applyModalScrollKey([screen], event.key); return;
    }
    if (
      event.repeat && unmodified &&
      (event.key === "Backspace" || event.key === " " || event.key === "Enter" ||
        event.key === "[" || event.key === "]" || event.code === "BracketLeft" ||
        event.code === "BracketRight" || event.key === "f" || event.key === "F" ||
        event.key === "t" || event.key === "T")
    ) {
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (event.repeat) return;
    if (
      unmodified &&
      (event.key === "p" || event.key === "P" || event.key === "s" || event.key === "S")
    ) {
      event.preventDefault(); event.stopPropagation(); triggerSavePostcard(); return;
    }
    const digitIdx = modalDigitIndex(event, POSTCARD_FRAME_IDS.length);
    if (digitIdx !== -1) {
      const targetFrame = POSTCARD_FRAME_IDS[digitIdx];
      if (targetFrame !== undefined) {
        event.preventDefault(); event.stopPropagation();
        setPostcardFrame(targetFrame); frameStepHandler();
      }
      return;
    }
    const bracketDelta = modalBracketDelta(event);
    const frameDelta: -1 | 1 | null = bracketDelta !== 0 ? bracketDelta
      : unmodified && (event.key === "f" || event.key === "F") ? (event.shiftKey ? -1 : 1) : null;
    if (frameDelta !== null) {
      event.preventDefault(); event.stopPropagation();
      stepPostcardFrame(frameDelta); frameStepHandler(); return;
    }
    if (unmodified && (event.key === "t" || event.key === "T")) {
      event.preventDefault(); event.stopPropagation();
      suppressStampAnnounce = true;
      const stamp = stepPostcardStamp(event.shiftKey ? -1 : 1);
      suppressStampAnnounce = false;
      frameLive.textContent = `Postcard stamp: ${POSTCARD_STAMP_META[stamp].label}`;
      frameStepHandler(); return;
    }
    if (
      event.key === "Escape" ||
      (unmodified &&
        (event.key === "Enter" ||
          event.key === " " ||
          event.key === "Backspace" ||
          event.key === "b" || event.key === "B" || event.key === "x" || event.key === "X"))
    ) {
      event.preventDefault();
      closeHandler();
    }
  };
  screen.addEventListener("click", () => { if (!screen.hidden) closeHandler(); });
  screen.addEventListener("keydown", (event) => {
    if (screen.hidden) return;
    handleCreditsKey(event);
  });
  document.addEventListener("keydown", (event) => {
    if (screen.hidden) return;
    if (
      event.target instanceof HTMLElement &&
      (screen.contains(event.target) || event.target.closest("input, textarea, select") !== null)
    ) {
      return;
    }
    handleCreditsKey(event);
  });

  const hero = element("div", "credits-hero");
  const title = element("h1", "credits-title");
  title.textContent = "THE END";

  const postcardFigure = element("figure", "credits-postcard");
  postcardFigure.tabIndex = 0;
  postcardFigure.setAttribute("role", "button");
  postcardFigure.setAttribute("aria-label", "Save commemorative ending postcard");
  postcardFigure.title = "Click or press P/S to save · 1–4 / [/] Frame · T Stamp";
  postcardFigure.addEventListener("click", (event) => {
    event.stopPropagation(); triggerSavePostcard();
  });
  postcardFigure.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (screen.hidden || event.repeat) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation(); triggerSavePostcard();
    }
  });
  const frameLive = element("div", "credits-frame-live");
  frameLive.setAttribute("role", "status"); frameLive.setAttribute("aria-live", "polite");
  frameLive.setAttribute("aria-atomic", "true");
  const postcardFrame = element("div", "credits-postcard-frame");
  const syncPostcardAriaLabel = (frame: PostcardFrameId, stamp: PostcardStampId): void => {
    const label = stamp === "none"
      ? `Save commemorative ending postcard (${postcardFrameSpec(frame).label} frame)`
      : `Save commemorative ending postcard ` +
        `(${postcardFrameSpec(frame).label} frame, ${POSTCARD_STAMP_META[stamp].label} stamp)`;
    postcardFigure.setAttribute("aria-label", label);
  };
  const syncPostcardFrame = (frame: PostcardFrameId, announce = false): void => {
    postcardFrame.dataset.frame = frame;
    syncPostcardAriaLabel(frame, getPostcardStamp());
    if (announce) frameLive.textContent = `Postcard frame: ${postcardFrameSpec(frame).label}`;
  };
  syncPostcardFrame(getPostcardFrame());
  subscribePostcardFrame((frame) => syncPostcardFrame(frame, !screen.hidden));
  subscribePostcardStamp((stamp) => {
    syncPostcardAriaLabel(getPostcardFrame(), stamp);
    if (!screen.hidden && !suppressStampAnnounce) {
      frameLive.textContent = `Postcard stamp: ${POSTCARD_STAMP_META[stamp].label}`;
    }
  });
  const postcardImg = element("img", "credits-postcard-img");
  postcardImg.decoding = "sync"; postcardImg.draggable = false;
  const postcardStamp = element("span", "credits-postcard-stamp");
  postcardStamp.setAttribute("aria-hidden", "true");
  postcardStamp.append(cloverStampSvg());
  postcardFrame.append(postcardImg, postcardStamp);
  const postcardCaption = element("figcaption", "credits-postcard-caption");
  postcardFigure.append(postcardFrame, postcardCaption);
  hero.append(title, postcardFigure);

  const cast = element("div", "credits-cast");
  const friends = document.createElement("h2"); friends.textContent = "FRIENDS";
  const friendsList = element("ul", "credits-list");
  const met = document.createElement("h2"); met.textContent = "MET ALONG THE WAY";
  const metList = element("ul", "credits-list");
  cast.append(friends, friendsList, met, metList);

  const footer = element("div", "credits-footer");
  const summaryList = element("ul", "credits-summary");
  summaryList.setAttribute("aria-label", "Journey summary"); summaryList.hidden = true;
  const thanks = element("p", "credits-thanks"); thanks.textContent = "Thank you for playing!";
  footer.append(summaryList, thanks);

  screen.append(hero, cast, footer, frameLive);
  root.append(screen);
  // The list is rebuilt only when what it shows changes: the shell renders
  // every frame while the credits are up, and they hold still.
  let shown = "";
  // The stickers' atlases and ending postcard, decoded and held while up.
  let atlases: HTMLImageElement[] = [];
  return {
    onClose: (callback) => { closeHandler = callback; },
    onSavePostcard: (callback) => { savePostcardHandler = callback; },
    onFrameStep: (callback) => { frameStepHandler = callback; },
    scrollStep: (delta) => {
      if (!screen.hidden) applyModalScrollKey([screen], delta > 0 ? "ArrowDown" : "ArrowUp");
    },
    render: (view) => {
      const wasHidden = screen.hidden;
      screen.hidden = !view.visible;
      if (!view.visible) {
        shown = ""; latestSummary = []; atlases = [];
        frameLive.textContent = "";
        return;
      }
      if (wasHidden) {
        screen.scrollTop = 0;
        syncPostcardFrame(getPostcardFrame());
        if (document.activeElement !== screen) screen.focus({ preventScroll: true });
      }
      const summary = view.summary ?? [];
      latestSummary = summary;
      const postcard = view.postcard === undefined ? DEFAULT_ENDING_POSTCARD : view.postcard;
      const key = JSON.stringify({ entries: view.entries, summary, postcard });
      if (key === shown) return;
      shown = key;

      if (postcard === null) {
        postcardFigure.hidden = true;
        postcardImg.removeAttribute("src"); postcardImg.alt = "";
        postcardCaption.textContent = "";
      } else {
        postcardFigure.hidden = false;
        postcardImg.src = postcard.src; postcardImg.alt = postcard.alt;
        postcardCaption.textContent = postcard.caption;
      }

      const metCount = view.entries.filter((entry) => entry.section === "met").length;
      screen.dataset.castDensity = metCount > 24 ? "expanded" : "standard";
      friends.hidden = !view.entries.some((entry) => entry.section === "friends");
      met.hidden = metCount === 0;
      summaryList.hidden = summary.length === 0;
      summaryList.replaceChildren(
        ...summary.map((text) => {
          const item = document.createElement("li");
          item.className = text.startsWith("★ ")
            ? "credits-summary-pill is-master"
            : "credits-summary-pill";
          item.textContent = text;
          return item;
        }),
      );
      const renderEntry = (entry: CreditsEntryView): HTMLLIElement => {
        const item = document.createElement("li");
        item.className = `credits-entry credits-entry-${entry.section}`;
        const image = document.createElement("div");
        const atlas = entry.image;
        image.className = isCreditPortraitImage(atlas)
          ? "credits-entry-image credits-entry-portrait"
          : "credits-entry-image die-cut";
        if (atlas !== null) applyAtlasCrop(image, atlas);
        const label = document.createElement("span");
        label.className = "credits-entry-name";
        label.textContent = entry.name;
        item.append(image, label);
        return item;
      };
      friendsList.replaceChildren(
        ...view.entries.filter((entry) => entry.section === "friends").map(renderEntry),
      );
      metList.replaceChildren(
        ...view.entries.filter((entry) => entry.section === "met").map(renderEntry),
      );
      // The stickers and ending postcard show once their images are decoded.
      // A new layer's first paint in WebKit decodes a large image at draw size
      // unless a whole decode is ready, which pops in when it finishes.
      const sources = new Set(
        view.entries.flatMap((entry) => (entry.image === null ? [] : [entry.image.src])),
      );
      if (postcard !== null) sources.add(postcard.src);
      const decoding = [...sources].map((src) => {
        const image = new Image(); image.src = src; return image;
      });
      atlases = decoding;
      screen.dataset.stickers = "decoding";
      const pending = decoding.map((image) => image.decode());
      if (postcard !== null) pending.push(postcardImg.decode());
      void Promise.allSettled(pending).then(() => {
        if (atlases === decoding) screen.dataset.stickers = "ready";
      });
    },
  };
}

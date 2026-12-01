import "./credits.css";
import { getPostcardFrame, POSTCARD_FRAME_IDS, postcardFrameSpec, setPostcardFrame,
  stepPostcardFrame, subscribePostcardFrame,
  type PostcardFrameId } from "../platform/postcard-frames";
import { getPostcardStamp, POSTCARD_STAMP_META, stepPostcardStamp,
  subscribePostcardStamp, type PostcardStampId } from "../platform/postcard-stamps";
import {
  creditsPostcardStampSvg, decodeCreditsMedia, DEFAULT_ENDING_POSTCARD, renderCreditsEntry,
  renderCreditsSummaryItems, type CreditsEntryView, type CreditsOverlay,
  type CreditsPostcardView, type CreditsSavePostcardPayload, type CreditsView,
} from "./credits-helpers";
import { element } from "./dom";
import { applyModalScrollKey, modalBracketDelta, modalDigitIndex } from "./journal-nav";
export {
  DEFAULT_ENDING_POSTCARD, type CreditsEntryView, type CreditsOverlay, type CreditsPostcardView,
  type CreditsSavePostcardPayload, type CreditsView,
};
export function createCredits(root: HTMLElement): CreditsOverlay {
  let closeHandler: () => void = () => undefined,
    savePostcardHandler: (payload: CreditsSavePostcardPayload) => void = () => undefined,
    frameStepHandler: () => void = () => undefined, latestSummary: readonly string[] = [],
    suppressStampAnnounce = false;
  const screen = element("section", "credits-screen");
  screen.setAttribute("role", "dialog"); screen.setAttribute("aria-modal", "true");
  screen.setAttribute("aria-label", "Credits"); screen.tabIndex = -1; screen.hidden = true;
  screen.title = "Return to Title Screen (Enter / Space)";
  const triggerSavePostcard = (): void => {
    if (screen.hidden || postcardFigure.hidden) return;
    savePostcardHandler({ image: postcardImg, summary: latestSummary });
  };
  const handleCreditsKey = (event: KeyboardEvent): void => {
    const unmodified = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (unmodified && (event.key === "ArrowDown" || event.key === "ArrowUp" ||
      event.key === "PageDown" || event.key === "PageUp" ||
      event.key === "Home" || event.key === "End")) {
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
    if (unmodified && (event.key === "p" || event.key === "P" || event.key === "s" ||
      event.key === "S")) {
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
    if (event.key === "Escape" || (unmodified && (event.key === "Enter" || event.key === " " ||
      event.key === "Backspace" || event.key === "b" || event.key === "B" ||
      event.key === "x" || event.key === "X"))) {
      event.preventDefault(); closeHandler();
    }
  };
  screen.addEventListener("click", () => { if (!screen.hidden) closeHandler(); });
  screen.addEventListener("keydown", (event) => { if (!screen.hidden) handleCreditsKey(event); });
  document.addEventListener("keydown", (event) => {
    if (screen.hidden) return;
    if (event.target instanceof HTMLElement &&
      (screen.contains(event.target) || event.target.closest("input, textarea, select") !== null))
      return;
    handleCreditsKey(event);
  });

  const hero = element("div", "credits-hero");
  const title = element("h1", "credits-title"); title.textContent = "THE END";
  const postcardFigure = element("figure", "credits-postcard");
  postcardFigure.tabIndex = 0; postcardFigure.setAttribute("role", "button");
  postcardFigure.setAttribute("aria-label", "Save commemorative ending postcard");
  postcardFigure.title = "Click or press P/S to save · 1–4 / [/] Frame · T Stamp";
  postcardFigure.addEventListener("click", (event) => {
    event.stopPropagation(); triggerSavePostcard();
  });
  postcardFigure.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || screen.hidden || event.repeat) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation(); triggerSavePostcard();
    }
  });
  const frameLive = element("div", "credits-frame-live");
  frameLive.setAttribute("role", "status"); frameLive.setAttribute("aria-live", "polite");
  frameLive.setAttribute("aria-atomic", "true");
  const postcardFrame = element("div", "credits-postcard-frame");
  const postcardImg = element("img", "credits-postcard-img");
  postcardImg.decoding = "sync"; postcardImg.draggable = false;
  const postcardStamp = element("span", "credits-postcard-stamp");
  postcardStamp.setAttribute("aria-hidden", "true");
  postcardFrame.append(postcardImg, postcardStamp);
  let lastStamp: PostcardStampId | null = null;
  const syncPostcardStamp = (stamp: PostcardStampId): void => {
    if (stamp === lastStamp) return;
    lastStamp = stamp; postcardStamp.dataset.stamp = stamp;
    postcardStamp.replaceChildren(creditsPostcardStampSvg(stamp));
  };
  const syncPostcardAriaLabel = (frame: PostcardFrameId, stamp: PostcardStampId): void => {
    const label = stamp === "none"
      ? `Save commemorative ending postcard (${postcardFrameSpec(frame).label} frame)`
      : `Save commemorative ending postcard ` +
        `(${postcardFrameSpec(frame).label} frame, ${POSTCARD_STAMP_META[stamp].label} stamp)`;
    postcardFigure.setAttribute("aria-label", label);
  };
  const syncPostcardFrame = (frame: PostcardFrameId, announce = false): void => {
    postcardFrame.dataset.frame = frame; syncPostcardAriaLabel(frame, getPostcardStamp());
    if (announce) frameLive.textContent = `Postcard frame: ${postcardFrameSpec(frame).label}`;
  };
  syncPostcardFrame(getPostcardFrame()); syncPostcardStamp(getPostcardStamp());
  subscribePostcardFrame((frame) => syncPostcardFrame(frame, !screen.hidden));
  subscribePostcardStamp((stamp) => {
    syncPostcardStamp(stamp); syncPostcardAriaLabel(getPostcardFrame(), stamp);
    if (!screen.hidden && !suppressStampAnnounce)
      frameLive.textContent = `Postcard stamp: ${POSTCARD_STAMP_META[stamp].label}`;
  });
  const postcardCaption = element("figcaption", "credits-postcard-caption");
  postcardFigure.append(postcardFrame, postcardCaption); hero.append(title, postcardFigure);
  const cast = element("div", "credits-cast");
  const friends = document.createElement("h2"); friends.textContent = "FRIENDS";
  const friendsList = element("ul", "credits-list");
  const met = document.createElement("h2"); met.textContent = "MET ALONG THE WAY";
  const metList = element("ul", "credits-list");
  cast.append(friends, friendsList, met, metList);
  const footer = element("div", "credits-footer"), summaryList = element("ul", "credits-summary");
  summaryList.setAttribute("aria-label", "Journey summary"); summaryList.hidden = true;
  const thanks = element("p", "credits-thanks"); thanks.textContent = "Thank you for playing!";
  thanks.title = "Return to Title Screen (Enter / Space)";
  footer.append(summaryList, thanks); screen.append(hero, cast, footer, frameLive);
  root.append(screen);
  let shown = ""; let atlases: HTMLImageElement[] = [];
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
        shown = ""; latestSummary = []; atlases = []; frameLive.textContent = ""; return;
      }
      if (wasHidden) {
        screen.scrollTop = 0; syncPostcardFrame(getPostcardFrame());
        syncPostcardStamp(getPostcardStamp());
        if (document.activeElement !== screen) screen.focus({ preventScroll: true });
      }
      const summary = view.summary ?? []; latestSummary = summary;
      const postcard = view.postcard === undefined ? DEFAULT_ENDING_POSTCARD : view.postcard;
      const key = JSON.stringify({ entries: view.entries, summary, postcard });
      if (key === shown) return;
      shown = key;
      if (postcard === null) {
        postcardFigure.hidden = true; postcardImg.removeAttribute("src"); postcardImg.alt = "";
        postcardCaption.textContent = "";
      } else {
        postcardFigure.hidden = false; postcardImg.src = postcard.src;
        postcardImg.alt = postcard.alt; postcardCaption.textContent = postcard.caption;
      }

      const metCount = view.entries.filter((entry) => entry.section === "met").length;
      screen.dataset.castDensity = metCount > 24 ? "expanded" : "standard";
      friends.hidden = !view.entries.some((entry) => entry.section === "friends");
      met.hidden = metCount === 0;
      summaryList.hidden = summary.length === 0;
      summaryList.replaceChildren(...renderCreditsSummaryItems(summary));
      friendsList.replaceChildren(
        ...view.entries.filter((entry) => entry.section === "friends").map(renderCreditsEntry));
      metList.replaceChildren(
        ...view.entries.filter((entry) => entry.section === "met").map(renderCreditsEntry));
      // The stickers and ending postcard show once their images are decoded.
      // A new layer's first paint in WebKit decodes a large image at draw size
      // unless a whole decode is ready, which pops in when it finishes.
      const { images: decoding, ready } = decodeCreditsMedia(view.entries, postcard, postcardImg);
      atlases = decoding; screen.dataset.stickers = "decoding";
      void ready.then(() => {
        if (atlases === decoding) screen.dataset.stickers = "ready";
      });
    },
  };
}

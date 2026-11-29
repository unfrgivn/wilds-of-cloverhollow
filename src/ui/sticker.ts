import "./sticker.css";
import { applyAtlasCrop, type AtlasImage } from "./atlas";
import type { PortraitExpression, SpeakerAccent } from "./portraits";
import {
  createRichTextRenderer,
  parseRichText,
  resolveRichTextProgress,
  type ParsedRichText,
} from "./rich-text";

export type SpeakerSide = "left" | "right" | "center";

export type DialogueView = {
  speaker: string | null;
  text: string;
  subtitle?: string | null;
  revealed: number;
  choices: { text: string }[];
  selected: number;
  canAdvance: boolean;
  portrait?: AtlasImage | null;
  accent?: SpeakerAccent;
  expression?: PortraitExpression;
  speakerSide?: SpeakerSide | null;
};

export type DialogueClickState = Pick<
  DialogueView,
  "canAdvance" | "choices" | "revealed" | "text"
> & { visible: boolean };

/** True when clicking or tapping the dialogue card should reveal or advance the active line. */
export function shouldAdvanceDialogueClick(view: DialogueClickState): boolean {
  return (
    view.visible &&
    (view.revealed < view.text.length || (view.canAdvance && view.choices.length === 0))
  );
}

type ChoiceCallback = (index: number) => void;

function createSpeechTail(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("sticker-tail");
  svg.setAttribute("viewBox", "0 0 38 22");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  // Outer warm-brown ink contour (no pale outer halo outside the ink).
  const outer = document.createElementNS("http://www.w3.org/2000/svg", "path");
  outer.classList.add("sticker-tail-outer");
  outer.setAttribute("d", "M 3 19 C 11 16 15 10 19 2 C 23 10 27 16 35 19 L 35 22 L 3 22 Z");
  // Inner die-cut cream rim matching the card's 6px rim border.
  const rim = document.createElementNS("http://www.w3.org/2000/svg", "path");
  rim.classList.add("sticker-tail-rim");
  rim.setAttribute("d", "M 5 20 C 12 17 16 11 19 4.5 C 22 11 26 17 33 20 L 33 22 L 5 22 Z");
  // Warm parchment interior blending seamlessly into the dialogue card paper.
  const fill = document.createElementNS("http://www.w3.org/2000/svg", "path");
  fill.classList.add("sticker-tail-fill");
  fill.setAttribute("d", "M 9 22 C 14 18 17 14 19 9 C 21 14 24 18 29 22 Z");
  svg.append(outer, rim, fill);
  return svg;
}

export function createDialogueBox(root: HTMLElement): {
  render: (view: DialogueView) => void;
  onChoose: (callback: ChoiceCallback) => void;
  onAdvance: (callback: () => void) => void;
  pickChoiceByIndex: (index: number) => boolean;
  hide: () => void;
} {
  const advanceTap = document.createElement("button");
  advanceTap.type = "button";
  advanceTap.className = "dialogue-advance-tap";
  advanceTap.setAttribute("aria-label", "Continue");
  advanceTap.tabIndex = -1;
  advanceTap.hidden = true;
  const box = document.createElement("section");
  box.className = "sticker-ui sticker-dialogue";
  box.setAttribute("aria-label", "Dialogue");
  box.hidden = true;
  const tail = createSpeechTail();
  tail.style.display = "none";
  const portrait = document.createElement("span");
  portrait.className = "sticker-portrait";
  portrait.setAttribute("role", "img");
  portrait.setAttribute("aria-hidden", "true");
  portrait.hidden = true;
  const portraitImg = document.createElement("span");
  portraitImg.className = "sticker-portrait-img";
  portrait.append(portraitImg);
  const speaker = document.createElement("div");
  speaker.className = "sticker-speaker";
  const text = document.createElement("div");
  text.className = "sticker-text";
  text.setAttribute("aria-hidden", "true");
  const full = document.createElement("span");
  full.className = "sticker-text-full";
  const revealed = document.createElement("span");
  revealed.className = "sticker-text-revealed";
  text.append(full, revealed);
  const richText = createRichTextRenderer(full, revealed);
  const subtitle = document.createElement("div");
  subtitle.className = "sticker-subtitle";
  subtitle.hidden = true;
  const live = document.createElement("div");
  live.className = "sticker-live";
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  const choiceLive = document.createElement("div");
  choiceLive.className = "sticker-live";
  choiceLive.setAttribute("aria-live", "polite");
  choiceLive.setAttribute("aria-atomic", "true");
  const advance = document.createElement("span");
  advance.className = "sticker-advance";
  advance.setAttribute("role", "img");
  advance.setAttribute("aria-label", "Ready to advance");
  const choices = document.createElement("div");
  choices.className = "sticker-choices";
  choices.setAttribute("role", "listbox");
  choices.setAttribute("aria-label", "Choices");
  choices.hidden = true;
  box.append(tail, portrait, speaker, text, subtitle, live, choiceLive, advance, choices);
  root.append(advanceTap, box);
  let choose: ChoiceCallback = () => undefined;
  let advanceHandler: () => void = () => undefined;
  let canClickAdvance = false;
  let announcedLine = "";
  let announcedChoice = "";
  let lastPortraitKey = "";
  let lastAccent = "";
  let lastExpression = "";
  let lastTailSide: SpeakerSide | null = null;
  let lastRawText = "";
  let cachedParsed: ParsedRichText = parseRichText("");

  advanceTap.addEventListener("click", () => {
    if (box.hidden || !canClickAdvance) return;
    advanceHandler();
  });

  box.addEventListener("click", (event) => {
    if (box.hidden || !canClickAdvance) return;
    if (
      event.target instanceof Element &&
      event.target.closest(".sticker-choice, .sticker-choices") !== null
    ) {
      return;
    }
    advanceHandler();
  });

  const onChoose = (callback: ChoiceCallback): void => { choose = callback; };
  const onAdvance = (callback: () => void): void => { advanceHandler = callback; };
  const render = (view: DialogueView): void => {
    box.hidden = false;
    if (view.text !== lastRawText) {
      lastRawText = view.text;
      cachedParsed = parseRichText(view.text);
    }
    const progress = resolveRichTextProgress(cachedParsed, view.revealed);
    const nextClickable = shouldAdvanceDialogueClick({ ...view, visible: true });
    if (nextClickable !== canClickAdvance) {
      canClickAdvance = nextClickable;
      box.classList.toggle("is-clickable", canClickAdvance);
      advanceTap.hidden = !canClickAdvance;
    }
    const accent = view.accent ?? "default";
    if (accent !== lastAccent) {
      speaker.dataset.accent = accent;
      portrait.dataset.accent = accent;
      box.dataset.accent = accent;
      lastAccent = accent;
    }
    const expression = view.expression ?? "neutral";
    if (expression !== lastExpression) {
      portrait.dataset.expression = expression;
      box.dataset.expression = expression;
      lastExpression = expression;
    }
    const tailSide: SpeakerSide | null =
      view.speaker !== null && (view.speakerSide === "left" || view.speakerSide === "right" ||
        view.speakerSide === "center")
        ? view.speakerSide
        : null;
    if (tailSide !== lastTailSide) {
      lastTailSide = tailSide;
      if (tailSide === null) {
        tail.style.display = "none";
        delete box.dataset.tail;
      } else {
        tail.style.display = "";
        box.dataset.tail = tailSide;
      }
    }
    const portraitImage = view.portrait ?? null;
    const showPortrait = portraitImage !== null;
    portrait.hidden = !showPortrait;
    box.classList.toggle("has-portrait", showPortrait);
    portrait.classList.toggle(
      "is-talking",
      showPortrait && !progress.complete && !progress.inPause,
    );
    if (showPortrait) {
      const key =
        `${portraitImage.src}#${portraitImage.frame.x},${portraitImage.frame.y},` +
        `${portraitImage.frame.w},${portraitImage.frame.h}`;
      if (key !== lastPortraitKey) {
        applyAtlasCrop(portraitImg, portraitImage);
        lastPortraitKey = key;
      }
    } else {
      lastPortraitKey = "";
    }
    const nextSpeaker = view.speaker ?? "";
    if (speaker.textContent !== nextSpeaker) speaker.textContent = nextSpeaker;
    speaker.hidden = view.speaker === null;
    richText.render(cachedParsed, progress.visibleChars);
    const subtitleText = view.subtitle ?? null;
    const showSubtitle = subtitleText !== null && subtitleText !== "";
    subtitle.hidden = !showSubtitle;
    box.classList.toggle("has-subtitle", showSubtitle);
    const nextSubtitle = subtitleText ?? "";
    if (subtitle.textContent !== nextSubtitle) subtitle.textContent = nextSubtitle;
    const line =
      view.speaker === null ? cachedParsed.plain : `${view.speaker}: ${cachedParsed.plain}`;
    if (line !== announcedLine) {
      live.textContent = line;
      announcedLine = line;
    }
    advance.classList.toggle("is-visible", view.canAdvance && progress.complete);
    choices.hidden = view.choices.length === 0;
    while (choices.children.length > view.choices.length) {
      choices.lastElementChild?.remove();
    }
    view.choices.forEach((choice, index) => {
      const existing = choices.children.item(index);
      let element: HTMLButtonElement;
      if (existing instanceof HTMLButtonElement) {
        element = existing;
      } else {
        element = document.createElement("button");
        element.className = "sticker-choice";
        element.type = "button";
        element.setAttribute("role", "option");
        element.addEventListener("click", () => choose(index));
        choices.append(element);
      }
      if (element.textContent !== choice.text) element.textContent = choice.text;
      const selectedAttr = String(index === view.selected);
      if (element.getAttribute("aria-selected") !== selectedAttr) {
        element.setAttribute("aria-selected", selectedAttr);
      }
    });
    const selected = view.choices[view.selected];
    const selectedText = selected === undefined ? "" : `Selected: ${selected.text}`;
    if (selectedText !== announcedChoice) {
      choiceLive.textContent = selectedText;
      announcedChoice = selectedText;
    }
  };
  return {
    render,
    onChoose,
    onAdvance,
    pickChoiceByIndex: (index: number): boolean => {
      if (box.hidden || choices.hidden || index < 0 || index >= choices.children.length) {
        return false;
      }
      const btn = choices.children.item(index);
      if (!(btn instanceof HTMLButtonElement) || btn.hidden || btn.disabled) return false;
      choose(index);
      return true;
    },
    hide: () => {
      box.hidden = true;
      choices.hidden = true;
      advanceTap.hidden = true;
      if (canClickAdvance) {
        canClickAdvance = false;
        box.classList.remove("is-clickable");
      }
    },
  };
}

export type PromptView = {
  label: string;
  x: number;
  y: number;
  visible: boolean;
  tone?: "default" | "heart";
};
export type Insets = { top: number; right: number; bottom: number; left: number };

export function clampPromptPosition(x: number, y: number, width: number, height: number,
  viewportWidth: number, viewportHeight: number, insets: Insets): { x: number; y: number } {
  return { x: Math.min(Math.max(insets.left + width / 2, x),
    viewportWidth - insets.right - width / 2),
    y: Math.min(Math.max(insets.top + height, y), viewportHeight - insets.bottom - 8) };
}

export function createPrompt(root: HTMLElement): {
  render: (view: PromptView) => void;
  onActivate: (callback: () => void) => void;
} {
  let activateHandler: () => void = () => undefined;
  const prompt = document.createElement("div");
  prompt.className = "sticker-ui sticker-prompt";
  prompt.setAttribute("role", "button");
  prompt.hidden = true;
  prompt.addEventListener("click", () => {
    if (!prompt.hidden) activateHandler();
  });
  const label = document.createElement("span");
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  arrow.classList.add("sticker-prompt-arrow");
  arrow.setAttribute("viewBox", "0 0 44 41");
  arrow.setAttribute("aria-hidden", "true");
  const rim = document.createElementNS("http://www.w3.org/2000/svg", "path");
  rim.classList.add("sticker-prompt-arrow-rim");
  rim.setAttribute("d", "M 8 4 C 10 18, 18 25, 28 31 L 25 27 M 28 31 L 27 25");
  const ink = rim.cloneNode(true);
  if (!(ink instanceof SVGPathElement)) throw new Error("Could not create prompt arrow");
  ink.classList.remove("sticker-prompt-arrow-rim");
  ink.classList.add("sticker-prompt-arrow-ink");
  const tip = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  tip.classList.add("sticker-prompt-arrow-tip");
  tip.setAttribute("cx", "28");
  tip.setAttribute("cy", "31");
  tip.setAttribute("r", "1");
  arrow.append(rim, ink, tip);
  prompt.append(label, arrow);
  root.append(prompt);
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;" +
    "padding:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left);";
  root.append(probe);
  const currentInsets = (): Insets => {
    const style = getComputedStyle(probe);
    const parse = (value: string): number => parseFloat(value) || 0;
    return {
      top: parse(style.paddingTop),
      right: parse(style.paddingRight),
      bottom: parse(style.paddingBottom),
      left: parse(style.paddingLeft),
    };
  };
  let lastKey = "";
  let lastView: PromptView | null = null;
  const apply = (view: PromptView): void => {
    label.textContent = view.label;
    prompt.hidden = !view.visible;
    const isHeart = view.visible && view.tone === "heart";
    prompt.classList.toggle("is-heart", isHeart);
    if (isHeart) prompt.dataset.tone = "heart";
    else delete prompt.dataset.tone;
    if (view.visible) {
      prompt.setAttribute("aria-label", view.label);
      const insets = currentInsets();
      const position = clampPromptPosition(view.x, view.y, prompt.offsetWidth,
        prompt.offsetHeight + 44, window.innerWidth, window.innerHeight, insets);
      prompt.style.left = `${position.x}px`;
      prompt.style.top = `${position.y}px`;
      arrow.style.left = "50%";
      arrow.style.top = "100%";
      arrow.style.transform = "translateX(-50%)";
      const tipRect = tip.getBoundingClientRect();
      const dx = position.x - (tipRect.left + tipRect.width / 2);
      const dy = position.y - (tipRect.top + tipRect.height / 2);
      arrow.style.left = `calc(50% + ${dx}px)`;
      arrow.style.top = `calc(100% + ${dy}px)`;
      prompt.dataset.tipX = String(position.x);
      prompt.dataset.tipY = String(position.y);
    } else {
      prompt.removeAttribute("aria-label");
    }
  };
  const invalidate = (): void => {
    lastKey = "";
    if (lastView !== null && lastView.visible) apply(lastView);
  };
  window.addEventListener("resize", invalidate);
  document.fonts?.addEventListener("loadingdone", invalidate);
  return {
    onActivate: (callback) => {
      activateHandler = callback;
    },
    render: (view) => {
      lastView = view;
      const key = view.visible
        ? `${view.label}|${view.tone ?? "default"}|${view.x}|${view.y}|` +
          `${window.innerWidth}x${window.innerHeight}`
        : "hidden";
      if (key === lastKey) return;
      lastKey = key;
      apply(view);
    },
  };
}

// A recurring critter's mark (spec 8.1, Milestone 51): "?" while it hasn't
// noticed Fae in its sight, "!" as it does and gives chase. Each hangs by its
// bottom centre at `x`, `y`, in CSS px.
export type NoticeMarkView = { key: string; mark: "?" | "!"; x: number; y: number };

export function createNoticeMarks(root: HTMLElement): {
  render: (marks: NoticeMarkView[]) => void;
} {
  const layer = document.createElement("div");
  layer.className = "notice-marks";
  layer.setAttribute("aria-hidden", "true");
  root.append(layer);
  // One sticker per critter, kept while its mark shows so "!" pops once.
  const shown = new Map<string, HTMLElement>();
  return {
    render: (marks) => {
      const keys = new Set(marks.map((item) => item.key));
      for (const [key, node] of shown)
        if (!keys.has(key)) {
          node.remove();
          shown.delete(key);
        }
      for (const item of marks) {
        let node = shown.get(item.key);
        if (node === undefined) {
          node = document.createElement("span");
          layer.append(node);
          shown.set(item.key, node);
        }
        const className = `notice-mark ${item.mark === "!" ? "is-alert" : "is-wondering"}`;
        if (node.className !== className) node.className = className;
        if (node.textContent !== item.mark) node.textContent = item.mark;
        node.style.left = `${item.x}px`;
        node.style.top = `${item.y}px`;
      }
    },
  };
}

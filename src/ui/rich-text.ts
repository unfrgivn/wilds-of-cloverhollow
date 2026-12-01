// XSS-safe storybook kinetic rich-text incremental DOM renderer (Elevation
// Track E3). Never uses innerHTML; creates only text nodes and <span> elements
// from a closed set of inline tags.

import { setStyle } from "./dom";
import type { ParsedRichText, RichTextStyle } from "./rich-text-parser";

export {
  MAX_PAUSE_BEATS,
  isRichTextColor,
  parseRichText,
  resolveRichTextProgress,
  stripRichText,
  type ParsedRichText,
  type RichTextColor,
  type RichTextEffect,
  type RichTextPause,
  type RichTextProgress,
  type RichTextSpan,
  type RichTextStyle,
} from "./rich-text-parser";

function isPerCharAnimated(style: RichTextStyle): boolean {
  return style.shake || style.wave || style.pop;
}

function styleClasses(style: RichTextStyle, animated: boolean): string[] {
  const classes: string[] = [];
  if (style.whisper) classes.push("rt-whisper");
  if (style.color !== null) classes.push(`rt-color-${style.color}`);
  if (style.pop) classes.push(animated ? "rt-pop" : "rt-pop-static");
  if (style.shake) classes.push(animated ? "rt-shake" : "rt-shake-static");
  if (style.wave && animated) classes.push("rt-wave");
  return classes;
}

function buildGhostDom(container: HTMLElement, parsed: ParsedRichText): void {
  container.replaceChildren();
  for (const span of parsed.spans) {
    const classes = styleClasses(span.style, false);
    if (classes.length === 0) {
      container.append(document.createTextNode(span.text));
    } else {
      const el = document.createElement("span");
      el.className = `rt-run ${classes.join(" ")}`;
      el.textContent = span.text;
      container.append(el);
    }
  }
}

export type RichTextRenderer = {
  render: (parsed: ParsedRichText, visibleChars: number) => void;
  reset: () => void;
};

/**
 * Incremental XSS-safe DOM renderer for `.sticker-text-full` and
 * `.sticker-text-revealed`. Identical renders touch zero DOM nodes; newly
 * revealed kinetic characters append cleanly without restarting earlier
 * characters' animations or splitting words mid-line.
 */
export function createRichTextRenderer(
  fullEl: HTMLElement,
  revealedEl: HTMLElement,
): RichTextRenderer {
  let lastRaw = "";
  let lastHasMarkup = false;
  let lastVisible = -1;
  let activeWordEl: HTMLSpanElement | null = null;
  let activeRunEl: HTMLSpanElement | null = null;
  let activeRunKey = "";

  const clearIncremental = (): void => {
    revealedEl.replaceChildren();
    activeWordEl = null;
    activeRunEl = null;
    activeRunKey = "";
    lastVisible = 0;
  };

  const appendChar = (char: string, style: RichTextStyle, plainIndex: number): void => {
    const isSpace = /\s/.test(char);
    if (isSpace) {
      activeWordEl = null;
      const classes = styleClasses(style, false);
      if (classes.length > 0) {
        const runKey = `r|${classes.join(" ")}`;
        if (activeRunEl === null || activeRunKey !== runKey) {
          activeRunEl = document.createElement("span");
          activeRunEl.className = `rt-run ${classes.join(" ")}`;
          revealedEl.append(activeRunEl);
          activeRunKey = runKey;
        }
        activeRunEl.append(document.createTextNode(char));
      } else {
        activeRunEl = null;
        activeRunKey = "";
        revealedEl.append(document.createTextNode(char));
      }
      return;
    }

    if (isPerCharAnimated(style)) {
      activeRunEl = null;
      activeRunKey = "";
      if (activeWordEl === null) {
        activeWordEl = document.createElement("span");
        activeWordEl.className = "rt-word";
        revealedEl.append(activeWordEl);
      }
      const glyph = document.createElement("span");
      glyph.className = `rt-char ${styleClasses(style, true).join(" ")}`;
      setStyle(glyph, "--rt-i", String(plainIndex));
      glyph.textContent = char;
      activeWordEl.append(glyph);
      return;
    }

    activeWordEl = null;
    const classes = styleClasses(style, false);
    if (classes.length === 0) {
      activeRunEl = null;
      activeRunKey = "";
      revealedEl.append(document.createTextNode(char));
      return;
    }
    const runKey = `r|${classes.join(" ")}`;
    if (activeRunEl === null || activeRunKey !== runKey) {
      activeRunEl = document.createElement("span");
      activeRunEl.className = `rt-run ${classes.join(" ")}`;
      revealedEl.append(activeRunEl);
      activeRunKey = runKey;
    }
    activeRunEl.append(document.createTextNode(char));
  };

  const appendRange = (parsed: ParsedRichText, from: number, to: number): void => {
    if (to <= from) return;
    for (const span of parsed.spans) {
      if (span.plainEnd <= from) continue;
      if (span.plainStart >= to) break;
      const sliceStart = Math.max(span.plainStart, from);
      const sliceEnd = Math.min(span.plainEnd, to);
      for (let i = sliceStart; i < sliceEnd; i += 1) {
        const ch = span.text[i - span.plainStart];
        if (ch !== undefined) appendChar(ch, span.style, i);
      }
    }
  };

  return {
    render: (parsed, visibleChars) => {
      const clamped = Math.max(0, Math.min(parsed.plain.length, visibleChars));
      if (!parsed.hasMarkup) {
        if (lastRaw !== parsed.raw || lastHasMarkup) {
          fullEl.textContent = parsed.plain;
          lastRaw = parsed.raw;
          lastHasMarkup = false;
          lastVisible = -1;
        }
        if (clamped !== lastVisible) {
          revealedEl.textContent = parsed.plain.slice(0, clamped);
          lastVisible = clamped;
        }
        return;
      }

      if (lastRaw !== parsed.raw || !lastHasMarkup) {
        buildGhostDom(fullEl, parsed);
        clearIncremental();
        lastRaw = parsed.raw;
        lastHasMarkup = true;
      } else if (clamped < lastVisible) {
        clearIncremental();
      }
      if (clamped > lastVisible) {
        appendRange(parsed, Math.max(0, lastVisible), clamped);
        lastVisible = clamped;
      }
    },
    reset: () => {
      lastRaw = "";
      lastHasMarkup = false;
      lastVisible = -1;
      activeWordEl = null;
      activeRunEl = null;
      activeRunKey = "";
    },
  };
}

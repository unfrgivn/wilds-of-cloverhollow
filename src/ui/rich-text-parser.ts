// Pure, DOM-free, XSS-safe storybook kinetic rich-text markup parser and
// typewriter progress math (Elevation Track E3).

import {
  DEFAULT_STYLE, MAX_PAUSE_BEATS, parseTagToken, styleEquals,
  type ParsedRichText, type RichTextColor, type RichTextEffect, type RichTextPause,
  type RichTextProgress, type RichTextSpan, type RichTextStyle,
} from "./rich-text-tokens";

export {
  MAX_PAUSE_BEATS, isRichTextColor,
  type ParsedRichText, type RichTextColor, type RichTextEffect, type RichTextPause,
  type RichTextProgress, type RichTextSpan, type RichTextStyle,
} from "./rich-text-tokens";

/**
 * Parses inline storybook markup (`{shake}`, `{wave}`, `{pop}`, `{whisper}`,
 * `{color:berry|teal|gold|lavender}`, `{pause:N}`) into flat non-overlapping
 * spans and pause beats. Unrecognized `{...}` tokens remain literal text.
 */
export function parseRichText(raw: string): ParsedRichText {
  if (!raw.includes("{")) {
    const spans =
      raw.length === 0
        ? []
        : [{
            text: raw, style: DEFAULT_STYLE, pauseBefore: 0, plainStart: 0, plainEnd: raw.length,
          }];
    return { raw, plain: raw, hasMarkup: false, spans, totalBeats: raw.length, pauses: [] };
  }

  const effectDepth: Record<RichTextEffect, number> = {
    shake: 0,
    wave: 0,
    pop: 0,
    whisper: 0,
  };
  const colorStack: RichTextColor[] = [];
  const spans: RichTextSpan[] = [];
  const pauses: RichTextPause[] = [];
  let plain = "";
  let hasMarkup = false;
  let pendingPause = 0;
  let totalPauseBeats = 0;
  let buffer = "";

  const currentStyle = (): RichTextStyle => ({
    shake: effectDepth.shake > 0,
    wave: effectDepth.wave > 0,
    pop: effectDepth.pop > 0,
    whisper: effectDepth.whisper > 0,
    color: colorStack[colorStack.length - 1] ?? null,
  });

  const flush = (): void => {
    if (buffer.length === 0) return;
    const style = currentStyle();
    const start = plain.length;
    plain += buffer;
    const end = plain.length;
    const last = spans[spans.length - 1];
    if (last !== undefined && pendingPause === 0 && styleEquals(last.style, style)) {
      spans[spans.length - 1] = {
        ...last,
        text: last.text + buffer,
        plainEnd: end,
      };
    } else {
      spans.push({
        text: buffer,
        style,
        pauseBefore: pendingPause,
        plainStart: start,
        plainEnd: end,
      });
    }
    pendingPause = 0;
    buffer = "";
  };

  let index = 0;
  while (index < raw.length) {
    const ch = raw[index];
    if (ch === "{") {
      const closeIdx = raw.indexOf("}", index + 1);
      if (closeIdx > index + 1) {
        const inner = raw.slice(index + 1, closeIdx);
        const token = inner.includes("{") ? null : parseTagToken(inner);
        if (token !== null) {
          flush();
          hasMarkup = true;
          if (token.kind === "open-effect") {
            effectDepth[token.effect] += 1;
          } else if (token.kind === "close-effect") {
            effectDepth[token.effect] = Math.max(0, effectDepth[token.effect] - 1);
          } else if (token.kind === "open-color") {
            colorStack.push(token.color);
          } else if (token.kind === "close-color") {
            if (colorStack.length > 0) colorStack.pop();
          } else if (token.kind === "pause" && token.beats > 0) {
            const plainIndex = plain.length;
            const prevPause = pauses[pauses.length - 1];
            if (prevPause !== undefined && prevPause.plainIndex === plainIndex) {
              pauses[pauses.length - 1] = {
                plainIndex,
                beats: Math.min(MAX_PAUSE_BEATS, prevPause.beats + token.beats),
              };
            } else {
              pauses.push({ plainIndex, beats: token.beats });
            }
            pendingPause += token.beats;
            totalPauseBeats += token.beats;
          }
          index = closeIdx + 1;
          continue;
        }
      }
    }
    buffer += ch ?? "";
    index += 1;
  }
  flush();

  return {
    raw,
    plain,
    hasMarkup,
    spans,
    totalBeats: plain.length + totalPauseBeats,
    pauses,
  };
}

/** Strips all recognized storybook markup tags, returning plain readable text. */
export function stripRichText(raw: string): string {
  return parseRichText(raw).plain;
}

/**
 * Projects core's numeric `revealed` cursor (`0..raw.length`) onto visible
 * plain-text character count while honoring `{pause:N}` dramatic beat holds.
 * Confirming (`revealed >= raw.length`) always reveals the full line at once.
 */
export function resolveRichTextProgress(
  parsed: ParsedRichText,
  revealed: number,
): RichTextProgress {
  if (parsed.plain.length === 0) {
    return { visibleChars: 0, inPause: false, complete: true };
  }
  if (!Number.isFinite(revealed) || revealed <= 0) {
    return { visibleChars: 0, inPause: false, complete: false };
  }
  if (revealed >= parsed.raw.length) {
    return { visibleChars: parsed.plain.length, inPause: false, complete: true };
  }
  if (parsed.pauses.length === 0) {
    const visibleChars = Math.min(parsed.plain.length, Math.floor(revealed));
    return {
      visibleChars,
      inPause: false,
      complete: visibleChars >= parsed.plain.length,
    };
  }

  const scale = parsed.totalBeats > parsed.raw.length ? parsed.totalBeats / parsed.raw.length : 1;
  const beatCursor = revealed * scale;
  let elapsed = 0;
  let pauseCursor = 0;
  let plainIndex = 0;

  while (plainIndex <= parsed.plain.length) {
    const nextPause = parsed.pauses[pauseCursor];
    if (nextPause !== undefined && nextPause.plainIndex === plainIndex) {
      if (beatCursor < elapsed + nextPause.beats) {
        return { visibleChars: plainIndex, inPause: true, complete: false };
      }
      elapsed += nextPause.beats;
      pauseCursor += 1;
      continue;
    }
    if (plainIndex >= parsed.plain.length) {
      return { visibleChars: parsed.plain.length, inPause: false, complete: true };
    }
    if (beatCursor < elapsed + 1) {
      return { visibleChars: plainIndex, inPause: false, complete: false };
    }
    elapsed += 1;
    plainIndex += 1;
  }

  return { visibleChars: parsed.plain.length, inPause: false, complete: true };
}

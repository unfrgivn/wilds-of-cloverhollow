// Pure, DOM-free storybook kinetic rich-text token types, constants, and
// tag-token parser (Elevation Track E3).

export type RichTextColor = "berry" | "teal" | "gold" | "lavender";
export type RichTextEffect = "shake" | "wave" | "pop" | "whisper";

export type RichTextStyle = {
  shake: boolean;
  wave: boolean;
  pop: boolean;
  whisper: boolean;
  color: RichTextColor | null;
};

export type RichTextSpan = {
  text: string;
  style: RichTextStyle;
  /** Cumulative pause beats occurring directly before this span. */
  pauseBefore: number;
  plainStart: number;
  plainEnd: number;
};

export type RichTextPause = {
  plainIndex: number;
  beats: number;
};

export type ParsedRichText = {
  raw: string;
  plain: string;
  hasMarkup: boolean;
  spans: readonly RichTextSpan[];
  totalBeats: number;
  pauses: readonly RichTextPause[];
};

export type RichTextProgress = {
  visibleChars: number;
  inPause: boolean;
  complete: boolean;
};

export const MAX_PAUSE_BEATS = 60;

export const DEFAULT_STYLE: RichTextStyle = {
  shake: false,
  wave: false,
  pop: false,
  whisper: false,
  color: null,
};

export function isRichTextColor(value: string): value is RichTextColor {
  return value === "berry" || value === "teal" || value === "gold" || value === "lavender";
}

export function isRichTextEffect(value: string): value is RichTextEffect {
  return value === "shake" || value === "wave" || value === "pop" || value === "whisper";
}

export function styleEquals(a: RichTextStyle, b: RichTextStyle): boolean {
  return (
    a.shake === b.shake &&
    a.wave === b.wave &&
    a.pop === b.pop &&
    a.whisper === b.whisper &&
    a.color === b.color
  );
}

export type TagToken =
  | { kind: "open-effect"; effect: RichTextEffect }
  | { kind: "close-effect"; effect: RichTextEffect }
  | { kind: "open-color"; color: RichTextColor }
  | { kind: "close-color" }
  | { kind: "pause"; beats: number };

export function parseTagToken(body: string): TagToken | null {
  const trimmed = body.trim().toLowerCase();
  if (trimmed.length === 0) return null;
  if (isRichTextEffect(trimmed)) {
    return { kind: "open-effect", effect: trimmed };
  }
  if (trimmed.startsWith("/")) {
    const closing = trimmed.slice(1).trim();
    if (isRichTextEffect(closing)) {
      return { kind: "close-effect", effect: closing };
    }
    if (closing === "color") {
      return { kind: "close-color" };
    }
    return null;
  }
  if (trimmed.startsWith("color:")) {
    const color = trimmed.slice("color:".length).trim();
    if (isRichTextColor(color)) {
      return { kind: "open-color", color };
    }
    return null;
  }
  if (trimmed.startsWith("pause:")) {
    const countText = trimmed.slice("pause:".length).trim();
    if (!/^\d+$/.test(countText)) return null;
    const parsed = Number.parseInt(countText, 10);
    if (!Number.isFinite(parsed)) return null;
    return { kind: "pause", beats: Math.min(MAX_PAUSE_BEATS, Math.max(0, parsed)) };
  }
  return null;
}

import "./journal-cast-voice.css";
import { element, setAttribute } from "./dom";
import { createPortraitMedallion } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type { CastGroup, CastYearbookEntry } from "../core/cast-directory";
import { describeVoiceTimbre } from "../platform/voice-audition";

const SVG_NS = "http://www.w3.org/2000/svg";

export const CAST_EXPRESSION_ORDER: readonly {
  id: PortraitExpression; label: string; key: string;
}[] = [
  { id: "neutral", label: "Neutral", key: "1" }, { id: "happy", label: "Happy", key: "2" },
  { id: "surprised", label: "Surprised", key: "3" },
  { id: "determined", label: "Determined", key: "4" },
  { id: "worried", label: "Worried", key: "5" },
];

const GROUP_LABELS: Readonly<Record<CastGroup, string>> = {
  party: "Party & Family", town: "Town & Valley", leaders: "Valley Leaders",
};

/** Hand-inked #47321f inline SVG storybook portrait-frame-and-heart emblem (zero <text>). */
export const HEADER_CAST_MARKUP =
  '<rect x="4.5" y="4.5" width="21" height="23" rx="4" fill="#f7e3b6" ' +
  'stroke="#47321f" stroke-width="1.8" stroke-linejoin="round"/>' +
  '<rect x="7.5" y="7.5" width="15" height="14" rx="2.5" fill="#fffaf0" ' +
  'stroke="#47321f" stroke-width="1.35"/>' +
  '<circle cx="15" cy="12.6" r="2.7" fill="#f3b896" stroke="#47321f" stroke-width="1.2"/>' +
  '<path d="M 10.6 20.6 C 11 17.2 13 16 15 16 C 17 16 19 17.2 19.4 20.6 Z" ' +
  'fill="#93c485" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 9.6 24.4 H 18.6" stroke="#7e6143" stroke-width="1.2" stroke-linecap="round"/>' +
  '<path d="M 23.4 27.6 C 23.4 27.6 18.2 24.2 18.2 20.7 C 18.2 18.9 19.6 17.8 21.1 17.8 ' +
  'C 22.2 17.8 23 18.4 23.4 19.3 C 23.8 18.4 24.6 17.8 25.7 17.8 C 27.2 17.8 28.6 18.9 ' +
  '28.6 20.7 C 28.6 24.2 23.4 27.6 23.4 27.6 Z" ' +
  'fill="#eb7c94" stroke="#47321f" stroke-width="1.35" stroke-linejoin="round"/>' +
  '<path d="M 6.2 2.4 L 7 4.2 L 8.8 5 L 7 5.8 L 6.2 7.6 L 5.4 5.8 L 3.6 5 L 5.4 4.2 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="0.95" stroke-linejoin="round"/>';

const SILHOUETTE_MARKUP =
  '<circle cx="32" cy="24" r="10.5" fill="#523a25" stroke="#47321f" stroke-width="2"/>' +
  '<path d="M 14 54 C 15 41 22 36 32 36 C 42 36 49 41 50 54 Z" ' +
  'fill="#523a25" stroke="#47321f" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M 28.5 22.5 C 28.5 18.6 35.5 18.6 35.5 22.2 C 35.5 24.8 32 25.2 32 28.2" ' +
  'fill="none" stroke="#fff6d6" stroke-width="2.8" stroke-linecap="round"/>' +
  '<circle cx="32" cy="32.4" r="1.8" fill="#fff6d6"/>' +
  '<path d="M 12 15 L 13.3 18 L 16.3 19.3 L 13.3 20.6 L 12 23.6 L 10.7 20.6 L 7.7 19.3 ' +
  'L 10.7 18 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>' +
  '<path d="M 52 13 L 53 15.3 L 55.3 16.3 L 53 17.3 L 52 19.6 L 51 17.3 L 48.7 16.3 ' +
  'L 51 15.3 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="0.8"/>';

export type CastDetailHandlers = {
  onSelectExpr: (expr: PortraitExpression) => void;
  onAuditionVoice: () => void;
  playingVoice: boolean;
  voiceStatus?: string;
};

export function setAttrs(node: Element, pairs: Record<string, string>): void {
  for (const [k, v] of Object.entries(pairs)) setAttribute(node, k, v);
}

export function makeSvg(cls: string, viewBox: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  setAttrs(svg, { class: cls, viewBox, "aria-hidden": "true" });
  svg.innerHTML = markup;
  return svg;
}

export function makeBtn(cls: string, aria: string, text = ""): HTMLButtonElement {
  const btn = element("button", cls);
  btn.type = "button"; btn.setAttribute("aria-label", aria);
  if (text !== "") btn.textContent = text;
  return btn;
}

export function textEl<K extends keyof HTMLElementTagNameMap>(
  tag: K, cls: string, text: string, parent?: Element, hidden = false,
): HTMLElementTagNameMap[K] {
  const node = element(tag, cls, parent); node.textContent = text;
  if (hidden) node.setAttribute("aria-hidden", "true");
  return node;
}

export function castExpressionLabel(expr: PortraitExpression): string {
  return CAST_EXPRESSION_ORDER.find((item) => item.id === expr)?.label ?? expr;
}

export function formatVoiceAuditionStatus(displayName: string, expr: PortraitExpression): string {
  return `♪ ${displayName} says hello! (${castExpressionLabel(expr)})`;
}

function buildVoiceAuditionRow(
  entry: CastYearbookEntry, activeExpr: PortraitExpression, handlers: CastDetailHandlers,
): HTMLDivElement {
  const timbre = describeVoiceTimbre(entry.displayName);
  const row = element("div", "journal-cast-voice-row");
  setAttrs(row, { role: "group", "aria-label": `${entry.displayName} voice profile` });

  const meta = element("div", "journal-cast-voice-meta", row);
  const badge = textEl("span", "journal-cast-timbre", `♪ ${timbre.badge}`, meta);
  setAttribute(badge, "data-cast-timbre", timbre.badge);
  badge.title = `Voice timbre: ${timbre.badge}`;

  const status = textEl("span", "journal-cast-voice-status", handlers.voiceStatus ?? "", meta);
  setAttrs(status, { role: "status", "aria-live": "polite", "aria-atomic": "true" });

  const voiceBtn = makeBtn(
    "journal-cast-voice-btn",
    `Hear ${entry.displayName}'s ${activeExpr} voice (V)`,
  );
  voiceBtn.title = `Hear ${entry.displayName}'s voice (V)`;
  setAttribute(voiceBtn, "data-cast-voice", entry.id);
  voiceBtn.classList.toggle("is-speaking", handlers.playingVoice);

  const wave = element("span", "journal-cast-wave", voiceBtn);
  setAttribute(wave, "aria-hidden", "true");
  for (let i = 0; i < 3; i += 1) element("span", "journal-cast-wave-bar", wave);
  textEl("span", "journal-cast-voice-label", "Say Hello!", voiceBtn);
  const progress = element("span", "journal-cast-voice-progress", voiceBtn);
  setAttribute(progress, "aria-hidden", "true");
  element("span", "journal-cast-voice-progress-fill", progress);
  voiceBtn.addEventListener("click", () => handlers.onAuditionVoice());
  row.append(voiceBtn);
  return row;
}

/** Builds the right-hand Cast Yearbook character detail pane with expression & voice audition. */
export function buildCastDetail(
  entry: CastYearbookEntry, activeExpr: PortraitExpression, handlers: CastDetailHandlers,
): DocumentFragment {
  const frag = document.createDocumentFragment();
  const head = element("div", "journal-cast-detail-head");
  const frame = element("div", `journal-cast-hero-frame${entry.met ? "" : " is-unmet"}`, head);
  if (entry.met && entry.portraitId !== null) {
    const label = castExpressionLabel(activeExpr);
    const hero = createPortraitMedallion(entry.portraitId, activeExpr, {
      size: 84, className: "journal-cast-hero", accent: entry.accent,
    });
    hero.removeAttribute("aria-hidden");
    setAttrs(hero, { role: "img", "aria-label": `${entry.displayName}, ${label} expression` });
    frame.append(hero);
  } else frame.append(makeSvg("journal-cast-silhouette", "0 0 64 64", SILHOUETTE_MARKUP));

  const copy = element("div", "journal-cast-detail-copy", head);
  const titleRow = element("div", "journal-cast-title-row", copy);
  textEl("h4", "journal-cast-name", entry.displayName, titleRow);
  const pillCls = entry.statusLabel.includes("★") ? "is-star"
    : entry.met ? `is-${entry.group}` : "is-unmet";
  textEl("span", `journal-cast-pill ${pillCls}`, entry.statusLabel, titleRow);
  const metaRow = element("div", "journal-cast-meta-row", copy);
  textEl("span", "journal-cast-role", entry.role, metaRow);
  textEl("span", "journal-cast-area", `✦ ${entry.homeArea}`, metaRow);
  textEl("span", "journal-cast-group-tag", GROUP_LABELS[entry.group], copy);
  frag.append(head);

  if (entry.met && entry.portraitId !== null) {
    const sec = element("div", "journal-cast-expr-section");
    textEl("div", "journal-cast-section-label", "PORTRAIT EXPRESSIONS (1–5)", sec);
    const bar = element("div", "journal-cast-expr-bar", sec);
    setAttrs(bar, { role: "radiogroup", "aria-label": "Portrait expression" });
    for (const item of CAST_EXPRESSION_ORDER) {
      const sel = item.id === activeExpr;
      const btn = makeBtn(
        `journal-cast-expr-btn${sel ? " is-active" : ""}`,
        `${item.label} expression (key ${item.key})`,
      );
      btn.title = `${item.label} expression (${item.key})`;
      setAttrs(btn, { role: "radio", "aria-checked": String(sel), "data-cast-expr": item.id });
      textEl("span", "journal-cast-expr-key", item.key, btn, true);
      textEl("span", "journal-cast-expr-label", item.label, btn);
      btn.addEventListener("click", () => handlers.onSelectExpr(item.id));
      bar.append(btn);
    }
    frag.append(sec, buildVoiceAuditionRow(entry, activeExpr, handlers));
  }

  const bioBox = element("div", `journal-cast-bio-box${entry.met ? "" : " is-unmet"}`);
  const bioHead = entry.met ? "YEARBOOK NOTE" : "WHERE TO MEET";
  textEl("div", "journal-cast-section-label", bioHead, bioBox);
  textEl("p", "journal-cast-bio", entry.bio, bioBox);
  frag.append(bioBox);
  return frag;
}

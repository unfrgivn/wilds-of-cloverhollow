import "./battle-phase2-banner.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import {
  createPortraitMedallion,
  encoreBossPortraitCast,
  preloadPortraitMedallions,
} from "./portrait-medallion";
import type { ExpressionCastId } from "./portraits";

export type BossPhase2BannerView = {
  bossId: string;
  bossName: string;
  phaseTitle: string;
  signatureLine: string;
  accentHex: string;
  rhythmLabel: string;
} | null;

/** Formats a boss's Phase-2 signature rhythm mechanic as a crisp tactical badge. */
export function formatPhase2RhythmBadge(rhythmLabel: string): string {
  const trimmed = rhythmLabel.trim();
  return trimmed === "" ? "" : `✦ ${trimmed}`;
}

/**
 * Die-cut top-center Boss Phase-2 callout ribbon. Hidden unless `bossPhase2 !== null`
 * so Turn 1 baselines stay pixel-identical; mounts a painted `"determined"` watercolor
 * medallion for portrait-backed bosses while keeping critters & `"hooded-kid"` portrait-free.
 */
export function createPhase2Banner(hud: HTMLElement): {
  render: (banner: BossPhase2BannerView) => void;
} {
  const banner = element("div", "battle-phase2-banner");
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.setAttribute("aria-atomic", "true");
  banner.hidden = true;
  const portrait = element("div", "battle-phase2-portrait");
  portrait.setAttribute("aria-hidden", "true");
  portrait.hidden = true;
  const copy = element("div", "battle-phase2-copy");
  const crest = element("div", "battle-phase2-crest");
  const line = element("div", "battle-phase2-line");
  const rhythm = element("div", "battle-phase2-rhythm");
  rhythm.hidden = true;
  copy.append(crest, line, rhythm);
  banner.append(portrait, copy);
  hud.append(banner);
  let mountedCast: ExpressionCastId | null = null;
  let preloaded = false;
  let lastKey = "";
  return {
    render: (view) => {
      if (view === null) {
        banner.hidden = true;
        if (lastKey !== "") {
          lastKey = "";
          banner.removeAttribute("aria-label");
        }
        return;
      }
      banner.hidden = false;
      const key = `${view.bossId}|${view.phaseTitle}|${view.signatureLine}|` +
        `${view.rhythmLabel}|${view.accentHex}`;
      if (key === lastKey) return;
      lastKey = key;
      setAttribute(banner, "data-boss", view.bossId);
      setStyle(banner, "--phase2-accent", view.accentHex);
      setText(crest, `PHASE 2 · ${view.phaseTitle}`);
      setText(line, view.signatureLine);
      const rhythmText = formatPhase2RhythmBadge(view.rhythmLabel);
      rhythm.hidden = rhythmText === "";
      setText(rhythm, rhythmText);
      const trimmedRhythm = view.rhythmLabel.trim();
      setAttribute(banner, "aria-label", rhythmText !== ""
        ? `Phase 2, ${view.phaseTitle}: ${trimmedRhythm}. ${view.signatureLine}`
        : `Phase 2, ${view.phaseTitle}. ${view.signatureLine}`);
      const castId = encoreBossPortraitCast(view.bossId, false);
      banner.classList.toggle("has-portrait", castId !== null);
      portrait.hidden = castId === null;
      if (castId !== null) {
        if (!preloaded) {
          preloaded = true;
          void preloadPortraitMedallions();
        }
        if (mountedCast !== castId) {
          mountedCast = castId;
          portrait.replaceChildren(
            createPortraitMedallion(castId, "determined", {
              size: 34, className: "battle-phase2-medallion", accent: view.accentHex,
            }),
          );
        }
      } else if (mountedCast !== null) {
        mountedCast = null;
        portrait.replaceChildren();
      }
    },
  };
}

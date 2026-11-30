import "./journal-meter-bar.css";
import { element, setAttribute, setStyle, setText } from "./dom";

export type JournalMeterTone = "emerald" | "rose" | "lavender" | "sky";

export type JournalMeterBar = {
  root: HTMLDivElement;
  update: (current: number, total: number, label: string) => void;
};

/** Clamped whole-number completion percentage for journal mastery meters (`0..100`). */
export function formatJournalMeterPercent(current: number, total: number): number {
  return total <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((current / total) * 100)));
}

/**
 * Mounts a compact W3C ARIA 1.2 mastery progressbar inside a journal modal
 * toolbar or header, matching Arcade Ledger & Star Gem Ledger styling.
 */
export function createJournalMeterBar(
  host: HTMLElement,
  tone: JournalMeterTone,
  ariaSubject: string,
): JournalMeterBar {
  const root = element("div", `journal-meter-bar is-${tone}`, host);
  setAttribute(root, "data-meter-tone", tone);
  setAttribute(root, "data-complete", "false");

  const track = element("div", "journal-meter-track", root);
  setAttribute(track, "role", "progressbar");
  setAttribute(track, "aria-valuemin", "0");
  setAttribute(track, "aria-valuemax", "1");
  setAttribute(track, "aria-valuenow", "0");
  setAttribute(track, "aria-label", `${ariaSubject}: 0 of 1 (0%)`);

  const fill = element("span", "journal-meter-fill", track);
  setAttribute(fill, "aria-hidden", "true");

  const pctEl = element("span", "journal-meter-pct", root);
  setAttribute(pctEl, "aria-hidden", "true");
  setText(pctEl, "0%");
  let lastSig = "";

  return {
    root,
    update: (current, total, label) => {
      const sig = `${current}|${total}|${label}`;
      if (sig === lastSig) return;
      lastSig = sig;
      const safeTotal = Math.max(1, total);
      const safeCurrent = Math.max(0, Math.min(safeTotal, current));
      const pct = formatJournalMeterPercent(current, total);
      const complete = total > 0 && current >= total;
      root.classList.toggle("is-complete", complete);
      setAttribute(root, "data-complete", String(complete));
      setAttribute(root, "title", `${ariaSubject}: ${label} (${pct}%)`);
      setAttribute(track, "aria-valuemax", String(safeTotal));
      setAttribute(track, "aria-valuenow", String(safeCurrent));
      setAttribute(track, "aria-valuetext", `${label} (${pct}%)`);
      setAttribute(track, "aria-label", `${ariaSubject}: ${safeCurrent} of ${safeTotal} (${pct}%)`);
      setStyle(fill, "width", `${pct}%`);
      setText(pctEl, complete ? "★ 100%" : `${pct}%`);
    },
  };
}

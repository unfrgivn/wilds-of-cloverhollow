import "./journal-chronicle-ribbon.css";
import type { CampaignActsSummary } from "../core/campaign-acts";
import { element, setAttribute, setStyle } from "./dom";

/** Formats the compact Grand Campaign progress pill label for Valley Chronicle Tab 4. */
export function formatCampaignProgressLabel(summary: CampaignActsSummary): string {
  if (summary.beatsTotal > 0 && summary.beatsDone >= summary.beatsTotal) {
    return "★ ALL 4 ACTS COMPLETE!";
  }
  const pct = Math.round((summary.beatsDone / Math.max(1, summary.beatsTotal)) * 100);
  return `${summary.beatsDone}/${summary.beatsTotal} Beats · ${pct}%`;
}

/** Builds the full-width Grand Campaign Progress Ribbon above the 2x2 Act cards in Tab 4. */
export function buildCampaignProgressRibbon(summary: CampaignActsSummary): HTMLElement {
  const complete = summary.beatsTotal > 0 && summary.beatsDone >= summary.beatsTotal;
  const pct = summary.beatsTotal > 0
    ? Math.max(0, Math.min(100, Math.round((summary.beatsDone / summary.beatsTotal) * 100)))
    : 0;
  const ribbon = element(
    "div",
    complete ? "journal-acts-ribbon is-complete" : "journal-acts-ribbon",
  );
  setAttribute(ribbon, "role", "region");
  setAttribute(ribbon, "aria-label", "Grand campaign progress");

  const head = element("div", "journal-acts-ribbon-head", ribbon);
  element("span", "journal-acts-ribbon-label", head).textContent = "CAMPAIGN PROGRESS";
  const pill = element("span", "journal-acts-ribbon-pill", head);
  setAttribute(pill, "aria-live", "polite");
  setAttribute(pill, "aria-atomic", "true");
  pill.textContent = formatCampaignProgressLabel(summary);

  const trackLabel =
    `4-Act Campaign progress: ${summary.beatsDone} of ${summary.beatsTotal} story beats completed`;
  const track = element("div", "journal-acts-ribbon-track", ribbon);
  setAttribute(track, "role", "progressbar");
  setAttribute(track, "aria-valuemin", "0");
  setAttribute(track, "aria-valuemax", String(summary.beatsTotal));
  setAttribute(track, "aria-valuenow", String(summary.beatsDone));
  setAttribute(
    track,
    "aria-valuetext",
    `${summary.beatsDone}/${summary.beatsTotal} beats (${pct}%)`,
  );
  setAttribute(track, "aria-label", trackLabel);
  setAttribute(track, "title", `${trackLabel} (${pct}%)`);
  const fill = element("span", "journal-acts-ribbon-fill", track);
  setStyle(fill, "width", `${pct}%`);

  const pips = element("div", "journal-acts-pips", ribbon);
  for (const act of summary.acts) {
    const pip = element("span", `journal-acts-pip is-${act.status}`, pips);
    setAttribute(pip, "data-act-pip", String(act.act));
    setAttribute(pip, "data-status", act.status);
    pip.textContent = act.status === "done" ? `✓ Act ${act.act}` : `Act ${act.act}`;
  }
  return ribbon;
}

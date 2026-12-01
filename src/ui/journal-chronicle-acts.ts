import "./journal-chronicle-acts.css";
import type { CampaignActEntry, CampaignActsSummary } from "../core/campaign-acts";
import type { StoryChronicleSummary } from "../core/story-chronicle";
import { element, setAttribute, setStyle } from "./dom";
import { describePuzzlesTab } from "./journal-chronicle-puzzles";
import { createPortraitMedallionStack } from "./portrait-medallion";
export {
  buildCampaignProgressRibbon, formatCampaignProgressLabel,
} from "./journal-chronicle-ribbon";

export type ChronicleTabKind = "quests" | "clues" | "scenes" | "campaign" | "puzzles";
export const CHRONICLE_TABS: readonly ChronicleTabKind[] = [
  "quests", "clues", "scenes", "campaign", "puzzles",
];
export type ChronicleTabCopy = {
  tabLabels: Readonly<Record<ChronicleTabKind, string>>;
  gridLabel: string; countText: string; footerText: string; complete: boolean;
};

/** Deterministic change signature for the 4-Act Story campaign summary. */
export function campaignSignature(campaign: CampaignActsSummary | undefined): string {
  if (campaign === undefined) return "none";
  const acts = campaign.acts.map((a) => {
    const b = a.beats.map((x) => `${x.done ? 1 : 0}${x.label}`).join(";");
    return `${a.act}:${a.status}:${b}`;
  }).join("|");
  return `${campaign.currentAct}:${campaign.beatsDone}/${campaign.beatsTotal}:${acts}`;
}

/** Builds a single hand-inked Storybook Act card for the 2x2 4-Act Story grid. */
export function buildCampaignActCard(act: CampaignActEntry): HTMLElement {
  const statusText = act.status === "done"
    ? "Complete" : act.status === "active" ? "In Progress" : "Upcoming";
  const cardSummary =
    `Act ${act.act}: ${act.title} (${act.region}) — ${statusText} · ` +
    `${act.doneCount}/${act.totalCount} milestones`;
  const card = element("article", `journal-act-card is-${act.status}`);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "data-act", String(act.act)); setAttribute(card, "data-status", act.status);
  setAttribute(card, "aria-label", cardSummary); setAttribute(card, "title", cardSummary);
  setStyle(card, "--act-accent", act.accent);
  const head = element("div", "journal-act-head", card);
  const heading = element("div", "journal-act-heading", head);
  const titleRow = element("div", "journal-act-title-row", heading);
  element("span", "journal-act-num", titleRow).textContent = `ACT ${act.act}`;
  element("span", "journal-act-title", titleRow).textContent = act.title;
  element("div", "journal-act-region", heading).textContent = act.region;
  const meta = element("div", "journal-act-meta", head);
  const expr = act.status === "done" ? "happy" : "neutral";
  meta.append(
    createPortraitMedallionStack(act.castIds, expr, { size: 22, className: "journal-act-party" }),
  );
  const statusCls = act.status === "done" ? "is-done"
    : act.status === "active" ? "is-active" : "is-muted";
  element("span", `journal-chronicle-pill ${statusCls}`, meta).textContent =
    act.status === "done" ? "✓ Complete" : statusText;
  const progress = element("div", "journal-act-progress", card);
  const pct = act.totalCount > 0 ? Math.round((act.doneCount / act.totalCount) * 100) : 0;
  const barLabel = `Act ${act.act} progress: ${act.doneCount} of ${act.totalCount} milestones`;
  const bar = element("div", "journal-act-bar", progress);
  setAttribute(bar, "role", "progressbar");
  setAttribute(bar, "aria-valuemin", "0");
  setAttribute(bar, "aria-valuemax", String(act.totalCount));
  setAttribute(bar, "aria-valuenow", String(act.doneCount));
  setAttribute(bar, "aria-valuetext", `${act.doneCount}/${act.totalCount} milestones (${pct}%)`);
  setAttribute(bar, "aria-label", barLabel);
  setAttribute(bar, "title", `${barLabel} (${pct}%)`);
  const fill = element("span", "journal-act-bar-fill", bar);
  setStyle(fill, "width", `${pct}%`);
  element("span", "journal-act-count", progress).textContent = `${act.doneCount}/${act.totalCount}`;
  const beatsList = element("ul", "journal-act-beats", card);
  for (const beat of act.beats) {
    const row = element("li", `journal-act-beat ${beat.done ? "is-done" : "is-todo"}`, beatsList);
    setAttribute(row, "data-beat", beat.id); setAttribute(row, "data-done", String(beat.done));
    const mark = element("span", "journal-act-mark", row);
    setAttribute(mark, "aria-hidden", "true"); mark.textContent = beat.done ? "✓" : "○";
    element("span", "journal-act-beat-text", row).textContent = beat.label;
  }
  return card;
}

/** Computes header pill, tab labels, ARIA grid label, and footer copy for any Chronicle tab. */
export function describeChronicleTab(
  tab: ChronicleTabKind,
  s: StoryChronicleSummary,
): ChronicleTabCopy {
  const camp = s.campaign;
  const beatsDone = camp?.beatsDone ?? 0;
  const beatsTotal = camp?.beatsTotal ?? 16;
  const puz = describePuzzlesTab(s.puzzles);
  const tabLabels: Record<ChronicleTabKind, string> = {
    quests: `Town Quests · ${s.questsDone}/${s.questsTotal}`,
    clues: `Mystery Clues · ${s.cluesFound}/${s.cluesTotal}`,
    scenes: `Story Scenes · ${s.scenesSeen}/${s.scenesTotal}`,
    campaign: `4-Act Story · ${beatsDone}/${beatsTotal}`,
    puzzles: puz.tabLabel,
  };
  if (tab === "quests") {
    const complete = s.questsDone >= s.questsTotal;
    return {
      tabLabels, gridLabel: "Town quests", complete,
      countText: complete ? `★ ${s.questsDone}/${s.questsTotal} Quests Complete!`
        : `${s.questsDone}/${s.questsTotal} Quests`,
      footerText: complete ? `★ All ${s.questsTotal} Valley Town Quests Completed!`
        : "Chat with neighbors in Town Plaza, the Cafe & Cottage for Town Quests!",
    };
  }
  if (tab === "clues") {
    return {
      tabLabels, gridLabel: "Mystery clues", complete: s.mysterySolved,
      countText: s.mysterySolved
        ? "★ Mystery Solved: Milo!" : `${s.cluesFound}/${s.cluesTotal} Clues`,
      footerText: s.mysterySolved
        ? "★ Mystery Solved: Milo! Every quiet clue led right to a friend who needed kindness."
        : s.cluesFound >= s.cluesTotal
          ? "✦ All 5 Quiet Clues gathered. Follow the trail to the Enchanted Forest!"
          : "Keep an eye out for quiet clues and sketches across Cloverhollow!",
    };
  }
  if (tab === "scenes") {
    const complete = s.scenesSeen >= s.scenesTotal;
    return {
      tabLabels, gridLabel: "Story scenes", complete,
      countText: complete ? `★ ${s.scenesSeen}/${s.scenesTotal} Scenes Witnessed!`
        : `${s.scenesSeen}/${s.scenesTotal} Scenes`,
      footerText: complete ? `★ All ${s.scenesTotal} Story Scenes Witnessed across Cloverhollow!`
        : `Explore every corner of the valley to witness all ${s.scenesTotal} storybook scenes!`,
    };
  }
  if (tab === "puzzles") {
    return {
      tabLabels, gridLabel: "Valley spatial puzzles", complete: puz.complete,
      countText: puz.countText, footerText: puz.footerText,
    };
  }
  const complete = camp?.complete ?? false; const act = camp?.currentAct ?? 1;
  return {
    tabLabels, gridLabel: "Four-act story campaign", complete,
    countText: complete
      ? "★ All 4 Acts Complete!" : `Act ${act} · ${beatsDone}/${beatsTotal} Beats`,
    footerText: complete ? "★ All 4 Acts & 7 Star Gems Completed across Cloverhollow!"
      : "Track Fae's 4-Act journey from Cloverhollow to the Enchanted Forest!",
  };
}

import type { StoryHint } from "../core/story-hint";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion } from "./portrait-medallion";

const CHAPTER_LABELS: Readonly<Record<string, string>> = {
  "Act 1": "Chapter 1", "Act 2": "Chapter 2", "Act 3": "Chapter 3",
};

export type ChronicleStoryBanner = {
  root: HTMLElement; sync: (hint: StoryHint | undefined) => void;
};

/** Formats a storybook chapter pill label from a resolved `StoryHint`. */
export function formatChronicleChapter(hint: StoryHint): string {
  const chapter = CHAPTER_LABELS[hint.chapter] ?? hint.chapter;
  const objective = hint.objective.trim();
  if (hint.complete) {
    return objective.length > 0 ? `★ ${objective}` : `★ ${chapter}`;
  }
  if (objective.length === 0) return chapter;
  if (objective.toLowerCase().includes(chapter.toLowerCase())) return objective;
  return `${chapter} · ${objective}`;
}

/**
 * Formats multi-step route breadcrumbs for the pinned Chronicle story banner.
 * Returns `[]` for `< 2` areas, all names for `2..4`, and `[first, second, "…", last]` for `> 4`.
 */
export function formatChronicleRouteBreadcrumbs(
  routeNames: readonly string[] | undefined,
): string[] {
  if (routeNames === undefined) return [];
  const cleaned: string[] = [];
  for (const raw of routeNames) {
    const trimmed = raw.trim();
    if (trimmed.length > 0) cleaned.push(trimmed);
  }
  if (cleaned.length < 2) return [];
  if (cleaned.length <= 4) return cleaned;
  return [cleaned[0] ?? "", cleaned[1] ?? "", "…", cleaned[cleaned.length - 1] ?? ""];
}

/** Deterministic change signature for the pinned Main Story Guidance Banner. */
export function storyHintSignature(hint: StoryHint | undefined): string {
  if (hint === undefined) return "none";
  const trail = formatChronicleRouteBreadcrumbs(hint.routeNames).join(">");
  return [
    hint.chapter, hint.objective, hint.whereNext, hint.whatToDo, hint.maddieLine,
    hint.complete ? "1" : "0", trail,
  ].join("~");
}

/** Creates the pinned hand-inked "Current Chapter" Main Story Guidance Banner. */
export function createChronicleStoryBanner(): ChronicleStoryBanner {
  const root = element("section", "journal-chronicle-story");
  setAttribute(root, "aria-label", "Current main story step");
  root.hidden = true;

  const maddie = createPortraitMedallion("maddie", "happy", {
    size: 34,
    className: "journal-chronicle-maddie",
  });
  root.append(maddie);

  const body = element("div", "journal-chronicle-story-body", root);
  const head = element("div", "journal-chronicle-story-head", body);
  const chapterPill = element("span", "journal-chronicle-chapter", head);
  const whisper = element("span", "journal-chronicle-whisper", head);

  const steps = element("div", "journal-chronicle-story-steps", body);

  const whereRow = element("div", "journal-chronicle-step journal-chronicle-where", steps);
  element("span", "journal-chronicle-step-tag", whereRow).textContent = "WHERE";
  const whereText = element("span", "journal-chronicle-step-text", whereRow);

  const routeRow = element("div", "journal-chronicle-step journal-chronicle-route", steps);
  routeRow.hidden = true;
  element("span", "journal-chronicle-step-tag", routeRow).textContent = "ROUTE";
  const routeTrail = element("div", "journal-chronicle-trail", routeRow);
  setAttribute(routeTrail, "role", "list");
  setAttribute(routeTrail, "aria-label", "Story route steps");

  const tryRow = element("div", "journal-chronicle-step journal-chronicle-try", steps);
  element("span", "journal-chronicle-step-tag", tryRow).textContent = "TRY";
  const tryText = element("span", "journal-chronicle-step-text", tryRow);

  const sync = (hint: StoryHint | undefined): void => {
    if (hint === undefined) { root.hidden = true; return; }
    root.hidden = false;
    root.classList.toggle("is-complete", hint.complete);
    setText(chapterPill, formatChronicleChapter(hint));
    setText(whisper, hint.maddieLine);
    setText(whereText, hint.whereNext);
    setText(tryText, hint.whatToDo);
    const hops = formatChronicleRouteBreadcrumbs(hint.routeNames);
    routeTrail.replaceChildren();
    for (let idx = 0; idx < hops.length; idx += 1) {
      const name = hops[idx];
      if (name === undefined) continue;
      if (idx > 0) {
        const sep = element("span", "journal-chronicle-arrow", routeTrail);
        setAttribute(sep, "aria-hidden", "true");
        sep.textContent = "→";
      }
      const cls = name === "…" ? "journal-chronicle-hop is-ellipsis"
        : idx === hops.length - 1 ? "journal-chronicle-hop is-dest"
        : "journal-chronicle-hop";
      const hop = element("span", cls, routeTrail);
      setAttribute(hop, "role", "listitem");
      hop.textContent = name;
    }
    routeRow.hidden = hops.length === 0;
  };

  return { root, sync };
}

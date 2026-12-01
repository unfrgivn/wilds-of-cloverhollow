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

function cleanRouteNames(routeNames: readonly string[] | undefined): string[] {
  if (routeNames === undefined) return [];
  return routeNames.map((raw) => raw.trim()).filter((name) => name.length > 0);
}

/** Formats multi-step route breadcrumbs (`[]` for `< 2`, full `2..4`, condensed `> 4`). */
export function formatChronicleRouteBreadcrumbs(
  routeNames: readonly string[] | undefined,
): string[] {
  const cleaned = cleanRouteNames(routeNames);
  if (cleaned.length < 2) return [];
  if (cleaned.length <= 4) return cleaned;
  return [cleaned[0] ?? "", cleaned[1] ?? "", "…", cleaned[cleaned.length - 1] ?? ""];
}

/** Picks Maddie's banner expression: `"happy"` nearby/complete, `"determined"` en route. */
export function chronicleMaddieExpression(
  routeNames: readonly string[] | undefined, complete: boolean,
): "happy" | "determined" {
  return complete || cleanRouteNames(routeNames).length < 2 ? "happy" : "determined";
}

/** Formats the live route-distance pill (`"★ Complete!"`, `"★ Here!"`, or `"N stop(s)"`). */
export function formatChronicleStopsBadge(
  routeNames: readonly string[] | undefined, complete: boolean,
): string {
  if (complete) return "★ Complete!";
  const cleaned = cleanRouteNames(routeNames);
  if (cleaned.length < 2) return "★ Here!";
  const hops = cleaned.length - 1;
  return `${hops} ${hops === 1 ? "stop" : "stops"}`;
}

/** Deterministic change signature for the pinned Main Story Guidance Banner. */
export function storyHintSignature(hint: StoryHint | undefined): string {
  if (hint === undefined) return "none";
  const trail = formatChronicleRouteBreadcrumbs(hint.routeNames).join(">");
  const stops = formatChronicleStopsBadge(hint.routeNames, hint.complete);
  return [
    hint.chapter, hint.objective, hint.whereNext, hint.whatToDo, hint.maddieLine,
    hint.complete ? "1" : "0", stops, trail,
  ].join("~");
}

const buildMaddieMedallion = (expr: "happy" | "determined"): HTMLSpanElement => {
  const node = createPortraitMedallion("maddie", expr, {
    size: 34, className: "journal-chronicle-maddie",
  });
  node.dataset.expression = expr;
  return node;
};

/** Creates the pinned hand-inked "Current Chapter" Main Story Guidance Banner. */
export function createChronicleStoryBanner(): ChronicleStoryBanner {
  const root = element("section", "journal-chronicle-story");
  setAttribute(root, "aria-label", "Current main story step");
  root.hidden = true;

  let maddieExpr: "happy" | "determined" = "happy";
  let maddieNode = buildMaddieMedallion(maddieExpr);
  root.append(maddieNode);

  const body = element("div", "journal-chronicle-story-body", root);
  const head = element("div", "journal-chronicle-story-head", body);
  const chapterPill = element("span", "journal-chronicle-chapter", head);
  const stopsPill = element("span", "journal-chronicle-stops", head);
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
    const nextExpr = chronicleMaddieExpression(hint.routeNames, hint.complete);
    if (nextExpr !== maddieExpr) {
      maddieExpr = nextExpr;
      const next = buildMaddieMedallion(nextExpr);
      maddieNode.replaceWith(next);
      maddieNode = next;
    }
    setText(chapterPill, formatChronicleChapter(hint));
    const stopsText = formatChronicleStopsBadge(hint.routeNames, hint.complete);
    const isHere = hint.complete || stopsText.startsWith("★");
    stopsPill.classList.toggle("is-here", isHere);
    setText(stopsPill, stopsText);
    const stopsTitle = hint.complete ? "Main story complete!"
      : isHere ? "Objective is right here in this area!"
      : `${stopsText} away along Fae's route`;
    setAttribute(stopsPill, "title", stopsTitle);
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
        setAttribute(sep, "aria-hidden", "true"); sep.textContent = "→";
      }
      const cls = name === "…" ? "journal-chronicle-hop is-ellipsis"
        : idx === hops.length - 1 ? "journal-chronicle-hop is-dest" : "journal-chronicle-hop";
      const hop = element("span", cls, routeTrail);
      setAttribute(hop, "role", "listitem"); hop.textContent = name;
    }
    routeRow.hidden = hops.length === 0;
  };

  return { root, sync };
}

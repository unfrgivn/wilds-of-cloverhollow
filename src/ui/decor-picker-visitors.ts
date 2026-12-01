import "./decor-picker-visitors.css";
import {
  activeClubhouseVisitor, CLUBHOUSE_SWATCH_IDS, cycleClubhouseVisitor,
  eligibleClubhouseVisitors, hasPlushPedestals, isSwatchUnlocked,
  type ClubhouseSwatchId, type ClubhouseVisitorId, type State, type World,
} from "../core";
import type { JukeboxTrack } from "../core/music";
import { getHomeRecordTrack } from "../platform/home-record-prefs";
import { getPinnedPostcardId } from "../platform/postcard-album";
import type { DecorPickerFeedback, DecorPickerRoom } from "./decor-picker-chrome";
import { element, setStyle } from "./dom";
import { createPortraitMedallion } from "./portrait-medallion";
import type { ExpressionCastId } from "./portraits";

export type DecorSectionContext = {
  world: World; getState: () => State;
  applyAndRefresh: (next: State, cue: DecorPickerFeedback, message?: string) => void;
};
export type DecorStyleProgress = {
  completed: number; total: number; percent: number; complete: boolean;
  swatchesUnlocked: number; swatchesTotal: number;
  hasPedestals: boolean; hasPostcard: boolean; hasRecord: boolean;
};

const UNLOCKABLE_SWATCH_IDS: readonly ClubhouseSwatchId[] = CLUBHOUSE_SWATCH_IDS.filter(
  (id) => id !== "classic",
);
const VISITOR_CAST: Readonly<Record<ClubhouseVisitorId, ExpressionCastId>> = {
  sue: "sue", jordan: "jordan", milo: "milo", rosie: "rosie", barnaby: "barnaby", fern: "fern",
};

/** Evaluates Fae's 0..7 Cozy Room Style mastery across swatches, pedestals, postcard, and vinyl. */
export function evaluateDecorStyleProgress(
  state: Pick<State, "decor">, pinnedPostcardId: string | null, homeRecord: JukeboxTrack | null,
): DecorStyleProgress {
  const swatchesTotal = UNLOCKABLE_SWATCH_IDS.length;
  const swatchesUnlocked = UNLOCKABLE_SWATCH_IDS.filter((id) => isSwatchUnlocked(state, id)).length;
  const hasPedestals = hasPlushPedestals(state);
  const hasPostcard = pinnedPostcardId !== null;
  const hasRecord = homeRecord !== null;
  const total = swatchesTotal + 3;
  const completed =
    swatchesUnlocked + (hasPedestals ? 1 : 0) + (hasPostcard ? 1 : 0) + (hasRecord ? 1 : 0);
  const percent = Math.round((completed / Math.max(1, total)) * 100);
  return {
    completed, total, percent, complete: completed >= total && total > 0,
    swatchesUnlocked, swatchesTotal, hasPedestals, hasPostcard, hasRecord,
  };
}

/** Maps a Clubhouse visitor to their watercolor bust portrait cast (strict §1.2 Milo guard). */
export function visitorPortraitCast(
  id: ClubhouseVisitorId, miloRevealed: boolean,
): ExpressionCastId | null {
  return id === "milo" && !miloRevealed ? null : VISITOR_CAST[id];
}

/** Advances Clubhouse visitor rotation until `targetId` is active, without mutating core rules. */
export function selectClubhouseVisitorState(
  world: Pick<World, "storyVariable">, state: State, targetId: ClubhouseVisitorId,
): State {
  if (activeClubhouseVisitor(world, state)?.id === targetId) return state;
  const eligible = eligibleClubhouseVisitors(world, state);
  if (!eligible.some((entry) => entry.id === targetId)) return state;
  let cur = state;
  for (let i = 0; i < eligible.length; i += 1) {
    const next = cycleClubhouseVisitor(world, cur);
    if (next === cur) break;
    cur = next;
    if (activeClubhouseVisitor(world, cur)?.id === targetId) return cur;
  }
  return state;
}

/** Builds the Cozy Room Style 0..7 progress banner (non-`.decor-section` to keep Digit1–5). */
export function buildDecorStyleBanner(state: State): HTMLDivElement {
  const p = evaluateDecorStyleProgress(state, getPinnedPostcardId(), getHomeRecordTrack());
  const banner = element("div", `decor-style-banner${p.complete ? " is-complete" : ""}`);
  banner.dataset.decorStyle = String(p.completed);
  banner.dataset.decorStyleComplete = p.complete ? "true" : "false";

  const top = element("div", "decor-style-top", banner);
  element("span", "decor-style-label", top).textContent = "COZY ROOM STYLE";

  const styleLabel =
    `Cozy room style progress: ${p.completed} of ${p.total} milestones completed`;
  const meter = element("div", "decor-style-meter", top);
  meter.setAttribute("role", "progressbar"); meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", String(p.total));
  meter.setAttribute("aria-valuenow", String(p.completed));
  meter.setAttribute("aria-valuetext", `${p.completed}/${p.total} styled (${p.percent}%)`);
  meter.setAttribute("aria-label", styleLabel);
  meter.setAttribute("title", `${styleLabel} (${p.percent}%)`);
  const fill = element("span", "decor-style-meter-fill", meter);
  fill.setAttribute("aria-hidden", "true"); setStyle(fill, "width", `${p.percent}%`);

  const count = element("span", `decor-style-count${p.complete ? " is-complete" : ""}`, top);
  count.textContent = p.complete
    ? `★ ${p.completed}/${p.total} Dream Home Styled!`
    : `${p.completed}/${p.total} Styled · ${p.percent}%`;

  const chips = element("div", "decor-style-chips", banner);
  chips.setAttribute("role", "list"); chips.setAttribute("aria-label", "Room style milestones");
  const specs: readonly [string, string, boolean][] = [
    ["swatches", `Swatches ${p.swatchesUnlocked}/${p.swatchesTotal}`,
      p.swatchesUnlocked >= p.swatchesTotal],
    ["pedestals", "Velvet Pedestals", p.hasPedestals],
    ["postcard", "Wall Postcard", p.hasPostcard],
    ["record", "Home Vinyl", p.hasRecord],
  ];
  for (const [key, text, done] of specs) {
    const chip = element("span", `decor-style-chip${done ? " is-done" : ""}`, chips);
    chip.setAttribute("role", "listitem"); chip.dataset.styleChip = key; chip.textContent = text;
  }
  return banner;
}

/** Builds the Visiting Friends section with watercolor bust medallions and one-tap invite chips. */
export function buildVisitorsSection(
  ctx: DecorSectionContext, state: State, room: DecorPickerRoom,
): HTMLElement | null {
  const eligible = eligibleClubhouseVisitors(ctx.world, state);
  if (room !== "clubhouse" && eligible.length === 0) return null;

  const section = element("section", "decor-section");
  section.dataset.decorVisitors = "true";
  const head = element("div", "decor-section-head", section);
  element("h3", "decor-section-title", head).textContent = "Visiting Friends";
  if (eligible.length > 0) {
    const badge = element("span", "decor-visitor-count", head);
    badge.dataset.visitorCount = String(eligible.length);
    badge.textContent = `${eligible.length} ${eligible.length === 1 ? "Friend" : "Friends"}`;
  }

  const active = activeClubhouseVisitor(ctx.world, state);
  if (active === null) {
    element("p", "decor-empty-hint", section).textContent =
      "Claim the Clubhouse and befriend valley neighbors so friends drop by to hang out!";
    return section;
  }
  const miloRevealed = ctx.world.storyVariable(state.ink, "milo_revealed") === true;
  const row = element("div", "decor-visitor-row", section);
  const lead = element("div", "decor-visitor-lead", row);
  const activeCast = visitorPortraitCast(active.id, miloRevealed);
  if (activeCast !== null) lead.append(createPortraitMedallion(activeCast, "happy", {
    size: 38, className: "decor-visitor-medallion",
  }));
  const info = element("div", "decor-visitor-active", lead);
  info.dataset.activeVisitor = active.id;
  element("span", "decor-visitor-name", info).textContent = active.name;
  element("p", "decor-visitor-blurb", info).textContent = active.blurb;
  if (eligible.length < 2) return section;
  const cycleBtn = element("button", "decor-btn is-equip", row);
  cycleBtn.type = "button"; cycleBtn.dataset.cycleVisitor = "true";
  const cycleLabel = `Invite next visiting friend (${eligible.length} friends available)`;
  cycleBtn.setAttribute("aria-label", cycleLabel); cycleBtn.title = cycleLabel;
  cycleBtn.textContent = "Invite Next Friend";
  cycleBtn.addEventListener("click", () => {
    const cur = ctx.getState();
    const next = cycleClubhouseVisitor(ctx.world, cur);
    if (next === cur) return;
    const picked = activeClubhouseVisitor(ctx.world, next);
    ctx.applyAndRefresh(next, "visitor", picked !== null
      ? `${picked.name} is now visiting the Clubhouse.` : "Updated Clubhouse visitor.");
  });

  const chips = element("div", "decor-visitor-chips", section);
  chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Choose visiting friend");
  for (const visitor of eligible) {
    const selected = visitor.id === active.id;
    const chip = element("button", `decor-visitor-chip${selected ? " is-active" : ""}`, chips);
    chip.type = "button"; chip.dataset.inviteVisitor = visitor.id;
    chip.setAttribute("aria-pressed", selected ? "true" : "false");
    const chipLabel =
      `${visitor.name} — ${selected ? "currently visiting" : "invite to Clubhouse"}: ` +
      visitor.blurb;
    chip.setAttribute("aria-label", chipLabel); chip.title = chipLabel;
    const castId = visitorPortraitCast(visitor.id, miloRevealed);
    if (castId !== null) chip.append(createPortraitMedallion(castId, "happy", {
      size: 20, className: "decor-visitor-chip-medallion",
    }));
    element("span", "decor-visitor-chip-name", chip).textContent = visitor.name;
    chip.addEventListener("click", () => {
      const cur = ctx.getState();
      const next = selectClubhouseVisitorState(ctx.world, cur, visitor.id);
      if (next !== cur) {
        ctx.applyAndRefresh(next, "visitor", `${visitor.name} is now visiting the Clubhouse.`);
      }
    });
  }
  return section;
}

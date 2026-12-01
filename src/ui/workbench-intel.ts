import "./workbench-intel.css";
import { evaluatePuzzleLedger, type State, type ToolId, type World } from "../core";
import { setStyle } from "./dom";

export {
  buildExplorerGearBanner,
  buildSnackKitchenBanner,
  evaluateExplorerGearMastery,
  evaluateSnackKitchen,
  type ExplorerGearMastery,
  type SnackKitchenSummary,
} from "./workbench-banners";

export type SnackFavouriteScout = {
  knownNames: readonly string[];
  hiddenCount: number;
  totalCount: number;
  summary: string;
};

export type ToolPuzzleMastery = {
  toolId: ToolId;
  solved: number;
  total: number;
  percent: number;
  complete: boolean;
  mechanicLabel: string;
};

const TOOL_PUZZLE_SPECS: Readonly<Record<ToolId, { mechanicLabel: string; pattern: RegExp }>> = {
  lantern: { mechanicLabel: "Prism & UV Puzzles", pattern: /Prism|Lantern/i },
  lasso: { mechanicLabel: "Lasso Puzzles", pattern: /Lasso/i },
  flute: { mechanicLabel: "Harmony Flute Puzzles", pattern: /Flute/i },
};

function span(className: string, text?: string): HTMLSpanElement {
  const node = document.createElement("span");
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Spoiler-safe favorite-critter scout for crafted snacks. Reveals only calmed critters
 * whose stickers Fae has earned, and strictly hides `"hooded-kid"` / Milo until
 * `milo_revealed === true` (`spec.md` §1.2).
 */
export function snackFavouriteScout(
  world: Pick<World, "critters" | "stickers" | "storyVariable">,
  state: Pick<State, "stickers" | "ink">,
  favouriteCritterIds: readonly string[],
): SnackFavouriteScout {
  const miloRevealed = world.storyVariable(state.ink, "milo_revealed") === true;
  const ownedStickers = new Set(state.stickers);
  const calmedNameByKey = new Map<string, string>();
  for (const entry of world.stickers.catalogue) {
    if (!ownedStickers.has(entry.id)) continue;
    calmedNameByKey.set(entry.critter, entry.name);
    const critter = world.critters[entry.critter];
    if (critter !== undefined) calmedNameByKey.set(critter.species, entry.name);
  }

  const seen = new Set<string>();
  const knownNames: string[] = [];
  let hiddenCount = 0;

  for (const critterId of favouriteCritterIds) {
    if (seen.has(critterId)) continue;
    seen.add(critterId);
    const critter = world.critters[critterId];
    if ((critterId === "hooded-kid" || critter?.species === "hooded-kid") && !miloRevealed) {
      hiddenCount += 1;
      continue;
    }
    const stickerName =
      calmedNameByKey.get(critterId) ??
      (critter !== undefined ? calmedNameByKey.get(critter.species) : undefined);
    if (stickerName !== undefined && critter !== undefined) {
      const label = stickerName.trim() || critter.calmName || critter.name;
      if (!miloRevealed && /milo/i.test(label)) hiddenCount += 1;
      else knownNames.push(label);
    } else {
      hiddenCount += 1;
    }
  }

  const totalCount = knownNames.length + hiddenCount;
  let summary: string;
  if (totalCount === 0) {
    summary = "Loved by friendly valley critters";
  } else if (knownNames.length === 0) {
    const noun = totalCount === 1 ? "critter" : "critters";
    summary = `Loved by ${totalCount} ${noun} · calm critters to reveal!`;
  } else if (knownNames.length <= 3 && hiddenCount === 0) {
    summary = `Loved by ${knownNames.join(", ")}`;
  } else {
    const shown = knownNames.slice(0, 3);
    summary = `Loved by ${shown.join(", ")} + ${totalCount - shown.length} more`;
  }
  return { knownNames, hiddenCount, totalCount, summary };
}

/**
 * Evaluates live spatial-puzzle mastery across all playable Cloverhollow areas for
 * one Inventor Workbench tool (`lantern`, `lasso`, or `flute`).
 */
export function toolPuzzleMastery(
  world: Pick<World, "areas">,
  state: Partial<Pick<State, "puzzles">>,
  toolId: ToolId,
): ToolPuzzleMastery {
  const spec = TOOL_PUZZLE_SPECS[toolId];
  const ledger = evaluatePuzzleLedger(world, state);
  let solved = 0;
  let total = 0;
  for (const entry of ledger.entries) {
    if (!entry.mechanics.some((mechanic) => spec.pattern.test(mechanic))) continue;
    total += 1;
    if (entry.solved) solved += 1;
  }
  const percent = total > 0 ? Math.round((solved / total) * 100) : 0;
  return {
    toolId,
    solved,
    total,
    percent,
    complete: total > 0 && solved >= total,
    mechanicLabel: spec.mechanicLabel,
  };
}

/** Builds the blush-cream `"♥ Loved by ..."` tactical scout strip for a snack card. */
export function buildSnackLoversStrip(scout: SnackFavouriteScout): HTMLElement {
  const row = document.createElement("div");
  row.className = "workbench-lovers-row";
  row.classList.toggle("is-mystery", scout.knownNames.length === 0);
  row.dataset.knownCount = String(scout.knownNames.length);
  row.title = scout.summary;
  const heart = span("workbench-lovers-heart", "♥");
  heart.setAttribute("aria-hidden", "true");
  row.append(heart, span("workbench-lovers-text", scout.summary));
  return row;
}

/** Builds the live sage-to-gold spatial-puzzle mastery bar for a tool upgrade card. */
export function buildToolPuzzleBar(mastery: ToolPuzzleMastery): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "workbench-tool-puzzles";
  bar.classList.toggle("is-complete", mastery.complete);
  bar.dataset.wbToolPuzzles = mastery.toolId;
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(mastery.total));
  bar.setAttribute("aria-valuenow", String(mastery.solved));
  const solvedSummary = `${mastery.solved}/${mastery.total} solved (${mastery.percent}%)`;
  bar.setAttribute("aria-valuetext", solvedSummary);
  bar.setAttribute(
    "aria-label",
    `${mastery.mechanicLabel}: ${mastery.solved} of ${mastery.total} solved`,
  );
  bar.title = `${mastery.mechanicLabel}: ${solvedSummary}`;

  const head = document.createElement("div");
  head.className = "workbench-tool-puzzles-head";
  const countText = mastery.complete
    ? `★ ${mastery.total}/${mastery.total}`
    : `${mastery.solved}/${mastery.total}`;
  head.append(
    span("workbench-tool-puzzles-label", mastery.mechanicLabel),
    span("workbench-tool-puzzles-count", countText),
  );

  const track = document.createElement("div");
  track.className = "workbench-tool-puzzles-track";
  track.setAttribute("aria-hidden", "true");
  const fill = span("workbench-tool-puzzles-fill");
  setStyle(fill, "width", `${mastery.percent}%`);
  track.append(fill);

  bar.append(head, track);
  return bar;
}

import "./workbench-intel.css";
import {
  bloomCount, canCraftSnack, evaluatePuzzleLedger, TOOL_IDS, toolTierOf,
  type State, type ToolId, type World,
} from "../core";
import { createPortraitMedallion } from "./portrait-medallion";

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

export type ExplorerGearMastery = {
  tiersEarned: number;
  tiersTotal: number;
  percent: number;
  complete: boolean;
  puzzlesSolved: number;
  puzzlesTotal: number;
};

export type SnackKitchenSummary = {
  craftableCount: number;
  recipesTotal: number;
  carriedTotal: number;
  bloomKindsStocked: number;
  bloomKindsTotal: number;
  percent: number;
  allReady: boolean;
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
  bar.setAttribute(
    "aria-label",
    `${mastery.mechanicLabel}: ${mastery.solved} of ${mastery.total} solved`,
  );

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
  fill.style.width = `${mastery.percent}%`;
  track.append(fill);

  bar.append(head, track);
  return bar;
}

/** Evaluates total Tier 1..3 tool mastery across all 3 Explorer Tools plus Valley puzzle count. */
export function evaluateExplorerGearMastery(
  world: Pick<World, "areas">,
  state: Partial<Pick<State, "toolTiers" | "puzzles">>,
): ExplorerGearMastery {
  const tiersEarned = TOOL_IDS.reduce((sum, id) => sum + toolTierOf(state, id), 0);
  const tiersTotal = TOOL_IDS.length * 3;
  const percent = Math.round((tiersEarned / Math.max(1, tiersTotal)) * 100);
  const ledger = evaluatePuzzleLedger(world, state);
  return {
    tiersEarned,
    tiersTotal,
    percent,
    complete: tiersTotal > 0 && tiersEarned >= tiersTotal,
    puzzlesSolved: ledger.solvedCount,
    puzzlesTotal: ledger.totalCount,
  };
}

/** Builds the butter-sage Explorer Gear Mastery banner with Jordan's medallion. */
export function buildExplorerGearBanner(world: World, state: State): HTMLElement {
  const mastery = evaluateExplorerGearMastery(world, state);
  const banner = document.createElement("div");
  banner.className = "workbench-gear-banner";
  banner.classList.toggle("is-complete", mastery.complete);
  banner.dataset.gearTiers = String(mastery.tiersEarned);

  const jordan = createPortraitMedallion("jordan", "happy", {
    size: 32,
    className: "workbench-gear-jordan",
  });
  jordan.setAttribute("aria-hidden", "true");

  const main = document.createElement("div");
  main.className = "workbench-gear-main";

  const head = document.createElement("div");
  head.className = "workbench-gear-head";
  const pills = document.createElement("div");
  pills.className = "workbench-gear-pills";
  const tierText = mastery.complete
    ? "★ 9/9 All Tier-3 Mastered!"
    : `${mastery.tiersEarned}/${mastery.tiersTotal} Tiers · ${mastery.percent}%`;
  const tierPill = span("workbench-gear-tier", tierText);
  tierPill.classList.toggle("is-complete", mastery.complete);
  const puzzleChip = span(
    "workbench-gear-puzzles",
    `🧩 ${mastery.puzzlesSolved}/${mastery.puzzlesTotal} Puzzles`,
  );
  puzzleChip.dataset.wbGearPuzzles = "true";
  pills.append(tierPill, puzzleChip);
  head.append(span("workbench-gear-eyebrow", "EXPLORER GEAR MASTERY"), pills);

  const meter = document.createElement("div");
  meter.className = "workbench-gear-meter";
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", String(mastery.tiersTotal));
  meter.setAttribute("aria-valuenow", String(mastery.tiersEarned));
  meter.setAttribute(
    "aria-label",
    `Explorer gear upgrade progress: ${mastery.tiersEarned} of ${mastery.tiersTotal} tiers`,
  );
  const fill = span("workbench-gear-fill");
  fill.setAttribute("aria-hidden", "true");
  fill.style.width = `${mastery.percent}%`;
  meter.append(fill);

  main.append(head, meter);
  banner.append(jordan, main);
  return banner;
}

/** Evaluates craftable snack readiness, carried snack total, and bloom pantry stock. */
export function evaluateSnackKitchen(world: World, state: State): SnackKitchenSummary {
  const { snacks, seeds } = world.garden;
  const recipesTotal = snacks.length;
  const craftableCount = snacks.filter((s) => canCraftSnack(world.garden, state, s.id)).length;
  const carriedTotal = snacks.reduce((sum, s) => sum + (state.treats?.[s.id] ?? 0), 0);
  const bloomKindsTotal = seeds.length;
  const bloomKindsStocked = seeds.filter((s) => bloomCount(state, s.bloomId) > 0).length;
  const percent = Math.round((bloomKindsStocked / Math.max(1, bloomKindsTotal)) * 100);
  return {
    craftableCount, recipesTotal, carriedTotal, bloomKindsStocked, bloomKindsTotal, percent,
    allReady: recipesTotal > 0 && craftableCount >= recipesTotal,
  };
}

/** Builds the blush-cream Magical Snack Kitchen banner with Sue's medallion & bloom meter. */
export function buildSnackKitchenBanner(world: World, state: State): HTMLElement {
  const kitchen = evaluateSnackKitchen(world, state);
  const banner = document.createElement("div");
  banner.className = "workbench-snack-banner";
  banner.classList.toggle("is-complete", kitchen.allReady);
  banner.dataset.snackCraftable = String(kitchen.craftableCount);
  banner.dataset.bloomKinds = String(kitchen.bloomKindsStocked);

  const sue = createPortraitMedallion("sue", "happy", {
    size: 32, className: "workbench-gear-jordan",
  });
  sue.setAttribute("aria-hidden", "true");

  const main = document.createElement("div");
  main.className = "workbench-gear-main";
  const head = document.createElement("div");
  head.className = "workbench-gear-head";
  const pills = document.createElement("div");
  pills.className = "workbench-gear-pills";
  const readyText = kitchen.allReady
    ? `★ All ${kitchen.recipesTotal} Recipes Ready!`
    : `${kitchen.craftableCount}/${kitchen.recipesTotal} Ready to Craft`;
  const readyPill = span("workbench-snack-ready", readyText);
  readyPill.classList.toggle("is-complete", kitchen.allReady);
  const packChip = span("workbench-snack-pack", `🍪 ${kitchen.carriedTotal} in Pack`);
  packChip.dataset.wbSnackPack = "true";
  pills.append(readyPill, packChip);
  head.append(span("workbench-gear-eyebrow", "MAGICAL SNACK KITCHEN"), pills);

  const meter = document.createElement("div");
  meter.className = "workbench-snack-meter";
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", String(kitchen.bloomKindsTotal));
  meter.setAttribute("aria-valuenow", String(kitchen.bloomKindsStocked));
  meter.setAttribute(
    "aria-label",
    `Bloom pantry readiness: ${kitchen.bloomKindsStocked} of ${kitchen.bloomKindsTotal}` +
      " bloom kinds stocked",
  );
  const fill = span("workbench-snack-fill");
  fill.setAttribute("aria-hidden", "true");
  fill.style.width = `${kitchen.percent}%`;
  meter.append(fill);

  main.append(head, meter);
  banner.append(sue, main);
  return banner;
}

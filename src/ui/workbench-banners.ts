import {
  bloomCount, canCraftSnack, evaluatePuzzleLedger, TOOL_IDS, toolTierOf,
  type State, type World,
} from "../core";
import { setStyle } from "./dom";
import { createPortraitMedallion } from "./portrait-medallion";

export type ExplorerGearMastery = {
  tiersEarned: number; tiersTotal: number; percent: number;
  complete: boolean; puzzlesSolved: number; puzzlesTotal: number;
};

export type SnackKitchenSummary = {
  craftableCount: number; recipesTotal: number; carriedTotal: number;
  bloomKindsStocked: number; bloomKindsTotal: number; percent: number; allReady: boolean;
};

function span(className: string, text?: string): HTMLSpanElement {
  const node = document.createElement("span");
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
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
    tiersEarned, tiersTotal, percent,
    complete: tiersTotal > 0 && tiersEarned >= tiersTotal,
    puzzlesSolved: ledger.solvedCount, puzzlesTotal: ledger.totalCount,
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
    size: 32, className: "workbench-gear-jordan",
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
  const gearSummary = `${mastery.tiersEarned}/${mastery.tiersTotal} tiers (${mastery.percent}%)`;
  meter.setAttribute("aria-valuetext", gearSummary);
  meter.setAttribute(
    "aria-label",
    `Explorer gear upgrade progress: ${mastery.tiersEarned} of ${mastery.tiersTotal} tiers`,
  );
  meter.title = `Explorer Gear Mastery: ${gearSummary}`;
  const fill = span("workbench-gear-fill");
  fill.setAttribute("aria-hidden", "true");
  setStyle(fill, "width", `${mastery.percent}%`);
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
  const pantryRatio = `${kitchen.bloomKindsStocked}/${kitchen.bloomKindsTotal} bloom kinds`;
  meter.setAttribute("aria-valuetext", `${pantryRatio} (${kitchen.percent}%)`);
  meter.setAttribute(
    "aria-label",
    `Bloom pantry readiness: ${kitchen.bloomKindsStocked} of ${kitchen.bloomKindsTotal}` +
      " bloom kinds stocked",
  );
  meter.title = `Bloom Pantry: ${pantryRatio} stocked (${kitchen.percent}%)`;
  const fill = span("workbench-snack-fill");
  fill.setAttribute("aria-hidden", "true");
  setStyle(fill, "width", `${kitchen.percent}%`);
  meter.append(fill);

  main.append(head, meter);
  banner.append(sue, main);
  return banner;
}

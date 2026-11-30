import {
  availableStarScraps,
  bloomCount,
  canCraftSnack,
  canUpgradeTool,
  craftSnack,
  nextToolUpgrade,
  TOOL_IDS,
  toolTierOf,
  upgradeTool,
  type BloomId,
  type State,
  type ToolId,
  type World,
} from "../core";
import {
  applyBedSprite, buildGardenPanel, el, mkBtn,
  type WorkbenchCommit, type WorkbenchFeedback, type WorkbenchTab,
} from "./workbench-garden";
import {
  buildExplorerGearBanner, buildSnackKitchenBanner, buildSnackLoversStrip, buildToolPuzzleBar,
  snackFavouriteScout, toolPuzzleMastery,
} from "./workbench-intel";

export {
  applyBedSprite, buildGardenPanel, el, mkBtn,
  type WorkbenchCommit, type WorkbenchFeedback, type WorkbenchTab,
};

export const BLOOM_META: readonly { id: BloomId; name: string; color: string }[] = [
  { id: "sunberry", name: "Sunberry", color: "#f4b942" },
  { id: "mint-leaf", name: "Mint Leaf", color: "#56c9b8" },
  { id: "frost-clover", name: "Frost Clover", color: "#8cc5f2" },
  { id: "starlight-petal", name: "Starlight Petal", color: "#9f87e8" },
];

const TOOL_BASE_NAMES: Readonly<Record<ToolId, string>> = {
  lantern: "Blacklight Lantern",
  lasso: "Rainbow Lasso",
  flute: "Woodland Flute",
};

const TOOL_BASE_SUMMARY: Readonly<Record<ToolId, string>> = {
  lantern: "Reveals invisible ink clues, stepping stones, and prism crystals.",
  lasso: "Pulls levers, swings gaps, and steadies fizzy critters in battle.",
  flute: "Calls befriended animals to assist in puzzles and calm-down battles.",
};

function bloomLabel(bloomId: string): string {
  return BLOOM_META.find((item) => item.id === bloomId)?.name ?? bloomId;
}

function tierStars(tier: number): string {
  return `${"★".repeat(tier)}${"☆".repeat(Math.max(0, 3 - tier))}`;
}

function renderCostChips(
  state: State,
  coins: number,
  scraps: number,
  blooms: Record<string, number>,
): HTMLElement {
  const row = el("div", "workbench-cost-row");
  for (const [id, need] of Object.entries(blooms)) {
    const have = state.garden?.blooms?.[id] ?? 0;
    row.append(el(
      "span",
      `workbench-cost-chip ${have >= need ? "is-ok" : "is-short"}`,
      `${bloomLabel(id)} ${have}/${need}`,
    ));
  }
  if (scraps > 0) {
    const have = availableStarScraps(state);
    row.append(el(
      "span",
      `workbench-cost-chip ${have >= scraps ? "is-ok" : "is-short"}`,
      `Star Scraps ${have}/${scraps}`,
    ));
  }
  if (coins > 0) {
    row.append(el(
      "span",
      `workbench-cost-chip ${state.coins >= coins ? "is-ok" : "is-short"}`,
      `${coins} Coins`,
    ));
  }
  return row;
}

export function buildSnacksPanel(
  world: World,
  state: State,
  getState: () => State,
  commit: WorkbenchCommit,
): HTMLElement {
  const wrap = el("div", "workbench-body");
  wrap.append(buildSnackKitchenBanner(world, state));
  const grid = el("div", "workbench-snack-grid");
  const garden = world.garden;

  for (const snack of garden.snacks) {
    const owned = state.treats?.[snack.id] ?? 0;
    const craftable = canCraftSnack(garden, state, snack.id);
    const card = el("article", "workbench-card");
    card.dataset.wbSnack = snack.id;
    const titleRow = el("div", "workbench-card-title-row");
    titleRow.append(
      el("h3", "workbench-card-title", snack.name),
      el("span", "workbench-badge", `Pack ×${owned}`),
    );
    const stats = el("div", "workbench-stat-row");
    stats.append(
      el("span", "workbench-stat-pill", "Full Leaves"),
      el("span", "workbench-stat-pill", `+${snack.calm}/${snack.favouriteCalm} Calm`),
      el("span", "workbench-stat-pill", `+${snack.sparkleBonus} Sparkle`),
    );
    const btn = mkBtn(
      "workbench-btn workbench-btn--primary",
      craftable ? `Craft ${snack.name}` : "Need Ingredients",
      () => commit(
        craftSnack(garden, getState(), snack.id),
        "craft",
        `Crafted ${snack.name}! Packed into Fae's snack tray!`,
      ),
      !craftable,
    );
    btn.dataset.wbCraft = snack.id;
    card.append(
      titleRow,
      stats,
      buildSnackLoversStrip(snackFavouriteScout(world, state, snack.favourites)),
      el("p", "workbench-card-desc", snack.description),
      renderCostChips(state, snack.coins, snack.scraps, snack.blooms),
      btn,
    );
    grid.append(card);
  }
  wrap.append(grid);
  return wrap;
}

export function buildUpgradesPanel(
  world: World,
  state: State,
  getState: () => State,
  commit: WorkbenchCommit,
): HTMLElement {
  const wrap = el("div", "workbench-body");
  wrap.append(buildExplorerGearBanner(world, state));
  const grid = el("div", "workbench-upgrade-grid");
  const garden = world.garden;

  for (const tool of TOOL_IDS) {
    const tier = toolTierOf(state, tool);
    const nextSpec = nextToolUpgrade(garden, state, tool);
    const currentSpec =
      tier === 1 ? undefined : garden.upgrades.find((u) => u.tool === tool && u.tier === tier);
    const card = el("article", "workbench-card");
    card.dataset.wbTool = tool;
    card.dataset.wbTier = String(tier);
    card.classList.toggle("is-mastered", tier === 3);

    const titleRow = el("div", "workbench-card-title-row");
    titleRow.append(
      el("h3", "workbench-card-title", currentSpec?.name ?? TOOL_BASE_NAMES[tool]),
      el("span", "workbench-badge workbench-badge--tier", `${tierStars(tier)} T${tier}`),
    );
    card.append(
      titleRow,
      el(
        "p",
        "workbench-card-desc workbench-base-desc",
        currentSpec?.summary ?? TOOL_BASE_SUMMARY[tool],
      ),
      buildToolPuzzleBar(toolPuzzleMastery(world, state, tool)),
    );

    if (nextSpec === null) {
      card.append(mkBtn("workbench-btn", "★★★ Tier 3 Mastered!", () => undefined, true));
    } else {
      const ok = canUpgradeTool(garden, state, tool);
      card.append(
        el("strong", "workbench-card-desc", `Next: ${nextSpec.name} (Tier ${nextSpec.tier})`),
        el("p", "workbench-card-desc", nextSpec.summary),
        renderCostChips(state, nextSpec.coins, nextSpec.scraps, nextSpec.blooms),
      );
      const upBtn = mkBtn(
        "workbench-btn workbench-btn--primary",
        ok ? `Upgrade → Tier ${nextSpec.tier}` : "Need Blooms & Scraps",
        () => commit(
          upgradeTool(garden, getState(), tool),
          "upgrade",
          `Upgraded to ${nextSpec.name} (Tier ${nextSpec.tier})!`,
        ),
        !ok,
      );
      upBtn.dataset.wbUpgrade = tool;
      card.append(upBtn);
    }
    grid.append(card);
  }
  wrap.append(grid);
  return wrap;
}

export function buildBloomBar(state: State): HTMLElement {
  const blooms = el("div", "workbench-bloom-bar");
  for (const item of BLOOM_META) {
    const chip = el("span", "workbench-bloom-chip");
    const dot = el("span", "workbench-bloom-dot");
    dot.style.backgroundColor = item.color;
    chip.append(dot, document.createTextNode(`${item.name}: ${bloomCount(state, item.id)}`));
    blooms.append(chip);
  }
  return blooms;
}

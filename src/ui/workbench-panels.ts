import {
  availableStarScraps,
  bedSpriteFrame,
  bedStage,
  bloomCount,
  canCraftSnack,
  canUpgradeTool,
  claimStarterSeeds,
  craftSnack,
  gardenBeds,
  harvestBed,
  nextToolUpgrade,
  plantSeed,
  purchaseSeed,
  seedCount,
  seedSpecFor,
  TOOL_IDS,
  toolTierOf,
  upgradeTool,
  waterBed,
  type BloomId,
  type State,
  type ToolId,
  type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import { assetUrl } from "../platform/assets";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { buildGardenQuickBar } from "./workbench-actions";

export type WorkbenchTab = "garden" | "snacks" | "upgrades";
export type WorkbenchFeedback =
  | "open" | "close" | "tab" | "plant" | "water" | "harvest" | "craft" | "upgrade" | "buy";

export type WorkbenchCommit = (next: State, cue: WorkbenchFeedback, message: string) => void;

const ATLAS_IMG = "assets/props/clubhouse-garden/clubhouse-garden.webp";
const ATLAS_W = 864;
const ATLAS_H = 528;

const BED_FRAME_RECTS: Readonly<Record<string, readonly [number, number]>> = {
  "bed-empty": [204, 0],
  "sunberry-seedling": [368, 0],
  "sunberry-sprout": [532, 0],
  "sunberry-blooming": [696, 0],
  "snowdrop-clover-seedling": [0, 204],
  "snowdrop-clover-sprout": [164, 204],
  "snowdrop-clover-blooming": [328, 204],
  "bubblegum-mint-seedling": [492, 204],
  "bubblegum-mint-sprout": [656, 204],
  "bubblegum-mint-blooming": [0, 368],
  "starlight-berry-seedling": [164, 368],
  "starlight-berry-sprout": [328, 368],
  "starlight-berry-blooming": [492, 368],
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

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined && className.length > 0) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mkBtn(
  className: string,
  text: string,
  onClick: () => void,
  disabled = false,
): HTMLButtonElement {
  const btn = el("button", className, text);
  btn.type = "button";
  btn.disabled = disabled;
  btn.addEventListener("click", onClick);
  return btn;
}

function applyBedSprite(node: HTMLElement, frameName: string): void {
  const [fx, fy] = BED_FRAME_RECTS[frameName] ?? [204, 0];
  const scale = 64 / 160;
  node.style.backgroundImage = `url("${assetUrl(ATLAS_IMG)}")`;
  node.style.backgroundSize = `${Math.round(ATLAS_W * scale)}px ${Math.round(ATLAS_H * scale)}px`;
  node.style.backgroundPosition =
    `${Math.round(-fx * scale + 2)}px ${Math.round(-fy * scale + 2)}px`;
}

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

const SVG_NS = "http://www.w3.org/2000/svg";

function dewDropIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "workbench-dew-icon");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML =
    '<path d="M 9.2 3.2 C 9.2 3.2 4.6 9.1 4.6 12.4 A 4.6 4.6 0 0 0 13.8 12.4 ' +
    'C 13.8 9.1 9.2 3.2 9.2 3.2 Z" fill="#8cd4f5" stroke="#47321f" stroke-width="1.5" ' +
    'stroke-linejoin="round"/>' +
    '<path d="M 7.3 11.8 A 2.1 2.1 0 0 0 8.5 14.3" fill="none" stroke="#fffdf8" ' +
    'stroke-width="1.35" stroke-linecap="round"/>' +
    '<path d="M 15.6 3.5 L 16.3 5.3 L 18.1 6 L 16.3 6.7 L 15.6 8.5 L 14.9 6.7 ' +
    'L 13.1 6 L 14.9 5.3 Z" fill="#ffe175" stroke="#47321f" stroke-width="0.95" ' +
    'stroke-linejoin="round"/>';
  return svg;
}

export function buildGardenPanel(
  world: World,
  state: State,
  getState: () => State,
  commit: WorkbenchCommit,
): HTMLElement {
  const wrap = el("div", "workbench-body");
  const weatherMode = getCozyWeatherMode();
  const weatherInfo = weatherForArea("woods", state.tick, weatherMode);
  const dewBonus = weatherInfo.effects.gardenDewBonus;
  if (dewBonus > 0) {
    const dewPill = el("div", "workbench-dew-pill");
    dewPill.dataset.weather = weatherInfo.kind;
    dewPill.setAttribute("role", "status");
    dewPill.append(
      el(
        "span",
        "workbench-dew-text",
        `☀ ${weatherInfo.label} · +${dewBonus} Garden Dew`,
      ),
      dewDropIcon(),
    );
    wrap.append(dewPill);
  }
  const quickBar = buildGardenQuickBar(world, state, weatherMode, commit);
  if (quickBar !== null) wrap.append(quickBar);
  const grid = el("div", "workbench-bed-grid");
  const beds = gardenBeds(state);
  const garden = world.garden;

  for (let i = 0; i < beds.length; i += 1) {
    const bed = beds[i];
    if (bed === undefined) continue;
    const stage = bedStage(garden, bed);
    const spec = seedSpecFor(garden, bed.seedId);
    const card = el("article", "workbench-card");
    card.dataset.wbBed = String(i);
    card.dataset.wbStage = stage;
    card.classList.toggle("is-blooming", stage === "blooming");

    const top = el("div", "workbench-bed-top");
    const sprite = el("div", "workbench-sprite");
    sprite.setAttribute("aria-hidden", "true");
    applyBedSprite(sprite, bedSpriteFrame(garden, bed));

    const head = el("div", "workbench-card-head");
    const titleRow = el("div", "workbench-card-title-row");
    const label =
      stage === "empty" ? "Empty"
        : stage === "seedling" ? "Seedling"
          : stage === "sprout" ? "Sprout" : "Blooming!";
    titleRow.append(
      el(
        "h3",
        "workbench-card-title",
        spec === undefined ? `Planter Bed ${i + 1} · Empty` : `Bed ${i + 1} · ${spec.bloomName}`,
      ),
      el(
        "span",
        stage === "blooming" ? "workbench-badge workbench-badge--bloom" : "workbench-badge",
        label,
      ),
    );
    head.append(titleRow);

    if (spec !== undefined) {
      const pips = el("div", "workbench-pips");
      for (let step = 0; step < spec.calmsToBloom; step += 1) {
        const pip = el("span", "workbench-pip");
        pip.classList.toggle("is-filled", step < bed.growth);
        pips.append(pip);
      }
      const statusText = stage === "blooming"
        ? `Ready! Yields +${spec.harvestYield} ${spec.bloomName}`
        : `${bed.growth}/${spec.calmsToBloom} calms${bed.watered ? " · Watered" : ""}`;
      pips.append(el("span", "", statusText));
      head.append(pips);
    } else {
      head.append(
        el("p", "workbench-card-desc", "Plant a biome seed. Calm critters or water to grow!"),
      );
    }
    top.append(sprite, head);
    card.append(top);

    const actions = el("div", "workbench-actions");
    if (stage === "empty") {
      let plantedOption = false;
      for (const seed of garden.seeds) {
        const owned = seedCount(state, seed.id);
        if (owned <= 0) continue;
        plantedOption = true;
        const btn = mkBtn("workbench-btn", `Plant ${seed.bloomName} (${owned})`, () => {
          commit(
            plantSeed(world, getState(), i, seed.id),
            "plant",
            `Planted ${seed.name} in Bed ${i + 1}!`,
          );
        });
        btn.dataset.wbPlant = `${i}:${seed.id}`;
        actions.append(btn);
      }
      if (!plantedOption) {
        actions.append(el("span", "workbench-card-desc", "Grab seeds from the Seed Jar below!"));
      }
    } else if (stage === "blooming") {
      const btn = mkBtn(
        "workbench-btn workbench-btn--primary",
        `Harvest +${spec?.harvestYield ?? 2} ${spec?.bloomName ?? "Bloom"}!`,
        () => {
          const res = harvestBed(garden, getState(), i);
          if (!res.harvested) return;
          commit(
            res.state,
            "harvest",
            `Harvested +${res.bloomYield} ${spec?.bloomName ?? "Bloom"} & bonus treat!`,
          );
        },
      );
      btn.dataset.wbHarvest = String(i);
      actions.append(btn);
    } else {
      const waterLabel = bed.watered
        ? "Watered This Cycle ✓"
        : dewBonus > 0
          ? `Water Bed (+${1 + dewBonus} Dew)`
          : "Water Bed (+1 Growth)";
      const waterToast = dewBonus > 0
        ? `Watered Bed ${i + 1} with Sunshower Dew!`
        : `Watered Bed ${i + 1}! Sprouts perk right up!`;
      const btn = mkBtn(
        "workbench-btn workbench-btn--water",
        waterLabel,
        () => commit(waterBed(garden, getState(), i, dewBonus), "water", waterToast),
        bed.watered,
      );
      btn.dataset.wbWater = String(i);
      actions.append(btn);
    }
    card.append(actions);
    grid.append(card);
  }
  wrap.append(grid);

  const seedSection = el("section", "workbench-section");
  const sHead = el("div", "workbench-section-head");
  sHead.append(el("h3", "workbench-section-title", "Seed Pouch & Clubhouse Seed Jar"));
  if (state.garden?.starterClaimed !== true) {
    const claimBtn = mkBtn(
      "workbench-btn workbench-btn--primary",
      "Claim Starter Seeds (+2 Sunberry)",
      () => commit(
        claimStarterSeeds(world, getState()),
        "buy",
        "Claimed 2 free Sunberry Seeds from Jordan's seed jar!",
      ),
    );
    claimBtn.dataset.wbAction = "claim-starter";
    sHead.append(claimBtn);
  }
  seedSection.append(sHead);

  const seedGrid = el("div", "workbench-seed-grid");
  for (const seed of garden.seeds) {
    const sc = el("div", "workbench-seed-card");
    sc.append(
      el("strong", "workbench-card-title", seed.name),
      el(
        "span",
        "workbench-card-desc",
        `${seed.calmsToBloom} calms · Pouch: ${seedCount(state, seed.id)}`,
      ),
    );
    const buyBtn = mkBtn(
      "workbench-btn",
      `Buy (${seed.price}c)`,
      () => commit(purchaseSeed(garden, getState(), seed.id), "buy", `Bought ${seed.name}!`),
      state.coins < seed.price,
    );
    buyBtn.dataset.wbBuySeed = seed.id;
    sc.append(buyBtn);
    seedGrid.append(sc);
  }
  seedSection.append(seedGrid);
  wrap.append(seedSection);
  return wrap;
}

export function buildSnacksPanel(
  world: World,
  state: State,
  getState: () => State,
  commit: WorkbenchCommit,
): HTMLElement {
  const wrap = el("div", "workbench-body");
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

import {
  bedSpriteFrame, bedStage, claimStarterSeeds, gardenBeds, harvestBed, plantSeed,
  purchaseSeed, seedCount, seedSpecFor, waterBed, type State, type World,
} from "../core";
import { weatherForArea } from "../core/weather";
import { assetUrl } from "../platform/assets";
import { getCozyWeatherMode } from "../platform/weather-prefs";
import { setStyle } from "./dom";
import { buildGardenQuickBar } from "./workbench-actions";

export type WorkbenchTab = "garden" | "snacks" | "upgrades";
export type WorkbenchFeedback =
  | "open" | "close" | "tab" | "plant" | "water" | "harvest" | "craft" | "upgrade" | "buy";
export type WorkbenchCommit = (next: State, cue: WorkbenchFeedback, message: string) => void;

const ATLAS_IMG = "assets/props/clubhouse-garden/clubhouse-garden.webp";
const SVG_NS = "http://www.w3.org/2000/svg";
const STAGE_LABEL = {
  empty: "Empty", seedling: "Seedling", sprout: "Sprout", blooming: "Blooming!",
} as const;
const BED_FRAME_RECTS: Readonly<Record<string, readonly [number, number]>> = {
  "bed-empty": [204, 0], "sunberry-seedling": [368, 0], "sunberry-sprout": [532, 0],
  "sunberry-blooming": [696, 0], "snowdrop-clover-seedling": [0, 204],
  "snowdrop-clover-sprout": [164, 204], "snowdrop-clover-blooming": [328, 204],
  "bubblegum-mint-seedling": [492, 204], "bubblegum-mint-sprout": [656, 204],
  "bubblegum-mint-blooming": [0, 368], "starlight-berry-seedling": [164, 368],
  "starlight-berry-sprout": [328, 368], "starlight-berry-blooming": [492, 368],
};
const DEW_SVG_MARKUP =
  '<path d="M 9.2 3.2 C 9.2 3.2 4.6 9.1 4.6 12.4 A 4.6 4.6 0 0 0 13.8 12.4 ' +
  'C 13.8 9.1 9.2 3.2 9.2 3.2 Z" fill="#8cd4f5" stroke="#47321f" stroke-width="1.5" ' +
  'stroke-linejoin="round"/><path d="M 7.3 11.8 A 2.1 2.1 0 0 0 8.5 14.3" fill="none" ' +
  'stroke="#fffdf8" stroke-width="1.35" stroke-linecap="round"/><path d="M 15.6 3.5 ' +
  'L 16.3 5.3 L 18.1 6 L 16.3 6.7 L 15.6 8.5 L 14.9 6.7 L 13.1 6 L 14.9 5.3 Z" ' +
  'fill="#ffe175" stroke="#47321f" stroke-width="0.95" stroke-linejoin="round"/>';

/** Creates a typed HTML element with optional class name and text content. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, className?: string, text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined && className.length > 0) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Creates an explicit `type="button"` workbench action button wired to a click handler. */
export function mkBtn(
  className: string, text: string, onClick: () => void, disabled = false,
): HTMLButtonElement {
  const btn = el("button", className, text);
  btn.type = "button"; btn.disabled = disabled; btn.addEventListener("click", onClick);
  return btn;
}

/** Crops the clubhouse garden atlas onto a 64x64 planter bed sprite element. */
export function applyBedSprite(node: HTMLElement, frameName: string): void {
  const [fx, fy] = BED_FRAME_RECTS[frameName] ?? [204, 0];
  const s = 64 / 160;
  setStyle(node, "background-image", `url("${assetUrl(ATLAS_IMG)}")`);
  setStyle(node, "background-size", `${Math.round(864 * s)}px ${Math.round(528 * s)}px`);
  setStyle(
    node,
    "background-position",
    `${Math.round(-fx * s + 2)}px ${Math.round(-fy * s + 2)}px`,
  );
}

function dewDropIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "workbench-dew-icon"); svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = DEW_SVG_MARKUP;
  return svg;
}

/** Builds the Magical Garden planter bed grid, weather dew pill, quick-care bar, and seed jar. */
export function buildGardenPanel(
  world: World, state: State, getState: () => State, commit: WorkbenchCommit,
): HTMLElement {
  const wrap = el("div", "workbench-body");
  const weatherMode = getCozyWeatherMode();
  const weatherInfo = weatherForArea("woods", state.tick, weatherMode);
  const dewBonus = weatherInfo.effects.gardenDewBonus;
  if (dewBonus > 0) {
    const dewPill = el("div", "workbench-dew-pill");
    dewPill.dataset.weather = weatherInfo.kind; dewPill.setAttribute("role", "status");
    const dewTxt = `☀ ${weatherInfo.label} · +${dewBonus} Garden Dew`;
    dewPill.append(el("span", "workbench-dew-text", dewTxt), dewDropIcon());
    wrap.append(dewPill);
  }
  const quickBar = buildGardenQuickBar(world, state, weatherMode, commit, getState);
  if (quickBar !== null) wrap.append(quickBar);
  const grid = el("div", "workbench-bed-grid");
  const beds = gardenBeds(state); const garden = world.garden;

  for (let i = 0; i < beds.length; i += 1) {
    const bed = beds[i]; if (bed === undefined) continue;
    const stage = bedStage(garden, bed); const spec = seedSpecFor(garden, bed.seedId);
    const card = el("article", "workbench-card");
    card.dataset.wbBed = String(i); card.dataset.wbStage = stage;
    card.classList.toggle("is-blooming", stage === "blooming");
    const top = el("div", "workbench-bed-top"); const sprite = el("div", "workbench-sprite");
    sprite.setAttribute("aria-hidden", "true");
    applyBedSprite(sprite, bedSpriteFrame(garden, bed));
    const head = el("div", "workbench-card-head");
    const titleRow = el("div", "workbench-card-title-row");
    const title = spec === undefined ? `Planter Bed ${i + 1} · Empty`
      : `Bed ${i + 1} · ${spec.bloomName}`;
    const badgeCls = stage === "blooming" ? "workbench-badge workbench-badge--bloom"
      : "workbench-badge";
    const h = el("h3", "workbench-card-title", title);
    titleRow.append(h, el("span", badgeCls, STAGE_LABEL[stage])); head.append(titleRow);
    if (spec !== undefined) {
      const clampedGrowth = Math.min(spec.calmsToBloom, bed.growth);
      const statusText = stage === "blooming"
        ? `Ready! Yields +${spec.harvestYield} ${spec.bloomName}`
        : `${bed.growth}/${spec.calmsToBloom} calms${bed.watered ? " · Watered" : ""}`;
      const pips = el("div", "workbench-pips");
      pips.setAttribute("role", "progressbar");
      pips.setAttribute("aria-valuemin", "0");
      pips.setAttribute("aria-valuemax", String(spec.calmsToBloom));
      pips.setAttribute("aria-valuenow", String(clampedGrowth));
      pips.setAttribute("aria-valuetext", `${clampedGrowth}/${spec.calmsToBloom} calms`);
      pips.setAttribute(
        "aria-label",
        `Bed ${i + 1} ${spec.bloomName} growth: ${clampedGrowth} of ${spec.calmsToBloom} calms`,
      );
      pips.title = `Bed ${i + 1} ${spec.bloomName}: ${statusText}`;
      for (let step = 0; step < spec.calmsToBloom; step += 1) {
        const pip = el("span", "workbench-pip");
        pip.setAttribute("aria-hidden", "true");
        pip.classList.toggle("is-filled", step < bed.growth); pips.append(pip);
      }
      pips.append(el("span", "", statusText)); head.append(pips);
    } else {
      head.append(el("p", "workbench-card-desc",
        "Plant a biome seed. Calm critters or water to grow!"));
    }
    top.append(sprite, head); card.append(top);
    const actions = el("div", "workbench-actions");
    if (stage === "empty") {
      let plantedOption = false;
      for (const seed of garden.seeds) {
        const owned = seedCount(state, seed.id); if (owned <= 0) continue;
        plantedOption = true;
        const btn = mkBtn("workbench-btn", `Plant ${seed.bloomName} (${owned})`, () => commit(
          plantSeed(world, getState(), i, seed.id), "plant",
          `Planted ${seed.name} in Bed ${i + 1}!`,
        ));
        btn.dataset.wbPlant = `${i}:${seed.id}`;
        btn.title = `Plant ${seed.name} in Bed ${i + 1} (${seed.calmsToBloom} calms to bloom)`;
        actions.append(btn);
      }
      if (!plantedOption)
        actions.append(el("span", "workbench-card-desc", "Grab seeds from the Seed Jar below!"));
    } else if (stage === "blooming") {
      const bloomName = spec?.bloomName ?? "Bloom";
      const harvestYield = spec?.harvestYield ?? 2;
      const btn = mkBtn("workbench-btn workbench-btn--primary",
        `Harvest +${harvestYield} ${bloomName}!`, () => {
          const res = harvestBed(garden, getState(), i); if (!res.harvested) return;
          commit(res.state, "harvest",
            `Harvested +${res.bloomYield} ${bloomName} & bonus treat!`);
        });
      btn.dataset.wbHarvest = String(i);
      btn.title = `Harvest Bed ${i + 1}: +${harvestYield} ${bloomName} & bonus treat!`;
      actions.append(btn);
    } else {
      const waterLabel = bed.watered ? "Watered This Cycle ✓"
        : dewBonus > 0 ? `Water Bed (+${1 + dewBonus} Dew)` : "Water Bed (+1 Growth)";
      const waterToast = dewBonus > 0 ? `Watered Bed ${i + 1} with Sunshower Dew!`
        : `Watered Bed ${i + 1}! Sprouts perk right up!`;
      const btn = mkBtn("workbench-btn workbench-btn--water", waterLabel,
        () => commit(waterBed(garden, getState(), i, dewBonus), "water", waterToast), bed.watered);
      btn.dataset.wbWater = String(i);
      btn.title = bed.watered
        ? `Bed ${i + 1} already watered this cycle`
        : `Water Bed ${i + 1} (+${1 + dewBonus} growth)`;
      actions.append(btn);
    }
    card.append(actions); grid.append(card);
  }
  wrap.append(grid);
  const seedSection = el("section", "workbench-section");
  const sHead = el("div", "workbench-section-head");
  sHead.append(el("h3", "workbench-section-title", "Seed Pouch & Clubhouse Seed Jar"));
  if (state.garden?.starterClaimed !== true) {
    const claimBtn = mkBtn("workbench-btn workbench-btn--primary",
      "Claim Starter Seeds (+2 Sunberry)", () => commit(claimStarterSeeds(world, getState()),
        "buy", "Claimed 2 free Sunberry Seeds from Jordan's seed jar!"));
    claimBtn.dataset.wbAction = "claim-starter";
    claimBtn.title = "Claim 2 free Sunberry Seeds from Jordan's seed jar";
    sHead.append(claimBtn);
  }
  const seedGrid = el("div", "workbench-seed-grid");
  for (const seed of garden.seeds) {
    const canAfford = state.coins >= seed.price;
    const sc = el("div", "workbench-seed-card");
    sc.classList.toggle("is-affordable", canAfford);
    sc.dataset.wbAffordable = String(canAfford);
    const desc = `${seed.calmsToBloom} calms · Pouch: ${seedCount(state, seed.id)}`;
    sc.append(el("strong", "workbench-card-title", seed.name));
    sc.append(el("span", "workbench-card-desc", desc));
    const buyBtn = mkBtn("workbench-btn", `Buy (${seed.price}c)`,
      () => commit(purchaseSeed(garden, getState(), seed.id), "buy", `Bought ${seed.name}!`),
      !canAfford);
    buyBtn.dataset.wbBuySeed = seed.id;
    const buyTitle = canAfford
      ? `Buy ${seed.name} for ${seed.price} coins (${seed.calmsToBloom} calms → ${seed.bloomName})`
      : `Need ${seed.price - state.coins} more coins to buy ${seed.name}`;
    buyBtn.title = buyTitle;
    buyBtn.setAttribute("aria-label", buyTitle);
    sc.append(buyBtn); seedGrid.append(sc);
  }
  seedSection.append(sHead, seedGrid); wrap.append(seedSection);
  return wrap;
}

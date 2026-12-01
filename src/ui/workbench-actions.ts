import "./workbench-actions.css";
import {
  bedStage, canCraftSnack, canUpgradeTool, gardenBeds, harvestBed, plantSeed, seedCount,
  seedSpecFor, TOOL_IDS, waterBed, type State, type World,
} from "../core";
import { weatherForArea, type CozyWeatherMode } from "../core/weather";
import type { WorkbenchCommit, WorkbenchTab } from "./workbench-panels";

export type WorkbenchReadiness = {
  waterable: number; harvestable: number; craftableSnacks: number; readyUpgrades: number;
};

export type WorkbenchTabBadgeSpec = {
  text: string; tone: "ready" | "water" | "craft" | "upgrade"; ariaSuffix: string;
};

/** Counts how many empty planter beds can be planted with currently owned seeds. */
export function countPlantableBeds(world: World, state: State): number {
  const emptyBeds = gardenBeds(state).filter((b) => bedStage(world.garden, b) === "empty").length;
  const totalSeeds = world.garden.seeds.reduce((sum, s) => sum + seedCount(state, s.id), 0);
  return Math.min(emptyBeds, totalSeeds);
}

/** Plants empty planter beds in slot order using available pouch seeds round-robin. */
export function plantAllEmptyBeds(
  world: World, state: State,
): { state: State; planted: number } {
  const seeds = world.garden.seeds;
  if (seeds.length === 0) return { state, planted: 0 };
  let cur = state;
  let planted = 0;
  let cursor = 0;
  const bedCount = gardenBeds(cur).length;
  for (let i = 0; i < bedCount; i += 1) {
    const bed = gardenBeds(cur)[i];
    if (bed === undefined || bedStage(world.garden, bed) !== "empty") continue;
    let pickedIdx = -1;
    for (let offset = 0; offset < seeds.length; offset += 1) {
      const idx = (cursor + offset) % seeds.length;
      const seed = seeds[idx];
      if (seed !== undefined && seedCount(cur, seed.id) > 0) { pickedIdx = idx; break; }
    }
    if (pickedIdx < 0) break;
    const seed = seeds[pickedIdx];
    if (seed === undefined) break;
    const next = plantSeed(world, cur, i, seed.id);
    if (next !== cur) {
      cur = next;
      planted += 1;
      cursor = (pickedIdx + 1) % seeds.length;
    }
  }
  return { state: cur, planted };
}

/** Waters every planted, un-bloomed, un-watered bed in slot order, preserving Sunshower Dew. */
export function waterAllBeds(
  world: World, state: State, weatherMode: CozyWeatherMode,
): { state: State; watered: number; dewBonus: number } {
  const dewPerBed = weatherForArea("woods", state.tick, weatherMode).effects.gardenDewBonus;
  let cur = state;
  let watered = 0;
  const beds = gardenBeds(cur);
  for (let i = 0; i < beds.length; i += 1) {
    const bed = beds[i];
    if (bed === undefined || bed.seedId === null || bed.watered) continue;
    if (bedStage(world.garden, bed) === "blooming") continue;
    const next = waterBed(world.garden, cur, i, dewPerBed);
    if (next !== cur) { cur = next; watered += 1; }
  }
  return { state: cur, watered, dewBonus: watered * dewPerBed };
}

/** Harvests every blooming garden bed in slot order, preserving bloom yields and bonus treats. */
export function harvestAllBeds(
  world: World, state: State,
): { state: State; harvested: number; bloomsGained: number } {
  let cur = state;
  let harvested = 0;
  let bloomsGained = 0;
  const beds = gardenBeds(cur);
  for (let i = 0; i < beds.length; i += 1) {
    const bed = beds[i];
    if (bed === undefined || bedStage(world.garden, bed) !== "blooming") continue;
    const res = harvestBed(world.garden, cur, i);
    if (res.harvested) { cur = res.state; harvested += 1; bloomsGained += res.bloomYield; }
  }
  return { state: cur, harvested, bloomsGained };
}

/** Evaluates live actionable readiness counts across all 3 Workbench tabs. */
export function workbenchTabReadiness(
  world: World, state: State, weatherMode: CozyWeatherMode,
): WorkbenchReadiness {
  void weatherMode;
  const garden = world.garden;
  let waterable = 0;
  let harvestable = 0;
  for (const bed of gardenBeds(state)) {
    if (bed.seedId === null) continue;
    if (bedStage(garden, bed) === "blooming") harvestable += 1;
    else if (!bed.watered && seedSpecFor(garden, bed.seedId) !== undefined) waterable += 1;
  }
  return {
    waterable,
    harvestable,
    craftableSnacks: garden.snacks.filter((s) => canCraftSnack(garden, state, s.id)).length,
    readyUpgrades: TOOL_IDS.filter((id) => canUpgradeTool(garden, state, id)).length,
  };
}

/** Formats the compact readiness pill and VoiceOver suffix for a Workbench tab. */
export function workbenchTabBadgeSpec(
  tab: WorkbenchTab, r: WorkbenchReadiness,
): WorkbenchTabBadgeSpec | null {
  if (tab === "garden") {
    if (r.harvestable > 0) return { text: `${r.harvestable} Ready`, tone: "ready",
      ariaSuffix: `${r.harvestable} ready to harvest` };
    if (r.waterable > 0) return { text: `${r.waterable} Thirsty`, tone: "water",
      ariaSuffix: `${r.waterable} to water` };
    return null;
  }
  if (tab === "snacks") {
    return r.craftableSnacks > 0 ? { text: `${r.craftableSnacks}`, tone: "craft",
      ariaSuffix: `${r.craftableSnacks} craftable` } : null;
  }
  return r.readyUpgrades > 0 ? { text: `${r.readyUpgrades} Ready`, tone: "upgrade",
    ariaSuffix: `${r.readyUpgrades} ready` } : null;
}

function quickBtn(
  className: string,
  text: string,
  quickId: "plant-all" | "water-all" | "harvest-all",
  onClick: () => void,
  ariaLabel: string,
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className;
  btn.textContent = text;
  btn.dataset.wbQuick = quickId;
  btn.setAttribute("aria-label", ariaLabel);
  btn.title = ariaLabel;
  btn.addEventListener("click", onClick);
  return btn;
}

/** Builds the one-tap Quick Garden Care bar when beds can be planted, watered, or harvested. */
export function buildGardenQuickBar(
  world: World,
  state: State,
  weatherMode: CozyWeatherMode,
  commit: WorkbenchCommit,
  getState: () => State = () => state,
): HTMLElement | null {
  const plantable = countPlantableBeds(world, state);
  const r = workbenchTabReadiness(world, state, weatherMode);
  if (plantable === 0 && r.waterable === 0 && r.harvestable === 0) return null;
  const bar = document.createElement("div");
  bar.className = "workbench-quickbar";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Quick garden care");
  const label = document.createElement("span");
  label.className = "workbench-quickbar-label";
  label.textContent = "Quick Garden Care";
  const actions = document.createElement("div");
  actions.className = "workbench-quickbar-actions";
  if (plantable > 0) {
    const noun = plantable === 1 ? "bed" : "beds";
    actions.append(quickBtn(
      "workbench-quick-btn is-plant", `🌱 Plant All (${plantable})`, "plant-all", () => {
        const res = plantAllEmptyBeds(world, getState());
        if (res.planted <= 0) return;
        const plantedNoun = res.planted === 1 ? "bed" : "beds";
        commit(res.state, "plant", `Planted ${res.planted} ${plantedNoun}!`);
      },
      `Plant ${plantable} empty ${noun} with seeds from pouch`,
    ));
  }
  if (r.waterable > 0) {
    const wNoun = r.waterable === 1 ? "bed" : "beds";
    actions.append(quickBtn(
      "workbench-quick-btn is-water", `💧 Water All (${r.waterable})`, "water-all", () => {
        const res = waterAllBeds(world, getState(), weatherMode);
        if (res.watered <= 0) return;
        const noun = res.watered === 1 ? "bed" : "beds";
        const msg = res.dewBonus > 0
          ? `Watered ${res.watered} ${noun} with Sunshower Dew (+${res.dewBonus} Dew)!`
          : `Watered ${res.watered} ${noun}! Sprouts perk right up!`;
        commit(res.state, "water", msg);
      },
      `Water ${r.waterable} thirsty ${wNoun} in the Magical Garden`,
    ));
  }
  if (r.harvestable > 0) {
    const hNoun = r.harvestable === 1 ? "bed" : "beds";
    actions.append(quickBtn(
      "workbench-quick-btn is-harvest", `🌸 Harvest All (${r.harvestable})`, "harvest-all", () => {
        const res = harvestAllBeds(world, getState());
        if (res.harvested <= 0) return;
        const noun = res.harvested === 1 ? "bed" : "beds";
        const treat = res.harvested === 1 ? "bonus treat" : "bonus treats";
        commit(res.state, "harvest",
          `Harvested ${res.harvested} ${noun} (+${res.bloomsGained} blooms & ${treat})!`);
      },
      `Harvest ${r.harvestable} blooming ${hNoun} in the Magical Garden`,
    ));
  }
  bar.append(label, actions);
  return bar;
}

/** Applies live readiness pill badge, accessible label, and hover tooltip onto a Workbench tab. */
export function applyWorkbenchTabBadge(
  button: HTMLButtonElement, label: string, tab: WorkbenchTab, readiness: WorkbenchReadiness,
): void {
  const badge = workbenchTabBadgeSpec(tab, readiness);
  const textNode = document.createTextNode(label);
  const accessible = badge === null ? label : `${label}, ${badge.ariaSuffix}`;
  button.setAttribute("aria-label", accessible);
  button.title = accessible;
  if (badge === null) { button.replaceChildren(textNode); return; }
  const pill = document.createElement("span");
  pill.className = `workbench-tab-badge is-${badge.tone}`;
  pill.setAttribute("aria-hidden", "true");
  pill.textContent = badge.text;
  button.replaceChildren(textNode, pill);
}

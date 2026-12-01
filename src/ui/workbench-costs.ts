import { availableStarScraps, bloomCount, type BloomId, type State } from "../core";
import { setStyle } from "./dom";
import { el } from "./workbench-garden";

export const BLOOM_META: readonly { id: BloomId; name: string; color: string }[] = [
  { id: "sunberry", name: "Sunberry", color: "#f4b942" },
  { id: "mint-leaf", name: "Mint Leaf", color: "#56c9b8" },
  { id: "frost-clover", name: "Frost Clover", color: "#8cc5f2" },
  { id: "starlight-petal", name: "Starlight Petal", color: "#9f87e8" },
];

export function bloomLabel(bloomId: string): string {
  return BLOOM_META.find((item) => item.id === bloomId)?.name ?? bloomId;
}

export function tierStars(tier: number): string {
  return `${"★".repeat(tier)}${"☆".repeat(Math.max(0, 3 - tier))}`;
}

/** Lists missing blooms, Star Scraps, and Coins needed for a Workbench craft or upgrade. */
export function formatMissingWorkbenchCost(
  state: State,
  coins: number,
  scraps: number,
  blooms: Record<string, number>,
): string {
  const missing: string[] = [];
  for (const [id, need] of Object.entries(blooms)) {
    const have = state.garden?.blooms?.[id] ?? 0;
    if (have < need) missing.push(`${need - have} ${bloomLabel(id)}`);
  }
  if (scraps > 0) {
    const have = availableStarScraps(state);
    if (have < scraps) {
      const diff = scraps - have;
      missing.push(`${diff} ${diff === 1 ? "Star Scrap" : "Star Scraps"}`);
    }
  }
  if (coins > 0 && state.coins < coins) {
    const diff = coins - state.coins;
    missing.push(`${diff} ${diff === 1 ? "Coin" : "Coins"}`);
  }
  return missing.length > 0 ? `Need ${missing.join(", ")}` : "All ingredients ready!";
}

export function renderCostChips(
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

export function buildBloomBar(state: State): HTMLElement {
  const blooms = el("div", "workbench-bloom-bar");
  for (const item of BLOOM_META) {
    const count = bloomCount(state, item.id);
    const chip = el("span", "workbench-bloom-chip");
    chip.title = `${item.name}: ${count} in pantry — harvest blooms in the Magical Garden`;
    const dot = el("span", "workbench-bloom-dot");
    setStyle(dot, "background-color", item.color);
    chip.append(dot, document.createTextNode(`${item.name}: ${count}`));
    blooms.append(chip);
  }
  return blooms;
}

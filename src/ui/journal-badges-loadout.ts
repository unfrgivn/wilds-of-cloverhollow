import "./journal-badges-loadout.css";
import { getGentleTiming } from "../platform/game-settings";
import { element, setAttribute, setText } from "./dom";
import { makeButton, type JournalBadgesRenderView } from "./journal-badges-card";

export type BadgePresetId = "lucky" | "sparkle" | "cozy";
export type BadgePresetSpec = {
  readonly id: BadgePresetId; readonly label: string;
  readonly icon: string; readonly priority: readonly string[];
};

export const BADGE_PRESETS: readonly BadgePresetSpec[] = [
  {
    id: "lucky", label: "Luck", icon: "🍀",
    priority: ["lucky-clover", "steady-star", "feelings-glasses", "counter-bell", "sparkle-magnet"],
  },
  {
    id: "sparkle", label: "Sparkle", icon: "✨",
    priority: ["encore-ribbon", "friendship-ribbon", "buddy-beat", "lasso-loop", "lullaby-bell"],
  },
  {
    id: "cozy", label: "Cozy", icon: "🛡",
    priority: ["bubble-charm", "cozy-apron", "treat-saver", "swift-sneakers", "steady-star"],
  },
];

export type CharmLoadoutOdds = {
  greatPct: number; missPct: number; dodgePct: number;
  boosted: boolean; gentleTiming: boolean; summary: string;
};
export type BadgePresetPlan = { targetIds: string[]; unpinIds: string[]; pinIds: string[] };
export type BadgesLoadoutPanel = {
  root: HTMLDivElement; sync: (view: JournalBadgesRenderView) => void;
};

const PREVIEW_LEVEL = 2;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

function computeOddsPcts(
  equippedIds: readonly string[], gentleTiming: boolean,
): { greatPct: number; missPct: number; dodgePct: number } {
  const steadyStar = equippedIds.includes("steady-star");
  const luckyClover = equippedIds.includes("lucky-clover");
  const greatBonus = (steadyStar ? 0.15 : 0) + (luckyClover ? 0.25 : 0);
  const goodBonus = steadyStar ? 0.2 : 0;
  const great = clamp(0.2 + (gentleTiming ? 0.1 : 0) + greatBonus * 0.4, 0.02, 0.85);
  const rawMiss = 0.05 - (gentleTiming ? 0.03 : 0) - goodBonus * 0.1;
  const miss = clamp(rawMiss, 0, Math.min(0.5, 1 - great));
  let enemyMiss = clamp(0.3 - (PREVIEW_LEVEL - 1) * 0.015, 0.12, 0.75);
  if (gentleTiming) enemyMiss += 0.1;
  const dodge = clamp(enemyMiss + greatBonus * 0.4, 0.05, 0.85);
  return {
    greatPct: Math.round(great * 100), missPct: Math.round(miss * 100),
    dodgePct: Math.round(dodge * 100),
  };
}

const BASE_ODDS = computeOddsPcts([], false);

/** Matches `src/core/battle-rng.ts` exact Lv 2 Plaza critter odds for equipped Charm Pins. */
export function previewCharmLoadoutOdds(
  equippedIds: readonly string[], gentleTiming: boolean,
): CharmLoadoutOdds {
  const { greatPct, missPct, dodgePct } = computeOddsPcts(equippedIds, gentleTiming);
  const boosted =
    greatPct > BASE_ODDS.greatPct || missPct < BASE_ODDS.missPct || dodgePct > BASE_ODDS.dodgePct;
  return {
    greatPct, missPct, dodgePct, boosted, gentleTiming,
    summary: `Great ${greatPct}% · Miss ${missPct}% · Dodge ${dodgePct}%`,
  };
}

/** Plans a PP-safe Charm Pin preset swap, ordering unpins before pins to free PP first. */
export function planBadgePreset(
  view: Pick<JournalBadgesRenderView, "entries" | "equippedIds" | "maxPp">,
  presetId: BadgePresetId,
): BadgePresetPlan {
  const preset = BADGE_PRESETS.find((item) => item.id === presetId);
  if (preset === undefined) return { targetIds: [], unpinIds: [], pinIds: [] };
  const byId = new Map(view.entries.map((entry) => [entry.id, entry]));
  let remainingPp = Math.max(0, view.maxPp);
  const targetIds: string[] = [];
  for (const id of preset.priority) {
    const entry = byId.get(id);
    if (entry === undefined || !entry.owned || entry.pp > remainingPp) continue;
    targetIds.push(id);
    remainingPp -= entry.pp;
  }
  const targetSet = new Set(targetIds);
  const equippedSet = new Set(view.equippedIds);
  return {
    targetIds,
    unpinIds: view.equippedIds.filter((id) => !targetSet.has(id)),
    pinIds: targetIds.filter((id) => !equippedSet.has(id)),
  };
}

/** Creates the live Battle Odds preview card and Smart Charm Loadout Preset strip. */
export function createBadgesLoadoutPanel(handlers: {
  onToggle: (id: string) => void; onFeedback: () => void;
}): BadgesLoadoutPanel {
  const root = element("div", "journal-pins-loadout");
  const oddsBox = element("div", "journal-pins-odds", root);
  oddsBox.setAttribute("role", "status");
  oddsBox.setAttribute("aria-live", "polite");
  oddsBox.setAttribute("aria-atomic", "true");
  setAttribute(oddsBox, "data-boosted", "off");
  const oddsHead = element("div", "journal-pins-odds-head", oddsBox);
  element("span", "journal-pins-odds-label", oddsHead).textContent = "BATTLE ODDS";
  const gentleChip = element("span", "journal-pins-gentle", oddsHead);
  gentleChip.textContent = "Gentle";
  gentleChip.hidden = true;
  const oddsValue = element("span", "journal-pins-odds-value", oddsBox);

  const toolsRow = element("div", "journal-pins-tools", root);
  toolsRow.setAttribute("role", "group");
  toolsRow.setAttribute("aria-label", "Charm Pin loadouts");
  toolsRow.hidden = true;

  let latestView: JournalBadgesRenderView | undefined;
  let lastSig = "";

  const presetButtons = BADGE_PRESETS.map((preset) => {
    const btn = makeButton("journal-pins-preset-btn", `Equip ${preset.label} Charm Pin loadout`);
    const hotkey = preset.id === "lucky" ? "L" : preset.id === "sparkle" ? "S" : "C";
    btn.title = `Equip ${preset.label} loadout (${hotkey})`;
    setAttribute(btn, "data-pins-preset", preset.id);
    setAttribute(btn, "aria-pressed", "false");
    const icon = element("span", "journal-pins-preset-icon", btn);
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = preset.icon;
    element("span", "journal-pins-preset-label", btn).textContent = preset.label;
    btn.addEventListener("click", () => {
      if (latestView === undefined) return;
      const plan = planBadgePreset(latestView, preset.id);
      if (plan.unpinIds.length === 0 && plan.pinIds.length === 0) return;
      for (const id of plan.unpinIds) handlers.onToggle(id);
      for (const id of plan.pinIds) handlers.onToggle(id);
      handlers.onFeedback();
    });
    toolsRow.append(btn);
    return { preset, btn };
  });

  const clearBtn = makeButton("journal-pins-clear-btn", "Unpin all Charm Pins", "Unpin All");
  clearBtn.title = "Unpin all Charm Pins (U)";
  setAttribute(clearBtn, "data-pins-clear", "true");
  clearBtn.disabled = true;
  clearBtn.addEventListener("click", () => {
    if (latestView === undefined || latestView.equippedIds.length === 0) return;
    const hadFocus = document.activeElement === clearBtn;
    for (const id of [...latestView.equippedIds]) handlers.onToggle(id);
    handlers.onFeedback();
    if (hadFocus) {
      (presetButtons.find((item) => !item.btn.disabled)?.btn ?? presetButtons[0]?.btn ??
        root.closest<HTMLElement>(".journal-pins-card"))?.focus({ preventScroll: true });
    }
  });
  toolsRow.append(clearBtn);

  const sync = (view: JournalBadgesRenderView): void => {
    latestView = view;
    const gentle = getGentleTiming();
    const ownedKey = view.entries.filter((e) => e.owned).map((e) => e.id).join(",");
    const sig = `${view.equippedIds.join(",")}|${view.maxPp}|${ownedKey}|${gentle ? 1 : 0}`;
    if (sig === lastSig) return;
    lastSig = sig;
    const odds = previewCharmLoadoutOdds(view.equippedIds, gentle);
    setAttribute(oddsBox, "data-boosted", odds.boosted ? "on" : "off");
    setText(oddsValue, odds.summary);
    gentleChip.hidden = !odds.gentleTiming;
    toolsRow.hidden = view.ownedCount < 2 && view.equippedIds.length === 0;
    for (const { preset, btn } of presetButtons) {
      const plan = planBadgePreset(view, preset.id);
      const active =
        plan.targetIds.length > 0 && plan.unpinIds.length === 0 && plan.pinIds.length === 0;
      btn.disabled = plan.targetIds.length === 0;
      setAttribute(btn, "aria-pressed", String(active));
    }
    const wasClearFocused = document.activeElement === clearBtn;
    clearBtn.disabled = view.equippedIds.length === 0;
    if (wasClearFocused && clearBtn.disabled) {
      const next = presetButtons.find((item) => !item.btn.disabled)?.btn ??
        root.closest<HTMLElement>(".journal-pins-card");
      next?.focus({ preventScroll: true });
    }
  };
  return { root, sync };
}

/** Creates and syncs the Active Bonuses section box & list for Backpack Charm Pins. */
export function createEquippedEffectsBox(): {
  effectsBox: HTMLDivElement; effectsList: HTMLUListElement;
} {
  const effectsBox = element("div", "journal-pins-effects");
  effectsBox.hidden = true;
  element("div", "journal-pins-effects-title", effectsBox).textContent = "ACTIVE BONUSES";
  return { effectsBox, effectsList: element("ul", "journal-pins-effects-list", effectsBox) };
}

export function syncEquippedEffects(
  effectsBox: HTMLElement, effectsList: HTMLUListElement, activeEffects: readonly string[],
): void {
  effectsBox.hidden = activeEffects.length === 0;
  effectsList.replaceChildren(...activeEffects.map((effect) => {
    const li = element("li", "journal-pins-effect");
    li.textContent = effect;
    return li;
  }));
}
